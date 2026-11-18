import {
  CITY_SHOP, earnCityCredit, newCityCreditLedger, spendCityCredits,
  type CityCreditLedger, type CityCreditTransaction, type CityShopItem,
} from './cityCredits.ts';

export type CityCreditStorage = Pick<Storage, 'getItem' | 'setItem'>;
/** The lock must be exclusive across every writer sharing this storage. */
export type CityCreditLock = <T>(name: string, operation: () => T) => Promise<T>;

type Snapshot = Readonly<{ version: 1; projectId: string; revision: number; ledger: CityCreditLedger }>;
type Unavailable = Readonly<{ status: 'missing' | 'corrupt' | 'unsupported-version' | 'unavailable' | 'invalid-project' }>;
type ReadResult = Readonly<{ status: 'ready'; snapshot: Snapshot }> | Unavailable;
type ModelResult = ReturnType<typeof earnCityCredit>;
type WriteResult = ReadResult
  | Readonly<{ status: 'invalid-revision' | 'wrong-project' }>
  | Readonly<{ status: 'revision-conflict'; snapshot: Snapshot }>
  | Readonly<{ status: 'transaction'; snapshot: Snapshot; result: ModelResult }>;

const namespace = 'vabes.hub.city-credit:';

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.trim() === value;
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function decode(raw: string, projectId: string): ReadResult {
  let data: Record<string, unknown> | null;
  try { data = record(JSON.parse(raw)); }
  catch { return { status: 'corrupt' }; }
  if (!data) return { status: 'corrupt' };
  if (data.version !== 1) return { status: 'unsupported-version' };

  const ledger = record(data.ledger);
  if (data.projectId !== projectId || !ledger || !Array.isArray(ledger.transactions)
    || data.revision !== ledger.transactions.length || !Number.isSafeInteger(ledger.balance)) {
    return { status: 'corrupt' };
  }

  const transactions: CityCreditTransaction[] = [];
  const events = new Set<string>();
  const requests = new Set<string>();
  let balance = 0;
  for (const value of ledger.transactions) {
    const entry = record(value);
    if (!entry) return { status: 'corrupt' };
    if (entry.type === 'earn' && entry.projectId === projectId && entry.amount === 1
      && nonempty(entry.eventId) && nonempty(entry.evidenceRef) && !events.has(entry.eventId)) {
      events.add(entry.eventId);
      balance += 1;
      transactions.push({ type: 'earn', projectId, eventId: entry.eventId, evidenceRef: entry.evidenceRef, amount: 1 });
    } else if (entry.type === 'spend' && nonempty(entry.requestId) && !requests.has(entry.requestId)
      && typeof entry.itemId === 'string' && Object.prototype.hasOwnProperty.call(CITY_SHOP, entry.itemId)) {
      // Preserve the historical charge if the catalogue price changes.
      const amount = entry.amount;
      if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 1 || amount > balance) {
        return { status: 'corrupt' };
      }
      requests.add(entry.requestId);
      balance -= amount;
      transactions.push({ type: 'spend', itemId: entry.itemId as CityShopItem, requestId: entry.requestId, amount });
    } else return { status: 'corrupt' };
  }
  if (balance !== ledger.balance) return { status: 'corrupt' };
  return { status: 'ready', snapshot: { version: 1, projectId, revision: transactions.length, ledger: { balance, transactions } } };
}

function projectKey(projectId: string): string {
  return namespace + JSON.stringify(projectId);
}

/** Uses Web Locks when provided by the host; unsupported hosts cannot safely write. */
export function webCityCreditLock(locks: LockManager | null | undefined): CityCreditLock | null {
  if (!locks) return null;
  return (name, operation) => locks.request(name, { mode: 'exclusive' }, operation);
}

export function createCityCreditStorage(storage: CityCreditStorage, lock: CityCreditLock | null) {
  function read(projectId: string): ReadResult {
    if (!nonempty(projectId)) return { status: 'invalid-project' };
    try {
      const raw = storage.getItem(projectKey(projectId));
      return raw === null ? { status: 'missing' } : decode(raw, projectId);
    } catch { return { status: 'unavailable' }; }
  }

  async function exclusive<T>(projectId: string, operation: () => T): Promise<T | Unavailable> {
    if (!nonempty(projectId)) return { status: 'invalid-project' };
    if (!lock) return { status: 'unavailable' };
    try { return await lock(projectKey(projectId), operation); }
    catch { return { status: 'unavailable' }; }
  }

  function save(snapshot: Snapshot): void {
    storage.setItem(projectKey(snapshot.projectId), JSON.stringify(snapshot));
  }

  function initialize(projectId: string): Promise<ReadResult> {
    return exclusive(projectId, (): ReadResult => {
      const current = read(projectId);
      if (current.status !== 'missing') return current;
      const snapshot: Snapshot = { version: 1, projectId, revision: 0, ledger: newCityCreditLedger() };
      save(snapshot);
      return { status: 'ready', snapshot };
    });
  }

  function transact(projectId: string, expectedRevision: number, apply: (ledger: CityCreditLedger) => ModelResult): Promise<WriteResult> {
    return exclusive(projectId, (): WriteResult => {
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) return { status: 'invalid-revision' };
      const current = read(projectId);
      if (current.status !== 'ready') return current;
      const { snapshot } = current;
      const result = apply(snapshot.ledger);
      if (expectedRevision !== snapshot.revision) {
        // A response lost after a commit can be retried with the original revision.
        return expectedRevision < snapshot.revision && result.status === 'duplicate'
          ? { status: 'transaction', snapshot, result }
          : { status: 'revision-conflict', snapshot };
      }
      if (result.status !== 'applied') return { status: 'transaction', snapshot, result };
      const next = { ...snapshot, revision: snapshot.revision + 1, ledger: result.ledger };
      save(next);
      return { status: 'transaction', snapshot: next, result };
    });
  }

  return {
    read,
    initialize,
    earn(projectId: string, revision: number, event: unknown): Promise<WriteResult> {
      const source = record(event);
      if (source && nonempty(source.projectId) && source.projectId !== projectId) {
        return Promise.resolve({ status: 'wrong-project' });
      }
      return transact(projectId, revision, ledger => earnCityCredit(ledger, source));
    },
    spend(projectId: string, revision: number, requestId: unknown, itemId: unknown): Promise<WriteResult> {
      return transact(projectId, revision, ledger => spendCityCredits(ledger, requestId, itemId));
    },
  };
}
