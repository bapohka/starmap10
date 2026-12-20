/**
 * Central configuration and single source of truth for StarMap10 tunables,
 * coordinate transformation constants, canonical star naming, and guided tours.
 */

export const PC_TO_LY = 3.26156
export const SUN_ABS_MAG = 4.83
export const MAX_CATALOG_DISTANCE_PC = 10

/** Conversion factor from km/s to parsecs per year. */
export const KM_S_TO_PC_YR = 1.022712165e-6
/** Conversion factor from milliarcseconds/year to radians/year. */
export const MAS_YR_TO_RAD_YR = Math.PI / (180 * 3600 * 1000)

// ─── Enlarged Star Visual Sizing ────────────────────────────────────────────

/** Base visual radius (pc) for a Sun-like star (Mv = 4.83), enlarged ~1.83x. */
export const STAR_BASE_RADIUS = 0.055
/** Minimum visual radius (pc) so faint red/brown dwarfs remain crisp & clickable. */
export const STAR_MIN_RADIUS = 0.018
/** Maximum visual radius (pc) for bright stars like Sirius A and Altair. */
export const STAR_MAX_RADIUS = 0.19
/** Glow corona quad scale multiplier relative to photosphere core radius. */
export const STAR_HALO_MULTIPLIER = 4.2

export const DEFAULT_STAR_SCALE = 1.0
export const MIN_STAR_SCALE = 0.5
export const MAX_STAR_SCALE = 2.5

// ─── Binary / Multiple System Visual Separation ─────────────────────────────

/** Angular separation (arcsec) below which component parallaxes are harmonized. */
export const TIGHT_PAIR_ANGULAR_ARCSEC = 240
/** Maximum raw distance difference (pc) eligible for tight-pair parallax harmonization. */
export const TIGHT_PAIR_MAX_DIST_DIFF_PC = 0.25

/** Minimum center-to-center multiplier over (r_i + r_j) when separating binaries. */
export const BINARY_SEP_RADIUS_FACTOR = 1.85
/** Additional visual gap (pc) scaled by starScale so close pairs show clear dark space. */
export const BINARY_SEP_PADDING_PC = 0.045

// ─── Time Machine Bounds ────────────────────────────────────────────────────

export const TIME_MIN_YEARS = -50000
export const TIME_MAX_YEARS = 50000
export const TIME_BASE_EPOCH = 2016
export const VELOCITY_TRAIL_YEARS = 15000

// ─── Coordinate Frames ──────────────────────────────────────────────────────

export type CoordinateFrame = 'equatorial' | 'galactic'
export type LabelsMode = 'smart' | 'all' | 'off'
export type CameraPreset = 'home' | 'top' | 'side-x' | 'side-y'

/**
 * Standard Hipparcos/ICRS Equatorial → Galactic rotation matrix (3×3).
 * Row-major: [gx, gy, gz]^T = M * [ex, ey, ez]^T.
 * Galactic +X points toward Galactic Center (l=0°, b=0°),
 * +Z points toward North Galactic Pole (b=+90°).
 */
export const EQ_TO_GAL_MATRIX = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.4448296300, 0.7469822445],
  [-0.8676661490, -0.1980763734, 0.4559837762],
] as const

// ─── Canonical Names & Notable Stars ────────────────────────────────────────

/**
 * Overrides obscure variable-star designations in COMMON_NAME with
 * widely recognized astronomical names, keyed by The10pcSample OBJ_NAME.
 */
export const CANONICAL_STAR_NAMES: Record<string, string> = {
  'Proxima Cen': 'Proxima Centauri',
  'alf Cen A': 'Alpha Centauri A',
  'alf Cen B': 'Alpha Centauri B',
  "Barnard's Star": "Barnard's Star",
  'Luhman 16 A': 'Luhman 16 A',
  'Luhman 16 B': 'Luhman 16 B',
  'WISEA J085510.74-071442.5': 'WISE 0855−0714',
  'Wolf 359': 'Wolf 359',
  'HD 95735': 'Lalande 21185',
  'alf CMa A': 'Sirius A',
  'alf CMa B': 'Sirius B',
  'G 272-61 A': 'Luyten 726-8 A',
  'G 272-61 B': 'UV Ceti (Luyten 726-8 B)',
  'Ross 154': 'Ross 154',
  'Ross 248': 'Ross 248',
  'eps Eri': 'Epsilon Eridani',
  'GJ 887': 'Lacaille 9352',
  'Ross 128': 'Ross 128',
  'GJ 866 A': 'EZ Aquarii A',
  'GJ 866 B': 'EZ Aquarii B',
  'GJ 866 C': 'EZ Aquarii C',
  'alf CMi A': 'Procyon A',
  'alf CMi B': 'Procyon B',
  '61 Cyg A': '61 Cygni A',
  '61 Cyg B': '61 Cygni B',
  'eps Ind A': 'Epsilon Indi A',
  'eps Ind B': 'Epsilon Indi Ba',
  'eps Ind C': 'Epsilon Indi Bb',
  'tau Cet': 'Tau Ceti',
  'GJ 273': "Luyten's Star",
  'AX Mic': 'Lacaille 8760',
  'Wolf 28': "Van Maanen's Star",
  'alf Aql': 'Altair',
  'eta Cas A': 'Eta Cassiopeiae A',
  'eta Cas B': 'Eta Cassiopeiae B',
  'del Pav': 'Delta Pavonis',
  'bet Hyi': 'Beta Hydri',
  'gam Pav': 'Gamma Pavonis',
  'chi Dra A': 'Chi Draconis A',
  'chi Dra B': 'Chi Draconis B',
  'ksi Boo A': 'Xi Boötis A',
  'ksi Boo B': 'Xi Boötis B',
  'p Eri A': 'p Eridani A',
  'p Eri B': 'p Eridani B',
  'GJ 876': 'Gliese 876',
  'Ross 614 A': 'Ross 614 A',
  'Ross 614 B': 'Ross 614 B',
  'Wolf 424 A': 'Wolf 424 A',
  'Wolf 424 B': 'Wolf 424 B',
  'HD 239960 A': 'Kruger 60 A',
  'HD 239960 B': 'Kruger 60 B',
  'GJ 15 A': 'Groombridge 34 A',
  'GJ 15 B': 'Groombridge 34 B',
  'sig Dra': 'Alsafi (Sigma Draconis)',
  'alf PsA': 'Fomalhaut',
  'bet CVn': 'Chara (Beta CVn)',
  '61 Vir': '61 Virginis',
  'zet Tuc': 'Zeta Tucanae',
  'chi01 Ori': 'Chi1 Orionis',
  'gam Lep A': 'Gamma Leporis A',
  'gam Lep B': 'Gamma Leporis B',
  'mu. Her A': 'Mu Herculis A',
}

/** Extra search aliases keyed by OBJ_NAME. */
export const EXTRA_STAR_ALIASES: Record<string, readonly string[]> = {
  'Proxima Cen': ['Proxima', 'Alpha Centauri C', 'alf Cen C'],
  'alf Cen A': ['Alpha Centauri', 'Rigil Kentaurus', 'alf Cen'],
  'alf Cen B': ['Alpha Centauri', 'Toliman', 'alf Cen'],
  'alf CMa A': ['Sirius', 'Dog Star'],
  'alf CMa B': ['Sirius', 'Pup'],
  'alf CMi A': ['Procyon'],
  'alf CMi B': ['Procyon'],
  'eps Eri': ['Ran', 'Epsilon Eri'],
  'Wolf 359': ['CN Leo'],
  'Ross 128': ['FI Vir'],
  'Luhman 16 A': ['Luhman 16', 'WISE 1049-5319 A'],
  'Luhman 16 B': ['Luhman 16', 'WISE 1049-5319 B'],
  'WISEA J085510.74-071442.5': ['WISE 0855', 'WISEA 0855'],
  'tau Cet': ['Tau Ceti'],
  'alf Aql': ['Altair'],
  'alf PsA': ['Fomalhaut'],
  'bet Hyi': ['Beta Hydri'],
  'del Pav': ['Delta Pavonis'],
  'sig Dra': ['Sigma Draconis', 'Alsafi'],
}

/** Canonical names that receive priority labels in Smart mode. */
export const NOTABLE_STAR_NAMES = new Set<string>([
  'Proxima Centauri',
  'Alpha Centauri A',
  'Alpha Centauri B',
  "Barnard's Star",
  'Luhman 16 A',
  'WISE 0855−0714',
  'Wolf 359',
  'Lalande 21185',
  'Sirius A',
  'Sirius B',
  'Epsilon Eridani',
  'Ross 128',
  'Procyon A',
  'Procyon B',
  '61 Cygni A',
  'Epsilon Indi A',
  'Tau Ceti',
  "Luyten's Star",
  'Altair',
  "Van Maanen's Star",
  'Gliese 876',
  'Delta Pavonis',
  'Beta Hydri',
  'Eta Cassiopeiae A',
  'Fomalhaut',
])

// ─── Spectral Palette (UI legend & filter chips) ────────────────────────────

export const SPECTRAL_CLASSES = ['O', 'B', 'A', 'F', 'G', 'K', 'M', 'L', 'T', 'Y', 'D'] as const

export const SPECTRAL_COLORS: Record<string, string> = {
  O: '#9bb0ff',
  B: '#aabfff',
  A: '#cad7ff',
  F: '#f8f7ff',
  G: '#fff4ea',
  K: '#ffd2a1',
  M: '#ff9d6f',
  L: '#ff6e30',
  T: '#c84b28',
  Y: '#8c2d2d',
  D: '#b9e2ff',
}

export const SPECTRAL_DESCRIPTIONS: Record<string, string> = {
  O: 'Blue supergiant',
  B: 'Blue-white star',
  A: 'White star',
  F: 'Yellow-white star',
  G: 'Yellow dwarf (Sun-like)',
  K: 'Orange dwarf',
  M: 'Red dwarf',
  L: 'Brown dwarf (late)',
  T: 'Brown dwarf (cool)',
  Y: 'Sub-brown dwarf',
  D: 'White dwarf',
  W: 'Wolf-Rayet star',
}

// ─── Curated Quick Tours ────────────────────────────────────────────────────

export interface GuidedTour {
  id: string
  label: string
  icon: string
  description: string
  frame?: CoordinateFrame
  timeYears?: number
  maxDistance?: number
  onlyExoplanets?: boolean
  onlyMultiStar?: boolean
  showFullCatalog?: boolean
  showVelocityTrails?: boolean
  showDropLines?: boolean
  selectStarName?: string
  cameraPreset?: CameraPreset
}

export const GUIDED_TOURS: readonly GuidedTour[] = [
  {
    id: 'nearest',
    label: 'Nearest (<3.5 pc)',
    icon: '☀',
    description: 'Sun’s closest neighbors within 3.5 parsecs',
    frame: 'equatorial',
    timeYears: 0,
    maxDistance: 3.5,
    onlyExoplanets: false,
    onlyMultiStar: false,
    showFullCatalog: true,
    showVelocityTrails: false,
    cameraPreset: 'home',
  },
  {
    id: 'sirius',
    label: 'Sirius A & B',
    icon: '✦',
    description: 'Bright A1V star and its white-dwarf companion',
    frame: 'equatorial',
    timeYears: 0,
    maxDistance: 10,
    onlyExoplanets: false,
    onlyMultiStar: false,
    showFullCatalog: true,
    selectStarName: 'Sirius A',
  },
  {
    id: 'exoplanets',
    label: 'Exoplanets',
    icon: '🪐',
    description: 'Systems within 10 pc hosting known planets',
    frame: 'equatorial',
    timeYears: 0,
    maxDistance: 10,
    onlyExoplanets: true,
    onlyMultiStar: false,
    showFullCatalog: true,
    cameraPreset: 'home',
  },
  {
    id: 'barnard',
    label: "Barnard's Flyby",
    icon: '⏳',
    description: "Closest approach around +9,800 yr (1.17 pc)",
    frame: 'equatorial',
    timeYears: 9800,
    maxDistance: 10,
    onlyExoplanets: false,
    onlyMultiStar: false,
    showFullCatalog: true,
    showVelocityTrails: true,
    selectStarName: "Barnard's Star",
  },
  {
    id: 'galactic',
    label: 'Galactic Plane',
    icon: '🌌',
    description: 'Local stars aligned with the Milky Way disk',
    frame: 'galactic',
    timeYears: 0,
    maxDistance: 10,
    onlyExoplanets: false,
    onlyMultiStar: false,
    showFullCatalog: true,
    cameraPreset: 'home',
  },
]
