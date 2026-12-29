const LONG_SIDE = 1600;

/** Turns the pages of a PDF (PowerPoint, Keynote, Google Slides and Canva can all save one) into pictures, one at a time. */
export async function pdfToPictures(file: File, maxPages: number, onPage: (picture: Blob, page: number, pages: number) => Promise<void>): Promise<{ pages: number }> {
  if (file.size > 60 * 1024 * 1024) throw new Error("This PDF is larger than 60 MB. Save it again with smaller pictures.");
  const [pdfjs, { default: PdfWorker }] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker"),
  ]);
  const worker = pdfjs.PDFWorker.fromPort({ port: new PdfWorker() });
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), worker, isEvalSupported: false });
  try {
    let doc;
    try {
      doc = await task.promise;
    } catch (e) {
      throw new Error((e as Error)?.name === "PasswordException"
        ? "This PDF has a password. Save it without one and try again."
        : "This PDF couldn't be opened. Save it again and try once more.");
    }
    const pages = Math.min(doc.numPages, maxPages);
    for (let n = 1; n <= pages; n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: LONG_SIDE / Math.max(base.width, base.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvasContext: canvas.getContext("2d")!, viewport, background: "#ffffff" }).promise;
      const picture = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
      canvas.width = canvas.height = 0;
      page.cleanup();
      if (!picture) throw new Error("A page of this PDF couldn't be turned into a picture.");
      await onPage(picture, n, pages);
    }
    return { pages: doc.numPages };
  } finally {
    await task.destroy();
    worker.destroy();
  }
}
