/** Fictional city ledger. Only trusted project-result evidence may enter the earn path. */
export const CITY_SHOP = Object.freeze({
  'ice-cream': Object.freeze({ label: 'Мороженое', cost: 2 }),
  'garden-decoration': Object.freeze({ label: 'Украшение для сада', cost: 4 }),
  'club-invitation': Object.freeze({ label: 'Приглашение на выступление', cost: 5 }),
});
export type CityShopItem = keyof typeof CITY_SHOP;

type CityEarn = Readonly<{
  type: 'earn';
  eventId: string;
  projectId: string;
  evidenceRef: string;
  amount: 1;
}>;
type CitySpend = Readonly<{
  type: 'spend';
  requestId: string;
  itemId: CityShopItem;
  amount: number;
}>;
export type CityCreditTransaction = CityEarn | CitySpend;
export type CityCreditLedger = Readonly<{
  balance: number;
  transactions: readonly CityCreditTransaction[];
}>;
type Rejection = 'unknown-balance' | 'unverified-work' | 'invalid-request' | 'unknown-item'
  | 'insufficient-balance' | 'id-conflict' | 'balance-limit';
type CityCreditResult =
  | Readonly<{ status: 'applied' | 'duplicate'; ledger: CityCreditLedger; transaction: CityCreditTransaction }>
  | Readonly<{ status: Rejection; ledger: CityCreditLedger | null }>;

export type VerifiedProjectWork = Readonly<{
  kind: 'project-result';
  outcome: 'validated' | 'accepted';
  /** Stable canonical result identifier, unchanged on revalidation or owner acceptance. */
  eventId: string;
  projectId: string;
  evidenceRef: string;
  verified: true;
}>;

/** Call only for a known new ledger. Missing or unavailable persisted state stays null. */
export function newCityCreditLedger(): CityCreditLedger {
  return { balance: 0, transactions: [] };
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.trim() === value;
}

function knownBalance(ledger: CityCreditLedger | null): ledger is CityCreditLedger {
  return ledger !== null && Number.isSafeInteger(ledger.balance) && ledger.balance >= 0;
}

function verifiedResult(event: unknown): event is VerifiedProjectWork {
  if (!event || typeof event !== 'object') return false;
  const value = event as Partial<VerifiedProjectWork>;
  return value.kind === 'project-result' && value.verified === true
    && (value.outcome === 'validated' || value.outcome === 'accepted')
    && nonEmpty(value.eventId) && nonEmpty(value.projectId) && nonEmpty(value.evidenceRef);
}

function apply(ledger: CityCreditLedger, transaction: CityCreditTransaction): CityCreditResult {
  const balance = ledger.balance + (transaction.type === 'earn' ? transaction.amount : -transaction.amount);
  return { status: 'applied', ledger: { balance, transactions: [...ledger.transactions, transaction] }, transaction };
}

export function earnCityCredit(ledger: CityCreditLedger | null, event: unknown): CityCreditResult {
  if (!knownBalance(ledger)) return { status: 'unknown-balance', ledger: null };
  if (!verifiedResult(event)) return { status: 'unverified-work', ledger };

  const previous = ledger.transactions.find((entry): entry is CityEarn =>
    entry.type === 'earn' && entry.eventId === event.eventId);
  if (previous) {
    return previous.projectId === event.projectId
      ? { status: 'duplicate', ledger, transaction: previous }
      : { status: 'id-conflict', ledger };
  }
  if (ledger.balance === Number.MAX_SAFE_INTEGER) return { status: 'balance-limit', ledger };
  return apply(ledger, {
    type: 'earn', eventId: event.eventId, projectId: event.projectId, evidenceRef: event.evidenceRef, amount: 1,
  });
}

export function spendCityCredits(ledger: CityCreditLedger | null, requestId: unknown, itemId: unknown): CityCreditResult {
  if (!knownBalance(ledger)) return { status: 'unknown-balance', ledger: null };
  if (!nonEmpty(requestId)) return { status: 'invalid-request', ledger };
  if (typeof itemId !== 'string' || !Object.prototype.hasOwnProperty.call(CITY_SHOP, itemId)) {
    return { status: 'unknown-item', ledger };
  }
  const item = itemId as CityShopItem;
  const previous = ledger.transactions.find((entry): entry is CitySpend =>
    entry.type === 'spend' && entry.requestId === requestId);
  if (previous) {
    return previous.itemId === item
      ? { status: 'duplicate', ledger, transaction: previous }
      : { status: 'id-conflict', ledger };
  }
  const cost = CITY_SHOP[item].cost;
  if (ledger.balance < cost) return { status: 'insufficient-balance', ledger };
  return apply(ledger, { type: 'spend', requestId, itemId: item, amount: cost });
}
