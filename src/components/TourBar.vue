<script setup lang="ts">
import { GUIDED_TOURS, type GuidedTour } from '../config'
import { useStarStore } from '../stores/starStore'

const store = useStarStore()

const emit = defineEmits<{
  selectTour: [tour: GuidedTour]
}>()
</script>

<template>
  <nav class="tour-bar" aria-label="Quick tours">
    <button
      v-for="tour in GUIDED_TOURS"
      :key="tour.id"
      class="tour-pill"
      :class="{ active: store.activeTourId === tour.id }"
      :aria-pressed="store.activeTourId === tour.id"
      :title="store.activeTourId === tour.id ? `${tour.description} — click to clear` : tour.description"
      @click="emit('selectTour', tour)"
    >
      <span class="tour-icon" aria-hidden="true">{{ tour.icon }}</span>
      <span class="tour-label">{{ tour.label }}</span>
      <span v-if="store.activeTourId === tour.id" class="tour-clear" aria-hidden="true">×</span>
    </button>
  </nav>
</template>

<style scoped>
.tour-bar {
  position: absolute;
  top: 3.4rem;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem;
  max-width: min(640px, 60vw);
  overflow-x: auto;
  scrollbar-width: none;
  pointer-events: auto;
  z-index: 9;
}

.tour-bar::-webkit-scrollbar {
  display: none;
}

.tour-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  padding: 0.28rem 0.62rem;
  border-radius: 999px;
  border: 1px solid rgba(150, 180, 255, 0.16);
  background: rgba(8, 12, 26, 0.72);
  backdrop-filter: blur(8px);
  color: #c2cce4;
  font-family: var(--font-sans);
  font-size: 0.72rem;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s, color 0.15s;
}

.tour-pill:hover {
  border-color: rgba(120, 200, 255, 0.45);
  background: rgba(20, 34, 62, 0.85);
  color: #eef5ff;
}

.tour-pill.active {
  border-color: rgba(92, 225, 255, 0.65);
  background: rgba(25, 58, 92, 0.88);
  color: #e8faff;
}

.tour-icon {
  font-size: 0.76rem;
  line-height: 1;
}

.tour-clear {
  margin-left: 0.1rem;
  font-size: 0.85rem;
  line-height: 1;
  color: #8eeaff;
}

@media (max-width: 1120px) {
  .tour-bar {
    top: 4.1rem;
    max-width: 82vw;
  }
}

@media (max-width: 768px) {
  .tour-bar {
    top: auto;
    bottom: 3.15rem;
    max-width: calc(100vw - 1rem);
    padding: 0.2rem;
  }

  .tour-pill {
    padding: 0.32rem 0.58rem;
    font-size: 0.69rem;
  }
}
</style>
