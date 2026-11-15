import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildStreamingProviderArgs } from './streaming-args.mjs';

describe('streaming provider args', () => {
  const cases = [
    ['claude', 'advice', {}, ['stream-json', '--include-partial-messages']],
    ['codex', 'advice', {}, ['--json', 'model_reasoning_effort']],
    ['cursor', 'work', {}, ['stream-json', '--stream-partial-output']],
  ];

  for (const [provider, mode, binding, needles] of cases) {
    it(`${provider} ${mode} args`, () => {
      const built = buildStreamingProviderArgs({ provider, mode, binding, profile: { effort: 'low', model: 'composer-2.5' } });
      const joined = built.args.join(' ');
      for (const n of needles) assert.ok(joined.includes(n), joined);
      assert.ok(!joined.includes('--yolo'));
      assert.ok(!joined.includes('--force'));
    });
  }

  it('claude resume uses stored session', () => {
    const built = buildStreamingProviderArgs({
      provider: 'claude',
      mode: 'advice',
      binding: { sessionId: '00000000-0000-4000-8000-000000000099' },
    });
    assert.ok(built.args.includes('--resume'));
    assert.ok(built.args.includes('00000000-0000-4000-8000-000000000099'));
  });

  it('codex second turn resumes thread', () => {
    const built = buildStreamingProviderArgs({
      provider: 'codex',
      mode: 'advice',
      binding: { threadId: 'thread-abc' },
    });
    assert.deepEqual(built.args.slice(0, 4), ['exec', 'resume', 'thread-abc', '-']);
  });
});