export const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_IMAGES_PER_DAY = 6;
export const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
export const TARGET_COMPRESSED_BYTES = 500 * 1024; // 500KB target
export const HARD_MAX_COMPRESSED_BYTES = 1500 * 1024; // 1.5MB hard cap after max compression
export const MAX_IMAGE_DIMENSION = 1200;

export function validateImageFile(file: Pick<File, 'type' | 'size'>, existingCount: number): string | null {
  if (existingCount >= MAX_IMAGES_PER_DAY) {
    return `单日最多上传 ${MAX_IMAGES_PER_DAY} 张图片`;
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return '仅支持 JPG / PNG / WebP 格式图片';
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return '单张原图不能超过 10MB';
  }
  return null;
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

/**
 * Fast non-cryptographic FNV-1a 64-bit-like hex hash for image deduplication on merge import.
 */
export function hashString(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxSide: number = MAX_IMAGE_DIMENSION
): { width: number; height: number } {
  if (width <= maxSide && height <= maxSide) {
    return { width, height };
  }
  if (width >= height) {
    return { width: maxSide, height: Math.max(1, Math.round((height * maxSide) / width)) };
  }
  return { width: Math.max(1, Math.round((width * maxSide) / height)), height: maxSide };
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取图片文件失败'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('无法解析该图片文件'));
    img.src = src;
  });
}

export interface CompressedImageResult {
  dataUrl: string;
  mimeType: string;
  size: number;
  hash: string;
}

/**
 * Compresses an uploaded image:
 * - Scales longest side to <= 1200px
 * - Preserves PNG transparency if PNG fits within target <= 500KB; otherwise converts to WebP/JPEG
 * - Steps down quality (0.8 -> 0.65 -> 0.5) toward the 500KB target
 */
export async function compressImageFile(file: File): Promise<CompressedImageResult> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);
  const { width, height } = computeScaledDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('浏览器不支持图片压缩');
  }
  ctx.drawImage(img, 0, 0, width, height);

  // Preserve PNG transparency when result fits comfortably within target size
  if (file.type === 'image/png') {
    const pngUrl = canvas.toDataURL('image/png');
    const pngSize = estimateDataUrlBytes(pngUrl);
    if (pngSize <= TARGET_COMPRESSED_BYTES) {
      return {
        dataUrl: pngUrl,
        mimeType: 'image/png',
        size: pngSize,
        hash: hashString(pngUrl),
      };
    }
  }

  // Try WebP first (supports transparency too), fallback to JPEG
  const preferredMime = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
  const qualities = [0.8, 0.65, 0.5];
  let bestUrl = '';
  let bestSize = Infinity;
  let bestMime = preferredMime;

  for (const q of qualities) {
    let url = canvas.toDataURL(preferredMime, q);
    let actualMime = preferredMime;
    if (preferredMime === 'image/webp' && !url.startsWith('data:image/webp')) {
      url = canvas.toDataURL('image/jpeg', q);
      actualMime = 'image/jpeg';
    }
    const size = estimateDataUrlBytes(url);
    if (size < bestSize) {
      bestUrl = url;
      bestSize = size;
      bestMime = actualMime;
    }
    if (size <= TARGET_COMPRESSED_BYTES) {
      break;
    }
  }

  if (bestSize > HARD_MAX_COMPRESSED_BYTES) {
    throw new Error('图片压缩后仍过大（超过 1.5MB），请换一张分辨率更低的图片');
  }

  return {
    dataUrl: bestUrl,
    mimeType: bestMime,
    size: bestSize,
    hash: hashString(bestUrl),
  };
}
