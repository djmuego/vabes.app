import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('./preview-skin-families.js', import.meta.url), 'utf8');
const KEY = 'vabes.preview.skin-families.v1';
const HERO_IDS = ['01-vabes', '03-ada', '02-bid', '05-evi', '06-sofa', '04-ori', '09-adam', '07-pip', '08-patch'];
const FAMILY_IDS = ['aliens', 'robots', 'monsters', 'space-raiders', 'elements'];
const data = {
  families: FAMILY_IDS.map(id => ({id, labelRu: id, labelEn: id})),
  heroes: Object.fromEntries(HERO_IDS.map(id => [id, Object.fromEntries(FAMILY_IDS.map(family => [
    family, 'data:image/webp;base64,' + Buffer.from(id + ':' + family).toString('base64'),
  ]))])),
};

function fixture({initial = {}, readError = false, writeError = false} = {}) {
  const values = new Map(Object.entries(initial)), writes = [], listeners = new Map(), effects = [];
  const storage = {
    getItem(key) { if (readError) throw new Error('Storage is unavailable'); return values.get(key) ?? null; },
    setItem(key, value) { writes.push([key, String(value)]); if (writeError) throw new Error('Storage quota'); values.set(key, String(value)); },
    removeItem(key) { writes.push([key, null]); if (writeError) throw new Error('Storage quota'); values.delete(key); },
  };
  const forbidden = name => () => { effects.push(name); throw new Error('Unexpected external side effect: ' + name); };
  const context = vm.createContext({
    VabesSkinFamiliesData: structuredClone(data), localStorage: storage,
    addEventListener(type, callback) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(callback); },
    removeEventListener(type, callback) { listeners.get(type)?.delete(callback); },
    fetch: forbidden('fetch'), WebSocket: forbidden('WebSocket'), Audio: forbidden('Audio'),
    speechSynthesis: {speak: forbidden('speechSynthesis')},
    VabesMascotPreferences: {save: forbidden('main-companion-save'), apply: forbidden('main-companion-apply')},
  });
  vm.runInContext(source, context);
  const dispatch = event => { for (const callback of listeners.get('storage') || []) callback(event); };
  return {api: context.VabesPreviewSkins, values, writes, effects, context, storage,
    dispatch, updateStorage(raw, key = KEY) {
      const oldValue = values.get(key) ?? null;
      if (raw === null) values.delete(key); else values.set(key, raw);
      dispatch({key, oldValue, newValue: raw, storageArea: storage});
    },
  };
}

test('all nine identities expose five exact reference families and no missing assets', () => {
  const f = fixture();
  assert.equal(f.api.storageKey, KEY);
  assert.deepEqual(Array.from(f.api.families, family => family.id), FAMILY_IDS);
  for (const heroId of HERO_IDS) {
    assert.equal(f.api.familyFor(heroId), 'aliens');
    assert.equal(f.api.source(heroId), data.heroes[heroId].aliens);
    for (const family of FAMILY_IDS) {
      assert.equal(f.api.source(heroId, family), data.heroes[heroId][family]);
      assert.equal(f.api.ownsSource(data.heroes[heroId][family]), true);
    }
  }
  assert.equal(f.writes.length, 0, 'reading the defaults must not rewrite stored choices');
});

test('all heroes retain one shared family after switching identities and reloading', () => {
  const f = fixture();
  for (const [index, heroId] of HERO_IDS.entries()) assert.equal(f.api.select(heroId, FAMILY_IDS[index % 3]), true);
  assert.equal(f.api.select('09-adam', 'elements'), true);
  const loaded = fixture({initial: Object.fromEntries(f.values)});
  for (const heroId of HERO_IDS) {
    const expected = 'elements';
    assert.equal(loaded.api.familyFor(heroId), expected);
    assert.equal(loaded.api.source(heroId), data.heroes[heroId][expected]);
  }
  assert.equal(loaded.api.select('07-pip', 'monsters'), true);
  assert.equal(loaded.api.familyFor('08-patch'), 'monsters');
  assert.equal(loaded.api.select('07-pip', 'robots'), true);
  assert.equal(loaded.api.familyFor('08-patch'), 'robots', 'family changes apply to both twins and the entire team');
  assert.ok(HERO_IDS.every(id => loaded.api.familyFor(id) === 'robots'));
});

test('legacy mixed families become one coherent presentation without a startup write', () => {
  const f = fixture({initial: {[KEY]: JSON.stringify({'09-adam':'monsters','01-vabes':'robots','07-pip':'aliens'})}});
  assert.ok(HERO_IDS.every(id => f.api.familyFor(id) === 'robots'));
  assert.equal(f.writes.length, 0);
});

test('invalid hero IDs, families and arbitrary data URLs never become selectable references', () => {
  const f = fixture();
  for (const heroId of ['missing', 'bik', 'bid', '__proto__', 'constructor', '', null, undefined]) {
    assert.equal(f.api.select(heroId, 'robots'), false);
    assert.equal(f.api.source(heroId), '');
  }
  for (const family of ['owl', '3d-reference', '__proto__', 'constructor', '', null, undefined]) {
    assert.equal(f.api.select('01-vabes', family), false);
    if (family !== undefined) assert.equal(f.api.source('01-vabes', family), '');
  }
  for (const value of ['', null, undefined, 'javascript:alert(1)', '/mascot/team/refs/01-vabes/master.png',
    'data:image/svg+xml,<svg/>', 'data:image/webp;base64,dW5yZWdpc3RlcmVk', data.heroes['01-vabes'].aliens + '#other']) {
    assert.equal(f.api.ownsSource(value), false);
  }
  assert.equal(f.writes.length, 0);
});

test('family presentation switches all nine reference cards with one isolated write', () => {
  const f = fixture();
  let notifications = 0;
  f.api.subscribe(() => notifications++);
  assert.equal(f.api.selectFamily('robots'), true);
  for (const heroId of HERO_IDS) {
    assert.equal(f.api.familyFor(heroId), 'robots');
    assert.equal(f.api.source(heroId), data.heroes[heroId].robots);
  }
  assert.equal(f.writes.length, 1);
  assert.equal(f.writes[0][0], KEY);
  assert.equal(notifications, 1);
  assert.equal(f.api.selectFamily('cyber'), false);
  assert.equal(f.writes.length, 1);
  assert.equal(f.api.select('09-adam', 'monsters'), true);
  assert.equal(f.api.familyFor('01-vabes'), 'monsters');
  assert.equal(f.api.familyFor('09-adam'), 'monsters');
  assert.deepEqual(f.effects, []);
});

test('reference choices never alter live companion, preview, cycle or provider settings', () => {
  const initial = {
    'vabes.mascot.main.v1': JSON.stringify({version: 1, heroId: '05-evi', skin: '2d', compatibilityTheme: 'hologram-classic'}),
    'vabes.owl.visualTheme': 'hologram-classic',
    'vabes.preview.team.v1': JSON.stringify({hero: '04-ori', style: '2d'}),
    'runtime.jobs': 'preserve active jobs', 'chat.history': 'preserve history',
  };
  const f = fixture({initial});
  f.api.select('01-vabes', 'robots');
  f.api.select('09-adam', 'monsters');
  for (const [key, value] of Object.entries(initial)) assert.equal(f.values.get(key), value, key);
  assert.ok(f.writes.every(([key]) => key === KEY));
  assert.deepEqual(f.effects, []);
});

test('corrupt or unsupported stored data falls back without crashing or writing other settings', () => {
  for (const raw of ['{broken', 'null', '[]', 'true', '7', '"robots"', '{"unknown":"robots"}', '{"__proto__":{"aliens":"bad"}}']) {
    const f = fixture({initial: {[KEY]: raw}});
    for (const heroId of HERO_IDS) {
      assert.equal(f.api.familyFor(heroId), 'aliens');
      assert.equal(f.api.source(heroId), data.heroes[heroId].aliens);
    }
    assert.doesNotThrow(() => f.api.select('03-ada', 'monsters'));
    assert.equal(f.api.familyFor('03-ada'), 'monsters');
    assert.deepEqual(f.effects, []);
  }
});

test('blocked storage leaves an interactive in-memory selection', () => {
  const f = fixture({readError: true, writeError: true});
  assert.equal(f.api.familyFor('01-vabes'), 'aliens');
  assert.doesNotThrow(() => f.api.select('01-vabes', 'robots'));
  assert.equal(f.api.familyFor('01-vabes'), 'robots');
  assert.equal(f.api.source('01-vabes'), data.heroes['01-vabes'].robots);
  assert.doesNotThrow(() => f.api.select('09-adam', 'monsters'));
  assert.equal(f.api.familyFor('09-adam'), 'monsters');
  assert.ok(f.writes.every(([key]) => key === KEY));
  assert.deepEqual(f.effects, []);
});

test('subscribers receive selections and can detach without changing other consumers', () => {
  const f = fixture(), first = [], second = [];
  const unsubscribe = f.api.subscribe(value => first.push(value));
  f.api.subscribe(value => second.push(value));
  f.api.select('01-vabes', 'robots');
  assert.equal(first.length, 1);
  assert.equal(second.length, 1);
  unsubscribe();
  f.api.select('01-vabes', 'monsters');
  assert.equal(first.length, 1);
  assert.equal(second.length, 2);
  f.api.select('missing', 'robots');
  assert.equal(second.length, 2, 'invalid selections must not notify consumers');
});

test('cross-tab changes update only validated reference choices without write-back loops', () => {
  const sender = fixture(), receiver = fixture(), events = [];
  receiver.api.subscribe(value => events.push(value));
  sender.api.select('02-bid', 'robots');
  sender.api.select('09-adam', 'monsters');
  receiver.updateStorage(sender.values.get(KEY));
  assert.equal(receiver.api.familyFor('02-bid'), 'monsters');
  assert.equal(receiver.api.familyFor('09-adam'), 'monsters');
  assert.equal(receiver.api.familyFor('04-ori'), 'monsters');
  assert.ok(events.length > 0);
  assert.equal(receiver.writes.length, 0);
  const eventCount = events.length;
  receiver.updateStorage('other live companion', 'vabes.mascot.main.v1');
  assert.equal(receiver.api.familyFor('02-bid'), 'monsters');
  assert.equal(events.length, eventCount, 'unrelated preferences must not trigger the family UI');
  receiver.updateStorage('{broken');
  for (const heroId of HERO_IDS) assert.equal(receiver.api.familyFor(heroId), 'aliens');
  receiver.updateStorage(null);
  assert.equal(receiver.api.source('09-adam'), data.heroes['09-adam'].aliens);
  assert.equal(receiver.writes.length, 0);
  assert.deepEqual(receiver.effects, []);
});
