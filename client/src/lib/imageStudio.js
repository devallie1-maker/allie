export const DEFAULT_IMAGE_ADJUST = {
  scale: 1,
  opacity: 1,
  brightness: 1.03,
  contrast: 1.06,
  cleanBg: true,
  bgThreshold: 236,
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image.'));
    img.src = src;
  });
}

/**
 * Renders a studio-normalized 900x1050 product image onto a white canvas
 * so mix-blend-mode: multiply removes the background cleanly across the storefront.
 */
export async function processStudioImage(src, adjust = DEFAULT_IMAGE_ADJUST) {
  const img = await loadImage(src);
  const W = 900;
  const H = 1050;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Fill pure white studio base for seamless multiply blending
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const padding = 0.88;
  const fitRatio = Math.min((W * padding) / img.width, (H * padding) / img.height);
  const drawW = img.width * fitRatio * Number(adjust.scale || 1);
  const drawH = img.height * fitRatio * Number(adjust.scale || 1);
  const dx = (W - drawW) / 2;
  const dy = (H - drawH) / 2;

  ctx.save();
  ctx.globalAlpha = Math.max(0.2, Math.min(1, Number(adjust.opacity ?? 1)));
  ctx.filter = `brightness(${adjust.brightness ?? 1.03}) contrast(${adjust.contrast ?? 1.06})`;
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();

  if (adjust.cleanBg) {
    const frame = ctx.getImageData(0, 0, W, H);
    const d = frame.data;
    const thresh = Number(adjust.bgThreshold ?? 236);
    const softBand = 22;

    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      const sat = maxC - minC;

      // Push near-white low-saturation background pixels to pure #FFFFFF
      if (minC >= thresh && sat < 28) {
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
      } else if (minC >= thresh - softBand && sat < 24) {
        const t = (minC - (thresh - softBand)) / softBand;
        d[i] = Math.round(r + (255 - r) * t);
        d[i + 1] = Math.round(g + (255 - g) * t);
        d[i + 2] = Math.round(b + (255 - b) * t);
      }
    }
    ctx.putImageData(frame, 0, 0);
  }

  return canvas.toDataURL('image/jpeg', 0.9);
}

