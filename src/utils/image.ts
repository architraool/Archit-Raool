const MAX_DIMENSION = 800;
const MAX_BASE64_LENGTH = 1_900_000;

export interface ResizedImage {
  base64: string;
  previewUrl: string;
  sizeKB: number;
  width: number;
  height: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read the selected image.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Resizes an image file to fit within 800x800 JPEG and returns base64
 * without the data URL prefix, matching Code.gs expectations.
 */
export async function resizeImageToJpeg(file: File): Promise<ResizedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('Image is too large. Please pick a photo under 20 MB.');
  }

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);

  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  if (!naturalWidth || !naturalHeight) {
    throw new Error('Could not determine image dimensions.');
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Your browser could not process this image.');
  }

  // Paint a clean white background so transparent PNGs convert cleanly to JPEG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.8;
  let jpegDataUrl = canvas.toDataURL('image/jpeg', quality);
  let base64 = jpegDataUrl.split(',')[1] ?? '';

  while (base64.length > MAX_BASE64_LENGTH && quality > 0.35) {
    quality -= 0.1;
    jpegDataUrl = canvas.toDataURL('image/jpeg', quality);
    base64 = jpegDataUrl.split(',')[1] ?? '';
  }

  if (base64.length > MAX_BASE64_LENGTH) {
    throw new Error('Photo is still too large after compression. Try a simpler image.');
  }

  const approxBytes = Math.round((base64.length * 3) / 4);

  return {
    base64,
    previewUrl: jpegDataUrl,
    sizeKB: Math.max(1, Math.round(approxBytes / 1024)),
    width,
    height,
  };
}
