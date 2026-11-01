const NON_RU_EN_LETTER = /(?![\p{Script=Latin}\p{Script=Cyrillic}])\p{L}/u;
const FOREIGN_LATIN_MARKS = /[ñ¿¡ãõçàèìòùßøåœæłšžčřşğıİ]/iu;
export function looksLikeForeignTranscript(text) {
    return NON_RU_EN_LETTER.test(text) || FOREIGN_LATIN_MARKS.test(text);
}
