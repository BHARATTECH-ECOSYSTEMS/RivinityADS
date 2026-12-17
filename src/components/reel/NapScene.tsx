'use client'

import { useEffect, useRef } from 'react'
import type * as T from 'three'
import { reduced } from './kit'

/**
 * One loop, in seconds. Asleep with the head down, a thought cloud fills
 * with dots, it pops and he lifts awake, types, gives a thumbs up, types on,
 * then droops and drops back to sleep.
 */
const LOOP = 8
const BUBBLES = 0.9
const CLOUD = 1.5
const POP = 3.1
const LIFT = 3.25
const UP = 3.5
const THUMB = 5.2
const THUMB_DOWN = 6.3
const DROOP = 7.05
/** Pixel budget for the canvas, same idea as Shader.tsx: big screens stay cheap. */
const MAX_PX = 900_000
/** Drawn at 30 fps: the motion is slow, and it is half the work of 60 fps. */
const FRAME_MS = 1000 / 30

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const backOut = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2)
/** 0 before a, springs past 1 and settles by a + d. */
const pop = (a: number, d: number, t: number) => backOut((t - a) / d)
/** Hands the main thread back, so building the scene never blocks a scroll frame for long. */
const breathe = () => new Promise<void>((r) => setTimeout(r, 0))
/** Small seeded random, so the painted leaves look the same on every visit. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/** How awake the figure is at time t in the loop: 0 asleep, 1 awake, above 1 as the lift overshoots. */
function awakeAt(t: number) {
  if (t < LIFT) return 0
  if (t < UP) return backOut((t - LIFT) / (UP - LIFT))
  if (t < DROOP) return 1
  // Slow at first, then the head falls.
  return 1 - ((t - DROOP) / (LOOP - DROOP)) ** 2.4
}

async function mount(box: HTMLElement, still: boolean) {
  const THREE = await import('three')
  const { RoundedBoxGeometry } = await import('three/examples/jsm/geometries/RoundedBoxGeometry.js')
  await breathe()

  // A fresh canvas per mount, so a lost context is never handed to the next one.
  const canvas = document.createElement('canvas')
  canvas.className = 'rl-nap__canvas'
  // Built before the canvas joins the page: with no WebGL this throws and leaves nothing behind.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  box.appendChild(canvas)
  const drop = () => {
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }
  try {
    return await build(THREE, RoundedBoxGeometry, renderer, canvas, still, drop)
  } catch (err) {
    drop()
    throw err
  }
}

async function build(
  THREE: typeof import('three'),
  RoundedBoxGeometry: typeof import('three/examples/jsm/geometries/RoundedBoxGeometry.js').RoundedBoxGeometry,
  renderer: T.WebGLRenderer,
  canvas: HTMLCanvasElement,
  still: boolean,
  drop: () => void,
) {
  renderer.setClearColor(0x000000, 0)
  // Reading back each shader's compile log blocks until it is built; the shaders here are fixed.
  renderer.debug.checkShaderErrors = false
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 40)
  camera.position.set(0.9, 2.9, 9.6)
  camera.lookAt(-0.4, 1.42, 0.2)

  scene.add(new THREE.HemisphereLight(0xffffff, 0xe9dfcb, 1.25))
  const sun = new THREE.DirectionalLight(0xfff1da, 1.75)
  sun.position.set(-3.4, 5.5, 4.4)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 8
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.02
  const sc = sun.shadow.camera
  sc.left = -4.2
  sc.right = 4.2
  sc.top = 4.2
  sc.bottom = -4.2
  sc.far = 18
  scene.add(sun)
  const fill = new THREE.DirectionalLight(0xffffff, 0.4)
  fill.position.set(4, 1.5, 3)
  scene.add(fill)
  // A cool light from behind picks out the edges, so the clay reads round instead of flat.
  const rim = new THREE.DirectionalLight(0xdfe8ff, 0.55)
  rim.position.set(2.5, 3.5, -4)
  scene.add(rim)

  // A grain of noise, used as a bump map so cloth reads as felt, not plastic.
  const rand = seeded(7)
  const gc = document.createElement('canvas')
  gc.width = gc.height = 128
  const gx = gc.getContext('2d')
  if (gx) {
    const img = gx.createImageData(128, 128)
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 90 + rand() * 165
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
      img.data[i + 3] = 255
    }
    gx.putImageData(img, 0, 0)
  }
  const grain = new THREE.CanvasTexture(gc)
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  grain.repeat.set(9, 6)

  const clay = (color: number, roughness = 0.88) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 })
  /** Cloth: a soft sheen at grazing angles and a felt grain. */
  const cloth = (color: number, sheen: number, bump: number) =>
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 1,
      sheen: 0.55,
      sheenColor: new THREE.Color(sheen),
      sheenRoughness: 0.7,
      bumpMap: grain,
      bumpScale: bump,
    })
  const mat = {
    yellow: clay(0xf2bb2c, 0.7),
    bag: cloth(0x3f5a8c, 0x7d93bf, 1.6),
    hoodie: cloth(0x4f6ea4, 0x8ea6d4, 0.8),
    phones: clay(0x4c69a0, 0.5),
    cushion: clay(0x3c5686, 0.85),
    trouser: cloth(0xf1e9d7, 0xffffff, 0.5),
    paper: clay(0xfbf7ee, 0.8),
    pages: clay(0xf4ecd8, 0.95),
    metal: new THREE.MeshStandardMaterial({ color: 0xc3c6c8, roughness: 0.32, metalness: 0.55 }),
    keys: clay(0x2a2c30, 0.6),
    screen: new THREE.MeshStandardMaterial({ color: 0x1d2433, emissive: 0x9ab8ff, emissiveIntensity: 0.35 }),
    band: clay(0x8a8f96, 0.7),
    ink: clay(0x1b1814, 0.45),
    stem: clay(0x4a8a37, 0.7),
    soil: clay(0x4a3a2c, 1),
    coral: clay(0xe3694c, 0.85),
    cloud: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.22, roughness: 0.9 }),
  }

  const add = (geo: T.BufferGeometry, m: T.Material, parent: T.Object3D = scene, shadow = true) => {
    const mesh = new THREE.Mesh(geo, m)
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const Y = new THREE.Vector3(0, 1, 0)
  type V3 = [number, number, number]
  /** A clay limb: a capsule laid between two points. */
  const limb = (a: V3, b: V3, r: number, m: T.Material, parent: T.Object3D, shadow = true) => {
    const va = new THREE.Vector3(...a)
    const dir = new THREE.Vector3(...b).sub(va)
    const mesh = add(new THREE.CapsuleGeometry(r, dir.length(), 4, 10), m, parent, shadow)
    mesh.position.copy(va).addScaledVector(dir, 0.5)
    mesh.quaternion.setFromUnitVectors(Y, dir.normalize())
    return mesh
  }

  // Floor that only shows the shadows, so the page colour stays the footer's own.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.ShadowMaterial({ opacity: 0.17 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)

  // The figure and its bean bag are built facing +z, then turned three-quarters to the right.
  const world = new THREE.Group()
  world.rotation.y = 0.98
  scene.add(world)

  // Bean bag: a tall sphere with a flat base and a deep seat the figure sinks into.
  const bagGeo = new THREE.SphereGeometry(1.2, 48, 32)
  const p = bagGeo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    let y = p.getY(i)
    const z = p.getZ(i)
    if (y > 0) {
      const d = Math.hypot(x * 0.9, z - 0.42) / 0.9
      if (d < 1) y -= 0.52 * (1 - d * d) ** 1.5
      if (z < 0) y += 0.2 * smooth(0, -0.8, z)
    }
    p.setY(i, Math.max(y, -0.62))
  }
  bagGeo.computeVertexNormals()
  const bag = add(bagGeo, mat.bag, world)
  bag.scale.set(1.42, 0.9, 1.32)
  bag.position.set(0, 0.57, -0.22)

  await breathe()
  const guy = new THREE.Group()
  world.add(guy)
  const torso = add(new THREE.CapsuleGeometry(0.37, 0.4, 8, 18), mat.hoodie, guy)
  torso.position.set(0, 1.3, 0.02)
  const hood = add(new THREE.SphereGeometry(0.32, 18, 14), mat.hoodie, guy)
  hood.scale.set(1.25, 0.7, 1)
  hood.position.set(0, 1.58, -0.24)
  const pocket = add(new THREE.SphereGeometry(0.26, 16, 12), mat.hoodie, guy)
  pocket.scale.set(1.15, 0.6, 0.5)
  pocket.position.set(0, 1.12, 0.33)
  for (const s of [-1, 1]) {
    const cord = add(new THREE.CapsuleGeometry(0.013, 0.17, 3, 6), mat.paper, guy, false)
    cord.position.set(0.07 * s, 1.36, 0.385)
    cord.rotation.x = -0.12
  }

  const head = new THREE.Group()
  const headY = 1.6
  head.position.set(0, headY, 0.05)
  guy.add(head)
  // Head cube: 0.92 wide, its sides at x = ±0.46, its top at y = 0.87.
  add(new RoundedBoxGeometry(0.92, 0.84, 0.86, 4, 0.045), mat.yellow, head).position.y = 0.45
  const eyes = [-0.17, 0.17].map((x) => {
    const eye = add(new RoundedBoxGeometry(0.1, 0.1, 0.03, 3, 0.045), mat.ink, head, false)
    eye.position.set(x, 0.36, 0.432)
    return eye
  })
  // Headphones sit outside the cube: the band hugs its top and corners,
  // each cup rests on a side face.
  const bandPath = new THREE.CatmullRomCurve3(
    [
      [-0.6, 0.38],
      [-0.6, 0.72],
      [-0.5, 0.93],
      [0, 0.95],
      [0.5, 0.93],
      [0.6, 0.72],
      [0.6, 0.38],
    ].map(([x, y]) => new THREE.Vector3(x, y, -0.04)),
  )
  add(new THREE.TubeGeometry(bandPath, 40, 0.05, 8), mat.phones, head)
  for (const s of [-1, 1]) {
    const cup = new THREE.Group()
    cup.position.set(0.46 * s, 0.42, -0.04)
    cup.rotation.z = (Math.PI / 2) * s
    head.add(cup)
    // Cylinders stand along y; turned, y points out of the side face.
    add(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 28), mat.cushion, cup).position.y = -0.04
    add(new THREE.CylinderGeometry(0.27, 0.26, 0.12, 28), mat.phones, cup).position.y = -0.14
    const ring = add(new THREE.TorusGeometry(0.17, 0.022, 8, 28), mat.cushion, cup, false)
    ring.rotation.x = Math.PI / 2
    ring.position.y = -0.2
  }

  const fingerGeo = new THREE.CapsuleGeometry(0.037, 0.12, 4, 8)
  const thumbGeo = new THREE.CapsuleGeometry(0.047, 0.11, 4, 10)
  thumbGeo.translate(0, 0.1, 0)
  // Arms: shoulder, elbow and hand pivots, so one arm can rise for the thumbs up.
  const arms = [-1, 1].map((s) => {
    const shoulder = new THREE.Group()
    shoulder.position.set(0.41 * s, 1.5, 0.04)
    guy.add(shoulder)
    const elbowAt: V3 = [-0.03 * s, -0.34, 0.3]
    limb([0, 0, 0], elbowAt, 0.135, mat.hoodie, shoulder)
    const elbow = new THREE.Group()
    elbow.position.set(...elbowAt)
    shoulder.add(elbow)
    const wristAt: V3 = [-0.17 * s, 0.14, 0.34]
    limb([0, 0, 0], wristAt, 0.125, mat.hoodie, elbow)
    const hand = new THREE.Group()
    hand.position.set(-0.18 * s, 0.15, 0.37)
    elbow.add(hand)
    // A yellow fist, the same clay as the head and feet, so it reads against the
    // blue hoodie and bag: a palm block with four curled fingers across its front.
    add(new RoundedBoxGeometry(0.2, 0.24, 0.18, 3, 0.06), mat.yellow, hand)
    for (const y of [0.075, 0.025, -0.025, -0.075]) {
      const finger = add(fingerGeo, mat.yellow, hand)
      finger.rotation.z = Math.PI / 2
      finger.position.set(0.01, y, 0.085)
    }
    // The thumb grows up out of the top of the fist, over the first finger.
    // Its pivot is its base, so scaling it pushes it out rather than inflating it.
    const thumb = new THREE.Group()
    thumb.position.set(-0.04, 0.1, 0.05)
    thumb.rotation.z = 0.12
    thumb.scale.set(0.6, 0.01, 0.6)
    hand.add(thumb)
    // Only the near hand ever shows its thumb.
    if (s < 0) add(thumbGeo, mat.yellow, thumb)
    return {
      shoulder,
      elbow,
      hand,
      thumb,
      elbowDir: new THREE.Vector3(...elbowAt).normalize(),
      wristDir: new THREE.Vector3(...wristAt).normalize(),
    }
  })
  // The near arm's thumbs-up pose: upper arm out and up, forearm upright, so the
  // fist and thumb stand clear of the head against the wall. Solved once here as rotations at each joint.
  const near = arms[0]
  const qShoulder = new THREE.Quaternion().setFromUnitVectors(near.elbowDir, new THREE.Vector3(-0.8, 0.4, -0.45).normalize())
  const upInShoulder = new THREE.Vector3(-0.05, 1, -0.1).normalize().applyQuaternion(qShoulder.clone().invert())
  const qElbow = new THREE.Quaternion().setFromUnitVectors(near.wristDir, upInShoulder)
  const qArm = qShoulder.clone().multiply(qElbow)
  // The fist stands upright with its fingers turned to the camera.
  const toCamera = new THREE.Vector3(camera.position.x, 0, camera.position.z).applyAxisAngle(Y, -world.rotation.y).normalize()
  const qFist = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(Y, toCamera), Y, toCamera),
  )
  const qHand = qArm.invert().multiply(qFist)
  const qRest = new THREE.Quaternion()

  for (const s of [-1, 1]) {
    limb([0.2 * s, 1.04, 0.24], [0.28 * s, 1.12, 1.0], 0.185, mat.trouser, guy)
    limb([0.28 * s, 1.12, 1.0], [0.33 * s, 0.42, 1.4], 0.165, mat.trouser, guy)
    const shoe = add(new RoundedBoxGeometry(0.37, 0.35, 0.42, 4, 0.045), mat.yellow, guy)
    shoe.position.set(0.35 * s, 0.2, 1.53)
    shoe.rotation.set(-0.3, 0.22 * s, 0.06 * s)
  }

  // Laptop: a metal shell, a dark keyboard deck and a lit screen facing him.
  const laptop = new THREE.Group()
  laptop.position.set(0, 1.31, 0.74)
  laptop.rotation.x = 0.04
  guy.add(laptop)
  add(new RoundedBoxGeometry(0.8, 0.04, 0.5, 3, 0.018), mat.metal, laptop)
  const deck = add(new THREE.PlaneGeometry(0.68, 0.26), mat.keys, laptop, false)
  deck.rotation.x = -Math.PI / 2
  deck.position.set(0, 0.021, 0.05)
  const lid = new THREE.Group()
  lid.position.set(0, 0.24, 0.3)
  lid.rotation.x = 0.26
  laptop.add(lid)
  add(new RoundedBoxGeometry(0.8, 0.5, 0.03, 3, 0.014), mat.metal, lid)
  const screen = add(new THREE.PlaneGeometry(0.72, 0.42), mat.screen, lid, false)
  screen.rotation.y = Math.PI
  screen.position.z = -0.016
  // The screen lights the face. It has no shadow of its own, so it stays cheap.
  const glow = new THREE.PointLight(0xdfe8ff, 0, 1.6, 2)
  glow.position.set(0, 1.7, 0.95)
  guy.add(glow)

  await breathe()
  // Mushroom lamp, with a warm pool of light on the floor round it.
  const lamp: [number, number] = [-1.78, 1.5]
  add(new THREE.CylinderGeometry(0.28, 0.3, 0.05, 28), mat.paper).position.set(lamp[0], 0.025, lamp[1])
  add(new THREE.CylinderGeometry(0.13, 0.17, 0.62, 20), mat.paper).position.set(lamp[0], 0.36, lamp[1])
  const capMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, emissive: 0xffe6ae, emissiveIntensity: 0.62, roughness: 0.7 })
  const cap = add(new THREE.SphereGeometry(0.48, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), capMat)
  cap.scale.y = 0.8
  cap.position.set(lamp[0], 0.66, lamp[1])
  const under = add(new THREE.CircleGeometry(0.48, 28), capMat, scene, false)
  under.rotation.x = Math.PI / 2
  under.position.set(lamp[0], 0.66, lamp[1])
  const lampLight = new THREE.PointLight(0xffdc94, 1.5, 3.4, 1.4)
  lampLight.position.set(lamp[0], 0.56, lamp[1])
  scene.add(lampLight)
  const pc = document.createElement('canvas')
  pc.width = pc.height = 128
  const px = pc.getContext('2d')
  if (px) {
    const g = px.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,214,140,0.55)')
    g.addColorStop(1, 'rgba(255,214,140,0)')
    px.fillStyle = g
    px.fillRect(0, 0, 128, 128)
  }
  const poolTex = new THREE.CanvasTexture(pc)
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, toneMapped: false }),
  )
  pool.rotation.x = -Math.PI / 2
  pool.position.set(lamp[0], 0.004, lamp[1])
  scene.add(pool)

  // Three books: two covers, a spine and the page block; the top two have a band.
  ;[mat.coral, mat.phones, mat.yellow].forEach((m, i) => {
    const book = new THREE.Group()
    book.position.set(-1.05, 0.075 + i * 0.15, 2.0)
    book.rotation.y = 0.42 - i * 0.1
    scene.add(book)
    for (const y of [-0.0575, 0.0575]) add(new RoundedBoxGeometry(0.72, 0.035, 0.5, 2, 0.012), m, book).position.y = y
    add(new RoundedBoxGeometry(0.72, 0.15, 0.04, 2, 0.015), m, book).position.z = -0.23
    add(new THREE.BoxGeometry(0.68, 0.08, 0.46), mat.pages, book).position.z = 0.0
    if (i) add(new THREE.BoxGeometry(0.17, 0.156, 0.506), mat.band, book).position.x = -0.06
  })

  await breathe()
  // Trailing pothos: variegated heart leaves on stems over a white pot,
  // one vine running down its side to the floor.
  const pot: [number, number] = [-2.5, 0.1]
  add(new THREE.CylinderGeometry(0.46, 0.4, 0.86, 28), mat.paper).position.set(pot[0], 0.43, pot[1])
  const lip = add(new THREE.TorusGeometry(0.45, 0.03, 8, 32), mat.paper)
  lip.rotation.x = Math.PI / 2
  lip.position.set(pot[0], 0.86, pot[1])
  const soil = add(new THREE.CircleGeometry(0.43, 28), mat.soil, scene, false)
  soil.rotation.x = -Math.PI / 2
  soil.position.set(pot[0], 0.83, pot[1])

  // Leaf: a heart painted on a canvas (its alpha is the outline), on a bent plane.
  const lc = document.createElement('canvas')
  lc.width = lc.height = 256
  const lx = lc.getContext('2d')
  if (lx) {
    // Shape space: x -0.36..0.36, y 0..0.74 (base to tip) onto the 256 px square.
    const P = (x: number, y: number): [number, number] => [128 + (x / 0.72) * 256, 256 - (y / 0.74) * 256]
    lx.beginPath()
    lx.moveTo(...P(0, 0.06))
    lx.bezierCurveTo(...P(-0.14, -0.07), ...P(-0.36, 0.05), ...P(-0.3, 0.31))
    lx.bezierCurveTo(...P(-0.26, 0.5), ...P(-0.08, 0.58), ...P(0, 0.74))
    lx.bezierCurveTo(...P(0.08, 0.58), ...P(0.26, 0.5), ...P(0.3, 0.31))
    lx.bezierCurveTo(...P(0.36, 0.05), ...P(0.14, -0.07), ...P(0, 0.06))
    const g = lx.createLinearGradient(0, 256, 0, 0)
    g.addColorStop(0, '#3a8331')
    g.addColorStop(1, '#5aa846')
    lx.fillStyle = g
    lx.fill()
    lx.save()
    lx.clip()
    // Cream-yellow streaks fanning out from the base, as on a golden pothos.
    lx.lineCap = 'round'
    const [bx, by] = P(0, 0.06)
    for (let i = 0; i < 16; i++) {
      const a = -1.25 + (i / 15) * 2.5 + (rand() - 0.5) * 0.25
      const len = 90 + rand() * 140
      lx.strokeStyle = `rgba(232,228,150,${0.22 + rand() * 0.38})`
      lx.lineWidth = 3 + rand() * 9
      lx.beginPath()
      lx.moveTo(bx, by)
      lx.quadraticCurveTo(bx + Math.sin(a) * len * 0.35, by - len * 0.55, bx + Math.sin(a) * len * 0.8, by - Math.cos(a) * len)
      lx.stroke()
    }
    // Midrib and side veins.
    lx.strokeStyle = 'rgba(214,236,170,0.75)'
    lx.lineWidth = 3.5
    lx.beginPath()
    lx.moveTo(bx, by)
    lx.lineTo(...P(0, 0.72))
    lx.stroke()
    lx.lineWidth = 1.6
    for (let i = 1; i < 6; i++) {
      const [vx, vy] = P(0, 0.06 + i * 0.11)
      for (const s of [-1, 1]) {
        lx.beginPath()
        lx.moveTo(vx, vy)
        lx.quadraticCurveTo(vx + s * 30, vy - 4, vx + s * (70 - i * 9), vy - 34)
        lx.stroke()
      }
    }
    lx.restore()
  }
  const leafTex = new THREE.CanvasTexture(lc)
  leafTex.colorSpace = THREE.SRGBColorSpace
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.55 })
  const leafDarkMat = leafMat.clone()
  leafDarkMat.color.set(0x9dbb92)
  const leafGeo = new THREE.PlaneGeometry(0.72, 0.74, 8, 8)
  leafGeo.translate(0, 0.37, 0)
  const lp = leafGeo.attributes.position
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i)
    const y = lp.getY(i)
    // Fold up along the midrib, tip curling back.
    lp.setZ(i, 0.45 * x * x - 0.2 * y * y)
  }
  leafGeo.computeVertexNormals()

  const leaves: { mesh: T.Mesh; tilt: number; k: number }[] = []
  const soilAt: V3 = [pot[0], 0.84, pot[1]]
  for (let i = 0; i < 20; i++) {
    const lift = (i % 7) / 6
    // Headings stay in the half turned to the viewer, so leaves show their faces.
    const heading = -1.3 + ((i * 0.618) % 1) * 3.1
    const r = 0.2 + (1 - lift) * 0.46
    // Top leaves stand up; lower ones droop over the rim. Nothing lies flat,
    // where the low camera would see it edge-on.
    const tilt = lift > 0.5 ? 0.3 + (1 - lift) * 1.2 : 2.05 + (0.5 - lift) * 1.1
    const mesh = add(leafGeo, i % 3 ? leafMat : leafDarkMat)
    mesh.scale.setScalar(0.5 + (i % 4) * 0.08)
    mesh.rotation.order = 'YXZ'
    mesh.rotation.set(tilt, heading, ((i % 5) - 2) * 0.12)
    const at: V3 = [pot[0] + Math.sin(heading) * r, 0.9 + lift * 1.25, pot[1] + Math.cos(heading) * r]
    mesh.position.set(...at)
    leaves.push({ mesh, tilt, k: i })
    // Its stem, from the soil out to the leaf.
    const from: V3 = [soilAt[0] + Math.sin(heading) * 0.12, soilAt[1], soilAt[2] + Math.cos(heading) * 0.12]
    limb(from, at, 0.014, mat.stem, scene, false)
  }
  const vine = new THREE.CatmullRomCurve3(
    (
      [
        [0.3, 0.86, 0.33],
        [0.46, 0.74, 0.46],
        [0.54, 0.45, 0.56],
        [0.58, 0.14, 0.62],
        [0.78, 0.03, 0.8],
        [1.05, 0.03, 0.92],
      ] as V3[]
    ).map(([x, y, z]) => new THREE.Vector3(pot[0] + x, y, pot[1] + z)),
  )
  add(new THREE.TubeGeometry(vine, 30, 0.016, 5), mat.stem, scene, false)
  for (let i = 0; i < 6; i++) {
    const at = vine.getPoint(0.12 + i * 0.16)
    const mesh = add(leafGeo, i % 2 ? leafMat : leafDarkMat)
    mesh.scale.setScalar(0.42 + (i % 3) * 0.05)
    mesh.rotation.order = 'YXZ'
    // Down the pot the leaves hang; on the floor they lie forward.
    const tilt = at.y > 0.2 ? 2.7 : 1.45
    mesh.rotation.set(tilt, 0.4 + (i % 2) * 0.9, (i % 2 ? 1 : -1) * 0.3)
    mesh.position.copy(at)
    leaves.push({ mesh, tilt, k: 20 + i })
  }

  // Sticky note with the site's own line on it, its lower corner lifting off the wall.
  const nc = document.createElement('canvas')
  nc.width = nc.height = 256
  const nx = nc.getContext('2d')
  if (nx) {
    const g = nx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#f6d955')
    g.addColorStop(1, '#fae47a')
    nx.fillStyle = g
    nx.fillRect(0, 0, 256, 256)
    nx.fillStyle = '#3a3526'
    nx.font = "italic 36px 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive"
    nx.textAlign = 'center'
    ;['From idea', 'to campaign.'].forEach((line, i) => nx.fillText(line, 128, 112 + i * 48))
  }
  const noteTex = new THREE.CanvasTexture(nc)
  noteTex.colorSpace = THREE.SRGBColorSpace
  const noteGeo = new THREE.PlaneGeometry(0.8, 0.8, 6, 6)
  const np = noteGeo.attributes.position
  for (let i = 0; i < np.count; i++) {
    const c = clamp01((np.getX(i) - np.getY(i) - 0.3) / 0.5)
    np.setZ(i, 0.08 * c * c)
  }
  noteGeo.computeVertexNormals()
  const note = add(noteGeo, new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.9, side: THREE.DoubleSide }), scene, false)
  note.position.set(-1.2, 2.66, -1.2)
  note.rotation.z = -0.13

  // Thought cloud: three bubbles rise from the head, then the cloud, then its dots.
  const bubbles = (
    [
      [0.48, 2.6, 0.32, 0.05],
      [0.58, 2.74, 0.34, 0.065],
      [0.68, 2.9, 0.36, 0.085],
    ] as [number, number, number, number][]
  ).map(([x, y, z, r]) => {
    const b = add(new THREE.SphereGeometry(r, 16, 12), mat.cloud, scene, false)
    b.position.set(x, y, z)
    return b
  })
  const cloud = new THREE.Group()
  cloud.position.set(0.85, 3.12, 0.36)
  cloud.lookAt(camera.position)
  scene.add(cloud)
  for (const [x, y, r] of [
    [0, 0, 0.27],
    [-0.28, -0.05, 0.21],
    [0.29, -0.04, 0.22],
    [-0.13, 0.15, 0.21],
    [0.16, 0.16, 0.22],
    [-0.45, -0.1, 0.14],
    [0.46, -0.09, 0.15],
    [0, -0.13, 0.21],
  ]) {
    const puff = add(new THREE.SphereGeometry(r, 18, 14), mat.cloud, cloud, false)
    puff.position.set(x, y, 0)
    puff.scale.z = 0.55
  }
  const dots = [-0.15, 0, 0.15].map((x) => {
    const d = add(new THREE.SphereGeometry(0.045, 12, 10), mat.ink, cloud, false)
    d.position.set(x, 0.01, 0.16)
    return d
  })

  const pose = (now: number) => {
    const t = now % LOOP
    const awake = awakeAt(t)
    const asleep = 1 - clamp01(awake)
    const thumbs = pop(THUMB, 0.35, t) * (1 - smooth(THUMB_DOWN, THUMB_DOWN + 0.3, t))
    const typing = smooth(UP - 0.02, UP + 0.2, t) * (1 - smooth(DROOP - 0.1, DROOP + 0.05, t))
    const breath = Math.sin(now * 1.9)
    // Asleep, the head keeps sinking, easing off as he lifts.
    const sink = 0.08 * smooth(0.3, LIFT, t) * (1 - smooth(LIFT, LIFT + 0.1, t))
    // Right after the drop it bounces once.
    const settle = t < 0.7 ? 0.1 * Math.exp(-5 * t) * Math.sin(15 * t) : 0
    // While he dreams, the head nods along with the dots.
    const dream = smooth(CLOUD, CLOUD + 0.3, t) * (1 - smooth(POP - 0.1, POP, t))

    // Asleep the head hangs forward and rolls to one side; awake it sits level,
    // glances between the screen and the keys, and turns to the viewer for the thumbs up.
    const glance = typing * (1 - clamp01(thumbs))
    head.rotation.x = 0.6 - 0.62 * awake + sink + settle + glance * (0.04 + 0.05 * Math.sin(now * 1.7)) + dream * 0.03 * Math.sin(now * 6)
    head.rotation.z = 0.22 * asleep + 0.08 * thumbs
    head.rotation.y = -0.28 - 0.18 * asleep + 0.07 * glance * Math.sin(now * 1.3) - 0.35 * thumbs
    head.position.y = headY - 0.05 * asleep
    torso.rotation.x = -0.2 + 0.1 * asleep
    torso.scale.y = 1 + 0.02 * breath * asleep
    // The lift raises the shoulders for a beat.
    guy.position.y = 0.05 * Math.sin(Math.PI * clamp01((t - LIFT) / 0.36))
    // Eyes: a dash asleep, a small square on the way up, a tall pill awake,
    // squeezed into a grin for the thumbs up.
    const open = t < THUMB ? smooth(LIFT + 0.08, UP, t) : 1 - smooth(DROOP + 0.05, DROOP + 0.17, t)
    const grin = clamp01(thumbs) * 0.55
    for (const e of eyes) e.scale.set(1.5 - 0.55 * open + grin * 0.4, 0.25 + 1.45 * open - grin * 1.2, 1)

    // Typing on the far hand; the near arm's pose is set just below.
    arms[1].shoulder.rotation.x = 0.03 * asleep + 0.05 * typing * Math.sin(now * 26 + 2.4)
    // The near arm lifts off the keys, thumb out, with a small pump at the top.
    const u = Math.max(0, thumbs)
    // First the fist comes up, then the thumb pops out, then the pump.
    const thumbOut = pop(THUMB + 0.32, 0.22, t) * (1 - smooth(THUMB_DOWN - 0.15, THUMB_DOWN, t))
    const pump = 0.12 * Math.sin(Math.PI * clamp01((t - THUMB - 0.62) / 0.3))
    near.shoulder.quaternion.slerpQuaternions(qRest, qShoulder, u)
    near.shoulder.rotateX(0.03 * asleep - pump + 0.05 * typing * (1 - u) * Math.sin(now * 26))
    near.elbow.quaternion.slerpQuaternions(qRest, qElbow, u)
    near.hand.quaternion.slerpQuaternions(qRest, qHand, u)
    const k = Math.max(0.01, thumbOut)
    near.thumb.scale.set(0.6 + 0.4 * clamp01(k), k, 0.6 + 0.4 * clamp01(k))
    near.hand.scale.setScalar(1 + 0.5 * clamp01(u))

    // The cloud: bubbles rise one by one, the cloud springs in, its dots
    // light up in turn and bob, then everything pops as he wakes.
    const gone = 1 - smooth(POP, POP + 0.14, t)
    bubbles.forEach((b, i) => b.scale.setScalar(Math.max(0.001, pop(BUBBLES + i * 0.18, 0.28, t) * gone)))
    cloud.scale.setScalar(Math.max(0.001, pop(CLOUD, 0.35, t) * gone))
    dots.forEach((d, i) => {
      const on = pop(CLOUD + 0.45 + i * 0.22, 0.2, t)
      d.scale.setScalar(Math.max(0.001, on))
      d.position.y = 0.01 + 0.03 * on * Math.max(0, Math.sin(now * 7 - i * 0.9))
    })

    glow.intensity = 0.08 + 0.22 * typing
    // A slow draught through the plant.
    for (const l of leaves) l.mesh.rotation.x = l.tilt + 0.07 * Math.sin(now * 1.1 + l.k * 1.7)
  }

  // Nothing moves on its own matrix except what pose() drives, so three.js
  // can skip recomposing the rest every frame.
  const moving = new Set<T.Object3D>([
    guy,
    head,
    torso,
    cloud,
    near.shoulder,
    near.elbow,
    near.hand,
    near.thumb,
    arms[1].shoulder,
    ...eyes,
    ...dots,
    ...bubbles,
    ...leaves.map((l) => l.mesh),
  ])
  scene.traverse((o) => {
    o.updateMatrix()
    o.matrixAutoUpdate = moving.has(o)
  })
  // Shaders compile off the main thread where the browser allows it.
  await breathe()
  await renderer.compileAsync(scene, camera)

  let raf = 0
  let seen = false
  let last = 0
  const t0 = performance.now()
  const frame = (now: number) => {
    raf = seen ? requestAnimationFrame(frame) : 0
    if (now - last < FRAME_MS - 4) return
    last = now
    pose((now - t0) / 1000)
    renderer.render(scene, camera)
  }
  const fit = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PX / (w * h)))
    renderer.setPixelRatio(dpr)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    // Resizing clears the canvas, so draw at once rather than wait for the next 30 fps tick.
    // Reduced motion shows him mid-dream, cloud and all.
    pose(still ? 2.9 : (performance.now() - t0) / 1000)
    renderer.render(scene, camera)
  }
  const ro = new ResizeObserver(fit)
  ro.observe(canvas)
  // After the GPU drops the context, three.js restores it; draw a frame again.
  canvas.addEventListener('webglcontextrestored', fit)
  // Draw only while the footer is on screen.
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting && !still
    if (seen && !raf) raf = requestAnimationFrame(frame)
  })
  io.observe(canvas)
  fit()

  return {
    dispose() {
      seen = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      canvas.removeEventListener('webglcontextrestored', fit)
      scene.traverse((o) => {
        const m = o as T.Mesh
        m.geometry?.dispose()
        const mm = m.material as T.Material | T.Material[] | undefined
        if (Array.isArray(mm)) mm.forEach((x) => x.dispose())
        else mm?.dispose()
      })
      for (const tex of [grain, leafTex, noteTex, poolTex]) tex.dispose()
      sun.shadow.dispose()
      drop()
    },
  }
}

/**
 * The footer's clay figure in a bean bag: he dreams up a thought, wakes,
 * types, gives a thumbs up and nods off again. three.js loads only when
 * the footer is near the viewport.
 */
export function NapScene() {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const b = box.current
    if (!b) return
    let live: Awaited<ReturnType<typeof mount>> | null = null
    let gone = false
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        near.disconnect()
        mount(b, reduced())
          .then((m) => {
            if (gone) m.dispose()
            else live = m
          })
          // No WebGL: the footer simply has no figure.
          .catch(() => {})
      },
      { rootMargin: '1800px 0px' },
    )
    near.observe(b)
    return () => {
      gone = true
      near.disconnect()
      live?.dispose()
    }
  }, [])
  return <div ref={box} className="rl-nap__box" aria-hidden="true" />
}
