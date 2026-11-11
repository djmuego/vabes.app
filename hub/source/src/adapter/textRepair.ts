/**
 * Lossless repair of Russian text that was decoded as Windows-1251 one or more times
 * ("РџСЂРёРІРµС‚" instead of "Привет"). Each layer is undone by re-encoding the string
 * as Windows-1251 bytes and decoding them as strict UTF-8. Ordinary Russian text never
 * survives that step (the strict decoder throws), so a false positive returns the input
 * unchanged.
 */

// Windows-1251 bytes 0x80..0xFF. Byte 0x98 is unassigned; Windows maps it to U+0098.
const CP1251_HIGH =
  'ЂЃ‚ѓ„…†‡€‰Љ‹ЊЌЋЏ' +
  'ђ‘’“”•–—\u0098™љ›њќћџ' +
  ' ЎўЈ¤Ґ¦§Ё©Є«¬­®Ї' +
  '°±Ііґµ¶·ё№є»јЅѕї' +
  'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюя';

const ENCODE = new Map<string, number>();
for (let i = 0; i < CP1251_HIGH.length; i += 1) ENCODE.set(CP1251_HIGH[i], 0x80 + i);

/** Typical signature of UTF-8 Cyrillic read as Windows-1251: "Р" or "С" followed by a byte 0x80..0xBF. */
const SIGNATURE = /[РСÐÑ][\u0080-¿Ђ-Џђ-џ–-›№™€]/g;

const MAX_LAYERS = 12;

function encodeCp1251(text: string): Uint8Array | null {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      out[i] = code;
      continue;
    }
    const byte = ENCODE.get(text[i]);
    if (byte === undefined) return null;
    out[i] = byte;
  }
  return out;
}

export function looksDoubleEncoded(text: string): boolean {
  if (text.length < 6) return false;
  const hits = text.match(SIGNATURE);
  return !!hits && hits.length >= 3;
}

export interface RepairResult {
  text: string;
  repaired: boolean;
  layers: number;
}

export function repairDoubleEncoding(text: string): RepairResult {
  if (!text || !looksDoubleEncoded(text)) return { text, repaired: false, layers: 0 };
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder('utf-8', { fatal: true });
  } catch {
    return { text, repaired: false, layers: 0 };
  }
  let current = text;
  let layers = 0;
  while (layers < MAX_LAYERS) {
    const bytes = encodeCp1251(current);
    if (!bytes) break;
    let next: string;
    try {
      next = decoder.decode(bytes);
    } catch {
      break;
    }
    if (next === current) break;
    current = next;
    layers += 1;
  }
  if (layers === 0) return { text, repaired: false, layers: 0 };
  return { text: current, repaired: true, layers };
}
