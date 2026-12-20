<script setup lang="ts">
import { computed } from 'vue'
import { PC_TO_LY, type CameraPreset } from '../config'
import { useStarStore } from '../stores/starStore'

const store = useStarStore()

const emit = defineEmits<{
  cameraPreset: [preset: CameraPreset]
}>()

const t = computed(() => store.cameraTelemetry)

const axisMeta = computed(() =>
  store.coordinateFrame === 'galactic'
    ? [
        { key: 'X', color: '#ff6666', vec: t.value.axisX, desc: 'Gal. Center' },
        { key: 'Y', color: '#5ce68a', vec: t.value.axisY, desc: 'Gal. Rot.' },
        { key: 'Z', color: '#5aa2ff', vec: t.value.axisZ, desc: 'N. Gal. Pole' },
      ]
    : [
        { key: 'X', color: '#ff6666', vec: t.value.axisX, desc: 'Vernal Eq.' },
        { key: 'Y', color: '#5ce68a', vec: t.value.axisY, desc: 'RA 6h' },
        { key: 'Z', color: '#5aa2ff', vec: t.value.axisZ, desc: 'North Pole' },
      ],
)

// Sort back-to-front by view-space Z so overlapping gizmo arrows occlude naturally
const sortedAxes = computed(() =>
  [...axisMeta.value].sort((a, b) => a.vec[2] - b.vec[2]),
)

const scaleLabel = computed(() => {
  const pc = t.value.scaleBarPc
  const ly = (pc * PC_TO_LY).toFixed(pc < 1 ? 2 : 1)
  return `${pc} pc · ${ly} ly`
})
</script>

<template>
  <div class="hud">
    <!-- Live-rotating 3D axes gizmo + view presets -->
    <div class="hud-bottom-right">
      <div class="gizmo-card">
        <div class="gizmo-top">
          <svg width="78" height="78" viewBox="-39 -39 78 78" class="gizmo-svg" aria-hidden="true">
            <circle cx="0" cy="0" r="30" fill="rgba(10,16,32,0.45)" stroke="rgba(130,165,230,0.16)" stroke-width="1" />
            <g v-for="a in sortedAxes" :key="a.key">
              <line
                x1="0"
                y1="0"
                :x2="a.vec[0] * 24"
                :y2="-a.vec[1] * 24"
                :stroke="a.color"
                stroke-width="2"
                stroke-linecap="round"
                :opacity="0.5 + Math.max(0, a.vec[2] * 0.5)"
              />
              <circle :cx="a.vec[0] * 24" :cy="-a.vec[1] * 24" r="2.2" :fill="a.color" />
              <text
                :x="a.vec[0] * 32"
                :y="-a.vec[1] * 32 + 3.5"
                :fill="a.color"
                text-anchor="middle"
                font-size="9"
                font-weight="600"
              >
                {{ a.key }}
              </text>
            </g>
            <circle cx="0" cy="0" r="2" fill="#e6eeff" />
          </svg>
          <div class="gizmo-legend">
            <div v-for="a in axisMeta" :key="a.key" class="axis-row">
              <span class="axis-key" :style="{ color: a.color }">{{ a.key }}</span>
              <span class="axis-desc">{{ a.desc }}</span>
            </div>
            <div class="cam-dist">{{ t.distance.toFixed(1) }} pc cam</div>
          </div>
        </div>

        <div class="view-presets" role="group" aria-label="Camera views">
          <button @click="emit('cameraPreset', 'top')" title="Look down from North Pole">Top</button>
          <button @click="emit('cameraPreset', 'side-y')" title="Edge-on view">Side</button>
          <button @click="emit('cameraPreset', 'home')" title="Reset 3/4 home view">Reset</button>
        </div>
      </div>
    </div>

    <!-- Hovered star tooltip -->
    <div v-if="store.hoveredStar" class="hover-tooltip">
      <span class="hover-name">{{ store.hoveredStar.name }}</span>
      <span class="hover-meta">{{ store.hoveredStar.distance.toFixed(2) }} pc</span>
      <span class="hover-spec">{{ store.hoveredStar.spectralType }}</span>
      <span v-if="store.hoveredStar.exoplanets.length > 0" class="hover-planet">
        {{ store.hoveredStar.exoplanets.length }} planet{{ store.hoveredStar.exoplanets.length > 1 ? 's' : '' }}
      </span>
    </div>

    <!-- Dynamic focal-plane scale bar -->
    <div class="scale-bar" aria-live="polite">
      <div class="scale-line" :style="{ width: `${t.scaleBarPx.toFixed(1)}px` }" />
      <div class="scale-text">{{ scaleLabel }}</div>
    </div>
  </div>
</template>

<style scoped>
.hud {
  pointer-events: none;
  position: absolute;
  inset: 0;
  font-family: var(--font-mono);
}

.hud-bottom-right {
  position: absolute;
  bottom: 1rem;
  right: 1rem;
  pointer-events: auto;
}

.gizmo-card {
  background: rgba(6, 10, 22, 0.8);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(150, 180, 255, 0.12);
  border-radius: 10px;
  padding: 0.45rem 0.6rem;
}

.gizmo-top {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.gizmo-svg {
  display: block;
  flex-shrink: 0;
}

.gizmo-legend {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  font-size: 0.65rem;
}

.axis-row {
  display: flex;
  gap: 0.35rem;
  align-items: baseline;
  white-space: nowrap;
}

.axis-key {
  font-weight: 600;
}

.axis-desc {
  color: #8b96b0;
}

.cam-dist {
  margin-top: 0.25rem;
  color: #6b7690;
  font-variant-numeric: tabular-nums;
}

.view-presets {
  display: flex;
  gap: 0.28rem;
  margin-top: 0.4rem;
}

.view-presets button {
  flex: 1;
  padding: 0.2rem 0.4rem;
  border-radius: 5px;
  border: 1px solid rgba(150, 180, 255, 0.14);
  background: rgba(255, 255, 255, 0.04);
  color: #aebad6;
  font-family: var(--font-mono);
  font-size: 0.62rem;
  cursor: pointer;
}

.view-presets button:hover {
  background: rgba(90, 140, 220, 0.22);
  color: #eef5ff;
}

.hover-tooltip {
  position: absolute;
  top: 5.7rem;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(8, 12, 24, 0.88);
  border: 1px solid rgba(140, 180, 255, 0.22);
  color: #f0f4ff;
  padding: 0.28rem 0.72rem;
  border-radius: 999px;
  font-size: 0.76rem;
  white-space: nowrap;
  display: flex;
  gap: 0.65rem;
  align-items: baseline;
}

.hover-meta {
  color: #96a4c2;
  font-variant-numeric: tabular-nums;
}

.hover-spec {
  color: #c2d4ff;
}

.hover-planet {
  color: #88e0b8;
  font-size: 0.68rem;
}

.scale-bar {
  position: absolute;
  bottom: 0.85rem;
  left: 50%;
  transform: translateX(-50%);
  text-align: center;
}

.scale-line {
  height: 5px;
  margin: 0 auto;
  border-left: 1.5px solid rgba(190, 210, 255, 0.65);
  border-right: 1.5px solid rgba(190, 210, 255, 0.65);
  border-bottom: 1.5px solid rgba(190, 210, 255, 0.55);
  transition: width 0.1s ease-out;
}

.scale-text {
  color: #8c98b4;
  font-size: 0.63rem;
  margin-top: 0.18rem;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 768px) {
  .hud-bottom-right,
  .scale-bar,
  .hover-tooltip {
    display: none;
  }
}
</style>
