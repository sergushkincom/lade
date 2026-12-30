const THUMB_ERROR = "Could not draw that PDF.";

async function openPdf(data: ArrayBuffer) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  return pdfjs.getDocument({
    data: new Uint8Array(data.slice(0)),
    isEvalSupported: false,
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
    useSystemFonts: true,
  });
}

export async function renderPdfThumb(data: ArrayBuffer, size: number) {
  const loadingTask = await openPdf(data);

  try {
    const doc = await loadingTask.promise;
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const dpr = Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, 2);
    const side = Math.max(1, Math.round(size * dpr));
    const scale = side / Math.max(1, base.width);
    const viewport = page.getViewport({ scale });
    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = Math.max(1, Math.floor(viewport.width));
    pageCanvas.height = Math.max(1, Math.floor(viewport.height));
    const pageContext = pageCanvas.getContext("2d");
    if (!pageContext) throw new Error(THUMB_ERROR);
    pageContext.fillStyle = "#ffffff";
    pageContext.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    await page.render({ canvasContext: pageContext, viewport }).promise;
    const canvas = document.createElement("canvas");
    canvas.width = side;
    canvas.height = side;
    const context = canvas.getContext("2d");
    if (!context) throw new Error(THUMB_ERROR);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, side, side);
    context.drawImage(pageCanvas, 0, 0, side, side, 0, 0, side, side);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((next) => (next ? resolve(next) : reject(new Error(THUMB_ERROR))), "image/png");
    });
    return blob;
  } finally {
    await loadingTask.destroy().catch(() => undefined);
  }
}

export async function renderPdfPage(data: ArrayBuffer, maxWidth: number) {
  const loadingTask = await openPdf(data);

  try {
    const doc = await loadingTask.promise;
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const dpr = Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(maxWidth * dpr));
    const scale = width / Math.max(1, base.width);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const context = canvas.getContext("2d");
    if (!context) throw new Error(THUMB_ERROR);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: context, viewport }).promise;
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((next) => (next ? resolve(next) : reject(new Error(THUMB_ERROR))), "image/png");
    });
  } finally {
    await loadingTask.destroy().catch(() => undefined);
  }
}
