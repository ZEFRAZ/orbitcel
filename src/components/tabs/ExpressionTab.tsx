import React, { useMemo, useRef } from 'react';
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
import { VisualAccordion, VisualTileGrid } from '../VisualPicker';
import {
  renderBrowThumb,
  renderExpressionPresetThumb,
  renderEyeThumb,
  renderMicroFxThumb,
  renderMouthThumb,
} from '../visualThumbs';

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
  { id: 'lidded', label: 'Tenang' },
  { id: 'happy', label: 'Senyum' },
  { id: 'squeeze', label: 'Tawa ><' },
  { id: 'wide', label: 'Kaget' },
  { id: 'sharp', label: 'Fokus' },
  { id: 'half', label: 'Sayu' },
  { id: 'closed', label: 'Tutup' },
  { id: 'sparkle', label: 'Bintang' },
  { id: 'spiral', label: 'Pusing' },
];

const BROW_OPTIONS: Array<{ id: BrowShapeId; label: string }> = [
  { id: 'neutral', label: 'Netral' },
  { id: 'raised', label: 'Angkat' },
  { id: 'furrowed', label: 'Menukik' },
  { id: 'sad', label: 'Sedih' },
  { id: 'smirk', label: '1 Alis' },
];

const MOUTH_OPTIONS: Array<{ id: MouthShapeId; label: string }> = [
  { id: 'neutral', label: 'Netral' },
  { id: 'smile', label: 'Senyum' },
  { id: 'grin', label: 'Seringai' },
  { id: 'laugh', label: 'Tawa' },
  { id: 'open-o', label: 'Buka O' },
  { id: 'shout', label: 'Teriak' },
  { id: 'teeth', label: 'Gigi' },
  { id: 'wave', label: 'Gugup' },
  { id: 'frown', label: 'Cemberut' },
  { id: 'flat', label: 'Datar' },
  { id: 'cat', label: 'Kucing' },
];

const FX_ITEMS: Array<{ key: keyof MicroFXState; label: string }> = [
  { key: 'sweatDrop', label: 'Keringat' },
  { key: 'angerVein', label: 'Urat Marah' },
  { key: 'sparkleStars', label: 'Bintang' },
  { key: 'exclamation', label: 'Kaget !' },
  { key: 'tearDrop', label: 'Air Mata' },
  { key: 'gloomLines', label: 'Suram' },
  { key: 'breathPuff', label: 'Napas' },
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

  const presetOptions = useMemo(
    () =>
      (Object.keys(EXPRESSION_PRESETS) as ExpressionPresetId[]).map((id) => ({
        id,
        label: EXPRESSION_PRESETS[id].label,
      })),
    []
  );

  const toggleFx = (key: keyof MicroFXState) => {
    onExpressionChange({
      preset: 'custom',
      fx: { ...expression.fx, [key]: !expression.fx[key] },
    });
  };

  return (
    <>
      <VisualAccordion
        title="Preset Ekspresi Wajah"
        count={presetOptions.length}
        activeLabel={expression.preset === 'custom' ? 'Kustom' : EXPRESSION_PRESETS[expression.preset].label}
        activeThumb={renderExpressionPresetThumb(expression)}
        defaultOpen
      >
        <VisualTileGrid
          options={presetOptions}
          value={expression.preset === 'custom' ? 'neutral' : expression.preset}
          columns={4}
          renderThumb={(id) => renderExpressionPresetThumb(EXPRESSION_PRESETS[id].state)}
          onChange={onExpressionPreset}
        />
      </VisualAccordion>

      <div className="section-block">
        <div className="section-heading">Micro-FX Kartun (Multi-Toggle)</div>
        <div className="visual-tile-grid cols-4">
          {FX_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`visual-tile ${expression.fx[item.key] ? 'active' : ''}`}
              onClick={() => toggleFx(item.key)}
            >
              <div className="visual-tile-art">{renderMicroFxThumb(item.key)}</div>
              <span className="visual-tile-label">{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      <VisualAccordion
        title="Bentuk Mata"
        count={EYE_OPTIONS.length}
        activeLabel={EYE_OPTIONS.find((o) => o.id === expression.eyeShape)?.label ?? expression.eyeShape}
        activeThumb={renderEyeThumb(expression.eyeShape)}
      >
        <VisualTileGrid
          options={EYE_OPTIONS}
          value={expression.eyeShape}
          columns={4}
          renderThumb={renderEyeThumb}
          onChange={(eyeShape) => onExpressionChange({ preset: 'custom', eyeShape })}
        />
      </VisualAccordion>

      <VisualAccordion
        title="Bentuk Alis"
        count={BROW_OPTIONS.length}
        activeLabel={BROW_OPTIONS.find((o) => o.id === expression.browShape)?.label ?? expression.browShape}
        activeThumb={renderBrowThumb(expression.browShape)}
      >
        <VisualTileGrid
          options={BROW_OPTIONS}
          value={expression.browShape}
          columns={3}
          renderThumb={renderBrowThumb}
          onChange={(browShape) => onExpressionChange({ preset: 'custom', browShape })}
        />
      </VisualAccordion>

      <VisualAccordion
        title="Bentuk Mulut"
        count={MOUTH_OPTIONS.length}
        activeLabel={MOUTH_OPTIONS.find((o) => o.id === expression.mouthShape)?.label ?? expression.mouthShape}
        activeThumb={renderMouthThumb(expression.mouthShape)}
      >
        <VisualTileGrid
          options={MOUTH_OPTIONS}
          value={expression.mouthShape}
          columns={4}
          renderThumb={renderMouthThumb}
          onChange={(mouthShape) => onExpressionChange({ preset: 'custom', mouthShape })}
        />
      </VisualAccordion>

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
