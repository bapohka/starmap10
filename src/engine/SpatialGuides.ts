import * as THREE from 'three'
import { VELOCITY_TRAIL_YEARS, type CoordinateFrame } from '../config'
import { equatorialToGalactic } from '../math/kinematics'
import type { BinaryLink, StarData } from '../types/star'

const MAX_STARS = 700
const MAX_DROP_LINES_DEFAULT = 170
const MAX_BINARY_LINKS = 250

/**
 * Astronomical 3D spatial guides in the Z-up XY reference plane:
 *  - Polar concentric rings (1..10 pc, emphasizing 2 / 5 / 10 pc) + radial spokes
 *  - Faint 10 pc boundary wireframe shell
 *  - Toggleable drop-lines (vertical stems to z = 0) + footprint dots
 *  - Binary tether links connecting visually separated companion stars
 *  - Velocity trail vectors (15,000-year forward projection)
 */
export class SpatialGuides {
  readonly group: THREE.Group

  private gridGroup: THREE.Group
  private boundarySphere: THREE.LineSegments

  private dropLines: THREE.LineSegments
  private dropPosAttr: THREE.BufferAttribute
  private dropColAttr: THREE.BufferAttribute
  private dropFootprints: THREE.Points
  private footprintPosAttr: THREE.BufferAttribute
  private footprintColAttr: THREE.BufferAttribute

  private binaryLines: THREE.LineSegments
  private binaryPosAttr: THREE.BufferAttribute

  private velocityLines: THREE.LineSegments
  private velocityPosAttr: THREE.BufferAttribute
  private velocityColAttr: THREE.BufferAttribute

  private showDropLines = false
  private showVelocityTrails = false

  constructor() {
    this.group = new THREE.Group()
    this.group.name = 'SpatialGuides'

    // ─── Polar grid in XY (z = 0) ───────────────────────────────────────────
    this.gridGroup = new THREE.Group()
    this.buildPolarGrid()
    this.group.add(this.gridGroup)

    // ─── Subtle 10 pc spherical boundary ────────────────────────────────────
    const sphereGeo = new THREE.SphereGeometry(10, 32, 16)
    const wireGeo = new THREE.WireframeGeometry(sphereGeo)
    sphereGeo.dispose()
    const wireMat = new THREE.LineBasicMaterial({
      color: 0x3b5998,
      transparent: true,
      opacity: 0.045,
      depthWrite: false,
    })
    this.boundarySphere = new THREE.LineSegments(wireGeo, wireMat)
    this.group.add(this.boundarySphere)

    // ─── Drop-lines (star → z = 0 projection) ───────────────────────────────
    const dropGeo = new THREE.BufferGeometry()
    this.dropPosAttr = new THREE.BufferAttribute(new Float32Array(MAX_STARS * 2 * 3), 3)
    this.dropColAttr = new THREE.BufferAttribute(new Float32Array(MAX_STARS * 2 * 3), 3)
    dropGeo.setAttribute('position', this.dropPosAttr)
    dropGeo.setAttribute('color', this.dropColAttr)
    dropGeo.setDrawRange(0, 0)

    const dropMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
    this.dropLines = new THREE.LineSegments(dropGeo, dropMat)
    this.dropLines.frustumCulled = false
    this.dropLines.visible = false
    this.group.add(this.dropLines)

    const fpGeo = new THREE.BufferGeometry()
    this.footprintPosAttr = new THREE.BufferAttribute(new Float32Array(MAX_STARS * 3), 3)
    this.footprintColAttr = new THREE.BufferAttribute(new Float32Array(MAX_STARS * 3), 3)
    fpGeo.setAttribute('position', this.footprintPosAttr)
    fpGeo.setAttribute('color', this.footprintColAttr)
    fpGeo.setDrawRange(0, 0)

    const fpMat = new THREE.PointsMaterial({
      size: 2.8,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    })
    this.dropFootprints = new THREE.Points(fpGeo, fpMat)
    this.dropFootprints.frustumCulled = false
    this.dropFootprints.visible = false
    this.group.add(this.dropFootprints)

    // ─── Binary tethers ─────────────────────────────────────────────────────
    const binGeo = new THREE.BufferGeometry()
    this.binaryPosAttr = new THREE.BufferAttribute(new Float32Array(MAX_BINARY_LINKS * 2 * 3), 3)
    binGeo.setAttribute('position', this.binaryPosAttr)
    binGeo.setDrawRange(0, 0)

    const binMat = new THREE.LineBasicMaterial({
      color: 0x7fd8ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
    this.binaryLines = new THREE.LineSegments(binGeo, binMat)
    this.binaryLines.frustumCulled = false
    this.group.add(this.binaryLines)

    // ─── Velocity trails ────────────────────────────────────────────────────
    const velGeo = new THREE.BufferGeometry()
    this.velocityPosAttr = new THREE.BufferAttribute(new Float32Array(MAX_STARS * 2 * 3), 3)
    this.velocityColAttr = new THREE.BufferAttribute(new Float32Array(MAX_STARS * 2 * 3), 3)
    velGeo.setAttribute('position', this.velocityPosAttr)
    velGeo.setAttribute('color', this.velocityColAttr)
    velGeo.setDrawRange(0, 0)

    const velMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    })
    this.velocityLines = new THREE.LineSegments(velGeo, velMat)
    this.velocityLines.frustumCulled = false
    this.group.add(this.velocityLines)
  }

  private buildPolarGrid(): void {
    const majorRadii = new Set([2, 5, 10])
    const segments = 128

    for (let r = 1; r <= 10; r++) {
      const isMajor = majorRadii.has(r)
      const pts: number[] = []
      for (let i = 0; i <= segments; i++) {
        const angle = (i / segments) * Math.PI * 2
        pts.push(Math.cos(angle) * r, Math.sin(angle) * r, 0)
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
      const mat = new THREE.LineBasicMaterial({
        color: isMajor ? (r === 10 ? 0x4f78c4 : 0x35538c) : 0x1d2b48,
        transparent: true,
        opacity: isMajor ? (r === 10 ? 0.42 : 0.3) : 0.16,
        depthWrite: false,
      })
      this.gridGroup.add(new THREE.LineLoop(geo, mat))
    }

    // Radial spokes every 30 degrees in XY plane
    const spokePositions: number[] = []
    for (let deg = 0; deg < 360; deg += 30) {
      if (deg === 0) continue // Prime +X axis drawn separately slightly brighter
      const rad = (deg * Math.PI) / 180
      spokePositions.push(
        Math.cos(rad) * 0.4, Math.sin(rad) * 0.4, 0,
        Math.cos(rad) * 10, Math.sin(rad) * 10, 0,
      )
    }
    const spokeGeo = new THREE.BufferGeometry()
    spokeGeo.setAttribute('position', new THREE.Float32BufferAttribute(spokePositions, 3))
    const spokeMat = new THREE.LineBasicMaterial({
      color: 0x243658,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    })
    this.gridGroup.add(new THREE.LineSegments(spokeGeo, spokeMat))

    // Prime axis (+X toward Vernal Equinox / Galactic Center)
    const primeGeo = new THREE.BufferGeometry()
    primeGeo.setAttribute('position', new THREE.Float32BufferAttribute([0.3, 0, 0, 10.6, 0, 0], 3))
    const primeMat = new THREE.LineBasicMaterial({
      color: 0xff6666,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    })
    this.gridGroup.add(new THREE.Line(primeGeo, primeMat))

    // Subtle polar stem (+Z / -Z) at origin
    const zGeo = new THREE.BufferGeometry()
    zGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -10, 0, 0, 10], 3))
    const zMat = new THREE.LineBasicMaterial({
      color: 0x4488ff,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
    this.gridGroup.add(new THREE.Line(zGeo, zMat))
  }

  setShowDropLines(visible: boolean): void {
    this.showDropLines = visible
    this.dropLines.visible = visible
    this.dropFootprints.visible = visible
  }

  setShowVelocityTrails(visible: boolean): void {
    this.showVelocityTrails = visible
    this.velocityLines.visible = visible
  }

  /** Refresh drop-lines, binary tethers, and velocity trails in-place. */
  update(
    visibleStars: readonly StarData[],
    binaryLinks: readonly BinaryLink[],
    frame: CoordinateFrame,
    selectedStar: StarData | null,
    hoveredStar: StarData | null,
  ): void {
    const visibleIds = new Set<string>()
    for (const star of visibleStars) visibleIds.add(star.id)
    this.updateBinaryLinks(binaryLinks, visibleIds)
    this.updateDropLines(visibleStars, selectedStar, hoveredStar)
    this.updateVelocityTrails(visibleStars, frame)
  }

  private updateBinaryLinks(
    links: readonly BinaryLink[],
    visibleIds: ReadonlySet<string>,
  ): void {
    const pos = this.binaryPosAttr.array as Float32Array
    let count = 0
    for (let i = 0; i < links.length && count < MAX_BINARY_LINKS; i++) {
      const link = links[i]!
      if (!visibleIds.has(link.starAId) || !visibleIds.has(link.starBId)) continue
      const off = count * 6
      pos[off] = link.ax
      pos[off + 1] = link.ay
      pos[off + 2] = link.az
      pos[off + 3] = link.bx
      pos[off + 4] = link.by
      pos[off + 5] = link.bz
      count++
    }
    this.binaryLines.geometry.setDrawRange(0, count * 2)
    this.binaryPosAttr.needsUpdate = true
  }

  private updateDropLines(
    visibleStars: readonly StarData[],
    selectedStar: StarData | null,
    hoveredStar: StarData | null,
  ): void {
    this.dropLines.visible = this.showDropLines
    this.dropFootprints.visible = this.showDropLines
    if (!this.showDropLines) return

    // Cap drop-lines to keep 450+ star overview clean, while always including notable/active stars
    let candidates = visibleStars
    if (visibleStars.length > MAX_DROP_LINES_DEFAULT) {
      candidates = [...visibleStars]
        .sort((a, b) => {
          const scoreA =
            (a.id === selectedStar?.id ? 1000 : 0) +
            (a.id === hoveredStar?.id ? 900 : 0) +
            (a.isNotable ? 500 : 0) -
            a.absMag * 10
          const scoreB =
            (b.id === selectedStar?.id ? 1000 : 0) +
            (b.id === hoveredStar?.id ? 900 : 0) +
            (b.isNotable ? 500 : 0) -
            b.absMag * 10
          return scoreB - scoreA
        })
        .slice(0, MAX_DROP_LINES_DEFAULT)
    }

    const pos = this.dropPosAttr.array as Float32Array
    const col = this.dropColAttr.array as Float32Array
    const fpPos = this.footprintPosAttr.array as Float32Array
    const fpCol = this.footprintColAttr.array as Float32Array

    let idx = 0
    for (const star of candidates) {
      if (idx >= MAX_STARS) break
      const above = star.z >= 0
      const isActive = star.id === selectedStar?.id || star.id === hoveredStar?.id
      const boost = isActive ? 2.0 : 1.0

      // Cyan above the plane (z >= 0), warm amber below (z < 0)
      const rTop = (above ? 0.3 : 1.0) * boost
      const gTop = (above ? 0.68 : 0.62) * boost
      const bTop = (above ? 1.0 : 0.32) * boost

      const lineOff = idx * 6
      pos[lineOff] = star.x
      pos[lineOff + 1] = star.y
      pos[lineOff + 2] = star.z
      pos[lineOff + 3] = star.x
      pos[lineOff + 4] = star.y
      pos[lineOff + 5] = 0

      col[lineOff] = rTop
      col[lineOff + 1] = gTop
      col[lineOff + 2] = bTop
      col[lineOff + 3] = rTop * 0.25
      col[lineOff + 4] = gTop * 0.25
      col[lineOff + 5] = bTop * 0.25

      const fpOff = idx * 3
      fpPos[fpOff] = star.x
      fpPos[fpOff + 1] = star.y
      fpPos[fpOff + 2] = 0.002

      fpCol[fpOff] = Math.min(1, rTop)
      fpCol[fpOff + 1] = Math.min(1, gTop)
      fpCol[fpOff + 2] = Math.min(1, bTop)

      idx++
    }

    this.dropLines.geometry.setDrawRange(0, idx * 2)
    this.dropFootprints.geometry.setDrawRange(0, idx)
    this.dropPosAttr.needsUpdate = true
    this.dropColAttr.needsUpdate = true
    this.footprintPosAttr.needsUpdate = true
    this.footprintColAttr.needsUpdate = true
  }

  private updateVelocityTrails(
    visibleStars: readonly StarData[],
    frame: CoordinateFrame,
  ): void {
    this.velocityLines.visible = this.showVelocityTrails
    if (!this.showVelocityTrails) return

    const pos = this.velocityPosAttr.array as Float32Array
    const col = this.velocityColAttr.array as Float32Array
    let idx = 0

    for (const star of visibleStars) {
      if (idx >= MAX_STARS) break
      let dvx = star.velEqX * VELOCITY_TRAIL_YEARS
      let dvy = star.velEqY * VELOCITY_TRAIL_YEARS
      let dvz = star.velEqZ * VELOCITY_TRAIL_YEARS

      if (frame === 'galactic') {
        const g = equatorialToGalactic(dvx, dvy, dvz)
        dvx = g.x
        dvy = g.y
        dvz = g.z
      }

      const lenSq = dvx * dvx + dvy * dvy + dvz * dvz
      if (lenSq < 0.0004) continue

      const off = idx * 6
      pos[off] = star.x
      pos[off + 1] = star.y
      pos[off + 2] = star.z
      pos[off + 3] = star.x + dvx
      pos[off + 4] = star.y + dvy
      pos[off + 5] = star.z + dvz

      // Bright gold-cyan head fading to dim tail
      col[off] = 0.25
      col[off + 1] = 0.5
      col[off + 2] = 0.85
      col[off + 3] = 0.95
      col[off + 4] = 0.9
      col[off + 5] = 0.45

      idx++
    }

    this.velocityLines.geometry.setDrawRange(0, idx * 2)
    this.velocityPosAttr.needsUpdate = true
    this.velocityColAttr.needsUpdate = true
  }

  dispose(): void {
    this.gridGroup.traverse((child) => {
      if (child instanceof THREE.Line) {
        child.geometry.dispose()
        ;(child.material as THREE.Material).dispose()
      }
    })
    this.boundarySphere.geometry.dispose()
    ;(this.boundarySphere.material as THREE.Material).dispose()
    this.dropLines.geometry.dispose()
    ;(this.dropLines.material as THREE.Material).dispose()
    this.dropFootprints.geometry.dispose()
    ;(this.dropFootprints.material as THREE.Material).dispose()
    this.binaryLines.geometry.dispose()
    ;(this.binaryLines.material as THREE.Material).dispose()
    this.velocityLines.geometry.dispose()
    ;(this.velocityLines.material as THREE.Material).dispose()
  }
}
