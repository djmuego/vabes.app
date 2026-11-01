import test from 'node:test';
import assert from 'node:assert/strict';
import { PERSONAS, PERSONA_IDS, EVENTS, migratePersonaSettings, personaPrompt, pickLine, motionProfile, pickPrank, voiceHints, PERSONA_GUARD, pickCheckIn, ASK_CONTEXTS, TRAITS } from './owl-persona.mjs';

test('six styles, requested ones present', () => {
  for (const id of ['polite', 'cheeky', 'street', 'funny', 'stern', 'neutral']) assert.ok(PERSONA_IDS.includes(id));
});

test('every style has RU and EN lines for every non-critical event', () => {
  for (const p of Object.values(PERSONAS)) for (const e of EVENTS) {
    for (const lang of ['ru', 'en']) assert.ok(typeof pickLine(e, { persona: p.id }, lang, () => 0) === 'string');
  }
});

test('migration: defaults, old tone mapping, invalid fields fall back individually, jokesInAlerts forced off', () => {
  assert.deepEqual(migratePersonaSettings(null), { persona: 'polite', intensity: 2, traits: { curiosity: 2, initiative: 2, humor: 1, verbosity: 2, formality: 3 }, pranks: true, jokesInAlerts: false });
  assert.equal(migratePersonaSettings({ tone: 'strict' }).persona, 'stern');
  assert.equal(migratePersonaSettings({ persona: 'nope', tone: 'warm' }).persona, 'polite');
  const m = migratePersonaSettings({ persona: 'funny', intensity: 9, pranks: false, jokesInAlerts: true, extra: 1 });
  assert.equal(m.intensity, 2); assert.equal(m.pranks, false); assert.equal(m.jokesInAlerts, false); assert.equal(m.traits.humor, 3);
});

test('critical events stay plain in every style', () => {
  for (const id of PERSONA_IDS) for (const e of ['decision', 'limit', 'error']) {
    assert.equal(pickLine(e, { persona: id }, 'ru', () => 0), pickLine(e, { persona: 'neutral' }, 'ru', () => 0));
  }
});

test('prompt always ends with the guard, in both languages', () => {
  for (const id of PERSONA_IDS) {
    assert.ok(personaPrompt({ persona: id }, 'ru').endsWith(PERSONA_GUARD.ru));
    assert.ok(personaPrompt({ persona: id }, 'en').endsWith(PERSONA_GUARD.en));
  }
});

test('no profanity in canned lines (basic Russian/English roots)', () => {
  const bad = /(ху[йеёя]|пизд|бля[дт]|еба|ёба|сук[аи]\b|fuck|shit|bitch)/i;
  for (const p of Object.values(PERSONAS)) for (const e of Object.keys(p.lines)) for (const lang of ['ru', 'en'])
    for (const line of p.lines[e][lang]) assert.ok(!bad.test(line), `${p.id}/${e}: ${line}`);
});

test('motion profile is bounded and intensity scales it', () => {
  const lo = motionProfile({ persona: 'funny', intensity: 1 }), hi = motionProfile({ persona: 'funny', intensity: 3 });
  assert.ok(hi.idleRate > lo.idleRate && hi.idleRate <= 2);
  assert.ok(motionProfile({ persona: 'stern', intensity: 3 }).idleRate < 1);
});

test('pranks: funny only, respects toggle and cooldowns', () => {
  assert.equal(pickPrank({ persona: 'stern' }, 1000, {}, () => 0), null);
  assert.equal(pickPrank({ persona: 'funny', pranks: false }, 1000, {}, () => 0), null);
  const id = pickPrank({ persona: 'funny', intensity: 3 }, 10_000, {}, () => 0);
  assert.ok(PERSONAS.funny.pranks.some(p => p.id === id));
  const allRecent = Object.fromEntries(PERSONAS.funny.pranks.map(p => [p.id, 9_999]));
  assert.equal(pickPrank({ persona: 'funny', intensity: 3 }, 10_000, allRecent, () => 0), null);
});

test('voice hints are within ElevenLabs ranges', () => {
  for (const id of PERSONA_IDS) {
    const v = voiceHints({ persona: id });
    assert.ok(v.stability >= 0 && v.stability <= 1 && v.style >= 0 && v.style <= 1 && v.speed >= 0.7 && v.speed <= 1.2);
  }
});

test('traits: persona defaults, user overrides, invalid values fall back', () => {
  const s = migratePersonaSettings({ persona: 'stern', traits: { curiosity: 3, humor: 7 } });
  assert.equal(s.traits.curiosity, 3); assert.equal(s.traits.humor, 0); assert.equal(Object.keys(s.traits).length, Object.keys(TRAITS).length);
});

test('prompt reflects curiosity and address', () => {
  assert.match(personaPrompt({ persona: 'polite' }, 'ru'), /«вы»/);
  assert.match(personaPrompt({ persona: 'street' }, 'ru'), /«ты»/);
  assert.match(personaPrompt({ persona: 'funny', traits: { curiosity: 3 } }, 'ru'), /интерес/);
  assert.match(personaPrompt({ persona: 'stern' }, 'ru'), /Не задавай/);
});

test('check-ins: every style/context has lines; caps, gaps, quiet and alerts respected', () => {
  for (const id of PERSONA_IDS) for (const c of ASK_CONTEXTS) for (const lang of ['ru', 'en'])
    if (id !== 'stern') assert.equal(typeof pickCheckIn(c, { persona: id, traits: { curiosity: 3 } }, 1e6, {}, lang, () => 0), 'string');
  assert.equal(pickCheckIn('start', { persona: 'stern' }, 1e6), null); // curiosity 0 by default
  const f = { persona: 'funny' };
  assert.equal(pickCheckIn('start', f, 1e6, { lastAskAt: 1e6 - 60 }), null); // too soon
  assert.equal(pickCheckIn('start', f, 1e6, { asksToday: 8 }), null); // daily cap
  assert.equal(pickCheckIn('start', f, 1e6, { quiet: true }), null);
  assert.equal(pickCheckIn('start', f, 1e6, { alertActive: true }), null);
  assert.equal(typeof pickCheckIn('start', f, 1e6, { lastAskAt: 1e6 - 13 * 60 }), 'string');
});
