import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ImagePlus, Loader2, Sparkles, X } from 'lucide-react';
import {
  COMPLEXITY_OPTIONS,
  PAGE_FORMATS,
  QUICK_PROMPTS,
  RESOLUTION_OPTIONS,
  type ComplexityId,
  type PageFormatId,
  type ResolutionId,
  type StyleId,
  getStyleById,
} from '../lib/styles';
import { prepareReferenceImage } from '../lib/printProcessor';

export interface ReferenceImagePayload {
  mimeType: string;
  data: string;
  previewDataUrl: string;
  fileName: string;
}

interface PromptComposerProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  styleId: StyleId;
  pageFormat: PageFormatId;
  onPageFormatChange: (id: PageFormatId) => void;
  complexity: ComplexityId;
  onComplexityChange: (id: ComplexityId) => void;
  resolution: ResolutionId;
  onResolutionChange: (id: ResolutionId) => void;
  referenceImage: ReferenceImagePayload | null;
  onReferenceImageChange: (img: ReferenceImagePayload | null) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  isOffline: boolean;
  isSignedIn: boolean;
  isAllowed: boolean | null;
  authError: string | null;
  standaloneUrl: string | null;
  onError: (msg: string | null) => void;
}

export function PromptComposer({
  prompt,
  onPromptChange,
  styleId,
  pageFormat,
  onPageFormatChange,
  complexity,
  onComplexityChange,
  resolution,
  onResolutionChange,
  referenceImage,
  onReferenceImageChange,
  onGenerate,
  isGenerating,
  isOffline,
  isSignedIn,
  isAllowed,
  authError,
  standaloneUrl,
  onError,
}: PromptComposerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const activeStyle = getStyleById(styleId);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    onError(null);
    try {
      const prepared = await prepareReferenceImage(file);
      onReferenceImageChange({
        ...prepared,
        fileName: file.name,
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not load that image.');
    }
  };

  const onFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handleFile(file);
    e.target.value = '';
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const hasContent = prompt.trim().length > 0 || Boolean(referenceImage);
  const chips = [...activeStyle.samplePrompts, ...QUICK_PROMPTS.slice(0, 2)];

  let ctaLabel = 'Create Coloring Page';
  if (isGenerating) {
    ctaLabel = 'Drawing your page…';
  } else if (!isSignedIn) {
    ctaLabel = 'Sign in with Google & Create';
  } else if (isAllowed === false) {
    ctaLabel = 'Account Not Approved Yet';
  }

  return (
    <>
      <section className="panel-section" aria-labelledby="composer-heading">
        <div className="section-heading-row">
          <h2 id="composer-heading" className="section-label">
            <span className="step-num">2</span>
            Describe your scene or add a photo
          </h2>
          <span className="char-counter">{prompt.length}/1000</span>
        </div>

        <label htmlFor="prompt-input" className="sr-only">
          Describe your coloring page
        </label>
        <textarea
          id="prompt-input"
          className="prompt-textarea"
          rows={3}
          maxLength={1000}
          placeholder={
            referenceImage
              ? 'Optional: describe edits or extra elements (e.g., "Place them in a sunny meadow with balloons")'
              : 'Describe what you want to color (e.g., "A friendly dragon reading a storybook inside a cozy treehouse")'
          }
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
        />

        <div className="chip-row" aria-label="Prompt ideas">
          {chips.map((idea) => (
            <button
              key={idea}
              type="button"
              className="prompt-chip"
              onClick={() => onPromptChange(idea)}
            >
              {idea}
            </button>
          ))}
        </div>

        <div
          className={`dropzone ${dragging ? 'dropzone--active' : ''} ${referenceImage ? 'dropzone--filled' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <input
            ref={fileInputRef}
            id="reference-image-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={onFileInput}
          />
          {referenceImage ? (
            <div className="ref-preview-row">
              <img
                src={referenceImage.previewDataUrl}
                alt="Uploaded reference"
                className="ref-thumb"
              />
              <div className="ref-meta">
                <p className="ref-name">{referenceImage.fileName}</p>
                <p className="ref-hint">
                  Will be transformed into clean black-and-white line art in{' '}
                  <strong>{activeStyle.label}</strong> style.
                </p>
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Replace image
                </button>
              </div>
              <button
                type="button"
                id="remove-ref-btn"
                className="icon-btn"
                aria-label="Remove reference image"
                onClick={() => onReferenceImageChange(null)}
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              id="upload-ref-btn"
              className="dropzone-trigger"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus size={20} strokeWidth={1.8} />
              <span className="dropzone-copy">
                <strong>Add a photo or sketch</strong>
                <span>Optional — drag &amp; drop or tap to upload JPG, PNG, or WebP</span>
              </span>
            </button>
          )}
        </div>
      </section>

      <section className="panel-section" aria-labelledby="format-heading">
        <h2 id="format-heading" className="section-label">
          <span className="step-num">3</span>
          Page size &amp; print detail
        </h2>

        <div className="control-group">
          <span className="control-caption">Paper size &amp; orientation</span>
          <div className="segment-grid">
            {PAGE_FORMATS.map((fmt) => {
              const active = fmt.id === pageFormat;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  id={`format-btn-${fmt.id}`}
                  aria-pressed={active}
                  className={`format-pill ${active ? 'format-pill--active' : ''}`}
                  onClick={() => onPageFormatChange(fmt.id)}
                >
                  <span
                    className={`paper-glyph paper-glyph--${fmt.id}`}
                    aria-hidden="true"
                  />
                  <span className="format-pill-text">
                    <strong>{fmt.shortLabel}</strong>
                    <small>{fmt.dimensionsLabel}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="two-col-controls">
          <div className="control-group">
            <span className="control-caption">Line detail</span>
            <div className="segmented">
              {COMPLEXITY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  id={`complexity-${opt.id}`}
                  aria-pressed={complexity === opt.id}
                  className={`segmented-btn ${complexity === opt.id ? 'segmented-btn--active' : ''}`}
                  onClick={() => onComplexityChange(opt.id)}
                >
                  <span>{opt.label}</span>
                  <small>{opt.hint}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="control-group">
            <span className="control-caption">Output sharpness</span>
            <div className="segmented">
              {RESOLUTION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  id={`resolution-${opt.id}`}
                  aria-pressed={resolution === opt.id}
                  className={`segmented-btn ${resolution === opt.id ? 'segmented-btn--active' : ''}`}
                  onClick={() => onResolutionChange(opt.id)}
                >
                  <span>{opt.label}</span>
                  <small>{opt.hint}</small>
                </button>
              ))}
            </div>
          </div>
        </div>

        {authError && (
          <div className="inline-alert" role="alert">
            <span>{authError}</span>
            {standaloneUrl && (
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="alert-link"
              >
                Open in Browser to Sign In
              </a>
            )}
          </div>
        )}

        <button
          type="button"
          id="generate-page-btn"
          className="btn btn-primary btn-generate"
          onClick={onGenerate}
          disabled={isGenerating || isOffline || (isSignedIn && isAllowed === false) || (isSignedIn && !hasContent)}
        >
          {isGenerating ? (
            <Loader2 size={18} className="spin" />
          ) : (
            <Sparkles size={18} />
          )}
          <span>{ctaLabel}</span>
        </button>

        {isOffline && (
          <p className="helper-note">
            You are offline. Creating new pages needs an internet connection, but you can still
            view, adjust, download, and print any saved page.
          </p>
        )}
        {!isOffline && !isSignedIn && (
          <p className="helper-note">
            Sign in with an approved Google account to create new coloring pages.
          </p>
        )}
        {!isOffline && isSignedIn && isAllowed === false && (
          <p className="helper-note helper-note--warn">
            This Google account is not yet on the studio access list. Ask the administrator to add
            your email.
          </p>
        )}
      </section>
    </>
  );
}
