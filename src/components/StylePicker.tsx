import { COLORING_STYLES, type StyleId } from '../lib/styles';
import { StyleIcon } from './StyleIcon';

interface StylePickerProps {
  selectedStyle: StyleId;
  onSelectStyle: (id: StyleId) => void;
}

export function StylePicker({ selectedStyle, onSelectStyle }: StylePickerProps) {
  return (
    <section className="panel-section" aria-labelledby="style-picker-heading">
      <div className="section-heading-row">
        <h2 id="style-picker-heading" className="section-label">
          <span className="step-num">1</span>
          Choose a line-art style
        </h2>
      </div>

      <div className="style-grid" role="radiogroup" aria-label="Coloring page style">
        {COLORING_STYLES.map((style) => {
          const active = style.id === selectedStyle;
          return (
            <button
              key={style.id}
              type="button"
              id={`style-card-${style.id}`}
              role="radio"
              aria-checked={active}
              className={`style-card ${active ? 'style-card--active' : ''}`}
              onClick={() => onSelectStyle(style.id)}
            >
              <span className="style-card-icon">
                <StyleIcon styleId={style.id} size={28} />
              </span>
              <span className="style-card-title">{style.label}</span>
              <span className="style-card-tagline">{style.tagline}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
