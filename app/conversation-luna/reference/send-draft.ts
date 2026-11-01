/**
 * Whether the input may be emptied after a send (P0-4, 23.09): only once the turn is ACCEPTED.
 * A refusal (-32007: a voice conversation is running) or a failed send keeps what the owner typed,
 * so he presses again instead of retyping. A handler that answers nothing (the fake screen)
 * clears at once, as before.
 */
export async function draftClearsAfter(result: void | Promise<boolean>): Promise<boolean> {
  if (result === undefined) {
    return true;
  }
  try {
    return await result;
  } catch {
    return false;
  }
}
