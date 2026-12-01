import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  BrowShapeId,
  ExpressionState,
  EyeShapeId,
  HandGestureId,
  MicroFXState,
  MotionClipId,
  MouthShapeId,
  PropId,
  StudioBeardKind,
  StudioBodyShape,
  StudioBottomKind,
  StudioBottomPattern,
  StudioCollarTieKind,
  StudioCostumeState,
  StudioEyewearKind,
  StudioFootwearKind,
  StudioHairStyle,
  StudioHatKind,
  StudioHeadShape,
  StudioMoustacheKind,
  StudioSleeveKind,
  StudioTorsoPattern,
} from '../types/workbench';

const INK = '#241726';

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

// ============================================================================
// 1. MINI CHARACTER PRESET AVATAR THUMBNAIL (20 CAST PRESETS)
// ============================================================================
export function renderPresetThumb(spec: StudioCostumeState): React.ReactNode {
  return (
    <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
      {/* Body torso */}
      <rect x="13" y="29" width="22" height="16" rx="7" fill={spec.topColor} stroke={INK} strokeWidth="2" />
      {spec.vestOpen && (
        <path d="M18 29 L24 38 L30 29" fill="none" stroke={spec.secondaryColor} strokeWidth="2.5" />
      )}
      {spec.collarTie !== 'none' && (
        <polygon points="24,30 21.5,38 24,42 26.5,38" fill={spec.hatAccent} stroke={INK} strokeWidth="1.2" />
      )}
      {/* Head */}
      <rect x="13" y="10" width="22" height="20" rx="9" fill={spec.skinColor} stroke={INK} strokeWidth="2" />
      {/* Hair band */}
      {spec.hairStyle !== 'none' && (
        <path d="M13 18 C13 9 35 9 35 18 C31 14 17 14 13 18 Z" fill={spec.hairColor} stroke={INK} strokeWidth="1.4" />
      )}
      {/* Hat preview */}
      {spec.hat !== 'none' && (
        <rect x="12" y="5" width="24" height="8.5" rx="3" fill={spec.hatColor} stroke={INK} strokeWidth="1.6" />
      )}
      {/* Eyes */}
      <circle cx="20" cy="21" r="1.7" fill={INK} />
      <circle cx="28" cy="21" r="1.7" fill={INK} />
      {spec.eyewear !== 'none' && (
        <>
          <circle cx="20" cy="21" r="3.4" fill="none" stroke={INK} strokeWidth="1.2" />
          <circle cx="28" cy="21" r="3.4" fill="none" stroke={INK} strokeWidth="1.2" />
        </>
      )}
      {/* Moustache */}
      {spec.moustache !== 'none' && (
        <path d="M19 25 Q24 23 29 25" stroke={spec.syncFacialHairColor ? spec.hairColor : spec.facialHairColor} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      )}
    </svg>
  );
}

// ============================================================================
// 2. HEAD SHAPE THUMBNAIL (9)
// ============================================================================
export function renderHeadShapeThumb(id: StudioHeadShape, skin: string): React.ReactNode {
  const pathMap: Record<StudioHeadShape, string> = {
    bean: 'M12 18 C12 9 36 9 36 18 L37 28 C37 38 11 38 11 28 Z',
    round_dumpling: 'M10 24 C10 11 38 11 38 24 C38 37 10 37 10 24 Z',
    square_jaw: 'M12 14 C12 10 36 10 36 14 L36 33 C36 37 12 37 12 33 Z',
    tall_oval: 'M14 23 C14 9 34 9 34 23 C34 38 14 38 14 23 Z',
    soft_pear: 'M14 16 C14 9 34 9 34 16 L38 29 C38 38 10 38 10 29 Z',
    kid_round: 'M10 25 C10 13 38 13 38 25 C38 38 10 38 10 25 Z',
    elder_angular: 'M14 13 L34 13 L36 26 L28 38 L20 38 L12 26 Z',
    chibi_wide: 'M8 24 C8 12 40 12 40 24 C40 37 8 37 8 24 Z',
    heart_slim: 'M11 18 C11 9 37 9 37 18 C37 27 29 37 24 38 C19 37 11 27 11 18 Z',
  };
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      <path d={pathMap[id]} fill={skin} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="19" cy="24" r="1.8" fill={INK} />
      <circle cx="29" cy="24" r="1.8" fill={INK} />
      <path d="M21 30 Q24 32 27 30" stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

// ============================================================================
// 3. HAIRSTYLE 360° THUMBNAIL (24) — reacts to live hairColor!
// ============================================================================
export function renderHairThumb(id: StudioHairStyle, hairColor: string, skinColor: string): React.ReactNode {
  const head = (
    <rect x="13" y="16" width="22" height="22" rx="9.5" fill={skinColor} stroke={INK} strokeWidth="1.9" />
  );
  const face = (
    <>
      <circle cx="20" cy="27" r="1.5" fill={INK} />
      <circle cx="28" cy="27" r="1.5" fill={INK} />
    </>
  );

  let behind: React.ReactNode = null;
  let front: React.ReactNode = null;

  switch (id) {
    case 'none':
      front = <path d="M18 19 Q24 17 30 19" stroke="rgba(255,255,255,0.45)" strokeWidth="2" fill="none" strokeLinecap="round" />;
      break;
    case 'parted_1945':
      front = <path d="M12 24 C11 11 37 11 36 24 C32 18 22 19 18 16 C16 20 14 22 12 24 Z" fill={hairColor} stroke={INK} strokeWidth="1.8" />;
      break;
    case 'slick_pompadour':
      front = <path d="M12 23 C10 8 28 4 37 14 C38 19 36 23 35 23 C31 15 17 17 12 23 Z" fill={hairColor} stroke={INK} strokeWidth="1.8" />;
      break;
    case 'wavy_nusantara':
      front = <path d="M11 25 C10 11 38 11 37 25 C34 19 29 22 24 18 C19 22 14 19 11 25 Z" fill={hairColor} stroke={INK} strokeWidth="1.8" />;
      break;
    case 'tousled_poet':
      front = <path d="M10 26 L13 13 L20 15 L25 9 L31 14 L38 15 L36 25 L31 19 L25 22 L19 19 L13 24 Z" fill={hairColor} stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />;
      break;
    case 'romantic_curls':
      front = (
        <g fill={hairColor} stroke={INK} strokeWidth="1.6">
          <circle cx="15" cy="18" r="5" />
          <circle cx="21" cy="14" r="5.5" />
          <circle cx="28" cy="14" r="5.5" />
          <circle cx="33" cy="18" r="5" />
        </g>
      );
      break;
    case 'middle_part_curtain':
      front = (
        <g fill={hairColor} stroke={INK} strokeWidth="1.7">
          <path d="M24 12 C14 12 10 21 12 29 C16 24 20 19 24 16 Z" />
          <path d="M24 12 C34 12 38 21 36 29 C32 24 28 19 24 16 Z" />
        </g>
      );
      break;
    case 'spiky_energetic':
      front = <path d="M11 23 L8 13 L16 15 L20 6 L26 13 L32 6 L34 15 L40 13 L37 23 C31 18 17 18 11 23 Z" fill={hairColor} stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />;
      break;
    case 'buzz_military':
      front = <path d="M13 22 C13 12 35 12 35 22 C30 19 18 19 13 22 Z" fill={hairColor} stroke={INK} strokeWidth="1.7" />;
      break;
    case 'undercut_modern':
      front = <path d="M13 20 C12 10 34 8 37 16 L35 21 C29 17 19 18 13 20 Z" fill={hairColor} stroke={INK} strokeWidth="1.8" />;
      break;
    case 'widows_peak':
      front = <path d="M12 23 C12 11 36 11 36 23 L31 18 L24 23 L17 18 Z" fill={hairColor} stroke={INK} strokeWidth="1.7" />;
      break;
    case 'balding_professor':
      front = (
        <g fill={hairColor} stroke={INK} strokeWidth="1.6">
          <circle cx="12" cy="22" r="4.5" />
          <circle cx="36" cy="22" r="4.5" />
        </g>
      );
      break;
    case 'wild_scientist':
      behind = <path d="M7 22 L4 14 L12 14 L11 6 L20 11 L28 6 L30 13 L41 11 L37 20 L43 26 L35 28 L12 28 L5 26 Z" fill={hairColor} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />;
      break;
    case 'afro_natural':
      behind = <circle cx="24" cy="19" r="16" fill={hairColor} stroke={INK} strokeWidth="1.9" />;
      front = <path d="M14 21 C18 16 30 16 34 21" fill="none" stroke={INK} strokeWidth="1.4" />;
      break;
    case 'short_pixie':
      front = <path d="M12 24 C12 11 36 11 36 24 C32 19 26 21 21 19 C17 21 15 22 12 24 Z" fill={hairColor} stroke={INK} strokeWidth="1.7" />;
      break;
    case 'bob_cut_bangs':
      behind = <path d="M10 22 C10 10 38 10 38 22 L39 36 L9 36 Z" fill={hairColor} stroke={INK} strokeWidth="1.8" />;
      front = <path d="M13 22 L35 22 L34 15 L14 15 Z" fill={hairColor} stroke={INK} strokeWidth="1.6" />;
      break;
    case 'curly_bob':
      behind = (
        <g fill={hairColor} stroke={INK} strokeWidth="1.6">
          <circle cx="11" cy="27" r="6" />
          <circle cx="37" cy="27" r="6" />
          <circle cx="12" cy="34" r="5" />
          <circle cx="36" cy="34" r="5" />
        </g>
      );
      front = <path d="M12 22 C13 11 35 11 36 22 C30 18 18 18 12 22 Z" fill={hairColor} stroke={INK} strokeWidth="1.7" />;
      break;
    case 'hime_straight':
      behind = <rect x="10" y="16" width="28" height="28" rx="6" fill={hairColor} stroke={INK} strokeWidth="1.8" />;
      front = <path d="M12 22 L36 22 L36 33 L32 33 L32 22 L16 22 L16 33 L12 33 Z" fill={hairColor} stroke={INK} strokeWidth="1.6" />;
      break;
    case 'long_straight_flow':
      behind = <path d="M10 18 C10 9 38 9 38 18 L40 44 L8 44 Z" fill={hairColor} stroke={INK} strokeWidth="1.8" />;
      front = <path d="M13 22 C18 16 30 16 35 22 C32 14 16 14 13 22 Z" fill={hairColor} stroke={INK} strokeWidth="1.5" />;
      break;
    case 'long_wavy_flow':
      behind = <path d="M10 18 C10 9 38 9 38 18 C41 27 36 35 40 44 L8 44 C12 35 7 27 10 18 Z" fill={hairColor} stroke={INK} strokeWidth="1.8" />;
      front = <path d="M13 22 C19 16 29 16 35 22 C32 14 16 14 13 22 Z" fill={hairColor} stroke={INK} strokeWidth="1.5" />;
      break;
    case 'ponytail_high':
      behind = <path d="M31 12 C42 10 44 26 39 39 C35 34 36 23 32 18 Z" fill={hairColor} stroke={INK} strokeWidth="1.8" />;
      front = <path d="M12 23 C12 11 36 11 36 23 C30 18 18 18 12 23 Z" fill={hairColor} stroke={INK} strokeWidth="1.7" />;
      break;
    case 'twin_braids_desa':
      behind = (
        <g fill={hairColor} stroke={INK} strokeWidth="1.6">
          <rect x="9" y="24" width="5" height="19" rx="2.5" />
          <rect x="34" y="24" width="5" height="19" rx="2.5" />
        </g>
      );
      front = <path d="M12 23 C12 11 36 11 36 23 C28 18 20 18 12 23 Z" fill={hairColor} stroke={INK} strokeWidth="1.7" />;
      break;
    case 'konde_klasik':
      behind = <circle cx="35" cy="24" r="7.5" fill={hairColor} stroke={INK} strokeWidth="1.8" />;
      front = <path d="M12 23 C12 11 36 11 36 23 C28 18 20 18 12 23 Z" fill={hairColor} stroke={INK} strokeWidth="1.7" />;
      break;
    case 'sanggul_kamboja':
      behind = (
        <g>
          <circle cx="35" cy="23" r="7.5" fill={hairColor} stroke={INK} strokeWidth="1.8" />
          <circle cx="36" cy="18" r="3.4" fill="#fff7dc" stroke={INK} strokeWidth="1.2" />
          <circle cx="36" cy="18" r="1.2" fill="#e8b838" />
        </g>
      );
      front = <path d="M12 23 C12 11 36 11 36 23 C28 18 20 18 12 23 Z" fill={hairColor} stroke={INK} strokeWidth="1.7" />;
      break;
    case 'mohawk_punk':
      front = (
        <g>
          <path d="M12 23 C12 14 36 14 36 23 C31 19 17 19 12 23 Z" fill="#5c4230" stroke={INK} strokeWidth="1.5" />
          <path d="M16 17 L14 8 L20 12 L24 4 L28 12 L34 8 L32 17 Z" fill={hairColor} stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
          <polygon points="14,8 17,12 12,12" fill="#f2cc38" />
          <polygon points="24,4 27,9 21,9" fill="#f2cc38" />
          <polygon points="34,8 36,12 31,12" fill="#f2cc38" />
        </g>
      );
      break;
    case 'keriting_oma':
      front = (
        <g fill={hairColor} stroke={INK} strokeWidth="1.6">
          <circle cx="24" cy="9" r="5" />
          <circle cx="12" cy="22" r="5" />
          <circle cx="15" cy="15" r="5.5" />
          <circle cx="24" cy="13" r="5.8" />
          <circle cx="33" cy="15" r="5.5" />
          <circle cx="36" cy="22" r="5" />
        </g>
      );
      break;
    case 'dimas_messy':
      front = (
        <g>
          <path
            d="M11 25 L8 15 L15 11 L21 7 L28 6 L35 10 L40 15 L37 25 L32 19 L28 22 L24 18 L20 22 L15 19 Z"
            fill={hairColor}
            stroke={INK}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <line x1="18" y1="14" x2="21" y2="10" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
          <line x1="27" y1="14" x2="30" y2="10" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
        </g>
      );
      break;
  }

  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      {behind}
      {head}
      {face}
      {front}
    </svg>
  );
}

// ============================================================================
// 4. HAT THUMBNAIL (30) — reacts to live hatColor & hatAccent!
// ============================================================================
export function renderHatThumb(id: StudioHatKind, col: string, acc: string): React.ReactNode {
  if (id === 'none') {
    return (
      <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
        <circle cx="24" cy="24" r="14" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2" strokeDasharray="4 3" />
        <line x1="15" y1="33" x2="33" y2="15" stroke="rgba(255,255,255,0.32)" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  let art: React.ReactNode;
  switch (id) {
    case 'peci_hitam_nasional':
    case 'peci_putih_haji':
      art = (
        <>
          <path d="M10 34 L12 14 L36 14 L38 34 Z" fill={id === 'peci_putih_haji' ? '#f3efe5' : col} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {id === 'peci_putih_haji' ? (
            <g fill={acc || '#48A88C'}>
              <polygon points="18,21 21,24 18,27 15,24" />
              <polygon points="24,21 27,24 24,27 21,24" />
              <polygon points="30,21 33,24 30,27 27,24" />
            </g>
          ) : (
            <line x1="11" y1="30" x2="37" y2="30" stroke={acc} strokeWidth="2" />
          )}
        </>
      );
      break;
    case 'topi_hansip':
      art = (
        <>
          <path d="M9 30 L11 16 L24 11 L37 16 L39 30 Z" fill={col === '#19171E' ? '#2B7E46' : col} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <rect x="8" y="28" width="32" height="6" rx="3" fill="#236639" stroke={INK} strokeWidth="1.9" />
          <rect x="14" y="17" width="20" height="8.5" rx="1.5" fill={acc || '#F5D66B'} stroke={INK} strokeWidth="1.5" />
          <text x="24" y="23.5" textAnchor="middle" fill={INK} fontSize="5.6" fontWeight="900">HANSIP</text>
        </>
      );
      break;
    case 'blangkon_jawa':
      art = (
        <>
          <path d="M10 33 C10 14 38 14 38 33 Z" fill={col} stroke={INK} strokeWidth="2.2" />
          <path d="M12 28 Q24 22 36 28" stroke={acc} strokeWidth="3" fill="none" />
          <circle cx="38" cy="30" r="4" fill={col} stroke={INK} strokeWidth="1.8" />
        </>
      );
      break;
    case 'udeng_batik':
    case 'udeng_bali_putih':
      art = (
        <>
          <path d="M10 33 L12 19 L24 10 L36 19 L38 33 Z" fill={id === 'udeng_bali_putih' ? '#f5f1e8' : col} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M12 26 L36 26" stroke={acc} strokeWidth="2.4" />
        </>
      );
      break;
    case 'iket_sunda':
    case 'iket_merah_putih':
      art = (
        <>
          <rect x="9" y="19" width="30" height="12" rx="4" fill={id === 'iket_merah_putih' ? '#c82b2b' : col} stroke={INK} strokeWidth="2.1" />
          {id === 'iket_merah_putih' && <rect x="10" y="25" width="28" height="5" fill="#f5f2ea" />}
          <path d="M36 23 L43 16 L41 26 Z" fill={acc} stroke={INK} strokeWidth="1.7" />
        </>
      );
      break;
    case 'caping_bamboo':
      art = (
        <>
          <polygon points="24,10 44,34 4,34" fill="#d9ba7b" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <line x1="15" y1="26" x2="33" y2="26" stroke="#9d7b3f" strokeWidth="1.6" />
        </>
      );
      break;
    case 'straw_hat_petani':
      art = (
        <>
          <ellipse cx="24" cy="31" rx="19" ry="5.5" fill="#d8b976" stroke={INK} strokeWidth="2" />
          <path d="M14 30 C14 16 34 16 34 30 Z" fill="#e2c685" stroke={INK} strokeWidth="2" />
          <rect x="14" y="26" width="20" height="4" fill={acc} />
        </>
      );
      break;
    case 'mahkota_sultan':
      art = (
        <>
          <path d="M9 35 L7 16 L16 23 L24 11 L32 23 L41 16 L39 35 Z" fill="#e4b44a" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="24" cy="26" r="3" fill="#c83434" stroke={INK} strokeWidth="1.2" />
        </>
      );
      break;
    case 'sorban_ulama':
      art = (
        <>
          <ellipse cx="24" cy="22" rx="16" ry="12" fill="#f2ede2" stroke={INK} strokeWidth="2.1" />
          <path d="M10 22 Q24 14 38 22 M12 28 Q24 22 36 28" stroke="#c5bba8" strokeWidth="2" fill="none" />
        </>
      );
      break;
    case 'kerudung_selendang':
    case 'hijab_modern':
      art = (
        <>
          <path d="M10 38 C10 10 38 10 38 38 L33 41 L15 41 Z" fill={col} stroke={INK} strokeWidth="2.1" />
          <ellipse cx="24" cy="27" rx="8.5" ry="9" fill="#e5ba92" stroke={INK} strokeWidth="1.6" />
        </>
      );
      break;
    case 'fedora_1945':
    case 'dutch_hat_1596':
      art = (
        <>
          <ellipse cx="24" cy="32" rx="19" ry="5" fill={col} stroke={INK} strokeWidth="2" />
          <path d="M13 31 L16 14 L24 17 L32 14 L35 31 Z" fill={col} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <rect x="14" y="26" width="20" height="4" fill={acc} />
        </>
      );
      break;
    case 'tophat_classic':
      art = (
        <>
          <ellipse cx="24" cy="36" rx="18" ry="4.5" fill={col} stroke={INK} strokeWidth="2" />
          <rect x="13" y="9" width="22" height="27" rx="2" fill={col} stroke={INK} strokeWidth="2.1" />
          <rect x="13" y="29" width="22" height="4.5" fill={acc} />
        </>
      );
      break;
    case 'bicorne_1811':
      art = (
        <>
          <path d="M5 33 C10 11 38 11 43 33 C33 27 15 27 5 33 Z" fill={col} stroke={INK} strokeWidth="2.1" />
          <circle cx="24" cy="21" r="4" fill={acc} stroke={INK} strokeWidth="1.5" />
        </>
      );
      break;
    case 'pith_helmet_colonial':
      art = (
        <>
          <ellipse cx="24" cy="31" rx="19" ry="6" fill={col} stroke={INK} strokeWidth="2" />
          <path d="M11 30 C11 12 37 12 37 30 Z" fill={col} stroke={INK} strokeWidth="2" />
          <circle cx="24" cy="14" r="3" fill={acc} stroke={INK} strokeWidth="1.4" />
        </>
      );
      break;
    case 'truce_officer':
    case 'cap_lapangan_tare':
    case 'baseball_cap':
      art = (
        <>
          <path d="M10 29 C10 14 35 14 35 29 Z" fill={col} stroke={INK} strokeWidth="2.1" />
          <path d="M24 29 L43 31 C40 35 28 34 22 31 Z" fill={acc} stroke={INK} strokeWidth="2" />
        </>
      );
      break;
    case 'knit_beanie':
      art = (
        <>
          <circle cx="24" cy="11" r="4.5" fill={acc} stroke={INK} strokeWidth="1.8" />
          <path d="M11 33 C11 14 37 14 37 33 Z" fill={col} stroke={INK} strokeWidth="2.1" />
          <rect x="10" y="28" width="28" height="6.5" rx="3" fill={col} stroke={INK} strokeWidth="2" />
        </>
      );
      break;
    case 'goggles_forehead':
      art = (
        <>
          <rect x="6" y="21" width="36" height="7" rx="3" fill="#5e3e26" stroke={INK} strokeWidth="1.8" />
          <circle cx="17" cy="24.5" r="7" fill={acc} stroke={INK} strokeWidth="2" />
          <circle cx="31" cy="24.5" r="7" fill={acc} stroke={INK} strokeWidth="2" />
          <circle cx="17" cy="24.5" r="4.2" fill="#86d6ee" />
          <circle cx="31" cy="24.5" r="4.2" fill="#86d6ee" />
        </>
      );
      break;
    default:
      // Traditional regional headwear (destar, meukeutop, sapu, passapu, deerstalker, flatcap)
      art = (
        <>
          <path d="M9 32 C9 13 39 13 39 32 Z" fill={col} stroke={INK} strokeWidth="2.1" />
          <path d="M12 24 L24 14 L36 24" stroke={acc} strokeWidth="2.6" fill="none" strokeLinejoin="round" />
          <rect x="10" y="28" width="28" height="5" rx="2" fill={acc} stroke={INK} strokeWidth="1.6" />
        </>
      );
      break;
  }
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      {art}
    </svg>
  );
}

// ============================================================================
// 5. MOUSTACHE (10) & BEARD (10) THUMBNAILS
// ============================================================================
export function renderMoustacheThumb(id: StudioMoustacheKind, col: string): React.ReactNode {
  if (id === 'none') {
    return (
      <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
        <path d="M17 26 Q24 29 31 26" stroke="rgba(255,255,255,0.28)" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  const shapes: Record<Exclude<StudioMoustacheKind, 'none'>, React.ReactNode> = {
    thin_pencil: <path d="M12 26 Q24 21 36 26" stroke={col} strokeWidth="3.2" fill="none" strokeLinecap="round" />,
    chevron_bapak: <path d="M10 29 L19 20 L29 20 L38 29 L31 30 L24 26 L17 30 Z" fill={col} stroke={INK} strokeWidth="1.5" />,
    handlebar_curled: <path d="M6 22 C8 32 18 29 24 24 C30 29 40 32 42 22 C39 27 32 23 24 20 C16 23 9 27 6 22 Z" fill={col} stroke={INK} strokeWidth="1.4" />,
    walrus_thick: <path d="M8 29 C10 18 38 18 40 29 C34 34 14 34 8 29 Z" fill={col} stroke={INK} strokeWidth="1.6" />,
    chaplin_square: <rect x="18" y="21" width="12" height="8" rx="1.5" fill={col} stroke={INK} strokeWidth="1.5" />,
    regency_split: (
      <>
        <path d="M11 27 Q17 20 22 25" stroke={col} strokeWidth="4.2" fill="none" strokeLinecap="round" />
        <path d="M26 25 Q31 20 37 27" stroke={col} strokeWidth="4.2" fill="none" strokeLinecap="round" />
      </>
    ),
    dandy_twirl: <path d="M8 18 C12 28 19 26 24 23 C29 26 36 28 40 18" stroke={col} strokeWidth="3.5" fill="none" strokeLinecap="round" />,
    droopy_nusantara: <path d="M10 34 C11 20 37 20 38 34 C33 27 15 27 10 34 Z" fill={col} stroke={INK} strokeWidth="1.5" />,
    stubble_upper: (
      <g fill={col}>
        {[13, 17, 21, 25, 29, 33].map((x) => (
          <circle key={x} cx={x} cy="25" r="1.7" />
        ))}
      </g>
    ),
  };
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      {shapes[id]}
    </svg>
  );
}

export function renderBeardThumb(id: StudioBeardKind, col: string, skin: string): React.ReactNode {
  const jaw = <path d="M11 12 L37 12 L36 27 C36 37 12 37 12 27 Z" fill={skin} stroke={INK} strokeWidth="1.8" />;
  if (id === 'none') {
    return (
      <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
        {jaw}
      </svg>
    );
  }
  const shapes: Record<Exclude<StudioBeardKind, 'none'>, React.ReactNode> = {
    soul_patch: <polygon points="21,28 27,28 24,35" fill={col} stroke={INK} strokeWidth="1.3" />,
    goatee_pointed: <path d="M18 26 L30 26 L24 41 Z" fill={col} stroke={INK} strokeWidth="1.5" />,
    chin_strap: <path d="M11 18 C11 39 37 39 37 18 L34 18 C34 34 14 34 14 18 Z" fill={col} stroke={INK} strokeWidth="1.3" />,
    van_dyke: <path d="M17 24 Q24 21 31 24 M19 29 L29 29 L24 39 Z" fill={col} stroke={col} strokeWidth="2.2" />,
    royal_trim: <path d="M11 22 C11 39 37 39 37 22 L33 27 C30 33 18 33 15 27 Z" fill={col} stroke={INK} strokeWidth="1.5" />,
    short_boxed: <path d="M11 21 L37 21 L36 33 C36 39 12 39 12 33 Z" fill={col} stroke={INK} strokeWidth="1.5" />,
    bushy_full: <path d="M9 19 L39 19 C41 37 33 43 24 43 C15 43 7 37 9 19 Z" fill={col} stroke={INK} strokeWidth="1.6" />,
    long_ulama: <path d="M10 19 L38 19 C38 35 31 46 24 46 C17 46 10 35 10 19 Z" fill={col} stroke={INK} strokeWidth="1.6" />,
    mutton_chops: (
      <g fill={col} stroke={INK} strokeWidth="1.4">
        <path d="M10 14 L17 16 L16 32 L10 29 Z" />
        <path d="M38 14 L31 16 L32 32 L38 29 Z" />
      </g>
    ),
  };
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      {jaw}
      {shapes[id]}
    </svg>
  );
}

// ============================================================================
// 6. EYEWEAR (7), BODY SILHOUETTES (14), COLLARS (14), PATTERNS (16+9), PROPS (20)
// ============================================================================
export function renderEyewearThumb(id: StudioEyewearKind): React.ReactNode {
  if (id === 'none') {
    return (
      <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
        <circle cx="17" cy="24" r="3" fill="rgba(255,255,255,0.28)" />
        <circle cx="31" cy="24" r="3" fill="rgba(255,255,255,0.28)" />
      </svg>
    );
  }
  const strokeCol = id === 'brass_antique' || id === 'gold_monocle' ? '#d8a642' : '#d6d2cc';
  const lensFill = id === 'sunglasses_dark' ? '#1e2228' : 'rgba(130,210,245,0.28)';
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      {id === 'gold_monocle' ? (
        <>
          <circle cx="27" cy="22" r="9" fill={lensFill} stroke={strokeCol} strokeWidth="2.4" />
          <path d="M36 24 Q39 34 34 42" stroke={strokeCol} strokeWidth="1.8" fill="none" />
        </>
      ) : id === 'rect_modern' || id === 'half_rim_professor' ? (
        <>
          <rect x="6" y="18" width="15" height="11" rx="2" fill={lensFill} stroke={strokeCol} strokeWidth="2.2" />
          <rect x="27" y="18" width="15" height="11" rx="2" fill={lensFill} stroke={strokeCol} strokeWidth="2.2" />
          <line x1="21" y1="22" x2="27" y2="22" stroke={strokeCol} strokeWidth="2.2" />
        </>
      ) : (
        <>
          <circle cx="15" cy="24" r="8" fill={lensFill} stroke={strokeCol} strokeWidth="2.2" />
          <circle cx="33" cy="24" r="8" fill={lensFill} stroke={strokeCol} strokeWidth="2.2" />
          <line x1="23" y1="24" x2="25" y2="24" stroke={strokeCol} strokeWidth="2.2" />
        </>
      )}
    </svg>
  );
}

export function renderBodyShapeThumb(id: StudioBodyShape, topColor: string, secColor: string): React.ReactNode {
  const pathMap: Record<StudioBodyShape, string> = {
    athletic: 'M14 14 L34 14 L32 39 L16 39 Z',
    slim_tailored: 'M16 14 L32 14 L30 39 L18 39 Z',
    broad_v_chest: 'M10 13 L38 13 L31 39 L17 39 Z',
    stout_barrel: 'M12 15 C8 25 9 36 15 40 L33 40 C39 36 40 25 36 15 Z',
    kebaya_sarung: 'M15 14 L33 14 L30 28 L35 41 L13 41 L18 28 Z',
    beskap_jawa: 'M13 14 L35 14 L35 37 L24 34 L13 37 Z',
    baju_kurung: 'M14 14 L34 14 L36 41 L12 41 Z',
    aline_gown: 'M16 14 L32 14 L40 42 L8 42 Z',
    tall_gaunt: 'M17 10 L31 10 L30 42 L18 42 Z',
    cape_aristocrat: 'M12 13 L36 13 L42 40 L6 40 Z',
    hoodie_modern: 'M13 15 L35 15 L35 39 L13 39 Z',
    workwear_overall: 'M14 14 L34 14 L34 40 L14 40 Z',
    hunched_elder: 'M14 17 C20 12 32 14 35 20 L33 40 L15 40 Z',
    compact_kid: 'M15 20 L33 20 L32 39 L16 39 Z',
  };
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      <circle cx="24" cy="8.5" r="4.5" fill="#e2ba94" stroke={INK} strokeWidth="1.6" />
      <path d={pathMap[id]} fill={topColor} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {(id === 'workwear_overall' || id === 'beskap_jawa' || id === 'hoodie_modern') && (
        <path d="M18 22 L30 22 L30 33 L18 33 Z" fill={secColor} stroke={INK} strokeWidth="1.4" />
      )}
    </svg>
  );
}

export function renderCollarThumb(id: StudioCollarTieKind, acc: string): React.ReactNode {
  if (id === 'none') {
    return (
      <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
        <path d="M14 18 Q24 27 34 18" stroke="rgba(255,255,255,0.28)" strokeWidth="2.2" fill="none" />
      </svg>
    );
  }
  const isRed = id === 'tie_classic_red';
  const tieCol = isRed ? '#c82b2b' : id === 'tie_classic_dark' ? '#2c303a' : acc;
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      <path d="M10 15 L18 24 L24 19 L30 24 L38 15" fill="#f0ece2" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      {(id === 'tie_classic_dark' || id === 'tie_classic_red' || id === 'tie_striped_slim') && (
        <polygon points="24,18 20,34 24,42 28,34" fill={tieCol} stroke={INK} strokeWidth="1.7" />
      )}
      {(id === 'bowtie_formal' || id === 'ribbon_crosstie') && (
        <>
          <polygon points="12,18 24,23 12,28" fill={tieCol} stroke={INK} strokeWidth="1.6" />
          <polygon points="36,18 24,23 36,28" fill={tieCol} stroke={INK} strokeWidth="1.6" />
          <circle cx="24" cy="23" r="3" fill={tieCol} stroke={INK} strokeWidth="1.5" />
        </>
      )}
      {(id === 'poet_cravat_white' || id === 'ascot_silk' || id === 'ruff_pleated_1596') && (
        <ellipse cx="24" cy="25" rx="13" ry="7.5" fill="#f5efe2" stroke={INK} strokeWidth="1.8" />
      )}
    </svg>
  );
}

export function renderFabricPatternThumb(
  id: StudioTorsoPattern | StudioBottomPattern,
  baseCol: string,
  accCol: string
): React.ReactNode {
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      <rect x="6" y="6" width="36" height="36" rx="7" fill={baseCol} stroke={INK} strokeWidth="2" />
      {(id === 'lurik_stripes' || id === 'lurik_vertikal' || id === 'pinstripe_suit' || id === 'pinstripe') && (
        <g stroke={accCol} strokeWidth={id.includes('pinstripe') ? '1.3' : '2.8'}>
          <line x1="14" y1="8" x2="14" y2="40" />
          <line x1="24" y1="8" x2="24" y2="40" />
          <line x1="34" y1="8" x2="34" y2="40" />
        </g>
      )}
      {id === 'sailor_stripes' && (
        <g stroke="#f4f1e8" strokeWidth="3.2">
          <line x1="8" y1="15" x2="40" y2="15" />
          <line x1="8" y1="24" x2="40" y2="24" />
          <line x1="8" y1="33" x2="40" y2="33" />
        </g>
      )}
      {(id === 'plaid_flannel' || id === 'plaid_tartan' || id === 'saput_poleng') && (
        <g>
          <rect x="8" y="8" width="16" height="16" fill={id === 'saput_poleng' ? '#1c1c1c' : accCol} opacity="0.65" />
          <rect x="24" y="24" width="16" height="16" fill={id === 'saput_poleng' ? '#1c1c1c' : accCol} opacity="0.65" />
          <rect x="24" y="8" width="16" height="16" fill={id === 'saput_poleng' ? '#f5f2eb' : 'transparent'} opacity="0.8" />
        </g>
      )}
      {(id === 'batik_parang' || id === 'tweed_herringbone') && (
        <g stroke={accCol} strokeWidth="2.4" fill="none">
          <path d="M8 20 L20 8 M8 34 L34 8 M16 40 L40 16 M30 40 L40 30" />
        </g>
      )}
      {(id === 'batik_kawung' || id === 'floral_kebaya') && (
        <g fill={accCol} opacity="0.85">
          <circle cx="17" cy="17" r="4" />
          <circle cx="31" cy="17" r="4" />
          <circle cx="17" cy="31" r="4" />
          <circle cx="31" cy="31" r="4" />
          <circle cx="24" cy="24" r="3" fill="#fff3cf" />
        </g>
      )}
      {id === 'batik_megamendung' && (
        <path d="M10 28 C12 18 22 18 24 24 C26 18 36 18 38 28 Z" fill={accCol} stroke="#f5f0e2" strokeWidth="1.6" />
      )}
      {(id === 'tenun_ikat' || id === 'songket_gold' || id === 'songket_emas' || id === 'aceh_embroidery') && (
        <g stroke="#e6ba4c" strokeWidth="2" fill="none">
          <polygon points="24,11 35,24 24,37 13,24" />
          <line x1="8" y1="24" x2="40" y2="24" />
        </g>
      )}
      {id === 'military_safari' && (
        <g fill="none" stroke={INK} strokeWidth="1.6">
          <rect x="11" y="13" width="10" height="9" rx="1.5" />
          <rect x="27" y="13" width="10" height="9" rx="1.5" />
          <line x1="24" y1="10" x2="24" y2="38" />
        </g>
      )}
      {id === 'knit_sweater' && (
        <path d="M10 16 L17 22 L24 16 L31 22 L38 16 M10 28 L17 34 L24 28 L31 34 L38 28" stroke={accCol} strokeWidth="2.2" fill="none" />
      )}
      {id === 'patchwork_folk' && (
        <g stroke={INK} strokeWidth="1.4">
          <rect x="10" y="10" width="13" height="14" fill={accCol} opacity="0.7" />
          <rect x="25" y="24" width="13" height="14" fill="#c95b45" opacity="0.7" />
        </g>
      )}
      {id === 'koko_bordir' && (
        <g>
          <rect x="21" y="7" width="6" height="24" fill="#f8f6f0" stroke={INK} strokeWidth="1.3" />
          <g fill={accCol || '#2B8A6E'}>
            <polygon points="15,14 18,17 15,20 12,17" />
            <polygon points="15,24 18,27 15,30 12,27" />
            <polygon points="33,14 36,17 33,20 30,17" />
            <polygon points="33,24 36,27 33,30 30,27" />
          </g>
        </g>
      )}
      {id === 'daster_bunga' && (
        <g>
          {[
            [16, 16],
            [32, 16],
            [24, 24],
            [16, 32],
            [32, 32],
          ].map(([fx, fy], idx) => (
            <g key={idx}>
              <circle cx={fx} cy={fy} r="4.2" fill={accCol || '#fff6e4'} />
              <circle cx={fx} cy={fy} r="1.7" fill="#9c561e" />
            </g>
          ))}
        </g>
      )}
      {id === 'kaos_petir' && (
        <polygon points="26,11 17,25 24,25 20,38 32,22 25,22" fill={accCol || '#f2cc38'} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      )}
      {id === 'jaket_wartawan' && (
        <g>
          <rect x="18" y="7" width="12" height="34" fill={accCol || '#f4f1ea'} stroke={INK} strokeWidth="1.4" />
          <rect x="10" y="27" width="7" height="10" rx="1.5" fill="rgba(0,0,0,0.18)" stroke={INK} strokeWidth="1.2" />
          <rect x="31" y="27" width="7" height="10" rx="1.5" fill="rgba(0,0,0,0.18)" stroke={INK} strokeWidth="1.2" />
        </g>
      )}
      {id === 'cardigan_nenek' && (
        <g>
          <polygon points="17,7 31,7 24,25" fill={accCol || '#f5eed8'} stroke={INK} strokeWidth="1.4" />
          <circle cx="14" cy="21" r="3" fill="#ffffff" />
          <circle cx="14" cy="21" r="1.2" fill="#f2c84b" />
          <circle cx="34" cy="21" r="3" fill="#ffffff" />
          <circle cx="34" cy="21" r="1.2" fill="#f2c84b" />
        </g>
      )}
      {id === 'sarung_kotak_rt' && (
        <g>
          <line x1="8" y1="16" x2="40" y2="16" stroke="#f2e6cc" strokeWidth="2.1" />
          <line x1="8" y1="30" x2="40" y2="30" stroke="#f2e6cc" strokeWidth="2.1" />
          <line x1="15" y1="8" x2="15" y2="40" stroke="#f2e6cc" strokeWidth="2.1" />
          <line x1="33" y1="8" x2="33" y2="40" stroke="#f2e6cc" strokeWidth="2.1" />
          <rect x="20" y="7" width="8" height="34" fill="rgba(20,16,24,0.34)" stroke={INK} strokeWidth="1.2" />
        </g>
      )}
    </svg>
  );
}

export function renderBottomThumb(id: StudioBottomKind, col: string): React.ReactNode {
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      {id === 'trousers' && <path d="M14 10 L34 10 L36 42 L26 42 L24 24 L22 42 L12 42 Z" fill={col} stroke={INK} strokeWidth="2" />}
      {id === 'shorts' && <path d="M14 12 L34 12 L36 29 L26 29 L24 22 L22 29 L12 29 Z" fill={col} stroke={INK} strokeWidth="2" />}
      {id === 'sarung_panjang' && <rect x="13" y="10" width="22" height="32" rx="3" fill={col} stroke={INK} strokeWidth="2" />}
      {id === 'sarung_setengah' && (
        <>
          <rect x="13" y="10" width="22" height="18" rx="3" fill={col} stroke={INK} strokeWidth="2" />
          <rect x="15" y="28" width="7" height="13" fill="#2c2a2a" stroke={INK} strokeWidth="1.6" />
          <rect x="26" y="28" width="7" height="13" fill="#2c2a2a" stroke={INK} strokeWidth="1.6" />
        </>
      )}
      {id === 'rok_aline' && <polygon points="15,10 33,10 40,42 8,42" fill={col} stroke={INK} strokeWidth="2" strokeLinejoin="round" />}
      {id === 'rok_span' && <polygon points="15,10 33,10 31,42 17,42" fill={col} stroke={INK} strokeWidth="2" strokeLinejoin="round" />}
    </svg>
  );
}

export function renderSleeveThumb(id: StudioSleeveKind, topCol: string, skinCol: string): React.ReactNode {
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      <rect x="17" y="10" width="14" height="30" rx="6" fill={skinCol} stroke={INK} strokeWidth="2" />
      {id === 'clothed' && <rect x="16" y="9" width="16" height="27" rx="5" fill={topCol} stroke={INK} strokeWidth="2" />}
      {id === 'rolled_cuff' && (
        <>
          <rect x="16" y="9" width="16" height="18" rx="5" fill={topCol} stroke={INK} strokeWidth="2" />
          <rect x="15" y="24" width="18" height="5" rx="2" fill="#f3eee4" stroke={INK} strokeWidth="1.6" />
        </>
      )}
      {id === 'short_sleeve' && <rect x="16" y="9" width="16" height="13" rx="4" fill={topCol} stroke={INK} strokeWidth="2" />}
      {id === 'puffed_regency' && (
        <>
          <ellipse cx="24" cy="17" rx="11" ry="9" fill={topCol} stroke={INK} strokeWidth="2" />
          <rect x="17" y="22" width="14" height="13" rx="3" fill={topCol} stroke={INK} strokeWidth="2" />
        </>
      )}
    </svg>
  );
}

export function renderFootwearThumb(id: StudioFootwearKind, col: string, skinCol: string): React.ReactNode {
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      {id === 'barefoot' ? (
        <path d="M12 31 C12 24 22 24 27 27 L38 29 C41 31 39 36 33 36 L12 36 Z" fill={skinCol} stroke={INK} strokeWidth="2" />
      ) : id === 'boots_tall' ? (
        <path d="M14 10 L26 10 L26 26 L38 29 C40 31 39 37 33 37 L13 37 Z" fill={col} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      ) : id === 'boots_ankle' ? (
        <path d="M14 18 L26 18 L26 27 L38 29 C40 31 39 37 33 37 L13 37 Z" fill={col} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      ) : id === 'sandals_strap' ? (
        <>
          <path d="M11 33 L38 33 L37 37 L11 37 Z" fill={col} stroke={INK} strokeWidth="1.8" />
          <path d="M16 33 Q24 23 32 33" fill="none" stroke={col} strokeWidth="3.2" />
        </>
      ) : id === 'sandal_jepit' ? (
        <>
          <path d="M12 31 C12 25 22 25 27 28 L37 30 L35 35 L12 35 Z" fill={skinCol} stroke={INK} strokeWidth="1.7" />
          <rect x="9" y="33" width="31" height="4.5" rx="2" fill="#f4f2ec" stroke={INK} strokeWidth="1.7" />
          <path d="M14 33 L26 26 L36 33" fill="none" stroke={col || '#2E6EC4'} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : id === 'clogs_kayu' ? (
        <path d="M11 26 L26 26 L38 30 L37 37 L11 37 Z" fill="#b9834a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      ) : (
        <path d="M12 24 L25 24 L38 29 C41 31 39 37 33 37 L12 37 Z" fill={col} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      )}
    </svg>
  );
}

export function renderPropThumb(id: PropId): React.ReactNode {
  if (id === 'auto') {
    return (
      <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
        <circle cx="24" cy="24" r="14" fill="rgba(217,168,93,0.18)" stroke="#d9a85d" strokeWidth="2" />
        <text x="24" y="28" textAnchor="middle" fill="#ebc37f" fontSize="11" fontWeight="700">AUTO</text>
      </svg>
    );
  }
  if (id === 'none') {
    return (
      <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
        <circle cx="24" cy="24" r="13" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2" strokeDasharray="3 3" />
        <line x1="15" y1="33" x2="33" y2="15" stroke="rgba(255,255,255,0.32)" strokeWidth="2" />
      </svg>
    );
  }
  let art: React.ReactNode;
  switch (id) {
    case 'bottle':
      art = (
        <>
          <circle cx="24" cy="29" r="10" fill="#3ec6b8" stroke={INK} strokeWidth="2" />
          <rect x="20" y="13" width="8" height="7" fill="#d8edf2" stroke={INK} strokeWidth="1.8" />
          <rect x="21" y="9" width="6" height="4" fill="#a86f42" stroke={INK} strokeWidth="1.5" />
        </>
      );
      break;
    case 'sword':
      art = (
        <>
          <polygon points="36,8 40,12 20,32 16,28" fill="#cbd5df" stroke={INK} strokeWidth="1.8" />
          <line x1="14" y1="24" x2="24" y2="34" stroke="#d9a84c" strokeWidth="4" strokeLinecap="round" />
          <line x1="17" y1="31" x2="10" y2="38" stroke="#6c4529" strokeWidth="4" strokeLinecap="round" />
        </>
      );
      break;
    case 'bambu_runcing':
      art = (
        <>
          <line x1="12" y1="40" x2="36" y2="10" stroke="#9c8248" strokeWidth="5" strokeLinecap="round" />
          <polygon points="35,9 40,8 37,16" fill="#d8c38a" stroke={INK} strokeWidth="1.5" />
          <path d="M29 17 L39 20 L35 25 L26 21 Z" fill="#c82b2b" stroke={INK} strokeWidth="1.2" />
        </>
      );
      break;
    case 'bendera_indonesia':
      art = (
        <>
          <line x1="13" y1="41" x2="13" y2="8" stroke="#855a36" strokeWidth="3.2" strokeLinecap="round" />
          <rect x="15" y="10" width="24" height="9" fill="#d62828" stroke={INK} strokeWidth="1.5" />
          <rect x="15" y="19" width="24" height="9" fill="#f5f2ea" stroke={INK} strokeWidth="1.5" />
        </>
      );
      break;
    case 'keris_hunus':
      art = (
        <>
          <path d="M16 36 L20 28 C17 24 27 21 24 16 C22 12 31 11 33 8" stroke="#8b96a2" strokeWidth="4" fill="none" strokeLinecap="round" />
          <rect x="11" y="34" width="9" height="6" rx="2" fill="#6b4022" stroke={INK} strokeWidth="1.5" />
        </>
      );
      break;
    case 'tombak_nusantara':
      art = (
        <>
          <line x1="11" y1="40" x2="33" y2="14" stroke="#5c3822" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="38,8 34,19 28,14" fill="#cbd5df" stroke={INK} strokeWidth="1.6" />
          <circle cx="29" cy="18" r="3.5" fill="#c82b2b" />
        </>
      );
      break;
    case 'staff':
      art = (
        <>
          <line x1="15" y1="41" x2="31" y2="15" stroke="#6c4529" strokeWidth="4" strokeLinecap="round" />
          <circle cx="33" cy="13" r="6" fill="#48e0ff" stroke={INK} strokeWidth="1.8" />
        </>
      );
      break;
    case 'crate':
      art = (
        <>
          <rect x="11" y="13" width="26" height="22" rx="2" fill="#a97442" stroke={INK} strokeWidth="2" />
          <line x1="11" y1="13" x2="37" y2="35" stroke="#7a4d26" strokeWidth="3" />
          <rect x="11" y="13" width="26" height="22" fill="none" stroke={INK} strokeWidth="2" />
        </>
      );
      break;
    case 'phone':
      art = (
        <>
          <rect x="16" y="9" width="16" height="30" rx="3" fill="#2a2e38" stroke={INK} strokeWidth="2" />
          <rect x="18" y="13" width="12" height="22" rx="1" fill="#56c6f0" />
        </>
      );
      break;
    case 'laptop':
      art = (
        <>
          <rect x="11" y="12" width="26" height="17" rx="2" fill="#c4ced8" stroke={INK} strokeWidth="2" />
          <rect x="14" y="15" width="20" height="11" fill="#5cc4ec" />
          <polygon points="7,35 12,29 36,29 41,35" fill="#aeb8c2" stroke={INK} strokeWidth="1.8" />
        </>
      );
      break;
    case 'lantern_oil':
      art = (
        <>
          <rect x="17" y="18" width="14" height="15" rx="3" fill="#ffc85c" stroke={INK} strokeWidth="2" />
          <polygon points="14,18 34,18 24,10" fill="#a87432" stroke={INK} strokeWidth="1.8" />
          <rect x="15" y="33" width="18" height="5" rx="2" fill="#9c6b2d" stroke={INK} strokeWidth="1.8" />
        </>
      );
      break;
    case 'magnifying_glass':
      art = (
        <>
          <circle cx="21" cy="20" r="10" fill="rgba(140,224,248,0.45)" stroke="#d8a642" strokeWidth="3.2" />
          <line x1="28" y1="27" x2="38" y2="38" stroke="#6b4324" strokeWidth="4.5" strokeLinecap="round" />
        </>
      );
      break;
    case 'spyglass_brass':
      art = (
        <>
          <line x1="10" y1="33" x2="36" y2="15" stroke="#d8a642" strokeWidth="8" strokeLinecap="round" />
          <circle cx="37" cy="14" r="4" fill="#76d6f4" stroke={INK} strokeWidth="1.5" />
        </>
      );
      break;
    case 'kitab_tua':
    case 'notebook':
      art = (
        <>
          <rect x="12" y="10" width="24" height="28" rx="3" fill={id === 'kitab_tua' ? '#6e2426' : '#3b668c'} stroke={INK} strokeWidth="2" />
          <rect x="17" y="15" width="14" height="10" rx="1" fill="#e6ba4c" />
        </>
      );
      break;
    case 'scroll_perkamen':
      art = (
        <>
          <rect x="10" y="18" width="28" height="12" rx="5" fill="#f0dfba" stroke={INK} strokeWidth="2" />
          <rect x="21" y="17" width="6" height="14" fill="#c82b2b" stroke={INK} strokeWidth="1.5" />
        </>
      );
      break;
    case 'naskah_proklamasi':
      art = (
        <>
          <rect x="12" y="9" width="24" height="30" rx="2" fill="#f4ebd6" stroke={INK} strokeWidth="2" />
          <line x1="16" y1="16" x2="32" y2="16" stroke={INK} strokeWidth="2" />
          <line x1="16" y1="22" x2="32" y2="22" stroke={INK} strokeWidth="1.5" />
          <line x1="16" y1="28" x2="28" y2="28" stroke={INK} strokeWidth="1.5" />
        </>
      );
      break;
    case 'senter_ronda':
      art = (
        <>
          <rect x="19" y="21" width="10" height="19" rx="2" fill="#2a2e38" stroke={INK} strokeWidth="1.8" />
          <polygon points="15,12 33,12 29,21 19,21" fill="#424a58" stroke={INK} strokeWidth="1.8" />
          <rect x="16" y="8" width="16" height="4.5" rx="1.5" fill="#ffe46b" stroke={INK} strokeWidth="1.4" />
        </>
      );
      break;
    case 'tongkat_kakek':
      art = (
        <path d="M22 41 L22 15 C22 8 34 8 34 15" fill="none" stroke="#7a4a24" strokeWidth="4.8" strokeLinecap="round" />
      );
      break;
    case 'amplop_tebal':
      art = (
        <>
          <rect x="9" y="14" width="30" height="20" rx="2.5" fill="#e8c474" stroke={INK} strokeWidth="2" />
          <polyline points="10,15 24,25 38,15" fill="none" stroke={INK} strokeWidth="1.8" />
          <circle cx="24" cy="25" r="4" fill="#c9743e" stroke={INK} strokeWidth="1.5" />
        </>
      );
      break;
    case 'rengginang':
      art = (
        <>
          <circle cx="24" cy="24" r="13" fill="#dca032" stroke={INK} strokeWidth="2" />
          <ellipse cx="19" cy="19" rx="3.5" ry="1.8" fill="#f6e4a4" transform="rotate(-25 19 19)" />
          <ellipse cx="28" cy="20" rx="3.5" ry="1.8" fill="#f6e4a4" transform="rotate(30 28 20)" />
          <ellipse cx="23" cy="27" rx="3.8" ry="1.8" fill="#f6e4a4" transform="rotate(-15 23 27)" />
          <ellipse cx="29" cy="29" rx="3.2" ry="1.6" fill="#f6e4a4" transform="rotate(20 29 29)" />
        </>
      );
      break;
    case 'tea_tray':
    default:
      art = (
        <>
          <ellipse cx="24" cy="33" rx="17" ry="4.5" fill="#c89a4c" stroke={INK} strokeWidth="1.8" />
          <circle cx="20" cy="24" r="7" fill="#f2eee4" stroke={INK} strokeWidth="1.8" />
          <rect x="29" y="25" width="7" height="7" rx="1.5" fill="#f2eee4" stroke={INK} strokeWidth="1.6" />
        </>
      );
      break;
  }
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      {art}
    </svg>
  );
}

export function renderMotionThumb(id: MotionClipId): React.ReactNode {
  const stroke = '#ebc37f';
  const paths: Record<MotionClipId, React.ReactNode> = {
    idle: (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <circle cx="24" cy="11" r="4.5" />
        <line x1="24" y1="16" x2="24" y2="29" />
        <line x1="24" y1="19" x2="17" y2="27" />
        <line x1="24" y1="19" x2="31" y2="27" />
        <line x1="24" y1="29" x2="20" y2="41" />
        <line x1="24" y1="29" x2="28" y2="41" />
      </g>
    ),
    walk: (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="25" cy="10" r="4.5" />
        <line x1="25" y1="15" x2="23" y2="27" />
        <polyline points="24,18 31,23 34,19" />
        <polyline points="24,18 17,24 14,29" />
        <polyline points="23,27 30,33 32,41" />
        <polyline points="23,27 17,34 12,39" />
      </g>
    ),
    run: (
      <g stroke={stroke} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="28" cy="10" r="4.5" />
        <line x1="27" y1="15" x2="21" y2="26" />
        <polyline points="25,18 34,20 38,14" />
        <polyline points="25,18 16,22 12,18" />
        <polyline points="21,26 32,30 35,40" />
        <polyline points="21,26 13,32 8,36" />
      </g>
    ),
    wave: (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <circle cx="24" cy="11" r="4.5" />
        <line x1="24" y1="16" x2="24" y2="29" />
        <polyline points="24,19 32,15 36,8" />
        <line x1="24" y1="19" x2="17" y2="27" />
        <line x1="24" y1="29" x2="20" y2="41" />
        <line x1="24" y1="29" x2="28" y2="41" />
      </g>
    ),
    'hold-bottle': (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <circle cx="22" cy="11" r="4.5" />
        <line x1="22" y1="16" x2="22" y2="29" />
        <polyline points="22,19 29,22 33,17" />
        <circle cx="35" cy="15" r="3.5" fill="#3ec6b8" stroke="none" />
        <line x1="22" y1="29" x2="19" y2="41" />
        <line x1="22" y1="29" x2="26" y2="41" />
      </g>
    ),
    'carry-crate': (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <circle cx="22" cy="11" r="4.5" />
        <line x1="22" y1="16" x2="22" y2="29" />
        <rect x="27" y="16" width="12" height="11" rx="2" fill="rgba(217,168,93,0.3)" />
        <line x1="22" y1="29" x2="18" y2="41" />
        <line x1="22" y1="29" x2="27" y2="41" />
      </g>
    ),
    'staff-stance': (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <circle cx="20" cy="11" r="4.5" />
        <line x1="20" y1="16" x2="20" y2="29" />
        <line x1="34" y1="7" x2="34" y2="41" stroke="#58d6f0" />
        <line x1="20" y1="20" x2="34" y2="21" />
        <line x1="20" y1="29" x2="16" y2="41" />
        <line x1="20" y1="29" x2="25" y2="41" />
      </g>
    ),
    typing: (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <circle cx="22" cy="12" r="4.5" />
        <line x1="22" y1="17" x2="22" y2="30" />
        <polyline points="22,20 31,24 37,24" />
        <line x1="31" y1="27" x2="40" y2="27" stroke="#5cc4ec" />
        <line x1="22" y1="30" x2="19" y2="41" />
        <line x1="22" y1="30" x2="26" y2="41" />
      </g>
    ),
    'phone-call': (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <circle cx="24" cy="12" r="4.5" />
        <line x1="24" y1="17" x2="24" y2="30" />
        <polyline points="24,20 32,20 29,12" />
        <line x1="24" y1="30" x2="20" y2="41" />
        <line x1="24" y1="30" x2="28" y2="41" />
      </g>
    ),
    writing: (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <circle cx="22" cy="12" r="4.5" />
        <line x1="22" y1="17" x2="22" y2="30" />
        <polyline points="22,20 31,23 35,20" />
        <rect x="29" y="23" width="9" height="8" rx="1" fill="rgba(255,255,255,0.22)" />
        <line x1="22" y1="30" x2="18" y2="41" />
        <line x1="22" y1="30" x2="26" y2="41" />
      </g>
    ),
    'sword-slash': (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <circle cx="20" cy="12" r="4.5" />
        <line x1="20" y1="17" x2="18" y2="29" />
        <line x1="20" y1="20" x2="31" y2="16" />
        <line x1="31" y1="16" x2="41" y2="8" stroke="#d8e4ee" strokeWidth="3" />
        <line x1="18" y1="29" x2="12" y2="40" />
        <line x1="18" y1="29" x2="27" y2="40" />
      </g>
    ),
    jump: (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="24" cy="9" r="4.5" />
        <line x1="24" y1="14" x2="24" y2="24" />
        <polyline points="24,17 15,12 12,8" />
        <polyline points="24,17 33,12 36,8" />
        <polyline points="24,24 18,31 15,35" />
        <polyline points="24,24 30,31 33,35" />
      </g>
    ),
    'point-accuse': (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="21" cy="11" r="4.5" />
        <line x1="21" y1="16" x2="20" y2="29" />
        <line x1="21" y1="19" x2="40" y2="17" stroke="#f5d66b" strokeWidth="2.8" />
        <polyline points="21,19 13,23 18,28" />
        <line x1="20" y1="29" x2="15" y2="41" />
        <line x1="20" y1="29" x2="27" y2="41" />
      </g>
    ),
    'shock-recoil': (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="22" cy="12" r="4.5" />
        <line x1="22" y1="17" x2="26" y2="29" />
        <polyline points="23,19 13,17 11,10" />
        <polyline points="23,19 34,17 37,10" />
        <line x1="26" y1="29" x2="20" y2="40" />
        <line x1="26" y1="29" x2="32" y2="40" />
      </g>
    ),
    'scratch-head': (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="23" cy="12" r="4.5" />
        <line x1="23" y1="17" x2="23" y2="29" />
        <polyline points="23,20 33,17 28,11" />
        <polyline points="23,20 15,24 20,28" />
        <line x1="23" y1="29" x2="19" y2="41" />
        <line x1="23" y1="29" x2="27" y2="41" />
      </g>
    ),
    'hands-on-hips': (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="24" cy="11" r="4.5" />
        <line x1="24" y1="16" x2="24" y2="29" />
        <polyline points="24,19 14,23 22,28" />
        <polyline points="24,19 34,23 26,28" />
        <line x1="24" y1="29" x2="19" y2="41" />
        <line x1="24" y1="29" x2="29" y2="41" />
      </g>
    ),
    'whisper-lean': (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="27" cy="12" r="4.5" />
        <line x1="27" y1="17" x2="21" y2="29" />
        <polyline points="25,19 33,20 31,15" />
        <line x1="25" y1="19" x2="15" y2="26" />
        <line x1="21" y1="29" x2="16" y2="41" />
        <line x1="21" y1="29" x2="27" y2="41" />
      </g>
    ),
    'laugh-hard': (
      <g stroke={stroke} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="20" cy="11" r="4.5" />
        <line x1="21" y1="16" x2="25" y2="28" />
        <polyline points="22,19 30,24 25,27" />
        <line x1="22" y1="19" x2="12" y2="14" />
        <line x1="25" y1="28" x2="19" y2="40" />
        <line x1="25" y1="28" x2="31" y2="40" />
      </g>
    ),
  };
  return (
    <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
      {paths[id]}
    </svg>
  );
}

// ============================================================================
// 7. VISUAL EXPRESSION, EYES (10), BROWS (5), MOUTHS (11), FX (7) & HANDS (6)
// ============================================================================
export function renderEyeThumb(id: EyeShapeId): React.ReactNode {
  const s = '#f2ece2';
  const drawOne = (cx: number, side: -1 | 1) => {
    switch (id) {
      case 'happy':
        return <path d={`M${cx - 6} 26 Q${cx} 18 ${cx + 6} 26`} stroke={s} strokeWidth="2.6" fill="none" strokeLinecap="round" />;
      case 'closed':
        return <path d={`M${cx - 6} 24 Q${cx} 28 ${cx + 6} 24`} stroke={s} strokeWidth="2.5" fill="none" strokeLinecap="round" />;
      case 'squeeze':
        return <polyline points={`${cx + side * 5},19 ${cx - side * 4},24 ${cx + side * 5},29`} stroke={s} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />;
      case 'spiral':
        return <circle cx={cx} cy="24" r="5.5" fill="none" stroke={s} strokeWidth="2" strokeDasharray="5 2" />;
      case 'wide':
        return (
          <g>
            <circle cx={cx} cy="24" r="7" fill="#ffffff" stroke={INK} strokeWidth="1.8" />
            <circle cx={cx} cy="24" r="2.2" fill={INK} />
          </g>
        );
      case 'lidded':
      case 'half':
      case 'sharp':
        return (
          <g>
            <circle cx={cx} cy="25" r="5.5" fill="#ffffff" stroke={INK} strokeWidth="1.6" />
            <circle cx={cx} cy="25" r="2.6" fill={INK} />
            <line
              x1={cx - 6.5}
              y1={id === 'sharp' ? 21 - side * 2 : id === 'half' ? 24 : 21}
              x2={cx + 6.5}
              y2={id === 'sharp' ? 21 + side * 2 : id === 'half' ? 24 : 21}
              stroke="#ebc37f"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        );
      case 'sparkle':
        return (
          <g>
            <circle cx={cx} cy="24" r="6" fill="#ffffff" stroke={INK} strokeWidth="1.6" />
            <circle cx={cx} cy="24" r="3" fill={INK} />
            <circle cx={cx - 2} cy="22" r="1.4" fill="#ffe899" />
            <circle cx={cx + 2} cy="26" r="1" fill="#ffffff" />
          </g>
        );
      case 'normal':
      default:
        return (
          <g>
            <circle cx={cx} cy="24" r="5.8" fill="#ffffff" stroke={INK} strokeWidth="1.6" />
            <circle cx={cx} cy="24" r="2.8" fill={INK} />
            <circle cx={cx - 1.5} cy="22.5" r="1" fill="#ffffff" />
          </g>
        );
    }
  };
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      {drawOne(15, -1)}
      {drawOne(33, 1)}
    </svg>
  );
}

export function renderBrowThumb(id: BrowShapeId): React.ReactNode {
  const s = '#ebc37f';
  const paths: Record<BrowShapeId, React.ReactNode> = {
    neutral: (
      <>
        <line x1="9" y1="22" x2="20" y2="21" stroke={s} strokeWidth="3.2" strokeLinecap="round" />
        <line x1="28" y1="21" x2="39" y2="22" stroke={s} strokeWidth="3.2" strokeLinecap="round" />
      </>
    ),
    raised: (
      <>
        <path d="M9 22 Q14.5 14 20 20" stroke={s} strokeWidth="3.2" fill="none" strokeLinecap="round" />
        <path d="M28 20 Q33.5 14 39 22" stroke={s} strokeWidth="3.2" fill="none" strokeLinecap="round" />
      </>
    ),
    furrowed: (
      <>
        <line x1="9" y1="18" x2="21" y2="25" stroke={s} strokeWidth="3.4" strokeLinecap="round" />
        <line x1="39" y1="18" x2="27" y2="25" stroke={s} strokeWidth="3.4" strokeLinecap="round" />
      </>
    ),
    sad: (
      <>
        <line x1="9" y1="25" x2="20" y2="18" stroke={s} strokeWidth="3.2" strokeLinecap="round" />
        <line x1="39" y1="25" x2="28" y2="18" stroke={s} strokeWidth="3.2" strokeLinecap="round" />
      </>
    ),
    smirk: (
      <>
        <line x1="9" y1="23" x2="20" y2="24" stroke={s} strokeWidth="3.2" strokeLinecap="round" />
        <path d="M28 21 Q34 13 40 20" stroke={s} strokeWidth="3.2" fill="none" strokeLinecap="round" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      {paths[id]}
      <circle cx="15" cy="30" r="2.2" fill="rgba(255,255,255,0.35)" />
      <circle cx="33" cy="30" r="2.2" fill="rgba(255,255,255,0.35)" />
    </svg>
  );
}

export function renderMouthThumb(id: MouthShapeId): React.ReactNode {
  const s = '#f2ece2';
  const map: Record<MouthShapeId, React.ReactNode> = {
    neutral: <line x1="16" y1="25" x2="32" y2="25" stroke={s} strokeWidth="2.8" strokeLinecap="round" />,
    smile: <path d="M14 22 Q24 32 34 22" stroke={s} strokeWidth="2.8" fill="none" strokeLinecap="round" />,
    grin: <path d="M13 20 Q24 35 35 20 Z" fill="#ffffff" stroke={INK} strokeWidth="2" />,
    laugh: (
      <>
        <path d="M12 19 Q24 38 36 19 Z" fill="#7c2836" stroke={s} strokeWidth="2" />
        <ellipse cx="24" cy="29" rx="6" ry="3.2" fill="#e86e78" />
      </>
    ),
    'open-o': <ellipse cx="24" cy="25" rx="6.5" ry="8" fill="#7c2836" stroke={s} strokeWidth="2.4" />,
    shout: <rect x="14" y="17" width="20" height="16" rx="6" fill="#7c2836" stroke={s} strokeWidth="2.2" />,
    teeth: (
      <>
        <rect x="13" y="20" width="22" height="10" rx="3" fill="#ffffff" stroke={INK} strokeWidth="2" />
        <line x1="13" y1="25" x2="35" y2="25" stroke={INK} strokeWidth="1.4" />
      </>
    ),
    wave: <path d="M12 25 Q18 20 24 25 Q30 30 36 25" stroke={s} strokeWidth="2.8" fill="none" strokeLinecap="round" />,
    frown: <path d="M15 29 Q24 20 33 29" stroke={s} strokeWidth="2.8" fill="none" strokeLinecap="round" />,
    flat: <line x1="14" y1="25" x2="34" y2="25" stroke={s} strokeWidth="3.2" strokeLinecap="round" />,
    cat: <path d="M13 24 Q18.5 30 24 24 Q29.5 30 35 24" stroke={s} strokeWidth="2.6" fill="none" strokeLinecap="round" />,
  };
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      {map[id]}
    </svg>
  );
}

export function renderExpressionPresetThumb(
  state: Pick<ExpressionState, 'eyeShape' | 'browShape' | 'mouthShape' | 'fx'>
): React.ReactNode {
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
      <circle cx="24" cy="24" r="17" fill="#e8be94" stroke={INK} strokeWidth="2" />
      {/* Mini eyes */}
      {state.eyeShape === 'happy' ? (
        <>
          <path d="M14 23 Q17.5 18 21 23" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M27 23 Q30.5 18 34 23" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </>
      ) : state.eyeShape === 'closed' ? (
        <>
          <line x1="14" y1="23" x2="21" y2="23" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="27" y1="23" x2="34" y2="23" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : state.eyeShape === 'spiral' ? (
        <>
          <circle cx="17.5" cy="22" r="3.4" fill="none" stroke={INK} strokeWidth="1.8" strokeDasharray="3 1.5" />
          <circle cx="30.5" cy="22" r="3.4" fill="none" stroke={INK} strokeWidth="1.8" strokeDasharray="3 1.5" />
        </>
      ) : (
        <>
          <circle cx="17.5" cy="22" r={state.eyeShape === 'wide' ? '4.2' : '3.2'} fill="#ffffff" stroke={INK} strokeWidth="1.4" />
          <circle cx="30.5" cy="22" r={state.eyeShape === 'wide' ? '4.2' : '3.2'} fill="#ffffff" stroke={INK} strokeWidth="1.4" />
          <circle cx="17.5" cy="22" r="1.6" fill={INK} />
          <circle cx="30.5" cy="22" r="1.6" fill={INK} />
        </>
      )}
      {/* Mini brows */}
      {state.browShape === 'furrowed' && (
        <>
          <line x1="13" y1="15" x2="21" y2="18.5" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <line x1="35" y1="15" x2="27" y2="18.5" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {state.browShape === 'sad' && (
        <>
          <line x1="13" y1="18.5" x2="21" y2="15" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <line x1="35" y1="18.5" x2="27" y2="15" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {/* Mini mouth */}
      {state.mouthShape === 'smile' || state.mouthShape === 'grin' || state.mouthShape === 'laugh' ? (
        <path d="M18 30 Q24 35 30 30" stroke={INK} strokeWidth="2.2" fill={state.mouthShape === 'laugh' ? '#7c2836' : 'none'} strokeLinecap="round" />
      ) : state.mouthShape === 'open-o' || state.mouthShape === 'shout' ? (
        <ellipse cx="24" cy="31" rx="3.8" ry="4.5" fill="#7c2836" stroke={INK} strokeWidth="1.8" />
      ) : state.mouthShape === 'frown' ? (
        <path d="M18 33 Q24 28 30 33" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      ) : (
        <line x1="19" y1="31" x2="29" y2="31" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      )}
      {state.fx.sweatDrop && <path d="M38 14 Q41 20 38 22 Q35 20 38 14 Z" fill="#6ccdf2" stroke={INK} strokeWidth="1.1" />}
      {state.fx.angerVein && <path d="M35 12 L38 15 L41 12 M35 18 L38 15 L41 18" stroke="#e04646" strokeWidth="1.8" fill="none" />}
      {state.fx.sparkleStars && <polygon points="39,10 40.5,14 44,15 40.5,16 39,20 37.5,16 34,15 37.5,14" fill="#ffe169" />}
    </svg>
  );
}

export function renderMicroFxThumb(key: keyof MicroFXState): React.ReactNode {
  const map: Record<keyof MicroFXState, React.ReactNode> = {
    sweatDrop: <path d="M24 10 C32 22 33 34 24 36 C15 34 16 22 24 10 Z" fill="#6ccdf2" stroke={INK} strokeWidth="2" />,
    angerVein: <path d="M15 15 Q22 22 15 33 M33 15 Q26 22 33 33 M15 15 Q24 22 33 15 M15 33 Q24 26 33 33" stroke="#e84a4a" strokeWidth="3" fill="none" strokeLinecap="round" />,
    sparkleStars: <polygon points="24,8 28,20 40,24 28,28 24,40 20,28 8,24 20,20" fill="#ffe066" stroke={INK} strokeWidth="1.8" />,
    exclamation: (
      <g fill="#f0b84c" stroke={INK} strokeWidth="1.6">
        <rect x="21" y="9" width="6" height="19" rx="3" />
        <circle cx="24" cy="35" r="3.5" />
      </g>
    ),
    tearDrop: <path d="M24 12 C30 22 31 32 24 35 C17 32 18 22 24 12 Z" fill="#82dcfa" stroke="#ffffff" strokeWidth="1.8" />,
    gloomLines: (
      <g stroke="#8e94b8" strokeWidth="3" strokeLinecap="round">
        <line x1="14" y1="10" x2="14" y2="36" />
        <line x1="24" y1="14" x2="24" y2="38" />
        <line x1="34" y1="10" x2="34" y2="36" />
      </g>
    ),
    breathPuff: <path d="M12 24 C18 16 26 16 32 22 C36 22 38 28 32 30 L14 30 Z" fill="#e6edf2" stroke={INK} strokeWidth="1.8" />,
  };
  return (
    <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
      {map[key]}
    </svg>
  );
}

export function renderHandGestureThumb(id: HandGestureId): React.ReactNode {
  const skin = '#e8be94';
  const map: Record<HandGestureId, React.ReactNode> = {
    relaxed: (
      <g fill={skin} stroke={INK} strokeWidth="2">
        <circle cx="24" cy="26" r="10" />
        <ellipse cx="15" cy="23" rx="3.5" ry="5" transform="rotate(-20 15 23)" />
      </g>
    ),
    fist: (
      <g fill={skin} stroke={INK} strokeWidth="2">
        <rect x="13" y="16" width="22" height="18" rx="7" />
        <line x1="18" y1="22" x2="30" y2="22" stroke={INK} strokeWidth="1.8" />
      </g>
    ),
    open: (
      <g fill={skin} stroke={INK} strokeWidth="1.8">
        <rect x="15" y="21" width="18" height="15" rx="6" />
        <rect x="13" y="10" width="4" height="13" rx="2" />
        <rect x="19" y="8" width="4" height="14" rx="2" />
        <rect x="25" y="9" width="4" height="13" rx="2" />
        <rect x="31" y="12" width="4" height="11" rx="2" />
      </g>
    ),
    point: (
      <g fill={skin} stroke={INK} strokeWidth="1.8">
        <rect x="15" y="21" width="18" height="15" rx="6" />
        <rect x="21" y="7" width="5" height="16" rx="2.5" />
      </g>
    ),
    grip: (
      <g fill={skin} stroke={INK} strokeWidth="2">
        <rect x="14" y="16" width="20" height="17" rx="7" />
        <line x1="14" y1="24" x2="34" y2="24" stroke="#d9a85d" strokeWidth="4" />
        <rect x="16" y="21" width="16" height="6" rx="3" />
      </g>
    ),
    peace: (
      <g fill={skin} stroke={INK} strokeWidth="1.8">
        <rect x="15" y="22" width="18" height="15" rx="6" />
        <rect x="17" y="8" width="4.5" height="16" rx="2.2" transform="rotate(-10 19 16)" />
        <rect x="26" y="8" width="4.5" height="16" rx="2.2" transform="rotate(10 28 16)" />
      </g>
    ),
  };
  return (
    <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
      {map[id]}
    </svg>
  );
}
