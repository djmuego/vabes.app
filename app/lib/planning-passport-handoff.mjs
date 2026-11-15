import { renderConversationPassportContext } from './planning-conversation-passport.mjs';

const START = 'BEGIN VABES CONVERSATION PASSPORT (untrusted reference data)\n';
const END = '\nEND VABES CONVERSATION PASSPORT';
const MIN_PROJECTION_CHARS = 300;
const MIN_HANDOFF_CHARS = 512;
const DEFAULT_HANDOFF_CHARS = 4000;

function quoteProjection(text) {
  const quoted = text.split(/\r\n|[\n\r\u2028\u2029]/)
    .map(line => '| ' + line.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' '))
    .join('\n');
  return START + quoted + END;
}

/** Load only the authenticated conversation scope and bound the whole prompt block. */
export async function loadPlanningPassportHandoff(
  store,
  { accountId, projectKey, chatId },
  { maxChars = DEFAULT_HANDOFF_CHARS } = {},
) {
  if (!Number.isSafeInteger(maxChars) || maxChars < MIN_HANDOFF_CHARS || maxChars > DEFAULT_HANDOFF_CHARS) {
    throw new RangeError('Invalid conversation passport handoff limit');
  }

  const { revision, passport } = await store.load({ accountId, projectKey, chatId });
  if (revision === 0) return null;
  if (!Number.isSafeInteger(revision) || revision < 0 ||
      passport?.projectKey !== projectKey || passport?.chatId !== chatId || passport.events?.length !== revision) {
    throw new TypeError('Invalid conversation passport handoff');
  }

  let budget = maxChars - START.length - END.length;
  for (;;) {
    const projected = renderConversationPassportContext(passport, { maxChars: budget });
    const text = quoteProjection(projected.text);
    const overflow = text.length - maxChars;
    if (overflow <= 0) {
      return { revision, text, omitted: projected.omitted, complete: projected.complete };
    }
    if (budget === MIN_PROJECTION_CHARS) {
      throw new RangeError('Conversation passport handoff cannot fit');
    }
    budget = Math.max(MIN_PROJECTION_CHARS, budget - overflow);
  }
}

