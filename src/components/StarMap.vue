<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { FULL_CATALOG, loadCatalog } from '../api'
import { TIME_MAX_YEARS, TIME_MIN_YEARS, type CameraPreset, type GuidedTour } from '../config'
import { SceneManager, SUN_STAR_DATA } from '../engine'
import { useStarStore } from '../stores/starStore'
import type { StarData } from '../types/star'

const store = useStarStore()
const containerRef = ref<HTMLDivElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const overlayCanvasRef = ref<HTMLCanvasElement | null>(null)

const loadError = ref<string | null>(null)
let sceneManager: SceneManager | null = null
let playRafId: number | null = null
let lastPlayTs = 0

function updateHash(star: StarData | null): void {
  if (typeof window === 'undefined') return
  if (!star) {
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    return
  }
  const encoded = encodeURIComponent(star.id)
  history.replaceState(null, '', `#star=${encoded}`)
}

function resolveInitialHashStar(): void {
  if (typeof window === 'undefined') return
  const hash = window.location.hash
  if (!hash.startsWith('#star=')) return
  const target = decodeURIComponent(hash.slice('#star='.length)).trim()
  if (!target) return
  if (target.toLowerCase() === 'sun') {
    focusStar(SUN_STAR_DATA)
    return
  }
  const byId = store.catalog.find((s) => s.id.toLowerCase() === target.toLowerCase())
  const star = byId ?? store.searchStars(target)[0]?.star
  if (star) focusStar(star)
}

function syncLayoutToScene(): void {
  if (!sceneManager) return
  sceneManager.updateLayout({
    timeYears: store.timeYears,
    frame: store.coordinateFrame,
    starScale: store.starScale,
    separateBinaries: store.separateBinaries,
  })
}

function focusStar(star: StarData): void {
  if (!sceneManager) return
  if (star.id !== 'Sun') {
    store.ensureStarVisible(star)
    sceneManager.setVisibleStars(store.filteredCatalog)
  }
  store.selectStar(star)
  sceneManager.interaction.select(star)
  sceneManager.flyToStar(star)
  updateHash(star)
}

function flyToStar(query: string): void {
  if (!sceneManager) return
  const q = query.trim().toLowerCase()
  if (q === 'sun' || q === 'sol') {
    focusStar(SUN_STAR_DATA)
    return
  }
  const match = store.searchStars(query)[0]?.star
  if (match) focusStar(match)
}

function flyToPresetView(preset: CameraPreset): void {
  sceneManager?.flyToPresetView(preset)
}

function startMeasureFrom(star: StarData): void {
  sceneManager?.interaction.startMeasure(star)
  store.startMeasurement(star)
}

function clearMeasurement(): void {
  sceneManager?.interaction.clearMeasure()
  store.clearMeasurement()
}

function clearSelection(): void {
  sceneManager?.interaction.select(null)
  store.selectStar(null)
  updateHash(null)
}

function applyTour(tour: GuidedTour): void {
  // Clicking the active tour toggles it OFF and restores the full default map
  if (store.activeTourId === tour.id) {
    store.clearActiveTour()
    clearSelection()
    syncLayoutToScene()
    sceneManager?.setVisibleStars(store.filteredCatalog)
    sceneManager?.setShowVelocityTrails(store.showVelocityTrails)
    sceneManager?.flyToPresetView('home')
    return
  }

  store.applyTour(tour)
  if (!sceneManager) return
  syncLayoutToScene()
  sceneManager.setVisibleStars(store.filteredCatalog)
  sceneManager.setShowDropLines(store.showDropLines)
  sceneManager.setShowVelocityTrails(store.showVelocityTrails)

  if (tour.selectStarName) {
    const match = store.searchStars(tour.selectStarName)[0]?.star
    if (match) {
      store.selectStar(match)
      sceneManager.interaction.select(match)
      sceneManager.flyToStar(match)
      updateHash(match)
      return
    }
  }
  if (tour.cameraPreset) {
    sceneManager.flyToPresetView(tour.cameraPreset)
  }
}

// Reactively sync Pinia state → SceneManager
watch(
  () => store.filteredCatalog,
  (visible) => {
    sceneManager?.setVisibleStars(visible)
  },
)

watch(
  () => [store.timeYears, store.coordinateFrame, store.starScale, store.separateBinaries],
  () => {
    syncLayoutToScene()
  },
)

watch(
  () => store.labelsMode,
  (mode) => {
    sceneManager?.setLabelsMode(mode)
  },
)

watch(
  () => store.showDropLines,
  (visible) => {
    sceneManager?.setShowDropLines(visible)
  },
)

watch(
  () => store.showVelocityTrails,
  (visible) => {
    sceneManager?.setShowVelocityTrails(visible)
  },
)

// Time Machine playback loop (only runs while Playing)
watch(
  () => store.isPlayingTime,
  (playing) => {
    if (playing) {
      lastPlayTs = performance.now()
      const step = (now: number): void => {
        if (!store.isPlayingTime) return
        const dt = Math.min(0.1, (now - lastPlayTs) / 1000)
        lastPlayTs = now
        const next = store.timeYears + dt * 4200
        if (next >= TIME_MAX_YEARS) {
          store.setTimeYears(TIME_MIN_YEARS)
        } else {
          store.setTimeYears(next)
        }
        playRafId = requestAnimationFrame(step)
      }
      playRafId = requestAnimationFrame(step)
    } else if (playRafId !== null) {
      cancelAnimationFrame(playRafId)
      playRafId = null
    }
  },
)

function toNdc(event: MouseEvent): { x: number; y: number } | null {
  if (!canvasRef.value) return null
  const rect = canvasRef.value.getBoundingClientRect()
  return {
    x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
    y: -((event.clientY - rect.top) / rect.height) * 2 + 1,
  }
}

let pointerDownX = 0
let pointerDownY = 0

function onPointerDown(event: PointerEvent): void {
  pointerDownX = event.clientX
  pointerDownY = event.clientY
}

function onClick(event: MouseEvent): void {
  // Ignore clicks at the end of an orbit drag
  if (Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY) > 6) return
  if (!sceneManager) return
  const ndc = toNdc(event)
  if (!ndc) return
  sceneManager.interaction.handleClick(ndc.x, ndc.y, event.shiftKey)
}

function onMouseMove(event: MouseEvent): void {
  if (!sceneManager) return
  const ndc = toNdc(event)
  if (!ndc) return
  sceneManager.interaction.handleHover(ndc.x, ndc.y)
}

function onResize(): void {
  if (!containerRef.value || !sceneManager) return
  const { clientWidth, clientHeight } = containerRef.value
  sceneManager.resize(clientWidth, clientHeight)
}

onMounted(async () => {
  if (!canvasRef.value || !overlayCanvasRef.value) return

  // Preload IBM Plex Mono before overlay labels are measured & rasterized
  try {
    await Promise.all([
      document.fonts.load("500 11px 'IBM Plex Mono'"),
      document.fonts.load("600 12px 'IBM Plex Mono'"),
    ])
  } catch {
    // Non-fatal fallback
  }

  sceneManager = new SceneManager(canvasRef.value, overlayCanvasRef.value)
  sceneManager.onCameraChange = (telemetry) => {
    store.setCameraTelemetry(telemetry)
  }

  sceneManager.interaction.onStarSelect = (star) => {
    store.selectStar(star)
    sceneManager?.flyToStar(star)
    updateHash(star)
  }

  sceneManager.interaction.onStarHover = (star) => {
    store.hoverStar(star)
  }

  sceneManager.interaction.onMeasureStart = (star) => {
    store.startMeasurement(star)
  }

  sceneManager.interaction.onMeasureComplete = (starA, starB) => {
    store.completeMeasurement(starA, starB)
  }

  sceneManager.setLabelsMode(store.labelsMode)
  sceneManager.setShowDropLines(store.showDropLines)
  sceneManager.setShowVelocityTrails(store.showVelocityTrails)
  sceneManager.start()

  try {
    const stars = await loadCatalog(FULL_CATALOG)
    store.setCatalog(stars)
    sceneManager.loadStars(stars)
    sceneManager.setVisibleStars(store.filteredCatalog)
    resolveInitialHashStar()
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : 'Failed to load star catalog.'
    console.error('Failed to load star catalog:', err)
  }

  canvasRef.value.addEventListener('pointerdown', onPointerDown)
  canvasRef.value.addEventListener('click', onClick)
  canvasRef.value.addEventListener('mousemove', onMouseMove)
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  if (playRafId !== null) cancelAnimationFrame(playRafId)
  canvasRef.value?.removeEventListener('pointerdown', onPointerDown)
  canvasRef.value?.removeEventListener('click', onClick)
  canvasRef.value?.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('resize', onResize)
  sceneManager?.dispose()
  sceneManager = null
})

defineExpose({
  flyToStar,
  focusStar,
  flyToPresetView,
  startMeasureFrom,
  clearMeasurement,
  clearSelection,
  applyTour,
})
</script>

<template>
  <div ref="containerRef" class="starmap-wrap">
    <canvas ref="canvasRef" class="starmap-canvas" />
    <canvas ref="overlayCanvasRef" class="starmap-overlay" />
    <div v-if="loadError" class="load-error" role="alert">
      {{ loadError }}
    </div>
  </div>
</template>

<style scoped>
.starmap-wrap {
  position: relative;
  width: 100%;
  height: 100%;
}

.starmap-canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: crosshair;
}

.starmap-overlay {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.load-error {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 0.75rem 1.25rem;
  border-radius: 8px;
  border: 1px solid rgba(255, 110, 110, 0.45);
  background: rgba(25, 6, 12, 0.92);
  color: #ffb8b8;
  font-size: 0.85rem;
}
</style>
