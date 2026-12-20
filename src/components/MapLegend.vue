<script setup lang="ts">
import { SPECTRAL_COLORS } from '../config'

const LEGEND_CLASSES = ['O', 'B', 'A', 'F', 'G', 'K', 'M', 'L', 'T', 'D'] as const
</script>

<template>
  <div
    class="map-legend"
    role="img"
    aria-label="Star color shows spectral class from hot blue (O) through cool dwarfs (M, L, T) and white dwarfs (D)"
  >
    <span class="cap">hot</span>
    <span v-for="cls in LEGEND_CLASSES" :key="cls" class="cell">
      <span class="dot" :style="{ background: SPECTRAL_COLORS[cls] }" />
      <span class="cls">{{ cls }}</span>
    </span>
    <span class="cap">cool · wd</span>
  </div>
</template>

<style scoped>
.map-legend {
  position: absolute;
  bottom: 5.5rem;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 0.34rem;
  padding: 0.22rem 0.58rem;
  background: rgba(6, 10, 22, 0.66);
  border: 1px solid rgba(150, 180, 255, 0.1);
  border-radius: 999px;
  backdrop-filter: blur(8px);
  pointer-events: none;
  font-family: var(--font-mono);
}

.cap {
  color: #77839e;
  font-size: 0.58rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.cell {
  display: flex;
  align-items: center;
  gap: 0.16rem;
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  box-shadow: 0 0 5px currentColor;
}

.cls {
  font-size: 0.58rem;
  color: #b4c0d8;
}

@media (max-width: 768px) {
  .map-legend {
    display: none;
  }
}
</style>
