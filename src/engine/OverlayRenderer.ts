import * as THREE from 'three'
import { PC_TO_LY, type LabelsMode } from '../config'
import { bvToHex, trueDistanceBetween, visualRadius } from '../math'
import { SUN_STAR_DATA } from './SunObject'
import type { StarData } from '../types/star'

interface Box {
  x1: number
  y1: number
  x2: number
  y2: number
}

interface ProjectedDisc {
  id: string
  sx: number
  sy: number
  pxR: number
  camDist: number
}

interface ProjectedLabel {
  star: StarData
  sx: number
  sy: number
  pxR: number
  camDist: number
  priority: number
  isSun: boolean
  isSelected: boolean
  isHovered: boolean
  isMeasure: boolean
}

export interface OverlayRenderState {
  camera: THREE.PerspectiveCamera
  visibleStars: readonly StarData[]
  selectedStar: StarData | null
  hoveredStar: StarData | null
  measureAnchor: StarData | null
  measureEnd: StarData | null
  labelsMode: LabelsMode
  starScale: number
  timeYears: number
  timeSec: number
}

const _proj = new THREE.Vector3()
const _edge = new THREE.Vector3()
const _camRight = new THREE.Vector3()
const RING_MARKERS = [
  { r: 2, label: '2 pc' },
  { r: 5, label: '5 pc' },
  { r: 10, label: '10 pc' },
] as const

/**
 * Razor-sharp HiDPI 2D canvas overlay drawn on top of the WebGL star map:
 *  - 3D foreground-star disc occlusion so eclipsed stars/labels/markers never bleed through
 *  - Centered-below star labels that always clear the star's bright photosphere & reticle
 *  - Priority-sorted, screen-space collision-culled typography
 *  - Live dashed measurement line with exact astrophysical pc/ly badge
 */
export class OverlayRenderer {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private width = 0
  private height = 0
  private dpr = 1

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Could not acquire 2D context for OverlayRenderer')
    }
    this.ctx = ctx
  }

  resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return
    this.width = width
    this.height = height
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(width * this.dpr)
    this.canvas.height = Math.round(height * this.dpr)
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
  }

  /** Project a 3D world point to 2D canvas CSS pixels. Returns null if behind camera. */
  private projectPoint(
    x: number,
    y: number,
    z: number,
    camera: THREE.PerspectiveCamera,
  ): { sx: number; sy: number; camDist: number } | null {
    _proj.set(x, y, z)
    const camDist = _proj.distanceTo(camera.position)
    _proj.project(camera)
    if (_proj.z < -1 || _proj.z > 1) return null
    return {
      sx: (_proj.x * 0.5 + 0.5) * this.width,
      sy: (-_proj.y * 0.5 + 0.5) * this.height,
      camDist,
    }
  }

  /** Estimate projected screen radius (px) of a star sphere. */
  private projectedRadiusPx(
    star: StarData,
    worldRadius: number,
    camera: THREE.PerspectiveCamera,
  ): number {
    const center = this.projectPoint(star.x, star.y, star.z, camera)
    if (!center) return 6
    _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion)
    _edge
      .set(star.x, star.y, star.z)
      .addScaledVector(_camRight, worldRadius)
      .project(camera)
    const ex = (_edge.x * 0.5 + 0.5) * this.width
    const ey = (-_edge.y * 0.5 + 0.5) * this.height
    return Math.hypot(ex - center.sx, ey - center.sy)
  }

  private isOccludedByCloserStar(
    sx: number,
    sy: number,
    camDist: number,
    discs: readonly ProjectedDisc[],
    ignoreId?: string,
  ): boolean {
    for (let i = 0; i < discs.length; i++) {
      const d = discs[i]!
      if (d.id === ignoreId || d.pxR < 5) continue
      if (d.camDist + 0.015 >= camDist) continue
      const dx = sx - d.sx
      const dy = sy - d.sy
      const padR = d.pxR + 4
      if (dx * dx + dy * dy <= padR * padR) return true
    }
    return false
  }

  private boxHitsStarDisc(box: Box, discs: readonly ProjectedDisc[]): boolean {
    for (let i = 0; i < discs.length; i++) {
      const d = discs[i]!
      if (d.pxR < 6) continue
      const cx = Math.max(box.x1, Math.min(d.sx, box.x2))
      const cy = Math.max(box.y1, Math.min(d.sy, box.y2))
      const dx = d.sx - cx
      const dy = d.sy - cy
      const r = d.pxR + 3
      if (dx * dx + dy * dy < r * r) return true
    }
    return false
  }

  private overlaps(a: Box, placed: readonly Box[]): boolean {
    for (let i = 0; i < placed.length; i++) {
      const b = placed[i]!
      if (a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1) {
        return true
      }
    }
    return false
  }

  render(state: OverlayRenderState): void {
    const {
      camera,
      visibleStars,
      selectedStar,
      hoveredStar,
      measureAnchor,
      measureEnd,
      labelsMode,
      starScale,
      timeYears,
      timeSec,
    } = state

    const ctx = this.ctx
    ctx.clearRect(0, 0, this.width, this.height)
    if (this.width <= 0 || this.height <= 0) return

    // Precompute screen-space discs for strict foreground star occlusion
    const discs: ProjectedDisc[] = []
    const discById = new Map<string, ProjectedDisc>()
    const addDisc = (star: StarData, isSun: boolean): void => {
      const p = this.projectPoint(star.x, star.y, star.z, camera)
      if (!p) return
      const worldR = isSun ? 0.065 * starScale : visualRadius(star.absMag, starScale)
      const pxR = this.projectedRadiusPx(star, worldR, camera)
      const disc: ProjectedDisc = { id: star.id, sx: p.sx, sy: p.sy, pxR, camDist: p.camDist }
      discs.push(disc)
      discById.set(star.id, disc)
    }

    addDisc(SUN_STAR_DATA, true)
    for (const star of visibleStars) {
      addDisc(star, false)
    }

    // 1. Subtle polar ring markers along the -Y azimuth
    this.drawRingMarkers(camera, discs)

    // 2. Measurement line (completed or live preview from anchor to hovered star)
    const lineEnd =
      measureEnd ??
      (measureAnchor && hoveredStar && hoveredStar.id !== measureAnchor.id ? hoveredStar : null)
    if (measureAnchor && lineEnd) {
      this.drawMeasurementLine(measureAnchor, lineEnd, camera, timeYears, !measureEnd)
    }

    // 3. Target reticles (anchor, hover, selected)
    if (measureAnchor) {
      this.drawReticle(measureAnchor, discById.get(measureAnchor.id), discs, '#ffcc33', 'anchor', timeSec)
    }
    if (measureEnd) {
      this.drawReticle(measureEnd, discById.get(measureEnd.id), discs, '#ffcc33', 'measure', timeSec)
    }
    if (hoveredStar && hoveredStar.id !== selectedStar?.id) {
      this.drawReticle(
        hoveredStar,
        discById.get(hoveredStar.id),
        discs,
        'rgba(220, 232, 255, 0.85)',
        'hover',
        timeSec,
      )
    }
    if (selectedStar) {
      this.drawReticle(selectedStar, discById.get(selectedStar.id), discs, '#5ce1ff', 'selected', timeSec)
    }

    // 4. Priority-sorted, collision-culled, foreground-occluded labels centered below stars
    this.drawLabels({
      discs,
      discById,
      visibleStars,
      selectedStar,
      hoveredStar,
      measureAnchor,
      measureEnd,
      labelsMode,
    })
  }

  private drawRingMarkers(camera: THREE.PerspectiveCamera, discs: readonly ProjectedDisc[]): void {
    const ctx = this.ctx
    ctx.font = "500 10px 'IBM Plex Mono', ui-monospace, monospace"
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const marker of RING_MARKERS) {
      const p = this.projectPoint(0, -marker.r, 0, camera)
      if (!p || p.sx < 24 || p.sx > this.width - 24 || p.sy < 24 || p.sy > this.height - 24) {
        continue
      }
      if (this.isOccludedByCloserStar(p.sx, p.sy, p.camDist, discs)) continue
      ctx.fillStyle = 'rgba(130, 165, 225, 0.48)'
      ctx.fillText(marker.label, p.sx, p.sy - 8)
    }
  }

  private drawMeasurementLine(
    starA: StarData,
    starB: StarData,
    camera: THREE.PerspectiveCamera,
    timeYears: number,
    isPreview: boolean,
  ): void {
    const a = this.projectPoint(starA.x, starA.y, starA.z, camera)
    const b = this.projectPoint(starB.x, starB.y, starB.z, camera)
    if (!a || !b) return

    const ctx = this.ctx
    ctx.save()
    ctx.beginPath()
    ctx.setLineDash([6, 5])
    ctx.strokeStyle = isPreview ? 'rgba(255, 204, 51, 0.55)' : 'rgba(255, 204, 51, 0.92)'
    ctx.lineWidth = isPreview ? 1.25 : 1.75
    ctx.moveTo(a.sx, a.sy)
    ctx.lineTo(b.sx, b.sy)
    ctx.stroke()
    ctx.setLineDash([])

    const distPc = trueDistanceBetween(starA, starB, timeYears)
    const distLy = distPc * PC_TO_LY
    const text = `${distPc.toFixed(2)} pc · ${distLy.toFixed(2)} ly`

    const mx = (a.sx + b.sx) / 2
    const my = (a.sy + b.sy) / 2 - 14
    ctx.font = "600 11px 'IBM Plex Mono', ui-monospace, monospace"
    const tw = ctx.measureText(text).width
    const padX = 8
    const bh = 22

    ctx.fillStyle = 'rgba(12, 14, 24, 0.88)'
    ctx.strokeStyle = isPreview ? 'rgba(255, 204, 51, 0.4)' : 'rgba(255, 204, 51, 0.78)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(mx - tw / 2 - padX, my - bh / 2, tw + padX * 2, bh, 6)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#ffd966'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, mx, my + 0.5)
    ctx.restore()
  }

  private drawReticle(
    star: StarData,
    disc: ProjectedDisc | undefined,
    discs: readonly ProjectedDisc[],
    color: string,
    kind: 'selected' | 'hover' | 'anchor' | 'measure',
    timeSec: number,
  ): void {
    if (!disc) return
    if (
      kind === 'hover' &&
      this.isOccludedByCloserStar(disc.sx, disc.sy, disc.camDist, discs, star.id)
    ) {
      return
    }

    const pulse = kind === 'selected' ? Math.sin(timeSec * 3.0) * 1.8 : 0
    const r = Math.max(kind === 'hover' ? 11 : 15, disc.pxR + 6) + pulse

    const ctx = this.ctx
    ctx.save()
    ctx.strokeStyle = color
    ctx.lineWidth = kind === 'selected' ? 1.6 : 1.2

    ctx.globalAlpha = kind === 'hover' ? 0.6 : 0.82
    ctx.beginPath()
    ctx.arc(disc.sx, disc.sy, r, 0, Math.PI * 2)
    ctx.stroke()

    if (kind === 'selected' || kind === 'anchor') {
      const tick = 5.5
      ctx.globalAlpha = 0.95
      ctx.beginPath()
      ctx.moveTo(disc.sx - r - tick, disc.sy)
      ctx.lineTo(disc.sx - r + 2, disc.sy)
      ctx.moveTo(disc.sx + r - 2, disc.sy)
      ctx.lineTo(disc.sx + r + tick, disc.sy)
      ctx.moveTo(disc.sx, disc.sy - r - tick)
      ctx.lineTo(disc.sx, disc.sy - r + 2)
      ctx.moveTo(disc.sx, disc.sy + r - 2)
      ctx.lineTo(disc.sx, disc.sy + r + tick)
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawLabels(params: {
    discs: readonly ProjectedDisc[]
    discById: ReadonlyMap<string, ProjectedDisc>
    visibleStars: readonly StarData[]
    selectedStar: StarData | null
    hoveredStar: StarData | null
    measureAnchor: StarData | null
    measureEnd: StarData | null
    labelsMode: LabelsMode
  }): void {
    const {
      discs,
      discById,
      visibleStars,
      selectedStar,
      hoveredStar,
      measureAnchor,
      measureEnd,
      labelsMode,
    } = params

    const ctx = this.ctx
    const candidates: ProjectedLabel[] = []

    const pushStar = (star: StarData, isSun: boolean): void => {
      const isSelected = star.id === selectedStar?.id
      const isHovered = star.id === hoveredStar?.id
      const isMeasure = star.id === measureAnchor?.id || star.id === measureEnd?.id

      if (labelsMode === 'off' && !isSun && !isSelected && !isHovered && !isMeasure) return

      const d = discById.get(star.id)
      if (!d) return
      if (d.sx < -40 || d.sx > this.width + 40 || d.sy < -20 || d.sy > this.height + 20) return

      // Hide labels of stars physically eclipsed behind a closer foreground star sphere
      if (!isSelected && this.isOccludedByCloserStar(d.sx, d.sy, d.camDist, discs, star.id)) {
        return
      }

      let priority = 0
      if (isSelected) priority = 1000
      else if (isHovered) priority = 920
      else if (isMeasure) priority = 880
      else if (isSun) priority = 820
      else if (star.isNotable) priority = 700 - d.camDist * 2.5
      else if (labelsMode === 'smart') {
        if (d.camDist > 7.5 && star.absMag > 7.0 && star.exoplanets.length === 0) return
        priority = 480 - star.absMag * 12 - d.camDist * 14 + (star.exoplanets.length > 0 ? 40 : 0)
      } else {
        priority = 420 - star.absMag * 8 - d.camDist * 10
      }

      candidates.push({
        star,
        sx: d.sx,
        sy: d.sy,
        pxR: d.pxR,
        camDist: d.camDist,
        priority,
        isSun,
        isSelected,
        isHovered,
        isMeasure,
      })
    }

    pushStar(SUN_STAR_DATA, true)
    for (const star of visibleStars) {
      pushStar(star, false)
    }

    candidates.sort((a, b) => b.priority - a.priority)

    const placed: Box[] = []
    const margin = 4
    ctx.textBaseline = 'middle'

    for (const item of candidates) {
      const { star, sx, sy, pxR, isSun, isSelected, isHovered, isMeasure } = item
      const isEmphasized = isSun || isSelected || isHovered || isMeasure

      ctx.font = isEmphasized
        ? "600 11.5px 'IBM Plex Mono', ui-monospace, monospace"
        : "500 10.5px 'IBM Plex Mono', ui-monospace, monospace"

      const hasPlanet = !isSun && star.exoplanets.length > 0
      const labelText = isSun ? 'Sun' : hasPlanet ? `${star.name} ◉` : star.name
      const textWidth = ctx.measureText(labelText).width
      // Never clamp clearRadius below the projected star disc + reticle!
      const clearRadius = isSelected || isHovered || isMeasure
        ? Math.max(16, pxR + 9)
        : Math.max(6, pxR + 4)

      const boxHeight = isEmphasized ? 17 : 15
      const belowY = sy + clearRadius + 10
      const aboveY = sy - clearRadius - 10
      const rightX = sx + clearRadius + 6
      const leftX = sx - clearRadius - 6

      // Centered directly BELOW is the primary placement so bright photospheres stay unobstructed
      const placements: Array<{ lx: number; ly: number; align: CanvasTextAlign; box: Box }> = [
        {
          lx: sx,
          ly: belowY,
          align: 'center',
          box: {
            x1: sx - textWidth / 2 - margin,
            y1: belowY - boxHeight / 2 - 2,
            x2: sx + textWidth / 2 + margin,
            y2: belowY + boxHeight / 2 + 2,
          },
        },
        {
          lx: sx,
          ly: aboveY,
          align: 'center',
          box: {
            x1: sx - textWidth / 2 - margin,
            y1: aboveY - boxHeight / 2 - 2,
            x2: sx + textWidth / 2 + margin,
            y2: aboveY + boxHeight / 2 + 2,
          },
        },
        {
          lx: rightX,
          ly: sy,
          align: 'left',
          box: {
            x1: rightX - margin,
            y1: sy - boxHeight / 2 - 2,
            x2: rightX + textWidth + margin,
            y2: sy + boxHeight / 2 + 2,
          },
        },
        {
          lx: leftX,
          ly: sy,
          align: 'right',
          box: {
            x1: leftX - textWidth - margin,
            y1: sy - boxHeight / 2 - 2,
            x2: leftX + margin,
            y2: sy + boxHeight / 2 + 2,
          },
        },
      ]

      let chosen = placements[0]!
      let fits = false
      for (const cand of placements) {
        if (cand.box.x1 < 8 || cand.box.x2 > this.width - 8) continue
        if (cand.box.y1 < 8 || cand.box.y2 > this.height - 8) continue
        if (!this.overlaps(cand.box, placed) && !this.boxHitsStarDisc(cand.box, discs)) {
          chosen = cand
          fits = true
          break
        }
      }

      if (!fits) {
        if (!isSelected && !isHovered && !isSun) continue
        // Forced fallback still clears the star disc cleanly (below if room, else above)
        chosen = belowY + boxHeight / 2 <= this.height - 4 ? placements[0]! : placements[1]!
      }

      placed.push(chosen.box)

      ctx.save()
      ctx.textAlign = chosen.align

      ctx.lineWidth = 3.2
      ctx.strokeStyle = 'rgba(2, 4, 12, 0.9)'
      ctx.lineJoin = 'round'
      ctx.strokeText(labelText, chosen.lx, chosen.ly)

      if (isSun) {
        ctx.fillStyle = '#ffe9a8'
      } else if (isSelected) {
        ctx.fillStyle = '#7ce8ff'
      } else if (isMeasure) {
        ctx.fillStyle = '#ffd966'
      } else if (isHovered || star.isNotable) {
        ctx.fillStyle = '#eef4ff'
      } else {
        const hex = `#${bvToHex(star.bv).toString(16).padStart(6, '0')}`
        ctx.globalAlpha = Math.max(0.55, Math.min(0.92, 1.05 - item.camDist / 26))
        ctx.fillStyle = hex
      }

      ctx.fillText(labelText, chosen.lx, chosen.ly)
      ctx.restore()
    }
  }
}
