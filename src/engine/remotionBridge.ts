import { WorkbenchState } from '../types/workbench';

/**
 * Exports active Pure Animasi Studio configuration directly into a ready-to-paste `CharacterSpec`
 * object compatible with `ANIMASI_2d_3d/src/character_library/charEngine.ts`!
 */
export function buildRemotionCharacterSpec(state: WorkbenchState): Record<string, unknown> {
  const s = state.studio;

  const id =
    (state.characterName || 'character')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'orbitcel_char';

  const beardOrMoustache =
    s.beard === 'long_ulama' || s.beard === 'bushy_full'
      ? 'bushy_white_beard'
      : s.beard === 'royal_trim' || s.beard === 'van_dyke' || s.beard === 'goatee_pointed'
        ? 'royal_trim_beard'
        : s.beard === 'mutton_chops'
          ? 'sideburns_1815'
          : s.moustache === 'handlebar_curled' || s.moustache === 'walrus_thick'
            ? 'handlebar_white'
            : s.moustache !== 'none'
              ? 'curled_black'
              : 'none';

  return {
    id,
    name: state.characterName,
    subtitle: state.characterSubtitle,
    seed: s.seed,
    scale: Number(((state.proportions.legLength + state.proportions.torsoLength) * 0.5).toFixed(2)),
    headShape: s.headShape,
    bodyShape: s.bodyShape,
    skin: s.skinColor,
    ears: true,
    hairUnder: s.hairStyle,
    hairColor: s.hairColor,
    hat: s.hat,
    hatColor: s.hatColor,
    hatAccent: s.hatAccent,
    facialHair: beardOrMoustache,
    facialHairColor: s.syncFacialHairColor ? s.hairColor : s.facialHairColor,
    eyeStyle:
      state.expression.eyeShape === 'wide'
        ? 'wide_shock'
        : state.expression.eyeShape === 'happy'
          ? 'happy_arc'
          : 'lidded',
    mouthStyle:
      state.expression.mouthShape === 'smile' || state.expression.mouthShape === 'grin'
        ? 'big_grin'
        : state.expression.mouthShape === 'open-o'
          ? 'shock_O'
          : 'neutral_smirk',
    glasses: s.eyewear === 'none' ? undefined : s.eyewear,
    topColor: s.topColor,
    secondaryColor: s.secondaryColor,
    bottomColor: s.bottomColor,
    bottomKind: s.bottomKind,
    bottomPattern: s.bottomPattern,
    footwearColor: s.footwearColor,
    footwearKind: s.footwearKind,
    sleeveKind: s.sleeveKind === 'bare' ? 'bare_muscular' : s.sleeveKind,
    gloveColor: s.gloves ? s.gloveColor : undefined,
    torsoPattern: s.torsoPattern,
    vestOpen: s.vestOpen || undefined,
    doubleBreasted: s.doubleBreasted || undefined,
    epaulets: s.epaulets || undefined,
    suspendersColor: s.suspenders ? s.hatAccent : undefined,
    scarfColor: s.scarf ? '#c83434' : undefined,
    sashColor: s.waistSash ? s.hatAccent : undefined,
    ropeBelt: s.ropeBelt || undefined,
    kerisHilt: s.kerisHilt || undefined,
    pocketWatch: s.pocketWatch || undefined,
    diagonalTenunShawl: s.diagonalShawl || undefined,
    shawlColor: s.shoulderShawl ? s.secondaryColor : undefined,
    apronColor: s.apron ? '#f2ede0' : undefined,
    furCollar: s.furCollar || undefined,
    capeColor: s.cape ? s.capeColor : undefined,
    slingBasket: s.slingBag || undefined,
    cravat: s.collarTie === 'none' ? undefined : s.collarTie,
    armPose: 'relaxed_stand',
  };
}

export function generateRemotionCharacterSpecCode(state: WorkbenchState): string {
  const spec = buildRemotionCharacterSpec(state);
  const clean = Object.fromEntries(Object.entries(spec).filter(([, v]) => v !== undefined));
  const id = String(spec.id).toUpperCase();
  return `// Diekspor dari ORBITCEL Workbench → siap ditempel ke src/character_library/cast.ts\nexport const ${id}_SPEC = ${JSON.stringify(
    clean,
    null,
    2
  )} as const;\n`;
}
