/**
 * Loads a GitHub profile picture into a circular-cropped, aspect-preserving square PNG data URL
 * so PDF and PNG exports render a crisp circular avatar at the top-left without stretching or CORS taint.
 * Returns null if no URL is provided or cross-origin image access fails.
 */
export async function loadCircularAvatarDataUrl(
  avatarUrl: string | null | undefined,
  size = 256,
): Promise<string | null> {
  if (!avatarUrl || typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(avatarUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  } catch {
    return null;
  }

  return new Promise<string | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    const timeout = window.setTimeout(() => {
      resolve(null);
    }, 4500);

    img.onload = () => {
      window.clearTimeout(timeout);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        // Circular clip
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        // Aspect-ratio preserving object-cover crop (never stretched)
        const natW = img.naturalWidth || size;
        const natH = img.naturalHeight || size;
        const scale = Math.max(size / natW, size / natH);
        const drawW = natW * scale;
        const drawH = natH * scale;
        const offsetX = (size - drawW) / 2;
        const offsetY = (size - drawH) / 2;
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        ctx.restore();

        // Subtle cobalt border ring
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(123, 169, 255, 0.72)';
        ctx.lineWidth = 4;
        ctx.stroke();

        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };

    img.src = parsed.toString();
  });
}

export function getMonogramInitials(displayName: string, login: string): string {
  const source = (displayName.replace(/^@/, '') || login || 'GH').trim();
  const parts = source.split(/[\s_-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}
