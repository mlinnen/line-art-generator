import { getPageFormatById, type PageFormatId } from '../lib/styles';

interface PrintSheetProps {
  printImageUrl: string | null;
  pageFormat: PageFormatId;
}

/**
 * Hidden on screen; rendered as the sole full-page printable element during window.print().
 */
export function PrintSheet({ printImageUrl, pageFormat }: PrintSheetProps) {
  const format = getPageFormatById(pageFormat);
  if (!printImageUrl) return null;

  return (
    <div className="print-only-sheet" aria-hidden="true">
      <style>{`@page { size: ${format.cssPageSize}; margin: 0; }`}</style>
      <img src={printImageUrl} alt="" className="print-only-img" />
    </div>
  );
}
