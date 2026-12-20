<script setup lang="ts">
import { computed, ref } from 'vue'
import { PC_TO_LY, SPECTRAL_DESCRIPTIONS } from '../config'
import {
  equatorialToGalactic,
  galacticToSpherical,
  getTruePositionAtTime,
  spaceSpeedKmS,
} from '../math'
import { useStarStore, type Measurement } from '../stores/starStore'
import type { StarData } from '../types/star'

const props = defineProps<{
  star: StarData | null
  measurement: Measurement | null
  measureAnchor: StarData | null
}>()

const emit = defineEmits<{
  close: []
  selectStar: [star: StarData]
  measureFrom: [star: StarData]
  clearMeasurement: []
}>()

const store = useStarStore()
const isSun = computed(() => props.star?.id === 'Sun')

// Mobile swipe-to-dismiss bottom sheet
const DRAG_CLOSE_THRESHOLD = 90
const dragOffset = ref(0)
const isDragging = ref(false)
let dragStartY = 0

const sheetStyle = computed(() =>
  dragOffset.value > 0
    ? {
        transform: `translateY(${dragOffset.value}px)`,
        transition: isDragging.value ? 'none' : undefined,
      }
    : {},
)

function onDragStart(e: TouchEvent): void {
  isDragging.value = true
  dragStartY = e.touches[0]!.clientY
}

function onDragMove(e: TouchEvent): void {
  if (!isDragging.value) return
  dragOffset.value = Math.max(0, e.touches[0]!.clientY - dragStartY)
}

function onDragEnd(): void {
  if (!isDragging.value) return
  isDragging.value = false
  if (dragOffset.value > DRAG_CLOSE_THRESHOLD) {
    emit('close')
  }
  dragOffset.value = 0
}

const siblings = computed<StarData[]>(() => {
  if (!props.star || isSun.value) return []
  return store.getSiblings(props.star)
})

const liveDistancePc = computed(() => {
  if (!props.star || isSun.value) return 0
  return getTruePositionAtTime(props.star, store.timeYears, 'equatorial').distancePc
})

const galacticCoords = computed(() => {
  if (!props.star || isSun.value) return { lDeg: 0, bDeg: 0 }
  const g = equatorialToGalactic(props.star.trueEqX, props.star.trueEqY, props.star.trueEqZ)
  return galacticToSpherical(g.x, g.y, g.z)
})

const totalPm = computed(() => {
  if (!props.star) return 0
  return Math.hypot(props.star.pmRa, props.star.pmDec)
})

const speed3d = computed(() => (props.star ? spaceSpeedKmS(props.star) : 0))

const categoryLabel = computed(() => {
  const cat = props.star?.objectCategory
  if (cat === 'white-dwarf') return 'White Dwarf'
  if (cat === 'brown-dwarf') return 'Brown Dwarf'
  if (cat === 'low-mass') return 'Low-Mass Star'
  return 'Star'
})

const spectralDesc = computed(() => {
  if (!props.star) return ''
  const cls = props.star.spectralType.charAt(0).toUpperCase()
  return SPECTRAL_DESCRIPTIONS[cls] ?? 'Stellar object'
})

const visibleAliases = computed(() => {
  if (!props.star) return ''
  return props.star.aliases.slice(0, 4).join(' · ')
})

const isMeasureAnchorThis = computed(
  () => Boolean(props.star && props.measureAnchor?.id === props.star.id),
)

const simbadUrl = computed(() => {
  if (!props.star || isSun.value) return ''
  const ident = props.star.aliases[0] ?? props.star.name
  return `https://simbad.u-strasbg.fr/simbad/sim-basic?Ident=${encodeURIComponent(ident)}`
})

const wikipediaUrl = computed(() => {
  if (!props.star) return ''
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(props.star.name.replace(/\s+/g, '_'))}`
})

function formatLum(lum: number): string {
  if (lum >= 100) return lum.toFixed(0)
  if (lum >= 1) return lum.toFixed(2)
  if (lum >= 0.001) return lum.toFixed(4)
  return lum.toExponential(2)
}
</script>

<template>
  <transition name="slide">
    <aside v-if="star" class="star-info" :style="sheetStyle">
      <div
        class="drag-handle"
        aria-hidden="true"
        @touchstart.passive="onDragStart"
        @touchmove.passive="onDragMove"
        @touchend="onDragEnd"
        @touchcancel="onDragEnd"
      >
        <span class="grip" />
      </div>

      <header
        @touchstart.passive="onDragStart"
        @touchmove.passive="onDragMove"
        @touchend="onDragEnd"
        @touchcancel="onDragEnd"
      >
        <div class="title-block">
          <h2>{{ star.name }}</h2>
          <p v-if="visibleAliases" class="aliases">{{ visibleAliases }}</p>
        </div>
        <button class="close-btn" aria-label="Close star info" @click="emit('close')">×</button>
      </header>

      <div class="badge-row">
        <span class="spectral-badge">{{ star.spectralType }}</span>
        <span class="cat-badge">{{ categoryLabel }}</span>
        <span class="spec-desc">{{ spectralDesc }}</span>
      </div>

      <!-- Multi-star system companions -->
      <section v-if="siblings.length > 1" class="data-section">
        <h3>System · {{ star.systemName }} ({{ siblings.length }})</h3>
        <div class="sibling-chips">
          <button
            v-for="sib in siblings"
            :key="sib.id"
            class="sib-chip"
            :class="{ current: sib.id === star.id }"
            @click="emit('selectStar', sib)"
          >
            <span>{{ sib.name }}</span>
            <span class="sib-spec">{{ sib.spectralType }}</span>
          </button>
        </div>
        <p v-if="store.separateBinaries" class="sep-note">
          Close companions are visually separated for clarity; metrics below stay exact.
        </p>
      </section>

      <!-- Exoplanets -->
      <section v-if="star.exoplanets.length > 0" class="data-section">
        <h3>Exoplanets ({{ star.exoplanets.length }})</h3>
        <div class="planet-list">
          <span v-for="p in star.exoplanets" :key="p" class="planet-chip">◉ {{ p }}</span>
        </div>
      </section>

      <!-- Position -->
      <section class="data-section">
        <h3>Position {{ store.timeYears !== 0 ? `(t = ${store.timeYears > 0 ? '+' : ''}${store.timeYears} yr)` : '' }}</h3>
        <dl>
          <template v-if="isSun">
            <dt>Distance</dt>
            <dd>0.000 pc (origin)</dd>
          </template>
          <template v-else>
            <dt>Distance</dt>
            <dd>{{ liveDistancePc.toFixed(3) }} pc · {{ (liveDistancePc * PC_TO_LY).toFixed(2) }} ly</dd>
            <template v-if="store.coordinateFrame === 'equatorial'">
              <dt>RA / Dec</dt>
              <dd>{{ star.ra.toFixed(3) }}°, {{ star.dec.toFixed(3) }}°</dd>
            </template>
            <template v-else>
              <dt>Galactic l / b</dt>
              <dd>{{ galacticCoords.lDeg.toFixed(2) }}°, {{ galacticCoords.bDeg.toFixed(2) }}°</dd>
            </template>
            <dt>Parallax</dt>
            <dd>{{ star.parallax.toFixed(2) }} mas</dd>
          </template>
        </dl>
      </section>

      <!-- Kinematics -->
      <section v-if="!isSun && (totalPm > 0 || star.hasRv)" class="data-section">
        <h3>Kinematics</h3>
        <dl>
          <dt>Proper motion</dt>
          <dd>{{ totalPm.toFixed(0) }} mas/yr</dd>
          <dt>Radial velocity</dt>
          <dd>{{ star.hasRv ? `${star.rv.toFixed(1)} km/s` : '—' }}</dd>
          <dt>3D speed</dt>
          <dd>{{ speed3d.toFixed(1) }} km/s</dd>
        </dl>
      </section>

      <!-- Photometry -->
      <section class="data-section">
        <h3>Photometry</h3>
        <dl>
          <dt>App. / Abs. mag</dt>
          <dd>{{ star.appMag.toFixed(2) }} / {{ star.absMag.toFixed(2) }}</dd>
          <dt>B−V / Temp.</dt>
          <dd>{{ star.bv.toFixed(2) }} / {{ Math.round(star.temperature) }} K</dd>
          <dt>Luminosity</dt>
          <dd>{{ formatLum(star.luminosity) }} L☉</dd>
        </dl>
      </section>

      <!-- Active measurement -->
      <section v-if="measurement || measureAnchor" class="data-section measure-section">
        <div class="measure-head">
          <h3>Measurement</h3>
          <button class="link-mini" @click="emit('clearMeasurement')">Clear</button>
        </div>
        <template v-if="measurement">
          <div class="measure-pair">{{ measurement.starA.name }} ↔ {{ measurement.starB.name }}</div>
          <dl>
            <dt>True distance</dt>
            <dd>{{ measurement.distancePc.toFixed(3) }} pc · {{ measurement.distanceLy.toFixed(2) }} ly</dd>
          </dl>
        </template>
        <p v-else-if="measureAnchor" class="measure-hint">
          Anchor: <strong>{{ measureAnchor.name }}</strong> — click any second star on the map.
        </p>
      </section>

      <p v-if="star.comment" class="comment-note">{{ star.comment }}</p>

      <section class="actions-section">
        <button
          class="measure-btn"
          :class="{ active: isMeasureAnchorThis }"
          @click="emit('measureFrom', star)"
        >
          {{ isMeasureAnchorThis ? 'Pick 2nd star…' : 'Measure from here' }}
        </button>
        <a v-if="!isSun" :href="simbadUrl" target="_blank" rel="noopener noreferrer">SIMBAD</a>
        <a :href="wikipediaUrl" target="_blank" rel="noopener noreferrer">Wiki</a>
      </section>
    </aside>
  </transition>
</template>

<style scoped>
.star-info {
  position: relative;
  width: 100%;
  flex: 0 1 auto;
  min-height: 0;
  background: rgba(6, 10, 22, 0.9);
  backdrop-filter: blur(14px);
  border: 1px solid rgba(150, 180, 255, 0.16);
  border-radius: 12px;
  color: #d6def0;
  overflow-y: auto;
  padding: 0.9rem 1.02rem;
  pointer-events: auto;
  font-size: 0.79rem;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.45);
}

.drag-handle {
  display: none;
}

header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
  margin-bottom: 0.55rem;
}

.title-block {
  min-width: 0;
}

header h2 {
  margin: 0;
  font-size: 1.15rem;
  color: #f4f7ff;
  line-height: 1.2;
}

.aliases {
  margin: 0.18rem 0 0;
  font-size: 0.68rem;
  color: #7d8dac;
  font-family: var(--font-mono);
  overflow-wrap: anywhere;
}

.close-btn {
  background: none;
  border: none;
  color: #8f9cba;
  font-size: 1.45rem;
  cursor: pointer;
  padding: 0 0.2rem;
  line-height: 1;
}

.close-btn:hover {
  color: #fff;
}

.badge-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  margin-bottom: 0.8rem;
}

.spectral-badge {
  background: rgba(110, 210, 255, 0.14);
  border: 1px solid rgba(110, 210, 255, 0.3);
  color: #cdeeff;
  padding: 0.18rem 0.5rem;
  border-radius: 5px;
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-weight: 600;
}

.cat-badge {
  background: rgba(255, 255, 255, 0.06);
  color: #c2cde4;
  padding: 0.18rem 0.45rem;
  border-radius: 5px;
  font-size: 0.7rem;
}

.spec-desc {
  color: #8d99b4;
  font-size: 0.72rem;
}

.data-section {
  margin-bottom: 0.72rem;
}

.data-section h3 {
  font-family: var(--font-mono);
  font-size: 0.66rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #7c89a6;
  margin: 0 0 0.32rem;
  border-bottom: 1px solid rgba(150, 180, 255, 0.1);
  padding-bottom: 0.2rem;
}

.sibling-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.sib-chip {
  display: inline-flex;
  align-items: baseline;
  gap: 0.32rem;
  padding: 0.22rem 0.5rem;
  border-radius: 6px;
  border: 1px solid rgba(130, 190, 255, 0.22);
  background: rgba(255, 255, 255, 0.04);
  color: #dce6fa;
  font-size: 0.72rem;
  cursor: pointer;
}

.sib-chip.current {
  border-color: rgba(92, 225, 255, 0.65);
  background: rgba(35, 88, 128, 0.48);
  color: #eefaff;
}

.sib-spec {
  font-family: var(--font-mono);
  font-size: 0.64rem;
  color: #8ca0c4;
}

.sep-note {
  margin: 0.3rem 0 0;
  font-size: 0.66rem;
  color: #7788a8;
  font-style: italic;
}

.planet-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.28rem;
}

.planet-chip {
  padding: 0.18rem 0.48rem;
  border-radius: 999px;
  border: 1px solid rgba(110, 225, 175, 0.3);
  background: rgba(35, 105, 80, 0.24);
  color: #9de8c8;
  font-family: var(--font-mono);
  font-size: 0.68rem;
}

dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.18rem 0.6rem;
  margin: 0;
}

dt {
  color: #8a97b2;
  white-space: nowrap;
  font-size: 0.74rem;
}

dd {
  margin: 0;
  color: #e4ecfc;
  text-align: right;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 0.73rem;
}

.measure-section {
  border: 1px solid rgba(255, 204, 51, 0.25);
  background: rgba(255, 204, 51, 0.06);
  padding: 0.55rem 0.65rem;
  border-radius: 8px;
}

.measure-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.25rem;
}

.measure-head h3 {
  border: none;
  margin: 0;
  padding: 0;
  color: #f0c954;
}

.link-mini {
  background: none;
  border: none;
  color: #c9a646;
  font-size: 0.68rem;
  cursor: pointer;
}

.measure-pair {
  color: #ffe080;
  font-size: 0.76rem;
  margin-bottom: 0.2rem;
}

.measure-hint {
  margin: 0;
  color: #e8d294;
  font-size: 0.72rem;
}

.comment-note {
  margin: 0 0 0.7rem;
  padding: 0.42rem 0.55rem;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.04);
  color: #9ba8c2;
  font-size: 0.68rem;
  line-height: 1.38;
}

.actions-section {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding-top: 0.65rem;
  border-top: 1px solid rgba(150, 180, 255, 0.1);
}

.measure-btn {
  flex: 1;
  padding: 0.36rem 0.65rem;
  border-radius: 6px;
  border: 1px solid rgba(255, 204, 51, 0.36);
  background: rgba(255, 204, 51, 0.1);
  color: #ffd966;
  font-size: 0.75rem;
  cursor: pointer;
  white-space: nowrap;
}

.measure-btn.active {
  background: rgba(255, 204, 51, 0.24);
}

.actions-section a {
  color: #8cb2f0;
  text-decoration: none;
  font-size: 0.74rem;
  padding: 0.36rem 0.62rem;
  border: 1px solid rgba(130, 165, 230, 0.28);
  border-radius: 6px;
}

.actions-section a:hover {
  background: rgba(100, 145, 225, 0.16);
}

.slide-enter-active,
.slide-leave-active {
  transition: transform 0.22s ease, opacity 0.22s ease;
}

.slide-enter-from,
.slide-leave-to {
  transform: translateY(-8px);
  opacity: 0;
}

@media (max-width: 768px) {
  .star-info {
    position: absolute;
    top: auto;
    bottom: 0;
    left: 0;
    right: 0;
    width: 100%;
    max-height: 58vh;
    border-radius: 16px 16px 0 0;
    padding: 0.45rem 1.1rem 1.25rem;
    z-index: 20;
  }

  .drag-handle {
    display: flex;
    justify-content: center;
    align-items: center;
    height: 20px;
    margin: -0.45rem -1.1rem 0.25rem;
    touch-action: none;
  }

  .grip {
    width: 40px;
    height: 4px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.25);
  }

  .slide-enter-from,
  .slide-leave-to {
    transform: translateY(100%);
    opacity: 1;
  }
}
</style>
