<script setup lang="ts">
import { computed } from 'vue'
import { useStarStore } from '../stores/starStore'

const store = useStarStore()

const emit = defineEmits<{
  toggled: []
  labelsToggled: [value: boolean]
}>()

// Plain-language labels so first-time visitors understand the two modes.
const catalogLabel = computed(() =>
  store.showFullCatalog ? 'All known stars' : 'Bright & named stars',
)
const catalogCount = computed(() =>
  store.showFullCatalog ? store.stats.total : store.stats.mainStars,
)
const catalogHint = computed(() =>
  store.showFullCatalog ? 'incl. faint dwarfs' : `tap to show all ${store.stats.total}`,
)
const catalogAriaLabel = computed(() =>
  store.showFullCatalog
    ? 'Showing all known stars; tap to show only bright and named stars'
    : 'Showing bright and named stars; tap to show all known stars',
)

const labelsHint = computed(() =>
  store.showAllLabels ? 'every star named' : 'key stars near camera',
)
const labelsAriaLabel = computed(() =>
  store.showAllLabels
    ? 'Star names shown for every star; tap to name only key nearby stars'
    : 'Star names shown for key nearby stars; tap to name every star',
)

// When the star-info panel is open it docks to the right edge on desktop;
// shift the toggles left so they don't sit under it (and hide its close button).
const panelOpen = computed(() => store.selectedStar !== null)

function onToggle(): void {
  store.setShowFullCatalog(!store.showFullCatalog)
  emit('toggled')
}

function onLabelsToggle(): void {
  const next = !store.showAllLabels
  store.setShowAllLabels(next)
  emit('labelsToggled', next)
}
</script>

<template>
  <div class="view-toggle" :class="{ shifted: panelOpen }">
    <label class="toggle-label">
      <button
        role="switch"
        :aria-checked="store.showFullCatalog"
        :aria-label="catalogAriaLabel"
        class="toggle-switch"
        :class="{ active: store.showFullCatalog }"
        @click="onToggle"
      >
        <span class="toggle-knob" />
      </button>
      <span class="toggle-text">
        <span class="toggle-main">
          {{ catalogLabel }}
          <span class="toggle-count">({{ catalogCount }})</span>
        </span>
        <span class="toggle-hint">{{ catalogHint }}</span>
      </span>
    </label>
    <label class="toggle-label">
      <button
        role="switch"
        :aria-checked="store.showAllLabels"
        :aria-label="labelsAriaLabel"
        class="toggle-switch"
        :class="{ active: store.showAllLabels }"
        @click="onLabelsToggle"
      >
        <span class="toggle-knob" />
      </button>
      <span class="toggle-text">
        <span class="toggle-main">Star names</span>
        <span class="toggle-hint">{{ labelsHint }}</span>
      </span>
    </label>
  </div>
</template>

<style scoped>
.view-toggle {
  position: absolute;
  top: 1rem;
  right: 1rem;
  pointer-events: auto;
  z-index: 11;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  align-items: flex-end;
  transition: right 0.25s ease;
}

@media (min-width: 769px) {
  /* Make room for the right-docked star-info panel so the toggles never cover
     its title or close button. */
  .view-toggle.shifted {
    right: calc(min(320px, 85vw) + 1.5rem);
  }
}

.toggle-label {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  cursor: pointer;
  background: rgba(5, 5, 15, 0.88);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 8px;
  padding: 0.5rem 0.75rem;
}

.toggle-switch {
  position: relative;
  display: inline-block;
  width: 36px;
  height: 20px;
  background: rgba(255, 255, 255, 0.1);
  border: none;
  border-radius: 10px;
  transition: background 0.2s;
  flex-shrink: 0;
  cursor: pointer;
  padding: 0;
}

.toggle-switch:focus-visible {
  outline: 2px solid #6688cc;
  outline-offset: 2px;
}

.toggle-switch.active {
  background: rgba(100, 140, 220, 0.5);
}

.toggle-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  background: #aaa;
  border-radius: 50%;
  transition: transform 0.2s, background 0.2s;
  pointer-events: none;
}

.toggle-switch.active .toggle-knob {
  transform: translateX(16px);
  background: #dde4ff;
}

.toggle-text {
  display: flex;
  flex-direction: column;
  gap: 0.05rem;
  font-size: 0.8rem;
  color: #ccc;
  font-family: var(--font-mono);
  white-space: nowrap;
}

.toggle-main {
  display: inline-flex;
  align-items: baseline;
  gap: 0.3rem;
}

.toggle-count {
  color: #666;
  font-size: 0.75rem;
}

.toggle-hint {
  color: #777;
  font-size: 0.65rem;
  font-style: italic;
}

@media (max-width: 768px) {
  /* Drop below the search row so the two never overlap on a narrow screen. */
  .view-toggle {
    top: 3.75rem;
  }
}
</style>
