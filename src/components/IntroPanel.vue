<script setup lang="ts">
import { computed } from 'vue'
import { useStarStore } from '../stores/starStore'

const store = useStarStore()

const subtitle = computed(() => {
  const n = store.stats.visible
  const sys = store.stats.systemCount
  const frame = store.coordinateFrame === 'galactic' ? 'Galactic plane' : 'Equatorial'
  return `${n} objects · ${sys} systems within 10 pc · ${frame}`
})
</script>

<template>
  <div class="intro-panel">
    <h1 class="intro-title">StarMap · 10 parsecs</h1>
    <p class="intro-sub">{{ subtitle }}</p>
  </div>
</template>

<style scoped>
.intro-panel {
  position: absolute;
  top: 0.65rem;
  left: 50%;
  transform: translateX(-50%);
  text-align: center;
  pointer-events: none;
  max-width: 90vw;
}

.intro-title {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: #f0f4ff;
  text-shadow: 0 1px 10px rgba(0, 0, 8, 0.95);
}

.intro-sub {
  margin: 0.08rem 0 0;
  font-size: 0.69rem;
  color: #8f9bb6;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 6px rgba(0, 0, 8, 0.95);
}

@media (max-width: 768px) {
  .intro-panel {
    display: none;
  }
}
</style>
