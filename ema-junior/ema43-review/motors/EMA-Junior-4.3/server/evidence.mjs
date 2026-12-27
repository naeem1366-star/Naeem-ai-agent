import { createHash } from 'node:crypto';
import { check } from './rules.mjs';
let decodes = 0;
export async function normalizedPhoto(encoded) {
  check(
    typeof encoded === 'string' && encoded.length <= 270000 && /^[A-Za-z0-9+/]+={0,2}$/.test(encoded),
    'عکس کوچک‌تری انتخاب کن.',
  );
  check(decodes < 2, 'کمی بعد تلاش کن.', 429);
  decodes++;
  try {
    const bytes = Buffer.from(encoded, 'base64');
    if (bytes.length > 200000 || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) throw Error();
    const { default: sharp } = await import('sharp');
    const image = sharp(bytes, { limitInputPixels: 1200000, failOn: 'warning' });
    const info = await image.metadata();
    if (info.format !== 'jpeg' || (info.pages || 1) !== 1 || Math.min(info.width, info.height) < 36)
      throw Error();
    const normalized = await image
      .rotate()
      .resize(720, 720, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 76 })
      .toBuffer();
    return { bytes: normalized, hash: createHash('sha256').update(normalized).digest('hex') };
  } catch {
    check(false, 'فقط عکس ثابت و معتبر از خودِ شیء پذیرفته می‌شود.');
  } finally {
    decodes--;
  }
}
