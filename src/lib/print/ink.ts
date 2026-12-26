import { PDFDocument, PDFName, PDFString } from 'pdf-lib';

export async function makeTransform(profile?: File) {
  if (!profile || profile.size > 12_000_000) throw new Error('Selecciona el perfil ICC de salida CMYK de tu imprenta (hasta 12 MB).');
  const bytes = new Uint8Array(await profile.arrayBuffer());
  const tag = (start: number) => String.fromCharCode(...bytes.slice(start, start + 4));
  if (tag(36) !== 'acsp' || tag(16) !== 'CMYK' || tag(12) !== 'prtr') throw new Error('Elige un perfil de impresora CMYK válido (.icc o .icm).');
  const lcms = await import('lcms-wasm');
  const wasm = await import('lcms-wasm/dist/lcms.wasm?url');
  const cms = await lcms.instantiate({ locateFile: () => wasm.default });
  // The convenience wrapper copies the entire profile onto the WASM stack.
  // Large press profiles need heap space instead. LittleCMS copies the data.
  const ptr = cms._malloc(bytes.length);
  if (!ptr) throw new Error('Memoria insuficiente para abrir el perfil ICC.');
  cms.HEAPU8.set(bytes, ptr);
  const dest = cms._cmsOpenProfileFromMem(ptr, bytes.length);
  cms._free(ptr);
  if (!dest) throw new Error('No se pudo leer el perfil de imprenta.');
  const source = cms.cmsCreate_sRGBProfile();
  const transform = cms.cmsCreateTransform(source, lcms.TYPE_RGB_8, dest, lcms.TYPE_CMYK_8,
    lcms.INTENT_RELATIVE_COLORIMETRIC, lcms.cmsFLAGS_BLACKPOINTCOMPENSATION);
  const name = cms.cmsGetProfileInfoASCII(dest, lcms.cmsInfoDescription, 'en', 'US') || 'Custom CMYK';
  cms.cmsCloseProfile(source);
  cms.cmsCloseProfile(dest);
  if (!transform) throw new Error('No se pudo preparar la conversión CMYK.');
  return {
    convert(rgb: Uint8Array) {
      const output = new Uint8Array(rgb.length / 3 * 4);
      for (let i = 0; i < rgb.length; i += 3 * 65536) {
        const chunk = rgb.subarray(i, i + 3 * 65536);
        output.set(cms.cmsDoTransform(transform, chunk, chunk.length / 3), i / 3 * 4);
      }
      return output;
    },
    attach(pdf: PDFDocument) {
      const ctx = pdf.context;
      const icc = ctx.register(ctx.flateStream(bytes, { N: 4 }));
      const intent = ctx.register(ctx.obj({ Type: 'OutputIntent', S: 'GTS_PDFX',
        OutputConditionIdentifier: PDFString.of('Custom'), Info: PDFString.of(name.replace(/[()\\]/g, ' ')),
        DestOutputProfile: icc }));
      pdf.catalog.set(PDFName.of('OutputIntents'), ctx.obj([intent]));
    },
    close() { cms.cmsDeleteTransform(transform); },
  };
}

export type Transform = Awaited<ReturnType<typeof makeTransform>>;

export async function decode(data: string) {
  const img = new Image();
  img.src = data;
  await img.decode();
  return img;
}

// Flatten transparency on paper white before colour conversion. A grayscale
// order uses a single channel, even when the author's original is RGB.
export function embedPicture(doc: PDFDocument, img: HTMLImageElement, gray: boolean, transform?: Transform) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = img.naturalWidth;
  const h = canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, w, h).data;
  canvas.width = 0;
  let pixels = new Uint8Array(w * h * (gray ? 1 : 3));
  for (let j = 0, i = 0; i < data.length; i += 4) {
    if (gray) pixels[j++] = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    else {
      pixels[j++] = data[i];
      pixels[j++] = data[i + 1];
      pixels[j++] = data[i + 2];
    }
  }
  if (transform) pixels = transform.convert(pixels);
  return doc.context.register(doc.context.flateStream(pixels, { Type: 'XObject', Subtype: 'Image',
    Width: w, Height: h, BitsPerComponent: 8, ColorSpace: gray ? 'DeviceGray' : transform ? 'DeviceCMYK' : 'DeviceRGB' }));
}
