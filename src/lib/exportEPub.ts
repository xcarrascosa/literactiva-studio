import JSZip from 'jszip';
import { chapters, xml, type Chapter, type Manuscript } from './epub/content';
import { ebookTheme, stylesheet, type EbookTheme, type Profile } from './epub/theme';

const declaration = '<?xml version="1.0" encoding="UTF-8"?>';
const container = `${declaration}
<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`;

function documentFile(label: string, body: string, legacy: boolean) {
  const type = legacy
    ? '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">'
    : '<!DOCTYPE html>';
  return `${declaration}
${type}
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="es"${legacy ? '' : ' lang="es" xmlns:epub="http://www.idpf.org/2007/ops"'}>
<head><title>${xml(label)}</title><link rel="stylesheet" type="text/css" href="style.css" /></head>
<body>${body}</body>
</html>`;
}

function ncx(list: Chapter[], identifier: string, title: string) {
  return `${declaration}
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1" xml:lang="es">
<head>
  <meta name="dtb:uid" content="${identifier}"/>
  <meta name="dtb:depth" content="1"/>
  <meta name="dtb:totalPageCount" content="0"/>
  <meta name="dtb:maxPageNumber" content="0"/>
</head>
<docTitle><text>${xml(title)}</text></docTitle>
<navMap>
${list.map((c, i) => `<navPoint id="n${i + 1}" playOrder="${i + 1}"><navLabel><text>${xml(c.label)}</text></navLabel><content src="${c.id}.xhtml"/></navPoint>`).join('\n')}
</navMap></ncx>`;
}

export async function exportToEPub(book: Manuscript, design: EbookTheme, profile: Profile) {
  const theme = ebookTheme.parse(design);
  const legacy = profile === 'epub2';
  const { spine, list, toc } = chapters(book, theme, profile);
  const { project } = book;
  const identifier = xml(project.id);
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file('META-INF/container.xml', container);
  const manifest: string[] = [];
  function add(id: string, path: string, type: string, data: string, property?: string) {
    const props = property && !legacy ? ` properties="${property}"` : '';
    manifest.push(`<item id="${id}" href="${path}" media-type="${type}"${props}/>`);
    const image = type.startsWith('image/');
    zip.file('OEBPS/' + path, image ? data.split(',')[1] : data, {
      base64: image, compression: image ? 'STORE' : 'DEFLATE',
    });
  }
  add('style', 'style.css', 'text/css', stylesheet(theme, profile));
  add('cover-image', 'images/cover.jpg', 'image/jpeg', book.cover.data, 'cover-image');
  book.images.forEach((image, i) => {
    const type = image.path.endsWith('.jpg') ? 'jpeg' : image.path.endsWith('.gif') ? 'gif' : 'png';
    add('image-' + i, image.path, 'image/' + type, image.data);
  });
  add('ncx', 'toc.ncx', 'application/x-dtbncx+xml', ncx(list, identifier, project.title));
  for (const chapter of spine) {
    add(chapter.id, chapter.id + '.xhtml', 'application/xhtml+xml', documentFile(chapter.label, chapter.body, legacy));
  }
  if (!legacy) {
    const navigation = `<nav epub:type="toc"><h1>Índice</h1><ol>${toc}</ol></nav>
<nav epub:type="landmarks" hidden="hidden"><h2>Secciones</h2><ol>
${profile === 'kdp' ? '' : '<li><a epub:type="cover" href="cover.xhtml">Cubierta</a></li>'}
<li><a epub:type="toc" href="contents.xhtml">Índice</a></li>
<li><a epub:type="bodymatter" href="scene-1.xhtml">Inicio</a></li>
</ol></nav>`;
    add('nav', 'nav.xhtml', 'application/xhtml+xml', documentFile('Índice', navigation, false), 'nav');
  }
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const guide = legacy ? `<guide>
<reference type="cover" title="Cubierta" href="cover.xhtml"/>
<reference type="toc" title="Índice" href="contents.xhtml"/>
<reference type="text" title="Inicio" href="scene-1.xhtml"/>
</guide>` : '';
  zip.file('OEBPS/content.opf', `${declaration}
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="${legacy ? '2.0' : '3.0'}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">${identifier}</dc:identifier>
<dc:title>${xml(project.title)}</dc:title>
<dc:creator>${xml(project.author || 'Anónimo')}</dc:creator>
<dc:language>es</dc:language>
<dc:subject>${xml(project.genre)}</dc:subject>
${project.description ? '<dc:description>' + xml(project.description) + '</dc:description>' : ''}
${legacy ? '<meta name="cover" content="cover-image"/>' : '<meta property="dcterms:modified">' + modified + '</meta>'}
</metadata>
<manifest>${manifest.join('\n')}</manifest>
<spine toc="ncx">${spine.map(c => `<itemref idref="${c.id}"/>`).join('\n')}</spine>
${guide}</package>`);
  return zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip', compression: 'DEFLATE' });
}
