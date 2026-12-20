<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CoordinateFrame, LabelsMode } from '../config'
import { MOBILE_BREAKPOINT, useStarStore } from '../stores/starStore'

const store = useStarStore()

const isCollapsed = ref(
  typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT,
)

const catalogCount = computed(() =>
  store.showFullCatalog ? store.stats.total : store.stats.mainStars,
)

const catalogDesc = computed(() =>
  store.showFullCatalog
    ? 'Including faint red & brown dwarfs'
    : 'Bright, notable & planet hosts only',
)

const labelsDesc = computed(() => {
  if (store.labelsMode === 'all') return 'Every non-overlapping star name'
  if (store.labelsMode === 'off') return 'Selected & hovered star only'
  return 'Key & nearby stars, no overlap'
})

const frameDesc = computed(() =>
  store.coordinateFrame === 'galactic'
    ? 'Aligned with Milky Way disk'
    : 'Earth sky plane (RA / Dec)',
)

const labelModes: Array<{ value: LabelsMode; label: string }> = [
  { value: 'smart', label: 'Smart' },
  { value: 'all', label: 'All' },
  { value: 'off', label: 'Off' },
]

const frames: Array<{ value: CoordinateFrame; label: string }> = [
  { value: 'equatorial', label: 'Equatorial' },
  { value: 'galactic', label: 'Galactic' },
]
</script>

<template>
  <div class="view-panel" :class="{ collapsed: isCollapsed }">
    <button
      class="mobile-toggle-btn"
      :aria-expanded="!isCollapsed"
      @click="isCollapsed = !isCollapsed"
    >
      Show {{ isCollapsed ? '▾' : '▴' }}
    </button>

    <div class="show-card">
      <button
        class="panel-header"
        :aria-expanded="!isCollapsed"
        aria-controls="show-panel-body"
        @click="isCollapsed = !isCollapsed"
      >
        <span class="section-cap">Show</span>
        <span class="chevron" aria-hidden="true">{{ isCollapsed ? '+' : '×' }}</span>
      </button>

      <div v-show="!isCollapsed" id="show-panel-body" class="show-body">
        <!-- Toggle 1: Catalog scope -->
        <button
          role="switch"
          :aria-checked="store.showFullCatalog"
          class="switch-row"
          @click="store.setShowFullCatalog(!store.showFullCatalog)"
        >
          <span class="row-text">
            <span class="row-title">
              All stars
              <span class="count">{{ catalogCount }}</span>
            </span>
            <span class="row-desc">{{ catalogDesc }}</span>
          </span>
          <span class="switch-track" :class="{ on: store.showFullCatalog }" aria-hidden="true">
            <span class="switch-knob" />
          </span>
        </button>

        <!-- Toggle 2: Depth lines -->
        <button
          role="switch"
          :aria-checked="store.showDropLines"
          class="switch-row"
          @click="store.setShowDropLines(!store.showDropLines)"
        >
          <span class="row-text">
            <span class="row-title">Depth lines</span>
            <span class="row-desc">Vertical stalks to reference plane</span>
          </span>
          <span class="switch-track" :class="{ on: store.showDropLines }" aria-hidden="true">
            <span class="switch-knob" />
          </span>
        </button>

        <div class="divider" />

        <!-- Block 3: Star names -->
        <div class="seg-block">
          <div class="seg-head">
            <span class="row-title">Star names</span>
            <div class="segmented" role="group" aria-label="Star label mode">
              <button
                v-for="m in labelModes"
                :key="m.value"
                :class="{ active: store.labelsMode === m.value }"
                :aria-pressed="store.labelsMode === m.value"
                @click="store.setLabelsMode(m.value)"
              >
                {{ m.label }}
              </button>
            </div>
          </div>
          <span class="row-desc">{{ labelsDesc }}</span>
        </div>

        <!-- Block 4: Coordinate frame -->
        <div class="seg-block">
          <div class="seg-head">
            <span class="row-title">Coordinates</span>
          </div>
          <div class="segmented full" role="group" aria-label="Coordinate frame">
            <button
              v-for="f in frames"
              :key="f.value"
              :class="{ active: store.coordinateFrame === f.value }"
              :aria-pressed="store.coordinateFrame === f.value"
              @click="store.setCoordinateFrame(f.value)"
            >
              {{ f.label }}
            </button>
          </div>
          <span class="row-desc">{{ frameDesc }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.view-panel {
  position: relative;
  width: 100%;
  flex-shrink: 0;
  pointer-events: auto;
  z-index: 11;
}

.mobile-toggle-btn {
  display: none;
}

.show-card {
  width: 100%;
  padding: 0.58rem 0.78rem;
  border-radius: 10px;
  border: 1px solid rgba(150, 180, 255, 0.14);
  background: rgba(6, 10, 22, 0.86);
  backdrop-filter: blur(10px);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0;
  background: none;
  border: none;
  cursor: pointer;
}

.section-cap {
  font-family: var(--font-mono);
  font-size: 0.65rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: #8f9db9;
}

.chevron {
  color: #8f9cba;
  font-size: 1rem;
  line-height: 1;
}

.show-body {
  display: flex;
  flex-direction: column;
  gap: 0.44rem;
  margin-top: 0.48rem;
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  width: 100%;
  padding: 0.08rem 0;
  background: none;
  border: none;
  text-align: left;
  cursor: pointer;
}

.row-text {
  display: flex;
  flex-direction: column;
  gap: 0.06rem;
  min-width: 0;
}

.row-title {
  display: inline-flex;
  align-items: baseline;
  gap: 0.35rem;
  font-family: var(--font-sans);
  font-size: 0.77rem;
  font-weight: 500;
  color: #eef3ff;
  line-height: 1.2;
}

.count {
  font-family: var(--font-mono);
  font-size: 0.68rem;
  color: #84c5e8;
  font-variant-numeric: tabular-nums;
}

.row-desc {
  font-family: var(--font-sans);
  font-size: 0.64rem;
  color: #7d8ba8;
  line-height: 1.22;
}

.switch-track {
  position: relative;
  width: 32px;
  height: 18px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.13);
  border: 1px solid rgba(255, 255, 255, 0.08);
  flex-shrink: 0;
  transition: background 0.18s, border-color 0.18s;
}

.switch-track.on {
  background: rgba(52, 130, 186, 0.78);
  border-color: rgba(110, 210, 255, 0.55);
}

.switch-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #b8c2d8;
  transition: transform 0.18s, background 0.18s;
}

.switch-track.on .switch-knob {
  transform: translateX(14px);
  background: #f0faff;
}

.switch-row:hover .row-title {
  color: #ffffff;
}

.divider {
  height: 1px;
  background: rgba(150, 180, 255, 0.1);
  margin: 0.05rem 0;
}

.seg-block {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.seg-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}

.segmented {
  display: inline-flex;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid rgba(150, 180, 255, 0.16);
  background: rgba(255, 255, 255, 0.03);
}

.segmented.full {
  width: 100%;
}

.segmented.full button {
  flex: 1;
}

.segmented button {
  padding: 0.21rem 0.44rem;
  border: none;
  background: transparent;
  color: #8f9cba;
  font-family: var(--font-mono);
  font-size: 0.64rem;
  cursor: pointer;
}

.segmented button + button {
  border-left: 1px solid rgba(150, 180, 255, 0.12);
}

.segmented button.active {
  background: rgba(45, 102, 165, 0.65);
  color: #f0f8ff;
}

@media (max-width: 768px) {
  .view-panel {
    position: absolute;
    top: 3.6rem;
    right: 0.5rem;
    width: auto;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.3rem;
  }

  .mobile-toggle-btn {
    display: inline-flex;
    align-items: center;
    padding: 0.3rem 0.62rem;
    border-radius: 8px;
    border: 1px solid rgba(150, 180, 255, 0.18);
    background: rgba(6, 10, 22, 0.88);
    backdrop-filter: blur(10px);
    color: #dbe6fc;
    font-family: var(--font-mono);
    font-size: 0.68rem;
    cursor: pointer;
  }

  .show-card {
    width: 242px;
  }

  .panel-header {
    display: none;
  }

  .show-body {
    margin-top: 0;
  }

  .view-panel.collapsed .show-card {
    display: none;
  }
}
</style>
