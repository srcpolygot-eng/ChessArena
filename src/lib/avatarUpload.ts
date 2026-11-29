export const MAX_PHOTO_URL_LENGTH = 32768;
export const MAX_AVATAR_INPUT_BYTES = 20 * 1024 * 1024; // 20 MB

const IMAGE_EXTENSION_REGEX = /\.(png|jpe?g|webp|gif|bmp|svg|avif|ico|tiff?)$/i;
const SAFE_DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function sanitizePhotoURL(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_PHOTO_URL_LENGTH) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/src/assets/') ||
    SAFE_DATA_IMAGE_REGEX.test(trimmed)
  ) {
    return trimmed;
  }
  return '';
}

export function validateImageFile(file: File): string | null {
  if (!file) return 'No file selected.';
  if (file.size <= 0) return 'Selected file is empty.';
  if (file.size > MAX_AVATAR_INPUT_BYTES) {
    return 'Image file is too large (max 20 MB).';
  }
  const hasImageMime = file.type.startsWith('image/');
  const hasImageExtension = IMAGE_EXTENSION_REGEX.test(file.name || '');
  if (!hasImageMime && !hasImageExtension) {
    return 'Please select a valid image file (PNG, JPG, WebP, GIF, SVG, etc.).';
  }
  return null;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode this image. Please try another file.'));
    };
    img.src = objectUrl;
  });
}

function renderCroppedSquareDataUrl(
  img: HTMLImageElement,
  targetSize: number,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number
): string {
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;
  if (!srcWidth || !srcHeight) {
    throw new Error('Image has invalid dimensions.');
  }

  const side = Math.min(srcWidth, srcHeight);
  const sx = Math.floor((srcWidth - side) / 2);
  const sy = Math.floor((srcHeight - side) / 2);

  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable in this browser.');
  }

  if (mimeType === 'image/jpeg') {
    ctx.fillStyle = '#1f1e1b';
    ctx.fillRect(0, 0, targetSize, targetSize);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

  return canvas.toDataURL(mimeType, quality);
}

/**
 * Decodes any browser-supported image file, center-crops it to a square,
 * and compresses it to a data URL that fits within Firestore's photoURL limit.
 */
export async function processAvatarImageFile(file: File): Promise<string> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const img = await loadImageFromFile(file);

  const attempts: Array<{ size: number; mime: 'image/webp' | 'image/jpeg'; quality: number }> = [
    { size: 160, mime: 'image/webp', quality: 0.84 },
    { size: 160, mime: 'image/webp', quality: 0.72 },
    { size: 128, mime: 'image/webp', quality: 0.72 },
    { size: 128, mime: 'image/jpeg', quality: 0.78 },
    { size: 96, mime: 'image/webp', quality: 0.65 },
    { size: 96, mime: 'image/jpeg', quality: 0.65 },
  ];

  for (const attempt of attempts) {
    const dataUrl = renderCroppedSquareDataUrl(img, attempt.size, attempt.mime, attempt.quality);
    // Some browsers fall back to image/png if image/webp encoding is unsupported;
    // only accept if it fits within MAX_PHOTO_URL_LENGTH.
    if (dataUrl.length <= MAX_PHOTO_URL_LENGTH) {
      return dataUrl;
    }
  }

  throw new Error('Could not compress image small enough for profile storage. Please try another image.');
}
