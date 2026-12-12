import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useSceneStore } from '../store/useSceneStore'
import { useInteractionStore } from '../store/useInteractionStore'
import { gestureInput } from './gestureInput'
import { EYE_HEIGHT, GALAXY_ANCHOR, GALAXY_CAMERA, HOME_CAMERA, OBSTACLES, PLAYER_RADIUS, PORCH_CAMERA, ROOM } from './layout'

const INTRO_DELAY = 0.55
const INTRO_DURATION = 5.4
const FLY_DURATION = 1.9
const LOOK_SENSITIVITY = 0.0026
const MOVE_SPEED = 2.1
const PITCH_LIMIT = 1.15
const GALAXY_PITCH_LIMIT = 1.42
const GALAXY_MOVE_SPEED = 1.15
const GALAXY_LEASH = 4.5
const GALAXY_Y_MIN = 0.2
const GALAXY_Y_MAX = 3.7

const _anchor = new THREE.Vector3(...GALAXY_ANCHOR)
const _eulerFly = new THREE.Euler(0, 0, 0, 'YXZ')

type Flight = {
  kind: 'intro' | 'fly'
  elapsed: number
  duration: number
  startPos: THREE.Vector3
  endPos: THREE.Vector3
  startQuat: THREE.Quaternion
  endQuat: THREE.Quaternion
  curve: THREE.CatmullRomCurve3 | null
  lookFrom: THREE.Vector3
  lookTo: THREE.Vector3
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

const introCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(...PORCH_CAMERA.position),
  new THREE.Vector3(0.06, 1.52, 5.2),
  new THREE.Vector3(0.02, 1.56, 4.0),
  new THREE.Vector3(0.02, 1.62, 3.35),
  new THREE.Vector3(...HOME_CAMERA.position),
])

const _euler = new THREE.Euler(0, 0, 0, 'YXZ')
const _matrix = new THREE.Matrix4()
const _up = new THREE.Vector3(0, 1, 0)
const _target = new THREE.Vector3()
const _forward = new THREE.Vector3()
const _right = new THREE.Vector3()

function lookQuat(from: THREE.Vector3, to: THREE.Vector3) {
  _matrix.lookAt(from, to, _up)
  return new THREE.Quaternion().setFromRotationMatrix(_matrix)
}

function resolveCollisions(p: THREE.Vector3) {
  const r = PLAYER_RADIUS
  p.x = THREE.MathUtils.clamp(p.x, -ROOM.halfX + r, ROOM.halfX - r)
  p.z = THREE.MathUtils.clamp(p.z, -ROOM.halfZ + r, ROOM.halfZ - r)
  // 星河态下圣诞树已消散，不再阻挡行走
  const skipTree = useSceneStore.getState().isGalaxyMode
  for (let i = skipTree ? 1 : 0; i < OBSTACLES.length; i++) {
    const [minX, maxX, minZ, maxZ] = OBSTACLES[i]
    const x0 = minX - r
    const x1 = maxX + r
    const z0 = minZ - r
    const z1 = maxZ + r
    if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) {
      const dLeft = p.x - x0
      const dRight = x1 - p.x
      const dBack = p.z - z0
      const dFront = z1 - p.z
      const m = Math.min(dLeft, dRight, dBack, dFront)
      if (m === dLeft) p.x = x0
      else if (m === dRight) p.x = x1
      else if (m === dBack) p.z = z0
      else p.z = z1
    }
  }
}

/**
 * 相机系统：门廊静候 → 推门后的曲线运镜 → 自由漫游。
 * 漫游支持 WASD/方向键行走与鼠标/触控拖拽环顾，带阻尼与家具碰撞。
 */
export function PlayerRig() {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)

  const rig = useRef({
    position: new THREE.Vector3(...PORCH_CAMERA.position),
    velocity: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    curYaw: 0,
    curPitch: 0,
    walkPhase: 0,
    introTimer: 0,
    flyNonce: 0,
  })
  const flight = useRef<Flight | null>(null)
  const galaxyArmed = useRef(false)
  const keys = useRef(new Set<string>())
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)

  useEffect(() => {
    const moveKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
    const onKeyDown = (e: KeyboardEvent) => {
      if (moveKeys.has(e.code)) {
        keys.current.add(e.code)
        e.preventDefault()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => keys.current.delete(e.code)
    const onBlur = () => keys.current.clear()

    const dom = gl.domElement
    const onPointerDown = (e: PointerEvent) => {
      if (useSceneStore.getState().phase !== 'explore') return
      if (useInteractionStore.getState().modal !== null) return
      // 手势光标派发的合成事件不参与拖拽环顾
      if (!e.isTrusted) return
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
      dom.setPointerCapture(e.pointerId)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!drag.current || drag.current.id !== e.pointerId) return
      const dx = e.clientX - drag.current.x
      const dy = e.clientY - drag.current.y
      drag.current.x = e.clientX
      drag.current.y = e.clientY
      const r = rig.current
      const pitchLimit = useSceneStore.getState().isGalaxyMode ? GALAXY_PITCH_LIMIT : PITCH_LIMIT
      // 「抓着场景拖」的直观手感：向右拖，视野向左转
      r.yaw += dx * LOOK_SENSITIVITY
      r.pitch = THREE.MathUtils.clamp(r.pitch + dy * LOOK_SENSITIVITY, -pitchLimit, pitchLimit)
    }
    const onPointerUp = (e: PointerEvent) => {
      if (drag.current?.id === e.pointerId) {
        drag.current = null
        if (dom.hasPointerCapture(e.pointerId)) dom.releasePointerCapture(e.pointerId)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    dom.addEventListener('pointerdown', onPointerDown)
    dom.addEventListener('pointermove', onPointerMove)
    dom.addEventListener('pointerup', onPointerUp)
    dom.addEventListener('pointercancel', onPointerUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      dom.removeEventListener('pointerdown', onPointerDown)
      dom.removeEventListener('pointermove', onPointerMove)
      dom.removeEventListener('pointerup', onPointerUp)
      dom.removeEventListener('pointercancel', onPointerUp)
    }
  }, [gl])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.getElapsedTime()
    const r = rig.current
    const store = useSceneStore.getState()
    const cam = state.camera

    // 门廊静候：轻微呼吸感
    if (store.phase === 'porch') {
      cam.position.set(
        PORCH_CAMERA.position[0] + Math.sin(t * 0.45) * 0.03,
        PORCH_CAMERA.position[1] + Math.sin(t * 0.8) * 0.012,
        PORCH_CAMERA.position[2],
      )
      cam.lookAt(...PORCH_CAMERA.lookAt)
      _euler.setFromQuaternion(cam.quaternion, 'YXZ')
      r.yaw = r.curYaw = _euler.y
      r.pitch = r.curPitch = _euler.x
      r.position.copy(cam.position)
      return
    }

    // 推门后稍作停顿，等门缝暖光铺开再起步
    if (store.phase === 'opening' && !flight.current) {
      r.introTimer += dt
      if (r.introTimer >= INTRO_DELAY) {
        const end = new THREE.Vector3(...HOME_CAMERA.position)
        flight.current = {
          kind: 'intro',
          elapsed: 0,
          duration: INTRO_DURATION,
          startPos: cam.position.clone(),
          endPos: end,
          startQuat: cam.quaternion.clone(),
          endQuat: lookQuat(end, new THREE.Vector3(...HOME_CAMERA.lookAt)),
          curve: introCurve,
          lookFrom: new THREE.Vector3(...PORCH_CAMERA.lookAt),
          lookTo: new THREE.Vector3(...HOME_CAMERA.lookAt),
        }
      }
    }

    // 导览飞镜
    if (store.phase === 'explore' && store.flyTarget && store.flyTarget.nonce !== r.flyNonce) {
      r.flyNonce = store.flyTarget.nonce
      const end = new THREE.Vector3(...store.flyTarget.position)
      flight.current = {
        kind: 'fly',
        elapsed: 0,
        duration: FLY_DURATION,
        startPos: cam.position.clone(),
        endPos: end,
        startQuat: cam.quaternion.clone(),
        endQuat: lookQuat(end, new THREE.Vector3(...store.flyTarget.lookAt)),
        curve: null,
        lookFrom: new THREE.Vector3(),
        lookTo: new THREE.Vector3(),
      }
      r.velocity.set(0, 0, 0)
    }

    // 运镜中
    if (flight.current) {
      const f = flight.current
      f.elapsed += dt
      const k = Math.min(1, f.elapsed / f.duration)
      const eased = easeInOutCubic(k)
      if (f.curve) {
        f.curve.getPointAt(eased, cam.position)
        _target.lerpVectors(f.lookFrom, f.lookTo, THREE.MathUtils.smoothstep(k, 0.05, 0.75))
        cam.lookAt(_target)
      } else {
        cam.position.lerpVectors(f.startPos, f.endPos, eased)
        cam.quaternion.slerpQuaternions(f.startQuat, f.endQuat, eased)
      }

      if (k >= 1) {
        _euler.setFromQuaternion(cam.quaternion, 'YXZ')
        r.yaw = r.curYaw = _euler.y
        r.pitch = r.curPitch = _euler.x
        r.position.copy(cam.position)
        if (!store.isGalaxyMode) r.position.y = EYE_HEIGHT
        flight.current = null
        if (f.kind === 'intro') store.enterExplore()
      }
      return
    }

    if (store.phase === 'explore' && galaxyArmed.current !== store.isGalaxyMode) {
      galaxyArmed.current = store.isGalaxyMode
      const end = new THREE.Vector3(...(store.isGalaxyMode ? GALAXY_CAMERA.position : HOME_CAMERA.position))
      const look = new THREE.Vector3(...(store.isGalaxyMode ? GALAXY_CAMERA.lookAt : HOME_CAMERA.lookAt))
      flight.current = {
        kind: 'fly',
        elapsed: 0,
        duration: store.isGalaxyMode ? 2.4 : 2.2,
        startPos: cam.position.clone(),
        endPos: end,
        startQuat: cam.quaternion.clone(),
        endQuat: lookQuat(end, look),
        curve: null,
        lookFrom: new THREE.Vector3(),
        lookTo: new THREE.Vector3(),
      }
      r.velocity.set(0, 0, 0)
      return
    }

    // 自由漫游（弹窗打开时平滑暂停移动与环顾）
    const paused = useInteractionStore.getState().modal !== null
    const k = keys.current
    const moveF = paused ? 0 : (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0)
    const moveR = paused ? 0 : (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0)
    if (moveF !== 0 || moveR !== 0) store.clearActiveSpot()

    // 手势：张开手掌移动 → 环顾与前后探索
    const pitchLimit = store.isGalaxyMode ? GALAXY_PITCH_LIMIT : PITCH_LIMIT
    if (!store.isGalaxyMode) r.pitch = THREE.MathUtils.clamp(r.pitch, -PITCH_LIMIT, PITCH_LIMIT)
    const gesture = gestureInput.active && !paused
    if (gesture) {
      r.yaw += gestureInput.yawRate * dt
      r.pitch = THREE.MathUtils.clamp(r.pitch + gestureInput.pitchRate * dt, -pitchLimit, pitchLimit)
    }

    r.curYaw += (r.yaw - r.curYaw) * damp(14, dt)
    r.curPitch += (r.pitch - r.curPitch) * damp(14, dt)

    if (store.isGalaxyMode) {
      _eulerFly.set(r.curPitch, r.curYaw, 0, 'YXZ')
      _forward.set(0, 0, -1).applyEuler(_eulerFly)
      _right.set(1, 0, 0).applyEuler(_eulerFly)
      _target
        .set(0, 0, 0)
        .addScaledVector(_forward, moveF + (gesture ? gestureInput.move : 0))
        .addScaledVector(_right, moveR)
      if (_target.lengthSq() > 0) _target.normalize().multiplyScalar(GALAXY_MOVE_SPEED)
      r.velocity.lerp(_target, damp(5, dt))
      r.position.addScaledVector(r.velocity, dt)
      const dist = r.position.distanceTo(_anchor)
      if (dist > GALAXY_LEASH) {
        r.position.lerp(_anchor, damp(2.2, dt) * ((dist - GALAXY_LEASH) / dist))
      }
      if (r.position.y < GALAXY_Y_MIN) {
        const lift = damp(4, dt)
        r.position.y = THREE.MathUtils.lerp(r.position.y, GALAXY_Y_MIN, lift)
        if (r.velocity.y < 0) r.velocity.y *= 1 - lift
      } else if (r.position.y > GALAXY_Y_MAX) {
        const drop = damp(4, dt)
        r.position.y = THREE.MathUtils.lerp(r.position.y, GALAXY_Y_MAX, drop)
        if (r.velocity.y > 0) r.velocity.y *= 1 - drop
      }
    } else {
      _forward.set(-Math.sin(r.curYaw), 0, -Math.cos(r.curYaw))
      _right.set(Math.cos(r.curYaw), 0, -Math.sin(r.curYaw))
      _target.set(0, 0, 0).addScaledVector(_forward, moveF + (gesture ? gestureInput.move : 0)).addScaledVector(_right, moveR)
      if (_target.lengthSq() > 0) _target.normalize().multiplyScalar(MOVE_SPEED)
      r.velocity.lerp(_target, damp(8, dt))
      r.position.addScaledVector(r.velocity, dt)
      resolveCollisions(r.position)

      const speed = r.velocity.length()
      r.walkPhase += dt * speed * 4.2
      r.position.y = EYE_HEIGHT + Math.sin(r.walkPhase) * 0.012 * Math.min(1, speed)
    }

    cam.position.set(
      r.position.x + Math.sin(t * 0.55) * 0.005,
      r.position.y + Math.sin(t * 0.8) * 0.007,
      r.position.z,
    )
    cam.rotation.set(r.curPitch, r.curYaw, 0, 'YXZ')
  })

  // 首帧把相机摆到门廊机位
  useEffect(() => {
    camera.position.set(...PORCH_CAMERA.position)
    camera.lookAt(...PORCH_CAMERA.lookAt)
  }, [camera])

  return null
}
