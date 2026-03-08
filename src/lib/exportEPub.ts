import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { Project } from '@/types/project';
import { preloadProjectImages, preloadCoverImage } from '@/lib/imageUtils';

export async function exportToEPub(project: Project) {
  const zip = new JSZip();

  // Preload all page images to base64
  const imageMap = await preloadProjectImages(project.pages);
  const coverB64 = await preloadCoverImage(project.cover.backgroundImage);

  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.file('META-INF/container.xml', `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`);

  const sortedPages = [...project.pages].sort((a, b) => a.number - b.number);
  const uuid = project.id;
  const hasCredits = !!project.credits;

  // Collect page images for manifest
  const pageImages: { idx: number; data: string; ext: string; mime: string }[] = [];
  sortedPages.forEach((page, i) => {
    const b64 = imageMap.get(page.id);
    if (b64) {
      const isJpeg = b64.includes('image/jpeg');
      const ext = isJpeg ? 'jpg' : 'png';
      const mime = isJpeg ? 'image/jpeg' : 'image/png';
      pageImages.push({ idx: i, data: b64, ext, mime });
    }
  });

  // Manifest & spine items for pages
  const manifestItems = sortedPages.map((_, i) =>
    `    <item id="page${i}" href="page${i}.xhtml" media-type="application/xhtml+xml"/>`
  ).join('\n');
  const spineItems = sortedPages.map((_, i) =>
    `    <itemref idref="page${i}"/>`
  ).join('\n');

  // Cover image in manifest if available
  const hasCoverImage = !!project.cover.backgroundImage;
  const coverImageManifest = hasCoverImage
    ? '    <item id="cover-image" href="cover-image.jpg" media-type="image/jpeg" properties="cover-image"/>\n'
    : '';

  // Page images manifest entries
  const pageImagesManifest = pageImages.map(pi =>
    `    <item id="page-img-${pi.idx}" href="page-img-${pi.idx}.${pi.ext}" media-type="${pi.mime}"/>`
  ).join('\n');
  const pageImagesManifestStr = pageImagesManifest ? pageImagesManifest + '\n' : '';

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
${coverImageManifest}${pageImagesManifestStr}${hasCredits ? '    <item id="credits" href="credits.xhtml" media-type="application/xhtml+xml"/>\n' : ''}${manifestItems}
    <item id="index" href="index.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine>
    <itemref idref="cover"/>
${hasCredits ? '    <itemref idref="credits"/>\n' : ''}${spineItems}
    <itemref idref="index"/>
  </spine>
</package>`);

  // Style
  zip.file('OEBPS/style.css', `body { font-family: Georgia, serif; color: #222; line-height: 1.8; margin: 1em; }
h1 { font-size: 1.8em; color: #4c1d95; margin-bottom: 0.3em; }
h2 { font-size: 1.4em; color: #5b21b6; margin-bottom: 0.3em; }
.page-num { color: #888; font-size: 0.8em; }
.choices { margin-top: 1.5em; }
.choice { display: block; margin: 0.5em 0; padding: 0.5em; border: 1px solid #d1d5db; border-radius: 4px; color: #5b21b6; text-decoration: none; }
.ending { text-align: center; font-style: italic; color: #5b21b6; font-size: 1.2em; margin-top: 2em; }
.subtitle { font-style: italic; color: #666; }
.author { color: #888; }
.drop-cap::first-letter { font-size: 3em; float: left; line-height: 0.8; margin-right: 0.1em; color: #4c1d95; font-weight: bold; }
.cover-overlay { background: rgba(0,0,0,0.9); color: white; padding: 1em 1.5em; display: inline-block; font-family: Helvetica, Arial, sans-serif; }
.cover-overlay h1 { color: white; }
.cover-overlay .subtitle { color: #ddd; }
.cover-overlay .author { color: #bbb; }
.index-entry { margin: 0.3em 0; }
.index-h2 { margin-left: 1.5em; }
.page-image { max-width: 100%; margin: 0.8em 0 1em 0; display: block; }
`);

  // Cover page
  let coverBody = '';
  if (hasCoverImage) {
    coverBody += '<div style="text-align:center;"><img src="cover-image.jpg" alt="Cover" style="max-width:100%;max-height:90vh;"/></div>\n';
  }
  if (project.cover.showTextOverlay && (project.cover.titleText || project.cover.subtitleText || project.cover.authorText)) {
    coverBody += '<div class="cover-overlay" style="text-align:center;margin-top:1em;">\n';
    if (project.cover.titleText) coverBody += `  <h1>${escXML(project.cover.titleText)}</h1>\n`;
    if (project.cover.subtitleText) coverBody += `  <p class="subtitle">${escXML(project.cover.subtitleText)}</p>\n`;
    if (project.cover.authorText) coverBody += `  <p class="author">${escXML(project.cover.authorText)}</p>\n`;
    coverBody += '</div>\n';
  }
  if (!coverBody) {
    coverBody = `<div style="text-align:center;padding-top:30%;"><h1>${escXML(project.title)}</h1><p class="author">por ${escXML(project.author || 'Anónimo')}</p></div>`;
  }

  zip.file('OEBPS/cover.xhtml', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>${escXML(project.title)}</title><link rel="stylesheet" href="style.css"/></head>
<body>${coverBody}</body>
</html>`);

  // Save cover image if base64
  if (hasCoverImage && project.cover.backgroundImage!.startsWith('data:')) {
    const base64 = project.cover.backgroundImage!.split(',')[1];
    zip.file('OEBPS/cover-image.jpg', base64, { base64: true });
  }

  // Save page images (all pre-converted to base64)
  for (const pi of pageImages) {
    if (pi.data.startsWith('data:')) {
      const base64 = pi.data.split(',')[1];
      zip.file(`OEBPS/page-img-${pi.idx}.${pi.ext}`, base64, { base64: true });
    }
  }

  if (hasCredits) {
    const creditsContent = sanitizeForXHTML(project.credits);
    zip.file('OEBPS/credits.xhtml', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Créditos</title><link rel="stylesheet" href="style.css"/></head>
<body>
<h1>Créditos</h1>
${creditsContent}
</body>
</html>`);
  }

  // Collect index entries (H1/H2 only) — deduplicated
  const indexEntries: { level: number; text: string; pageIdx: number; pageNum: number }[] = [];
  const firstPageIdx = 0; // for ending links

  // Pages
  sortedPages.forEach((page, i) => {
    let html = `<p class="page-num">Escena ${page.number}</p>\n`;

    const titleNorm = (page.title || '').trim().toLowerCase();

    // Check if the content already starts with a heading matching the title
    const contentStr = page.content || '';
    const firstHeadingMatch = contentStr.match(/^<h([12])[^>]*>(.*?)<\/h\1>/i);
    let contentAlreadyHasTitle = false;
    if (firstHeadingMatch) {
      const div = document.createElement('div');
      div.innerHTML = firstHeadingMatch[2];
      const headingText = (div.textContent || '').trim().toLowerCase();
      if (headingText === titleNorm) contentAlreadyHasTitle = true;
    }

    const pageImg = pageImages.find(pi => pi.idx === i);
    const imgTag = pageImg ? `<img class="page-image" src="page-img-${i}.${pageImg.ext}" alt="${escXML(page.title || '')}" style="width:100%;max-height:50vh;object-fit:cover;border-radius:4px;margin:0.8em 0;"/>\n` : '';
    const imgPos = page.image?.position || 'after-title';

    if (imgPos === 'before-title') html += imgTag;

    // Only render title separately if content doesn't already have it
    if (page.title && !contentAlreadyHasTitle) {
      html += `<h2>${escXML(page.title)}</h2>\n`;
    }

    if (imgPos === 'after-title') html += imgTag;

    // Add title to index (once)
    if (page.title) {
      indexEntries.push({ level: 1, text: page.title, pageIdx: i, pageNum: page.number });
    }

    // Extract H1/H2 from content for index, skipping duplicates of the title
    const headingRegex = /<h([12])[^>]*>(.*?)<\/h\1>/gi;
    let match;
    while ((match = headingRegex.exec(contentStr)) !== null) {
      const div = document.createElement('div');
      div.innerHTML = match[2];
      const plainText = div.textContent || '';
      if (plainText.trim().toLowerCase() === titleNorm) continue; // skip duplicate
      indexEntries.push({ level: parseInt(match[1]), text: plainText, pageIdx: i, pageNum: page.number });
    }

    // Content with drop cap class
    const content = sanitizeForXHTML(page.content);
    if (content) html += `<div class="drop-cap">${content}</div>\n`;

    if (imgPos === 'end-of-text' && imgTag) html += imgTag;

    if (page.isEnding) {
      let endLabel = '— FIN —';
      if (page.category === 'death') endLabel = '— HAS MUERTO —';
      else if (page.category === 'checkpoint') endLabel = '— CONTINUARÁ —';
      html += `<p class="ending"><a href="page${firstPageIdx}.xhtml" style="color:inherit;text-decoration:none;">${escXML(endLabel)}</a></p>\n`;
      html += `<p style="text-align:center;font-size:0.8em;color:#888;"><a href="page${firstPageIdx}.xhtml" style="color:#888;text-decoration:none;">Volver al inicio</a></p>\n`;
    } else if (page.choices.length > 0) {
      html += '<div class="choices">\n';
      page.choices.forEach(choice => {
        const targetPage = project.pages.find(p => p.id === choice.targetPageId);
        const targetIdx = targetPage ? sortedPages.findIndex(sp => sp.id === targetPage.id) : -1;

        if (targetIdx >= 0) {
          html += `<a class="choice" href="page${targetIdx}.xhtml">➤ ${escXML(choice.text || '...')}</a>\n`;
        } else {
          html += `<span class="choice">➤ ${escXML(choice.text || '...')}</span>\n`;
        }
      });
      html += '</div>\n';
    }

    zip.file(`OEBPS/page${i}.xhtml`, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Esc. ${page.number} - ${escXML(page.title)}</title><link rel="stylesheet" href="style.css"/></head>
<body>${html}</body>
</html>`);
  });

  // Index page at the end
  let indexHTML = '<h1>Índice</h1>\n<div>\n';
  indexEntries.forEach(entry => {
    const cls = entry.level === 2 ? ' class="index-entry index-h2"' : ' class="index-entry"';
    indexHTML += `<p${cls}><a href="page${entry.pageIdx}.xhtml">${escXML(entry.text)}</a> — Esc. ${entry.pageNum}</p>\n`;
  });
  indexHTML += '</div>\n';

  zip.file('OEBPS/index.xhtml', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Índice</title><link rel="stylesheet" href="style.css"/></head>
<body>${indexHTML}</body>
</html>`);

  // Nav (TOC for readers) - also only H1/H2
  const tocEntries = indexEntries.map(entry =>
    `      <li><a href="page${entry.pageIdx}.xhtml">${escXML(entry.text)}</a></li>`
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

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
  saveAs(blob, `${project.title.replace(/\s+/g, '_')}.epub`);
}

function escXML(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function sanitizeForXHTML(html: string): string {
  if (!html) return '';
  return html
    .replace(/<br\s*>/gi, '<br/>')
    .replace(/<hr\s*>/gi, '<hr/>')
    .replace(/<img([^>]*?)(?<!\/)>/gi, '<img$1/>')
    .replace(/&nbsp;/g, '&#160;');
}
