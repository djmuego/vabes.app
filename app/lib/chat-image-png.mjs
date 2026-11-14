import { inflateSync, deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';

export const IMAGE_LIMITS = Object.freeze({ bytes: 4 * 1024 * 1024, side: 4096, pixels: 8000000, comment: 4000 });
export const imageError = (code, status = 400) => Object.assign(new Error(code), { code, status });
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) crc = crcTable[(crc ^ b) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
export function pngChunk(type, bytes) {
  const name = Buffer.from(type), out = Buffer.alloc(bytes.length + 12);
  out.writeUInt32BE(bytes.length); name.copy(out, 4); bytes.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
  return out;
}

/** Accept only static, 8-bit RGB/RGBA/greyscale canvas PNGs; fully inflate with a strict output cap. */
export function validateImage(input) {
  if (input?.mime !== 'image/png') throw imageError('unsupported-image-type', 415);
  const encoded = input?.base64;
  if (typeof encoded !== 'string' || !encoded.length || encoded.length > 4 * Math.ceil(IMAGE_LIMITS.bytes / 3)) throw imageError('image-too-large', 413);
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.toString('base64') !== encoded) throw imageError('invalid-image');
  if (bytes.length > IMAGE_LIMITS.bytes) throw imageError('image-too-large', 413);
  if (!bytes.subarray(0, 8).equals(signature)) throw imageError('invalid-image');
  let offset = 8, header, ended = false, idatEnded = false, sawData = false, count = 0;
  const data = [];
  while (offset < bytes.length) {
    if (++count > 4096 || offset + 12 > bytes.length || ended) throw imageError('invalid-image');
    const length = bytes.readUInt32BE(offset), end = offset + length + 12;
    if (end > bytes.length) throw imageError('invalid-image');
    const type = bytes.toString('ascii', offset + 4, offset + 8), value = bytes.subarray(offset + 8, end - 4);
    if (!/^[a-zA-Z]{4}$/.test(type) || crc32(bytes.subarray(offset + 4, end - 4)) !== bytes.readUInt32BE(end - 4)) throw imageError('invalid-image');
    if (!header && type !== 'IHDR') throw imageError('invalid-image');
    if (sawData && type !== 'IDAT') idatEnded = true;
    if (type === 'IHDR') {
      if (header || length !== 13) throw imageError('invalid-image');
      header = value;
      const width = value.readUInt32BE(0), height = value.readUInt32BE(4);
      if (!width || !height || width > IMAGE_LIMITS.side || height > IMAGE_LIMITS.side || width * height > IMAGE_LIMITS.pixels) throw imageError('image-dimensions', 413);
      if (value[8] !== 8 || ![0, 2, 4, 6].includes(value[9]) || value[10] || value[11] || value[12]) throw imageError('unsupported-image-encoding', 415);
    } else if (type === 'IDAT') {
      if (idatEnded) throw imageError('invalid-image');
      sawData = true; data.push(value);
    } else if (type === 'IEND') {
      if (length || !sawData) throw imageError('invalid-image');
      ended = true;
    } else if (['acTL', 'fcTL', 'fdAT'].includes(type) || (type[0] === type[0].toUpperCase() && type !== 'PLTE')) throw imageError('unsupported-image-encoding', 415);
    offset = end;
  }
  if (!header || !ended || !data.length) throw imageError('invalid-image');
  const width = header.readUInt32BE(0), height = header.readUInt32BE(4);
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[header[9]], stride = width * channels + 1;
  let decoded;
  try { decoded = inflateSync(Buffer.concat(data), { maxOutputLength: stride * height }); }
  catch { throw imageError('invalid-image'); }
  if (decoded.length !== stride * height) throw imageError('invalid-image');
  for (let row = 0; row < height; row++) if (decoded[row * stride] > 4) throw imageError('invalid-image');
  // Recompress validated scanlines, discarding text, timestamps and trailing compressed data.
  const normalized = Buffer.concat([signature, pngChunk('IHDR', header), pngChunk('IDAT', deflateSync(decoded)), pngChunk('IEND', Buffer.alloc(0))]);
  if (normalized.length > IMAGE_LIMITS.bytes) throw imageError('image-too-large', 413);
  return { bytes: normalized, mime: 'image/png', width, height, sha256: createHash('sha256').update(normalized).digest('hex') };
}
