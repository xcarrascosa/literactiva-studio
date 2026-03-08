import { jsPDF } from 'jspdf';
import { Project } from '@/types/project';
import { preloadProjectImages, preloadCoverImage } from '@/lib/imageUtils';

/* ───── Types ───── */

interface TextRun {
  text: string;
  bold: boolean;
  italic: boolean;
}

interface StyledParagraph {
  type: 'p' | 'h1' | 'h2' | 'li' | 'blockquote';
  runs: TextRun[];
}

interface DeferredLink {
  pdfPage: number;
  x: number;
  y: number;
  w: number;
  h: number;
  targetSceneId: string;
}

/* ───── HTML Parsing ───── */

function parseHTMLContent(html: string): StyledParagraph[] {
  if (!html) return [];
  const container = document.createElement('div');
  container.innerHTML = html;
  const result: StyledParagraph[] = [];

  function extractRuns(node: Node, bold: boolean, italic: boolean): TextRun[] {
    const runs: TextRun[] = [];
    if (node.nodeType === Node.TEXT_NODE) {
      const t = node.textContent || '';
      if (t) runs.push({ text: t, bold, italic });
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === 'br') { runs.push({ text: '\n', bold, italic }); return runs; }
      const b = bold || tag === 'strong' || tag === 'b';
      const i = italic || tag === 'em' || tag === 'i';
      el.childNodes.forEach(child => runs.push(...extractRuns(child, b, i)));
    }
    return runs;
  }

  container.childNodes.forEach(child => {
    if (child.nodeType === Node.ELEMENT_NODE) {
      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === 'h1') {
        result.push({ type: 'h1', runs: extractRuns(el, true, false) });
      } else if (tag === 'h2' || tag === 'h3') {
        result.push({ type: 'h2', runs: extractRuns(el, true, false) });
      } else if (tag === 'ul' || tag === 'ol') {
        el.querySelectorAll(':scope > li').forEach(li => {
          result.push({ type: 'li', runs: extractRuns(li, false, false) });
        });
      } else if (tag === 'blockquote') {
        result.push({ type: 'blockquote', runs: extractRuns(el, false, true) });
      } else {
        const runs = extractRuns(el, false, false);
        if (runs.some(r => r.text.trim())) result.push({ type: 'p', runs });
      }
    } else if (child.nodeType === Node.TEXT_NODE) {
      const t = (child.textContent || '').trim();
      if (t) result.push({ type: 'p', runs: [{ text: t, bold: false, italic: false }] });
    }
  });
  return result;
}

function runsToPlain(runs: TextRun[]): string {
  return runs.map(r => r.text).join('');
}

function extractH1H2(html: string): { level: number; text: string }[] {
  const headings: { level: number; text: string }[] = [];
  const regex = /<h([12])[^>]*>(.*?)<\/h\1>/gi;
  let m;
  while ((m = regex.exec(html)) !== null) {
    const d = document.createElement('div');
    d.innerHTML = m[2];
    headings.push({ level: parseInt(m[1]), text: d.textContent || '' });
  }
  return headings;
}

/* ───── PDF Export ───── */

export async function exportToPDF(project: Project) {
  const imageMap = await preloadProjectImages(project.pages);
  const coverB64 = await preloadCoverImage(project.cover.backgroundImage);

  // Amazon KDP standard: 6x9 inches = 152.4 x 228.6 mm
  const doc = new jsPDF({ format: [152.4, 228.6], unit: 'mm' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const mg = 18;
  const cw = pageW - mg * 2;
  const bodyLH = 5.5;
  const topContentY = 22; // comfortable start below page number

  const scenePages: Record<string, number> = {};
  const choiceLinks: DeferredLink[] = [];
  const endingLinks: { pdfPage: number; x: number; y: number; w: number; h: number }[] = [];
  const idxLinks: { pg: number; x: number; y: number; w: number; h: number; tgt: number }[] = [];
  // Deferred page number labels — filled after all scenes are rendered
  const deferredPageNums: { pdfPage: number; x: number; y: number; targetSceneId: string }[] = [];
  const deferredEndingNums: { pdfPage: number; x: number; y: number }[] = [];

  // Track pages that should NOT have page numbers (first 4: cover, blank, credits, blank)
  const noNumberPages = new Set<number>();

  let curY = topContentY;
  let firstScenePdfPage = 0;

  /* ── helpers ── */
  const fillBg = () => { doc.setFillColor(255, 255, 255); doc.rect(0, 0, pageW, pageH, 'F'); };
  const addPg = () => { doc.addPage(); fillBg(); curY = topContentY; };
  const blankPg = () => { addPg(); noNumberPages.add(doc.getNumberOfPages()); };

  function needSpace(h: number) {
    if (curY + h > pageH - mg) addPg();
  }

  /* Draw styled runs with word-wrapping. Modifies curY. */
  function drawRuns(
    runs: TextRun[], x0: number, maxW: number,
    fontSize: number, color: [number, number, number], lh: number,
  ) {
    let x = x0;
    doc.setTextColor(...color);
    for (const run of runs) {
      const style = run.bold && run.italic ? 'bolditalic' : run.bold ? 'bold' : run.italic ? 'italic' : 'normal';
      doc.setFont('times', style);
      doc.setFontSize(fontSize);
      const parts = run.text.split(/(\s+|\n)/);
      for (const part of parts) {
        if (!part) continue;
        if (part.includes('\n')) { x = x0; curY += lh; needSpace(lh); continue; }
        const pw = doc.getTextWidth(part);
        if (x > x0 && x + pw > x0 + maxW && part.trim()) {
          x = x0; curY += lh; needSpace(lh);
          if (!part.trim()) continue;
        }
        if (part.trim()) doc.text(part, x, curY);
        x += pw;
      }
    }
    curY += lh;
  }

  /* ═══════════════════  1. COVER  ═══════════════════ */
  fillBg();
  noNumberPages.add(1); // cover = page 1
  if (coverB64) {
    try { doc.addImage(coverB64, 'JPEG', 0, 0, pageW, pageH); } catch { /* fallback */ }
  }
  if (project.cover.showTextOverlay && (project.cover.titleText || project.cover.subtitleText || project.cover.authorText)) {
    const pos = project.cover.textPosition || { x: 50, y: 50 };
    const bx = (pos.x / 100) * pageW;
    const by = (pos.y / 100) * pageH;
    doc.setFont('times', 'bold'); doc.setFontSize(20);
    const tw = project.cover.titleText ? doc.getTextWidth(project.cover.titleText) : 0;
    const bw = Math.max(tw + 20, 60);
    const bh = 30 + (project.cover.subtitleText ? 7 : 0) + (project.cover.authorText ? 7 : 0);
    doc.setFillColor(0, 0, 0);
    doc.rect(bx - bw / 2, by - bh / 2, bw, bh, 'F');
    let ty = by - bh / 2 + 10;
    if (project.cover.titleText) {
      doc.setTextColor(255, 255, 255); doc.setFont('times', 'bold'); doc.setFontSize(20);
      doc.text(project.cover.titleText, bx, ty, { align: 'center' }); ty += 9;
    }
    if (project.cover.subtitleText) {
      doc.setTextColor(220, 220, 220); doc.setFont('times', 'italic'); doc.setFontSize(10);
      doc.text(project.cover.subtitleText, bx, ty, { align: 'center' }); ty += 7;
    }
    if (project.cover.authorText) {
      doc.setTextColor(200, 200, 200); doc.setFont('times', 'normal'); doc.setFontSize(10);
      doc.text(project.cover.authorText, bx, ty, { align: 'center' });
    }
  }

  /* ═══════════════════  2. BLANK AFTER COVER  ═══════════════════ */
  blankPg();

  /* ═══════════════════  3. CREDITS  ═══════════════════ */
  if (project.credits) {
    addPg();
    noNumberPages.add(doc.getNumberOfPages()); // credits page
    doc.setFont('times', 'bold'); doc.setFontSize(14); doc.setTextColor(60, 30, 100);
    doc.text('Créditos', pageW / 2, curY + 5, { align: 'center' });
    curY += 15;
    const paras = parseHTMLContent(project.credits);
    for (const p of paras) {
      needSpace(bodyLH * 2);
      drawRuns(p.runs, mg, cw, 10, [80, 80, 80], bodyLH);
      curY += 1;
    }
    blankPg(); // blank after credits
  }

  /* ═══════════════════  4. SCENES  ═══════════════════ */
  const sorted = [...project.pages].sort((a, b) => a.number - b.number);
  const indexEntries: { level: number; text: string; sceneNum: number; pdfPage: number }[] = [];

  for (let sceneIdx = 0; sceneIdx < sorted.length; sceneIdx++) {
    const scene = sorted[sceneIdx];
    addPg();
    const scenePdfPage = doc.getNumberOfPages();
    scenePages[scene.id] = scenePdfPage;
    if (sceneIdx === 0) firstScenePdfPage = scenePdfPage;

    // No scene label — clean page for the reader
    curY += 8; // breathing room before title/image

    // Check if content already starts with a heading matching the title
    const titleNorm = (scene.title || '').trim().toLowerCase();
    const contentStr = scene.content || '';
    const firstHeadingMatch = contentStr.match(/^<h([12])[^>]*>(.*?)<\/h\1>/i);
    let contentAlreadyHasTitle = false;
    if (firstHeadingMatch) {
      const d = document.createElement('div');
      d.innerHTML = firstHeadingMatch[2];
      if ((d.textContent || '').trim().toLowerCase() === titleNorm) contentAlreadyHasTitle = true;
    }

    // Prepare image drawing helper
    const imgB64 = imageMap.get(scene.id);
    const imgPos = scene.image?.position || 'after-title';

    const drawSceneImage = async () => {
      if (!imgB64) return;
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new window.Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = imgB64;
        });
        const ratio = img.naturalWidth / img.naturalHeight;
        const imgMaxW = cw;
        const imgMaxH = 55;
        let drawW = imgMaxW;
        let drawH = drawW / ratio;
        if (drawH > imgMaxH) { drawH = imgMaxH; drawW = drawH * ratio; }
        const offsetX = mg + (cw - drawW) / 2;
        needSpace(drawH + 6);
        const isJpeg = imgB64.includes('image/jpeg');
        const fmt = isJpeg ? 'JPEG' : 'PNG';
        doc.addImage(imgB64, fmt, offsetX, curY, drawW, drawH);
        curY += drawH + 4;
      } catch { /* skip */ }
    };

    // Image BEFORE title
    if (imgPos === 'before-title') await drawSceneImage();

    // Title — only render separately if content doesn't already have it
    if (scene.title && !contentAlreadyHasTitle) {
      doc.setFont('times', 'bold'); doc.setFontSize(14); doc.setTextColor(60, 30, 100);
      const tl = doc.splitTextToSize(scene.title, cw);
      doc.text(tl, mg, curY);
      curY += tl.length * 6 + 4;
    }

    // Image AFTER title
    if (imgPos === 'after-title') await drawSceneImage();

    // Add title to index (once)
    if (scene.title) {
      indexEntries.push({ level: 1, text: scene.title, sceneNum: scene.number, pdfPage: scenePdfPage });
    }

    // H1/H2 inside content → index, skipping duplicates of the title
    extractH1H2(scene.content).forEach(h => {
      if (h.text.trim().toLowerCase() === titleNorm) return;
      indexEntries.push({ level: h.level, text: h.text, sceneNum: scene.number, pdfPage: scenePdfPage });
    });

    // Content
    const paras = parseHTMLContent(scene.content);
    let firstPDone = false;

    for (const para of paras) {
      const pt = runsToPlain(para.runs).trim();
      if (!pt) continue;
      needSpace(bodyLH * 2);

      if (para.type === 'h1') {
        drawRuns(para.runs, mg, cw, 15, [60, 30, 100], 7); curY += 2;
      } else if (para.type === 'h2') {
        drawRuns(para.runs, mg, cw, 12, [80, 40, 120], 6); curY += 1;
      } else if (para.type === 'li') {
        doc.setFont('times', 'normal'); doc.setFontSize(10); doc.setTextColor(30, 30, 30);
        doc.text('•', mg, curY);
        const bw = doc.getTextWidth('•  ');
        drawRuns(para.runs, mg + bw, cw - bw, 10, [30, 30, 30], bodyLH);
      } else if (para.type === 'blockquote') {
        drawRuns(para.runs, mg + 8, cw - 16, 10, [80, 80, 80], bodyLH);
      } else {
        /* Regular <p> — apply drop cap to the first paragraph */
        if (!firstPDone) {
          firstPDone = true;
          const fc = pt.charAt(0);
          if (/[a-zA-ZáéíóúÁÉÍÓÚñÑ¡¿«""]/.test(fc)) {
            doc.setFont('times', 'bold'); doc.setFontSize(26); doc.setTextColor(60, 30, 100);
            doc.text(fc, mg, curY + 6);
            const capW = doc.getTextWidth(fc) + 2;

            doc.setFont('times', 'normal'); doc.setFontSize(10); doc.setTextColor(30, 30, 30);
            const rest = pt.substring(1);
            const indented = doc.splitTextToSize(rest, cw - capW);
            const capLines = Math.min(3, indented.length);

            for (let i = 0; i < capLines; i++) {
              doc.text(indented[i], mg + capW, curY + i * bodyLH);
            }
            curY += Math.max(capLines * bodyLH, 12) + 2;

            const remaining = indented.slice(capLines).join(' ');
            if (remaining.trim()) {
              const full = doc.splitTextToSize(remaining, cw);
              for (const line of full) { needSpace(bodyLH); doc.text(line, mg, curY); curY += bodyLH; }
            }
            curY += 1.5;
            continue;
          }
        }
        drawRuns(para.runs, mg, cw, 10, [30, 30, 30], bodyLH);
      }
      curY += 1.5;
    }

    // Image at END OF TEXT
    if (imgPos === 'end-of-text') await drawSceneImage();

    /* ── Choices ── */
    if (!scene.isEnding && scene.choices.length > 0) {
      needSpace(20);
      // Separator line
      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.3);
      doc.line(mg, curY, pageW - mg, curY);
      curY += 6;

      scene.choices.forEach(choice => {
        const target = project.pages.find(p => p.id === choice.targetPageId);
        needSpace(bodyLH * 2);

        // Choice text in bold, left-aligned (ragged right)
        const choiceText = choice.text || '...';
        doc.setFont('times', 'bold'); doc.setFontSize(10); doc.setTextColor(60, 30, 100);

        // Wrap the choice text within available width (leave space for page number on right)
        const rightColW = 12; // space reserved for page number
        const textW = cw - rightColW - 2;
        const lines = doc.splitTextToSize(choiceText, textW);

        const linkY = curY;
        // Draw each line left-aligned
        for (let li = 0; li < lines.length; li++) {
          doc.text(lines[li], mg, curY);
          if (li < lines.length - 1) { curY += bodyLH; needSpace(bodyLH); }
        }

        // Defer the page number — will be filled after all scenes are rendered
        if (choice.targetPageId) {
          deferredPageNums.push({
            pdfPage: doc.getNumberOfPages(),
            x: pageW - mg,
            y: linkY,
            targetSceneId: choice.targetPageId,
          });
        }

        const blockH = lines.length * bodyLH + 2;

        if (choice.targetPageId) {
          choiceLinks.push({
            pdfPage: doc.getNumberOfPages(),
            x: mg, y: linkY - 4, w: cw, h: blockH,
            targetSceneId: choice.targetPageId,
          });
        }
        curY += bodyLH + 2;
      });
    }

    /* ── Ending ── */
    if (scene.isEnding) {
      needSpace(20);
      // Separator
      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.3);
      doc.line(mg, curY, pageW - mg, curY);
      curY += 10;

      // Determine ending label based on category
      let endLabel = '— FIN —';
      if (scene.category === 'death') endLabel = '— HAS MUERTO —';
      else if (scene.category === 'checkpoint') endLabel = '— CONTINUARÁ —';

      doc.setFont('times', 'bolditalic'); doc.setFontSize(14); doc.setTextColor(90, 50, 150);
      doc.text(endLabel, pageW / 2, curY, { align: 'center' });

      // Defer "Volver al inicio → pág. X" — correct page number filled later
      deferredEndingNums.push({
        pdfPage: doc.getNumberOfPages(),
        x: pageW / 2,
        y: curY + 6,
      });

      // Clickable area covering the ending text
      endingLinks.push({
        pdfPage: doc.getNumberOfPages(),
        x: mg, y: curY - 6, w: cw, h: 16,
      });

      curY += 16;
    }
  }

  /* ═══════════════════  4b. FILL DEFERRED PAGE NUMBERS  ═══════════════════ */
  // Now that all scenes are rendered, scenePages has the correct PDF page for each scene.
  // Write the actual PDF page numbers on choices and endings.
  for (const d of deferredPageNums) {
    const targetPg = scenePages[d.targetSceneId];
    const label = targetPg ? `pág. ${targetPg}` : '?';
    doc.setPage(d.pdfPage);
    doc.setFont('times', 'normal'); doc.setFontSize(10); doc.setTextColor(120, 80, 160);
    doc.text(label, d.x, d.y, { align: 'right' });
  }
  for (const d of deferredEndingNums) {
    const initPg = firstScenePdfPage || 1;
    doc.setPage(d.pdfPage);
    doc.setFont('times', 'italic'); doc.setFontSize(8); doc.setTextColor(140, 140, 140);
    doc.text(`Volver al inicio → pág. ${initPg}`, d.x, d.y, { align: 'center' });
  }

  /* ═══════════════════  5. BLANK BEFORE INDEX  ═══════════════════ */
  blankPg();

  /* ═══════════════════  6. INDEX  ═══════════════════ */
  if (indexEntries.length > 0) {
    addPg();
    doc.setFont('times', 'bold'); doc.setFontSize(16); doc.setTextColor(60, 30, 100);
    doc.text('Índice', pageW / 2, curY + 5, { align: 'center' });
    curY += 15;

    indexEntries.forEach(entry => {
      needSpace(6);
      const indent = entry.level === 2 ? 10 : 0;
      doc.setFontSize(entry.level === 1 ? 11 : 10);
      doc.setFont('times', entry.level === 1 ? 'bold' : 'normal');
      doc.setTextColor(30, 30, 30);

      const label = entry.text;
      const pLabel = `${entry.pdfPage}`;
      doc.text(label, mg + indent, curY);
      doc.setFont('times', 'normal');
      doc.setTextColor(140, 140, 140);
      doc.text(pLabel, pageW - mg, curY, { align: 'right' });

      // Dotted leader
      doc.setFont('times', entry.level === 1 ? 'bold' : 'normal');
      doc.setFontSize(entry.level === 1 ? 11 : 10);
      const lw = doc.getTextWidth(label);
      doc.setFont('times', 'normal');
      doc.setFontSize(entry.level === 1 ? 11 : 10);
      const plw = doc.getTextWidth(pLabel);
      const ds = mg + indent + lw + 2;
      const de = pageW - mg - plw - 2;
      if (de > ds) {
        doc.setFontSize(8); doc.setTextColor(180, 180, 180);
        let dx = ds;
        while (dx < de) { doc.text('.', dx, curY); dx += 2; }
      }

      // Clickable link to scene page
      if (entry.pdfPage) {
        idxLinks.push({ pg: doc.getNumberOfPages(), x: mg + indent, y: curY - 4, w: pageW - mg * 2, h: 6, tgt: entry.pdfPage });
      }
      curY += 6;
    });
  }

  /* ═══════════════════  7. PAGE NUMBERS (top corners, bold) ═══════════════════ */
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    if (noNumberPages.has(p)) continue;
    doc.setPage(p);
    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(100, 100, 100);
    const numStr = String(p);
    // Even pages: top-left. Odd pages: top-right. With comfortable margin.
    if (p % 2 === 0) {
      doc.text(numStr, mg, 12);
    } else {
      doc.text(numStr, pageW - mg, 12, { align: 'right' });
    }
  }

  /* ═══════════════════  8. APPLY INTERNAL LINKS  ═══════════════════ */
  choiceLinks.forEach(link => {
    const targetPg = scenePages[link.targetSceneId];
    if (targetPg) {
      doc.setPage(link.pdfPage);
      doc.link(link.x, link.y, link.w, link.h, { pageNumber: targetPg });
    }
  });

  // Ending links → go to first scene
  if (firstScenePdfPage) {
    endingLinks.forEach(link => {
      doc.setPage(link.pdfPage);
      doc.link(link.x, link.y, link.w, link.h, { pageNumber: firstScenePdfPage });
    });
  }

  idxLinks.forEach(link => {
    doc.setPage(link.pg);
    doc.link(link.x, link.y, link.w, link.h, { pageNumber: link.tgt });
  });

  doc.save(`${project.title.replace(/\s+/g, '_')}.pdf`);
}
