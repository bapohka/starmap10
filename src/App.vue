<script setup lang="ts">
import { ref } from 'vue'
import type { CameraPreset, GuidedTour } from './config'
import type { StarData } from './types/star'
import HUD from './components/HUD.vue'
import IntroPanel from './components/IntroPanel.vue'
import MapControls from './components/MapControls.vue'
import MapLegend from './components/MapLegend.vue'
import SearchPanel from './components/SearchPanel.vue'
import StarInfo from './components/StarInfo.vue'
import StarMap from './components/StarMap.vue'
import TimeBar from './components/TimeBar.vue'
import TourBar from './components/TourBar.vue'
import ViewToggle from './components/ViewToggle.vue'
import { useStarStore } from './stores/starStore'

const store = useStarStore()
const starMapRef = ref<InstanceType<typeof StarMap> | null>(null)

function onSearch(query: string): void {
  starMapRef.value?.flyToStar(query)
}

function onSelectStar(star: StarData): void {
  starMapRef.value?.focusStar(star)
}

function onCloseInfo(): void {
  starMapRef.value?.clearSelection()
}

function onMeasureFrom(star: StarData): void {
  starMapRef.value?.startMeasureFrom(star)
}

function onClearMeasurement(): void {
  starMapRef.value?.clearMeasurement()
}

function onCameraPreset(preset: CameraPreset): void {
  starMapRef.value?.flyToPresetView(preset)
}

function onRunTour(tour: GuidedTour): void {
  starMapRef.value?.applyTour(tour)
}
</script>

<template>
  <div class="app-container">
    <StarMap ref="starMapRef" />
    <div class="ui-overlay">
      <IntroPanel />
      <TourBar @select-tour="onRunTour" />
      <SearchPanel @search="onSearch" @select="onSelectStar" />
      <div class="right-dock">
        <ViewToggle />
        <StarInfo
          :star="store.selectedStar"
          :measurement="store.measurement"
          :measure-anchor="store.measurementAnchor"
          @close="onCloseInfo"
          @select-star="onSelectStar"
          @measure-from="onMeasureFrom"
          @clear-measurement="onClearMeasurement"
        />
      </div>
      <TimeBar />
      <MapLegend />
      <HUD @camera-preset="onCameraPreset" />
      <MapControls />
    </div>
  </div>
</template>

<style scoped>
.app-container {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}

.ui-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

@media (min-width: 769px) {
  .right-dock {
    position: absolute;
    top: 1rem;
    right: 1rem;
    bottom: 9.3rem;
    width: 312px;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    pointer-events: none;
    z-index: 15;
  }
}

@media (max-width: 768px) {
  .right-dock {
    display: contents;
  }
}
</style>
