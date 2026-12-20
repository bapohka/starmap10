import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { CameraPreset, CoordinateFrame, LabelsMode } from '../config'
import { updateStarPositions, visualRadius } from '../math'
import { BackgroundStarfield } from './BackgroundStarfield'
import { CameraManager } from './CameraManager'
import { InteractionManager } from './InteractionManager'
import { OverlayRenderer } from './OverlayRenderer'
import { SpatialGuides } from './SpatialGuides'
import { StarRenderer } from './StarRenderer'
import { SUN_STAR_DATA, SunObject } from './SunObject'
import type { BinaryLink, CameraTelemetry, StarData } from '../types/star'

const SCALE_STEPS_PC = [0.1, 0.2, 0.5, 1, 2, 5, 10] as const
const _basisX = new THREE.Vector3()
const _basisY = new THREE.Vector3()
const _basisZ = new THREE.Vector3()
const _invCamQuat = new THREE.Quaternion()

export class SceneManager {
  readonly scene: THREE.Scene
  readonly renderer: THREE.WebGLRenderer
  readonly cameraManager: CameraManager
  readonly controls: OrbitControls
  readonly starRenderer: StarRenderer
  readonly sun: SunObject
  readonly interaction: InteractionManager
  readonly backgroundStarfield: BackgroundStarfield
  readonly spatialGuides: SpatialGuides
  readonly overlay: OverlayRenderer

  onCameraChange: ((telemetry: CameraTelemetry) => void) | null = null

  private canvas: HTMLCanvasElement
  private overlayCanvas: HTMLCanvasElement
  private animationId: number | null = null
  private timer = new THREE.Timer()
  private width = 1
  private height = 1

  private allStars: StarData[] = []
  private visibleStars: StarData[] = []
  private binaryLinks: BinaryLink[] = []

  private timeYears = 0
  private frame: CoordinateFrame = 'equatorial'
  private starScale = 1.0
  private separateBinaries = true
  private labelsMode: LabelsMode = 'smart'

  private lastCamSig = ''
  private onContextLost: (e: Event) => void
  private onContextRestored: () => void

  constructor(canvas: HTMLCanvasElement, overlayCanvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.overlayCanvas = overlayCanvas
    this.width = canvas.clientWidth || window.innerWidth
    this.height = canvas.clientHeight || window.innerHeight

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x02040d)

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(this.width, this.height, false)

    this.onContextLost = (e: Event) => {
      e.preventDefault()
      console.warn('WebGL context lost — rendering paused')
      this.stop()
    }
    this.onContextRestored = () => {
      console.info('WebGL context restored — resuming rendering')
      this.start()
    }
    canvas.addEventListener('webglcontextlost', this.onContextLost)
    canvas.addEventListener('webglcontextrestored', this.onContextRestored)

    this.cameraManager = new CameraManager(this.width / this.height)

    this.controls = new OrbitControls(this.cameraManager.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.06
    this.controls.minDistance = 0.3
    this.controls.maxDistance = 42
    this.cameraManager.setControls(this.controls)

    // Milky Way background
    this.backgroundStarfield = new BackgroundStarfield()
    this.scene.add(this.backgroundStarfield.group)

    // Polar grid, 10pc shell, drop-lines, binary tethers, velocity trails
    this.spatialGuides = new SpatialGuides()
    this.scene.add(this.spatialGuides.group)

    // Sun at origin
    this.sun = new SunObject(this.starScale)
    this.scene.add(this.sun.group)

    // 2-layer procedural shader stars
    this.starRenderer = new StarRenderer()

    // Interaction raycaster
    this.interaction = new InteractionManager(this.cameraManager.camera, this.starRenderer)
    this.interaction.setSunTarget(this.sun.getHitObject(), SUN_STAR_DATA)

    // Crisp HiDPI 2D overlay
    this.overlay = new OverlayRenderer(overlayCanvas)
    this.overlay.resize(this.width, this.height)
  }

  /** Build the renderer once from the single-source unified catalog. */
  loadStars(stars: StarData[]): void {
    this.allStars = stars
    this.binaryLinks = updateStarPositions(this.allStars, {
      timeYears: this.timeYears,
      frame: this.frame,
      starScale: this.starScale,
      separateBinaries: this.separateBinaries,
    })

    const group = this.starRenderer.build(this.allStars, this.starScale)
    this.scene.add(group)
    this.visibleStars = [...this.starRenderer.getStars()]
    this.refreshGuidesAndBounds()
  }

  /** Update visible stars from store filter (exact match between store & 3D scene). */
  setVisibleStars(stars: StarData[]): void {
    this.visibleStars = stars.filter((s) => s.distance > 0.001)
    this.starRenderer.setVisibleStars(this.visibleStars, this.starScale)
    this.refreshGuidesAndBounds()
  }

  /** Update layout parameters (frame, time offset, starScale, separateBinaries) in-place. */
  updateLayout(params: {
    timeYears: number
    frame: CoordinateFrame
    starScale: number
    separateBinaries: boolean
  }): void {
    const frameChanged = this.frame !== params.frame
    this.timeYears = params.timeYears
    this.frame = params.frame
    this.starScale = params.starScale
    this.separateBinaries = params.separateBinaries

    this.binaryLinks = updateStarPositions(this.allStars, {
      timeYears: this.timeYears,
      frame: this.frame,
      starScale: this.starScale,
      separateBinaries: this.separateBinaries,
    })

    if (frameChanged) {
      this.backgroundStarfield.setCoordinateFrame(this.frame)
    }

    this.sun.setScale(this.starScale)
    this.starRenderer.updateTransforms(this.starScale)
    this.refreshGuidesAndBounds()
  }

  setLabelsMode(mode: LabelsMode): void {
    this.labelsMode = mode
  }

  setShowDropLines(visible: boolean): void {
    this.spatialGuides.setShowDropLines(visible)
    this.spatialGuides.update(
      this.visibleStars,
      this.binaryLinks,
      this.frame,
      this.interaction.getSelected(),
      this.interaction.getHovered(),
    )
  }

  setShowVelocityTrails(visible: boolean): void {
    this.spatialGuides.setShowVelocityTrails(visible)
    this.spatialGuides.update(
      this.visibleStars,
      this.binaryLinks,
      this.frame,
      this.interaction.getSelected(),
      this.interaction.getHovered(),
    )
  }

  flyToStar(star: StarData): void {
    const target = new THREE.Vector3(star.x, star.y, star.z)
    const radius =
      star.id === 'Sun' ? 0.065 * this.starScale : visualRadius(star.absMag, this.starScale)
    this.cameraManager.flyToStar(target, radius, star.siblingIds.length > 1)
  }

  flyToPresetView(preset: CameraPreset): void {
    this.cameraManager.flyToPresetView(preset)
  }

  private refreshGuidesAndBounds(): void {
    this.starRenderer.refreshBounds()
    this.spatialGuides.update(
      this.visibleStars,
      this.binaryLinks,
      this.frame,
      this.interaction.getSelected(),
      this.interaction.getHovered(),
    )
  }

  private computeAndEmitTelemetry(): void {
    if (!this.onCameraChange) return
    const cam = this.cameraManager.camera
    const p = cam.position
    const sig = `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)},${this.controls.target.x.toFixed(2)},${this.controls.target.y.toFixed(2)},${this.controls.target.z.toFixed(2)},${this.width}x${this.height}`
    if (sig === this.lastCamSig) return
    this.lastCamSig = sig

    // Rotate world basis axes into camera view space for live-rotating gizmo
    _invCamQuat.copy(cam.quaternion).invert()
    _basisX.set(1, 0, 0).applyQuaternion(_invCamQuat)
    _basisY.set(0, 1, 0).applyQuaternion(_invCamQuat)
    _basisZ.set(0, 0, 1).applyQuaternion(_invCamQuat)

    // True dynamic focal-plane scale bar at controls.target distance
    const targetDistance = Math.max(0.1, cam.position.distanceTo(this.controls.target))
    const vFovRad = (cam.fov * Math.PI) / 180
    const worldHeightAtTarget = 2 * targetDistance * Math.tan(vFovRad / 2)
    const pxPerPc = this.height / worldHeightAtTarget

    let bestPc: number = 1
    for (const step of SCALE_STEPS_PC) {
      bestPc = step
      const px = step * pxPerPc
      if (px >= 56 && px <= 145) break
    }
    const scaleBarPx = Math.max(36, Math.min(180, bestPc * pxPerPc))

    this.onCameraChange({
      x: Math.round(p.x * 100) / 100,
      y: Math.round(p.y * 100) / 100,
      z: Math.round(p.z * 100) / 100,
      distance: Math.round(p.length() * 100) / 100,
      targetDistance,
      axisX: [_basisX.x, _basisX.y, _basisX.z],
      axisY: [_basisY.x, _basisY.y, _basisY.z],
      axisZ: [_basisZ.x, _basisZ.y, _basisZ.z],
      scaleBarPx,
      scaleBarPc: bestPc,
    })
  }

  start(): void {
    if (this.animationId !== null) return
    this.timer.connect(document)
    this.timer.reset()

    const animate = (timestamp?: number): void => {
      this.animationId = requestAnimationFrame(animate)

      try {
        this.timer.update(timestamp)
        const delta = Math.min(this.timer.getDelta(), 0.1)
        const elapsed = this.timer.getElapsed()

        const isFlying = this.cameraManager.update(delta)
        if (!isFlying) {
          this.controls.update()
        }

        this.renderer.render(this.scene, this.cameraManager.camera)

        this.overlay.render({
          camera: this.cameraManager.camera,
          visibleStars: this.visibleStars,
          selectedStar: this.interaction.getSelected(),
          hoveredStar: this.interaction.getHovered(),
          measureAnchor: this.interaction.getMeasureAnchor(),
          measureEnd: this.interaction.getMeasureEnd(),
          labelsMode: this.labelsMode,
          starScale: this.starScale,
          timeYears: this.timeYears,
          timeSec: elapsed,
        })

        this.computeAndEmitTelemetry()
      } catch (err) {
        console.error('Render loop error:', err)
        this.stop()
      }
    }
    animate()
  }

  stop(): void {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId)
      this.animationId = null
    }
  }

  resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return
    this.width = width
    this.height = height
    this.cameraManager.setAspect(width / height)
    this.renderer.setSize(width, height, false)
    this.overlay.resize(width, height)
    this.lastCamSig = ''
  }

  dispose(): void {
    this.stop()
    this.timer.dispose()
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost)
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored)
    this.controls.dispose()
    this.interaction.dispose()
    this.starRenderer.disposeAll()
    this.sun.dispose()
    this.backgroundStarfield.dispose()
    this.spatialGuides.dispose()
    this.renderer.dispose()
    // Keep overlayCanvas reference clean
    this.overlayCanvas.width = 0
    this.overlayCanvas.height = 0
  }
}
