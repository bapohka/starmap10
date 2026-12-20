import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  DEFAULT_STAR_SCALE,
  PC_TO_LY,
  SPECTRAL_CLASSES,
  TIME_MAX_YEARS,
  TIME_MIN_YEARS,
  type CoordinateFrame,
  type GuidedTour,
  type LabelsMode,
} from '../config'
import { getTruePositionAtTime, trueDistanceBetween } from '../math'
import type { CameraTelemetry, SearchResult, StarData } from '../types/star'

export interface Measurement {
  starA: StarData
  starB: StarData
  distancePc: number
  distanceLy: number
}

export interface FilterState {
  maxDistance: number
  minMagnitude: number
  maxMagnitude: number
  spectralClasses: Set<string>
  onlyExoplanetHosts: boolean
  onlyMultiStar: boolean
}

const ALL_SPECTRAL = new Set<string>([...SPECTRAL_CLASSES, 'W'])

/** Viewport width (px) below which the UI uses mobile layouts. */
export const MOBILE_BREAKPOINT = 768

function isMobileViewport(): boolean {
  return typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT
}

const DEFAULT_TELEMETRY: CameraTelemetry = {
  x: 10.5,
  y: -12.5,
  z: 7.5,
  distance: 17.9,
  targetDistance: 17.9,
  axisX: [1, 0, 0],
  axisY: [0, 1, 0],
  axisZ: [0, 0, 1],
  scaleBarPx: 80,
  scaleBarPc: 1,
}

export const useStarStore = defineStore('stars', () => {
  const catalog = ref<StarData[]>([])
  const selectedStar = ref<StarData | null>(null)
  const hoveredStar = ref<StarData | null>(null)
  const activeTourId = ref<string | null>(null)

  const measurementAnchor = ref<StarData | null>(null)
  const measurement = ref<Measurement | null>(null)
  const isMeasuring = computed(() => measurementAnchor.value !== null)

  // Single-source catalog view toggle (matches visible count 1:1 with StarRenderer!)
  const showFullCatalog = ref(!isMobileViewport())
  const labelsMode = ref<LabelsMode>('smart')
  const coordinateFrame = ref<CoordinateFrame>('equatorial')

  // Visual tuning (enlarged default stars + separated close binaries ON by default)
  const starScale = ref(DEFAULT_STAR_SCALE)
  const separateBinaries = ref(true)
  const showDropLines = ref(false)
  const showVelocityTrails = ref(false)

  // Time Machine
  const timeYears = ref(0)
  const isPlayingTime = ref(false)

  // Live telemetry from SceneManager's single render loop
  const cameraTelemetry = ref<CameraTelemetry>({ ...DEFAULT_TELEMETRY })

  const filters = ref<FilterState>({
    maxDistance: 10,
    minMagnitude: -2,
    maxMagnitude: 28,
    spectralClasses: new Set(ALL_SPECTRAL),
    onlyExoplanetHosts: false,
    onlyMultiStar: false,
  })

  /** Catalog indexed by ID for quick sibling lookups. */
  const starById = computed(() => {
    const map = new Map<string, StarData>()
    for (const s of catalog.value) map.set(s.id, s)
    return map
  })

  const visibleCatalogBase = computed(() => {
    if (showFullCatalog.value) return catalog.value
    return catalog.value.filter((s) => s.isMainCatalogStar)
  })

  const filteredCatalog = computed(() => {
    const f = filters.value
    const t = timeYears.value
    return visibleCatalogBase.value.filter((s) => {
      const dist = t === 0 ? s.distance : getTruePositionAtTime(s, t, 'equatorial').distancePc
      if (dist > f.maxDistance) return false
      if (s.absMag < f.minMagnitude || s.absMag > f.maxMagnitude) return false
      if (f.onlyExoplanetHosts && s.exoplanets.length === 0 && s.exoplanetCount === 0) return false
      if (f.onlyMultiStar && s.siblingIds.length <= 1) return false
      const cls = s.spectralType.charAt(0).toUpperCase()
      // Treat unknown letters safely if the default class set is active
      if (ALL_SPECTRAL.has(cls) && !f.spectralClasses.has(cls)) return false
      return true
    })
  })

  const hasActiveFilters = computed(() => {
    const f = filters.value
    return (
      activeTourId.value !== null ||
      f.maxDistance < 10 ||
      f.minMagnitude > -2 ||
      f.maxMagnitude < 28 ||
      f.spectralClasses.size < ALL_SPECTRAL.size ||
      f.onlyExoplanetHosts ||
      f.onlyMultiStar
    )
  })

  const stats = computed(() => {
    let mainStars = 0
    let exoplanetSystems = 0
    const sysSeen = new Set<string>()
    for (const s of catalog.value) {
      if (s.isMainCatalogStar) mainStars++
      if (!sysSeen.has(s.systemId)) {
        sysSeen.add(s.systemId)
        if (s.exoplanets.length > 0) exoplanetSystems++
      }
    }
    return {
      total: catalog.value.length,
      visible: filteredCatalog.value.length,
      mainStars,
      systemCount: sysSeen.size,
      exoplanetSystems,
    }
  })

  function setCatalog(stars: StarData[]): void {
    catalog.value = stars
  }

  function getSiblings(star: StarData): StarData[] {
    const map = starById.value
    return star.siblingIds
      .map((id) => map.get(id))
      .filter((s): s is StarData => Boolean(s))
      .sort((a, b) => a.absMag - b.absMag)
  }

  function selectStar(star: StarData | null): void {
    selectedStar.value = star
  }

  function hoverStar(star: StarData | null): void {
    hoveredStar.value = star
  }

  function ensureStarVisible(star: StarData): void {
    if (star.id === 'Sun') return
    if (!showFullCatalog.value && !star.isMainCatalogStar) {
      showFullCatalog.value = true
    }
    const f = filters.value
    const nextClasses = new Set(f.spectralClasses)
    const cls = star.spectralType.charAt(0).toUpperCase()
    if (ALL_SPECTRAL.has(cls)) nextClasses.add(cls)
    filters.value = {
      maxDistance: Math.max(f.maxDistance, Math.min(10, Math.ceil(star.distance * 10) / 10)),
      minMagnitude: Math.min(f.minMagnitude, Math.floor(star.absMag)),
      maxMagnitude: Math.max(f.maxMagnitude, Math.ceil(star.absMag)),
      spectralClasses: nextClasses,
      onlyExoplanetHosts: f.onlyExoplanetHosts && star.exoplanets.length > 0,
      onlyMultiStar: f.onlyMultiStar && star.siblingIds.length > 1,
    }
  }

  function startMeasurement(star: StarData): void {
    measurementAnchor.value = star
    measurement.value = null
  }

  function completeMeasurement(starA: StarData, starB: StarData): void {
    const distancePc = trueDistanceBetween(starA, starB, timeYears.value)
    measurement.value = {
      starA,
      starB,
      distancePc,
      distanceLy: distancePc * PC_TO_LY,
    }
    measurementAnchor.value = null
  }

  function clearMeasurement(): void {
    measurementAnchor.value = null
    measurement.value = null
  }

  function setMaxDistance(d: number): void {
    filters.value = { ...filters.value, maxDistance: d }
    activeTourId.value = null
  }

  function setMagnitudeRange(min: number, max: number): void {
    filters.value = { ...filters.value, minMagnitude: min, maxMagnitude: max }
    activeTourId.value = null
  }

  function toggleSpectralClass(cls: string): void {
    const next = new Set(filters.value.spectralClasses)
    if (next.has(cls)) {
      next.delete(cls)
    } else {
      next.add(cls)
    }
    filters.value = { ...filters.value, spectralClasses: next }
    activeTourId.value = null
  }

  function toggleOnlyExoplanetHosts(): void {
    filters.value = { ...filters.value, onlyExoplanetHosts: !filters.value.onlyExoplanetHosts }
    activeTourId.value = null
  }

  function toggleOnlyMultiStar(): void {
    filters.value = { ...filters.value, onlyMultiStar: !filters.value.onlyMultiStar }
    activeTourId.value = null
  }

  function enableAllSpectralClasses(): void {
    filters.value = { ...filters.value, spectralClasses: new Set(ALL_SPECTRAL) }
    activeTourId.value = null
  }

  function resetFilters(): void {
    filters.value = {
      maxDistance: 10,
      minMagnitude: -2,
      maxMagnitude: 28,
      spectralClasses: new Set(ALL_SPECTRAL),
      onlyExoplanetHosts: false,
      onlyMultiStar: false,
    }
    activeTourId.value = null
  }

  function clearActiveTour(): void {
    activeTourId.value = null
    isPlayingTime.value = false
    setTimeYears(0)
    showVelocityTrails.value = false
    coordinateFrame.value = 'equatorial'
    resetFilters()
  }

  function setTimeYears(years: number): void {
    timeYears.value = Math.max(TIME_MIN_YEARS, Math.min(TIME_MAX_YEARS, Math.round(years)))
    // Keep live measurement distance synced with epoch
    if (measurement.value) {
      const d = trueDistanceBetween(measurement.value.starA, measurement.value.starB, timeYears.value)
      measurement.value = {
        ...measurement.value,
        distancePc: d,
        distanceLy: d * PC_TO_LY,
      }
    }
  }

  function setPlayingTime(playing: boolean): void {
    isPlayingTime.value = playing
  }

  function setCoordinateFrame(frame: CoordinateFrame): void {
    coordinateFrame.value = frame
  }

  function setLabelsMode(mode: LabelsMode): void {
    labelsMode.value = mode
  }

  function setStarScale(scale: number): void {
    starScale.value = Math.max(0.5, Math.min(2.5, scale))
  }

  function setSeparateBinaries(v: boolean): void {
    separateBinaries.value = v
  }

  function setShowDropLines(v: boolean): void {
    showDropLines.value = v
  }

  function setShowVelocityTrails(v: boolean): void {
    showVelocityTrails.value = v
  }

  function setShowFullCatalog(v: boolean): void {
    showFullCatalog.value = v
  }

  function setCameraTelemetry(telemetry: CameraTelemetry): void {
    cameraTelemetry.value = telemetry
  }

  /** Apply a guided tour preset consistently across filters, frame, and time. */
  function applyTour(tour: GuidedTour): void {
    isPlayingTime.value = false
    activeTourId.value = tour.id
    if (tour.frame) coordinateFrame.value = tour.frame
    if (tour.timeYears !== undefined) setTimeYears(tour.timeYears)
    if (tour.showFullCatalog !== undefined) showFullCatalog.value = tour.showFullCatalog
    if (tour.showDropLines !== undefined) showDropLines.value = tour.showDropLines
    if (tour.showVelocityTrails !== undefined) showVelocityTrails.value = tour.showVelocityTrails

    filters.value = {
      maxDistance: tour.maxDistance ?? 10,
      minMagnitude: -2,
      maxMagnitude: 28,
      spectralClasses: new Set(ALL_SPECTRAL),
      onlyExoplanetHosts: Boolean(tour.onlyExoplanets),
      onlyMultiStar: Boolean(tour.onlyMultiStar),
    }
  }

  /** Search canonical names AND aliases with relevance ranking. */
  function searchStars(query: string): SearchResult[] {
    const q = query.trim().toLowerCase()
    if (!q) return []

    const ranked: Array<{ score: number; result: SearchResult }> = []
    for (const star of catalog.value) {
      const nameLow = star.name.toLowerCase()
      if (nameLow === q) {
        ranked.push({ score: 0, result: { star } })
        continue
      }
      if (nameLow.startsWith(q)) {
        ranked.push({ score: 1, result: { star } })
        continue
      }
      const exactAlias = star.aliases.find((a) => a.toLowerCase() === q)
      if (exactAlias) {
        ranked.push({ score: 2, result: { star, matchedAlias: exactAlias } })
        continue
      }
      const prefixAlias = star.aliases.find((a) => a.toLowerCase().startsWith(q))
      if (prefixAlias) {
        ranked.push({ score: 3, result: { star, matchedAlias: prefixAlias } })
        continue
      }
      if (nameLow.includes(q)) {
        ranked.push({ score: 4, result: { star } })
        continue
      }
      const subAlias = star.aliases.find((a) => a.toLowerCase().includes(q))
      if (subAlias) {
        ranked.push({ score: 5, result: { star, matchedAlias: subAlias } })
      }
    }

    ranked.sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score
      return a.result.star.distance - b.result.star.distance
    })
    return ranked.map((r) => r.result)
  }

  function findByName(query: string): StarData[] {
    return searchStars(query).map((r) => r.star)
  }

  return {
    catalog,
    selectedStar,
    hoveredStar,
    activeTourId,
    measurementAnchor,
    measurement,
    isMeasuring,
    showFullCatalog,
    labelsMode,
    coordinateFrame,
    starScale,
    separateBinaries,
    showDropLines,
    showVelocityTrails,
    timeYears,
    isPlayingTime,
    cameraTelemetry,
    filters,
    hasActiveFilters,
    filteredCatalog,
    stats,
    setCatalog,
    getSiblings,
    selectStar,
    hoverStar,
    ensureStarVisible,
    startMeasurement,
    completeMeasurement,
    clearMeasurement,
    setMaxDistance,
    setMagnitudeRange,
    toggleSpectralClass,
    enableAllSpectralClasses,
    toggleOnlyExoplanetHosts,
    toggleOnlyMultiStar,
    resetFilters,
    clearActiveTour,
    setTimeYears,
    setPlayingTime,
    setCoordinateFrame,
    setLabelsMode,
    setStarScale,
    setSeparateBinaries,
    setShowDropLines,
    setShowVelocityTrails,
    setShowFullCatalog,
    setCameraTelemetry,
    applyTour,
    searchStars,
    findByName,
  }
})
