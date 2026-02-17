import { jsPDF } from 'jspdf';
import { Project } from '@/types/project';

export function exportToPDF(project: Project) {
  const doc = new jsPDF({ format: 'a5', unit: 'mm' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  const stripHTML = (html: string) => {
    const div = document.createElement('div');
    div.innerHTML = html;
    return div.textContent || div.innerText || '';
  };

  // Extract H1/H2 from content for index
  const extractHeadings = (html: string): { level: number; text: string }[] => {
    const headings: { level: number; text: string }[] = [];
    const regex = /<h([12])[^>]*>(.*?)<\/h\1>/gi;
    let match;
    while ((match = regex.exec(html)) !== null) {
      headings.push({ level: parseInt(match[1]), text: stripHTML(match[2]) });
    }
    return headings;
  };

  const addBlankPage = () => {
    doc.addPage();
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
  };

  const fillWhiteBg = () => {
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
  };

  // ===== 1. COVER PAGE =====
  fillWhiteBg();

  if (project.cover.backgroundImage) {
    try {
      doc.addImage(project.cover.backgroundImage, 'JPEG', 0, 0, pageWidth, pageHeight);
    } catch {
      // fallback: text-only cover
    }
  }

  if (project.cover.showTextOverlay && (project.cover.titleText || project.cover.subtitleText || project.cover.authorText)) {
    const pos = project.cover.textPosition || { x: 50, y: 50 };
    const boxX = (pos.x / 100) * pageWidth;
    const boxY = (pos.y / 100) * pageHeight;

    // Measure text to draw background box
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    const titleW = project.cover.titleText ? doc.getTextWidth(project.cover.titleText) : 0;
    const boxW = Math.max(titleW + 16, 50);
    const boxH = 25 + (project.cover.subtitleText ? 6 : 0) + (project.cover.authorText ? 6 : 0);

    doc.setFillColor(0, 0, 0);
    doc.rect(boxX - boxW / 2, boxY - boxH / 2, boxW, boxH, 'F');

    let ty = boxY - boxH / 2 + 8;
    if (project.cover.titleText) {
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text(project.cover.titleText, boxX, ty, { align: 'center' });
      ty += 7;
    }
    if (project.cover.subtitleText) {
      doc.setTextColor(220, 220, 220);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'italic');
      doc.text(project.cover.subtitleText, boxX, ty, { align: 'center' });
      ty += 6;
    }
    if (project.cover.authorText) {
      doc.setTextColor(200, 200, 200);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(project.cover.authorText, boxX, ty, { align: 'center' });
    }
  }

  // ===== 2. BLANK PAGE AFTER COVER =====
  addBlankPage();

  // ===== 3. CREDITS PAGE =====
  if (project.credits) {
    doc.addPage();
    fillWhiteBg();
    let y = margin;
    doc.setTextColor(60, 60, 60);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Créditos', pageWidth / 2, y + 5, { align: 'center' });
    y += 15;

    const creditsText = stripHTML(project.credits);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    const lines = doc.splitTextToSize(creditsText, contentWidth);
    for (const line of lines) {
      if (y > pageHeight - margin) {
        doc.addPage();
        fillWhiteBg();
        y = margin;
      }
      doc.text(line, margin, y);
      y += 5;
    }
  }

  // ===== 4. BLANK PAGE AFTER CREDITS =====
  addBlankPage();

  // ===== 5. CONTENT PAGES (no items/variables, with drop caps) =====
  const sortedPages = [...project.pages].sort((a, b) => a.number - b.number);
  const indexEntries: { pageNum: number; level: number; text: string; pdfPage: number }[] = [];

  sortedPages.forEach(page => {
    doc.addPage();
    fillWhiteBg();
    let y = margin;

    // Page number
    doc.setTextColor(140, 140, 140);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text(`Página ${page.number}`, pageWidth / 2, y, { align: 'center' });
    y += 8;

    // Title (H1-level for index)
    if (page.title) {
      doc.setTextColor(60, 30, 100);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      const tLines = doc.splitTextToSize(page.title, contentWidth);
      doc.text(tLines, margin, y);
      y += tLines.length * 6 + 4;

      // Add to index as H1
      indexEntries.push({
        pageNum: page.number,
        level: 1,
        text: page.title,
        pdfPage: doc.getNumberOfPages(),
      });
    }

    // Extract H1/H2 from content for index
    const headings = extractHeadings(page.content);
    headings.forEach(h => {
      indexEntries.push({
        pageNum: page.number,
        level: h.level,
        text: h.text,
        pdfPage: doc.getNumberOfPages(),
      });
    });

    // Content with drop cap
    const text = stripHTML(page.content);
    if (text) {
      doc.setTextColor(30, 30, 30);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');

      // Drop cap: first letter large
      const firstChar = text.charAt(0);
      const restText = text.substring(1);

      if (firstChar && /[a-zA-ZáéíóúÁÉÍÓÚñÑ]/.test(firstChar)) {
        // Draw drop cap
        doc.setFontSize(28);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(60, 30, 100);
        doc.text(firstChar, margin, y + 5);
        const capWidth = doc.getTextWidth(firstChar) + 2;

        // First few lines indented around the cap
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(30, 30, 30);
        const indentedWidth = contentWidth - capWidth;
        const firstLines = doc.splitTextToSize(restText, indentedWidth);
        const capLines = Math.min(3, firstLines.length);

        for (let i = 0; i < capLines; i++) {
          doc.text(firstLines[i], margin + capWidth, y + i * 5);
        }
        y += Math.max(capLines * 5, 10) + 2;

        // Remaining text normal
        const remainingText = firstLines.slice(capLines).join(' ');
        if (remainingText) {
          const lines = doc.splitTextToSize(remainingText, contentWidth);
          for (const line of lines) {
            if (y > pageHeight - margin - 10) {
              doc.addPage();
              fillWhiteBg();
              y = margin;
            }
            doc.text(line, margin, y);
            y += 5;
          }
        }
      } else {
        const lines = doc.splitTextToSize(text, contentWidth);
        for (const line of lines) {
          if (y > pageHeight - margin - 10) {
            doc.addPage();
            fillWhiteBg();
            y = margin;
          }
          doc.text(line, margin, y);
          y += 5;
        }
      }
      y += 5;
    }

    // Choices (no conditions/effects/items/variables references)
    if (!page.isEnding && page.choices.length > 0) {
      if (y > pageHeight - margin - 30) {
        doc.addPage();
        fillWhiteBg();
        y = margin;
      }

      doc.setDrawColor(200, 200, 200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;

      page.choices.forEach(choice => {
        const targetPage = project.pages.find(p => p.id === choice.targetPageId);
        const targetNum = targetPage ? targetPage.number : '?';

        doc.setTextColor(90, 50, 150);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        const choiceText = `➤ ${choice.text || '...'} → Página ${targetNum}`;
        const cLines = doc.splitTextToSize(choiceText, contentWidth - 5);
        doc.text(cLines, margin + 3, y);
        y += cLines.length * 5 + 3;
      });
    }

    // Ending
    if (page.isEnding) {
      if (y > pageHeight - margin - 15) {
        doc.addPage();
        fillWhiteBg();
        y = margin;
      }
      doc.setTextColor(90, 50, 150);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'italic');
      doc.text('— FIN —', pageWidth / 2, y + 10, { align: 'center' });
    }
  });

  // ===== 6. BLANK PAGE BEFORE INDEX =====
  addBlankPage();

  // ===== 7. INDEX (only H1/H2) at the end =====
  if (indexEntries.length > 0) {
    doc.addPage();
    fillWhiteBg();
    let y = margin;

    doc.setTextColor(60, 30, 100);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Índice', pageWidth / 2, y + 5, { align: 'center' });
    y += 15;

    indexEntries.forEach(entry => {
      if (y > pageHeight - margin) {
        doc.addPage();
        fillWhiteBg();
        y = margin;
      }

      const indent = entry.level === 2 ? 10 : 0;
      doc.setFontSize(entry.level === 1 ? 11 : 10);
      doc.setFont('helvetica', entry.level === 1 ? 'bold' : 'normal');
      doc.setTextColor(30, 30, 30);

      const label = `${entry.text}`;
      const pageLabel = `Pág. ${entry.pageNum}`;
      doc.text(label, margin + indent, y);
      doc.setTextColor(140, 140, 140);
      doc.text(pageLabel, pageWidth - margin, y, { align: 'right' });

      // Dotted line
      const labelWidth = doc.getTextWidth(label);
      const pageLabelWidth = doc.getTextWidth(pageLabel);
      const dotsStart = margin + indent + labelWidth + 2;
      const dotsEnd = pageWidth - margin - pageLabelWidth - 2;
      if (dotsEnd > dotsStart) {
        doc.setFontSize(8);
        doc.setTextColor(180, 180, 180);
        let dx = dotsStart;
        while (dx < dotsEnd) {
          doc.text('.', dx, y);
          dx += 2;
        }
      }

      y += 6;
    });
  }

  doc.save(`${project.title.replace(/\s+/g, '_')}.pdf`);
}
