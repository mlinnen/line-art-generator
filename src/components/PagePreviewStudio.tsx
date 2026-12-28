import { useEffect, useState } from 'react';
import {
  Download,
  FileDown,
  Loader2,
  Printer,
  RefreshCw,
  Share,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  getPageFormatById,
  getStyleById,
  type BorderStyleId,
  type PageFormatId,
  type StyleId,
} from '../lib/styles';
import {
  downloadPrintablePdf,
  downloadPrintablePng,
  renderPrintablePageCanvas,
} from '../lib/printProcessor';

export interface ActivePage {
  id: string;
  sourceUrl: string;
  prompt: string;
  styleId: StyleId;
  pageFormat: PageFormatId;
  resolution: string;
  complexity: string;
  createdAt: string;
}

interface PagePreviewStudioProps {
  activePage: ActivePage | null;
  pageFormat: PageFormatId;
  isGenerating: boolean;
  bwCleanup: boolean;
  onBwCleanupChange: (val: boolean) => void;
  threshold: number;
  onThresholdChange: (val: number) => void;
  borderStyle: BorderStyleId;
  onBorderStyleChange: (val: BorderStyleId) => void;
  pageTitle: string;
  onPageTitleChange: (val: string) => void;
  onPrint: () => void;
  onUseAsReference: (page: ActivePage) => void;
  onPreviewRendered?: (dataUrl: string | null) => void;
  printFallbackVisible?: boolean;
  onSharePrintPdf?: () => void;
  onDismissPrintFallback?: () => void;
  onError: (msg: string | null) => void;
}

export function PagePreviewStudio({
  activePage,
  pageFormat,
  isGenerating,
  bwCleanup,
  onBwCleanupChange,
  threshold,
  onThresholdChange,
  borderStyle,
  onBorderStyleChange,
  pageTitle,
  onPageTitleChange,
  onPrint,
  onUseAsReference,
  onPreviewRendered,
  printFallbackVisible,
  onSharePrintPdf,
  onDismissPrintFallback,
  onError,
}: PagePreviewStudioProps) {
  const [renderedPreviewUrl, setRenderedPreviewUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null);

  const displayFormat = getPageFormatById(pageFormat);
  const printOpts = { pageFormat, bwCleanup, threshold, borderStyle, pageTitle };

  useEffect(() => {
    if (!activePage?.sourceUrl) {
      setRenderedPreviewUrl(null);
      onPreviewRendered?.(null);
      return;
    }

    let cancelled = false;
    let hdTimer: number | null = null;
    setRendering(true);

    const timer = window.setTimeout(async () => {
      try {
        const canvas = await renderPrintablePageCanvas(activePage.sourceUrl, {
          ...printOpts,
          dpi: 130,
        });
        if (!cancelled) {
          const url = canvas.toDataURL('image/png');
          setRenderedPreviewUrl(url);
          onPreviewRendered?.(url);

          // Pre-render and pre-decode a crisp 220 DPI sheet quietly so Print Page can invoke window.print() synchronously.
          hdTimer = window.setTimeout(async () => {
            if (cancelled) return;
            try {
              const hdCanvas = await renderPrintablePageCanvas(activePage.sourceUrl, {
                ...printOpts,
                dpi: 220,
              });
              if (cancelled) return;
              const hdUrl = hdCanvas.toDataURL('image/png');
              const probe = new Image();
              probe.src = hdUrl;
              await probe.decode();
              if (!cancelled) {
                onPreviewRendered?.(hdUrl);
              }
            } catch (hdErr) {
              console.warn('Could not pre-render HD print sheet:', hdErr);
            }
          }, 240);
        }
      } catch (err) {
        if (!cancelled) {
          onError(err instanceof Error ? err.message : 'Preview rendering failed.');
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    }, 90);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (hdTimer !== null) {
        window.clearTimeout(hdTimer);
      }
    };
  }, [activePage?.sourceUrl, pageFormat, bwCleanup, threshold, borderStyle, pageTitle]);

  const handleDownloadPng = async () => {
    if (!activePage) return;
    setExporting('png');
    onError(null);
    try {
      await downloadPrintablePng(activePage.sourceUrl, printOpts, activePage.prompt);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not download PNG.');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!activePage) return;
    setExporting('pdf');
    onError(null);
    try {
      await downloadPrintablePdf(activePage.sourceUrl, printOpts, activePage.prompt);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not create PDF.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <aside className="preview-column" aria-label="Printable coloring page preview">
      <div className="preview-surface">
        <div className="preview-topbar">
          <div>
            <p className="preview-eyebrow">Print Sheet Preview</p>
            <p className="preview-spec">
              {displayFormat.label} · {displayFormat.dimensionsLabel}
            </p>
          </div>
          {activePage && (
            <span className="style-badge">{getStyleById(activePage.styleId).label}</span>
          )}
        </div>

        <div className="paper-stage">
          <div
            className="paper-sheet"
            style={{ aspectRatio: `${displayFormat.widthIn} / ${displayFormat.heightIn}` }}
          >
            {isGenerating ? (
              <div className="paper-state" role="status" aria-live="polite">
                <Loader2 size={28} className="spin ink-icon" />
                <p className="paper-state-title">Inking your coloring page…</p>
                <p className="paper-state-copy">
                  Drawing clean continuous outlines sized for {displayFormat.shortLabel}.
                </p>
              </div>
            ) : activePage && renderedPreviewUrl ? (
              <>
                <img
                  src={renderedPreviewUrl}
                  alt={activePage.prompt || 'Generated printable coloring page'}
                  className="paper-sheet-img"
                />
                {rendering && (
                  <span className="preview-updating" aria-hidden="true">
                    Updating…
                  </span>
                )}
              </>
            ) : (
              <div className="paper-empty">
                <svg
                  viewBox="0 0 220 180"
                  className="empty-illustration"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="110" cy="78" r="34" stroke="#141413" strokeWidth="1.8" strokeDasharray="5 5" />
                  <path
                    d="M110 34v12M110 110v12M66 78h12M142 78h12M79 47l8 8M133 101l8 8M141 47l-8 8M87 101l-8 8"
                    stroke="#141413"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M42 146c22-18 46-18 68 0s46 18 68 0"
                    stroke="#C84B31"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M64 156c18-10 34-10 46 0"
                    stroke="#141413"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </svg>
                <p className="paper-state-title">Ready for your first sheet</p>
                <p className="paper-state-copy">
                  Pick a style, describe an idea or upload a photo, and your print-ready 2D
                  coloring page appears right here.
                </p>
              </div>
            )}
          </div>
        </div>

        {activePage && (
          <>
            <div className="print-actions">
              <button
                type="button"
                id="print-page-btn"
                className="btn btn-ink"
                onClick={onPrint}
                disabled={isGenerating || !renderedPreviewUrl}
              >
                <Printer size={16} />
                <span>Print Page</span>
              </button>
              <button
                type="button"
                id="download-pdf-btn"
                className="btn btn-outline"
                onClick={handleDownloadPdf}
                disabled={exporting !== null || isGenerating}
              >
                {exporting === 'pdf' ? (
                  <Loader2 size={16} className="spin" />
                ) : (
                  <FileDown size={16} />
                )}
                <span>Save PDF</span>
              </button>
              <button
                type="button"
                id="download-png-btn"
                className="btn btn-outline"
                onClick={handleDownloadPng}
                disabled={exporting !== null || isGenerating}
              >
                {exporting === 'png' ? (
                  <Loader2 size={16} className="spin" />
                ) : (
                  <Download size={16} />
                )}
                <span>Save PNG</span>
              </button>
            </div>

            {printFallbackVisible && onSharePrintPdf && (
              <div className="print-fallback-bar" role="status" aria-live="polite">
                <div className="print-fallback-copy">
                  <strong>Print dialog didn&apos;t open?</strong>
                  <span>
                    iOS can block direct printing in some modes. Open the share sheet to AirPrint a
                    full-page PDF.
                  </span>
                </div>
                <div className="print-fallback-actions">
                  <button
                    type="button"
                    id="share-print-pdf-btn"
                    className="btn btn-primary btn-sm"
                    onClick={onSharePrintPdf}
                  >
                    <Share size={14} />
                    <span>Share / AirPrint PDF</span>
                  </button>
                  {onDismissPrintFallback && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={onDismissPrintFallback}
                      aria-label="Dismiss print tip"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="finish-controls">
              <div className="finish-header">
                <SlidersHorizontal size={14} />
                <span>Print Preparation</span>
                <button
                  type="button"
                  id="use-as-ref-btn"
                  className="text-link-btn ml-auto"
                  onClick={() => onUseAsReference(activePage)}
                >
                  <RefreshCw size={12} />
                  <span>Refine as reference</span>
                </button>
              </div>

              <label className="toggle-row">
                <span>
                  <strong>Pure black &amp; white ink cleanup</strong>
                  <small>Removes faint gray background tint for crisp home printing</small>
                </span>
                <input
                  id="bw-cleanup-toggle"
                  type="checkbox"
                  checked={bwCleanup}
                  onChange={(e) => onBwCleanupChange(e.target.checked)}
                />
              </label>

              {bwCleanup && (
                <div className="slider-row">
                  <div className="slider-label-row">
                    <label htmlFor="ink-threshold-slider">Line crispness</label>
                    <span>{threshold}</span>
                  </div>
                  <input
                    id="ink-threshold-slider"
                    type="range"
                    min={120}
                    max={245}
                    value={threshold}
                    onChange={(e) => onThresholdChange(Number(e.target.value))}
                  />
                </div>
              )}

              <div className="control-group">
                <span className="control-caption">Page border</span>
                <div className="segmented">
                  {(
                    [
                      ['none', 'None'],
                      ['single', 'Single frame'],
                      ['double', 'Double frame'],
                    ] as [BorderStyleId, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      id={`border-${id}`}
                      aria-pressed={borderStyle === id}
                      className={`segmented-btn segmented-btn--compact ${borderStyle === id ? 'segmented-btn--active' : ''}`}
                      onClick={() => onBorderStyleChange(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-group">
                <label htmlFor="page-title-input" className="control-caption">
                  Optional page title (printed along bottom)
                </label>
                <input
                  id="page-title-input"
                  type="text"
                  className="text-input"
                  maxLength={80}
                  placeholder="e.g., Maya's Treehouse Adventure"
                  value={pageTitle}
                  onChange={(e) => onPageTitleChange(e.target.value)}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
