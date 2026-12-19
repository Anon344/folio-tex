import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ZoomIn, ZoomOut, Maximize2, Download, ExternalLink, FileText, Loader2 } from 'lucide-react';
import { SyncHighlight } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfViewerProps {
  pdfVersion: number;
  hasPdf: boolean;
  isCompiling: boolean;
  highlight: SyncHighlight | null;
  onInverseSync: (page: number, xPt: number, yPt: number) => void;
  onPageCountChange?: (count: number) => void;
}

interface PageMeta {
  pageNum: number;
  widthPt: number;
  heightPt: number;
}

export const PdfViewer: React.FC<PdfViewerProps> = React.memo(
  ({ pdfVersion, hasPdf, isCompiling, highlight, onInverseSync, onPageCountChange }) => {
    const scrollRef = useRef<HTMLDivElement | null>(null);
    const canvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());
    const pageContainerRefs = useRef<Map<number, HTMLDivElement>>(new Map());
    const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
    const activeTasksRef = useRef<Map<number, pdfjsLib.RenderTask>>(new Map());
    const renderedKeyRef = useRef<Map<number, string>>(new Map());
    const visiblePagesRef = useRef<Set<number>>(new Set([1, 2]));
    const renderGenerationRef = useRef(0);

    const [pages, setPages] = useState<PageMeta[]>([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
    const [scale, setScale] = useState(1.2);
    const [containerWidth, setContainerWidth] = useState(600);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [activeHighlight, setActiveHighlight] = useState<SyncHighlight | null>(null);

    useEffect(() => {
      const el = scrollRef.current;
      if (!el) return;
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = Math.floor(entry.contentRect.width);
          if (w > 120) setContainerWidth(w);
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    const effectiveScale = useCallback(
      (pageWidthPt: number) => {
        if (zoomMode === 'fit') {
          const avail = Math.max(240, containerWidth - 48);
          return Math.min(2.4, Math.max(0.5, avail / pageWidthPt));
        }
        return scale;
      },
      [zoomMode, containerWidth, scale]
    );

    const cancelAllRenderTasks = useCallback(() => {
      for (const task of activeTasksRef.current.values()) {
        try {
          task.cancel();
        } catch {
          // ignore
        }
      }
      activeTasksRef.current.clear();
    }, []);

    const renderPage = useCallback(
      async (doc: pdfjsLib.PDFDocumentProxy, meta: PageMeta, gen: number, docVersion: number) => {
        if (gen !== renderGenerationRef.current) return;
        const canvas = canvasRefs.current.get(meta.pageNum);
        if (!canvas) return;

        const s = effectiveScale(meta.widthPt);
        const renderKey = `${docVersion}:${s.toFixed(3)}`;
        if (renderedKeyRef.current.get(meta.pageNum) === renderKey) return;

        // Cancel any previous in-flight render on this same page
        const prevTask = activeTasksRef.current.get(meta.pageNum);
        if (prevTask) {
          try {
            prevTask.cancel();
          } catch {
            // ignore
          }
        }

        try {
          const page = await doc.getPage(meta.pageNum);
          if (gen !== renderGenerationRef.current) return;

          const dpr = Math.min(window.devicePixelRatio || 1, 2.2);
          const viewport = page.getViewport({ scale: s });
          const pixelWidth = Math.floor(viewport.width * dpr);
          const pixelHeight = Math.floor(viewport.height * dpr);

          // Double-buffer offscreen render so visible canvas NEVER flashes blank
          const offscreen = document.createElement('canvas');
          offscreen.width = pixelWidth;
          offscreen.height = pixelHeight;
          const offCtx = offscreen.getContext('2d');
          if (!offCtx) return;

          offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const task = page.render({
            canvas: offscreen,
            canvasContext: offCtx,
            viewport,
          });
          activeTasksRef.current.set(meta.pageNum, task);
          await task.promise;
          activeTasksRef.current.delete(meta.pageNum);

          if (gen !== renderGenerationRef.current) return;

          canvas.width = pixelWidth;
          canvas.height = pixelHeight;
          canvas.style.width = `${viewport.width}px`;
          canvas.style.height = `${viewport.height}px`;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(offscreen, 0, 0);
          }
          renderedKeyRef.current.set(meta.pageNum, renderKey);
        } catch {
          activeTasksRef.current.delete(meta.pageNum);
        }
      },
      [effectiveScale]
    );

    const renderVisiblePages = useCallback(
      (doc: pdfjsLib.PDFDocumentProxy, metas: PageMeta[], docVersion: number) => {
        const gen = ++renderGenerationRef.current;
        // Prioritize visible pages + 1 page above/below buffer
        const priorityNums = new Set<number>();
        for (const p of visiblePagesRef.current) {
          priorityNums.add(p);
          if (p > 1) priorityNums.add(p - 1);
          if (p < metas.length) priorityNums.add(p + 1);
        }
        if (priorityNums.size === 0 && metas.length > 0) {
          priorityNums.add(1);
          if (metas.length > 1) priorityNums.add(2);
        }

        const ordered = metas.filter((m) => priorityNums.has(m.pageNum));
        (async () => {
          for (const meta of ordered) {
            if (gen !== renderGenerationRef.current) return;
            await renderPage(doc, meta, gen, docVersion);
          }
        })();
      },
      [renderPage]
    );

    const renderVisibleRef = useRef(renderVisiblePages);
    renderVisibleRef.current = renderVisiblePages;
    const onPageCountRef = useRef(onPageCountChange);
    onPageCountRef.current = onPageCountChange;
    const pdfVersionRef = useRef(pdfVersion);
    pdfVersionRef.current = pdfVersion;

    // Fetch new PDF strictly when pdfVersion changes
    useEffect(() => {
      if (!hasPdf || pdfVersion === 0) return;
      let cancelled = false;

      const loadPdf = async () => {
        try {
          const res = await fetch(`/api/pdf?v=${pdfVersion}`, { cache: 'no-store' });
          if (!res.ok) throw new Error(`PDF fetch failed (${res.status})`);
          const buf = await res.arrayBuffer();
          if (cancelled) return;

          const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
          if (cancelled) {
            doc.destroy().catch(() => {});
            return;
          }

          const metas: PageMeta[] = [];
          for (let i = 1; i <= doc.numPages; i++) {
            const p = await doc.getPage(i);
            const vp = p.getViewport({ scale: 1 });
            metas.push({ pageNum: i, widthPt: vp.width, heightPt: vp.height });
          }

          cancelAllRenderTasks();
          renderedKeyRef.current.clear();

          const prevDoc = pdfDocRef.current;
          pdfDocRef.current = doc;
          setLoadError(null);
          setPages(metas);
          onPageCountRef.current?.(metas.length);

          requestAnimationFrame(() => {
            if (!cancelled && pdfDocRef.current === doc) {
              renderVisibleRef.current(doc, metas, pdfVersion);
            }
          });

          if (prevDoc && prevDoc !== doc) {
            setTimeout(() => prevDoc.destroy().catch(() => {}), 500);
          }
        } catch (err) {
          if (!cancelled) {
            setLoadError(err instanceof Error ? err.message : 'Failed to load PDF');
          }
        }
      };

      loadPdf();
      return () => {
        cancelled = true;
      };
    }, [pdfVersion, hasPdf, cancelAllRenderTasks]);

    // IntersectionObserver for lazy multi-page rendering
    useEffect(() => {
      const root = scrollRef.current;
      if (!root || pages.length === 0) return;

      const io = new IntersectionObserver(
        (entries) => {
          let changed = false;
          for (const entry of entries) {
            const pNum = Number((entry.target as HTMLElement).dataset.pageNum);
            if (!pNum) continue;
            if (entry.isIntersecting) {
              if (!visiblePagesRef.current.has(pNum)) {
                visiblePagesRef.current.add(pNum);
                changed = true;
              }
            } else {
              visiblePagesRef.current.delete(pNum);
            }
          }
          if (changed && pdfDocRef.current) {
            renderVisibleRef.current(pdfDocRef.current, pages, pdfVersionRef.current);
          }
        },
        { root, rootMargin: '300px 0px' }
      );

      for (const meta of pages) {
        const el = pageContainerRefs.current.get(meta.pageNum);
        if (el) io.observe(el);
      }

      return () => io.disconnect();
    }, [pages]);

    // Re-render visible pages on zoom / container resize
    useEffect(() => {
      if (pdfDocRef.current && pages.length > 0) {
        renderVisiblePages(pdfDocRef.current, pages, pdfVersionRef.current);
      }
    }, [zoomMode, scale, containerWidth, pages, renderVisiblePages]);

    const handleScroll = useCallback(() => {
      const scroller = scrollRef.current;
      if (!scroller || pages.length === 0) return;
      const mid = scroller.scrollTop + scroller.clientHeight * 0.35;
      for (const meta of pages) {
        const el = pageContainerRefs.current.get(meta.pageNum);
        if (!el) continue;
        if (el.offsetTop <= mid && el.offsetTop + el.offsetHeight >= mid) {
          setCurrentPage(meta.pageNum);
          break;
        }
      }
    }, [pages]);

    // Forward SyncTeX highlight + smooth scroll
    useEffect(() => {
      if (!highlight) return;
      setActiveHighlight(highlight);
      visiblePagesRef.current.add(highlight.page);
      if (pdfDocRef.current && pages.length > 0) {
        renderVisibleRef.current(pdfDocRef.current, pages, pdfVersionRef.current);
      }
      const el = pageContainerRefs.current.get(highlight.page);
      const scroller = scrollRef.current;
      const meta = pages.find((p) => p.pageNum === highlight.page);
      if (el && scroller && meta) {
        const s = effectiveScale(meta.widthPt);
        const targetTop = el.offsetTop + highlight.y * s - scroller.clientHeight * 0.35;
        scroller.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
      }
      const t = setTimeout(() => setActiveHighlight(null), 2600);
      return () => clearTimeout(t);
    }, [highlight, pages, effectiveScale]);

    const handlePageDoubleClick = (meta: PageMeta, e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const s = effectiveScale(meta.widthPt);
      onInverseSync(meta.pageNum, (e.clientX - rect.left) / s, (e.clientY - rect.top) / s);
    };

    const currentZoomPct =
      pages.length > 0 ? Math.round(effectiveScale(pages[0].widthPt) * 100) : Math.round(scale * 100);

    const zoomOut = () => {
      const base = pages.length > 0 ? effectiveScale(pages[0].widthPt) : scale;
      setZoomMode('manual');
      setScale(Math.max(0.4, Number((base - 0.15).toFixed(2))));
    };

    const zoomIn = () => {
      const base = pages.length > 0 ? effectiveScale(pages[0].widthPt) : scale;
      setZoomMode('manual');
      setScale(Math.min(3.0, Number((base + 0.15).toFixed(2))));
    };

    return (
      <div className="pdf-pane">
        <div className="pane-subheader">
          <div className="pdf-toolbar-group">
            <span className="pdf-page-pill">
              {pages.length > 0 ? `${currentPage} / ${pages.length}` : 'Preview'}
            </span>
            {isCompiling && (
              <span className="pdf-updating-badge">
                <Loader2 size={11} className="spin" /> Updating
              </span>
            )}
          </div>

          <div className="pdf-toolbar-group">
            <button className="icon-btn" onClick={zoomOut} title="Zoom Out">
              <ZoomOut size={14} />
            </button>
            <span className="zoom-label">{currentZoomPct}%</span>
            <button className="icon-btn" onClick={zoomIn} title="Zoom In">
              <ZoomIn size={14} />
            </button>
            <button
              className={`icon-btn ${zoomMode === 'fit' ? 'active' : ''}`}
              onClick={() => setZoomMode('fit')}
              title="Fit to Width"
            >
              <Maximize2 size={13} />
            </button>
            <div className="divider-v" />
            <a
              className="icon-btn"
              href={`/api/pdf?v=${pdfVersion}`}
              target="_blank"
              rel="noreferrer"
              title="Open PDF in New Tab"
            >
              <ExternalLink size={14} />
            </a>
            <a className="icon-btn" href="/api/pdf/download" title="Download PDF">
              <Download size={14} />
            </a>
          </div>
        </div>

        <div ref={scrollRef} className="pdf-scroll-area" onScroll={handleScroll}>
          {loadError && (
            <div className="pdf-empty-state">
              <p className="error-text">{loadError}</p>
            </div>
          )}

          {!hasPdf && !loadError && (
            <div className="pdf-empty-state">
              {isCompiling ? (
                <>
                  <Loader2 size={26} className="spin muted-icon" />
                  <p>Compiling your LaTeX manuscript…</p>
                </>
              ) : (
                <>
                  <FileText size={30} className="muted-icon" />
                  <p>No PDF yet. Press Cmd+S to compile.</p>
                </>
              )}
            </div>
          )}

          {hasPdf && pages.length > 0 && (
            <div className="pdf-pages-stack">
              {pages.map((meta) => {
                const s = effectiveScale(meta.widthPt);
                const w = Math.floor(meta.widthPt * s);
                const h = Math.floor(meta.heightPt * s);
                const showBox = activeHighlight && activeHighlight.page === meta.pageNum;

                return (
                  <div
                    key={meta.pageNum}
                    data-page-num={meta.pageNum}
                    ref={(el) => {
                      if (el) pageContainerRefs.current.set(meta.pageNum, el);
                      else pageContainerRefs.current.delete(meta.pageNum);
                    }}
                    className="pdf-page-card"
                    style={{ width: w, height: h }}
                    onDoubleClick={(e) => handlePageDoubleClick(meta, e)}
                    title="Double-click anywhere to jump to source line (SyncTeX)"
                  >
                    <canvas
                      ref={(el) => {
                        if (el) canvasRefs.current.set(meta.pageNum, el);
                        else canvasRefs.current.delete(meta.pageNum);
                      }}
                      className="pdf-page-canvas"
                    />
                    {showBox && activeHighlight && (
                      <div
                        key={activeHighlight.nonce}
                        className="synctex-highlight"
                        style={{
                          left: Math.max(0, activeHighlight.x * s - 4),
                          top: Math.max(0, activeHighlight.y * s - 3),
                          width: Math.min(w, activeHighlight.width * s + 8),
                          height: Math.max(16, activeHighlight.height * s + 6),
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }
);
