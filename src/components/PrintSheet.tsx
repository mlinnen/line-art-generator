import { useEffect, type CSSProperties } from 'react';
import { getPageFormatById, type PageFormatId } from '../lib/styles';

interface PrintSheetProps {
  printImageUrl: string | null;
  pageFormat: PageFormatId;
}

const PAGE_RULE_STYLE_ID = 'ink-paper-print-page-rule';

/**
 * Hidden on screen; rendered as the sole full-page printable element during window.print().
 * Injects @page size/margin rules into document.head so browsers always honor them.
 */
export function PrintSheet({ printImageUrl, pageFormat }: PrintSheetProps) {
  const format = getPageFormatById(pageFormat);

  useEffect(() => {
    let styleEl = document.getElementById(PAGE_RULE_STYLE_ID) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = PAGE_RULE_STYLE_ID;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@page { size: ${format.cssPageSize}; margin: 0; }`;

    return () => {
      styleEl?.remove();
    };
  }, [format.cssPageSize]);

  if (!printImageUrl) return null;

  const printWidthPct =
    pageFormat === 'letter-landscape'
      ? '96.5%'
      : pageFormat === 'a4-landscape'
        ? '95.5%'
        : '99%';

  const sheetStyle = {
    '--print-width': printWidthPct,
    '--print-max-h': `${(format.heightIn - 0.1).toFixed(2)}in`,
  } as CSSProperties;

  return (
    <div className="print-only-sheet" style={sheetStyle} aria-hidden="true">
      <img
        src={printImageUrl}
        alt=""
        className="print-only-img"
        decoding="sync"
        loading="eager"
      />
    </div>
  );
}
