import { csvParse } from 'd3-dsv'
import {
  CANONICAL_STAR_NAMES,
  EXTRA_STAR_ALIASES,
  MAX_CATALOG_DISTANCE_PC,
  NOTABLE_STAR_NAMES,
  TIGHT_PAIR_ANGULAR_ARCSEC,
  TIGHT_PAIR_MAX_DIST_DIFF_PC,
} from '../config'
import {
  absoluteMagnitude,
  bvToTemperature,
  computeEquatorialVelocity,
  equatorialToCartesian,
  parallaxToDistance,
  solarLuminosity,
  spectralToBv,
} from '../math'
import { loadGcnsCatalog } from './gcns'
import type { ObjectCategory, StarData } from '../types/star'

export type CatalogFormat = 'csv' | 'json' | 'the10pc'

export interface CatalogSource {
  url: string
  format: CatalogFormat
}

/** Load star catalog from a URL using the explicit format parameter. */
export async function loadCatalog(source: CatalogSource): Promise<StarData[]> {
  if (source.format === 'csv') {
    return loadGcnsCatalog(source.url)
  }
  if (source.format === 'the10pc') {
    return load10pcCatalog(source.url)
  }
  return loadJsonCatalog(source.url)
}

export interface JsonStarRecord {
  id?: string
  name: string
  ra: number
  dec: number
  parallax: number
  appMag?: number
  absMag?: number
  bv?: number
  spectralType?: string
  temperature?: number
}

async function loadJsonCatalog(url: string): Promise<StarData[]> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed to load catalog from ${url}: ${response.status} ${response.statusText}`)
  }
  const records: unknown = await response.json()
  if (!Array.isArray(records)) {
    throw new Error(`Invalid JSON catalog: expected array, got ${typeof records}`)
  }

  return (records as JsonStarRecord[])
    .filter((r) => r.parallax > 0)
    .map((r) => jsonRecordToStarData(r))
    .filter((s) => Number.isFinite(s.distance) && s.distance <= MAX_CATALOG_DISTANCE_PC)
}

function jsonRecordToStarData(r: JsonStarRecord): StarData {
  const distance = parallaxToDistance(r.parallax)
  const appMag = r.appMag ?? 0
  const absMag = r.absMag ?? absoluteMagnitude(appMag, r.parallax)
  const spectralType = r.spectralType ?? 'M'
  const bv = r.bv ?? spectralToBv(spectralType)
  const temperature = r.temperature ?? bvToTemperature(bv)
  const luminosity = solarLuminosity(absMag)
  const { x, y, z } = equatorialToCartesian(r.ra, r.dec, distance)
  const id = r.id ?? r.name.replace(/\s+/g, '_')

  return {
    id,
    name: r.name,
    aliases: [],
    objectCategory: 'star',
    systemId: id,
    systemName: r.name,
    siblingIds: [id],
    exoplanets: [],
    exoplanetCount: 0,
    comment: '',
    ra: r.ra,
    dec: r.dec,
    parallax: r.parallax,
    parallaxError: 0,
    distance,
    pmRa: 0,
    pmDec: 0,
    rv: 0,
    hasRv: false,
    appMag,
    absMag,
    bv,
    luminosity,
    spectralType,
    temperature,
    trueEqX: x,
    trueEqY: y,
    trueEqZ: z,
    baseEqX: x,
    baseEqY: y,
    baseEqZ: z,
    velEqX: 0,
    velEqY: 0,
    velEqZ: 0,
    x,
    y,
    z,
    isNotable: NOTABLE_STAR_NAMES.has(r.name),
    isMainCatalogStar: true,
  }
}

// ─── The 10pc Sample v2 CSV Parser (Single Source of Truth) ──────────

interface The10pcRow {
  NB_OBJ: string
  NB_SYS: string
  SYSTEM_NAME: string
  OBJ_CAT: string
  OBJ_NAME: string
  RA: string
  DEC: string
  PARALLAX: string
  PARALLAX_ERROR: string
  PMRA: string
  PMDEC: string
  RV: string
  SP_TYPE: string
  G: string
  G_ESTIMATE: string
  GBP: string
  GRP: string
  V: string
  B: string
  EXOPLANET_COUNT: string
  COMMON_NAME: string
  SIMBAD_NAME: string
  GJ: string
  HD: string
  HIP: string
  COMMENT: string
  [key: string]: string
}

interface ParsedPlanet {
  systemId: string
  name: string
  rawObjName: string
}

const BAYER_PREFIX_MAP: Record<string, string> = {
  alf: 'Alpha',
  bet: 'Beta',
  gam: 'Gamma',
  del: 'Delta',
  eps: 'Epsilon',
  zet: 'Zeta',
  eta: 'Eta',
  tet: 'Theta',
  iot: 'Iota',
  kap: 'Kappa',
  lam: 'Lambda',
  'mu.': 'Mu',
  'nu.': 'Nu',
  ksi: 'Xi',
  omi: 'Omicron',
  'pi.': 'Pi',
  rho: 'Rho',
  sig: 'Sigma',
  tau: 'Tau',
  ups: 'Upsilon',
  phi: 'Phi',
  chi: 'Chi',
  chi01: 'Chi1',
  psi: 'Psi',
  ome: 'Omega',
}

function mapObjectCategory(cat: string): ObjectCategory {
  const clean = cat.trim().toUpperCase().replace(/\?$/, '')
  if (clean === 'WD') return 'white-dwarf'
  if (clean === 'BD') return 'brown-dwarf'
  if (clean === 'LM') return 'low-mass'
  return 'star'
}

/** Expand terse Bayer abbreviations (e.g. "alf PsA" → "Alpha PsA") when no canonical name exists. */
function cleanCatalogName(raw: string): string {
  const trimmed = raw.trim()
  const parts = trimmed.split(/\s+/)
  const first = parts[0]
  if (first && BAYER_PREFIX_MAP[first]) {
    return [BAYER_PREFIX_MAP[first], ...parts.slice(1)].join(' ')
  }
  return trimmed
}

/** Angular separation (arcseconds) between two equatorial positions. */
function angularSeparationArcsec(
  ra1Deg: number,
  dec1Deg: number,
  ra2Deg: number,
  dec2Deg: number,
): number {
  const r1 = (ra1Deg * Math.PI) / 180
  const d1 = (dec1Deg * Math.PI) / 180
  const r2 = (ra2Deg * Math.PI) / 180
  const d2 = (dec2Deg * Math.PI) / 180
  const cosAngle =
    Math.sin(d1) * Math.sin(d2) + Math.cos(d1) * Math.cos(d2) * Math.cos(r1 - r2)
  const rad = Math.acos(Math.max(-1, Math.min(1, cosAngle)))
  return rad * (180 / Math.PI) * 3600
}

function buildUniqueId(row: The10pcRow, usedIds: Set<string>): string {
  const preferred = (row.OBJ_NAME || row.SIMBAD_NAME || row.GJ || `10pc_${row.NB_OBJ}`)
    .trim()
    .replace(/\s+/g, '_')
  let id = preferred || `10pc_${row.NB_OBJ}`
  if (usedIds.has(id)) {
    id = `${id}_${row.NB_OBJ}`
  }
  usedIds.add(id)
  return id
}

function buildAliases(row: The10pcRow, displayName: string): string[] {
  const out: string[] = []
  const seen = new Set<string>([displayName.toLowerCase()])

  const add = (value: string | undefined): void => {
    const trimmed = (value ?? '').trim()
    if (!trimmed) return
    const key = trimmed.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    out.push(trimmed)
  }

  const objName = (row.OBJ_NAME || '').trim()
  const extras = EXTRA_STAR_ALIASES[objName]
  if (extras) {
    for (const alias of extras) add(alias)
  }

  add(row.COMMON_NAME)
  add(row.OBJ_NAME)
  add(cleanCatalogName(row.OBJ_NAME || ''))
  add(row.SIMBAD_NAME)
  add(row.GJ)
  add(row.HD)
  add(row.HIP)
  add(row.SYSTEM_NAME)

  return out
}

function chooseDisplayName(
  row: The10pcRow,
  commonNameCountsInSys: Map<string, number>,
): string {
  const objName = (row.OBJ_NAME || '').trim()
  const canonical = CANONICAL_STAR_NAMES[objName]
  if (canonical) return canonical

  const common = (row.COMMON_NAME || '').trim()
  if (common) {
    const dupCount = commonNameCountsInSys.get(common.toLowerCase()) ?? 0
    // If multiple stars in a system share COMMON_NAME (e.g. "Luhman 16"), prefer OBJ_NAME
    if (dupCount <= 1) {
      return common
    }
  }

  return cleanCatalogName(objName || row.SYSTEM_NAME || `10pc ${row.NB_OBJ}`)
}

function attachPlanetsToSystem(
  sysStars: StarData[],
  planets: ParsedPlanet[],
  rawObjNameById: Map<string, string>,
): void {
  if (sysStars.length === 0 || planets.length === 0) return

  // Sort brightest primary first as fallback host
  const sorted = [...sysStars].sort((a, b) => a.absMag - b.absMag)
  const primary = sorted[0]!

  for (const planet of planets) {
    const pLow = planet.rawObjName.toLowerCase()
    let host: StarData | undefined
    let bestMatchLen = 0

    for (const star of sysStars) {
      const objLow = (rawObjNameById.get(star.id) ?? '').toLowerCase()
      if (!objLow) continue
      if (pLow.startsWith(objLow) && objLow.length > bestMatchLen) {
        bestMatchLen = objLow.length
        host = star
      }
    }

    const target = host ?? primary
    if (!target.exoplanets.includes(planet.name)) {
      target.exoplanets.push(planet.name)
    }
    target.exoplanetCount = Math.max(target.exoplanetCount, target.exoplanets.length)
  }
}

function harmonizeSystemPositionsAndVelocities(sysStars: StarData[]): void {
  if (sysStars.length <= 1) return

  // 1. Tight-pair parallax harmonization so companions like Sirius A & B share
  //    the highest-precision distance for rendering (while preserving raw catalog values).
  const sortedByErr = [...sysStars].sort((a, b) => {
    const eA = a.parallaxError > 0 ? a.parallaxError : Infinity
    const eB = b.parallaxError > 0 ? b.parallaxError : Infinity
    return eA - eB
  })

  for (let i = 0; i < sysStars.length; i++) {
    const starA = sysStars[i]!
    for (let j = i + 1; j < sysStars.length; j++) {
      const starB = sysStars[j]!
      const sepArcsec = angularSeparationArcsec(starA.ra, starA.dec, starB.ra, starB.dec)
      const distDiff = Math.abs(starA.distance - starB.distance)
      if (sepArcsec < TIGHT_PAIR_ANGULAR_ARCSEC && distDiff < TIGHT_PAIR_MAX_DIST_DIFF_PC) {
        const ref = sortedByErr.find((s) => s.id === starA.id || s.id === starB.id) ?? starA
        const baseA = equatorialToCartesian(starA.ra, starA.dec, ref.distance)
        const baseB = equatorialToCartesian(starB.ra, starB.dec, ref.distance)
        starA.baseEqX = baseA.x
        starA.baseEqY = baseA.y
        starA.baseEqZ = baseA.z
        starB.baseEqX = baseB.x
        starB.baseEqY = baseB.y
        starB.baseEqZ = baseB.z
      }
    }
  }

  // 2. Shared barycentric system velocity so bound binaries stay coherent over ±50 kyr.
  const withRv = sysStars.filter((s) => s.hasRv)
  const velSource = withRv.length > 0 ? withRv : sysStars

  let weightSum = 0
  let vxSum = 0
  let vySum = 0
  let vzSum = 0

  for (const s of velSource) {
    // Favor brighter primary slightly (less affected by orbital jitter / higher S/N)
    const w = s.parallaxError > 0 ? 1 / Math.min(20, Math.max(0.05, s.parallaxError)) : 1
    vxSum += s.velEqX * w
    vySum += s.velEqY * w
    vzSum += s.velEqZ * w
    weightSum += w
  }

  if (weightSum > 0) {
    const vx = vxSum / weightSum
    const vy = vySum / weightSum
    const vz = vzSum / weightSum
    for (const s of sysStars) {
      s.velEqX = vx
      s.velEqY = vy
      s.velEqZ = vz
    }
  }
}

/**
 * Pure CSV text parser for The10pcSample_v2.csv (usable in both browser and Node tests).
 */
export function parse10pcCsv(text: string): StarData[] {
  const rows = csvParse(text) as unknown as The10pcRow[]

  if (!rows.length || !('OBJ_CAT' in rows[0]!) || !('RA' in rows[0]!)) {
    throw new Error('Invalid 10pc CSV: missing expected columns (OBJ_CAT, RA, etc.)')
  }

  const planetsBySys = new Map<string, ParsedPlanet[]>()
  const commonCountsBySys = new Map<string, Map<string, number>>()

  for (const row of rows) {
    const sysId = (row.NB_SYS || '').trim()
    if (row.OBJ_CAT === 'Planet') {
      const pName = (row.OBJ_NAME || row.COMMON_NAME || '').trim()
      if (sysId && pName) {
        let list = planetsBySys.get(sysId)
        if (!list) {
          list = []
          planetsBySys.set(sysId, list)
        }
        list.push({ systemId: sysId, name: pName, rawObjName: (row.OBJ_NAME || '').trim() })
      }
      continue
    }

    const common = (row.COMMON_NAME || '').trim().toLowerCase()
    if (common && sysId) {
      let map = commonCountsBySys.get(sysId)
      if (!map) {
        map = new Map()
        commonCountsBySys.set(sysId, map)
      }
      map.set(common, (map.get(common) ?? 0) + 1)
    }
  }

  const stars: StarData[] = []
  const starsBySys = new Map<string, StarData[]>()
  const rawObjNameById = new Map<string, string>()
  const usedIds = new Set<string>()

  for (const row of rows) {
    if (row.OBJ_CAT === 'Planet') continue

    const ra = parseFloat(row.RA)
    const dec = parseFloat(row.DEC)
    const parallax = parseFloat(row.PARALLAX)

    if (
      !Number.isFinite(ra) ||
      !Number.isFinite(dec) ||
      !Number.isFinite(parallax) ||
      parallax <= 0
    ) {
      continue
    }

    const distance = parallaxToDistance(parallax)
    if (distance > MAX_CATALOG_DISTANCE_PC) continue

    const sysId = (row.NB_SYS || row.NB_OBJ || '').trim()
    const counts = commonCountsBySys.get(sysId) ?? new Map<string, number>()
    const name = chooseDisplayName(row, counts)
    if (!name) continue

    const vMag = parseFloat(row.V)
    const gMag = parseFloat(row.G)
    const gEst = parseFloat(row.G_ESTIMATE)
    const appMag = Number.isFinite(vMag)
      ? vMag
      : Number.isFinite(gMag)
        ? gMag
        : Number.isFinite(gEst)
          ? gEst
          : 15

    const absMag = absoluteMagnitude(appMag, parallax)
    const spectralType = (row.SP_TYPE || 'M').trim()
    const objectCategory = mapObjectCategory(row.OBJ_CAT || '')

    const bMag = parseFloat(row.B)
    const gbp = parseFloat(row.GBP)
    const grp = parseFloat(row.GRP)
    let bv: number
    if (Number.isFinite(bMag) && Number.isFinite(vMag)) {
      bv = bMag - vMag
    } else if (Number.isFinite(gbp) && Number.isFinite(grp) && objectCategory !== 'white-dwarf') {
      bv = (gbp - grp) * 0.52 + 0.06
    } else {
      bv = spectralToBv(spectralType)
    }

    const temperature = bvToTemperature(bv)
    const luminosity = solarLuminosity(absMag)
    const { x, y, z } = equatorialToCartesian(ra, dec, distance)

    const parallaxError = parseFloat(row.PARALLAX_ERROR)
    const pmRa = parseFloat(row.PMRA)
    const pmDec = parseFloat(row.PMDEC)
    const rvRaw = parseFloat(row.RV)
    const hasRv = Number.isFinite(rvRaw)
    const vel = computeEquatorialVelocity(
      ra,
      dec,
      distance,
      Number.isFinite(pmRa) ? pmRa : 0,
      Number.isFinite(pmDec) ? pmDec : 0,
      hasRv ? rvRaw : 0,
    )

    const exoCountParsed = parseInt(row.EXOPLANET_COUNT, 10)
    const id = buildUniqueId(row, usedIds)
    const objName = (row.OBJ_NAME || '').trim()
    rawObjNameById.set(id, objName)

    const isNotable = NOTABLE_STAR_NAMES.has(name)

    const rawComment = (row.COMMENT || '').trim()
    const comment = rawComment === '...' || rawComment === '…' ? '' : rawComment

    const star: StarData = {
      id,
      name,
      aliases: buildAliases(row, name),
      objectCategory,
      systemId: sysId,
      systemName: (row.SYSTEM_NAME || name).trim(),
      siblingIds: [id],
      exoplanets: [],
      exoplanetCount: Number.isFinite(exoCountParsed) && exoCountParsed > 0 ? exoCountParsed : 0,
      comment,
      ra,
      dec,
      parallax,
      parallaxError: Number.isFinite(parallaxError) ? parallaxError : 0,
      distance,
      pmRa: Number.isFinite(pmRa) ? pmRa : 0,
      pmDec: Number.isFinite(pmDec) ? pmDec : 0,
      rv: hasRv ? rvRaw : 0,
      hasRv,
      appMag,
      absMag,
      bv,
      luminosity,
      spectralType,
      temperature,
      trueEqX: x,
      trueEqY: y,
      trueEqZ: z,
      baseEqX: x,
      baseEqY: y,
      baseEqZ: z,
      velEqX: vel.vx,
      velEqY: vel.vy,
      velEqZ: vel.vz,
      x,
      y,
      z,
      isNotable,
      isMainCatalogStar: false,
    }

    stars.push(star)
    let group = starsBySys.get(sysId)
    if (!group) {
      group = []
      starsBySys.set(sysId, group)
    }
    group.push(star)
  }

  for (const [sysId, sysStars] of starsBySys) {
    const siblingIds = sysStars.map((s) => s.id)
    for (const star of sysStars) {
      star.siblingIds = siblingIds
    }

    const planets = planetsBySys.get(sysId)
    if (planets) {
      attachPlanetsToSystem(sysStars, planets, rawObjNameById)
    }

    harmonizeSystemPositionsAndVelocities(sysStars)

    for (const star of sysStars) {
      star.isMainCatalogStar =
        star.isNotable ||
        star.absMag < 10.5 ||
        star.exoplanets.length > 0 ||
        star.objectCategory === 'star' ||
        star.objectCategory === 'white-dwarf'
    }
  }

  return stars
}

/** Load The10pcSample_v2.csv — the unified single-source catalog. */
async function load10pcCatalog(url: string): Promise<StarData[]> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed to load 10pc catalog from ${url}: ${response.status} ${response.statusText}`)
  }
  const text = await response.text()
  return parse10pcCsv(text)
}

/** Legacy curated JSON catalog (kept for API compatibility). */
export const DEFAULT_CATALOG: CatalogSource = {
  url: '/data/catalog-10pc.json',
  format: 'json',
}

/** Full 10pc sample catalog — primary single source of truth. */
export const FULL_CATALOG: CatalogSource = {
  url: '/The10pcSample_v2.csv',
  format: 'the10pc',
}
