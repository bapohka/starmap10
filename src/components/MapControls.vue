<script setup lang="ts">
import { ref } from 'vue'
import {
  MAX_STAR_SCALE,
  MIN_STAR_SCALE,
  SPECTRAL_CLASSES,
  SPECTRAL_COLORS,
  SPECTRAL_DESCRIPTIONS,
} from '../config'
import { MOBILE_BREAKPOINT, useStarStore } from '../stores/starStore'

const store = useStarStore()

const isCollapsed = ref(
  typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT,
)

function toggleCollapsed(): void {
  isCollapsed.value = !isCollapsed.value
}

function isClassActive(cls: string): boolean {
  return store.filters.spectralClasses.has(cls)
}

function onDistanceChange(e: Event): void {
  store.setMaxDistance(parseFloat((e.target as HTMLInputElement).value))
}

function onMagnitudeChange(e: Event): void {
  store.setMagnitudeRange(
    store.filters.minMagnitude,
    parseFloat((e.target as HTMLInputElement).value),
  )
}

function onStarScaleChange(e: Event): void {
  store.setStarScale(parseFloat((e.target as HTMLInputElement).value))
}
</script>

<template>
  <div class="map-controls" :class="{ collapsed: isCollapsed }">
    <button
      class="panel-header"
      :aria-expanded="!isCollapsed"
      aria-controls="filter-body"
      @click="toggleCollapsed"
    >
      <h3>Display &amp; Filters</h3>
      <span class="chevron" aria-hidden="true">{{ isCollapsed ? '+' : '×' }}</span>
    </button>

    <div v-show="!isCollapsed" id="filter-body" class="panel-body">
      <!-- Star size multiplier -->
      <div class="control-group">
        <label for="star-scale-slider">
          Star size
          <span class="value">{{ store.starScale.toFixed(1) }}×</span>
        </label>
        <input
          id="star-scale-slider"
          type="range"
          :min="MIN_STAR_SCALE"
          :max="MAX_STAR_SCALE"
          step="0.1"
          :value="store.starScale"
          @input="onStarScaleChange"
        />
      </div>

      <!-- Binary separation toggle -->
      <label class="checkbox-row">
        <input
          type="checkbox"
          :checked="store.separateBinaries"
          @change="store.setSeparateBinaries(!store.separateBinaries)"
        />
        <span>Separate close binaries <span class="hint">(e.g. Sirius A/B)</span></span>
      </label>

      <div class="divider" />

      <!-- Distance slider -->
      <div class="control-group">
        <label for="dist-slider">
          Distance
          <span class="value">≤ {{ store.filters.maxDistance.toFixed(1) }} pc</span>
        </label>
        <input
          id="dist-slider"
          type="range"
          min="0.5"
          max="10"
          step="0.1"
          :value="store.filters.maxDistance"
          @input="onDistanceChange"
        />
      </div>

      <!-- Magnitude slider -->
      <div class="control-group">
        <label for="mag-slider">
          Faint limit
          <span class="value">Mv ≤ {{ store.filters.maxMagnitude.toFixed(0) }}</span>
        </label>
        <input
          id="mag-slider"
          type="range"
          min="0"
          max="28"
          step="1"
          :value="store.filters.maxMagnitude"
          @input="onMagnitudeChange"
        />
      </div>

      <!-- Quick categorical filters -->
      <div class="quick-chips">
        <button
          :class="{ active: store.filters.onlyExoplanetHosts }"
          @click="store.toggleOnlyExoplanetHosts()"
        >
          ◉ Exoplanets
        </button>
        <button
          :class="{ active: store.filters.onlyMultiStar }"
          @click="store.toggleOnlyMultiStar()"
        >
          ✦ Multi-star
        </button>
      </div>

      <!-- Spectral class toggles -->
      <div class="control-group">
        <label>
          <span>Spectral class</span>
          <button
            v-if="store.filters.spectralClasses.size < SPECTRAL_CLASSES.length"
            class="mini-all-btn"
            @click="store.enableAllSpectralClasses()"
          >
            All
          </button>
        </label>
        <div class="spectral-toggles" role="group" aria-label="Spectral class filters">
          <button
            v-for="cls in SPECTRAL_CLASSES"
            :key="cls"
            :class="['spectral-btn', { active: isClassActive(cls) }]"
            :style="{ '--cls-color': SPECTRAL_COLORS[cls] }"
            :title="`${cls} — ${SPECTRAL_DESCRIPTIONS[cls]}`"
            :aria-label="`${cls} — ${SPECTRAL_DESCRIPTIONS[cls]}`"
            :aria-pressed="isClassActive(cls)"
            @click="store.toggleSpectralClass(cls)"
          >
            {{ cls }}
          </button>
        </div>
      </div>

      <div class="footer-row">
        <span class="stats" aria-live="polite">
          {{ store.stats.visible }} / {{ store.stats.total }} stars
        </span>
        <button
          class="reset-btn"
          :class="{ highlighted: store.hasActiveFilters }"
          @click="store.clearActiveTour()"
        >
          Reset
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.map-controls {
  position: absolute;
  bottom: 1rem;
  left: 1rem;
  background: rgba(6, 10, 22, 0.86);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(150, 180, 255, 0.14);
  border-radius: 10px;
  padding: 0.82rem 1rem;
  color: #d6def0;
  pointer-events: auto;
  width: 266px;
  font-size: 0.8rem;
  z-index: 10;
}

.map-controls.collapsed {
  width: auto;
  padding: 0.45rem 0.72rem;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  width: 100%;
  margin: 0 0 0.65rem;
  padding: 0;
  background: none;
  border: none;
  cursor: pointer;
}

.map-controls.collapsed .panel-header {
  margin: 0;
}

.panel-header h3 {
  margin: 0;
  font-size: 0.74rem;
  color: #a4b2ce;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-family: var(--font-mono);
}

.chevron {
  color: #8f9cba;
  font-size: 1rem;
  line-height: 1;
}

.control-group {
  margin-bottom: 0.6rem;
}

.control-group label {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 0.25rem;
  font-size: 0.75rem;
  color: #9ba8c4;
}

.value {
  color: #e4eeff;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 0.73rem;
}

.checkbox-row {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.74rem;
  color: #c2cce2;
  cursor: pointer;
  margin-bottom: 0.55rem;
}

.checkbox-row input {
  accent-color: #62d6ff;
}

.hint {
  color: #7c89a6;
  font-size: 0.68rem;
}

.divider {
  height: 1px;
  background: rgba(150, 180, 255, 0.1);
  margin: 0.5rem 0 0.6rem;
}

input[type='range'] {
  width: 100%;
  height: 4px;
  appearance: none;
  background: rgba(255, 255, 255, 0.12);
  border-radius: 2px;
  cursor: pointer;
}

input[type='range']::-webkit-slider-thumb {
  appearance: none;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: #6ee0ff;
  border: 2px solid #10223a;
}

.quick-chips {
  display: flex;
  gap: 0.35rem;
  margin-bottom: 0.62rem;
}

.quick-chips button {
  flex: 1;
  padding: 0.28rem 0.4rem;
  border-radius: 6px;
  border: 1px solid rgba(150, 180, 255, 0.14);
  background: rgba(255, 255, 255, 0.04);
  color: #9ba8c4;
  font-size: 0.71rem;
  cursor: pointer;
}

.quick-chips button.active {
  border-color: rgba(110, 224, 255, 0.55);
  background: rgba(30, 72, 110, 0.55);
  color: #e4f8ff;
}

.spectral-toggles {
  display: flex;
  gap: 3px;
  flex-wrap: wrap;
}

.spectral-btn {
  width: 24px;
  height: 24px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.04);
  color: #77829a;
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 600;
  cursor: pointer;
}

.spectral-btn.active {
  background: color-mix(in srgb, var(--cls-color) 24%, transparent);
  color: var(--cls-color);
  border-color: var(--cls-color);
}

.footer-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 0.5rem;
  padding-top: 0.45rem;
  border-top: 1px solid rgba(150, 180, 255, 0.08);
}

.stats {
  font-family: var(--font-mono);
  font-size: 0.71rem;
  color: #8492ae;
  font-variant-numeric: tabular-nums;
}

.reset-btn {
  padding: 0.24rem 0.65rem;
  border: 1px solid rgba(150, 180, 255, 0.16);
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.04);
  color: #a9b6d0;
  font-size: 0.7rem;
  cursor: pointer;
}

.reset-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #eef4ff;
}

.reset-btn.highlighted {
  border-color: rgba(92, 225, 255, 0.55);
  background: rgba(25, 65, 98, 0.55);
  color: #e6f9ff;
}

.mini-all-btn {
  border: none;
  background: none;
  padding: 0;
  color: #6ee0ff;
  font-family: var(--font-mono);
  font-size: 0.68rem;
  cursor: pointer;
}

.mini-all-btn:hover {
  text-decoration: underline;
}

@media (max-width: 768px) {
  .map-controls {
    left: 0.5rem;
    right: 0.5rem;
    bottom: 0.5rem;
    width: auto;
    max-height: 58vh;
    overflow-y: auto;
  }

  .map-controls.collapsed {
    width: auto;
    right: auto;
  }

  .spectral-btn {
    width: 31px;
    height: 31px;
  }
}
</style>
