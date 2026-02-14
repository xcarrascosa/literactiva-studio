import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { Project } from '@/types/project';

export async function exportToEPub(project: Project) {
  const zip = new JSZip();

  // mimetype (must be first, uncompressed)
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  // META-INF
  zip.file('META-INF/container.xml', `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`);

  const sortedPages = [...project.pages].sort((a, b) => a.number - b.number);
  const uuid = project.id;

  // content.opf
  const manifestItems = sortedPages.map((_, i) =>
    `    <item id="page${i}" href="page${i}.xhtml" media-type="application/xhtml+xml"/>`
  ).join('\n');

  const spineItems = sortedPages.map((_, i) =>
    `    <itemref idref="page${i}"/>`
  ).join('\n');

  const hasCharSheet = project.items.length > 0 || project.variables.length > 0;

  zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">urn:uuid:${uuid}</dc:identifier>
    <dc:title>${escXML(project.title)}</dc:title>
    <dc:creator>${escXML(project.author || 'Anónimo')}</dc:creator>
    <dc:language>es</dc:language>
    <dc:description>${escXML(project.description || '')}</dc:description>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z/, 'Z')}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="style" href="style.css" media-type="text/css"/>
    <item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>
${hasCharSheet ? '    <item id="charsheet" href="charsheet.xhtml" media-type="application/xhtml+xml"/>\n' : ''}${manifestItems}
  </manifest>
  <spine>
    <itemref idref="cover"/>
${hasCharSheet ? '    <itemref idref="charsheet"/>\n' : ''}${spineItems}
  </spine>
</package>`);

  // nav.xhtml (Table of Contents)
  const tocEntries = sortedPages.map((p, i) =>
    `      <li><a href="page${i}.xhtml">Pág. ${p.number}: ${escXML(p.title)}</a></li>`
  ).join('\n');

  zip.file('OEBPS/nav.xhtml', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>Índice</title><link rel="stylesheet" href="style.css"/></head>
<body>
  <nav epub:type="toc">
    <h1>Índice</h1>
    <ol>
${tocEntries}
    </ol>
  </nav>
</body>
</html>`);

  // style.css
  zip.file('OEBPS/style.css', `body { font-family: Georgia, serif; color: #222; line-height: 1.8; margin: 1em; }
h1 { font-size: 1.8em; color: #4c1d95; margin-bottom: 0.3em; }
h2 { font-size: 1.4em; color: #5b21b6; margin-bottom: 0.3em; }
.page-num { color: #888; font-size: 0.8em; }
.choices { margin-top: 1.5em; }
.choice { display: block; margin: 0.5em 0; padding: 0.5em; border: 1px solid #d1d5db; border-radius: 4px; color: #5b21b6; text-decoration: none; }
.ending { text-align: center; font-style: italic; color: #5b21b6; font-size: 1.2em; margin-top: 2em; }
.condition-note { color: #888; font-size: 0.8em; font-style: italic; margin-bottom: 0.3em; }
.effect-note { color: #059669; font-size: 0.8em; font-style: italic; }
.char-sheet { border: 1px solid #d1d5db; padding: 1em; border-radius: 8px; margin: 1em 0; }
.char-sheet h3 { color: #5b21b6; margin-bottom: 0.5em; }
.char-item { margin: 0.3em 0; }
.subtitle { font-style: italic; color: #666; }
.author { color: #888; }
`);

  // Cover
  zip.file('OEBPS/cover.xhtml', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>${escXML(project.title)}</title><link rel="stylesheet" href="style.css"/></head>
<body style="text-align:center; padding-top:30%;">
  <h1>${escXML(project.title)}</h1>
  ${project.description ? `<p class="subtitle">${escXML(project.description)}</p>` : ''}
  <p class="author">por ${escXML(project.author || 'Anónimo')}</p>
</body>
</html>`);

  // Character sheet
  if (hasCharSheet) {
    let sheetContent = '<h2>Hoja de Personaje</h2>\n<p class="subtitle">Usa esta página para apuntar tus estadísticas e inventario.</p>\n';

    if (project.variables.length > 0) {
      sheetContent += '<div class="char-sheet"><h3>Estadísticas</h3>\n';
      project.variables.forEach(v => {
        sheetContent += `<p class="char-item"><strong>${escXML(v.name)}:</strong> ______ (inicial: ${escXML(String(v.defaultValue))})</p>\n`;
      });
      sheetContent += '</div>\n';
    }

    if (project.items.length > 0) {
      sheetContent += '<div class="char-sheet"><h3>Inventario</h3>\n<p class="subtitle">Marca los objetos que obtengas:</p>\n';
      project.items.forEach(item => {
        sheetContent += `<p class="char-item">☐ <strong>${escXML(item.name)}</strong> — ${escXML(item.description || '')}</p>\n`;
      });
      sheetContent += '</div>\n';
    }

    zip.file('OEBPS/charsheet.xhtml', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Hoja de Personaje</title><link rel="stylesheet" href="style.css"/></head>
<body>${sheetContent}</body>
</html>`);
  }

  // Pages
  sortedPages.forEach((page, i) => {
    let html = `<p class="page-num">Página ${page.number}</p>\n`;

    if (page.title) html += `<h2>${escXML(page.title)}</h2>\n`;

    // Content - sanitize for XHTML
    const content = sanitizeForXHTML(page.content);
    if (content) html += `<div>${content}</div>\n`;

    if (page.isEnding) {
      html += '<p class="ending">— FIN —</p>\n';
    } else if (page.choices.length > 0) {
      html += '<div class="choices">\n';
      page.choices.forEach(choice => {
        const targetPage = project.pages.find(p => p.id === choice.targetPageId);
        const targetIdx = targetPage ? sortedPages.findIndex(sp => sp.id === targetPage.id) : -1;

        // Conditions
        if (choice.conditions.length > 0) {
          const condTexts = choice.conditions.map(c => {
            if (c.type === 'hasItem') {
              const item = project.items.find(it => it.id === c.itemId);
              return `Requiere: ${item?.name || '?'}`;
            }
            if (c.type === 'variable') {
              const v = project.variables.find(vr => vr.id === c.variableId);
              return `Si ${v?.name || '?'} ${c.operator} ${c.value}`;
            }
            return '';
          });
          html += `<p class="condition-note">[${condTexts.join(', ')}]</p>\n`;
        }

        if (targetIdx >= 0) {
          html += `<a class="choice" href="page${targetIdx}.xhtml">➤ ${escXML(choice.text || '...')} → Pág. ${targetPage!.number}</a>\n`;
        } else {
          html += `<span class="choice">➤ ${escXML(choice.text || '...')} → ???</span>\n`;
        }

        // Effects
        if (choice.effects.length > 0) {
          const effTexts = choice.effects.map(e => {
            if (e.type === 'giveItem') {
              const item = project.items.find(it => it.id === e.itemId);
              return `Obtienes: ${item?.name || '?'}`;
            }
            if (e.type === 'removeItem') {
              const item = project.items.find(it => it.id === e.itemId);
              return `Pierdes: ${item?.name || '?'}`;
            }
            if (e.type === 'modifyVariable') {
              const v = project.variables.find(vr => vr.id === e.variableId);
              return `${v?.name || '?'} ${e.operation} ${e.value}`;
            }
            return '';
          });
          html += `<p class="effect-note">(${effTexts.join(', ')})</p>\n`;
        }
      });
      html += '</div>\n';
    }

    zip.file(`OEBPS/page${i}.xhtml`, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Pág. ${page.number} - ${escXML(page.title)}</title><link rel="stylesheet" href="style.css"/></head>
<body>${html}</body>
</html>`);
  });

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
  saveAs(blob, `${project.title.replace(/\s+/g, '_')}.epub`);
}

function escXML(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function sanitizeForXHTML(html: string): string {
  if (!html) return '';
  // Close void elements, basic cleanup for XHTML compliance
  return html
    .replace(/<br\s*>/gi, '<br/>')
    .replace(/<hr\s*>/gi, '<hr/>')
    .replace(/<img([^>]*?)(?<!\/)>/gi, '<img$1/>')
    .replace(/&nbsp;/g, '&#160;');
}
