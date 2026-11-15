import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseCursorCreateChatId, runCursorCreateChat } from './cursor-create-chat.mjs';

describe('cursor create-chat', () => {
  it('parseCursorCreateChatId accepts json and plain id', () => {
    assert.equal(parseCursorCreateChatId('{"chat_id":"abc-123"}\n'), 'abc-123');
    assert.equal(parseCursorCreateChatId('11111111-1111-4111-8111-111111111111'), '11111111-1111-4111-8111-111111111111');
  });

  it('runCursorCreateChat uses create-chat argv only', async () => {
    let observedArgs = null;
    const out = await runCursorCreateChat({
      cwd: process.cwd(),
      deps: {
        command: 'fake',
        async runCreateChatStream(input) {
          observedArgs = [...input.args];
          input.onStdout('new-chat-id\n');
          return { exitCode: 0, signal: null, stderrTail: '', killed: null };
        },
      },
    });
    assert.deepEqual(observedArgs, ['create-chat']);
    assert.deepEqual(out, { chatId: 'new-chat-id' });
  });
});