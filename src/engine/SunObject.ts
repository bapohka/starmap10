import * as THREE from 'three'
import { STAR_BASE_RADIUS, SUN_ABS_MAG } from '../config'
import type { StarData } from '../types/star'

/** The Sun as a selectable StarData record at the origin (0, 0, 0). */
export const SUN_STAR_DATA: StarData = {
  id: 'Sun',
  name: 'Sun',
  aliases: ['Sol', 'Terra Host'],
  objectCategory: 'star',
  systemId: '0',
  systemName: 'Solar System',
  siblingIds: ['Sun'],
  exoplanets: [],
  exoplanetCount: 8,
  comment: 'Reference star at the origin of the 10-parsec map.',
  ra: 0,
  dec: 0,
  parallax: 0,
  parallaxError: 0,
  distance: 0,
  pmRa: 0,
  pmDec: 0,
  rv: 0,
  hasRv: true,
  appMag: -26.74,
  absMag: SUN_ABS_MAG,
  bv: 0.656,
  luminosity: 1,
  spectralType: 'G2V',
  temperature: 5772,
  trueEqX: 0,
  trueEqY: 0,
  trueEqZ: 0,
  baseEqX: 0,
  baseEqY: 0,
  baseEqZ: 0,
  velEqX: 0,
  velEqY: 0,
  velEqZ: 0,
  x: 0,
  y: 0,
  z: 0,
  isNotable: true,
  isMainCatalogStar: true,
}

const CORE_VERT = /* glsl */ `
  varying vec3 vNormalView;
  void main() {
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const CORE_FRAG = /* glsl */ `
  varying vec3 vNormalView;
  void main() {
    float mu = clamp(dot(normalize(vNormalView), vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
    vec3 col = mix(vec3(1.0, 0.72, 0.3), vec3(1.0, 0.99, 0.92), pow(mu, 0.9));
    gl_FragColor = vec4(col, 1.0);
  }
`

/**
 * Special Sun object at the origin (0, 0, 0) scaled harmoniously with the
 * enlarged star radii. Labels are rendered by OverlayRenderer for crisp HiDPI text.
 */
export class SunObject {
  readonly group: THREE.Group

  private sphere: THREE.Mesh
  private innerGlow: THREE.Sprite
  private outerGlow: THREE.Sprite
  private glowTexture: THREE.Texture
  private hitSphere: THREE.Mesh

  constructor(initialScale = 1.0) {
    this.group = new THREE.Group()
    this.group.name = 'Sun'

    const sphereGeo = new THREE.SphereGeometry(1, 24, 24)
    const sphereMat = new THREE.ShaderMaterial({
      vertexShader: CORE_VERT,
      fragmentShader: CORE_FRAG,
      toneMapped: false,
    })
    this.sphere = new THREE.Mesh(sphereGeo, sphereMat)
    this.group.add(this.sphere)

    this.glowTexture = this.createGlowTexture()

    const innerMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0xffe8a8,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.92,
      toneMapped: false,
    })
    this.innerGlow = new THREE.Sprite(innerMat)
    this.innerGlow.renderOrder = 1
    this.group.add(this.innerGlow)

    const outerMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0xffb85c,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.34,
      toneMapped: false,
    })
    this.outerGlow = new THREE.Sprite(outerMat)
    this.outerGlow.renderOrder = 1
    this.group.add(this.outerGlow)

    const hitGeo = new THREE.SphereGeometry(1, 12, 12)
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
    this.hitSphere = new THREE.Mesh(hitGeo, hitMat)
    this.hitSphere.name = 'SunHit'
    this.group.add(this.hitSphere)

    this.setScale(initialScale)
  }

  /** Scale Sun core, corona, and hit target proportionally with starScale. */
  setScale(starScale: number): void {
    const coreRadius = STAR_BASE_RADIUS * 1.18 * starScale
    this.sphere.scale.setScalar(coreRadius)
    this.innerGlow.scale.setScalar(coreRadius * 6.5)
    this.outerGlow.scale.setScalar(coreRadius * 13.0)
    this.hitSphere.scale.setScalar(Math.max(0.11, coreRadius * 1.85))
  }

  getHitObject(): THREE.Object3D {
    return this.hitSphere
  }

  private createGlowTexture(): THREE.Texture {
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size

    const ctx = canvas.getContext('2d')!
    const center = size / 2
    const gradient = ctx.createRadialGradient(center, center, 0, center, center, center)
    gradient.addColorStop(0.0, 'rgba(255, 255, 235, 1.0)')
    gradient.addColorStop(0.12, 'rgba(255, 240, 185, 0.85)')
    gradient.addColorStop(0.32, 'rgba(255, 210, 130, 0.35)')
    gradient.addColorStop(0.62, 'rgba(255, 175, 85, 0.08)')
    gradient.addColorStop(1.0, 'rgba(255, 140, 60, 0.0)')

    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)

    const texture = new THREE.CanvasTexture(canvas)
    texture.needsUpdate = true
    return texture
  }

  dispose(): void {
    this.sphere.geometry.dispose()
    ;(this.sphere.material as THREE.Material).dispose()
    this.innerGlow.material.dispose()
    this.outerGlow.material.dispose()
    this.glowTexture.dispose()
    this.hitSphere.geometry.dispose()
    ;(this.hitSphere.material as THREE.Material).dispose()
  }
}
