import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Mail, Plus, Trash2, X } from 'lucide-react';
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

function buildInviteMailtoUrl(recipientEmail: string): string {
  const appUrl = new URL(import.meta.env.BASE_URL, window.location.origin).toString();
  const subject = "You're invited to Ink & Paper — Coloring Page Studio";
  const body = [
    'Hi!',
    '',
    `Your Google account (${recipientEmail}) has been approved for Ink & Paper — Coloring Page Studio.`,
    '',
    'Ink & Paper lets you turn text descriptions or uploaded photos into crisp, black-and-white 2D printable coloring book pages. You can choose from 8 curated ink styles (from bold kids\' pages to intricate mandalas and stained glass), adjust line crispness, borders, and page titles, print directly or save as PNG/PDF, and even install it as an app for offline reprinting.',
    '',
    `Open the studio here: ${appUrl}`,
    '',
    `Sign in with your approved Google account (${recipientEmail}) to start creating coloring pages.`,
  ].join('\r\n');

  return `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function AdminAllowlistModal({ open, onClose }: AdminAllowlistModalProps) {
  const [data, setData] = useState<AllowlistResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [recentlyAddedEmail, setRecentlyAddedEmail] = useState<string | null>(null);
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
    if (open) {
      void load();
    } else {
      setRecentlyAddedEmail(null);
    }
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
      setRecentlyAddedEmail(cleaned);
      await load();
    } catch (err) {
      setRecentlyAddedEmail(null);
      setError(err instanceof Error ? err.message : 'Could not add email.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (target: string) => {
    setError(null);
    try {
      await removeAllowlistEmail(target);
      if (recentlyAddedEmail === target) {
        setRecentlyAddedEmail(null);
      }
      await load();
    } catch (err) {
      setRecentlyAddedEmail(null);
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

        {recentlyAddedEmail && (
          <div className="allowlist-notice" role="status">
            <span>
              Added <strong>{recentlyAddedEmail}</strong>.
            </span>
            <a href={buildInviteMailtoUrl(recentlyAddedEmail)} className="text-link-btn">
              <Mail size={14} />
              <span>Send invite email</span>
            </a>
          </div>
        )}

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
                  <div className="allowlist-row-info">
                    <strong>{adminEmail}</strong>
                    <span className="allowlist-role">Administrator (always enabled)</span>
                  </div>
                  <div className="allowlist-row-actions">
                    <a
                      href={buildInviteMailtoUrl(adminEmail)}
                      className="icon-btn"
                      title="Send invite email"
                      aria-label={`Send invite email to ${adminEmail}`}
                    >
                      <Mail size={15} />
                    </a>
                  </div>
                </li>
              ))}
              {(data?.envAllowedEmails || [])
                .filter((envEmail) => !(data?.bootstrapAdmins || []).includes(envEmail))
                .map((envEmail) => (
                  <li key={`env-${envEmail}`} className="allowlist-row">
                    <div className="allowlist-row-info">
                      <strong>{envEmail}</strong>
                      <span className="allowlist-role">Approved user (configured)</span>
                    </div>
                    <div className="allowlist-row-actions">
                      <a
                        href={buildInviteMailtoUrl(envEmail)}
                        className="icon-btn"
                        title="Send invite email"
                        aria-label={`Send invite email to ${envEmail}`}
                      >
                        <Mail size={15} />
                      </a>
                    </div>
                  </li>
                ))}
              {(data?.entries || []).map((entry) => (
                <li key={entry.email} className="allowlist-row">
                  <div className="allowlist-row-info">
                    <strong>{entry.email}</strong>
                    <span className="allowlist-role">
                      {entry.note ? entry.note : 'Approved user'}
                    </span>
                  </div>
                  <div className="allowlist-row-actions">
                    <a
                      href={buildInviteMailtoUrl(entry.email)}
                      className="icon-btn"
                      title="Send invite email"
                      aria-label={`Send invite email to ${entry.email}`}
                    >
                      <Mail size={15} />
                    </a>
                    <button
                      type="button"
                      className="icon-btn icon-btn--danger"
                      aria-label={`Remove ${entry.email}`}
                      onClick={() => handleRemove(entry.email)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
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
