/**
 * Convert an image URL (or base64 data URL) to a base64 data URL.
 * If already base64, returns as-is.
 */
export async function imageToBase64(url: string): Promise<string> {
  if (url.startsWith('data:')) return url;

  return new Promise((resolve, reject) => {
    const img = new Image();
    const timeout=window.setTimeout(()=>{
      img.onload=null;
      img.onerror=null;
      img.src='';
      reject(new Error('La imagen tarda demasiado en responder. Incorpórala como archivo local.'));
    },20000);
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      clearTimeout(timeout);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('Canvas context failed')); return; }
        ctx.drawImage(img, 0, 0);
        // Detect format from URL
        const isJpeg = url.endsWith('.jpg') || url.endsWith('.jpeg');
        const mimeType = isJpeg ? 'image/jpeg' : 'image/png';
        resolve(canvas.toDataURL(mimeType, 0.92));
      } catch (error) { reject(error); }
    };
    img.onerror = () => {clearTimeout(timeout);reject(new Error('No se pudo leer una imagen. Comprueba su dirección o sube un archivo local.'));};
    img.src = url;
  });
}

/**
 * Preload all page images in a project to base64 for export.
 * Returns a map of pageId -> base64 data URL.
 */
export async function preloadProjectImages(
  pages: { id: string; image: { url: string } | null }[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const promises = pages
    .filter(p => p.image?.url)
    .map(async p => {
      try {
        const b64 = await imageToBase64(p.image!.url);
        map.set(p.id, b64);
      } catch {
        // Skip failed images
      }
    });
  await Promise.all(promises);
  return map;
}

/**
 * Preload the cover image to base64 if it exists and isn't already base64.
 */
export async function preloadCoverImage(url: string | null): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:')) return url;
  try {
    return await imageToBase64(url);
  } catch {
    return null;
  }
}
