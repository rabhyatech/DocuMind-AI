import { getDocument, GlobalWorkerOptions, type PDFDocumentLoadingTask } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

let workerReady = false;

function ensureWorker(): void {
  if (workerReady) return;
  GlobalWorkerOptions.workerSrc = workerUrl;
  workerReady = true;
}

export function openPdf(url: string): PDFDocumentLoadingTask {
  ensureWorker();
  return getDocument({ url, useSystemFonts: true, disableRange: true, disableStream: true });
}
