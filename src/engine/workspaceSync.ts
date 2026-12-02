import { SpriteSheetArtifactBundle } from './orbitcelScene';

export interface WorkspaceDirectoryHandle {
  name: string;
  getDirectoryHandle: (name: string, options?: { create?: boolean }) => Promise<WorkspaceDirectoryHandle>;
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob | string) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
}

export function isWorkspaceBridgeSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

/**
 * Connects ORBITCEL directly to the user's local `ANIMASI_2d_3d` project folder
 * via Chromium's native File System Access API (zero backend needed!).
 */
export async function pickWorkspaceDirectory(): Promise<WorkspaceDirectoryHandle> {
  const picker = (
    window as unknown as {
      showDirectoryPicker?: (opts?: { id?: string; mode?: 'read' | 'readwrite' }) => Promise<WorkspaceDirectoryHandle>;
    }
  ).showDirectoryPicker;

  if (!picker) {
    throw new Error(
      'Browser ini belum mendukung File System Access API. Gunakan Chrome/Edge terbaru atau tombol Unduh Manual di bawah.'
    );
  }

  return picker({
    id: 'orbitcel-animasi-2d-3d',
    mode: 'readwrite',
  });
}

async function writeTextFile(dir: WorkspaceDirectoryHandle, fileName: string, content: string): Promise<void> {
  const fh = await dir.getFileHandle(fileName, { create: true });
  const writable = await fh.createWritable();
  await writable.write(content);
  await writable.close();
}

async function writeBlobFile(dir: WorkspaceDirectoryHandle, fileName: string, blob: Blob): Promise<void> {
  const fh = await dir.getFileHandle(fileName, { create: true });
  const writable = await fh.createWritable();
  await writable.write(blob);
  await writable.close();
}

export interface SyncWorkspacePayload {
  slug: string;
  spriteBundle: SpriteSheetArtifactBundle;
  atlas360Bundle?: SpriteSheetArtifactBundle;
  lipsyncBundle?: SpriteSheetArtifactBundle;
  characterSpecTs: string;
  remotionActorTsx: string;
  lipSyncActorTsx?: string;
  billboard3DTs: string;
  presetJson: string;
}

export interface SyncWorkspaceResult {
  writtenPaths: string[];
}

/**
 * Writes Sprite Sheet PNG + Manifest JSON into `public/orbitcel/`
 * AND TypeScript CharacterSpec + Drop-in 60fps `<OrbitcelActor />` into `src/character_library/orbitcel_exports/`.
 */
export async function syncBundleToAnimasiWorkspace(
  rootDir: WorkspaceDirectoryHandle,
  payload: SyncWorkspacePayload
): Promise<SyncWorkspaceResult> {
  const publicDir = await rootDir.getDirectoryHandle('public', { create: true });
  const orbitcelPublicDir = await publicDir.getDirectoryHandle('orbitcel', { create: true });

  const pngName = `${payload.spriteBundle.baseName}.png`;
  const jsonName = `${payload.spriteBundle.baseName}.json`;
  const presetName = `${payload.slug}_preset.json`;

  await writeBlobFile(orbitcelPublicDir, pngName, payload.spriteBundle.pngBlob);
  await writeTextFile(orbitcelPublicDir, jsonName, payload.spriteBundle.manifestJson);
  await writeTextFile(orbitcelPublicDir, presetName, payload.presetJson);

  const writtenPaths: string[] = [
    `public/orbitcel/${pngName}`,
    `public/orbitcel/${jsonName}`,
    `public/orbitcel/${presetName}`,
  ];

  if (payload.atlas360Bundle) {
    const atlasPng = `${payload.atlas360Bundle.baseName}.png`;
    const atlasJson = `${payload.atlas360Bundle.baseName}.json`;
    await writeBlobFile(orbitcelPublicDir, atlasPng, payload.atlas360Bundle.pngBlob);
    await writeTextFile(orbitcelPublicDir, atlasJson, payload.atlas360Bundle.manifestJson);
    writtenPaths.push(`public/orbitcel/${atlasPng}`, `public/orbitcel/${atlasJson}`);
  }

  if (payload.lipsyncBundle) {
    const lsPng = `${payload.lipsyncBundle.baseName}.png`;
    const lsJson = `${payload.lipsyncBundle.baseName}.json`;
    await writeBlobFile(orbitcelPublicDir, lsPng, payload.lipsyncBundle.pngBlob);
    await writeTextFile(orbitcelPublicDir, lsJson, payload.lipsyncBundle.manifestJson);
    writtenPaths.push(`public/orbitcel/${lsPng}`, `public/orbitcel/${lsJson}`);
  }

  const srcDir = await rootDir.getDirectoryHandle('src', { create: true });
  const charLibDir = await srcDir.getDirectoryHandle('character_library', { create: true });
  const exportsDir = await charLibDir.getDirectoryHandle('orbitcel_exports', { create: true });

  const specName = `${payload.slug}_spec.ts`;
  await writeTextFile(exportsDir, specName, payload.characterSpecTs);
  await writeTextFile(exportsDir, 'OrbitcelActor.tsx', payload.remotionActorTsx);
  await writeTextFile(exportsDir, 'OrbitcelBillboard3D.ts', payload.billboard3DTs);

  writtenPaths.push(
    `src/character_library/orbitcel_exports/${specName}`,
    `src/character_library/orbitcel_exports/OrbitcelActor.tsx`,
    `src/character_library/orbitcel_exports/OrbitcelBillboard3D.ts`
  );

  if (payload.lipSyncActorTsx) {
    await writeTextFile(exportsDir, 'OrbitcelLipSyncActor.tsx', payload.lipSyncActorTsx);
    writtenPaths.push(`src/character_library/orbitcel_exports/OrbitcelLipSyncActor.tsx`);
  }

  return { writtenPaths };
}
