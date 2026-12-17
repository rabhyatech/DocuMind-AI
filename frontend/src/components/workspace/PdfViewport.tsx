import { useEffect, useRef, useState } from "react";
import { openPdf } from "../../pdf/loadPdf.ts";

export function PdfViewport({
  url,
  page,
  zoom,
  onPageCount,
}: {
  url: string;
  page: number;
  zoom: number;
  onPageCount: (count: number) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [frameWidth, setFrameWidth] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [painting, setPainting] = useState(true);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(() => setFrameWidth(frame.clientWidth));
    observer.observe(frame);
    setFrameWidth(frame.clientWidth);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || frameWidth < 40) return;
    const task = openPdf(url);
    let cancelled = false;
    setError(null);
    setPainting(true);

    void (async () => {
      try {
        const pdf = await task.promise;
        if (cancelled) return;
        onPageCount(pdf.numPages);
        const safePage = Math.min(Math.max(page, 1), pdf.numPages);
        const pdfPage = await pdf.getPage(safePage);
        const base = pdfPage.getViewport({ scale: 1 });
        const fitted = Math.max((frameWidth - 32) / base.width, 0.2) * zoom;
        const viewport = pdfPage.getViewport({ scale: fitted });
        const context = canvas.getContext("2d");
        if (!context) throw new Error("This browser could not open a drawing surface.");
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        const paint = pdfPage.getViewport({ scale: fitted * ratio });
        await pdfPage.render({ canvasContext: context, canvas, viewport: paint }).promise;
        if (!cancelled) setPainting(false);
      } catch (caught) {
        if (!cancelled) {
          setPainting(false);
          setError(caught instanceof Error ? caught.message : "This PDF could not be rendered.");
        }
      }
    })();

    return () => {
      cancelled = true;
      void task.destroy();
    };
  }, [frameWidth, onPageCount, page, url, zoom]);

  return (
    <div ref={frameRef} className="min-h-0 flex-1 overflow-auto bg-canvas px-4 py-4">
      {error ? (
        <p className="rounded-xl border border-ink/10 bg-white p-4 text-sm leading-6 text-ink/70" role="alert">
          {error}
        </p>
      ) : (
        <div className="grid justify-items-center gap-3">
          {painting ? (
            <p className="text-sm text-ink/55" role="status">
              Rendering page {page}
            </p>
          ) : null}
          <canvas ref={canvasRef} className="mx-auto block max-w-full rounded-lg bg-white shadow-[0_18px_40px_-32px_rgba(24,24,27,0.6)]" />
        </div>
      )}
    </div>
  );
}
