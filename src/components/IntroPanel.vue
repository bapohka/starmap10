<script setup lang="ts">
import { ref } from 'vue'
import { useStarStore } from '../stores/starStore'

const store = useStarStore()

const STORAGE_KEY = 'starmap10:hint-dismissed'

const hintDismissed = ref(
  typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1',
)

// Touch devices zoom by pinch and have no hover, so phrase the hint per device.
const isTouch =
  typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
const hintText = isTouch
  ? 'Drag to rotate · Pinch to zoom · Tap a star'
  : 'Drag to rotate · Scroll to zoom · Click a star'

function dismissHint(): void {
  hintDismissed.value = true
  try {
    localStorage.setItem(STORAGE_KEY, '1')
  } catch {
    // Ignore storage failures (private mode); hint just reappears next visit.
  }
}
</script>

<template>
  <div class="intro-panel">
    <h1 class="intro-title">StarMap · 10 parsecs</h1>
    <p class="intro-sub">
      {{ store.stats.visible }} star systems within 10&nbsp;pc of the Sun
    </p>
    <div v-if="!hintDismissed" class="intro-hint">
      <span>{{ hintText }}</span>
      <button class="hint-dismiss" aria-label="Dismiss controls hint" @click="dismissHint">
        &times;
      </button>
    </div>
  </div>
</template>

<style scoped>
.intro-panel {
  position: absolute;
  top: 0.75rem;
  left: 50%;
  transform: translateX(-50%);
  text-align: center;
  pointer-events: none;
  max-width: 90vw;
}

.intro-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: #e8ecff;
  text-shadow: 0 1px 6px rgba(0, 0, 8, 0.9);
}

.intro-sub {
  margin: 0.1rem 0 0;
  font-size: 0.72rem;
  color: #8a90a6;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 5px rgba(0, 0, 8, 0.9);
}

.intro-hint {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.5rem;
  padding: 0.3rem 0.4rem 0.3rem 0.75rem;
  background: rgba(5, 5, 15, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 999px;
  backdrop-filter: blur(8px);
  font-size: 0.7rem;
  color: #b6bcd0;
  pointer-events: auto;
}

.hint-dismiss {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  color: #aaa;
  font-size: 0.9rem;
  line-height: 1;
  cursor: pointer;
}

.hint-dismiss:hover {
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
}

@media (max-width: 768px) {
  /* Top is busy with search + toggles on mobile: drop the title/subtitle and
     show just the controls hint near the bottom, above the legend. */
  .intro-panel {
    top: auto;
    bottom: 6.5rem;
  }

  .intro-title,
  .intro-sub {
    display: none;
  }

  .intro-hint {
    margin-top: 0;
  }
}
</style>
