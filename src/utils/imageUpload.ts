/**
 * Processes an admin-uploaded section hover image in the browser:
 * - Resizes cleanly to max 340x340 px so it syncs reliably in Google Sheets & localStorage
 * - Optionally performs smart corner-seeded flood-fill background removal so any white/light/solid
 *   backdrop becomes transparent like our built-in floating menu cutouts.
 */
export async function processSectionHoverImage(
  file: File,
  autoRemoveBackground = true
): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image format'));
    el.src = dataUrl;
  });

  const MAX_DIM = 320;
  const scale = Math.min(1, MAX_DIM / Math.max(img.width || 1, img.height || 1));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  if (autoRemoveBackground) {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    // Sample corner pixels; if already transparent in corners, skip background removal
    const cornerIndices = [
      0,
      (width - 1) * 4,
      (height - 1) * width * 4,
      ((height - 1) * width + (width - 1)) * 4,
    ];
    const hasExistingTransparency = cornerIndices.some((idx) => data[idx + 3] < 200);

    if (!hasExistingTransparency) {
      // Average corner color as background seed
      let bgR = 0;
      let bgG = 0;
      let bgB = 0;
      for (const idx of cornerIndices) {
        bgR += data[idx];
        bgG += data[idx + 1];
        bgB += data[idx + 2];
      }
      bgR /= 4;
      bgG /= 4;
      bgB /= 4;

      const tolerance = 48;
      const feather = 24;
      const visited = new Uint8Array(width * height);
      const queue = new Int32Array(width * height);
      let head = 0;
      let tail = 0;

      const pushIfBg = (x: number, y: number) => {
        if (x < 0 || x >= width || y < 0 || y >= height) return;
        const p = y * width + x;
        if (visited[p]) return;
        const i = p * 4;
        const dist = Math.sqrt(
          (data[i] - bgR) ** 2 + (data[i + 1] - bgG) ** 2 + (data[i + 2] - bgB) ** 2
        );
        if (dist <= tolerance + feather) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      };

      // Seed flood-fill from outer perimeter
      for (let x = 0; x < width; x++) {
        pushIfBg(x, 0);
        pushIfBg(x, height - 1);
      }
      for (let y = 0; y < height; y++) {
        pushIfBg(0, y);
        pushIfBg(width - 1, y);
      }

      while (head < tail) {
        const p = queue[head++];
        const x = p % width;
        const y = Math.floor(p / width);
        const i = p * 4;
        const dist = Math.sqrt(
          (data[i] - bgR) ** 2 + (data[i + 1] - bgG) ** 2 + (data[i + 2] - bgB) ** 2
        );

        if (dist <= tolerance) {
          data[i + 3] = 0;
        } else if (dist <= tolerance + feather) {
          const ratio = (dist - tolerance) / feather;
          data[i + 3] = Math.round(data[i + 3] * ratio);
        }

        pushIfBg(x + 1, y);
        pushIfBg(x - 1, y);
        pushIfBg(x, y + 1);
        pushIfBg(x, y - 1);
      }

      ctx.putImageData(imgData, 0, 0);
    }
  }

  return canvas.toDataURL('image/webp', 0.86);
}
