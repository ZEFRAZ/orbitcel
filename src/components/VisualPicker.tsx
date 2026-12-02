import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export interface VisualPickerOption<T extends string> {
  id: T;
  label: string;
}

interface VisualAccordionProps {
  title: string;
  count?: number;
  activeLabel: string;
  activeThumb?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export const VisualAccordion: React.FC<VisualAccordionProps> = ({
  title,
  count,
  activeLabel,
  activeThumb,
  defaultOpen = false,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`visual-accordion ${open ? 'open' : ''}`}>
      <button
        type="button"
        className="visual-accordion-head"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <div className="visual-accordion-left">
          {activeThumb && <div className="visual-accordion-mini">{activeThumb}</div>}
          <div className="visual-accordion-meta">
            <span className="visual-accordion-title">
              {title}
              {count !== undefined && <em className="tabular"> ({count})</em>}
            </span>
            <span className="visual-accordion-active">{activeLabel}</span>
          </div>
        </div>
        <span className="visual-accordion-chevron">
          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        </span>
      </button>
      {open && <div className="visual-accordion-body">{children}</div>}
    </div>
  );
};

interface VisualTileGridProps<T extends string> {
  options: VisualPickerOption<T>[];
  value: T;
  columns?: 3 | 4;
  renderThumb: (id: T) => React.ReactNode;
  onChange: (next: T) => void;
}

export function VisualTileGrid<T extends string>({
  options,
  value,
  columns = 4,
  renderThumb,
  onChange,
}: VisualTileGridProps<T>) {
  return (
    <div className={`visual-tile-grid cols-${columns}`}>
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            className={`visual-tile ${active ? 'active' : ''}`}
            onClick={() => onChange(opt.id)}
            title={opt.label}
          >
            <div className="visual-tile-art">{renderThumb(opt.id)}</div>
            <span className="visual-tile-label">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
