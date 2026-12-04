// 原创"银红蓝光之巨人"风格程序化 3D 模型（个人本地测试用，非官方资产）。
// 无外部 GLB / 贴图依赖，全部由 three.js 基础几何体拼装。
// 对外暴露 Rig 结构，供 src/ultraman/createCat.ts 驱动。

import * as THREE from 'three'

export type UltraRig = {
  root: THREE.Group
  head: THREE.Group
  body: THREE.Group
  leftArm: THREE.Group
  rightArm: THREE.Group
  leftLeg: THREE.Group
  rightLeg: THREE.Group
  timer: THREE.Mesh
  eyeL: THREE.Mesh
  eyeR: THREE.Mesh
  setColors(colors: { silver?: THREE.Color; red?: THREE.Color; blue?: THREE.Color }): void
}

type UltraState = {
  typing?: boolean
  sleeping?: boolean
  looking?: number
  petting?: boolean
  beam?: boolean
  lowPower?: boolean
  mouseOffsetX?: number
  mouseOffsetY?: number
  wheelFlash?: number
  delta?: number
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, material)
  mesh.position.set(...pos)
  mesh.rotation.set(...rot)
  mesh.scale.set(...scale)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

export function createUltramanRig(): UltraRig {
  const root = new THREE.Group()
  root.name = 'ultraman_rig_root'

  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd8dee9, roughness: 0.28, metalness: 0.45 })
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe23b3b, roughness: 0.42, metalness: 0.08 })
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x2f74d0, roughness: 0.38, metalness: 0.12 })
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.5, metalness: 0.05 })
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffd54a, roughness: 0.3, metalness: 0.1 })
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x9be8ff, emissive: 0x2ad4ff, emissiveIntensity: 2.2, roughness: 0.15, metalness: 0.1,
  })
  const timerMat = new THREE.MeshStandardMaterial({
    color: 0x9be8ff, emissive: 0x2ad4ff, emissiveIntensity: 2.2, roughness: 0.15, metalness: 0.1,
  })

  // 躯干
  const body = new THREE.Group()
  body.name = 'body'
  root.add(body)

  addMesh(body, new THREE.CapsuleGeometry(0.42, 0.72, 8, 18), silverMat, [0, 1.55, 0])
  addMesh(body, new THREE.CapsuleGeometry(0.43, 0.26, 8, 18), redMat, [0, 1.36, 0], [0, 0, 0], [1, 1, 0.98])
  addMesh(body, new THREE.CapsuleGeometry(0.31, 0.58, 8, 18), blueMat, [0, 1.62, 0.26], [0, 0, 0], [0.92, 1, 0.35])

  const timer = addMesh(
    body,
    new THREE.CylinderGeometry(0.13, 0.13, 0.08, 24),
    timerMat,
    [0, 1.66, 0.43],
    [Math.PI / 2, 0, 0],
  )
  timer.name = 'timer'

  addMesh(body, new THREE.SphereGeometry(0.23, 20, 14), redMat, [-0.48, 1.94, 0], [0, 0, 0], [1, 0.75, 1])
  addMesh(body, new THREE.SphereGeometry(0.23, 20, 14), redMat, [0.48, 1.94, 0], [0, 0, 0], [1, 0.75, 1])

  addMesh(body, new THREE.CylinderGeometry(0.46, 0.38, 0.28, 24), silverMat, [0, 1.02, 0])
  addMesh(body, new THREE.TorusGeometry(0.39, 0.055, 10, 28), redMat, [0, 1.02, 0], [Math.PI / 2, 0, 0])

  // 头
  const head = new THREE.Group()
  head.name = 'head'
  head.position.set(0, 2.35, 0)
  body.add(head)

  addMesh(head, new THREE.SphereGeometry(0.36, 28, 22), silverMat, [0, 0, 0], [0, 0, 0], [1, 1.08, 0.95])
  addMesh(head, new THREE.CapsuleGeometry(0.11, 0.22, 6, 12), redMat, [0, 0.28, 0.02])
  addMesh(head, new THREE.ConeGeometry(0.085, 0.42, 16), silverMat, [0, 0.58, 0.02])

  const eyeGeo = new THREE.CapsuleGeometry(0.045, 0.18, 6, 12)
  const eyeL = addMesh(head, eyeGeo, glowMat, [-0.14, 0.03, 0.32], [Math.PI / 2, 0, -0.25])
  const eyeR = addMesh(head, eyeGeo, glowMat, [0.14, 0.03, 0.32], [Math.PI / 2, 0, 0.25])
  eyeL.name = 'eye_left'
  eyeR.name = 'eye_right'

  addMesh(head, new THREE.BoxGeometry(0.18, 0.035, 0.04), blackMat, [0, -0.15, 0.34])

  // 手臂
  const leftArm = new THREE.Group()
  leftArm.name = 'left_arm'
  leftArm.position.set(-0.55, 1.92, 0)
  body.add(leftArm)
  addMesh(leftArm, new THREE.CapsuleGeometry(0.12, 0.48, 8, 14), silverMat, [0, -0.32, 0])
  addMesh(leftArm, new THREE.CapsuleGeometry(0.13, 0.42, 8, 14), redMat, [0, -0.76, 0])
  addMesh(leftArm, new THREE.SphereGeometry(0.15, 18, 14), silverMat, [0, -1.08, 0])

  const rightArm = new THREE.Group()
  rightArm.name = 'right_arm'
  rightArm.position.set(0.55, 1.92, 0)
  body.add(rightArm)
  addMesh(rightArm, new THREE.CapsuleGeometry(0.12, 0.48, 8, 14), silverMat, [0, -0.32, 0])
  addMesh(rightArm, new THREE.CapsuleGeometry(0.13, 0.42, 8, 14), redMat, [0, -0.76, 0])
  addMesh(rightArm, new THREE.SphereGeometry(0.15, 18, 14), silverMat, [0, -1.08, 0])

  // 腿
  const leftLeg = new THREE.Group()
  leftLeg.name = 'left_leg'
  leftLeg.position.set(-0.2, 0.92, 0)
  body.add(leftLeg)
  addMesh(leftLeg, new THREE.CapsuleGeometry(0.16, 0.52, 8, 14), silverMat, [0, -0.36, 0])
  addMesh(leftLeg, new THREE.CapsuleGeometry(0.17, 0.42, 8, 14), redMat, [0, -0.86, 0])
  addMesh(leftLeg, new THREE.BoxGeometry(0.28, 0.14, 0.42), silverMat, [0, -1.18, 0.08])
  addMesh(leftLeg, new THREE.BoxGeometry(0.3, 0.05, 0.45), yellowMat, [0, -1.26, 0.09])

  const rightLeg = new THREE.Group()
  rightLeg.name = 'right_leg'
  rightLeg.position.set(0.2, 0.92, 0)
  body.add(rightLeg)
  addMesh(rightLeg, new THREE.CapsuleGeometry(0.16, 0.52, 8, 14), silverMat, [0, -0.36, 0])
  addMesh(rightLeg, new THREE.CapsuleGeometry(0.17, 0.42, 8, 14), redMat, [0, -0.86, 0])
  addMesh(rightLeg, new THREE.BoxGeometry(0.28, 0.14, 0.42), silverMat, [0, -1.18, 0.08])
  addMesh(rightLeg, new THREE.BoxGeometry(0.3, 0.05, 0.45), yellowMat, [0, -1.26, 0.09])

  root.scale.setScalar(0.62)
  root.position.y = -0.35

  return {
    root,
    head,
    body,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    timer,
    eyeL,
    eyeR,
    setColors({ silver, red, blue }) {
      if (silver) silverMat.color.copy(silver)
      if (red) redMat.color.copy(red)
      if (blue) blueMat.color.copy(blue)
    },
  }
}

export function updateUltramanRig(rig: UltraRig, t: number, state: UltraState): void {
  const {
    typing = false,
    sleeping = false,
    looking = 0,
    petting = false,
    beam = false,
    lowPower = false,
    mouseOffsetX = 0,
    mouseOffsetY = 0,
    wheelFlash = 0,
  } = state

  // 计时器呼吸灯
  const pulse = 1 + Math.sin(t * 5) * 0.12
  rig.timer.scale.setScalar(pulse)

  const timerMat = rig.timer.material as THREE.MeshStandardMaterial
  if (lowPower) {
    timerMat.emissive.setHex(0xff2222)
    timerMat.color.setHex(0xff6666)
    timerMat.emissiveIntensity = 0.8 + Math.sin(t * 12) * 1.5
  } else {
    timerMat.emissive.setHex(0x2ad4ff)
    timerMat.color.setHex(0x9be8ff)
    timerMat.emissiveIntensity = 1.5 + Math.sin(t * 5) * 0.8
  }

  if (wheelFlash > 0) {
    timerMat.emissiveIntensity += wheelFlash * 1.5
  }

  if (sleeping) {
    rig.leftArm.rotation.set(-0.15, 0, 0)
    rig.rightArm.rotation.set(-0.15, 0, 0)
    rig.leftLeg.rotation.set(0, 0, 0)
    rig.rightLeg.rotation.set(0, 0, 0)
    rig.timer.visible = false
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, 0.35, 0.1)
    rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, looking, 0.12)
    rig.head.rotation.z *= 0.85
    rig.body.position.y = Math.sin(t * 1.1) * 0.015
    return
  }

  rig.timer.visible = true

  if (beam) {
    rig.leftArm.rotation.set(-1.2, 0, 0.3)
    rig.rightArm.rotation.set(-1.2, 0, -0.3)
    rig.body.rotation.x = THREE.MathUtils.lerp(rig.body.rotation.x, -0.1, 0.2)
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, -0.15, 0.2)
    rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, looking, 0.12)
    rig.leftLeg.rotation.set(0, 0, 0)
    rig.rightLeg.rotation.set(0, 0, 0)
    timerMat.emissiveIntensity = 3 + Math.sin(t * 20) * 1.5
    return
  }

  rig.body.rotation.x *= 0.9
  rig.head.rotation.x *= 0.9

  // 呼吸
  rig.body.position.y = Math.sin(t * 2.2) * 0.025

  // 头部追踪光标
  rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, looking + mouseOffsetX * 0.6, 0.12)
  rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, Math.sin(t * 1.7) * 0.04 - mouseOffsetY * 0.4, 0.12)

  // 闲置摆动
  const idleSwing = Math.sin(t * 1.8) * 0.12
  rig.leftArm.rotation.x = idleSwing
  rig.rightArm.rotation.x = -idleSwing
  rig.leftLeg.rotation.x = -idleSwing * 0.35
  rig.rightLeg.rotation.x = idleSwing * 0.35

  // 摸头晃脑
  if (petting) rig.head.rotation.z = Math.sin(t * 8) * 0.08
  else rig.head.rotation.z *= 0.85

  // 打字摆臂
  if (typing) {
    const punch = Math.sin(t * 18) * 0.5
    rig.leftArm.rotation.x = -0.7 + punch
    rig.rightArm.rotation.x = -0.7 - punch
  }
}
