import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Plus, Trash2, X } from 'lucide-react';
import {
  addAllowlistEmail,
  fetchAllowlist,
  removeAllowlistEmail,
  type AllowlistResponse,
} from '../lib/api';

interface AdminAllowlistModalProps {
  open: boolean;
  onClose: () => void;
}

export function AdminAllowlistModal({ open, onClose }: AdminAllowlistModalProps) {
  const [data, setData] = useState<AllowlistResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAllowlist();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load access list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) void load();
  }, [open]);

  if (!open) return null;

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      setError('Enter a valid Google email address.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await addAllowlistEmail(cleaned, note.trim());
      setEmail('');
      setNote('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add email.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (target: string) => {
    setError(null);
    try {
      await removeAllowlistEmail(target);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove email.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="allowlist-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div>
            <h2 id="allowlist-modal-title" className="drawer-title">
              Approved Access List
            </h2>
            <p className="drawer-subtitle">
              Only listed Google accounts can generate new coloring pages.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close access list">
            <X size={18} />
          </button>
        </div>

        <form className="allowlist-form" onSubmit={handleAdd}>
          <div className="allowlist-inputs">
            <input
              type="email"
              required
              id="allowlist-email-input"
              className="text-input"
              placeholder="friend@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="text"
              id="allowlist-note-input"
              className="text-input"
              placeholder="Optional note (e.g., Family)"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <button type="submit" id="allowlist-add-btn" className="btn btn-ink btn-sm" disabled={saving}>
            {saving ? <Loader2 size={14} className="spin" /> : <Plus size={14} />}
            <span>Add</span>
          </button>
        </form>

        {error && (
          <div className="inline-alert" role="alert">
            {error}
          </div>
        )}

        <div className="allowlist-list-wrap">
          {loading ? (
            <div className="allowlist-loading">
              <Loader2 size={18} className="spin" />
              <span>Loading approved accounts…</span>
            </div>
          ) : (
            <ul className="allowlist-list">
              {(data?.bootstrapAdmins || []).map((adminEmail) => (
                <li key={`admin-${adminEmail}`} className="allowlist-row">
                  <div>
                    <strong>{adminEmail}</strong>
                    <span className="allowlist-role">Administrator (always enabled)</span>
                  </div>
                </li>
              ))}
              {(data?.entries || []).map((entry) => (
                <li key={entry.email} className="allowlist-row">
                  <div>
                    <strong>{entry.email}</strong>
                    <span className="allowlist-role">
                      {entry.note ? entry.note : 'Approved user'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-btn icon-btn--danger"
                    aria-label={`Remove ${entry.email}`}
                    onClick={() => handleRemove(entry.email)}
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
              {data && data.entries.length === 0 && (
                <li className="allowlist-empty">
                  No additional accounts added yet. Use the form above to invite someone.
                </li>
              )}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
