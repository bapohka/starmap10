import * as THREE from 'three'
import { STAR_HALO_MULTIPLIER } from '../config'
import { bvToRgb, spectralToBv, visualRadius } from '../math/astronomy'
import type { StarData } from '../types/star'

// Scratch objects reused on every transform update (zero hot-path allocations)
const _matrix = new THREE.Matrix4()
const _position = new THREE.Vector3()
const _quaternion = new THREE.Quaternion()
const _scale = new THREE.Vector3()

const CORE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aStarColor;
  varying vec3 vColor;
  varying vec3 vNormalView;

  void main() {
    vColor = aStarColor;
    vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`

const CORE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying vec3 vNormalView;

  void main() {
    // Limb darkening: white-hot incandescent center fading to rich spectral edge
    float mu = clamp(dot(normalize(vNormalView), vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
    float centerBoost = pow(mu, 1.35);
    vec3 coreWhite = mix(vColor, vec3(1.0, 0.99, 0.96), 0.78);
    vec3 rimColor = vColor * 1.18;
    vec3 finalColor = mix(rimColor, coreWhite, centerBoost);
    gl_FragColor = vec4(finalColor, 1.0);
  }
`

const HALO_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aStarColor;
  attribute float aStarSpike;
  varying vec3 vColor;
  varying float vSpike;
  varying vec2 vUvLocal;

  void main() {
    vColor = aStarColor;
    vSpike = aStarSpike;
    vUvLocal = position.xy;

    // Billboard directly in camera view space using column-0 scale from instanceMatrix
    vec4 mvCenter = viewMatrix * modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float quadScale = length(vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]));
    mvCenter.xy += position.xy * quadScale;
    gl_Position = projectionMatrix * mvCenter;
  }
`

const HALO_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vSpike;
  varying vec2 vUvLocal;

  void main() {
    float r = length(vUvLocal);
    if (r > 1.0) discard;

    float corona = exp(-r * 3.8) * smoothstep(1.0, 0.08, r);
    float inner = exp(-r * 8.5);
    float spikeX = exp(-abs(vUvLocal.y) * 34.0) * exp(-r * 2.5);
    float spikeY = exp(-abs(vUvLocal.x) * 34.0) * exp(-r * 2.5);
    float spikes = vSpike * (spikeX + spikeY) * 0.52;

    vec3 rgb = vColor * (corona * 0.88 + spikes) + mix(vColor, vec3(1.0), 0.65) * inner * 0.58;
    float alpha = clamp(corona * 0.9 + inner * 0.8 + spikes, 0.0, 1.0);
    gl_FragColor = vec4(rgb, alpha);
  }
`

/**
 * 2-layer procedural shader star renderer:
 *  - coreMesh: instanced 3D photosphere spheres (limb-darkened + exact CPU raycasting)
 *  - haloMesh: instanced GPU-billboarded glow coronas + 4-point diffraction spikes
 *
 * Uses explicit custom attributes (`aStarColor`, `aStarSpike`) to avoid any
 * Three.js internal shader-chunk collision with built-in `instanceColor`.
 */
export class StarRenderer {
  readonly group: THREE.Group

  private coreMesh: THREE.InstancedMesh | null = null
  private haloMesh: THREE.InstancedMesh | null = null
  private coreBaseGeometry: THREE.SphereGeometry
  private haloBaseGeometry: THREE.PlaneGeometry
  private coreMaterial: THREE.ShaderMaterial
  private haloMaterial: THREE.ShaderMaterial

  private allStars: StarData[] = []
  private visibleStars: StarData[] = []
  private indexToStar = new Map<number, StarData>()

  private coreColorAttr: THREE.InstancedBufferAttribute | null = null
  private haloColorAttr: THREE.InstancedBufferAttribute | null = null
  private haloSpikeAttr: THREE.InstancedBufferAttribute | null = null

  private starScale = 1.0

  constructor() {
    this.group = new THREE.Group()
    this.group.name = 'StarFieldGroup'

    this.coreBaseGeometry = new THREE.SphereGeometry(1, 16, 16)
    this.haloBaseGeometry = new THREE.PlaneGeometry(2, 2)

    this.coreMaterial = new THREE.ShaderMaterial({
      vertexShader: CORE_VERTEX_SHADER,
      fragmentShader: CORE_FRAGMENT_SHADER,
      toneMapped: false,
    })

    this.haloMaterial = new THREE.ShaderMaterial({
      vertexShader: HALO_VERTEX_SHADER,
      fragmentShader: HALO_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  }

  /** Build instanced meshes once from the unified catalog. */
  build(stars: StarData[], starScale = 1.0): THREE.Group {
    this.disposeMeshes()
    this.starScale = starScale
    this.allStars = stars.filter((s) => s.distance > 0.001)
    const count = this.allStars.length

    // Clone base geometries per build so InstancedBufferAttributes stay cleanly scoped
    const coreGeo = this.coreBaseGeometry.clone()
    const haloGeo = this.haloBaseGeometry.clone()

    const coreColors = new Float32Array(count * 3)
    const haloColors = new Float32Array(count * 3)
    const haloSpikes = new Float32Array(count)

    this.coreColorAttr = new THREE.InstancedBufferAttribute(coreColors, 3)
    this.haloColorAttr = new THREE.InstancedBufferAttribute(haloColors, 3)
    this.haloSpikeAttr = new THREE.InstancedBufferAttribute(haloSpikes, 1)

    coreGeo.setAttribute('aStarColor', this.coreColorAttr)
    haloGeo.setAttribute('aStarColor', this.haloColorAttr)
    haloGeo.setAttribute('aStarSpike', this.haloSpikeAttr)

    this.coreMesh = new THREE.InstancedMesh(coreGeo, this.coreMaterial, count)
    this.coreMesh.name = 'StarCores'
    this.coreMesh.frustumCulled = false

    this.haloMesh = new THREE.InstancedMesh(haloGeo, this.haloMaterial, count)
    this.haloMesh.name = 'StarHalos'
    this.haloMesh.frustumCulled = false
    this.haloMesh.renderOrder = 1
    // Halos are purely visual — ignore during raycasting
    this.haloMesh.raycast = () => {}

    this.group.add(this.coreMesh)
    this.group.add(this.haloMesh)

    this.setVisibleStars(this.allStars, starScale)
    return this.group
  }

  /** Update which stars are rendered and write all matrices/colors/spikes in-place. */
  setVisibleStars(visible: StarData[], starScale = this.starScale): void {
    this.starScale = starScale
    this.visibleStars = visible
    this.indexToStar.clear()

    if (!this.coreMesh || !this.haloMesh || !this.coreColorAttr || !this.haloColorAttr || !this.haloSpikeAttr) {
      return
    }

    const coreColors = this.coreColorAttr.array as Float32Array
    const haloColors = this.haloColorAttr.array as Float32Array
    const haloSpikes = this.haloSpikeAttr.array as Float32Array

    const maxCount = this.coreMesh.instanceMatrix.count
    let idx = 0

    for (const star of visible) {
      if (idx >= maxCount) break
      this.indexToStar.set(idx, star)

      const bv = star.bv !== 0 ? star.bv : spectralToBv(star.spectralType)
      const [r, g, b] = bvToRgb(bv)
      // Keep faint red/brown dwarfs vibrant while letting bright stars shine naturally
      const colorOffset = idx * 3
      coreColors[colorOffset] = r
      coreColors[colorOffset + 1] = g
      coreColors[colorOffset + 2] = b

      haloColors[colorOffset] = r
      haloColors[colorOffset + 1] = g
      haloColors[colorOffset + 2] = b

      // Bright stars (Mv < 4.5) receive subtle astronomical 4-point diffraction spikes
      const spike = Math.max(0, Math.min(1, (4.5 - star.absMag) / 5.0))
      haloSpikes[idx] = spike

      const radius = visualRadius(star.absMag, starScale)
      _position.set(star.x, star.y, star.z)
      _scale.setScalar(radius)
      _matrix.compose(_position, _quaternion, _scale)
      this.coreMesh.setMatrixAt(idx, _matrix)

      _scale.setScalar(radius * STAR_HALO_MULTIPLIER)
      _matrix.compose(_position, _quaternion, _scale)
      this.haloMesh.setMatrixAt(idx, _matrix)

      idx++
    }

    this.coreMesh.count = idx
    this.haloMesh.count = idx
    this.coreMesh.instanceMatrix.needsUpdate = true
    this.haloMesh.instanceMatrix.needsUpdate = true
    this.coreColorAttr.needsUpdate = true
    this.haloColorAttr.needsUpdate = true
    this.haloSpikeAttr.needsUpdate = true
  }

  /** Fast in-place transform update when scrubbing time, changing frame, or resizing stars. */
  updateTransforms(starScale = this.starScale): void {
    this.starScale = starScale
    if (!this.coreMesh || !this.haloMesh) return

    const count = this.visibleStars.length
    for (let i = 0; i < count; i++) {
      const star = this.visibleStars[i]!
      const radius = visualRadius(star.absMag, starScale)
      _position.set(star.x, star.y, star.z)
      _scale.setScalar(radius)
      _matrix.compose(_position, _quaternion, _scale)
      this.coreMesh.setMatrixAt(i, _matrix)

      _scale.setScalar(radius * STAR_HALO_MULTIPLIER)
      _matrix.compose(_position, _quaternion, _scale)
      this.haloMesh.setMatrixAt(i, _matrix)
    }

    this.coreMesh.instanceMatrix.needsUpdate = true
    this.haloMesh.instanceMatrix.needsUpdate = true
  }

  /** Recompute bounding sphere on coreMesh after large position changes for accurate raycasting. */
  refreshBounds(): void {
    this.coreMesh?.computeBoundingSphere()
  }

  getStarByIndex(instanceId: number): StarData | undefined {
    return this.indexToStar.get(instanceId)
  }

  getStars(): readonly StarData[] {
    return this.allStars
  }

  getVisibleStars(): readonly StarData[] {
    return this.visibleStars
  }

  getMesh(): THREE.InstancedMesh | null {
    return this.coreMesh
  }

  findByName(query: string): StarData | undefined {
    const q = query.trim().toLowerCase()
    return this.allStars.find(
      (s) =>
        s.name.toLowerCase() === q ||
        s.aliases.some((a) => a.toLowerCase() === q) ||
        s.name.toLowerCase().includes(q) ||
        s.aliases.some((a) => a.toLowerCase().includes(q)),
    )
  }

  private disposeMeshes(): void {
    if (this.coreMesh) {
      this.group.remove(this.coreMesh)
      this.coreMesh.geometry.dispose()
      this.coreMesh.dispose()
      this.coreMesh = null
    }
    if (this.haloMesh) {
      this.group.remove(this.haloMesh)
      this.haloMesh.geometry.dispose()
      this.haloMesh.dispose()
      this.haloMesh = null
    }
    this.coreColorAttr = null
    this.haloColorAttr = null
    this.haloSpikeAttr = null
    this.indexToStar.clear()
  }

  disposeAll(): void {
    this.disposeMeshes()
    this.coreBaseGeometry.dispose()
    this.haloBaseGeometry.dispose()
    this.coreMaterial.dispose()
    this.haloMaterial.dispose()
  }
}
