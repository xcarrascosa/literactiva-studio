import type { Project } from '@/types/project';
import type { Illustration } from '../web/assets';

export type Cover = { data: string; width: number; height: number };

async function decode(data: string) {
  const image = new Image();
  image.src = data;
  await image.decode();
  return image;
}

export async function compatibleImage(image: Illustration) {
  const bitmap = await decode(image.data);
  if (/\.(png|jpg|gif)$/.test(image.path)) return image;
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.naturalWidth;
  canvas.height = bitmap.naturalHeight;
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  const data = canvas.toDataURL('image/png');
  if (!data.startsWith('data:image/png;')) throw new Error('No se pudo convertir una ilustración a PNG.');
  return { data, path: image.path.replace(/\.[^.]+$/, '.png') };
}

function lines(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const result: string[] = [];
  let row = '';
  for (const word of text.trim().split(/\s+/)) {
    if (row && ctx.measureText(row + ' ' + word).width > width) {
      result.push(row);
      row = '';
    }
    row = row ? row + ' ' + word : word;
  }
  if (row) result.push(row);
  return result;
}

// Rasterise the overlay once so library thumbnails and the interior cover match.
export async function makeCover(book: Project, source?: string): Promise<Cover> {
  const image = source ? await decode(source) : null;
  const width = image?.naturalWidth ?? 1600;
  const height = image?.naturalHeight ?? 2560;
  if (image && !book.cover.showTextOverlay && /^data:image\/jpeg;base64,\/9j\//i.test(source)) {
    return { data: source, width, height };
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  if (image) ctx.drawImage(image, 0, 0);
  const c = book.cover;
  if (!image) {
    ctx.fillStyle = '#15232c';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#d9bb84';
    ctx.lineWidth = 3;
    for (const inset of [66, 80]) ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d9bb84';
    ctx.font = '44px sans-serif';
    ctx.fillText(book.genre.toUpperCase().split('').join('  '), width / 2, height * 0.18);
    ctx.fillText('—   *   —', width / 2, height * 0.81);
  }
  if (!image || c.showTextOverlay) {
    const title = (c.showTextOverlay && c.titleText) || book.title;
    const author = (c.showTextOverlay && c.authorText) || book.author;
    const subtitle = c.showTextOverlay ? c.subtitleText : '';
    let unit = Math.min(width * 0.085, height * 0.075);
    const compose = () => [[title, 1], [subtitle, 0.43], [author, 0.55]].flatMap(([text, scale]) => {
      const size = unit * Number(scale);
      const font = size + 'px Georgia, serif';
      ctx.font = font;
      return lines(ctx, String(text), width * 0.75).map(row => ({ row, size, font }));
    });
    let rows = compose();
    const total = () => rows.reduce((sum, row) => sum + row.size * 1.4, 0);
    while (total() > height * 0.48 && unit > 4) {
      unit *= 0.88;
      rows = compose();
    }
    const box = total() + unit;
    const x = image ? width * Math.max(0.44, Math.min(0.56, c.textPosition.x / 100)) : width / 2;
    const y = image ? Math.min(height - box / 2, Math.max(box / 2, height * c.textPosition.y / 100)) : height / 2;
    if (image) {
      ctx.fillStyle = 'rgba(0,0,0,0.78)';
      ctx.fillRect(x - width * 0.43, y - box / 2, width * 0.86, box);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let top = y - total() / 2;
    for (const { row, size, font } of rows) {
      ctx.font = font;
      ctx.fillStyle = image || size === unit ? '#fffaf0' : '#ecd5a9';
      ctx.fillText(row, x, top + size * 0.7, width * 0.76);
      top += size * 1.4;
    }
  }
  const data = image && !c.showTextOverlay && source.startsWith('data:image/jpeg;')
    ? source : canvas.toDataURL('image/jpeg', 0.94);
  if (!data.startsWith('data:image/jpeg;')) throw new Error('No se pudo generar la cubierta.');
  return { data, width, height };
}
