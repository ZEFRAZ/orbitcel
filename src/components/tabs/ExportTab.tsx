import React from 'react';
import {
  CheckCircle2,
  Clapperboard,
  Code2,
  FileJson,
  FolderSync,
  Grid2X2,
  Image,
  LayoutGrid,
  Link2,
  MessageSquare,
  Plus,
  Trash2,
} from 'lucide-react';
import { ExportSettings, RenderPassId, SavedCastEntry } from '../../types/workbench';

interface ExportTabProps {
  settings: ExportSettings;
  renderPass: RenderPassId;
  videoProgress: number | null;
  savedCast: SavedCastEntry[];
  workspaceName: string | null;
  isSyncingWorkspace: boolean;
  onSettingsChange: (patch: Partial<ExportSettings>) => void;
  onRenderPassChange: (pass: RenderPassId) => void;
  onExportPng: () => void;
  onExportTurnaround: () => void;
  onExportSpriteSheet: () => void;
  onExportMultiAngleAtlas: () => void;
  onExportLipSyncSheet: () => void;
  onExportVideo: () => void;
  onSavePresetJson: () => void;
  onCopyRemotionSpec: () => void;
  onDownloadRemotionSpec: () => void;
  onCopyRemotionActorComponent: () => void;
  onConnectWorkspace: () => void;
  onSyncToWorkspace: () => void;
  onSaveToLibrary: () => void;
  onLoadFromLibrary: (id: string) => void;
  onDeleteFromLibrary: (id: string) => void;
}

const PASS_CARDS: Array<{ id: RenderPassId; label: string }> = [
  { id: 'cel', label: 'Cel 2D' },
  { id: 'flat', label: 'Flat Albedo' },
  { id: 'lineart', label: 'Lineart' },
  { id: 'mannequin', label: 'Manekin' },
  { id: 'depth', label: 'Depth Map' },
];

export const ExportTab: React.FC<ExportTabProps> = ({
  settings,
  renderPass,
  videoProgress,
  savedCast,
  workspaceName,
  isSyncingWorkspace,
  onSettingsChange,
  onRenderPassChange,
  onExportPng,
  onExportTurnaround,
  onExportSpriteSheet,
  onExportMultiAngleAtlas,
  onExportLipSyncSheet,
  onExportVideo,
  onSavePresetJson,
  onCopyRemotionSpec,
  onDownloadRemotionSpec,
  onCopyRemotionActorComponent,
  onConnectWorkspace,
  onSyncToWorkspace,
  onSaveToLibrary,
  onLoadFromLibrary,
  onDeleteFromLibrary,
}) => {
  const isRecording = videoProgress !== null;

  return (
    <>
      {/* 1. DIRECT WORKSPACE SYNC BRIDGE TO ANIMASI_2d_3d */}
      <div className="joint-group workspace-bridge-card">
        <div className="joint-group-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--accent-bright)' }}>
            <FolderSync size={14} />
            Hubungkan ke Workspace `ANIMASI_2d_3d`
          </span>
          {workspaceName && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--success)', fontSize: 10.5 }}>
              <CheckCircle2 size={12} />
              {workspaceName}
            </span>
          )}
        </div>

        <div style={{ fontSize: 11.2, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
          Pilih folder <code>ANIMASI_2d_3d</code> sekali saja — ORBITCEL akan langsung menulis{' '}
          <code>public/orbitcel/*.png + .json</code>, <code>*_spec.ts</code>, &amp; komponen 60 FPS{' '}
          <code>&lt;OrbitcelActor /&gt;</code> siap pakai di Remotion!
        </div>

        <div className="control-grid-2">
          <button
            type="button"
            className="btn btn-sm"
            disabled={isSyncingWorkspace || isRecording}
            onClick={onConnectWorkspace}
          >
            <Link2 size={13} />
            {workspaceName ? 'Ganti Folder' : 'Pilih Folder Proyek'}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={!workspaceName || isSyncingWorkspace || isRecording}
            onClick={onSyncToWorkspace}
          >
            <FolderSync size={13} />
            {isSyncingWorkspace ? 'Menyinkronkan...' : 'Kirim ke Workspace'}
          </button>
        </div>

        <div className="control-grid-3" style={{ marginTop: 2 }}>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onCopyRemotionSpec}>
            <Code2 size={12} />
            Salin Spec
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onDownloadRemotionSpec}>
            <FileJson size={12} />
            Unduh `.ts`
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onCopyRemotionActorComponent}>
            <Code2 size={12} />
            Salin Actor
          </button>
        </div>
      </div>

      <div className="section-block">
        <div className="section-heading">Render Pass (3D Compositing & AI)</div>
        <div className="chip-wrap">
          {PASS_CARDS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`choice-chip ${renderPass === p.id ? 'active' : ''}`}
              onClick={() => onRenderPassChange(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="section-block">
        <div className="section-heading">Resolusi & Transparansi</div>
        <div className="control-grid-3">
          {([512, 1024, 2048] as const).map((res) => (
            <button
              key={res}
              type="button"
              className={`choice-chip tabular ${settings.resolution === res ? 'active' : ''}`}
              onClick={() => onSettingsChange({ resolution: res })}
            >
              {res}px
            </button>
          ))}
        </div>

        <div
          className="toggle-row"
          role="switch"
          aria-checked={settings.transparentBg}
          tabIndex={0}
          onClick={() => onSettingsChange({ transparentBg: !settings.transparentBg })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSettingsChange({ transparentBg: !settings.transparentBg });
            }
          }}
        >
          <span className="toggle-label">Latar Transparan (Alpha PNG)</span>
          <span className={`toggle-switch ${settings.transparentBg ? 'on' : ''}`} />
        </div>
      </div>

      <div className="section-block">
        <div className="section-heading">Ekspor Gambar & Reference Sheet</div>
        <button
          type="button"
          className="export-action-btn primary"
          disabled={isRecording}
          onClick={onExportPng}
        >
          <div>
            <div className="export-meta-title">Ekspor PNG Frame Aktif (+Prop 3D)</div>
            <div className="export-meta-sub">
              {settings.resolution}×{settings.resolution}px ·{' '}
              {settings.transparentBg ? 'Alpha transparan' : 'Sesuai latar panggung'}
            </div>
          </div>
          <Image size={18} style={{ color: 'var(--accent-bright)', flexShrink: 0 }} />
        </button>

        <div className="joint-group">
          <div className="joint-group-title">
            <span>Turnaround Sheet (Konsistensi AI)</span>
            <div style={{ display: 'flex', gap: 4 }}>
              {([4, 8] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`choice-chip ${settings.turnaroundAngles === n ? 'active' : ''}`}
                  style={{ padding: '2px 8px', fontSize: 11 }}
                  onClick={() => onSettingsChange({ turnaroundAngles: n })}
                >
                  {n} Sudut
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="export-action-btn"
            disabled={isRecording}
            onClick={onExportTurnaround}
          >
            <div>
              <div className="export-meta-title">
                Unduh Turnaround {settings.turnaroundAngles} Sudut
              </div>
              <div className="export-meta-sub">
                {settings.turnaroundAngles === 4
                  ? 'Depan, 3/4, Samping, Belakang dalam 1 sheet'
                  : '8 sudut penuh tiap 45° (360° lengkap)'}
              </div>
            </div>
            <LayoutGrid size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          </button>
        </div>
      </div>

      <div className="joint-group">
        <div className="joint-group-title">Sprite Sheet (Billboard 2D di Dunia 3D)</div>
        <div className="control-grid-2">
          <div className="slider-row">
            <div className="slider-meta">
              <span>Jumlah Frame</span>
              <span className="tabular">{settings.spriteFrames}f</span>
            </div>
            <input
              type="range"
              className="studio-range"
              min={4}
              max={48}
              step={2}
              value={settings.spriteFrames}
              onChange={(e) => onSettingsChange({ spriteFrames: Number(e.target.value) })}
            />
          </div>
          <div className="slider-row">
            <div className="slider-meta">
              <span>Kolom Grid</span>
              <span className="tabular">{settings.spriteCols} kol</span>
            </div>
            <input
              type="range"
              className="studio-range"
              min={2}
              max={8}
              step={1}
              value={settings.spriteCols}
              onChange={(e) => onSettingsChange({ spriteCols: Number(e.target.value) })}
            />
          </div>
        </div>
        <button
          type="button"
          className="export-action-btn"
          disabled={isRecording}
          onClick={onExportSpriteSheet}
        >
          <div>
            <div className="export-meta-title">Unduh Sprite Sheet 1 Sudut (PNG + JSON)</div>
            <div className="export-meta-sub">
              Siap tempel ke Remotion, Blender, Unity, atau After Effects
            </div>
          </div>
          <Grid2X2 size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
        </button>

        <button
          type="button"
          className="export-action-btn primary"
          disabled={isRecording}
          onClick={onExportMultiAngleAtlas}
        >
          <div>
            <div className="export-meta-title">Unduh Atlas 360° (8 Sudut × N Frame)</div>
            <div className="export-meta-sub">
              Untuk kamera 3D bebas berputar via &lt;OrbitcelBillboard3D /&gt; di Three.js
            </div>
          </div>
          <LayoutGrid size={18} style={{ color: 'var(--accent-bright)', flexShrink: 0 }} />
        </button>

        <button
          type="button"
          className="export-action-btn"
          disabled={isRecording}
          onClick={onExportLipSyncSheet}
        >
          <div>
            <div className="export-meta-title">Unduh Sheet Lip-Sync (6 Bentuk Mulut + JSON)</div>
            <div className="export-meta-sub">
              6 viseme M / A / I / U / E / O transparan siap pasang di Remotion / CapCut / AE
            </div>
          </div>
          <MessageSquare size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
        </button>
      </div>

      <div className="joint-group">
        <div className="joint-group-title">Rekam Video WebM {settings.transparentBg ? '(Alpha Transparan)' : '(Solid)'}</div>
        <div className="control-grid-2">
          <button
            type="button"
            className={`choice-chip ${settings.videoMode === 'loop' ? 'active' : ''}`}
            onClick={() => onSettingsChange({ videoMode: 'loop' })}
          >
            Loop Animasi
          </button>
          <button
            type="button"
            className={`choice-chip ${settings.videoMode === 'turntable' ? 'active' : ''}`}
            onClick={() => onSettingsChange({ videoMode: 'turntable' })}
          >
            Putar 360°
          </button>
        </div>

        <div className="control-grid-4">
          {([12, 24, 30, 60] as const).map((fps) => (
            <button
              key={fps}
              type="button"
              className={`choice-chip tabular ${settings.videoFps === fps ? 'active' : ''}`}
              onClick={() => onSettingsChange({ videoFps: fps })}
            >
              {fps} FPS
            </button>
          ))}
        </div>

        <button
          type="button"
          className="export-action-btn"
          disabled={isRecording}
          onClick={onExportVideo}
        >
          <div>
            <div className="export-meta-title">
              {isRecording ? `Merekam Video... ${videoProgress}%` : `Ekspor Video WebM (${settings.videoFps} FPS)`}
            </div>
            <div className="export-meta-sub">
              {settings.videoMode === 'turntable'
                ? 'Rotasi 360° penuh sambil beranimasi'
                : 'Satu siklus penuh animasi aktif'}{' '}
              · {settings.transparentBg ? 'Alpha VP9 transparan' : 'Latar solid'}
            </div>
          </div>
          <Clapperboard size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
        </button>
      </div>

      <div className="joint-group">
        <div className="joint-group-title">
          <span>Galeri Karakter Lokal</span>
          <button type="button" className="btn btn-sm btn-primary" onClick={onSaveToLibrary}>
            <Plus size={12} />
            Simpan
          </button>
        </div>
        {savedCast.length === 0 ? (
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            Belum ada karakter tersimpan di browser ini.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {savedCast.map((entry) => (
              <div
                key={entry.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '5px 8px',
                  borderRadius: 6,
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 11.5,
                }}
              >
                <button
                  type="button"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    flex: 1,
                    padding: 0,
                  }}
                  onClick={() => onLoadFromLibrary(entry.id)}
                >
                  <strong>{entry.name}</strong>{' '}
                  <span style={{ color: 'var(--text-muted)' }}>
                    ({entry.subtitle || 'Animasi Studio'})
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost btn-danger"
                  style={{ height: 22, padding: '0 6px' }}
                  onClick={() => onDeleteFromLibrary(entry.id)}
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        className="export-action-btn"
        disabled={isRecording}
        onClick={onSavePresetJson}
      >
        <div>
          <div className="export-meta-title">Simpan Preset Karakter (.json)</div>
          <div className="export-meta-sub">
            Simpan warna, kostum, prop 3D, proporsi, pose & keyframe agar 100% konsisten
          </div>
        </div>
        <FileJson size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
      </button>
    </>
  );
};
