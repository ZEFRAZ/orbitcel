import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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

type WardrobeFilter = 'all' | 'cast' | 'hair_hat' | 'face_hair' | 'outfit' | 'accessories';

interface CostumeTabProps {
  studio: StudioCostumeState;
  proportions: ProportionState;
  propCustom: PropCustomizationState;
  style: StyleState;
  onStudioChange: (patch: Partial<StudioCostumeState>) => void;
  onProportionsChange: (patch: Partial<ProportionState>) => void;
  onPropCustomChange: (patch: Partial<PropCustomizationState>) => void;
  onSelectStudioPreset: (presetId: StudioPresetId) => void;
  onStyleChange: (patch: Partial<StyleState>) => void;
}

function CycleSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ id: T; label: string }>;
  onChange: (next: T) => void;
}) {
  const idx = Math.max(0, options.findIndex((o) => o.id === value));
  const step = (delta: number) => {
    const nextIdx = (idx + delta + options.length) % options.length;
    onChange(options[nextIdx].id);
  };

  return (
    <div className="section-block" style={{ gap: 5 }}>
      <div className="section-heading">
        <span>{label}</span>
        <span className="tabular" style={{ fontSize: 10.5, color: 'var(--accent)' }}>
          {idx + 1}/{options.length}
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <button
          type="button"
          className="btn btn-sm"
          style={{ width: 28, padding: 0, flexShrink: 0 }}
          onClick={() => step(-1)}
          title={`Sebelumnya (${label})`}
        >
          <ChevronLeft size={14} />
        </button>
        <select
          className="studio-select"
          style={{ height: 32, fontSize: 12 }}
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn btn-sm"
          style={{ width: 28, padding: 0, flexShrink: 0 }}
          onClick={() => step(1)}
          title={`Berikutnya (${label})`}
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

const FILTER_PILLS: Array<{ id: WardrobeFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'cast', label: 'Cast (20)' },
  { id: 'hair_hat', label: 'Rambut & Topi' },
  { id: 'face_hair', label: 'Kumis & Kacamata' },
  { id: 'outfit', label: 'Baju, Kerah & Pola' },
  { id: 'accessories', label: 'Aksesori & Prop' },
];

export const CostumeTab: React.FC<CostumeTabProps> = ({
  studio,
  proportions,
  propCustom,
  style,
  onStudioChange,
  onProportionsChange,
  onPropCustomChange,
  onSelectStudioPreset,
  onStyleChange,
}) => {
  const customPropInputRef = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState<WardrobeFilter>('all');

  const show = (tab: WardrobeFilter) => filter === 'all' || filter === tab;

  const handlePropUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onPropCustomChange({
          customImageDataUrl: reader.result,
          customImageName: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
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
      {/* Sub-Category Filter Pills */}
      <div className="chip-wrap" style={{ paddingBottom: 4, borderBottom: '1px solid var(--border-subtle)' }}>
        {FILTER_PILLS.map((fp) => (
          <button
            key={fp.id}
            type="button"
            className={`choice-chip ${filter === fp.id ? 'active' : ''}`}
            style={{ fontSize: 11, padding: '4px 8px' }}
            onClick={() => setFilter(fp.id)}
          >
            {fp.label}
          </button>
        ))}
      </div>

      {/* 1. 20 STUDIO CAST PRESETS */}
      {show('cast') && (
        <div className="section-block">
          <div className="section-heading">Preset Cast Animasi Studio (20)</div>
          <div className="chip-wrap">
            {(Object.keys(STUDIO_CAST_PRESETS) as StudioPresetId[]).map((id) => {
              const preset = STUDIO_CAST_PRESETS[id];
              return (
                <button
                  key={id}
                  type="button"
                  className={`choice-chip ${studio.presetId === id ? 'active' : ''}`}
                  onClick={() => onSelectStudioPreset(id)}
                  title={preset.subtitle}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. HEAD SHAPE, 24 HAIR STYLES & 30 HATS (COMPLETELY SEPARATE!) */}
      {show('hair_hat') && (
        <>
          <div className="joint-group">
            <div className="joint-group-title">
              <span>Kepala, Rambut (24) & Topi (30) Terpisah</span>
            </div>

            <CycleSelect
              label="Bentuk Kepala (9)"
              value={studio.headShape}
              options={HEAD_SHAPE_OPTIONS}
              onChange={(headShape: StudioHeadShape) => onStudioChange({ headShape })}
            />

            <CycleSelect
              label="Model Rambut 360° (Terpisah)"
              value={studio.hairStyle}
              options={HAIR_STYLE_OPTIONS}
              onChange={(hairStyle: StudioHairStyle) => onStudioChange({ hairStyle })}
            />

            <CycleSelect
              label="Topi / Penutup Kepala (Terpisah)"
              value={studio.hat}
              options={HAT_OPTIONS}
              onChange={(hat: StudioHatKind) => onStudioChange({ hat })}
            />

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
          </div>
        </>
      )}

      {/* 3. MOUSTACHE (10), BEARD (10) & EYEWEAR (7) */}
      {show('face_hair') && (
        <div className="joint-group">
          <div className="joint-group-title">Kumis (10), Janggut (10) & Kacamata (7)</div>

          <CycleSelect
            label="Model Kumis (10)"
            value={studio.moustache}
            options={MOUSTACHE_OPTIONS}
            onChange={(moustache: StudioMoustacheKind) => onStudioChange({ moustache })}
          />

          <CycleSelect
            label="Model Janggut & Cambang (10)"
            value={studio.beard}
            options={BEARD_OPTIONS}
            onChange={(beard: StudioBeardKind) => onStudioChange({ beard })}
          />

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

          <CycleSelect
            label="Kacamata / Monokel (7)"
            value={studio.eyewear}
            options={EYEWEAR_OPTIONS}
            onChange={(eyewear: StudioEyewearKind) => onStudioChange({ eyewear })}
          />
        </div>
      )}

      {/* 4. BODY SILHOUETTE (14), COLLAR/TIE (14), FABRIC PATTERNS (16 + 9), SLEEVES & FOOTWEAR */}
      {show('outfit') && (
        <div className="joint-group">
          <div className="joint-group-title">Kostum Tubuh, Kerah/Dasi, Pola Kain & Sepatu</div>

          <CycleSelect
            label="Siluet Tubuh & Baju (14)"
            value={studio.bodyShape}
            options={BODY_SHAPE_OPTIONS}
            onChange={(bodyShape: StudioBodyShape) => onStudioChange({ bodyShape })}
          />

          <CycleSelect
            label="Kerah, Dasi & Cravat (14)"
            value={studio.collarTie}
            options={COLLAR_TIE_OPTIONS}
            onChange={(collarTie: StudioCollarTieKind) => onStudioChange({ collarTie })}
          />

          <CycleSelect
            label="Pola Kain Baju Atas (16)"
            value={studio.torsoPattern}
            options={TORSO_PATTERN_OPTIONS}
            onChange={(torsoPattern: StudioTorsoPattern) => onStudioChange({ torsoPattern })}
          />

          <div className="control-grid-2">
            <CycleSelect
              label="Bawahan (6)"
              value={studio.bottomKind}
              options={BOTTOM_KIND_OPTIONS}
              onChange={(bottomKind: StudioBottomKind) => onStudioChange({ bottomKind })}
            />
            <CycleSelect
              label="Pola Kain Bawah (9)"
              value={studio.bottomPattern}
              options={BOTTOM_PATTERN_OPTIONS}
              onChange={(bottomPattern: StudioBottomPattern) => onStudioChange({ bottomPattern })}
            />
          </div>

          <div className="control-grid-2">
            <CycleSelect
              label="Model Lengan (5)"
              value={studio.sleeveKind}
              options={SLEEVE_OPTIONS}
              onChange={(sleeveKind: StudioSleeveKind) => onStudioChange({ sleeveKind })}
            />
            <CycleSelect
              label="Alas Kaki 360° (6)"
              value={studio.footwearKind}
              options={FOOTWEAR_OPTIONS}
              onChange={(footwearKind: StudioFootwearKind) => onStudioChange({ footwearKind })}
            />
          </div>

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
        </div>
      )}

      {/* 5. 16 MODULAR ACCESSORIES + PROPORTIONS + 20 PROPS + STYLE */}
      {show('accessories') && (
        <>
          <div className="joint-group">
            <div className="joint-group-title">Aksesori Kostum Modular (17 Toggle)</div>
            <div className="control-grid-2">
              <ToggleItem label="Rompi luar" checked={studio.vestOpen} onToggle={() => onStudioChange({ vestOpen: !studio.vestOpen })} />
              <ToggleItem label="Kancing ganda" checked={studio.doubleBreasted} onToggle={() => onStudioChange({ doubleBreasted: !studio.doubleBreasted })} />
              <ToggleItem label="Epaulet bahu" checked={studio.epaulets} onToggle={() => onStudioChange({ epaulets: !studio.epaulets })} />
              <ToggleItem label="Saku dada" checked={studio.chestPocket} onToggle={() => onStudioChange({ chestPocket: !studio.chestPocket })} />
              <ToggleItem label="Suspender Y-Back" checked={studio.suspenders} onToggle={() => onStudioChange({ suspenders: !studio.suspenders })} />
              <ToggleItem label="Sabuk / Stagen" checked={studio.waistSash} onToggle={() => onStudioChange({ waistSash: !studio.waistSash })} />
              <ToggleItem label="Sabuk tambang" checked={studio.ropeBelt} onToggle={() => onStudioChange({ ropeBelt: !studio.ropeBelt })} />
              <ToggleItem label="Keris pinggang" checked={studio.kerisHilt} onToggle={() => onStudioChange({ kerisHilt: !studio.kerisHilt })} />
              <ToggleItem label="Rantai jam saku" checked={studio.pocketWatch} onToggle={() => onStudioChange({ pocketWatch: !studio.pocketWatch })} />
              <ToggleItem label="Selempang tenun" checked={studio.diagonalShawl} onToggle={() => onStudioChange({ diagonalShawl: !studio.diagonalShawl })} />
              <ToggleItem label="Selendang bahu" checked={studio.shoulderShawl} onToggle={() => onStudioChange({ shoulderShawl: !studio.shoulderShawl })} />
              <ToggleItem label="Syal leher merah" checked={studio.scarf} onToggle={() => onStudioChange({ scarf: !studio.scarf })} />
              <ToggleItem label="Kerah bulu tebal" checked={studio.furCollar} onToggle={() => onStudioChange({ furCollar: !studio.furCollar })} />
              <ToggleItem label="Celemek / Apron" checked={studio.apron} onToggle={() => onStudioChange({ apron: !studio.apron })} />
              <ToggleItem label="Jubah punggung" checked={studio.cape} onToggle={() => onStudioChange({ cape: !studio.cape })} />
              <ToggleItem label="Tas selempang" checked={studio.slingBag} onToggle={() => onStudioChange({ slingBag: !studio.slingBag })} />
              <ToggleItem label="Sarung tangan" checked={studio.gloves} onToggle={() => onStudioChange({ gloves: !studio.gloves })} />
            </div>

            {(studio.cape || studio.gloves) && (
              <div className="color-chip-row" style={{ marginTop: 4 }}>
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
          </div>

          {/* PROPORSI BEBAS MODULAR */}
          <div className="joint-group">
            <div className="joint-group-title">
              <span>Proporsi Bebas Karakter</span>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => onProportionsChange({ ...DEFAULT_PROPORTIONS })}
              >
                Reset 1.0×
              </button>
            </div>
            <div className="chip-wrap" style={{ marginBottom: 4 }}>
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
          </div>

          {/* PROP (20) & UPLOAD PNG KUSTOM */}
          <div className="joint-group">
            <div className="joint-group-title">
              <span>Prop Tangan (20) & PNG Kustom</span>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => onPropCustomChange({ ...DEFAULT_PROP_CUSTOM })}
              >
                Reset Prop
              </button>
            </div>
            <CycleSelect
              label="Pilih Prop Tangan"
              value={studio.prop}
              options={PROP_OPTIONS}
              onChange={(prop: PropId) => onStudioChange({ prop })}
            />

            <input
              ref={customPropInputRef}
              type="file"
              accept="image/png,image/svg+xml,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  handlePropUpload(f);
                  e.target.value = '';
                }
              }}
            />
            <div className="control-grid-2">
              <button type="button" className="btn btn-sm" onClick={() => customPropInputRef.current?.click()}>
                Unggah PNG Prop
              </button>
              {propCustom.customImageDataUrl ? (
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => onPropCustomChange({ customImageDataUrl: null, customImageName: null })}
                >
                  Hapus ({propCustom.customImageName?.slice(0, 10)})
                </button>
              ) : (
                <select
                  className="studio-select"
                  style={{ height: 28, fontSize: 11.5 }}
                  value={propCustom.attachSlot}
                  onChange={(e) => onPropCustomChange({ attachSlot: e.target.value as PropAttachSlot })}
                >
                  <option value="rightHand">Tangan Kanan</option>
                  <option value="leftHand">Tangan Kiri</option>
                  <option value="head">Kepala / Topi</option>
                  <option value="torso">Dada / Torso</option>
                  <option value="back">Punggung</option>
                </select>
              )}
            </div>

            <div className="control-grid-2">
              <div className="slider-row">
                <div className="slider-meta">
                  <span>Skala Prop</span>
                  <span className="tabular">{propCustom.scale.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  className="studio-range"
                  min={0.4}
                  max={2.2}
                  step={0.05}
                  value={propCustom.scale}
                  onChange={(e) => onPropCustomChange({ scale: Number(e.target.value) })}
                />
              </div>
              <div className="slider-row">
                <div className="slider-meta">
                  <span>Putar Prop</span>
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

          <div className="section-block">
            <div className="section-heading">Gaya Tinta & Cahaya Scene 3D</div>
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

            <div className="slider-row">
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

            <div className="slider-row">
              <div className="slider-meta">
                <span>Arah Cahaya 2D (Ikuti Scene 3D)</span>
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

            <div className="control-grid-2">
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
          </div>
        </>
      )}
    </>
  );
};
