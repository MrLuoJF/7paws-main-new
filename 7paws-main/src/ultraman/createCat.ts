// 奥特曼（原创"银红蓝光之巨人"风格）桌宠实现。
// 目标：实现与 public/vendor/7paws.js 中 window.createCat 完全相同的 RefCatApi 契约，
// 从而在 main.ts 里覆盖 window.createCat 后，SevenPawsPet / settings / Tauri 层
// 一行都不用改，即可把桌面小猫替换为程序化 3D 奥特曼。
//
// 说明：这是个人本地测试用途的原创模型，不使用任何官方奥特曼 GLB / 贴图 / Logo。

import * as THREE from 'three'
import { createUltramanRig, updateUltramanRig, type UltraRig } from './ultramanModel'
import type { CoatPalette } from '../pet/catPalette'

type Region = [number, number, number, number]

// 与 src/pet/sevenPaws.ts 中的 RefCatApi 保持一致（结构相同，此处独立声明避免改动原文件）
interface RefCatApi {
  setInput(keys: Set<string>, buttons: Set<string>): void
  tap(side: 'Left' | 'Right'): void
  setOptions(options: Record<string, unknown>): void
  setCustomCoat(coat: CoatPalette): void
  mouseMoved(): void
  mouseWheel(delta: number): void
  clear(): void
  state(): string
  idleAction(): string
  headSideAt(clientX: number, clientY: number): number
  hitRegions(): Region[]
  setPointerNdc(x: number, y: number): void
  setMouseActive(): void
  nudgeMouse(dx: number, dy: number): void
  setLayout(layout: string): void
  setAfterRender(callback: (() => void) | null): void
  captureFrame(opacity: number): ImageData | null
  destroy(): void
}

type CreateCatOptions = {
  coat?: string
  sleepMinutes?: number
  idleActions?: boolean
  pixelRatio?: number
  win7Capture?: boolean
  manualRender?: boolean
  onError?: (message: string) => void
  onDebug?: (message: string) => void
}

const SLEEP_DEFAULT_MS = 5 * 60 * 1000

function hexToColor(hex: string | undefined, fallback: number): THREE.Color {
  if (!hex || hex.length < 7) return new THREE.Color(fallback)
  const n = parseInt(hex.slice(1), 16)
  if (Number.isNaN(n)) return new THREE.Color(fallback)
  return new THREE.Color(n)
}

class UltramanCat implements RefCatApi {
  private readonly host: HTMLElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.OrthographicCamera
  private readonly rig: UltraRig
  private readonly clock = new THREE.Clock()
  private readonly raycaster = new THREE.Raycaster()
  private readonly ndc = new THREE.Vector2()

  private rafId = 0
  private disposed = false
  private manualRender: boolean
  private afterRender: (() => void) | null = null

  private keys = new Set<string>()
  private buttons = new Set<string>()
  private sleepMinutes = 5
  private idleActions = true
  private lastActivityAt = performance.now()
  private mouseActive = false
  private beamUntil = 0

  // 光标在 NDC 中的平滑位置（供头部追踪）
  private pointerX = 0
  private pointerY = 0
  private mouseOffsetX = 0
  private mouseOffsetY = 0
  private wheelFlash = 0

  private currentState = 'idle'
  private currentIdleAction = ''

  constructor(host: HTMLElement, options: CreateCatOptions = {}) {
    this.host = host
    this.manualRender = !!options.manualRender
    this.sleepMinutes = options.sleepMinutes ?? 5

    const width = host.clientWidth || 320
    const height = host.clientHeight || 320

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !options.win7Capture,
      preserveDrawingBuffer: true,
    })
    const ratio = options.pixelRatio ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(width, height, false)
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.renderer.domElement.style.display = 'block'
    this.renderer.domElement.style.pointerEvents = 'auto'
    host.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()

    // 正交相机：与桌宠常见的正面固定视角一致，模型始终居中
    const frustum = 3.2
    const aspect = width / height
    this.camera = new THREE.OrthographicCamera(
      -frustum * aspect, frustum * aspect, frustum, -frustum, 0.1, 100,
    )
    this.camera.position.set(0, 0, 10)
    this.camera.lookAt(0, 0, 0)

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.72))
    const key = new THREE.DirectionalLight(0xffffff, 0.85)
    key.position.set(1.5, 2, 2)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0x9fd8ff, 0.45)
    rim.position.set(-1.5, 0.5, -1)
    this.scene.add(rim)

    this.rig = createUltramanRig()
    this.scene.add(this.rig.root)

    this.applyCoatFromOptions(options.coat)

    if (!this.manualRender) this.loop()
  }

  private applyCoatFromOptions(coatId?: string) {
    // 内置毛色 id 仅用于让"银红蓝"主色略有变化，保持奥特曼观感
    const id = (coatId || '').toLowerCase()
    const silver = hexToColor('#d8dee9', 0xd8dee9)
    let red = hexToColor('#e23b3b', 0xe23b3b)
    let blue = hexToColor('#2f74d0', 0x2f74d0)

    if (id.includes('orange')) red = new THREE.Color(0xf0862b)
    else if (id.includes('black')) { red = new THREE.Color(0x3a3f4a); blue = new THREE.Color(0x20242c) }
    else if (id.includes('white') || id.includes('silver')) { red = new THREE.Color(0xc0454a) }
    else if (id.includes('blue')) { blue = new THREE.Color(0x1b3fa0) }
    else if (id.includes('calico') || id.includes('tortie')) { red = new THREE.Color(0xd8562f); blue = new THREE.Color(0x2f8f6a) }

    this.rig.setColors({ silver, red, blue })
  }

  private loop = () => {
    if (this.disposed) return
    this.rafId = requestAnimationFrame(this.loop)
    this.renderFrame()
  }

  private renderFrame() {
    const delta = Math.min(0.05, this.clock.getDelta())
    const t = this.clock.elapsedTime

    const now = performance.now()
    const idleLimit = Math.max(30, this.sleepMinutes) * 1000 * 0.5
    const sleeping = now - this.lastActivityAt > this.sleepMinutes * 60 * 1000
    const idle = !sleeping && now - this.lastActivityAt > idleLimit

    if (sleeping) this.currentState = 'sleeping'
    else if (this.buttons.size > 0 || this.keys.size > 0) this.currentState = 'typing'
    else if (this.mouseActive && now - this.lastActivityAt < 1200) this.currentState = 'moving'
    else if (idle) this.currentState = 'idle_action'
    else this.currentState = 'idle'

    this.currentIdleAction = this.currentState === 'idle_action' ? 'stretch' : ''

    const typing = this.currentState === 'typing'
    const beam = now < this.beamUntil
    const lowPower = sleeping || now - this.lastActivityAt > idleLimit * 1.6

    updateUltramanRig(this.rig, t, {
      typing,
      sleeping,
      looking: this.pointerX * 0.5,
      petting: this.buttons.size > 0,
      beam,
      lowPower,
      mouseOffsetX: this.mouseOffsetX,
      mouseOffsetY: this.mouseOffsetY,
      wheelFlash: this.wheelFlash,
      delta,
    })

    if (this.wheelFlash > 0) this.wheelFlash = Math.max(0, this.wheelFlash - delta * 2)

    this.renderer.render(this.scene, this.camera)
    if (this.afterRender) {
      try { this.afterRender() } catch { /* ignore */ }
    }
  }

  // ---------- RefCatApi 实现 ----------

  setInput(keys: Set<string>, buttons: Set<string>): void {
    this.keys = keys
    this.buttons = buttons
    this.lastActivityAt = performance.now()
    // 按住 Shift 触发斯派修姆光线姿势
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) {
      this.beamUntil = performance.now() + 1200
    }
  }

  tap(side: 'Left' | 'Right'): void {
    // 隐私模式下的左右手提示：让身体朝对应方向短促一摆
    this.pointerX = side === 'Left' ? -0.6 : 0.6
    this.lastActivityAt = performance.now()
  }

  setOptions(options: Record<string, unknown>): void {
    if (typeof options.sleepMinutes === 'number') this.sleepMinutes = options.sleepMinutes
    if (typeof options.idleActions === 'boolean') this.idleActions = options.idleActions
    if (typeof options.coat === 'string') this.applyCoatFromOptions(options.coat)
  }

  setCustomCoat(coat: CoatPalette): void {
    // 把"我的猫"配色映射到奥特曼素体：fur→银底，patch→红，eye→计时器/眼灯
    const silver = hexToColor(coat.fur, 0xd8dee9)
    const red = hexToColor(coat.patch, 0xe23b3b)
    const blue = hexToColor(coat.eye, 0x2f74d0)
    this.rig.setColors({ silver, red, blue })
  }

  mouseMoved(): void {
    this.lastActivityAt = performance.now()
    this.mouseActive = true
  }

  mouseWheel(delta: number): void {
    this.wheelFlash = 1
    this.lastActivityAt = performance.now()
    void delta
  }

  clear(): void {
    this.keys = new Set<string>()
    this.buttons = new Set<string>()
  }

  state(): string {
    return this.currentState
  }

  idleAction(): string {
    return this.currentIdleAction
  }

  headSideAt(clientX: number, clientY: number): number {
    const canvas = this.renderer.domElement
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return 0
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1
    this.ndc.y = -(((clientY - rect.top) / rect.height) * 2 - 1)
    this.raycaster.setFromCamera(this.ndc, this.camera)
    const hits = this.raycaster.intersectObject(this.rig.head, true)
    if (hits.length === 0) return 0
    // 以头部局部 x 判定左右：>0 为右爪侧，<0 为左爪侧
    const localX = hits[0].point.x
    return localX >= 0 ? 1 : -1
  }

  hitRegions(): Region[] {
    const rect = this.renderer.domElement.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return []
    const project = (obj: THREE.Object3D, halfW: number, halfH: number): Region | null => {
      const box = new THREE.Box3().setFromObject(obj)
      if (box.isEmpty()) return null
      const center = box.getCenter(new THREE.Vector3())
      center.project(this.camera)
      if (center.z < -1 || center.z > 1) return null
      const cx = (center.x * 0.5 + 0.5) * rect.width
      const cy = (1 - (center.y * 0.5 + 0.5)) * rect.height
      return [
        Math.max(0, cx - halfW),
        Math.max(0, cy - halfH),
        Math.min(rect.width, cx + halfW),
        Math.min(rect.height, cy + halfH),
      ]
    }
    const regions: Region[] = []
    const head = project(this.rig.head, rect.width * 0.16, rect.height * 0.16)
    if (head) regions.push(head)
    const body = project(this.rig.body, rect.width * 0.2, rect.height * 0.24)
    if (body) regions.push(body)
    return regions
  }

  setPointerNdc(x: number, y: number): void {
    this.pointerX = Math.max(-1, Math.min(1, x))
    this.pointerY = Math.max(-1, Math.min(1, y))
  }

  setMouseActive(): void {
    this.mouseActive = true
    this.lastActivityAt = performance.now()
  }

  nudgeMouse(dx: number, dy: number): void {
    // 伸爪够鼠标：把光标偏移交给模型层做手臂/视线补偿
    this.mouseOffsetX = Math.max(-0.2, Math.min(0.2, dx))
    this.mouseOffsetY = Math.max(-0.16, Math.min(0.16, dy))
    this.lastActivityAt = performance.now()
  }

  setLayout(_layout: string): void {
    // 键盘布局只影响按键字母提示，奥特曼模型不渲染键盘，忽略
  }

  setAfterRender(callback: (() => void) | null): void {
    this.afterRender = callback
  }

  captureFrame(opacity: number): ImageData | null {
    try {
      const src = this.renderer.domElement
      const w = src.width
      const h = src.height
      if (!w || !h) return null
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) return null
      if (opacity < 1) ctx.globalAlpha = opacity
      ctx.drawImage(src, 0, 0)
      return ctx.getImageData(0, 0, w, h)
    } catch {
      return null
    }
  }

  destroy(): void {
    this.disposed = true
    if (this.rafId) cancelAnimationFrame(this.rafId)
    this.rafId = 0
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose?.()
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(material)) material.forEach((m) => m.dispose?.())
      else material?.dispose?.()
    })
    this.renderer.dispose()
    if (this.renderer.domElement.parentNode === this.host) {
      this.host.removeChild(this.renderer.domElement)
    }
  }
}

export function createUltramanCat(
  host: HTMLElement,
  options?: CreateCatOptions,
): RefCatApi | null {
  try {
    return new UltramanCat(host, options)
  } catch {
    return null
  }
}

// 供 main.ts 调用：把 window.createCat 覆盖为奥特曼实现
export function installUltramanCat(): void {
  if (typeof window === 'undefined') return
  window.createCat = createUltramanCat as unknown as Window['createCat']
  void SLEEP_DEFAULT_MS
}
