import React, { useRef } from 'react';
import { Mic, Trash2 } from 'lucide-react';
import { EXPRESSION_PRESETS } from '../../data/presets';
import {
  AudioLipSyncEnvelope,
  BrowShapeId,
  ExpressionPresetId,
  ExpressionState,
  EyeShapeId,
  MicroFXState,
  MouthShapeId,
} from '../../types/workbench';

interface ExpressionTabProps {
  expression: ExpressionState;
  audioEnvelope: AudioLipSyncEnvelope | null;
  onExpressionPreset: (preset: ExpressionPresetId) => void;
  onExpressionChange: (patch: Partial<ExpressionState>) => void;
  onUploadAudio: (file: File) => void;
  onClearAudio: () => void;
}

const EYE_OPTIONS: Array<{ id: EyeShapeId; label: string }> = [
  { id: 'normal', label: 'Normal' },
  { id: 'lidded', label: 'Lidded (Tenang)' },
  { id: 'happy', label: 'Senyum (^ ^)' },
  { id: 'squeeze', label: 'Tawa (> <)' },
  { id: 'wide', label: 'Lebar / Kaget' },
  { id: 'sharp', label: 'Tajam / Fokus' },
  { id: 'half', label: 'Sayu / Ngantuk' },
  { id: 'closed', label: 'Tertutup' },
  { id: 'sparkle', label: 'Bintang ✨' },
  { id: 'spiral', label: 'Spiral Pusing' },
];

const BROW_OPTIONS: Array<{ id: BrowShapeId; label: string }> = [
  { id: 'neutral', label: 'Netral' },
  { id: 'raised', label: 'Terangkat' },
  { id: 'furrowed', label: 'Menukik' },
  { id: 'sad', label: 'Sedih' },
  { id: 'smirk', label: 'Asimetris (1 Alis)' },
];

const MOUTH_OPTIONS: Array<{ id: MouthShapeId; label: string }> = [
  { id: 'neutral', label: 'Garis Halus' },
  { id: 'smile', label: 'Senyum' },
  { id: 'grin', label: 'Seringai D' },
  { id: 'laugh', label: 'Tawa Lebar' },
  { id: 'open-o', label: 'Terbuka O' },
  { id: 'shout', label: 'Teriak / Aksi' },
  { id: 'teeth', label: 'Gigi Rapat' },
  { id: 'wave', label: 'Gugup (~)' },
  { id: 'frown', label: 'Cemberut' },
  { id: 'flat', label: 'Datar' },
  { id: 'cat', label: 'Kucing (:3)' },
];

const FX_ITEMS: Array<{ key: keyof MicroFXState; label: string }> = [
  { key: 'sweatDrop', label: 'Keringat 💧' },
  { key: 'angerVein', label: 'Urat Marah 💢' },
  { key: 'sparkleStars', label: 'Bintang Eureka ✨' },
  { key: 'exclamation', label: 'Garis Kaget !' },
  { key: 'tearDrop', label: 'Air Mata' },
  { key: 'gloomLines', label: 'Garis Suram' },
  { key: 'breathPuff', label: 'Hembusan Napas' },
];

export const ExpressionTab: React.FC<ExpressionTabProps> = ({
  expression,
  audioEnvelope,
  onExpressionPreset,
  onExpressionChange,
  onUploadAudio,
  onClearAudio,
}) => {
  const audioInputRef = useRef<HTMLInputElement>(null);
  const toggleFx = (key: keyof MicroFXState) => {
    onExpressionChange({
      preset: 'custom',
      fx: { ...expression.fx, [key]: !expression.fx[key] },
    });
  };

  return (
    <>
      <div className="section-block">
        <div className="section-heading">Preset Ekspresi 16D (16 Archetype)</div>
        <div className="chip-wrap">
          {(Object.keys(EXPRESSION_PRESETS) as ExpressionPresetId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={`choice-chip ${expression.preset === id ? 'active' : ''}`}
              onClick={() => onExpressionPreset(id)}
            >
              {EXPRESSION_PRESETS[id].label}
            </button>
          ))}
        </div>
      </div>

      <div className="section-block">
        <div className="section-heading">Micro-FX Kartun (Ricks Clips Standard)</div>
        <div className="chip-wrap">
          {FX_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`choice-chip ${expression.fx[item.key] ? 'active' : ''}`}
              onClick={() => toggleFx(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="section-block">
        <div className="section-heading">Bentuk Mata</div>
        <div className="chip-wrap">
          {EYE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`choice-chip ${expression.eyeShape === opt.id ? 'active' : ''}`}
              onClick={() => onExpressionChange({ preset: 'custom', eyeShape: opt.id })}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="section-block">
        <div className="section-heading">Bentuk Alis</div>
        <div className="chip-wrap">
          {BROW_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`choice-chip ${expression.browShape === opt.id ? 'active' : ''}`}
              onClick={() => onExpressionChange({ preset: 'custom', browShape: opt.id })}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="section-block">
        <div className="section-heading">Bentuk Mulut</div>
        <div className="chip-wrap">
          {MOUTH_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`choice-chip ${expression.mouthShape === opt.id ? 'active' : ''}`}
              onClick={() => onExpressionChange({ preset: 'custom', mouthShape: opt.id })}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="joint-group">
        <div className="joint-group-title">
          <span>Arah Lirikan & Rona Pipi</span>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => onExpressionChange({ gazeX: 0, gazeY: 0 })}
          >
            Tengah
          </button>
        </div>

        <div className="slider-row">
          <div className="slider-meta">
            <span>Lirikan Horizontal</span>
            <span className="tabular">{Math.round(expression.gazeX * 100)}%</span>
          </div>
          <input
            type="range"
            className="studio-range"
            min={-1}
            max={1}
            step={0.05}
            value={expression.gazeX}
            onChange={(e) => onExpressionChange({ gazeX: Number(e.target.value) })}
          />
        </div>

        <div className="slider-row">
          <div className="slider-meta">
            <span>Lirikan Vertikal</span>
            <span className="tabular">{Math.round(expression.gazeY * 100)}%</span>
          </div>
          <input
            type="range"
            className="studio-range"
            min={-1}
            max={1}
            step={0.05}
            value={expression.gazeY}
            onChange={(e) => onExpressionChange({ gazeY: Number(e.target.value) })}
          />
        </div>

        <div className="slider-row">
          <div className="slider-meta">
            <span>Rona Pipi (Blush)</span>
            <span className="tabular">{Math.round(expression.blush * 100)}%</span>
          </div>
          <input
            type="range"
            className="studio-range"
            min={0}
            max={1}
            step={0.05}
            value={expression.blush}
            onChange={(e) => onExpressionChange({ blush: Number(e.target.value) })}
          />
        </div>
      </div>

      <div className="section-block">
        <div className="section-heading">Animasi Wajah Otomatis</div>
        <div
          className="toggle-row"
          role="switch"
          aria-checked={expression.autoBlink}
          tabIndex={0}
          onClick={() => onExpressionChange({ autoBlink: !expression.autoBlink })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onExpressionChange({ autoBlink: !expression.autoBlink });
            }
          }}
        >
          <span className="toggle-label">Kedip Otomatis (Auto-Blink)</span>
          <span className={`toggle-switch ${expression.autoBlink ? 'on' : ''}`} />
        </div>

        <div
          className="toggle-row"
          role="switch"
          aria-checked={expression.lipSync}
          tabIndex={0}
          onClick={() => onExpressionChange({ lipSync: !expression.lipSync })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onExpressionChange({ lipSync: !expression.lipSync });
            }
          }}
        >
          <span className="toggle-label">Simulasi Bicara / Audio Lip-Sync</span>
          <span className={`toggle-switch ${expression.lipSync ? 'on' : ''}`} />
        </div>

        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*,.wav,.mp3,.ogg,.m4a"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              onUploadAudio(f);
              e.target.value = '';
            }
          }}
        />
        <div className="control-grid-2" style={{ marginTop: 4 }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => audioInputRef.current?.click()}>
            <Mic size={13} />
            {audioEnvelope ? 'Ganti Audio Dialog' : 'Impor Audio (WAV/MP3)'}
          </button>
          {audioEnvelope && (
            <button type="button" className="btn btn-sm btn-danger" onClick={onClearAudio}>
              <Trash2 size={12} />
              Hapus ({audioEnvelope.durationSec.toFixed(1)}s)
            </button>
          )}
        </div>
      </div>
    </>
  );
};
