/** Shared TypeScript interfaces and union types for StarMap10. */

export type ObjectCategory = 'star' | 'low-mass' | 'brown-dwarf' | 'white-dwarf'

export interface StarData {
  id: string
  name: string
  aliases: string[]
  objectCategory: ObjectCategory
  systemId: string
  systemName: string
  siblingIds: string[]
  exoplanets: string[]
  exoplanetCount: number
  comment: string

  ra: number            // Right Ascension (degrees, J2016/J2000)
  dec: number           // Declination (degrees)
  parallax: number      // mas (raw catalog value)
  parallaxError: number // mas
  distance: number      // parsecs (raw catalog distance 1000 / parallax)

  pmRa: number          // Proper motion RA*cos(dec) (mas/yr)
  pmDec: number         // Proper motion Dec (mas/yr)
  rv: number            // Radial velocity (km/s)
  hasRv: boolean        // True when RV came from catalog

  appMag: number        // apparent magnitude (V or G band)
  absMag: number        // absolute magnitude
  bv: number            // B-V color index
  luminosity: number    // L/L☉
  spectralType: string
  temperature: number   // effective temperature (K)

  /** Exact J2016 Equatorial Cartesian coordinates (pc). */
  trueEqX: number
  trueEqY: number
  trueEqZ: number

  /** Harmonized base Equatorial position (pc) used for tight-pair layout. */
  baseEqX: number
  baseEqY: number
  baseEqZ: number

  /** System-harmonized 3D velocity vector (pc/yr) in Equatorial frame. */
  velEqX: number
  velEqY: number
  velEqZ: number

  /** Active rendered 3D coordinates (frame + time + optional binary separation). */
  x: number
  y: number
  z: number

  isNotable: boolean
  isMainCatalogStar: boolean
}

export interface BinaryLink {
  systemId: string
  starAId: string
  starBId: string
  ax: number
  ay: number
  az: number
  bx: number
  by: number
  bz: number
}

export interface SearchResult {
  star: StarData
  matchedAlias?: string
}

export interface CameraTelemetry {
  x: number
  y: number
  z: number
  distance: number
  targetDistance: number
  /** Basis vectors of world axes projected into screen-right/screen-up NDC space. */
  axisX: [number, number, number]
  axisY: [number, number, number]
  axisZ: [number, number, number]
  /** Dynamic focal-plane scale bar in pixels + label. */
  scaleBarPx: number
  scaleBarPc: number
}
