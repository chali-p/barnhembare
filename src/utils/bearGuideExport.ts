/**
 * Pure client-side SVG -> High-DPI PNG & A4 Landscape PDF export utilities.
 * Zero external network calls or popup windows; works safely inside sandboxed iframes.
 */

const EXPORT_WIDTH = 2240;
const EXPORT_HEIGHT = 1580;

function serializeSvgToDataUrl(svgEl: SVGSVGElement): string {
  const cloned = svgEl.cloneNode(true) as SVGSVGElement;
  cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  cloned.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  cloned.setAttribute('width', String(EXPORT_WIDTH));
  cloned.setAttribute('height', String(EXPORT_HEIGHT));

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(cloned);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  return URL.createObjectURL(blob);
}

async function renderSvgToCanvas(svgEl: SVGSVGElement): Promise<HTMLCanvasElement> {
  // Wait for document web fonts (Prompt/Anuphan) if available
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly with fallback Thai fonts
    }
  }

  const svgObjectUrl = serializeSvgToDataUrl(svgEl);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('ไม่สามารถแปลงภาพคู่มือ SVG ได้'));
      image.src = svgObjectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = EXPORT_WIDTH;
    canvas.height = EXPORT_HEIGHT;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('ไม่สามารถเตรียมผืนผ้าใบสำหรับสร้างไฟล์ได้');
    }

    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);
    ctx.drawImage(img, 0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);

    return canvas;
  } finally {
    URL.revokeObjectURL(svgObjectUrl);
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 4000);
}

export async function exportSvgPosterAsPng(
  svgEl: SVGSVGElement,
  filename = 'คู่มือวิธีใช้น้องหมี-บ้านน้องหมี.png'
): Promise<void> {
  const canvas = await renderSvgToCanvas(svgEl);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('ไม่สามารถสร้างไฟล์ภาพ PNG ได้'));
    }, 'image/png');
  });
  triggerBlobDownload(blob, filename);
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function buildSinglePageA4LandscapePdf(
  jpegBytes: Uint8Array,
  imageWidth: number,
  imageHeight: number
): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const objectOffsets: number[] = [];

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    offset += bytes.length;
  };

  const pushText = (text: string) => {
    pushBytes(encoder.encode(text));
  };

  // A4 Landscape dimensions in PDF points (72 dpi): 841.89 x 595.28
  const pageWidthPt = 841.89;
  const pageHeightPt = 595.28;
  const marginPt = 14;
  const maxDrawWidth = pageWidthPt - marginPt * 2;
  const maxDrawHeight = pageHeightPt - marginPt * 2;
  const aspect = imageWidth / imageHeight;

  let drawWidth = maxDrawWidth;
  let drawHeight = drawWidth / aspect;
  if (drawHeight > maxDrawHeight) {
    drawHeight = maxDrawHeight;
    drawWidth = drawHeight * aspect;
  }
  const drawX = (pageWidthPt - drawWidth) / 2;
  const drawY = (pageHeightPt - drawHeight) / 2;

  const contentStream = `q\n${drawWidth.toFixed(2)} 0 0 ${drawHeight.toFixed(2)} ${drawX.toFixed(2)} ${drawY.toFixed(2)} cm\n/Im0 Do\nQ\n`;

  pushText('%PDF-1.4\n');

  // 1: Catalog
  objectOffsets[1] = offset;
  pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  objectOffsets[2] = offset;
  pushText('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page
  objectOffsets[3] = offset;
  pushText(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt.toFixed(2)} ${pageHeightPt.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // 4: Embedded JPEG XObject
  objectOffsets[4] = offset;
  pushText(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushText('\nendstream\nendobj\n');

  // 5: Page Content Stream
  objectOffsets[5] = offset;
  pushText(
    `5 0 obj\n<< /Length ${encoder.encode(contentStream).length} >>\nstream\n${contentStream}endstream\nendobj\n`
  );

  // Cross-reference table
  const xrefOffset = offset;
  pushText('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++) {
    const padded = String(objectOffsets[i]).padStart(10, '0');
    pushText(`${padded} 00000 n \n`);
  }

  pushText(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const merged = new Uint8Array(offset);
  let cursor = 0;
  for (const chunk of chunks) {
    merged.set(chunk, cursor);
    cursor += chunk.length;
  }

  return new Blob([merged], { type: 'application/pdf' });
}

export async function exportSvgPosterAsPdf(
  svgEl: SVGSVGElement,
  filename = 'คู่มือวิธีใช้น้องหมี-บ้านน้องหมี.pdf'
): Promise<void> {
  const canvas = await renderSvgToCanvas(svgEl);
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.94);
  const jpegBytes = dataUrlToUint8Array(jpegDataUrl);
  const pdfBlob = buildSinglePageA4LandscapePdf(jpegBytes, canvas.width, canvas.height);
  triggerBlobDownload(pdfBlob, filename);
}
