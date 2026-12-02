import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { InspectorPanel } from './components/InspectorPanel';
import { StageLiveRefs, StageViewport } from './components/StageViewport';
import {
  DEFAULT_WORKBENCH_STATE,
  EXPRESSION_PRESETS,
  MOTION_CLIP_MAP,
  STUDIO_CAST_PRESETS,
  clonePose,
  createZeroPose,
  normalizeWorkbenchState,
} from './data/presets';
import { addPose, evaluateCustomKeyframes, evaluatePresetClip } from './engine/animations';
import { analyzeAudioForLipSync } from './engine/audioLipSync';
import { loadCustomGlbFromIndexedDb } from './engine/glbStorage';
import { OrbitCelEngine } from './engine/orbitcelScene';
import {
  generateOrbitcelBillboard3DCode,
  generateRemotionCharacterSpecCode,
  generateRemotionLipSyncActorCode,
  generateRemotionOrbitcelActorCode,
} from './engine/remotionBridge';
import {
  WorkspaceDirectoryHandle,
  isWorkspaceBridgeSupported,
  pickWorkspaceDirectory,
  syncBundleToAnimasiWorkspace,
} from './engine/workspaceSync';
import {
  AudioLipSyncEnvelope,
  CameraState,
  ExportSettings,
  ExpressionPresetId,
  ExpressionState,
  InspectorTab,
  InterpolationMode,
  PerformanceQualityMode,
  PhysicsState,
  PoseEditorState,
  PropCustomizationState,
  ProportionState,
  RenderPassId,
  SavedCastEntry,
  StageBackdropId,
  StudioCostumeState,
  StudioPresetId,
  StyleState,
  TimelineState,
  WorkbenchState,
} from './types/workbench';

const SAVED_CAST_STORAGE_KEY = 'orbitcel_saved_cast_v5';
const LEGACY_CAST_STORAGE_KEY_V4 = 'orbitcel_saved_cast_v4';
const LEGACY_CAST_STORAGE_KEY_V3 = 'orbitcel_saved_cast_v3';

function loadSavedCast(): SavedCastEntry[] {
  try {
    for (const key of [SAVED_CAST_STORAGE_KEY, LEGACY_CAST_STORAGE_KEY_V4, LEGACY_CAST_STORAGE_KEY_V3]) {
      const raw = localStorage.getItem(key);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          return list.map((item) => ({
            id: item.id,
            name: item.name,
            subtitle: item.subtitle ?? 'Animasi Studio',
            savedAt: item.savedAt,
            state: normalizeWorkbenchState(item.state),
          }));
        }
      }
    }
    return [];
  } catch {
    return [];
  }
}

export const App: React.FC = () => {
  const [state, setState] = useState<WorkbenchState>(() => structuredClone(DEFAULT_WORKBENCH_STATE));
  const [activeTab, setActiveTab] = useState<InspectorTab>('costume');
  const [videoProgress, setVideoProgress] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [audioEnvelope, setAudioEnvelope] = useState<AudioLipSyncEnvelope | null>(null);
  const [savedCast, setSavedCast] = useState<SavedCastEntry[]>(() => loadSavedCast());
  const [workspaceName, setWorkspaceName] = useState<string | null>(null);
  const [isSyncingWorkspace, setIsSyncingWorkspace] = useState(false);

  const workspaceDirRef = useRef<WorkspaceDirectoryHandle | null>(null);
  const undoStackRef = useRef<string[]>([]);
  const redoStackRef = useRef<string[]>([]);
  const lastCommittedRef = useRef<string>(JSON.stringify(DEFAULT_WORKBENCH_STATE));
  const lastUndoPushTimeRef = useRef<number>(0);
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<OrbitCelEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  // Direct DOM refs for ZERO-REACT-RERENDER 60 FPS HUD playback!
  const scrubberRef = useRef<HTMLInputElement>(null);
  const frameCounterRef = useRef<HTMLDivElement>(null);
  const fpsBadgeRef = useRef<HTMLSpanElement>(null);
  const angleBadgeRef = useRef<HTMLSpanElement>(null);
  const liveRefs: StageLiveRefs = useMemo(
    () => ({ scrubberRef, frameCounterRef, fpsBadgeRef, angleBadgeRef }),
    []
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const syncHistoryMeta = useCallback(() => {
    setHistoryMeta({
      canUndo: undoStackRef.current.length > 0,
      canRedo: redoStackRef.current.length > 0,
    });
  }, []);

  const commitState = useCallback(
    (updater: (prev: WorkbenchState) => WorkbenchState, debounceMs = 280) => {
      setState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        const now = performance.now();
        const prevSnap = lastCommittedRef.current;
        if (now - lastUndoPushTimeRef.current > debounceMs) {
          undoStackRef.current.push(prevSnap);
          if (undoStackRef.current.length > 40) undoStackRef.current.shift();
          lastUndoPushTimeRef.current = now;
        }
        redoStackRef.current = [];
        lastCommittedRef.current = JSON.stringify({ ...next, timeline: { ...next.timeline, currentFrame: 0 } });
        window.setTimeout(syncHistoryMeta, 0);
        return next;
      });
    },
    [syncHistoryMeta]
  );

  const handleUndo = useCallback(() => {
    const snap = undoStackRef.current.pop();
    if (!snap) return;
    redoStackRef.current.push(JSON.stringify(state));
    const parsed = normalizeWorkbenchState(JSON.parse(snap));
    lastCommittedRef.current = snap;
    setState(parsed);
    syncHistoryMeta();
    showToast('Undo (Ctrl+Z)');
  }, [state, syncHistoryMeta, showToast]);

  const handleRedo = useCallback(() => {
    const snap = redoStackRef.current.pop();
    if (!snap) return;
    undoStackRef.current.push(JSON.stringify(state));
    const parsed = normalizeWorkbenchState(JSON.parse(snap));
    lastCommittedRef.current = snap;
    setState(parsed);
    syncHistoryMeta();
    showToast('Redo (Ctrl+Y)');
  }, [state, syncHistoryMeta, showToast]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new OrbitCelEngine(canvas, state, {
      onFrameTick: (frame) => {
        setState((prev) =>
          prev.timeline.currentFrame === frame
            ? prev
            : { ...prev, timeline: { ...prev.timeline, currentFrame: frame } }
        );
      },
      onLiveTick: (frameFloat, totalFrames, fps, liveYawDeg, livePitchDeg) => {
        // Direct DOM mutations — ZERO React re-renders during 60 FPS playback / 360° spin!
        const intF = Math.min(totalFrames - 1, Math.max(0, Math.floor(frameFloat)));
        if (scrubberRef.current) {
          scrubberRef.current.value = String(intF);
        }
        if (frameCounterRef.current) {
          frameCounterRef.current.textContent = `${intF + 1} / ${totalFrames}`;
        }
        if (fpsBadgeRef.current) {
          fpsBadgeRef.current.textContent = `${Math.min(60, Math.max(1, fps))} FPS`;
        }
        if (angleBadgeRef.current) {
          angleBadgeRef.current.textContent = `${Math.round(liveYawDeg)}° · P${Math.round(livePitchDeg)}°`;
        }
      },
      onCameraChange: (patch) => {
        setState((prev) => ({ ...prev, camera: { ...prev.camera, ...patch } }));
      },
      onPoseDrag: (pose) => {
        commitState(
          (prev) => ({
            ...prev,
            poseEditor: { ...prev.poseEditor, pose },
          }),
          320
        );
      },
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.updateState(state);
    if (scrubberRef.current) {
      const total =
        state.timeline.mode === 'custom'
          ? Math.max(8, state.timeline.customTotalFrames)
          : MOTION_CLIP_MAP[state.timeline.clip].totalFrames;
      const clamped = Math.min(total - 1, Math.max(0, Math.floor(state.timeline.currentFrame)));
      scrubberRef.current.value = String(clamped);
    }
  }, [state]);

  useEffect(() => {
    engineRef.current?.setLipSyncEnvelope(audioEnvelope);
  }, [audioEnvelope]);

  // Auto-restore custom uploaded 3D .GLB prop from IndexedDB across browser refreshes!
  useEffect(() => {
    let active = true;
    void loadCustomGlbFromIndexedDb().then((saved) => {
      if (!active || !saved) return;
      setState((prev) => ({
        ...prev,
        propCustom: {
          ...prev.propCustom,
          renderMode: '3d',
          customGlbUrl: saved.url,
          customGlbName: saved.name,
        },
      }));
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const el = audioElRef.current;
    if (!el || !audioEnvelope) return;
    if (state.timeline.playing && videoProgress === null) {
      const liveF = engineRef.current?.getCurrentFrame() ?? state.timeline.currentFrame;
      el.currentTime = (liveF / 24) % Math.max(0.1, audioEnvelope.durationSec);
      el.playbackRate = state.timeline.speed;
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [state.timeline.playing, state.timeline.speed, state.timeline.currentFrame, audioEnvelope, videoProgress]);

  useEffect(() => {
    return () => {
      audioElRef.current?.pause();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  const handleSelectStudioPreset = useCallback(
    (presetId: StudioPresetId) => {
      const preset = STUDIO_CAST_PRESETS[presetId];
      commitState(
        (prev) => ({
          ...prev,
          characterName: preset.name,
          characterSubtitle: `${preset.subtitle} · 360°`,
          studio: {
            ...structuredClone(preset.spec),
            mannequinMode: prev.studio.mannequinMode,
          },
        }),
        0
      );
    },
    [commitState]
  );

  const handleStudioChange = useCallback(
    (patch: Partial<StudioCostumeState>) => {
      commitState((prev) => ({ ...prev, studio: { ...prev.studio, ...patch } }));
    },
    [commitState]
  );

  const handleProportionsChange = useCallback(
    (patch: Partial<ProportionState>) => {
      commitState((prev) => ({ ...prev, proportions: { ...prev.proportions, ...patch } }));
    },
    [commitState]
  );

  const handlePropCustomChange = useCallback(
    (patch: Partial<PropCustomizationState>) => {
      commitState((prev) => ({ ...prev, propCustom: { ...prev.propCustom, ...patch } }));
    },
    [commitState]
  );

  const handlePhysicsChange = useCallback(
    (patch: Partial<PhysicsState>) => {
      commitState((prev) => ({ ...prev, physics: { ...prev.physics, ...patch } }));
    },
    [commitState]
  );

  const handleStyleChange = useCallback(
    (patch: Partial<StyleState>) => {
      commitState((prev) => ({ ...prev, style: { ...prev.style, ...patch } }));
    },
    [commitState]
  );

  const handleQualityModeChange = useCallback(
    (qualityMode: PerformanceQualityMode) => {
      handleStyleChange({ qualityMode });
      showToast(
        qualityMode === 'performance'
          ? 'Mode Ringan 60 FPS aktif (hemat GPU laptop, ekspor tetap HD)'
          : 'Mode Preview HD 2× Retina aktif'
      );
    },
    [handleStyleChange, showToast]
  );

  const handleCameraChange = useCallback((patch: Partial<CameraState>) => {
    setState((prev) => ({ ...prev, camera: { ...prev.camera, ...patch } }));
  }, []);

  const handleAnimateCameraTo = useCallback((yaw: number, pitch?: number, zoom?: number) => {
    engineRef.current?.animateCameraTo(yaw, pitch, zoom);
  }, []);

  const handleTimelineChange = useCallback((patch: Partial<TimelineState>) => {
    setState((prev) => {
      // If user picks a motion clip or clicks Play while stuck in static override pose, auto-resume additive animation!
      const shouldResumeAdditive =
        prev.poseEditor.blendMode === 'override' &&
        (patch.clip !== undefined || (patch.playing === true && prev.timeline.mode === 'preset'));
      return {
        ...prev,
        timeline: { ...prev.timeline, ...patch },
        ...(shouldResumeAdditive
          ? { poseEditor: { ...prev.poseEditor, blendMode: 'additive', pose: createZeroPose() } }
          : {}),
      };
    });
  }, []);

  const handlePoseEditorChange = useCallback(
    (patch: Partial<PoseEditorState>) => {
      commitState((prev) => ({ ...prev, poseEditor: { ...prev.poseEditor, ...patch } }));
    },
    [commitState]
  );

  const handleExpressionPreset = useCallback(
    (preset: ExpressionPresetId) => {
      commitState(
        (prev) => ({
          ...prev,
          expression: {
            ...EXPRESSION_PRESETS[preset].state,
            fx: { ...EXPRESSION_PRESETS[preset].state.fx },
            autoBlink: prev.expression.autoBlink,
            lipSync: prev.expression.lipSync,
          },
        }),
        0
      );
    },
    [commitState]
  );

  const handleExpressionChange = useCallback(
    (patch: Partial<ExpressionState>) => {
      commitState((prev) => ({ ...prev, expression: { ...prev.expression, ...patch } }));
    },
    [commitState]
  );

  const handleUploadAudio = useCallback(
    async (file: File) => {
      try {
        const env = await analyzeAudioForLipSync(file);
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
        const url = URL.createObjectURL(file);
        audioUrlRef.current = url;
        const audio = new Audio(url);
        audio.loop = true;
        audioElRef.current = audio;
        engineRef.current?.setAudioSourceUrl(url);

        setAudioEnvelope(env);
        commitState(
          (prev) => ({
            ...prev,
            expression: { ...prev.expression, lipSync: true },
          }),
          0
        );
        showToast(`Audio Lip-Sync siap: ${file.name} (${env.durationSec.toFixed(1)}d)`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal membaca file audio');
      }
    },
    [commitState, showToast]
  );

  const handleClearAudio = useCallback(() => {
    audioElRef.current?.pause();
    audioElRef.current = null;
    engineRef.current?.setAudioSourceUrl(null);
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = null;
    setAudioEnvelope(null);
    showToast('Audio Lip-Sync dihapus');
  }, [showToast]);

  const handleRenderPassChange = useCallback((renderPass: RenderPassId) => {
    setState((prev) => ({ ...prev, renderPass }));
  }, []);

  const handleBackdropChange = useCallback((backdrop: StageBackdropId) => {
    setState((prev) => ({ ...prev, backdrop }));
  }, []);

  const handleUploadCustomBackdrop = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setState((prev) => ({
            ...prev,
            backdrop: 'custom-3d',
            customBackdropDataUrl: reader.result as string,
          }));
          showToast(`Latar 3D "${file.name}" dimuat — cocokkan elevasi & arah cahaya!`);
        }
      };
      reader.readAsDataURL(file);
    },
    [showToast]
  );

  const handleExportSettingsChange = useCallback((patch: Partial<ExportSettings>) => {
    setState((prev) => ({ ...prev, exportSettings: { ...prev.exportSettings, ...patch } }));
  }, []);

  const handleStepFrame = useCallback((delta: number) => {
    const liveF = engineRef.current?.getCurrentFrame();
    setState((prev) => {
      const baseF = liveF !== undefined ? liveF : prev.timeline.currentFrame;
      const total =
        prev.timeline.mode === 'custom'
          ? Math.max(8, prev.timeline.customTotalFrames)
          : MOTION_CLIP_MAP[prev.timeline.clip].totalFrames;
      const nextFrame = (((Math.floor(baseF) + delta) % total) + total) % total;
      return {
        ...prev,
        timeline: {
          ...prev.timeline,
          playing: false,
          currentFrame: nextFrame,
        },
      };
    });
  }, []);

  const addKeyframeRef = useRef<(opts?: { includeCamera?: boolean; easing?: InterpolationMode }) => void>(() => {});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.code === 'Space') {
        e.preventDefault();
        setState((prev) => ({
          ...prev,
          timeline: { ...prev.timeline, playing: !prev.timeline.playing },
        }));
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleStepFrame(-1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleStepFrame(1);
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        addKeyframeRef.current({ includeCamera: true });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStepFrame, handleUndo, handleRedo]);

  const handleAddKeyframe = useCallback(
    (opts?: { includeCamera?: boolean; easing?: InterpolationMode }) => {
      const liveF = engineRef.current?.getCurrentFrame();
      const liveCam = engineRef.current?.getCurrentCamera();
      commitState((prev) => {
        const frame = Math.floor(liveF ?? prev.timeline.currentFrame);
        const total =
          prev.timeline.mode === 'custom'
            ? Math.max(8, prev.timeline.customTotalFrames)
            : MOTION_CLIP_MAP[prev.timeline.clip].totalFrames;

        let basePose = createZeroPose();
        if (prev.timeline.mode === 'custom') {
          basePose = evaluateCustomKeyframes(
            prev.timeline.keyframes,
            frame,
            total,
            prev.timeline.interpolation,
            prev.expression
          ).pose;
        } else {
          basePose = evaluatePresetClip(prev.timeline.clip, frame / Math.max(1, total));
        }

        const capturedPose =
          prev.poseEditor.blendMode === 'override'
            ? clonePose(prev.poseEditor.pose)
            : addPose(basePose, prev.poseEditor.pose);

        const clampedFrame = Math.min(prev.timeline.customTotalFrames - 1, Math.max(0, frame));
        const existingIdx = prev.timeline.keyframes.findIndex((k) => k.frame === clampedFrame);

        const nextKf = {
          id: existingIdx >= 0 ? prev.timeline.keyframes[existingIdx].id : `kf-${Date.now()}`,
          frame: clampedFrame,
          label: `Pose F${clampedFrame + 1}`,
          pose: capturedPose,
          expression: { ...prev.expression, fx: { ...prev.expression.fx } },
          easing: opts?.easing ?? prev.timeline.interpolation,
          cameraYaw: opts?.includeCamera ? Math.round(liveCam?.yaw ?? prev.camera.yaw) : undefined,
          cameraPitch: opts?.includeCamera ? Math.round(liveCam?.pitch ?? prev.camera.pitch) : undefined,
          prop: prev.studio.prop,
          handGestures: { ...prev.poseEditor.handGestures },
        };

        const nextList = [...prev.timeline.keyframes];
        if (existingIdx >= 0) {
          nextList[existingIdx] = nextKf;
        } else {
          nextList.push(nextKf);
        }

        return {
          ...prev,
          timeline: {
            ...prev.timeline,
            mode: 'custom',
            keyframes: nextList,
          },
          poseEditor: {
            ...prev.poseEditor,
            blendMode: 'additive',
            pose: createZeroPose(),
          },
        };
      }, 0);
      showToast('Keyframe (+Pose, Ekspresi, Tangan & Kamera) tersimpan (K)');
    },
    [commitState, showToast]
  );

  addKeyframeRef.current = handleAddKeyframe;

  const handleMoveKeyframeFrame = useCallback((id: string, nextFrame: number) => {
    setState((prev) => ({
      ...prev,
      timeline: {
        ...prev.timeline,
        keyframes: prev.timeline.keyframes.map((k) =>
          k.id === id ? { ...k, frame: nextFrame, label: `Pose F${nextFrame + 1}` } : k
        ),
      },
    }));
  }, []);

  const handleDeleteKeyframe = useCallback(
    (id: string) => {
      commitState(
        (prev) => ({
          ...prev,
          timeline: {
            ...prev.timeline,
            keyframes: prev.timeline.keyframes.filter((k) => k.id !== id),
          },
        }),
        0
      );
    },
    [commitState]
  );

  const handleSelectKeyframe = useCallback((id: string) => {
    setState((prev) => {
      const kf = prev.timeline.keyframes.find((k) => k.id === id);
      if (!kf) return prev;
      return {
        ...prev,
        timeline: { ...prev.timeline, mode: 'custom', currentFrame: kf.frame, playing: false },
        poseEditor: {
          ...prev.poseEditor,
          blendMode: 'override',
          pose: clonePose(kf.pose),
          handGestures: kf.handGestures ?? prev.poseEditor.handGestures,
        },
        expression: { ...kf.expression, fx: { ...kf.expression.fx } },
        camera:
          kf.cameraYaw !== undefined
            ? { ...prev.camera, yaw: kf.cameraYaw, pitch: kf.cameraPitch ?? prev.camera.pitch }
            : prev.camera,
      };
    });
  }, []);

  const handleResetCharacter = useCallback(() => {
    commitState((prev) => {
      const preset = STUDIO_CAST_PRESETS[prev.studio.presetId] ?? STUDIO_CAST_PRESETS.soekarno_1945;
      return {
        ...prev,
        characterName: preset.name,
        characterSubtitle: `${preset.subtitle} · 360°`,
        studio: structuredClone(preset.spec),
        proportions: structuredClone(DEFAULT_WORKBENCH_STATE.proportions),
        style: structuredClone(DEFAULT_WORKBENCH_STATE.style),
      };
    }, 0);
    showToast('Kostum & proporsi dikembalikan ke bawaan preset');
  }, [commitState, showToast]);

  const handleResetAll = useCallback(() => {
    commitState(() => structuredClone(DEFAULT_WORKBENCH_STATE), 0);
    showToast('Workbench dikembalikan ke setelan awal');
  }, [commitState, showToast]);

  const handleSavePresetJson = useCallback(() => {
    const slug = state.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'character';
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orbitcel_${slug}_preset.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast('Setelan karakter tersimpan (.json)');
  }, [state, showToast]);

  const handleLoadPresetJson = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as Record<string, unknown>;
        if (!parsed.studio && !parsed.costume) {
          throw new Error('Format file preset ORBITCEL tidak valid.');
        }
        commitState(() => normalizeWorkbenchState(parsed), 0);
        showToast(`Preset "${String(parsed.characterName ?? file.name)}" berhasil dimuat`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memuat preset JSON');
      }
    },
    [commitState, showToast]
  );

  const handleCopyRemotionSpec = useCallback(async () => {
    const code = generateRemotionCharacterSpecCode(state);
    try {
      await navigator.clipboard.writeText(code);
      showToast('Kode CharacterSpec disalin — siap tempel ke ANIMASI_2d_3d');
    } catch {
      showToast('Clipboard diblokir — gunakan tombol Unduh .ts');
    }
  }, [state, showToast]);

  const handleCopyRemotionActorComponent = useCallback(async () => {
    const slug = state.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'karakter';
    const clip = state.timeline.mode === 'custom' ? 'custom' : state.timeline.clip;
    const code = generateRemotionOrbitcelActorCode(
      `orbitcel_${slug}_${clip}_${state.exportSettings.spriteFrames}f`
    );
    try {
      await navigator.clipboard.writeText(code);
      showToast('Komponen <OrbitcelActor /> 60 FPS disalin ke clipboard!');
    } catch {
      showToast('Clipboard diblokir — gunakan tombol Kirim ke Workspace');
    }
  }, [state, showToast]);

  const handleDownloadRemotionSpec = useCallback(() => {
    const code = generateRemotionCharacterSpecCode(state);
    const slug = state.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'char';
    const blob = new Blob([code], { type: 'text/typescript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}_spec.ts`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast(`Diekspor sebagai ${slug}_spec.ts`);
  }, [state, showToast]);

  const handleConnectWorkspace = useCallback(async () => {
    if (!isWorkspaceBridgeSupported()) {
      showToast('Gunakan Chrome/Edge terbaru untuk menghubungkan folder proyek langsung.');
      return;
    }
    try {
      const dir = await pickWorkspaceDirectory();
      workspaceDirRef.current = dir;
      setWorkspaceName(dir.name);
      showToast(`Folder "${dir.name}" terhubung! Klik "Kirim ke Workspace" untuk ekspor langsung.`);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      showToast(err instanceof Error ? err.message : 'Gagal memilih folder proyek');
    }
  }, [showToast]);

  const handleSyncToWorkspace = useCallback(async () => {
    if (!workspaceDirRef.current || !engineRef.current) {
      showToast('Hubungkan folder ANIMASI_2d_3d terlebih dahulu.');
      return;
    }
    setIsSyncingWorkspace(true);
    try {
      const spriteBundle = await engineRef.current.buildSpriteSheetBundle(state.exportSettings);
      const atlas360Bundle = await engineRef.current.buildMultiAngleAtlasBundle(state.exportSettings);
      const lipsyncBundle = await engineRef.current.buildLipSyncSheetBundle(state.exportSettings);
      const slug = state.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'character';
      const characterSpecTs = generateRemotionCharacterSpecCode(state, spriteBundle.baseName);
      const remotionActorTsx = generateRemotionOrbitcelActorCode(spriteBundle.baseName);
      const lipSyncActorTsx = generateRemotionLipSyncActorCode(lipsyncBundle.baseName);
      const billboard3DTs = generateOrbitcelBillboard3DCode(atlas360Bundle.baseName);
      const presetJson = JSON.stringify(state, null, 2);

      const res = await syncBundleToAnimasiWorkspace(workspaceDirRef.current, {
        slug,
        spriteBundle,
        atlas360Bundle,
        lipsyncBundle,
        characterSpecTs,
        remotionActorTsx,
        lipSyncActorTsx,
        billboard3DTs,
        presetJson,
      });
      showToast(`Berhasil menulis ${res.writtenPaths.length} file (Atlas 360° + Lip-Sync + Billboard3D) ke "${workspaceName}"!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyinkronkan ke workspace');
    } finally {
      setIsSyncingWorkspace(false);
    }
  }, [state, workspaceName, showToast]);

  const persistCastLibrary = (next: SavedCastEntry[]) => {
    setSavedCast(next);
    try {
      localStorage.setItem(SAVED_CAST_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  };

  const handleSaveToLibrary = useCallback(() => {
    const entry: SavedCastEntry = {
      id: `cast-${Date.now()}`,
      name: state.characterName || 'Karakter Baru',
      subtitle: state.characterSubtitle || 'Animasi Studio · 360°',
      savedAt: new Date().toISOString(),
      state: structuredClone(state),
    };
    const next = [entry, ...savedCast].slice(0, 24);
    persistCastLibrary(next);
    showToast(`"${entry.name}" disimpan ke Galeri Lokal`);
  }, [state, savedCast, showToast]);

  const handleLoadFromLibrary = useCallback(
    (id: string) => {
      const found = savedCast.find((c) => c.id === id);
      if (!found) return;
      commitState(() => normalizeWorkbenchState(found.state), 0);
      showToast(`"${found.name}" dimuat`);
    },
    [savedCast, commitState, showToast]
  );

  const handleDeleteFromLibrary = useCallback(
    (id: string) => {
      persistCastLibrary(savedCast.filter((c) => c.id !== id));
      showToast('Karakter dihapus dari Galeri Lokal');
    },
    [savedCast, showToast]
  );

  const handleExportCastBundle = useCallback(() => {
    if (savedCast.length === 0) return;
    const bundle = {
      app: 'ORBITCEL',
      type: 'cast-collection',
      version: '6.0',
      exportedAt: new Date().toISOString(),
      entries: savedCast,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orbitcel_cast_koleksi_${savedCast.length}karakter.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    showToast(`Koleksi ${savedCast.length} karakter diekspor (.json)`);
  }, [savedCast, showToast]);

  const handleImportCastBundle = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as { entries?: SavedCastEntry[]; studio?: unknown; characterName?: string };
        let imported: SavedCastEntry[] = [];
        if (Array.isArray(parsed.entries)) {
          imported = parsed.entries
            .filter((e) => e && typeof e.name === 'string' && e.state)
            .map((e, idx) => ({
              id: `cast-${Date.now()}-${idx}`,
              name: e.name,
              subtitle: e.subtitle || 'Animasi Studio · 360°',
              savedAt: e.savedAt || new Date().toISOString(),
              state: normalizeWorkbenchState(e.state),
            }));
        } else if (parsed.studio) {
          const st = normalizeWorkbenchState(parsed);
          imported = [
            {
              id: `cast-${Date.now()}`,
              name: st.characterName || file.name.replace(/\.json$/i, ''),
              subtitle: st.characterSubtitle || 'Animasi Studio · 360°',
              savedAt: new Date().toISOString(),
              state: st,
            },
          ];
        }
        if (imported.length === 0) {
          throw new Error('Tidak ada karakter valid di file JSON ini.');
        }
        const merged = [...imported, ...savedCast].slice(0, 32);
        persistCastLibrary(merged);
        showToast(`${imported.length} karakter berhasil diimpor ke Cast Kustom!`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal mengimpor koleksi cast JSON');
      }
    },
    [savedCast, showToast]
  );

  const handleExportPng = useCallback(() => {
    engineRef.current?.exportSinglePng(state.exportSettings);
    showToast('PNG frame aktif (+Prop 3D) berhasil diekspor');
  }, [state.exportSettings, showToast]);

  const handleExportTurnaround = useCallback(() => {
    engineRef.current?.exportTurnaroundSheet(state.exportSettings);
    showToast(`Turnaround Sheet (${state.exportSettings.turnaroundAngles} sudut) berhasil diekspor`);
  }, [state.exportSettings, showToast]);

  const handleExportSpriteSheet = useCallback(async () => {
    await engineRef.current?.exportSpriteSheet(state.exportSettings);
    showToast('Sprite Sheet PNG + manifest JSON berhasil diekspor');
  }, [state.exportSettings, showToast]);

  const handleExportMultiAngleAtlas = useCallback(async () => {
    await engineRef.current?.exportMultiAngleAtlas(state.exportSettings);
    showToast('Atlas 360° (8 Sudut × N Frame) + manifest JSON berhasil diekspor');
  }, [state.exportSettings, showToast]);

  const handleExportLipSyncSheet = useCallback(async () => {
    await engineRef.current?.exportLipSyncSheet(state.exportSettings);
    showToast('Sheet Lip-Sync (6 Bentuk Mulut M/A/I/U/E/O + JSON) berhasil diekspor');
  }, [state.exportSettings, showToast]);

  const handleExportVideo = useCallback(async () => {
    if (!engineRef.current) return;
    setVideoProgress(0);
    try {
      await engineRef.current.exportVideoWebM(state.exportSettings, (pct) => {
        setVideoProgress(pct);
      });
      showToast(`Video WebM (${state.exportSettings.videoFps} FPS) berhasil direkam & diunduh`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal merekam video WebM');
    } finally {
      setVideoProgress(null);
    }
  }, [state.exportSettings, showToast]);

  return (
    <div className="workbench-shell">
      <HeaderBar
        renderPass={state.renderPass}
        backdrop={state.backdrop}
        qualityMode={state.style.qualityMode}
        hasCustomBackdrop={Boolean(state.customBackdropDataUrl)}
        canUndo={historyMeta.canUndo}
        canRedo={historyMeta.canRedo}
        onRenderPassChange={handleRenderPassChange}
        onBackdropChange={handleBackdropChange}
        onQualityModeChange={handleQualityModeChange}
        onUploadCustomBackdrop={handleUploadCustomBackdrop}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSavePreset={handleSavePresetJson}
        onLoadPreset={handleLoadPresetJson}
        onResetAll={handleResetAll}
      />

      <main className="workbench-main">
        <StageViewport
          canvasRef={canvasRef}
          liveRefs={liveRefs}
          camera={state.camera}
          timeline={state.timeline}
          poseEditor={state.poseEditor}
          backdrop={state.backdrop}
          customBackdropDataUrl={state.customBackdropDataUrl}
          backdropOpacity={state.backdropOpacity}
          renderPass={state.renderPass}
          showGridLines={state.style.showGridLines}
          audioEnvelope={audioEnvelope}
          onCameraChange={handleCameraChange}
          onAnimateCameraTo={handleAnimateCameraTo}
          onTimelineChange={handleTimelineChange}
          onPoseEditorChange={handlePoseEditorChange}
          onStepFrame={handleStepFrame}
          onAddKeyframeAtCurrent={() => handleAddKeyframe({ includeCamera: true })}
          onMoveKeyframeFrame={handleMoveKeyframeFrame}
        />

        <InspectorPanel
          state={state}
          activeTab={activeTab}
          videoProgress={videoProgress}
          audioEnvelope={audioEnvelope}
          savedCast={savedCast}
          workspaceName={workspaceName}
          isSyncingWorkspace={isSyncingWorkspace}
          onTabChange={setActiveTab}
          onCharacterNameChange={(characterName) => setState((prev) => ({ ...prev, characterName }))}
          onResetCharacter={handleResetCharacter}
          onStudioChange={handleStudioChange}
          onProportionsChange={handleProportionsChange}
          onPropCustomChange={handlePropCustomChange}
          onPhysicsChange={handlePhysicsChange}
          onSelectStudioPreset={handleSelectStudioPreset}
          onStyleChange={handleStyleChange}
          onTimelineChange={handleTimelineChange}
          onCameraChange={handleCameraChange}
          onExpressionPreset={handleExpressionPreset}
          onExpressionChange={handleExpressionChange}
          onUploadAudio={handleUploadAudio}
          onClearAudio={handleClearAudio}
          onPoseEditorChange={handlePoseEditorChange}
          onAddKeyframe={handleAddKeyframe}
          onDeleteKeyframe={handleDeleteKeyframe}
          onSelectKeyframe={handleSelectKeyframe}
          onRenderPassChange={handleRenderPassChange}
          onExportSettingsChange={handleExportSettingsChange}
          onExportPng={handleExportPng}
          onExportTurnaround={handleExportTurnaround}
          onExportSpriteSheet={handleExportSpriteSheet}
          onExportMultiAngleAtlas={handleExportMultiAngleAtlas}
          onExportLipSyncSheet={handleExportLipSyncSheet}
          onExportVideo={handleExportVideo}
          onSavePresetJson={handleSavePresetJson}
          onCopyRemotionSpec={handleCopyRemotionSpec}
          onDownloadRemotionSpec={handleDownloadRemotionSpec}
          onCopyRemotionActorComponent={handleCopyRemotionActorComponent}
          onConnectWorkspace={handleConnectWorkspace}
          onSyncToWorkspace={handleSyncToWorkspace}
          onSaveToLibrary={handleSaveToLibrary}
          onLoadFromLibrary={handleLoadFromLibrary}
          onDeleteFromLibrary={handleDeleteFromLibrary}
          onExportCastBundle={handleExportCastBundle}
          onImportCastBundle={handleImportCastBundle}
        />
      </main>

      {toast && <div className="status-toast">{toast}</div>}
    </div>
  );
};

export default App;
