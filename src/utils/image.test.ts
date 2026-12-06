import { describe, expect, it } from 'vitest';
import {
  MAX_IMAGES_PER_DAY,
  MAX_RAW_IMAGE_BYTES,
  computeScaledDimensions,
  hashString,
  validateImageFile,
} from './image';

describe('image validation and sizing helpers', () => {
  it('validates image format, max size, and daily count limit', () => {
    expect(validateImageFile({ type: 'image/jpeg', size: 1024 }, 0)).toBeNull();
    expect(validateImageFile({ type: 'image/png', size: 1024 }, 5)).toBeNull();
    expect(validateImageFile({ type: 'image/webp', size: 1024 }, 0)).toBeNull();

    expect(validateImageFile({ type: 'image/gif', size: 1024 }, 0)).toMatch(/JPG \/ PNG \/ WebP/);
    expect(validateImageFile({ type: 'image/jpeg', size: MAX_RAW_IMAGE_BYTES + 1 }, 0)).toMatch(/10MB/);
    expect(validateImageFile({ type: 'image/jpeg', size: 1024 }, MAX_IMAGES_PER_DAY)).toMatch(/6 张/);
  });

  it('scales longest side to <= 1200px while preserving aspect ratio', () => {
    expect(computeScaledDimensions(800, 600)).toEqual({ width: 800, height: 600 });
    expect(computeScaledDimensions(2400, 1200)).toEqual({ width: 1200, height: 600 });
    expect(computeScaledDimensions(1000, 2000)).toEqual({ width: 600, height: 1200 });
  });

  it('produces deterministic hashes for deduplication', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(hashString('abc')).not.toBe(hashString('abd'));
  });
});
