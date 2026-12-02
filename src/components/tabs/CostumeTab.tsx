import React, { useMemo, useRef, useState } from 'react';
import { Box, Download, Plus, Trash2, Upload } from 'lucide-react';
import { clearCustomGlbFromIndexedDb, saveCustomGlbToIndexedDb } from '../../engine/glbStorage';
import {
  BEARD_OPTIONS,
  BODY_SHAPE_OPTIONS,
  BOTTOM_KIND_OPTIONS,
  BOTTOM_PATTERN_OPTIONS,
  COLLAR_TIE_OPTIONS,
  DEFAULT_PROPORTIONS,
  DEFAULT_PROP_CUSTOM,
  EYEWEAR_OPTIONS,
  FOOTWEAR_OPTIONS,
  HAIR_STYLE_OPTIONS,
  HAT_OPTIONS,
  HEAD_SHAPE_OPTIONS,
  MOUSTACHE_OPTIONS,
  PROPORTION_PRESETS,
  PROP_OPTIONS,
  SLEEVE_OPTIONS,
  STUDIO_CAST_PRESETS,
  TORSO_PATTERN_OPTIONS,
} from '../../data/presets';
import {
  PropAttachSlot,
  PropCustomizationState,
  PropId,
  ProportionState,
  SavedCastEntry,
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
  StudioPresetId,
  StudioSleeveKind,
  StudioTorsoPattern,
  StyleState,
} from '../../types/workbench';
import { VisualAccordion, VisualTileGrid } from '../VisualPicker';
import {
  renderBeardThumb,
  renderBodyShapeThumb,
  renderBottomThumb,
  renderCollarThumb,
  renderEyewearThumb,
  renderFabricPatternThumb,
  renderFootwearThumb,
  renderHairThumb,
  renderHatThumb,
  renderHeadShapeThumb,
  renderMoustacheThumb,
  renderPresetThumb,
  renderPropThumb,
  renderSleeveThumb,
} from '../visualThumbs';

type WardrobeFilter = 'cast' | 'hair_hat' | 'face_hair' | 'outfit' | 'props_3d';

interface CostumeTabProps {
  studio: StudioCostumeState;
  proportions: ProportionState;
  propCustom: PropCustomizationState;
  style: StyleState;
  savedCast: SavedCastEntry[];
  onStudioChange: (patch: Partial<StudioCostumeState>) => void;
  onProportionsChange: (patch: Partial<ProportionState>) => void;
  onPropCustomChange: (patch: Partial<PropCustomizationState>) => void;
  onSelectStudioPreset: (presetId: StudioPresetId) => void;
  onStyleChange: (patch: Partial<StyleState>) => void;
  onSaveToLibrary: () => void;
  onLoadFromLibrary: (id: string) => void;
  onDeleteFromLibrary: (id: string) => void;
  onExportCastBundle: () => void;
  onImportCastBundle: (file: File) => void;
}

const FILTER_PILLS: Array<{ id: WardrobeFilter; label: string }> = [
  { id: 'cast', label: 'Cast' },
  { id: 'hair_hat', label: 'Kepala' },
  { id: 'face_hair', label: 'Wajah' },
  { id: 'outfit', label: 'Baju' },
  { id: 'props_3d', label: 'Prop 3D' },
];

function findLabel<T extends string>(options: Array<{ id: T; label: string }>, id: T): string {
  return options.find((o) => o.id === id)?.label ?? id;
}

export const CostumeTab: React.FC<CostumeTabProps> = ({
  studio,
  proportions,
  propCustom,
  style,
  savedCast,
  onStudioChange,
  onProportionsChange,
  onPropCustomChange,
  onSelectStudioPreset,
  onStyleChange,
  onSaveToLibrary,
  onLoadFromLibrary,
  onDeleteFromLibrary,
  onExportCastBundle,
  onImportCastBundle,
}) => {
  const customPropInputRef = useRef<HTMLInputElement>(null);
  const customGlbInputRef = useRef<HTMLInputElement>(null);
  const castImportInputRef = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState<WardrobeFilter>('hair_hat');

  const presetOptions = useMemo(
    () =>
      (Object.keys(STUDIO_CAST_PRESETS) as StudioPresetId[]).map((id) => ({
        id,
        label: STUDIO_CAST_PRESETS[id].name,
      })),
    []
  );

  const handlePropImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void clearCustomGlbFromIndexedDb();
        onPropCustomChange({
          renderMode: '2d',
          customImageDataUrl: reader.result,
          customImageName: file.name,
          customGlbUrl: null,
          customGlbName: null,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePropGlbUpload = (file: File) => {
    if (propCustom.customGlbUrl) {
      URL.revokeObjectURL(propCustom.customGlbUrl);
    }
    const url = URL.createObjectURL(file);
    void saveCustomGlbToIndexedDb(file);
    onPropCustomChange({
      renderMode: '3d',
      customGlbUrl: url,
      customGlbName: file.name,
      customImageDataUrl: null,
      customImageName: null,
    });
  };

  const ToggleItem: React.FC<{ label: string; checked: boolean; onToggle: () => void }> = ({
    label,
    checked,
    onToggle,
  }) => (
    <div
      className="toggle-row"
      role="switch"
      aria-checked={checked}
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggle();
        }
      }}
    >
      <span className="toggle-label">{label}</span>
      <span className={`toggle-switch ${checked ? 'on' : ''}`} />
    </div>
  );

  const effectiveFacialCol = studio.syncFacialHairColor ? studio.hairColor : studio.facialHairColor;

  return (
    <>
      {/* Sub-Category Visual Navigation Tabs */}
      <div className="visual-subnav" role="tablist" aria-label="Kategori Kostum Visual">
        {FILTER_PILLS.map((fp) => (
          <button
            key={fp.id}
            type="button"
            role="tab"
            aria-selected={filter === fp.id}
            className={`visual-subnav-btn ${filter === fp.id ? 'active' : ''}`}
            onClick={() => setFilter(fp.id)}
          >
            {fp.label}
          </button>
        ))}
      </div>

      {/* 1. CUSTOM CAST LIBRARY + 28 VISUAL STUDIO CAST PRESETS */}
      {filter === 'cast' && (
        <>
          <div className="joint-group">
            <div className="joint-group-title">
              <span>Cast Kustom Saya ({savedCast.length})</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button type="button" className="btn btn-sm btn-primary" onClick={onSaveToLibrary}>
                  <Plus size={12} />
                  Simpan Ini
                </button>
              </div>
            </div>
            <input
              ref={castImportInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  onImportCastBundle(f);
                  e.target.value = '';
                }
              }}
            />
            {savedCast.length === 0 ? (
              <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                Simpan karakter buatanmu di sini agar bisa gonta-ganti pemeran satu episode dalam 1 klik.
              </div>
            ) : (
              <div className="visual-tile-grid cols-3">
                {savedCast.map((entry) => (
                  <div key={entry.id} style={{ position: 'relative' }}>
                    <button
                      type="button"
                      className="visual-tile"
                      style={{ width: '100%' }}
                      onClick={() => onLoadFromLibrary(entry.id)}
                      title={`Muat ${entry.name}`}
                    >
                      <div className="visual-tile-art">
                        {renderPresetThumb(entry.state.studio)}
                      </div>
                      <span className="visual-tile-label">{entry.name}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus ${entry.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteFromLibrary(entry.id);
                      }}
                      style={{
                        position: 'absolute',
                        top: 3,
                        right: 3,
                        width: 18,
                        height: 18,
                        borderRadius: 4,
                        border: 'none',
                        background: 'rgba(20,16,22,0.78)',
                        color: '#f08080',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <Trash2 size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="control-grid-2" style={{ marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                disabled={savedCast.length === 0}
                onClick={onExportCastBundle}
              >
                <Download size={12} />
                Ekspor Koleksi (.json)
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => castImportInputRef.current?.click()}
              >
                <Upload size={12} />
                Impor Koleksi (.json)
              </button>
            </div>
          </div>

          <div className="section-block">
            <div className="section-heading">
              <span>Preset Cast Animasi Studio</span>
              <span className="tabular">{presetOptions.length} KARAKTER</span>
            </div>
            <VisualTileGrid
              options={presetOptions}
              value={studio.presetId}
              columns={3}
              renderThumb={(id) => renderPresetThumb(STUDIO_CAST_PRESETS[id].spec)}
              onChange={onSelectStudioPreset}
            />
          </div>
        </>
      )}

      {/* 2. VISUAL HEAD SHAPE (9), HAIR 360° (24) & HATS (30) */}
      {filter === 'hair_hat' && (
        <>
          <div className="color-chip-row">
            <label className="color-chip">
              <input
                type="color"
                value={studio.hairColor}
                onChange={(e) => onStudioChange({ hairColor: e.target.value })}
              />
              <span>Rambut</span>
            </label>
            <label className="color-chip">
              <input
                type="color"
                value={studio.hatColor}
                onChange={(e) => onStudioChange({ hatColor: e.target.value })}
              />
              <span>Topi</span>
            </label>
            <label className="color-chip">
              <input
                type="color"
                value={studio.hatAccent}
                onChange={(e) => onStudioChange({ hatAccent: e.target.value })}
              />
              <span>Aksen Topi</span>
            </label>
            <label className="color-chip">
              <input
                type="color"
                value={studio.skinColor}
                onChange={(e) => onStudioChange({ skinColor: e.target.value })}
              />
              <span>Kulit</span>
            </label>
          </div>

          <VisualAccordion
            title="Model Rambut 360°"
            count={HAIR_STYLE_OPTIONS.length}
            activeLabel={findLabel(HAIR_STYLE_OPTIONS, studio.hairStyle)}
            activeThumb={renderHairThumb(studio.hairStyle, studio.hairColor, studio.skinColor)}
            defaultOpen
          >
            <VisualTileGrid
              options={HAIR_STYLE_OPTIONS}
              value={studio.hairStyle}
              columns={4}
              renderThumb={(id: StudioHairStyle) => renderHairThumb(id, studio.hairColor, studio.skinColor)}
              onChange={(hairStyle) => onStudioChange({ hairStyle })}
            />
          </VisualAccordion>

          <VisualAccordion
            title="Topi / Penutup Kepala"
            count={HAT_OPTIONS.length}
            activeLabel={findLabel(HAT_OPTIONS, studio.hat)}
            activeThumb={renderHatThumb(studio.hat, studio.hatColor, studio.hatAccent)}
            defaultOpen
          >
            {studio.hat === 'topi_hansip' && (
              <div style={{ marginBottom: 8 }}>
                <div className="field-label">
                  <span>Teks Emblem Topi (maks. 8 huruf)</span>
                </div>
                <input
                  type="text"
                  className="char-name-input"
                  style={{ fontSize: 12, padding: '5px 8px' }}
                  maxLength={8}
                  placeholder="HANSIP"
                  value={studio.hatText ?? ''}
                  onChange={(e) => onStudioChange({ hatText: e.target.value })}
                />
              </div>
            )}
            <VisualTileGrid
              options={HAT_OPTIONS}
              value={studio.hat}
              columns={4}
              renderThumb={(id: StudioHatKind) => renderHatThumb(id, studio.hatColor, studio.hatAccent)}
              onChange={(hat) => onStudioChange({ hat })}
            />
          </VisualAccordion>

          <VisualAccordion
            title="Bentuk Kepala"
            count={HEAD_SHAPE_OPTIONS.length}
            activeLabel={findLabel(HEAD_SHAPE_OPTIONS, studio.headShape)}
            activeThumb={renderHeadShapeThumb(studio.headShape, studio.skinColor)}
          >
            <VisualTileGrid
              options={HEAD_SHAPE_OPTIONS}
              value={studio.headShape}
              columns={3}
              renderThumb={(id: StudioHeadShape) => renderHeadShapeThumb(id, studio.skinColor)}
              onChange={(headShape) => onStudioChange({ headShape })}
            />
          </VisualAccordion>
        </>
      )}

      {/* 3. VISUAL MOUSTACHE (10), BEARD (10) & EYEWEAR (7) */}
      {filter === 'face_hair' && (
        <>
          <div className="control-grid-2" style={{ alignItems: 'center' }}>
            <ToggleItem
              label="Ikut warna rambut"
              checked={studio.syncFacialHairColor}
              onToggle={() => onStudioChange({ syncFacialHairColor: !studio.syncFacialHairColor })}
            />
            <label className="color-chip">
              <input
                type="color"
                value={effectiveFacialCol}
                onChange={(e) =>
                  onStudioChange({ syncFacialHairColor: false, facialHairColor: e.target.value })
                }
              />
              <span>Warna Kumis/Janggut</span>
            </label>
          </div>

          <VisualAccordion
            title="Model Kumis"
            count={MOUSTACHE_OPTIONS.length}
            activeLabel={findLabel(MOUSTACHE_OPTIONS, studio.moustache)}
            activeThumb={renderMoustacheThumb(studio.moustache, effectiveFacialCol)}
            defaultOpen
          >
            <VisualTileGrid
              options={MOUSTACHE_OPTIONS}
              value={studio.moustache}
              columns={4}
              renderThumb={(id: StudioMoustacheKind) => renderMoustacheThumb(id, effectiveFacialCol)}
              onChange={(moustache) => onStudioChange({ moustache })}
            />
          </VisualAccordion>

          <VisualAccordion
            title="Model Janggut & Cambang"
            count={BEARD_OPTIONS.length}
            activeLabel={findLabel(BEARD_OPTIONS, studio.beard)}
            activeThumb={renderBeardThumb(studio.beard, effectiveFacialCol, studio.skinColor)}
            defaultOpen
          >
            <VisualTileGrid
              options={BEARD_OPTIONS}
              value={studio.beard}
              columns={4}
              renderThumb={(id: StudioBeardKind) => renderBeardThumb(id, effectiveFacialCol, studio.skinColor)}
              onChange={(beard) => onStudioChange({ beard })}
            />
          </VisualAccordion>

          <VisualAccordion
            title="Kacamata & Monokel"
            count={EYEWEAR_OPTIONS.length}
            activeLabel={findLabel(EYEWEAR_OPTIONS, studio.eyewear)}
            activeThumb={renderEyewearThumb(studio.eyewear)}
            defaultOpen
          >
            <VisualTileGrid
              options={EYEWEAR_OPTIONS}
              value={studio.eyewear}
              columns={4}
              renderThumb={(id: StudioEyewearKind) => renderEyewearThumb(id)}
              onChange={(eyewear) => onStudioChange({ eyewear })}
            />
          </VisualAccordion>

          <div className="joint-group">
            <div className="joint-group-title">
              <span>Detail Wajah Kartun Studio (7)</span>
            </div>
            <div className="control-grid-2">
              <ToggleItem
                label="Keriput usia"
                checked={Boolean(studio.keriputUsia)}
                onToggle={() => onStudioChange({ keriputUsia: !studio.keriputUsia })}
              />
              <ToggleItem
                label="Kantung mata"
                checked={Boolean(studio.kantungMata)}
                onToggle={() => onStudioChange({ kantungMata: !studio.kantungMata })}
              />
              <ToggleItem
                label="Bintik janggut"
                checked={Boolean(studio.bintikStubble)}
                onToggle={() => onStudioChange({ bintikStubble: !studio.bintikStubble })}
              />
              <ToggleItem
                label="Bulu mata"
                checked={Boolean(studio.buluMata)}
                onToggle={() => onStudioChange({ buluMata: !studio.buluMata })}
              />
              <ToggleItem
                label="Pipi gembung"
                checked={Boolean(studio.pipiGembung)}
                onToggle={() => onStudioChange({ pipiGembung: !studio.pipiGembung })}
              />
              <ToggleItem
                label="Plester pipi"
                checked={Boolean(studio.plesterPipi)}
                onToggle={() => onStudioChange({ plesterPipi: !studio.plesterPipi })}
              />
              <ToggleItem
                label="Tahi lalat"
                checked={Boolean(studio.tahiLalat)}
                onToggle={() => onStudioChange({ tahiLalat: !studio.tahiLalat })}
              />
            </div>
          </div>
        </>
      )}

      {/* 4. VISUAL BODY SILHOUETTE (14), COLLARS (14), PATTERNS (16 + 9), BOTTOMS, SLEEVES, FOOTWEAR */}
      {filter === 'outfit' && (
        <>
          <div className="color-chip-row">
            <label className="color-chip">
              <input
                type="color"
                value={studio.topColor}
                onChange={(e) => onStudioChange({ topColor: e.target.value })}
              />
              <span>Baju</span>
            </label>
            <label className="color-chip">
              <input
                type="color"
                value={studio.secondaryColor}
                onChange={(e) => onStudioChange({ secondaryColor: e.target.value })}
              />
              <span>Rompi/Aksen</span>
            </label>
            <label className="color-chip">
              <input
                type="color"
                value={studio.bottomColor}
                onChange={(e) => onStudioChange({ bottomColor: e.target.value })}
              />
              <span>Bawahan</span>
            </label>
            <label className="color-chip">
              <input
                type="color"
                value={studio.footwearColor}
                onChange={(e) => onStudioChange({ footwearColor: e.target.value })}
              />
              <span>Sepatu</span>
            </label>
          </div>

          <div className="section-block" style={{ marginTop: 2 }}>
            <div className="field-label">
              <span>Teks Dada Baju Custom (opsional, maks. 10 huruf)</span>
            </div>
            <input
              type="text"
              className="char-name-input"
              style={{ fontSize: 12, padding: '5px 8px' }}
              maxLength={10}
              placeholder="Contoh: BISING, RT 07, BOSS..."
              value={studio.chestText ?? ''}
              onChange={(e) => onStudioChange({ chestText: e.target.value })}
            />
          </div>

          <VisualAccordion
            title="Siluet Tubuh & Baju"
            count={BODY_SHAPE_OPTIONS.length}
            activeLabel={findLabel(BODY_SHAPE_OPTIONS, studio.bodyShape)}
            activeThumb={renderBodyShapeThumb(studio.bodyShape, studio.topColor, studio.secondaryColor)}
            defaultOpen
          >
            <VisualTileGrid
              options={BODY_SHAPE_OPTIONS}
              value={studio.bodyShape}
              columns={4}
              renderThumb={(id: StudioBodyShape) => renderBodyShapeThumb(id, studio.topColor, studio.secondaryColor)}
              onChange={(bodyShape) => onStudioChange({ bodyShape })}
            />
          </VisualAccordion>

          <VisualAccordion
            title="Pola Kain Baju Atas"
            count={TORSO_PATTERN_OPTIONS.length}
            activeLabel={findLabel(TORSO_PATTERN_OPTIONS, studio.torsoPattern)}
            activeThumb={renderFabricPatternThumb(studio.torsoPattern, studio.topColor, studio.secondaryColor)}
            defaultOpen
          >
            <VisualTileGrid
              options={TORSO_PATTERN_OPTIONS}
              value={studio.torsoPattern}
              columns={4}
              renderThumb={(id: StudioTorsoPattern) => renderFabricPatternThumb(id, studio.topColor, studio.secondaryColor)}
              onChange={(torsoPattern) => onStudioChange({ torsoPattern })}
            />
          </VisualAccordion>

          <VisualAccordion
            title="Kerah, Dasi & Cravat"
            count={COLLAR_TIE_OPTIONS.length}
            activeLabel={findLabel(COLLAR_TIE_OPTIONS, studio.collarTie)}
            activeThumb={renderCollarThumb(studio.collarTie, studio.hatAccent)}
          >
            <VisualTileGrid
              options={COLLAR_TIE_OPTIONS}
              value={studio.collarTie}
              columns={4}
              renderThumb={(id: StudioCollarTieKind) => renderCollarThumb(id, studio.hatAccent)}
              onChange={(collarTie) => onStudioChange({ collarTie })}
            />
          </VisualAccordion>

          <VisualAccordion
            title="Bawahan & Pola Kain Bawah"
            count={BOTTOM_KIND_OPTIONS.length + BOTTOM_PATTERN_OPTIONS.length}
            activeLabel={`${findLabel(BOTTOM_KIND_OPTIONS, studio.bottomKind)} · ${findLabel(BOTTOM_PATTERN_OPTIONS, studio.bottomPattern)}`}
            activeThumb={renderBottomThumb(studio.bottomKind, studio.bottomColor)}
          >
            <div className="section-heading" style={{ marginBottom: 4 }}>Model Bawahan (6)</div>
            <VisualTileGrid
              options={BOTTOM_KIND_OPTIONS}
              value={studio.bottomKind}
              columns={3}
              renderThumb={(id: StudioBottomKind) => renderBottomThumb(id, studio.bottomColor)}
              onChange={(bottomKind) => onStudioChange({ bottomKind })}
            />
            <div className="section-heading" style={{ margin: '10px 0 4px' }}>Pola Kain Bawah (9)</div>
            <VisualTileGrid
              options={BOTTOM_PATTERN_OPTIONS}
              value={studio.bottomPattern}
              columns={3}
              renderThumb={(id: StudioBottomPattern) => renderFabricPatternThumb(id, studio.bottomColor, studio.hatAccent)}
              onChange={(bottomPattern) => onStudioChange({ bottomPattern })}
            />
          </VisualAccordion>

          <VisualAccordion
            title="Lengan & Alas Kaki 360°"
            count={SLEEVE_OPTIONS.length + FOOTWEAR_OPTIONS.length}
            activeLabel={`${findLabel(SLEEVE_OPTIONS, studio.sleeveKind)} · ${findLabel(FOOTWEAR_OPTIONS, studio.footwearKind)}`}
            activeThumb={renderFootwearThumb(studio.footwearKind, studio.footwearColor, studio.skinColor)}
          >
            <div className="section-heading" style={{ marginBottom: 4 }}>Model Lengan (5)</div>
            <VisualTileGrid
              options={SLEEVE_OPTIONS}
              value={studio.sleeveKind}
              columns={3}
              renderThumb={(id: StudioSleeveKind) => renderSleeveThumb(id, studio.topColor, studio.skinColor)}
              onChange={(sleeveKind) => onStudioChange({ sleeveKind })}
            />
            <div className="section-heading" style={{ margin: '10px 0 4px' }}>Alas Kaki 360° ({FOOTWEAR_OPTIONS.length})</div>
            <VisualTileGrid
              options={FOOTWEAR_OPTIONS}
              value={studio.footwearKind}
              columns={3}
              renderThumb={(id: StudioFootwearKind) => renderFootwearThumb(id, studio.footwearColor, studio.skinColor)}
              onChange={(footwearKind) => onStudioChange({ footwearKind })}
            />
          </VisualAccordion>
        </>
      )}

      {/* 5. REAL 3D THREE.JS PROPS + GLB UPLOADER + 17 ACCESSORIES + PROPORTIONS + STYLE */}
      {filter === 'props_3d' && (
        <>
          <div className="joint-group">
            <div className="joint-group-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Box size={13} />
                Objek Pegangan 3D Three.js & GLB
              </span>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => onPropCustomChange({ ...DEFAULT_PROP_CUSTOM })}
              >
                Reset
              </button>
            </div>

            <div className="control-grid-2">
              <button
                type="button"
                className={`choice-chip ${propCustom.renderMode === '3d' ? 'active' : ''}`}
                onClick={() => onPropCustomChange({ renderMode: '3d' })}
              >
                Objek 3D Three.js (Aktif)
              </button>
              <button
                type="button"
                className={`choice-chip ${propCustom.renderMode === '2d' ? 'active' : ''}`}
                onClick={() => onPropCustomChange({ renderMode: '2d' })}
              >
                Vector 2D Klasik
              </button>
            </div>

            <ToggleItem
              label="Auto-pose tangan saat pegang prop (Idle)"
              checked={propCustom.autoPropPose !== false}
              onToggle={() => onPropCustomChange({ autoPropPose: propCustom.autoPropPose === false })}
            />

            {propCustom.renderMode === '3d' && !propCustom.customGlbUrl && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <label className="color-chip" style={{ flex: 1 }}>
                  <input
                    type="color"
                    value={propCustom.tintColor || '#d8a642'}
                    onChange={(e) => onPropCustomChange({ tintColor: e.target.value })}
                  />
                  <span>{propCustom.tintColor ? 'Warna Prop 3D (Aktif)' : 'Warnai Prop 3D (Default)'}</span>
                </label>
                {propCustom.tintColor && (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => onPropCustomChange({ tintColor: null })}
                  >
                    Asli
                  </button>
                )}
              </div>
            )}

            <VisualAccordion
              title="Pilih Objek 3D / Prop"
              count={PROP_OPTIONS.length}
              activeLabel={
                propCustom.customGlbName
                  ? `3D GLB: ${propCustom.customGlbName}`
                  : findLabel(PROP_OPTIONS, studio.prop)
              }
              activeThumb={renderPropThumb(studio.prop)}
              defaultOpen
            >
              <VisualTileGrid
                options={PROP_OPTIONS}
                value={studio.prop}
                columns={4}
                renderThumb={(id: PropId) => renderPropThumb(id)}
                onChange={(prop) => {
                  if (propCustom.customGlbUrl) {
                    void clearCustomGlbFromIndexedDb();
                    onPropCustomChange({ customGlbUrl: null, customGlbName: null });
                  }
                  onStudioChange({ prop });
                }}
              />
            </VisualAccordion>

            <input
              ref={customGlbInputRef}
              type="file"
              accept=".glb,.gltf"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  handlePropGlbUpload(f);
                  e.target.value = '';
                }
              }}
            />
            <input
              ref={customPropInputRef}
              type="file"
              accept="image/png,image/svg+xml,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  handlePropImageUpload(f);
                  e.target.value = '';
                }
              }}
            />

            <div className="control-grid-2">
              <button type="button" className="btn btn-sm btn-primary" onClick={() => customGlbInputRef.current?.click()}>
                <Upload size={12} />
                Impor Model .GLB 3D
              </button>
              {propCustom.customGlbUrl ? (
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    void clearCustomGlbFromIndexedDb();
                    onPropCustomChange({ customGlbUrl: null, customGlbName: null });
                  }}
                >
                  Hapus GLB
                </button>
              ) : (
                <button type="button" className="btn btn-sm" onClick={() => customPropInputRef.current?.click()}>
                  Unggah PNG 2D
                </button>
              )}
            </div>

            {propCustom.customImageDataUrl && (
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => onPropCustomChange({ customImageDataUrl: null, customImageName: null })}
              >
                Hapus PNG Kustom ({propCustom.customImageName?.slice(0, 14)})
              </button>
            )}

            <div className="control-grid-2">
              <div>
                <div className="field-label"><span>Socket Tempel</span></div>
                <select
                  className="studio-select"
                  style={{ height: 30, fontSize: 11.5 }}
                  value={propCustom.attachSlot}
                  onChange={(e) => onPropCustomChange({ attachSlot: e.target.value as PropAttachSlot })}
                >
                  <option value="rightHand">Tangan Kanan</option>
                  <option value="leftHand">Tangan Kiri</option>
                  <option value="head">Kepala / Topi</option>
                  <option value="torso">Dada / Torso</option>
                  <option value="back">Punggung</option>
                </select>
              </div>
              <div>
                <div className="field-label"><span>Urutan Layer</span></div>
                <select
                  className="studio-select"
                  style={{ height: 30, fontSize: 11.5 }}
                  value={propCustom.layerOrder}
                  onChange={(e) => onPropCustomChange({ layerOrder: e.target.value as 'auto' | 'front' | 'back' })}
                >
                  <option value="auto">Otomatis 360° (Depth)</option>
                  <option value="front">Selalu di Depan</option>
                  <option value="back">Selalu di Belakang</option>
                </select>
              </div>
            </div>

            <div className="control-grid-2">
              <div className="slider-row">
                <div className="slider-meta">
                  <span>Skala 3D</span>
                  <span className="tabular">{propCustom.scale.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  className="studio-range"
                  min={0.35}
                  max={2.4}
                  step={0.05}
                  value={propCustom.scale}
                  onChange={(e) => onPropCustomChange({ scale: Number(e.target.value) })}
                />
              </div>
              <div className="slider-row">
                <div className="slider-meta">
                  <span>Kedalaman Z</span>
                  <span className="tabular">{Math.round(propCustom.offsetZ)}px</span>
                </div>
                <input
                  type="range"
                  className="studio-range"
                  min={-120}
                  max={120}
                  step={4}
                  value={propCustom.offsetZ}
                  onChange={(e) => onPropCustomChange({ offsetZ: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="control-grid-3">
              <div className="slider-row">
                <div className="slider-meta">
                  <span>Rot X</span>
                  <span className="tabular">{Math.round(propCustom.rotXDeg)}°</span>
                </div>
                <input
                  type="range"
                  className="studio-range"
                  min={-180}
                  max={180}
                  step={5}
                  value={propCustom.rotXDeg}
                  onChange={(e) => onPropCustomChange({ rotXDeg: Number(e.target.value) })}
                />
              </div>
              <div className="slider-row">
                <div className="slider-meta">
                  <span>Rot Y</span>
                  <span className="tabular">{Math.round(propCustom.rotYDeg)}°</span>
                </div>
                <input
                  type="range"
                  className="studio-range"
                  min={-180}
                  max={180}
                  step={5}
                  value={propCustom.rotYDeg}
                  onChange={(e) => onPropCustomChange({ rotYDeg: Number(e.target.value) })}
                />
              </div>
              <div className="slider-row">
                <div className="slider-meta">
                  <span>Rot Z</span>
                  <span className="tabular">{Math.round(propCustom.rotationDeg)}°</span>
                </div>
                <input
                  type="range"
                  className="studio-range"
                  min={-180}
                  max={180}
                  step={5}
                  value={propCustom.rotationDeg}
                  onChange={(e) => onPropCustomChange({ rotationDeg: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="control-grid-2">
              <div className="slider-row">
                <div className="slider-meta">
                  <span>Geser X</span>
                  <span className="tabular">{Math.round(propCustom.offsetX)}px</span>
                </div>
                <input
                  type="range"
                  className="studio-range"
                  min={-120}
                  max={120}
                  step={4}
                  value={propCustom.offsetX}
                  onChange={(e) => onPropCustomChange({ offsetX: Number(e.target.value) })}
                />
              </div>
              <div className="slider-row">
                <div className="slider-meta">
                  <span>Geser Y</span>
                  <span className="tabular">{Math.round(propCustom.offsetY)}px</span>
                </div>
                <input
                  type="range"
                  className="studio-range"
                  min={-120}
                  max={120}
                  step={4}
                  value={propCustom.offsetY}
                  onChange={(e) => onPropCustomChange({ offsetY: Number(e.target.value) })}
                />
              </div>
            </div>
          </div>

          <VisualAccordion title="Aksesori Kostum Modular" count={21} activeLabel="Rompi, Handuk, Selempang, Plester, dll.">
            <div className="control-grid-2">
              <ToggleItem label="Rompi luar" checked={studio.vestOpen} onToggle={() => onStudioChange({ vestOpen: !studio.vestOpen })} />
              <ToggleItem label="Kancing ganda" checked={studio.doubleBreasted} onToggle={() => onStudioChange({ doubleBreasted: !studio.doubleBreasted })} />
              <ToggleItem label="Epaulet bahu" checked={studio.epaulets} onToggle={() => onStudioChange({ epaulets: !studio.epaulets })} />
              <ToggleItem label="Saku dada" checked={studio.chestPocket} onToggle={() => onStudioChange({ chestPocket: !studio.chestPocket })} />
              <ToggleItem label="Suspender" checked={studio.suspenders} onToggle={() => onStudioChange({ suspenders: !studio.suspenders })} />
              <ToggleItem label="Sabuk / Stagen" checked={studio.waistSash} onToggle={() => onStudioChange({ waistSash: !studio.waistSash })} />
              <ToggleItem label="Sabuk tambang" checked={studio.ropeBelt} onToggle={() => onStudioChange({ ropeBelt: !studio.ropeBelt })} />
              <ToggleItem label="Keris pinggang" checked={studio.kerisHilt} onToggle={() => onStudioChange({ kerisHilt: !studio.kerisHilt })} />
              <ToggleItem label="Jam saku" checked={studio.pocketWatch} onToggle={() => onStudioChange({ pocketWatch: !studio.pocketWatch })} />
              <ToggleItem label="Selempang tenun" checked={studio.diagonalShawl} onToggle={() => onStudioChange({ diagonalShawl: !studio.diagonalShawl })} />
              <ToggleItem label="Selempang Hansip" checked={Boolean(studio.selempangHansip)} onToggle={() => onStudioChange({ selempangHansip: !studio.selempangHansip })} />
              <ToggleItem label="Handuk bahu" checked={Boolean(studio.handukBahu)} onToggle={() => onStudioChange({ handukBahu: !studio.handukBahu })} />
              <ToggleItem label="Selendang bahu" checked={studio.shoulderShawl} onToggle={() => onStudioChange({ shoulderShawl: !studio.shoulderShawl })} />
              <ToggleItem label="Syal merah" checked={studio.scarf} onToggle={() => onStudioChange({ scarf: !studio.scarf })} />
              <ToggleItem label="Kerah bulu" checked={studio.furCollar} onToggle={() => onStudioChange({ furCollar: !studio.furCollar })} />
              <ToggleItem label="Celemek" checked={studio.apron} onToggle={() => onStudioChange({ apron: !studio.apron })} />
              <ToggleItem label="Jubah punggung" checked={studio.cape} onToggle={() => onStudioChange({ cape: !studio.cape })} />
              <ToggleItem label="Tas selempang" checked={studio.slingBag} onToggle={() => onStudioChange({ slingBag: !studio.slingBag })} />
              <ToggleItem label="Sarung tangan" checked={studio.gloves} onToggle={() => onStudioChange({ gloves: !studio.gloves })} />
              <ToggleItem label="Plester pipi" checked={Boolean(studio.plesterPipi)} onToggle={() => onStudioChange({ plesterPipi: !studio.plesterPipi })} />
              <ToggleItem label="Tahi lalat" checked={Boolean(studio.tahiLalat)} onToggle={() => onStudioChange({ tahiLalat: !studio.tahiLalat })} />
            </div>
            {(studio.cape || studio.gloves) && (
              <div className="color-chip-row" style={{ marginTop: 8 }}>
                {studio.cape && (
                  <label className="color-chip">
                    <input
                      type="color"
                      value={studio.capeColor}
                      onChange={(e) => onStudioChange({ capeColor: e.target.value })}
                    />
                    <span>Jubah</span>
                  </label>
                )}
                {studio.gloves && (
                  <label className="color-chip">
                    <input
                      type="color"
                      value={studio.gloveColor}
                      onChange={(e) => onStudioChange({ gloveColor: e.target.value })}
                    />
                    <span>Sarung Tangan</span>
                  </label>
                )}
              </div>
            )}
          </VisualAccordion>

          <VisualAccordion title="Proporsi Tubuh Bebas" count={7} activeLabel="Kepala, Leher, Bahu, Kaki">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <div className="chip-wrap">
                {PROPORTION_PRESETS.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    className="choice-chip"
                    onClick={() => onProportionsChange({ ...pr.value })}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => onProportionsChange({ ...DEFAULT_PROPORTIONS })}
              >
                Reset
              </button>
            </div>
            {([
              { key: 'headScale', label: 'Ukuran Kepala', min: 0.75, max: 1.35 },
              { key: 'neckLength', label: 'Panjang Leher', min: 0.6, max: 1.45 },
              { key: 'shoulderWidth', label: 'Lebar Bahu', min: 0.75, max: 1.35 },
              { key: 'torsoLength', label: 'Panjang Torso', min: 0.8, max: 1.3 },
              { key: 'armLength', label: 'Panjang Lengan', min: 0.8, max: 1.3 },
              { key: 'legLength', label: 'Panjang Kaki', min: 0.75, max: 1.35 },
              { key: 'limbThickness', label: 'Ketebalan Lengan/Kaki', min: 0.75, max: 1.35 },
            ] as const).map((item) => (
              <div key={item.key} className="slider-row">
                <div className="slider-meta">
                  <span>{item.label}</span>
                  <span className="tabular">{proportions[item.key].toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  className="studio-range"
                  min={item.min}
                  max={item.max}
                  step={0.02}
                  value={proportions[item.key]}
                  onChange={(e) => onProportionsChange({ [item.key]: Number(e.target.value) })}
                />
              </div>
            ))}
          </VisualAccordion>

          <VisualAccordion title="Gaya Tinta & Cahaya Scene 3D" activeLabel={`Outline ${style.outlineThickness.toFixed(1)}× · Cahaya ${Math.round(style.sceneLightAngleDeg)}°`}>
            <div className="slider-row">
              <div className="slider-meta">
                <span>Ketebalan Tinta Outline</span>
                <span className="tabular">{style.outlineThickness.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                className="studio-range"
                min={0}
                max={2.2}
                step={0.05}
                value={style.outlineThickness}
                onChange={(e) => onStyleChange({ outlineThickness: Number(e.target.value) })}
              />
            </div>

            <div className="slider-row" style={{ marginTop: 6 }}>
              <div className="slider-meta">
                <span>Kontras Cel Shading</span>
                <span className="tabular">{Math.round(style.celContrast * 100)}%</span>
              </div>
              <input
                type="range"
                className="studio-range"
                min={0.2}
                max={1.4}
                step={0.05}
                value={style.celContrast}
                onChange={(e) => onStyleChange({ celContrast: Number(e.target.value) })}
              />
            </div>

            <div className="slider-row" style={{ marginTop: 6 }}>
              <div className="slider-meta">
                <span>Arah Cahaya (2D & Prop 3D)</span>
                <span className="tabular">{Math.round(style.sceneLightAngleDeg)}°</span>
              </div>
              <input
                type="range"
                className="studio-range"
                min={-180}
                max={180}
                step={5}
                value={Math.round(style.sceneLightAngleDeg)}
                onChange={(e) => onStyleChange({ sceneLightAngleDeg: Number(e.target.value) })}
              />
            </div>

            <div className="control-grid-2" style={{ marginTop: 8 }}>
              <ToggleItem
                label="Bayangan lantai"
                checked={style.showFloorShadow}
                onToggle={() => onStyleChange({ showFloorShadow: !style.showFloorShadow })}
              />
              <ToggleItem
                label="Garis kertas"
                checked={style.showGridLines}
                onToggle={() => onStyleChange({ showGridLines: !style.showGridLines })}
              />
            </div>
          </VisualAccordion>
        </>
      )}
    </>
  );
};
