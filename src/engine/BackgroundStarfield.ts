import * as THREE from 'three'
import { EQ_TO_GAL_MATRIX, type CoordinateFrame } from '../config'

/** Box-Muller Gaussian sample for realistic Milky Way latitude concentration. */
function gaussianRandom(): number {
  const u1 = Math.max(1e-7, Math.random())
  const u2 = Math.random()
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2)
}

/**
 * Procedural Milky Way background sky sphere.
 * Built natively in Galactic coordinates (band along XY plane, z = 0)
 * and rotated into Equatorial frame when frame === 'equatorial'.
 */
export class BackgroundStarfield {
  readonly group: THREE.Group

  private starGeometry: THREE.BufferGeometry
  private starMaterial: THREE.PointsMaterial
  private nebulaGeometry: THREE.BufferGeometry
  private nebulaMaterial: THREE.PointsMaterial
  private eqRotationQuat: THREE.Quaternion

  constructor(count = 7500, radius = 185) {
    this.group = new THREE.Group()
    this.group.name = 'BackgroundMilkyWay'

    // Inverse (transpose) of EQ_TO_GAL_MATRIX rotates Galactic → Equatorial
    const m = EQ_TO_GAL_MATRIX
    const galToEqMat = new THREE.Matrix4().set(
      m[0][0], m[1][0], m[2][0], 0,
      m[0][1], m[1][1], m[2][1], 0,
      m[0][2], m[1][2], m[2][2], 0,
      0,       0,       0,       1,
    )
    this.eqRotationQuat = new THREE.Quaternion().setFromRotationMatrix(galToEqMat)

    // ─── Distant stars (65% Galactic disk, 35% isotropic halo) ───────────────
    this.starGeometry = new THREE.BufferGeometry()
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const color = new THREE.Color()

    for (let i = 0; i < count; i++) {
      const inBand = i < count * 0.65
      const l = Math.random() * Math.PI * 2
      let b: number
      if (inBand) {
        // Concentration toward Galactic plane + slight bulge near l = 0 (Galactic Center)
        const centerWeight = 0.6 + 0.4 * Math.cos(l)
        b = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, gaussianRandom() * 0.16 * centerWeight))
      } else {
        b = Math.asin(2 * Math.random() - 1)
      }

      const r = radius * (0.9 + Math.random() * 0.18)
      const cosB = Math.cos(b)
      positions[i * 3] = r * cosB * Math.cos(l)
      positions[i * 3 + 1] = r * cosB * Math.sin(l)
      positions[i * 3 + 2] = r * Math.sin(b)

      const brightness = inBand ? 0.35 + Math.random() * 0.55 : 0.25 + Math.random() * 0.55
      const temp = Math.random()
      if (temp < 0.58) {
        color.setHSL(0.6 + Math.random() * 0.08, 0.25, brightness)
      } else if (temp < 0.86) {
        color.setHSL(0.11 + Math.random() * 0.05, 0.35, brightness)
      } else {
        color.setHSL(0.05 + Math.random() * 0.04, 0.55, brightness * 0.9)
      }

      colors[i * 3] = color.r
      colors[i * 3 + 1] = color.g
      colors[i * 3 + 2] = color.b
    }

    this.starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    this.starGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))

    this.starMaterial = new THREE.PointsMaterial({
      size: 0.95,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      map: this.createSoftTexture(64, 0.15),
    })

    const starPoints = new THREE.Points(this.starGeometry, this.starMaterial)
    starPoints.renderOrder = -2
    this.group.add(starPoints)

    // ─── Subtle Milky Way dust/glow band ───────────────────────────────────
    const puffCount = 190
    this.nebulaGeometry = new THREE.BufferGeometry()
    const puffPos = new Float32Array(puffCount * 3)
    const puffCol = new Float32Array(puffCount * 3)

    for (let i = 0; i < puffCount; i++) {
      const l = Math.random() * Math.PI * 2
      const b = gaussianRandom() * 0.12
      const r = radius * 1.05
      const cosB = Math.cos(b)
      puffPos[i * 3] = r * cosB * Math.cos(l)
      puffPos[i * 3 + 1] = r * cosB * Math.sin(l)
      puffPos[i * 3 + 2] = r * Math.sin(b)

      // Warmer core glow toward Galactic Center (l ≈ 0), cooler blue-indigo elsewhere
      const towardCenter = Math.max(0, Math.cos(l))
      color.setRGB(
        0.16 + towardCenter * 0.18,
        0.2 + towardCenter * 0.1,
        0.38 - towardCenter * 0.06,
      )
      puffCol[i * 3] = color.r
      puffCol[i * 3 + 1] = color.g
      puffCol[i * 3 + 2] = color.b
    }

    this.nebulaGeometry.setAttribute('position', new THREE.BufferAttribute(puffPos, 3))
    this.nebulaGeometry.setAttribute('color', new THREE.BufferAttribute(puffCol, 3))

    this.nebulaMaterial = new THREE.PointsMaterial({
      size: 62,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      map: this.createSoftTexture(128, 0.0),
    })

    const nebulaPoints = new THREE.Points(this.nebulaGeometry, this.nebulaMaterial)
    nebulaPoints.renderOrder = -3
    this.group.add(nebulaPoints)

    this.setCoordinateFrame('equatorial')
  }

  /** Align the Milky Way band with the active coordinate frame. */
  setCoordinateFrame(frame: CoordinateFrame): void {
    if (frame === 'galactic') {
      this.group.quaternion.identity()
    } else {
      this.group.quaternion.copy(this.eqRotationQuat)
    }
  }

  private createSoftTexture(size: number, coreStop: number): THREE.Texture {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    const c = size / 2
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c)
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)')
    if (coreStop > 0) {
      grad.addColorStop(coreStop, 'rgba(235, 240, 255, 0.72)')
      grad.addColorStop(0.45, 'rgba(170, 195, 255, 0.18)')
    } else {
      grad.addColorStop(0.35, 'rgba(180, 200, 255, 0.35)')
    }
    grad.addColorStop(1.0, 'rgba(120, 150, 255, 0.0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)

    const tex = new THREE.CanvasTexture(canvas)
    tex.needsUpdate = true
    return tex
  }

  dispose(): void {
    this.starGeometry.dispose()
    this.starMaterial.map?.dispose()
    this.starMaterial.dispose()
    this.nebulaGeometry.dispose()
    this.nebulaMaterial.map?.dispose()
    this.nebulaMaterial.dispose()
  }
}
