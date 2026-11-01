/**
 * Ч1-013 / Ч1-036: the live round-table 28.09 showed the owner's own Russian speech land in the «Вы» line
 * as Japanese, Spanish, Portuguese or Italian, and the first voice session on the M4 (M-018, 04.10) added
 * Korean («뉴바이블스») — the model behind the reply understood him fine, only the on-screen transcript was
 * wrong. Rather than guess a "real" transcription we never received, the screen owns up to the garble: a voice
 * line that reads as a script the owner never speaks is replaced by a plain notice that something was said,
 * not what. Text the owner actually typed is never touched — whatever characters it has are his own, not a
 * recognizer's guess (see ConversationTranscript.tsx). The owner speaks Russian and English, so the test is
 * not a list of «bad» scripts that keeps growing: ANY letter outside Latin and Cyrillic gives a line away.
 */

/** A letter of any script other than Latin and Cyrillic: kanji, kana, Hangul, Arabic, Hebrew, Thai, Devanagari,
 * Greek, Armenian, Georgian… (digits, punctuation and emoji are not letters, so they never trigger it). */
const NON_RU_EN_LETTER = /(?![\p{Script=Latin}\p{Script=Cyrillic}])\p{L}/u;

/** Latin letters that Russian and English never use — the Spanish/Portuguese/Italian/French marks seen live
 * (ñ ¿ ¡ ã õ ç à è ì ò ù), plus those of the Germanic, Nordic, Polish, Czech and Turkish alphabets that no
 * English word carries (ß ø å œ æ ł š ž č ř ş ğ ı İ). Not é/ü/ö/ä: «café», «résumé» are English words too. */
const FOREIGN_LATIN_MARKS = /[ñ¿¡ãõçàèìòùßøåœæłšžčřşğıİ]/iu;

/** True when the text reads as a script or letters the owner's Russian/English never produces. */
export function looksLikeForeignTranscript(text: string): boolean {
  return NON_RU_EN_LETTER.test(text) || FOREIGN_LATIN_MARKS.test(text);
}