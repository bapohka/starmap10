import {
  BINARY_SEP_PADDING_PC,
  BINARY_SEP_RADIUS_FACTOR,
  EQ_TO_GAL_MATRIX,
  KM_S_TO_PC_YR,
  MAS_YR_TO_RAD_YR,
  type CoordinateFrame,
} from '../config'
import { visualRadius } from './astronomy'
import type { BinaryLink, StarData } from '../types/star'

export interface LayoutOptions {
  timeYears: number
  frame: CoordinateFrame
  starScale: number
  separateBinaries: boolean
}

const GOLDEN_ANGLE = 2.399963229728653

/**
 * Convert equatorial proper motion (mas/yr) and radial velocity (km/s)
 * into a 3D Cartesian velocity vector (pc/yr) in the Equatorial frame.
 */
export function computeEquatorialVelocity(
  raDeg: number,
  decDeg: number,
  distancePc: number,
  pmRaMasYr: number,
  pmDecMasYr: number,
  rvKmS: number,
): { vx: number; vy: number; vz: number } {
  if (!Number.isFinite(distancePc) || distancePc <= 0) {
    return { vx: 0, vy: 0, vz: 0 }
  }

  const ra = (raDeg * Math.PI) / 180
  const dec = (decDeg * Math.PI) / 180
  const cosRa = Math.cos(ra)
  const sinRa = Math.sin(ra)
  const cosDec = Math.cos(dec)
  const sinDec = Math.sin(dec)

  const vRad = Number.isFinite(rvKmS) ? rvKmS * KM_S_TO_PC_YR : 0
  const vAlpha = Number.isFinite(pmRaMasYr) ? distancePc * pmRaMasYr * MAS_YR_TO_RAD_YR : 0
  const vDelta = Number.isFinite(pmDecMasYr) ? distancePc * pmDecMasYr * MAS_YR_TO_RAD_YR : 0

  // Unit vectors: e_r (radial), e_alpha (East/increasing RA), e_delta (North/increasing Dec)
  const vx = vRad * cosDec * cosRa - vAlpha * sinRa - vDelta * sinDec * cosRa
  const vy = vRad * cosDec * sinRa + vAlpha * cosRa - vDelta * sinDec * sinRa
  const vz = vRad * sinDec + vDelta * cosDec

  return { vx, vy, vz }
}

/** Rotate an ICRS Equatorial Cartesian vector into Galactic Cartesian coordinates. */
export function equatorialToGalactic(
  x: number,
  y: number,
  z: number,
): { x: number; y: number; z: number } {
  const m0 = EQ_TO_GAL_MATRIX[0]
  const m1 = EQ_TO_GAL_MATRIX[1]
  const m2 = EQ_TO_GAL_MATRIX[2]
  return {
    x: m0[0] * x + m0[1] * y + m0[2] * z,
    y: m1[0] * x + m1[1] * y + m1[2] * z,
    z: m2[0] * x + m2[1] * y + m2[2] * z,
  }
}

/** Convert Galactic Cartesian coordinates into Galactic longitude/latitude (degrees). */
export function galacticToSpherical(
  gx: number,
  gy: number,
  gz: number,
): { lDeg: number; bDeg: number } {
  const r = Math.sqrt(gx * gx + gy * gy + gz * gz)
  if (r <= 1e-9) return { lDeg: 0, bDeg: 0 }
  let lDeg = (Math.atan2(gy, gx) * 180) / Math.PI
  if (lDeg < 0) lDeg += 360
  const bDeg = (Math.asin(Math.max(-1, Math.min(1, gz / r))) * 180) / Math.PI
  return { lDeg, bDeg }
}

/**
 * Compute exact (non-separated) astrophysical position of a star at a given time offset.
 */
export function getTruePositionAtTime(
  star: StarData,
  timeYears: number,
  frame: CoordinateFrame,
): { x: number; y: number; z: number; distancePc: number } {
  const ex = star.trueEqX + star.velEqX * timeYears
  const ey = star.trueEqY + star.velEqY * timeYears
  const ez = star.trueEqZ + star.velEqZ * timeYears
  const distancePc = Math.sqrt(ex * ex + ey * ey + ez * ez)

  if (frame === 'galactic') {
    const g = equatorialToGalactic(ex, ey, ez)
    return { x: g.x, y: g.y, z: g.z, distancePc }
  }
  return { x: ex, y: ey, z: ez, distancePc }
}

/**
 * Compute exact astrophysical distance (pc) between two stars at a given time offset.
 */
export function trueDistanceBetween(starA: StarData, starB: StarData, timeYears: number): number {
  const dx =
    starB.trueEqX + starB.velEqX * timeYears - (starA.trueEqX + starA.velEqX * timeYears)
  const dy =
    starB.trueEqY + starB.velEqY * timeYears - (starA.trueEqY + starA.velEqY * timeYears)
  const dz =
    starB.trueEqZ + starB.velEqZ * timeYears - (starA.trueEqZ + starA.velEqZ * timeYears)
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}

/** Compute an orthonormal basis (u, v) on the plane perpendicular to the line of sight. */
function tangentBasis(
  ox: number,
  oy: number,
  oz: number,
): { ux: number; uy: number; uz: number; vx: number; vy: number; vz: number } {
  const r = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1
  const nx = ox / r
  const ny = oy / r
  const nz = oz / r

  // Pick a non-collinear reference axis
  const rx = Math.abs(nz) < 0.9 ? 0 : 1
  const ry = 0
  const rz = Math.abs(nz) < 0.9 ? 1 : 0

  // u = normalize(ref × n)
  let ux = ry * nz - rz * ny
  let uy = rz * nx - rx * nz
  let uz = rx * ny - ry * nx
  const uLen = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1
  ux /= uLen
  uy /= uLen
  uz /= uLen

  // v = n × u
  const vx = ny * uz - nz * uy
  const vy = nz * ux - nx * uz
  const vz = nx * uy - ny * ux

  return { ux, uy, uz, vx, vy, vz }
}

/**
 * Update star.x, star.y, star.z in-place for the active coordinate frame,
 * time offset, star scale, and optional close-binary visual separation.
 * Returns tether link segments connecting separated companion stars.
 */
export function updateStarPositions(
  stars: StarData[],
  options: LayoutOptions,
): BinaryLink[] {
  const { timeYears, frame, starScale, separateBinaries } = options
  const m0 = EQ_TO_GAL_MATRIX[0]
  const m1 = EQ_TO_GAL_MATRIX[1]
  const m2 = EQ_TO_GAL_MATRIX[2]

  const systems = new Map<string, StarData[]>()

  for (const star of stars) {
    const ex = star.baseEqX + star.velEqX * timeYears
    const ey = star.baseEqY + star.velEqY * timeYears
    const ez = star.baseEqZ + star.velEqZ * timeYears

    if (frame === 'galactic') {
      star.x = m0[0] * ex + m0[1] * ey + m0[2] * ez
      star.y = m1[0] * ex + m1[1] * ey + m1[2] * ez
      star.z = m2[0] * ex + m2[1] * ey + m2[2] * ez
    } else {
      star.x = ex
      star.y = ey
      star.z = ez
    }

    if (star.siblingIds.length > 1) {
      let group = systems.get(star.systemId)
      if (!group) {
        group = []
        systems.set(star.systemId, group)
      }
      group.push(star)
    }
  }

  const links: BinaryLink[] = []
  if (!separateBinaries) return links

  for (const [systemId, group] of systems) {
    if (group.length < 2) continue

    // Brightest primary first so companions step cleanly aside around it
    group.sort((a, b) => a.absMag - b.absMag)
    const primary = group[0]!
    const basis = tangentBasis(primary.x, primary.y, primary.z)

    // Relax pairwise overlaps across 3 iterations for triple/quadruple systems
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < group.length; i++) {
        const starA = group[i]!
        const rA = visualRadius(starA.absMag, starScale)
        for (let j = i + 1; j < group.length; j++) {
          const starB = group[j]!
          const rB = visualRadius(starB.absMag, starScale)
          const minSep = (rA + rB) * BINARY_SEP_RADIUS_FACTOR + BINARY_SEP_PADDING_PC * starScale

          const dx = starB.x - starA.x
          const dy = starB.y - starA.y
          const dz = starB.z - starA.z
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)

          if (dist >= minSep) continue

          // Project offset onto the tangent plane so binaries stand side-by-side from the Sun
          const projU = dx * basis.ux + dy * basis.uy + dz * basis.uz
          const projV = dx * basis.vx + dy * basis.vy + dz * basis.vz
          const projLen = Math.sqrt(projU * projU + projV * projV)

          let dirX: number
          let dirY: number
          let dirZ: number
          if (projLen > 1e-4) {
            dirX = (projU * basis.ux + projV * basis.vx) / projLen
            dirY = (projU * basis.uy + projV * basis.vy) / projLen
            dirZ = (projU * basis.uz + projV * basis.vz) / projLen
          } else {
            // Identical sky coordinates (e.g. eps Ind Ba/Bb): deterministic golden-angle split
            const angle = (j + i * 0.5) * GOLDEN_ANGLE
            const ca = Math.cos(angle)
            const sa = Math.sin(angle)
            dirX = ca * basis.ux + sa * basis.vx
            dirY = ca * basis.uy + sa * basis.vy
            dirZ = ca * basis.uz + sa * basis.vz
          }

          const push = minSep - dist
          // Primary moves slightly (0.2), companion moves further (0.8) so primary stays on true line
          const wA = i === 0 ? 0.2 : 0.45
          const wB = 1 - wA
          starA.x -= dirX * push * wA
          starA.y -= dirY * push * wA
          starA.z -= dirZ * push * wA
          starB.x += dirX * push * wB
          starB.y += dirY * push * wB
          starB.z += dirZ * push * wB
        }
      }
    }

    // Build tether links connecting close companions (< 0.9 pc apart) to their nearest brighter sibling
    for (let j = 1; j < group.length; j++) {
      const comp = group[j]!
      let nearest = primary
      let nearestDist = Infinity
      for (let i = 0; i < j; i++) {
        const cand = group[i]!
        const dx = comp.x - cand.x
        const dy = comp.y - cand.y
        const dz = comp.z - cand.z
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (d < nearestDist) {
          nearestDist = d
          nearest = cand
        }
      }
      if (nearestDist < 1.2) {
        const rNearest = visualRadius(nearest.absMag, starScale)
        const rComp = visualRadius(comp.absMag, starScale)
        if (nearestDist > (rNearest + rComp) * 1.25) {
          const dx = comp.x - nearest.x
          const dy = comp.y - nearest.y
          const dz = comp.z - nearest.z
          const invLen = 1 / nearestDist
          const ux = dx * invLen
          const uy = dy * invLen
          const uz = dz * invLen
          const padA = rNearest * 1.12
          const padB = rComp * 1.12
          links.push({
            systemId,
            starAId: nearest.id,
            starBId: comp.id,
            ax: nearest.x + ux * padA,
            ay: nearest.y + uy * padA,
            az: nearest.z + uz * padA,
            bx: comp.x - ux * padB,
            by: comp.y - uy * padB,
            bz: comp.z - uz * padB,
          })
        }
      }
    }
  }

  return links
}

/** Total 3D space speed (km/s) computed from equatorial velocity vector (pc/yr). */
export function spaceSpeedKmS(star: StarData): number {
  const pcYr = Math.sqrt(
    star.velEqX * star.velEqX + star.velEqY * star.velEqY + star.velEqZ * star.velEqZ,
  )
  return pcYr / KM_S_TO_PC_YR
}
