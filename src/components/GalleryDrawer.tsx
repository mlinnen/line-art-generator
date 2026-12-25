import { Cloud, HardDrive, Printer, Trash2, X } from 'lucide-react';
import { getPageFormatById, getStyleById } from '../lib/styles';

export interface GalleryItem {
  id: string;
  prompt: string;
  styleId: string;
  pageFormat: string;
  resolution: string;
  complexity: string;
  hasReferenceImage: boolean;
  createdAt: string;
  localUrl?: string;
}

interface GalleryDrawerProps {
  open: boolean;
  items: GalleryItem[];
  onClose: () => void;
  onSelect: (item: GalleryItem) => void;
  onDelete: (item: GalleryItem) => void;
}

function formatDate(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function GalleryDrawer({ open, items, onClose, onSelect, onDelete }: GalleryDrawerProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gallery-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div>
            <h2 id="gallery-title" className="drawer-title">
              Saved Coloring Pages
            </h2>
            <p className="drawer-subtitle">
              Full print-ready sheets stay cached on this device for offline printing.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close saved pages">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {items.length === 0 ? (
            <div className="empty-gallery">
              <p>No saved pages yet.</p>
              <small>Every coloring page you create will automatically appear here.</small>
            </div>
          ) : (
            <ul className="gallery-list">
              {items.map((item) => {
                const style = getStyleById(item.styleId);
                const format = getPageFormatById(item.pageFormat);
                return (
                  <li key={item.id} className="gallery-card">
                    {item.localUrl ? (
                      <button
                        type="button"
                        className="gallery-thumb-btn"
                        onClick={() => {
                          onSelect(item);
                          onClose();
                        }}
                      >
                        <img
                          src={item.localUrl}
                          alt={item.prompt || 'Saved coloring page'}
                          className="gallery-thumb"
                        />
                      </button>
                    ) : (
                      <div className="gallery-thumb-placeholder">
                        <Cloud size={18} />
                        <span>Other device</span>
                      </div>
                    )}

                    <div className="gallery-card-info">
                      <p className="gallery-prompt">{item.prompt || 'From uploaded image'}</p>
                      <div className="gallery-meta">
                        <span>{style.label}</span>
                        <span>·</span>
                        <span>{format.shortLabel}</span>
                        {item.createdAt && (
                          <>
                            <span>·</span>
                            <span>{formatDate(item.createdAt)}</span>
                          </>
                        )}
                      </div>
                      <div className="gallery-badges">
                        {item.localUrl ? (
                          <span className="mini-badge">
                            <HardDrive size={11} />
                            Offline ready
                          </span>
                        ) : (
                          <span className="mini-badge mini-badge--muted">
                            <Cloud size={11} />
                            History record
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="gallery-card-actions">
                      {item.localUrl && (
                        <button
                          type="button"
                          className="icon-btn"
                          title="Open in print studio"
                          aria-label="Open in print studio"
                          onClick={() => {
                            onSelect(item);
                            onClose();
                          }}
                        >
                          <Printer size={15} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        title="Delete saved page"
                        aria-label="Delete saved page"
                        onClick={() => onDelete(item)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
