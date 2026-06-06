import * as THREE from 'three'
import type { StarData } from './StarSystem'

/**
 * The Sun as a selectable StarData record. It sits at the origin (the map's
 * reference point), so RA/Dec/parallax are not meaningful and are left at 0.
 * Photometry uses the Sun's canonical values.
 */
export const SUN_STAR_DATA: StarData = {
  id: 'Sun',
  name: 'Sun',
  ra: 0,
  dec: 0,
  parallax: 0,
  distance: 0,
  appMag: -26.74,
  absMag: 4.83,
  bv: 0.63,
  luminosity: 1,
  spectralType: 'G2V',
  temperature: 5772,
  x: 0,
  y: 0,
  z: 0,
}

/** Radius (pc) of the invisible sphere used to make the Sun easy to click/tap. */
const SUN_HIT_RADIUS = 0.08

/**
 * Special Sun object at origin (0,0,0) with:
 * - A bright emissive sphere
 * - A billboard glow sprite (faked lens flare)
 * - A point light illuminating nearby geometry
 * - An invisible hit sphere so it can be selected like any star
 */
export class SunObject {
  readonly group: THREE.Group
  private sphere: THREE.Mesh
  private glowSprite: THREE.Sprite
  private pointLight: THREE.PointLight
  private glowTexture: THREE.Texture
  private labelSprite: THREE.Sprite
  private labelTexture: THREE.Texture
  private hitSphere: THREE.Mesh

  constructor() {
    this.group = new THREE.Group()
    this.group.name = 'Sun'

    // --- Bright sphere ---
    const sphereGeo = new THREE.SphereGeometry(0.02, 24, 24)
    const sphereMat = new THREE.MeshBasicMaterial({
      color: 0xfff8e7,
      toneMapped: false,
    })
    this.sphere = new THREE.Mesh(sphereGeo, sphereMat)
    this.group.add(this.sphere)

    // --- Glow sprite (procedural texture) ---
    this.glowTexture = this.createGlowTexture()
    const spriteMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0xffffcc,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
    this.glowSprite = new THREE.Sprite(spriteMat)
    this.glowSprite.scale.setScalar(0.25)
    this.group.add(this.glowSprite)

    // --- Second larger, fainter glow layer for lens flare effect ---
    const outerGlowMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0xffeebb,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.3,
      toneMapped: false,
    })
    const outerGlow = new THREE.Sprite(outerGlowMat)
    outerGlow.scale.setScalar(0.5)
    this.group.add(outerGlow)

    // --- Third flare ring ---
    const ringGlowMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0xffddaa,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.1,
      toneMapped: false,
    })
    const ringGlow = new THREE.Sprite(ringGlowMat)
    ringGlow.scale.setScalar(0.8)
    this.group.add(ringGlow)

    // --- Point light ---
    this.pointLight = new THREE.PointLight(0xfff4e0, 2, 15, 1.5)
    this.group.add(this.pointLight)

    // --- Always-on "Sun" label ---
    this.labelTexture = this.createLabelTexture('Sun')
    const labelMat = new THREE.SpriteMaterial({
      map: this.labelTexture,
      transparent: true,
      depthWrite: false,
      depthTest: false, // always visible, never occluded by the glow
      sizeAttenuation: false, // constant on-screen size at any zoom
      toneMapped: false,
    })
    this.labelSprite = new THREE.Sprite(labelMat)
    // Constant screen-space size; aspect set from the label texture so the
    // text isn't stretched. Slightly above the Sun so it reads as a marker.
    const labelCanvas = this.labelTexture.image as HTMLCanvasElement
    const labelAspect = labelCanvas.width / labelCanvas.height
    const labelHeight = 0.045
    this.labelSprite.scale.set(labelHeight * labelAspect, labelHeight, 1)
    this.labelSprite.position.set(0, 0.06, 0)
    this.labelSprite.center.set(0.5, 0)
    this.labelSprite.name = 'SunLabel'
    this.group.add(this.labelSprite)

    // --- Invisible hit sphere (larger than the bright sphere) for selection ---
    const hitGeo = new THREE.SphereGeometry(SUN_HIT_RADIUS, 12, 12)
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
    this.hitSphere = new THREE.Mesh(hitGeo, hitMat)
    this.hitSphere.name = 'SunHit'
    this.group.add(this.hitSphere)
  }

  /** The object to raycast against for selecting the Sun. */
  getHitObject(): THREE.Object3D {
    return this.hitSphere
  }

  /** Render a soft-glow text label onto a canvas texture. */
  private createLabelTexture(text: string): THREE.Texture {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    const fontSize = 56
    const padding = 20
    const font = `600 ${fontSize}px 'IBM Plex Mono', ui-monospace, monospace`

    ctx.font = font
    const textWidth = ctx.measureText(text).width
    canvas.width = Math.ceil(textWidth + padding * 2)
    canvas.height = fontSize + padding * 2

    // Re-apply after the resize clears the context
    ctx.font = font
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.shadowColor = 'rgba(255, 200, 80, 0.8)'
    ctx.shadowBlur = 12
    ctx.fillStyle = '#fff4d6'
    ctx.fillText(text, canvas.width / 2, canvas.height / 2)

    const texture = new THREE.CanvasTexture(canvas)
    texture.needsUpdate = true
    return texture
  }

  /**
   * Generate a procedural radial gradient texture for the glow effect.
   * Creates a soft, circular falloff suitable for additive blending.
   */
  private createGlowTexture(): THREE.Texture {
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size

    const ctx = canvas.getContext('2d')!
    const center = size / 2
    const gradient = ctx.createRadialGradient(
      center, center, 0,
      center, center, center,
    )

    gradient.addColorStop(0, 'rgba(255, 255, 230, 1.0)')
    gradient.addColorStop(0.1, 'rgba(255, 255, 200, 0.8)')
    gradient.addColorStop(0.3, 'rgba(255, 240, 180, 0.4)')
    gradient.addColorStop(0.6, 'rgba(255, 220, 150, 0.1)')
    gradient.addColorStop(1.0, 'rgba(255, 200, 100, 0.0)')

    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)

    const texture = new THREE.CanvasTexture(canvas)
    texture.needsUpdate = true
    return texture
  }

  dispose(): void {
    this.sphere.geometry.dispose()
    ;(this.sphere.material as THREE.MeshBasicMaterial).dispose()
    this.glowTexture.dispose()
    this.labelTexture.dispose()
    this.hitSphere.geometry.dispose()
    ;(this.hitSphere.material as THREE.Material).dispose()
    this.pointLight.dispose()

    // Dispose all sprite materials (covers glowSprite, outerGlow, ringGlow)
    this.group.traverse((child) => {
      if (child instanceof THREE.Sprite) {
        child.material.dispose()
      }
    })
  }
}
