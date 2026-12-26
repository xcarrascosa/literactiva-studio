import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import reader from 'pdfjs-dist/build/pdf.min.mjs?url';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Button } from './ui/button';

export function PrintPreview({ bytes, labels, position, setPosition }: {
  bytes: Uint8Array; labels: string[]; position: number; setPosition: (n: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [book, setBook] = useState<PDFDocumentProxy>();
  const [error, setError] = useState(false);
  const index = Math.min(labels.length - 1, position);
  useEffect(() => {
    let cancelled = false;
    let task: ReturnType<typeof import('pdfjs-dist').getDocument>;
    setBook(undefined);
    setError(false);
    import(/* @vite-ignore */ reader).then(async (pdf: typeof import('pdfjs-dist')) => {
      if (cancelled) return;
      pdf.GlobalWorkerOptions.workerSrc = worker;
      task = pdf.getDocument({ data: bytes.slice(), useWasm: false, isEvalSupported: false });
      const result = await task.promise;
      if (!cancelled) setBook(result);
    }).catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; void task?.destroy(); };
  }, [bytes]);
  useEffect(() => {
    if (!book) return;
    let cancelled = false;
    const container = ref.current;
    container.replaceChildren();
    book.getPage(index + 1).then(async page => {
      if (cancelled) return;
      const canvas = document.createElement('canvas');
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(3, 1900 / Math.max(base.width, base.height)) });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      canvas.className = 'max-h-full max-w-full object-contain shadow-xl';
      canvas.setAttribute('aria-label', labels[index]);
      await page.render({ canvas, viewport }).promise;
      if (!cancelled) container.replaceChildren(canvas);
    }).catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [book, index, labels]);
  return <div className="flex min-h-[350px] flex-1 flex-col gap-2">
    {labels.length > 1 && <div className="flex items-center gap-1">
      <Button variant="outline" size="icon" aria-label="Página anterior" disabled={!index} onClick={() => setPosition(index - 1)}><ChevronLeft /></Button>
      <select aria-label="Página del PDF" className="min-w-0 flex-1 rounded-md border bg-background p-2 text-sm" value={index} onChange={e => setPosition(Number(e.target.value))}>
        {labels.map((label, i) => <option key={i} value={i}>{i + 1} / {labels.length} · {label}</option>)}
      </select>
      <Button variant="outline" size="icon" aria-label="Página siguiente" disabled={index === labels.length - 1} onClick={() => setPosition(index + 1)}><ChevronRight /></Button>
    </div>}
    <div className="relative min-h-[315px] flex-1 rounded-md bg-muted">
      <div ref={ref} className="absolute inset-3 flex items-center justify-center" />
      {error && <p className="p-6">No se pudo mostrar esta página. Puedes revisar el PDF descargado.</p>}
    </div>
  </div>;
}
