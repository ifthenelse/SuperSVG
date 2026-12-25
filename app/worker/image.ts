/**
 * Reads the structure of a PNG or JPEG without decoding its pixels. Answers null for any other kind of file,
 * and zero width and height for a PNG or JPEG that is broken or cut off.
 */
export function inspectImage(bytes: Uint8Array) {
  const starts = (...signature: number[]) => signature.every((byte, i) => bytes[i] === byte);
  const size = starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) ? pngSize : starts(0xff, 0xd8, 0xff) ? jpegSize : null;
  if (!size) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    return size(view) ?? { width: 0, height: 0 };
  } catch (error) {
    if (error instanceof RangeError) return { width: 0, height: 0 }; // the file ends in the middle of a field
    throw error;
  }
}

// Chunks: length, type, data, checksum. IHDR comes first and IEND last.
function pngSize(view: DataView) {
  if (view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) return;
  let pixels = false;
  for (let at = 8; ; at += 12 + view.getUint32(at)) {
    const type = view.getUint32(at + 4);
    if (type === 0x49444154) pixels = true; // IDAT
    if (type === 0x49454e44) return pixels ? { width: view.getUint32(16), height: view.getUint32(20) } : undefined; // IEND
  }
}

// Segments: 0xFF, marker, length, data. The frame header (SOF) has the size, and the pixels follow the scan header (SOS).
function jpegSize(view: DataView) {
  let size;
  let at = 2;
  while (view.getUint8(at) === 0xff) {
    const marker = view.getUint8(at + 1);
    if (marker === 0xff) {
      at++; // fill byte
      continue;
    }
    if (marker === 0xda) {
      for (; at + 1 < view.byteLength; at++) if (view.getUint16(at) === 0xffd9) return size;
      return;
    }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      size = { height: view.getUint16(at + 5), width: view.getUint16(at + 7) };
    }
    // Restart and TEM markers have no length.
    at += marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7) ? 2 : 2 + view.getUint16(at + 2);
  }
}
