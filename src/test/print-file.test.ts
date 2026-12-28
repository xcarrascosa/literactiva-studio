import { readFile } from 'node:fs/promises';
import { expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { exportToPDF } from '@/lib/exportPDF';
import { defaults, mm } from '@/lib/print/settings';
import { createDefaultProject } from '@/types/project';

it('writes print-ready page boxes, embedded fonts and no interactive annotations', async () => {
  const project = createDefaultProject('Los días de abril', 'Luz', '', 'Aventura');
  const page = project.pages[0];
  page.isEnding = true;
  const book = { project, scenes: [{ page, image: '', content: '<p>Una <em>última</em> mañana.</p>' }],
    credits: '', images: [], cover: { data: '', width: 1600, height: 2560 } };
  vi.stubGlobal('fetch', async (url: string) => {
    const file = await readFile('public' + url);
    return { ok: true, arrayBuffer: () => Uint8Array.from(file).buffer };
  });
  try {
    const result = await exportToPDF(book, { ...defaults, mode: 'press', format: 'a5', bleed: 3 });
    expect(result.cover).toBeUndefined();
    const pdf = await PDFDocument.load(result.interior);
    expect(pdf.getPageCount()).toBe(result.labels.length);
    for (const p of pdf.getPages()) {
      expect(p.getTrimBox().x).toBeCloseTo(3 * mm);
      expect(p.getTrimBox().width).toBeCloseTo(148 * mm);
      expect(p.getTrimBox().height).toBeCloseTo(210 * mm);
      expect(p.getBleedBox()).toEqual(p.getMediaBox());
      expect(p.getWidth()).toBeCloseTo(154 * mm);
      expect(p.node.Annots()?.size() ?? 0).toBe(0);
    }
    const source = new TextDecoder().decode(result.interior);
    expect(source).toContain('/FontFile2');
    expect(source).toContain('/ToUnicode');
  } finally {
    vi.unstubAllGlobals();
  }
}, 20000);
