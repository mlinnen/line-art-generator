import { jsPDF } from 'jspdf';
import { getPageFormatById, type BorderStyleId, type PageFormatId } from './styles';

export interface PrintRenderOptions {
  pageFormat: PageFormatId;
  bwCleanup: boolean;
  threshold: number; // 120 - 245 (higher captures fainter ink lines)
  borderStyle: BorderStyleId;
  pageTitle: string;
  dpi?: number;
}

export function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode generated image.'));
    img.src = src;
  });
}

/**
 * Resizes and compresses a user-selected reference image client-side so uploads stay fast
 * and comfortably below the backend size limit while keeping rich visual fidelity.
 */
export async function prepareReferenceImage(
  file: File,
  maxDimension = 1536
): Promise<{ mimeType: string; data: string; previewDataUrl: string }> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas rendering is unavailable in this browser.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const outputMime = file.type === 'image/png' && file.size < 2 * 1024 * 1024 ? 'image/png' : 'image/jpeg';
    const dataUrl = canvas.toDataURL(outputMime, outputMime === 'image/jpeg' ? 0.88 : undefined);
    const data = dataUrl.split(',')[1] || '';

    return {
      mimeType: outputMime,
      data,
      previewDataUrl: dataUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Renders the final 2D printable coloring-book page canvas at the exact physical paper
 * aspect ratio with optional pure black-and-white ink cleanup, print-safe margins,
 * optional single/double decorative ink frame, and optional page title.
 */
export async function renderPrintablePageCanvas(
  sourceUrl: string,
  options: PrintRenderOptions
): Promise<HTMLCanvasElement> {
  const img = await loadImageElement(sourceUrl);
  const format = getPageFormatById(options.pageFormat);
  const dpi = options.dpi ?? 240; // ~2040x2640 for US Letter — sharp print without huge memory spikes

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(format.widthIn * dpi);
  canvas.height = Math.round(format.heightIn * dpi);
  const ctx = canvas.getContext('2d', { willReadFrequently: options.bwCleanup });
  if (!ctx) {
    throw new Error('Could not initialize 2D print canvas.');
  }

  // Solid pure white archival sheet
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Print-safe outer margin (0.38 in)
  const margin = Math.round(0.38 * dpi);
  const titleText = options.pageTitle.trim();
  const titleBand = titleText ? Math.round(0.46 * dpi) : 0;

  let drawLeft = margin;
  let drawTop = margin;
  let drawWidth = canvas.width - margin * 2;
  let drawHeight = canvas.height - margin * 2 - titleBand;

  if (options.borderStyle !== 'none') {
    const innerPad = Math.round(0.18 * dpi);
    drawLeft += innerPad;
    drawTop += innerPad;
    drawWidth -= innerPad * 2;
    drawHeight -= innerPad * 2;
  }

  // Fit source line art cleanly inside the safe printable box without distortion or cropping
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxAspect = drawWidth / Math.max(1, drawHeight);
  let targetW = drawWidth;
  let targetH = drawHeight;
  if (imgAspect > boxAspect) {
    targetH = Math.round(drawWidth / imgAspect);
  } else {
    targetW = Math.round(drawHeight * imgAspect);
  }
  const offsetX = Math.round(drawLeft + (drawWidth - targetW) / 2);
  const offsetY = Math.round(drawTop + (drawHeight - targetH) / 2);

  // Render artwork to an offscreen canvas first so ink thresholding only touches the illustration
  const artCanvas = document.createElement('canvas');
  artCanvas.width = Math.max(1, targetW);
  artCanvas.height = Math.max(1, targetH);
  const artCtx = artCanvas.getContext('2d', { willReadFrequently: true });
  if (artCtx) {
    artCtx.fillStyle = '#FFFFFF';
    artCtx.fillRect(0, 0, artCanvas.width, artCanvas.height);
    artCtx.imageSmoothingEnabled = true;
    artCtx.imageSmoothingQuality = 'high';
    artCtx.drawImage(img, 0, 0, artCanvas.width, artCanvas.height);

    if (options.bwCleanup) {
      const imageData = artCtx.getImageData(0, 0, artCanvas.width, artCanvas.height);
      const px = imageData.data;
      const t = Math.max(100, Math.min(248, options.threshold));
      // Narrow anti-aliased transition band around threshold for razor-sharp print lines
      // without jagged stair-stepping on curves.
      const low = Math.max(0, t - 26);
      const high = Math.min(255, t + 14);
      const span = Math.max(1, high - low);

      for (let i = 0; i < px.length; i += 4) {
        const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        let v: number;
        if (lum >= high) {
          v = 255;
        } else if (lum <= low) {
          v = 0;
        } else {
          // Slight S-curve contrast push so lines stay bold and background turns pure white
          const n = (lum - low) / span;
          v = Math.round(n * n * (3 - 2 * n) * 255);
        }
        px[i] = v;
        px[i + 1] = v;
        px[i + 2] = v;
        px[i + 3] = 255;
      }
      artCtx.putImageData(imageData, 0, 0);
    }

    ctx.drawImage(artCanvas, offsetX, offsetY);
  } else {
    ctx.drawImage(img, offsetX, offsetY, targetW, targetH);
  }

  // Optional crisp coloring-book page border
  if (options.borderStyle !== 'none') {
    const outerStroke = Math.max(3, Math.round(0.03 * dpi));
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = outerStroke;
    ctx.strokeRect(
      margin,
      margin,
      canvas.width - margin * 2,
      canvas.height - margin * 2 - titleBand
    );

    if (options.borderStyle === 'double') {
      const gap = Math.round(0.085 * dpi);
      const innerStroke = Math.max(2, Math.round(0.015 * dpi));
      ctx.lineWidth = innerStroke;
      ctx.strokeRect(
        margin + gap,
        margin + gap,
        canvas.width - (margin + gap) * 2,
        canvas.height - (margin + gap) * 2 - titleBand
      );
    }
  }

  // Optional printable coloring-book caption / title at bottom
  if (titleText) {
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.round(0.22 * dpi);
    ctx.font = `600 ${fontSize}px "Fraunces", Georgia, serif`;
    const y = canvas.height - margin - titleBand / 2 + Math.round(0.06 * dpi);
    ctx.fillText(titleText.slice(0, 80), canvas.width / 2, y, canvas.width - margin * 2);
  }

  return canvas;
}

function makeSafeFilename(title: string, fallback: string, ext: string): string {
  const base = (title || fallback)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'coloring-page'}.${ext}`;
}

export async function downloadPrintablePng(
  sourceUrl: string,
  options: PrintRenderOptions,
  fallbackName: string
): Promise<void> {
  const canvas = await renderPrintablePageCanvas(sourceUrl, { ...options, dpi: 260 });
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed.'))), 'image/png');
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = makeSafeFilename(options.pageTitle, fallbackName, 'png');
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadPrintablePdf(
  sourceUrl: string,
  options: PrintRenderOptions,
  fallbackName: string
): Promise<void> {
  const format = getPageFormatById(options.pageFormat);
  const canvas = await renderPrintablePageCanvas(sourceUrl, { ...options, dpi: 260 });
  const dataUrl = canvas.toDataURL('image/png');

  const pdf = new jsPDF({
    orientation: format.orientation,
    unit: format.pdfUnit,
    format: format.pdfFormat,
    compress: true,
  });

  pdf.addImage(dataUrl, 'PNG', 0, 0, format.pdfWidth, format.pdfHeight, undefined, 'FAST');
  pdf.save(makeSafeFilename(options.pageTitle, fallbackName, 'pdf'));
}

export function createPrintablePdfFileFromDataUrl(
  dataUrl: string,
  pageFormat: PageFormatId,
  pageTitle: string,
  fallbackName: string
): File {
  const format = getPageFormatById(pageFormat);
  const pdf = new jsPDF({
    orientation: format.orientation,
    unit: format.pdfUnit,
    format: format.pdfFormat,
    compress: true,
  });
  pdf.addImage(dataUrl, 'PNG', 0, 0, format.pdfWidth, format.pdfHeight, undefined, 'FAST');
  const blob = pdf.output('blob');
  return new File([blob], makeSafeFilename(pageTitle, fallbackName, 'pdf'), {
    type: 'application/pdf',
  });
}

export function shareOrOpenPdfFile(
  pdfFile: File,
  title: string
): Promise<'shared' | 'opened'> {
  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
    share?: (data?: ShareData) => Promise<void>;
  };
  const shareData: ShareData = { files: [pdfFile], title };
  if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare(shareData))) {
    return nav.share(shareData).then(() => 'shared');
  }
  const url = URL.createObjectURL(pdfFile);
  window.open(url, '_blank', 'noopener');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return Promise.resolve('opened');
}
