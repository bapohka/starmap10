import * as THREE from 'three'
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { CameraPreset } from '../config'

const FLY_DURATION = 1.25 // seconds
const HOME_POSITION = new THREE.Vector3(10.5, -12.5, 7.5)
const ORIGIN = new THREE.Vector3(0, 0, 0)

export class CameraManager {
  readonly camera: THREE.PerspectiveCamera

  private isFlying = false
  private flyStart = new THREE.Vector3()
  private flyEnd = new THREE.Vector3()
  private flyTargetLookAt = new THREE.Vector3()
  private flyStartLookAt = new THREE.Vector3()
  private flyProgress = 0
  private flyDuration = FLY_DURATION
  private controls: OrbitControls | null = null

  private readonly _dir = new THREE.Vector3()
  private readonly _currentLookAt = new THREE.Vector3()

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(55, aspect, 0.02, 500)
    // Astronomical Z-up frame: North Pole points straight up, XY is equator / Galactic plane
    this.camera.up.set(0, 0, 1)
    this.camera.position.copy(HOME_POSITION)
    this.camera.lookAt(ORIGIN)
  }

  /** Store OrbitControls reference for fly-to target updates. */
  setControls(controls: OrbitControls): void {
    this.controls = controls
    this.controls.target.copy(ORIGIN)
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
  }

  /** Smoothly fly the camera to look at a target position. */
  flyTo(target: THREE.Vector3, offsetDistance = 1.35, duration = FLY_DURATION): void {
    this.flyStart.copy(this.camera.position)

    this._dir.subVectors(this.camera.position, target)
    if (this._dir.lengthSq() < 0.0001) {
      this._dir.set(0.6, -0.7, 0.38)
    }
    this._dir.normalize()

    this.flyEnd.copy(target).addScaledVector(this._dir, offsetDistance)
    this.flyTargetLookAt.copy(target)

    if (this.controls) {
      this.flyStartLookAt.copy(this.controls.target)
    } else {
      this.flyStartLookAt.set(0, 0, -1).applyQuaternion(this.camera.quaternion).add(this.camera.position)
    }

    this.flyProgress = 0
    this.flyDuration = duration
    this.isFlying = true
  }

  /** Fly to a star with arrival framing comfortable enough to reveal close companions. */
  flyToStar(target: THREE.Vector3, starRadius: number, isMultiStar = false): void {
    const baseOffset = Math.max(0.95, starRadius * (isMultiStar ? 10.5 : 8.5))
    this.flyTo(target, baseOffset, FLY_DURATION)
  }

  /** Smoothly animate camera to a canonical preset angle around the origin. */
  flyToPresetView(preset: CameraPreset): void {
    this.flyStart.copy(this.camera.position)
    if (this.controls) {
      this.flyStartLookAt.copy(this.controls.target)
    } else {
      this.flyStartLookAt.copy(ORIGIN)
    }
    this.flyTargetLookAt.copy(ORIGIN)

    if (preset === 'top') {
      // Slight -Y nudge avoids degenerate Z-up lookAt singularity
      this.flyEnd.set(0, -0.05, 22)
    } else if (preset === 'side-x') {
      this.flyEnd.set(22, 0, 0.05)
    } else if (preset === 'side-y') {
      this.flyEnd.set(0, -22, 0.05)
    } else {
      this.flyEnd.copy(HOME_POSITION)
    }

    this.flyProgress = 0
    this.flyDuration = 0.95
    this.isFlying = true
  }

  /** Advance active fly-to animation. Returns true while animating. */
  update(delta: number): boolean {
    if (!this.isFlying) return false

    this.flyProgress += delta / this.flyDuration
    const t = Math.min(this.flyProgress, 1)

    // Cubic ease-in-out
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

    this.camera.position.lerpVectors(this.flyStart, this.flyEnd, ease)
    this._currentLookAt.lerpVectors(this.flyStartLookAt, this.flyTargetLookAt, ease)

    if (this.controls) {
      this.controls.target.copy(this._currentLookAt)
    }
    this.camera.lookAt(this._currentLookAt)

    if (t >= 1) {
      this.isFlying = false
    }

    return true
  }

  get flying(): boolean {
    return this.isFlying
  }

  stopFly(): void {
    this.isFlying = false
  }
}
