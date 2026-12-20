import * as THREE from 'three'
import type { StarRenderer } from './StarRenderer'
import type { StarData } from '../types/star'

const TAP_TOLERANCE_NDC = 0.048

/**
 * Handles picking/raycasting for hover, click selection, and measurement state.
 * Visual rings, dashed tape line, and crisp distance pill are rendered by OverlayRenderer.
 */
export class InteractionManager {
  private raycaster = new THREE.Raycaster()
  private mouse = new THREE.Vector2()
  private readonly _projected = new THREE.Vector3()
  private camera: THREE.PerspectiveCamera
  private starRenderer: StarRenderer

  private selectedStar: StarData | null = null
  private hoveredStar: StarData | null = null
  private measureAnchor: StarData | null = null
  private measureEnd: StarData | null = null

  private sunTarget: THREE.Object3D | null = null
  private sunData: StarData | null = null

  onStarSelect: ((star: StarData) => void) | null = null
  onStarHover: ((star: StarData | null) => void) | null = null
  onMeasureStart: ((star: StarData) => void) | null = null
  onMeasureComplete: ((starA: StarData, starB: StarData) => void) | null = null

  constructor(camera: THREE.PerspectiveCamera, starRenderer: StarRenderer) {
    this.camera = camera
    this.starRenderer = starRenderer
  }

  setSunTarget(target: THREE.Object3D, data: StarData): void {
    this.sunTarget = target
    this.sunData = data
  }

  /** Raycast at NDC coordinates against instanced star cores + Sun hit sphere. */
  raycast(ndcX: number, ndcY: number): StarData | undefined {
    this.mouse.set(ndcX, ndcY)
    this.raycaster.setFromCamera(this.mouse, this.camera)

    let bestDist = Infinity
    let bestStar: StarData | undefined

    const mesh = this.starRenderer.getMesh()
    if (mesh) {
      const intersects = this.raycaster.intersectObject(mesh)
      const hit = intersects[0]
      if (hit && hit.instanceId !== undefined) {
        const star = this.starRenderer.getStarByIndex(hit.instanceId)
        if (star) {
          bestDist = hit.distance
          bestStar = star
        }
      }
    }

    if (this.sunTarget && this.sunData) {
      const sunHit = this.raycaster.intersectObject(this.sunTarget)[0]
      if (sunHit && sunHit.distance < bestDist) {
        bestStar = this.sunData
      }
    }

    return bestStar
  }

  /** Fallback nearest-star search in projected screen space for touch/imprecise clicks. */
  private nearestStar(ndcX: number, ndcY: number, tolerance = TAP_TOLERANCE_NDC): StarData | undefined {
    const aspect = this.camera.aspect || 1
    let best: StarData | undefined
    let bestDistSq = tolerance * tolerance

    const consider = (star: StarData): void => {
      this._projected.set(star.x, star.y, star.z).project(this.camera)
      if (this._projected.z < -1 || this._projected.z > 1) return
      const dx = (this._projected.x - ndcX) * aspect
      const dy = this._projected.y - ndcY
      const distSq = dx * dx + dy * dy
      if (distSq < bestDistSq) {
        bestDistSq = distSq
        best = star
      }
    }

    for (const star of this.starRenderer.getVisibleStars()) consider(star)
    if (this.sunData) consider(this.sunData)
    return best
  }

  handleHover(ndcX: number, ndcY: number): void {
    // Use raycast first, then a tight screen-space fallback so small dwarfs hover effortlessly
    const star = this.raycast(ndcX, ndcY) ?? this.nearestStar(ndcX, ndcY, 0.025) ?? null
    if (star?.id === this.hoveredStar?.id) return
    this.hoveredStar = star
    this.onStarHover?.(star)
  }

  handleClick(ndcX: number, ndcY: number, shiftKey: boolean): void {
    const star = this.raycast(ndcX, ndcY) ?? this.nearestStar(ndcX, ndcY)
    if (!star) return

    if (shiftKey || this.measureAnchor !== null) {
      if (!this.measureAnchor) {
        this.startMeasure(star)
      } else if (this.measureAnchor.id !== star.id) {
        this.completeMeasure(star)
      }
      return
    }

    this.select(star)
  }

  select(star: StarData | null): void {
    this.selectedStar = star
    if (star) {
      this.onStarSelect?.(star)
    }
  }

  startMeasure(star: StarData): void {
    this.measureAnchor = star
    this.measureEnd = null
    this.onMeasureStart?.(star)
  }

  completeMeasure(starB: StarData): void {
    if (!this.measureAnchor) return
    const starA = this.measureAnchor
    this.measureEnd = starB
    this.onMeasureComplete?.(starA, starB)
  }

  clearMeasure(): void {
    this.measureAnchor = null
    this.measureEnd = null
  }

  getSelected(): StarData | null {
    return this.selectedStar
  }

  getHovered(): StarData | null {
    return this.hoveredStar
  }

  getMeasureAnchor(): StarData | null {
    return this.measureAnchor
  }

  getMeasureEnd(): StarData | null {
    return this.measureEnd
  }

  dispose(): void {
    this.selectedStar = null
    this.hoveredStar = null
    this.measureAnchor = null
    this.measureEnd = null
  }
}
