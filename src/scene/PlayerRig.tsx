import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useSceneStore } from '../store/useSceneStore'
import { useGalaxyStore } from '../store/useGalaxyStore'
import { useInteractionStore } from '../store/useInteractionStore'
import { partitions, zoneAt } from '../data/apartment'
import { bedroomObstacles } from './zones/Bedrooms'
import { dayObstacles } from './zones/DayRooms'
import { galaxyMorph } from './galaxyState'
import { entranceCamera, setArrival } from './arrival'
import { finaleCamera } from './finaleCamera'
import { isDestination } from '../data/voyages'
import { trip, startWalk, advanceTrip } from './voyages/trip'
import { gestureInput } from './gestureInput'
import { EYE_HEIGHT, GALAXY_ANCHOR, GALAXY_CAMERA, HOME_CAMERA, OBSTACLES, PLAYER_RADIUS, PORCH_CAMERA, ROOM } from './layout'

const FLY_DURATION = 1.45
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
  kind: 'fly' | 'cut' | 'returnToTree'
  elapsed: number
  duration: number
  startPos: THREE.Vector3
  endPos: THREE.Vector3
  startQuat: THREE.Quaternion
  endQuat: THREE.Quaternion
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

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

const obstacles = [...OBSTACLES, ...partitions, ...bedroomObstacles, ...dayObstacles]

// 跨墙或穿过树冠时用淡入淡出切换镜头
function needsCut(a: THREE.Vector3, b: THREE.Vector3) {
  if (zoneAt(a.x,a.z) !== zoneAt(b.x,b.z)) return true
  const steps = Math.ceil(a.distanceTo(b)*10)
  for (let i=1; i<steps; i++) {
    const x = THREE.MathUtils.lerp(a.x,b.x,i/steps)
    const z = THREE.MathUtils.lerp(a.z,b.z,i/steps)
    if (obstacles.some(([x0,x1,z0,z1]) => x>x0 && x<x1 && z>z0 && z<z1)) return true
  }
  return false
}

function resolveCollisions(p: THREE.Vector3) {
  const r = PLAYER_RADIUS
  p.x = THREE.MathUtils.clamp(p.x, -9 + r, 9 - r)
  p.z = THREE.MathUtils.clamp(p.z, -7.5 + r, 3.5 - r)
  for (const [minX, maxX, minZ, maxZ] of obstacles) {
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
    entrance: null as ReturnType<typeof entranceCamera> | null,
    finale: null as ReturnType<typeof finaleCamera> | null,
    flyNonce: 0,
  })
  const flight = useRef<Flight | null>(null)
  const walk = useRef<ReturnType<typeof startWalk> | null>(null)
  const galaxyArmed = useRef(false)
  const keys = useRef(new Set<string>())
  const drag = useRef<{ id: number; x: number; y: number; distance: number } | null>(null)

  useEffect(() => {
    const moveKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
    const onKeyDown = (e: KeyboardEvent) => {
      if (moveKeys.has(e.code) && !useInteractionStore.getState().modal) {
        keys.current.add(e.code)
        e.preventDefault()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => keys.current.delete(e.code)
    const onBlur = () => keys.current.clear()

    const dom = gl.domElement
    let previousTap: { x: number; y: number; time: number } | null = null
    const onPointerDown = (e: PointerEvent) => {
      const phase = useSceneStore.getState().phase
      if (phase !== 'explore' && !isDestination(phase)) return
      if (useInteractionStore.getState().modal !== null) return
      // 手势光标派发的合成事件不参与拖拽环顾
      if (!e.isTrusted) return
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 }
      dom.setPointerCapture(e.pointerId)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!drag.current || drag.current.id !== e.pointerId) return
      const dx = e.clientX - drag.current.x
      const dy = e.clientY - drag.current.y
      drag.current.x = e.clientX
      drag.current.y = e.clientY
      drag.current.distance += Math.hypot(dx, dy)
      const r = walk.current ?? rig.current
      const pitchLimit = walk.current || useSceneStore.getState().isGalaxyMode ? GALAXY_PITCH_LIMIT : PITCH_LIMIT
      // 「抓着场景拖」的直观手感：向右拖，视野向左转
      r.yaw += dx * LOOK_SENSITIVITY
      r.pitch = THREE.MathUtils.clamp(r.pitch + dy * LOOK_SENSITIVITY, -pitchLimit, pitchLimit)
    }
    const onPointerUp = (e: PointerEvent) => {
      if (drag.current?.id === e.pointerId) {
        if (walk.current && e.type === 'pointerup' && drag.current.distance < 6) {
          const box = dom.getBoundingClientRect()
          const twice = previousTap !== null && e.timeStamp - previousTap.time < 380 &&
            Math.hypot(e.clientX - previousTap.x, e.clientY - previousTap.y) < 28
          trip.tap(2 * (e.clientX - box.left) / box.width - 1, 1 - 2 * (e.clientY - box.top) / box.height, twice)
          previousTap = twice ? null : { x: e.clientX, y: e.clientY, time: e.timeStamp }
        } else previousTap = null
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
    const t = state.clock.elapsedTime
    const r = rig.current
    const store = useSceneStore.getState()
    const cam = state.camera
    if (isDestination(store.phase)) {
      if (walk.current?.destination !== store.phase) {
        walk.current = startWalk(store.phase, window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        keys.current.clear()
        drag.current = null
        r.velocity.set(0, 0, 0)
        gl.domElement.style.opacity = ''
      }
      advanceTrip(walk.current, cam, keys.current, delta)
      return
    }
    if (walk.current) {
      walk.current = null
      keys.current.clear()
      drag.current = null
      cam.position.copy(r.position)
      cam.rotation.set(r.curPitch, r.curYaw, 0, 'YXZ')
    }
    const room = zoneAt(cam.position.x, cam.position.z)
    if (store.phase === 'explore' && !store.isGalaxyMode && store.currentRoom !== room) {
      useSceneStore.setState({ currentRoom: room })
    }
    if (cam instanceof THREE.PerspectiveCamera) {
      const nearHome = store.phase === 'explore' ? 1 : THREE.MathUtils.smoothstep(6.65-cam.position.z, 1.6, 3.5)
      const next = 40 + 18 * nearHome * (1-galaxyMorph.value)
      if (cam.fov !== next) {
        cam.fov = next
        cam.updateProjectionMatrix()
      }
    }

    // 门廊静候：轻微呼吸感
    if (store.phase === 'porch') {
      setArrival(0)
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

    if (store.phase === 'opening') {
      r.entrance ??= entranceCamera(cam.position)
      if (r.entrance(cam, delta)) {
        r.entrance = null
        _euler.setFromQuaternion(cam.quaternion, 'YXZ')
        r.yaw = r.curYaw = _euler.y
        r.pitch = r.curPitch = _euler.x
        r.position.copy(cam.position)
        store.enterExplore()
      }
      return
    }
    setArrival(1)

    // 合上最后一张卡片或手动重播时，先把爱心完整带入画面。
    // 选择别的导览点或主动回到圣诞树，立即交还镜头。
    const galaxy = useGalaxyStore.getState()
    const navigating = store.flyTarget && store.flyTarget.nonce !== r.flyNonce
    if (galaxy.finalePending || galaxy.finaleActive) {
      if (!store.isGalaxyMode || navigating) {
        galaxy.endFinale()
      } else {
        flight.current = null
        r.velocity.set(0, 0, 0)
        r.finale ??= finaleCamera(cam)
        if (r.finale(cam, delta)) {
          _euler.setFromQuaternion(cam.quaternion, 'YXZ')
          r.yaw = r.curYaw = _euler.y
          r.pitch = r.curPitch = _euler.x
          r.position.copy(cam.position)
          if (galaxy.finalePending) galaxy.startFinale()
        }
        return
      }
    }
    r.finale = null

    // 导览飞镜
    if (store.phase === 'explore' && store.flyTarget && navigating) {
      r.flyNonce = store.flyTarget.nonce
      gl.domElement.style.opacity = ''
      const end = new THREE.Vector3(...store.flyTarget.position)
      flight.current = {
        kind: !store.isGalaxyMode && needsCut(cam.position, end) ? 'cut' : 'fly',
        elapsed: 0,
        duration: FLY_DURATION,
        startPos: cam.position.clone(),
        endPos: end,
        startQuat: cam.quaternion.clone(),
        endQuat: lookQuat(end, new THREE.Vector3(...store.flyTarget.lookAt)),
      }
      r.velocity.set(0, 0, 0)
    }

    // 从其他房间或背对树时先回到树前，避免穿墙，也给完整比心动画留出时间。
    if (store.phase === 'explore' && galaxyArmed.current !== store.isGalaxyMode) {
      if (flight.current?.kind !== 'returnToTree') {
        flight.current = null
        gl.domElement.style.opacity = ''
        r.velocity.set(0,0,0)
      }
      if (store.isGalaxyMode && !flight.current && galaxyMorph.value < 0.02 &&
          (room !== 'living' || cam.position.z < 1.35 || Math.abs(cam.position.x) > 1.3 ||
           cam.getWorldDirection(_forward).z > -0.88)) {
        const end = new THREE.Vector3(...HOME_CAMERA.position)
        galaxyMorph.hold = true
        flight.current = {
          kind: 'returnToTree', elapsed: 0, duration: 0.8,
          startPos: cam.position.clone(), endPos: end, startQuat: cam.quaternion.clone(),
          endQuat: lookQuat(end, new THREE.Vector3(...HOME_CAMERA.lookAt)),
        }
      }
    }
    if (galaxyMorph.hold && (!store.isGalaxyMode || flight.current?.kind !== 'returnToTree')) {
      galaxyMorph.hold = false
      flight.current = null
      gl.domElement.style.opacity = ''
    }

    // 运镜中
    if (flight.current) {
      const f = flight.current
      f.elapsed += Math.min(delta, 0.14)
      const k = Math.min(1, f.elapsed / f.duration)
      const eased = easeInOutCubic(k)
      if (f.kind === 'cut' || f.kind === 'returnToTree') {
        const fade = THREE.MathUtils.smoothstep(Math.abs(k-0.5), 0.09, 0.49)
        gl.domElement.style.opacity = fade === 1 ? '' : String(fade)
        if (k >= 0.5) {
          cam.position.copy(f.endPos)
          cam.quaternion.copy(f.endQuat)
        }
        if (k >= 1) galaxyMorph.hold = false
      } else {
        cam.position.lerpVectors(f.startPos, f.endPos, eased)
        cam.quaternion.slerpQuaternions(f.startQuat, f.endQuat, eased)
      }

      if (k >= 1) {
        if (f.kind === 'cut' || f.kind === 'returnToTree') gl.domElement.style.opacity = ''
        _euler.setFromQuaternion(cam.quaternion, 'YXZ')
        r.yaw = r.curYaw = _euler.y
        r.pitch = r.curPitch = _euler.x
        r.position.copy(cam.position)
        if (!store.isGalaxyMode) resolveCollisions(r.position)
        flight.current = null
      }
      return
    }

    if (store.phase === 'explore' && galaxyArmed.current !== store.isGalaxyMode) {
      galaxyArmed.current = store.isGalaxyMode
      const end = new THREE.Vector3(...(store.isGalaxyMode ? GALAXY_CAMERA.position : HOME_CAMERA.position))
      const look = new THREE.Vector3(...(store.isGalaxyMode ? GALAXY_CAMERA.lookAt : HOME_CAMERA.lookAt))
      // 结尾机位在玄关墙外，要赶在房间重新可见前回到门内。
      const quickReturn = cam.position.z > ROOM.halfZ - PLAYER_RADIUS || cam.position.distanceTo(end) > 2.6
      flight.current = {
        kind: 'fly',
        elapsed: 0,
        duration: store.isGalaxyMode ? 2.95 : quickReturn ? 1.35 : 3.1,
        startPos: cam.position.clone(),
        endPos: end,
        startQuat: cam.quaternion.clone(),
        endQuat: lookQuat(end, look),
      }
      r.velocity.set(0, 0, 0)
      return
    }

    // 自由漫游（弹窗打开时平滑暂停移动与环顾）
    const paused = useInteractionStore.getState().modal !== null
    const k = keys.current
    const moveF = paused ? 0 : (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0)
    const moveR = paused ? 0 : (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0)

    // 手势：张开手掌移动 → 环顾与前后探索
    const pitchLimit = store.isGalaxyMode ? GALAXY_PITCH_LIMIT : PITCH_LIMIT
    if (!store.isGalaxyMode) r.pitch = THREE.MathUtils.clamp(r.pitch, -PITCH_LIMIT, PITCH_LIMIT)
    const gesture = gestureInput.active && !paused
    const walking = moveF !== 0 || moveR !== 0 || (gesture && gestureInput.move !== 0)
    if (store.activeSpotId && walking) store.clearActiveSpot()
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
      // 导览和桌面特写保持选定的高度，起步后再平滑回到站立视角。
      if (!store.activeSpotId || walking) {
        r.position.y += (EYE_HEIGHT + Math.sin(r.walkPhase) * 0.012 * Math.min(1, speed) - r.position.y)*damp(3, dt)
      }
    }

    cam.position.set(
      r.position.x + Math.sin(t * 0.55) * 0.005,
      r.position.y + Math.sin(t * 0.8) * 0.007,
      r.position.z,
    )
    cam.rotation.set(r.curPitch, r.curYaw, 0, 'YXZ')
  }, -3)

  // 首帧把相机摆到门廊机位
  useEffect(() => {
    camera.position.set(...PORCH_CAMERA.position)
    camera.lookAt(...PORCH_CAMERA.lookAt)
  }, [camera])

  return null
}
