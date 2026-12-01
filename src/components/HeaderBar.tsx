import React, { useRef } from 'react';
import { Download, FolderOpen, Gauge, ImagePlus, Layers, Redo2, RotateCcw, Sparkles, Undo2 } from 'lucide-react';
import { PerformanceQualityMode, RenderPassId, StageBackdropId } from '../types/workbench';

interface HeaderBarProps {
  renderPass: RenderPassId;
  backdrop: StageBackdropId;
  qualityMode: PerformanceQualityMode;
  hasCustomBackdrop: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onRenderPassChange: (pass: RenderPassId) => void;
  onBackdropChange: (bg: StageBackdropId) => void;
  onQualityModeChange: (mode: PerformanceQualityMode) => void;
  onUploadCustomBackdrop: (file: File) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSavePreset: () => void;
  onLoadPreset: (file: File) => void;
  onResetAll: () => void;
}

const PASS_OPTIONS: Array<{ id: RenderPassId; label: string }> = [
  { id: 'cel', label: 'Cel 2D' },
  { id: 'flat', label: 'Flat' },
  { id: 'lineart', label: 'Lineart' },
  { id: 'mannequin', label: 'Manekin' },
  { id: 'depth', label: 'Depth' },
];

const BACKDROP_OPTIONS: Array<{ id: StageBackdropId; label: string }> = [
  { id: 'paper', label: 'Kertas' },
  { id: 'dark', label: 'Gelap' },
  { id: 'transparent', label: 'Alpha' },
  { id: 'chroma', label: 'Green' },
  { id: 'custom-3d', label: 'Latar 3D' },
];

export const HeaderBar: React.FC<HeaderBarProps> = React.memo(({
  renderPass,
  backdrop,
  qualityMode,
  hasCustomBackdrop,
  canUndo,
  canRedo,
  onRenderPassChange,
  onBackdropChange,
  onQualityModeChange,
  onUploadCustomBackdrop,
  onUndo,
  onRedo,
  onSavePreset,
  onLoadPreset,
  onResetAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bgInputRef = useRef<HTMLInputElement>(null);

  return (
    <header className="header-bar">
      <div className="brand-lockup">
        <div className="brand-emblem" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <ellipse cx="12" cy="12" rx="9.5" ry="4.5" transform="rotate(-24 12 12)" stroke="currentColor" strokeWidth="1.8" />
            <polygon points="12,4 16.5,12 12,20 7.5,12" stroke="currentColor" strokeWidth="1.8" fill="rgba(235,195,127,0.18)" />
            <circle cx="12" cy="12" r="2.2" fill="currentColor" />
          </svg>
        </div>
        <div className="brand-title-wrap">
          <div className="brand-name">ORBITCEL</div>
          <div className="brand-sub">v5.0 · 60 FPS Hybrid 2D/3D Studio</div>
        </div>
      </div>

      <div className="header-center-pills">
        <div className="pill-group" role="group" aria-label="Mode Performa Laptop">
          <span style={{ padding: '0 4px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
            <Gauge size={13} />
          </span>
          <button
            type="button"
            className={`pill-btn ${qualityMode === 'performance' ? 'active' : ''}`}
            onClick={() => onQualityModeChange('performance')}
            title="Mode Ringan 60 FPS (4× lebih hemat RAM/GPU untuk laptop; ekspor tetap resolusi penuh)"
          >
            Ringan 60FPS
          </button>
          <button
            type="button"
            className={`pill-btn ${qualityMode === 'hd' ? 'active' : ''}`}
            onClick={() => onQualityModeChange('hd')}
            title="Mode Preview HD 2× Retina"
          >
            HD 2×
          </button>
        </div>

        <div className="pill-group" role="group" aria-label="Render Pass">
          <span style={{ padding: '0 4px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
            <Sparkles size={13} />
          </span>
          {PASS_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`pill-btn ${renderPass === opt.id ? 'active' : ''}`}
              onClick={() => onRenderPassChange(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="pill-group" role="group" aria-label="Latar Panggung">
          <span style={{ padding: '0 4px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
            <Layers size={13} />
          </span>
          {BACKDROP_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`pill-btn ${backdrop === opt.id ? 'active' : ''}`}
              onClick={() => {
                if (opt.id === 'custom-3d' && !hasCustomBackdrop) {
                  bgInputRef.current?.click();
                } else {
                  onBackdropChange(opt.id);
                }
              }}
            >
              {opt.label}
            </button>
          ))}
          <button
            type="button"
            className="pill-btn"
            onClick={() => bgInputRef.current?.click()}
            title="Unggah gambar render latar 3D (.png/.jpg) untuk mencocokkan elevasi & cahaya"
          >
            <ImagePlus size={12} />
          </button>
        </div>
      </div>

      <div className="header-actions">
        <input
          ref={bgInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onUploadCustomBackdrop(file);
              e.target.value = '';
            }
          }}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onLoadPreset(file);
              e.target.value = '';
            }
          }}
        />
        <button
          type="button"
          className="btn btn-ghost"
          disabled={!canUndo}
          onClick={onUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          <Undo2 size={14} />
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={!canRedo}
          onClick={onRedo}
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
        >
          <Redo2 size={14} />
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => fileInputRef.current?.click()}
          title="Muat file setelan karakter (.json)"
        >
          <FolderOpen size={14} />
          Buka
        </button>
        <button
          type="button"
          className="btn"
          onClick={onSavePreset}
          title="Simpan seluruh konfigurasi karakter, pose & keyframe ke JSON"
        >
          <Download size={14} />
          Simpan
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onResetAll}
          title="Reset seluruh workbench ke bawaan"
          aria-label="Reset workbench"
        >
          <RotateCcw size={14} />
        </button>
      </div>
    </header>
  );
});
