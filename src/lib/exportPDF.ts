import { jsPDF } from 'jspdf';
import { Project } from '@/types/project';

export function exportToPDF(project: Project) {
  const doc = new jsPDF({
    format: 'a5',
    unit: 'mm',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  // Helper: strip HTML tags
  const stripHTML = (html: string) => {
    const div = document.createElement('div');
    div.innerHTML = html;
    return div.textContent || div.innerText || '';
  };

  // Cover page
  doc.setFillColor(15, 17, 23);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  doc.setTextColor(167, 139, 250);
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  const titleLines = doc.splitTextToSize(project.title, contentWidth);
  doc.text(titleLines, pageWidth / 2, pageHeight * 0.35, { align: 'center' });

  if (project.description) {
    doc.setFontSize(11);
    doc.setTextColor(156, 163, 175);
    doc.setFont('helvetica', 'italic');
    const descLines = doc.splitTextToSize(project.description, contentWidth - 20);
    doc.text(descLines, pageWidth / 2, pageHeight * 0.5, { align: 'center' });
  }

  doc.setFontSize(12);
  doc.setTextColor(107, 114, 128);
  doc.setFont('helvetica', 'normal');
  doc.text(`por ${project.author || 'Anónimo'}`, pageWidth / 2, pageHeight * 0.65, { align: 'center' });

  // Item/variable summary page (character sheet)
  if (project.items.length > 0 || project.variables.length > 0) {
    doc.addPage();
    let y = margin;

    doc.setFillColor(15, 17, 23);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');

    doc.setTextColor(167, 139, 250);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Hoja de Personaje', pageWidth / 2, y + 5, { align: 'center' });
    y += 15;

    doc.setFontSize(9);
    doc.setTextColor(156, 163, 175);
    doc.setFont('helvetica', 'italic');
    doc.text('Usa esta hoja para apuntar tus items y estadísticas', pageWidth / 2, y, { align: 'center' });
    y += 12;

    if (project.variables.length > 0) {
      doc.setTextColor(196, 181, 253);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Estadísticas', margin, y);
      y += 8;

      project.variables.forEach(v => {
        doc.setTextColor(209, 213, 219);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`${v.name}: ______ (inicial: ${v.defaultValue})`, margin + 5, y);
        y += 7;
      });
      y += 5;
    }

    if (project.items.length > 0) {
      doc.setTextColor(196, 181, 253);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Inventario', margin, y);
      y += 8;

      doc.setTextColor(156, 163, 175);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'italic');
      doc.text('Marca los objetos que obtengas:', margin + 5, y);
      y += 7;

      project.items.forEach(item => {
        doc.setTextColor(209, 213, 219);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`☐ ${item.name} — ${item.description || 'Sin descripción'}`, margin + 5, y);
        y += 7;
        if (y > pageHeight - margin) {
          doc.addPage();
          y = margin;
          doc.setFillColor(15, 17, 23);
          doc.rect(0, 0, pageWidth, pageHeight, 'F');
        }
      });
    }
  }

  // Content pages
  const sortedPages = [...project.pages].sort((a, b) => a.number - b.number);

  sortedPages.forEach(page => {
    doc.addPage();
    doc.setFillColor(15, 17, 23);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');

    let y = margin;

    // Page number
    doc.setTextColor(107, 114, 128);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text(`Página ${page.number}`, pageWidth / 2, y, { align: 'center' });
    y += 8;

    // Title
    if (page.title) {
      doc.setTextColor(196, 181, 253);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      const tLines = doc.splitTextToSize(page.title, contentWidth);
      doc.text(tLines, margin, y);
      y += tLines.length * 6 + 4;
    }

    // Content
    const text = stripHTML(page.content);
    if (text) {
      doc.setTextColor(226, 228, 234);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      const lines = doc.splitTextToSize(text, contentWidth);
      
      for (const line of lines) {
        if (y > pageHeight - margin - 10) {
          doc.addPage();
          doc.setFillColor(15, 17, 23);
          doc.rect(0, 0, pageWidth, pageHeight, 'F');
          y = margin;
        }
        doc.text(line, margin, y);
        y += 5;
      }
      y += 5;
    }

    // Choices
    if (!page.isEnding && page.choices.length > 0) {
      if (y > pageHeight - margin - 30) {
        doc.addPage();
        doc.setFillColor(15, 17, 23);
        doc.rect(0, 0, pageWidth, pageHeight, 'F');
        y = margin;
      }

      doc.setDrawColor(42, 45, 58);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;

      page.choices.forEach(choice => {
        const targetPage = project.pages.find(p => p.id === choice.targetPageId);
        const targetNum = targetPage ? targetPage.number : '?';

        // Conditions note
        if (choice.conditions.length > 0) {
          doc.setTextColor(156, 163, 175);
          doc.setFontSize(8);
          doc.setFont('helvetica', 'italic');
          const condTexts = choice.conditions.map(c => {
            if (c.type === 'hasItem') {
              const item = project.items.find(i => i.id === c.itemId);
              return `Requiere: ${item?.name || '?'}`;
            }
            if (c.type === 'variable') {
              const v = project.variables.find(vr => vr.id === c.variableId);
              return `Si ${v?.name || '?'} ${c.operator} ${c.value}`;
            }
            return '';
          });
          doc.text(`[${condTexts.join(', ')}]`, margin + 3, y);
          y += 5;
        }

        doc.setTextColor(167, 139, 250);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        const choiceText = `➤ ${choice.text || '...'} → Página ${targetNum}`;
        const cLines = doc.splitTextToSize(choiceText, contentWidth - 5);
        doc.text(cLines, margin + 3, y);
        y += cLines.length * 5 + 3;

        // Effects note
        if (choice.effects.length > 0) {
          doc.setTextColor(145, 180, 120);
          doc.setFontSize(8);
          doc.setFont('helvetica', 'italic');
          const effTexts = choice.effects.map(e => {
            if (e.type === 'giveItem') {
              const item = project.items.find(i => i.id === e.itemId);
              return `+${item?.name || '?'}`;
            }
            if (e.type === 'removeItem') {
              const item = project.items.find(i => i.id === e.itemId);
              return `-${item?.name || '?'}`;
            }
            if (e.type === 'modifyVariable') {
              const v = project.variables.find(vr => vr.id === e.variableId);
              return `${v?.name || '?'} ${e.operation} ${e.value}`;
            }
            return '';
          });
          doc.text(`(${effTexts.join(', ')})`, margin + 6, y);
          y += 5;
        }
      });
    }

    // Ending
    if (page.isEnding) {
      if (y > pageHeight - margin - 15) {
        doc.addPage();
        doc.setFillColor(15, 17, 23);
        doc.rect(0, 0, pageWidth, pageHeight, 'F');
        y = margin;
      }
      doc.setTextColor(167, 139, 250);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'italic');
      doc.text('— FIN —', pageWidth / 2, y + 10, { align: 'center' });
    }
  });

  doc.save(`${project.title.replace(/\s+/g, '_')}.pdf`);
}
