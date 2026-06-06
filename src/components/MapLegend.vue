<script setup lang="ts">
/** Spectral classes along the main sequence, hot → cool, with their colours. */
const SPECTRAL_LEGEND = [
  { cls: 'O', color: '#9bb0ff' },
  { cls: 'B', color: '#aabfff' },
  { cls: 'A', color: '#cad7ff' },
  { cls: 'F', color: '#f8f7ff' },
  { cls: 'G', color: '#fff4ea' },
  { cls: 'K', color: '#ffd2a1' },
  { cls: 'M', color: '#ffcc6f' },
] as const
</script>

<template>
  <div class="map-legend" role="img" aria-label="Star colour shows spectral type, from hot blue (O) to cool red (M)">
    <span class="cap">hotter</span>
    <span v-for="s in SPECTRAL_LEGEND" :key="s.cls" class="cell">
      <span class="swatch" :style="{ background: s.color }" />
      <span class="cls">{{ s.cls }}</span>
    </span>
    <span class="cap">cooler</span>
  </div>
</template>

<style scoped>
.map-legend {
  position: absolute;
  bottom: 3rem;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem 0.6rem;
  background: rgba(5, 5, 15, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 999px;
  backdrop-filter: blur(8px);
  pointer-events: none;
  font-family: var(--font-mono);
}

.cap {
  color: #777;
  font-size: 0.6rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}

.swatch {
  width: 14px;
  height: 14px;
  border-radius: 3px;
  border: 1px solid rgba(255, 255, 255, 0.15);
}

.cls {
  font-size: 0.6rem;
  color: #aaa;
}

@media (max-width: 768px) {
  .map-legend {
    bottom: 4.25rem;
    gap: 0.25rem;
    padding: 0.25rem 0.5rem;
  }

  .swatch {
    width: 12px;
    height: 12px;
  }
}
</style>
