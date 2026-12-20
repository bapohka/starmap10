<script setup lang="ts">
import { computed } from 'vue'
import { TIME_BASE_EPOCH, TIME_MAX_YEARS, TIME_MIN_YEARS } from '../config'
import { useStarStore } from '../stores/starStore'

const store = useStarStore()

const epochLabel = computed(() => {
  const t = store.timeYears
  if (t === 0) return `J${TIME_BASE_EPOCH}`
  const sign = t > 0 ? '+' : '−'
  const abs = Math.abs(t)
  const k = abs >= 1000 ? `${(abs / 1000).toFixed(1)} kyr` : `${abs} yr`
  return `${sign}${k}`
})

function onSliderInput(e: Event): void {
  store.setPlayingTime(false)
  store.setTimeYears(parseFloat((e.target as HTMLInputElement).value))
}

function togglePlay(): void {
  store.setPlayingTime(!store.isPlayingTime)
}

function resetTime(): void {
  store.setPlayingTime(false)
  store.setTimeYears(0)
}
</script>

<template>
  <div class="time-bar" role="region" aria-label="Time machine controls">
    <button
      class="icon-btn"
      :aria-label="store.isPlayingTime ? 'Pause time motion' : 'Play proper motion'"
      @click="togglePlay"
    >
      {{ store.isPlayingTime ? '⏸' : '▶' }}
    </button>

    <div class="slider-wrap">
      <span class="bound">−50k</span>
      <input
        type="range"
        :min="TIME_MIN_YEARS"
        :max="TIME_MAX_YEARS"
        step="200"
        :value="store.timeYears"
        aria-label="Time offset in years"
        @input="onSliderInput"
      />
      <span class="bound">+50k</span>
    </div>

    <span class="epoch-badge" :class="{ shifted: store.timeYears !== 0 }">
      {{ epochLabel }}
    </span>

    <button
      class="chip-btn"
      :class="{ active: store.showVelocityTrails }"
      title="Show 15,000-year 3D velocity vectors"
      @click="store.setShowVelocityTrails(!store.showVelocityTrails)"
    >
      Trails
    </button>

    <button
      v-if="store.timeYears !== 0"
      class="reset-chip"
      title="Reset to J2016 epoch"
      @click="resetTime"
    >
      Now
    </button>
  </div>
</template>

<style scoped>
.time-bar {
  position: absolute;
  bottom: 3.15rem;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.32rem 0.6rem;
  border-radius: 999px;
  border: 1px solid rgba(150, 180, 255, 0.14);
  background: rgba(6, 10, 22, 0.82);
  backdrop-filter: blur(10px);
  pointer-events: auto;
  font-family: var(--font-mono);
  z-index: 9;
}

.icon-btn {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid rgba(120, 190, 255, 0.25);
  background: rgba(40, 70, 120, 0.35);
  color: #e4eeff;
  font-size: 0.68rem;
  cursor: pointer;
}

.icon-btn:hover {
  background: rgba(60, 110, 180, 0.55);
}

.slider-wrap {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.bound {
  font-size: 0.62rem;
  color: #6b7692;
}

input[type='range'] {
  width: 140px;
  height: 4px;
  appearance: none;
  background: rgba(255, 255, 255, 0.14);
  border-radius: 2px;
  cursor: pointer;
}

input[type='range']::-webkit-slider-thumb {
  appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #6ee0ff;
  border: 2px solid #102038;
}

.epoch-badge {
  min-width: 58px;
  text-align: center;
  font-size: 0.7rem;
  font-variant-numeric: tabular-nums;
  color: #b8c6e2;
}

.epoch-badge.shifted {
  color: #ffd966;
}

.chip-btn,
.reset-chip {
  padding: 0.18rem 0.48rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.04);
  color: #9ba8c4;
  font-family: var(--font-mono);
  font-size: 0.64rem;
  cursor: pointer;
}

.chip-btn.active {
  border-color: rgba(110, 224, 255, 0.6);
  background: rgba(45, 115, 165, 0.35);
  color: #d8f6ff;
}

.reset-chip {
  border-color: rgba(255, 217, 102, 0.45);
  color: #ffd966;
}

@media (max-width: 768px) {
  .time-bar {
    display: none;
  }
}
</style>
