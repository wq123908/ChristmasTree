import { useEffect } from 'react'
import { cameraManager } from '../systems/cameraManager'
import { gestureEngine, type GestureFrame } from '../systems/gestureEngine'
import { useGalaxyStore } from '../store/useGalaxyStore'
import { useGestureStore } from '../store/useGestureStore'
import { useInteractionStore } from '../store/useInteractionStore'
import { useSceneStore } from '../store/useSceneStore'
import { gestureBridge, type PickResult } from '../scene/gestureBridge'
import { gestureInput, gesturePointer } from '../scene/gestureInput'
import { trip } from '../scene/voyages/trip'
import { isDestination } from '../data/voyages'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/**
 * 手势魔法控制器：管理摄像头与手势引擎的生命周期，并把识别到的手势翻译成场景动作。
 * 星尘光标通过场景内的射线拾取桥接（GesturePicker）触发悬停高亮与点击。
 */
export function GestureController() {
  const gestureOn = useGestureStore((s) => s.gestureOn)
  const setStatus = useGestureStore((s) => s.setStatus)
  const setHand = useGestureStore((s) => s.setHand)
  const setGestureMode = useInteractionStore((s) => s.setGestureMode)

  useEffect(() => {
    if (!gestureOn) return
    let cancelled = false
    let acquired = false
    let video: HTMLVideoElement | null = null
    let unsubscribe = () => {}
    let letterTimer: number | null = null
    let showerTimer: number | null = null
    let baseline = 0
    let spreadDone = false
    let fistDone = false
    let point: { id: string; x: number; y: number; start: number; fired: boolean } | null = null
    let lastActivation = -Infinity

    const handleFrame = (frame: GestureFrame) => {
      const now = performance.now()
      const gesture = useGestureStore.getState()
      const interaction = useInteractionStore.getState()
      const scene = useSceneStore.getState()
      const away = isDestination(scene.phase)
      const x = frame.cursor.x * window.innerWidth
      const y = frame.cursor.y * window.innerHeight
      const top = frame.cursor.visible ? document.elementFromPoint(x, y) : null
      const modal = interaction.modal
      const onScene = top instanceof HTMLCanvasElement && !modal
      let picked: PickResult = null

      // 星尘虚拟光标：悬停高亮 + 拨动星尘
      if (onScene) {
        const ndcX = frame.cursor.x * 2 - 1
        const ndcY = -(frame.cursor.y * 2 - 1)
        gesturePointer.active = true
        gesturePointer.x = ndcX
        gesturePointer.y = ndcY
        if (!away) picked = gestureBridge.pick?.(ndcX, ndcY) ?? null
      } else {
        gesturePointer.active = false
      }
      gestureBridge.focus = picked
      const focusId = picked?.spotId ?? null
      if (interaction.focusedId !== focusId) interaction.setFocus(focusId)

      // 张开手掌移动：环顾四周；手掌靠近/远离镜头：前进/后退
      if (frame.mode === 'palm' && frame.palm && !modal && (scene.phase === 'explore' || away)) {
        const dx = frame.palm.x - 0.5
        const dy = frame.palm.y - 0.5
        const dead = 0.1
        baseline = baseline > 0 ? baseline + (frame.size - baseline) * 0.03 : frame.size
        const depth = frame.size - baseline
        gestureInput.active = true
        gestureInput.yawRate = Math.abs(dx) > dead ? -Math.sign(dx) * (Math.abs(dx) - dead) * 3.4 : 0
        gestureInput.pitchRate = Math.abs(dy) > dead ? -Math.sign(dy) * (Math.abs(dy) - dead) * 2.2 : 0
        gestureInput.move = Math.abs(depth) > 0.02 ? clamp(depth * 14, -1, 1) : 0
      } else {
        gestureInput.active = false
        baseline = 0
      }

      // 门廊态：前推手掌直接推开木门
      if (frame.push > 0 && scene.phase === 'porch') scene.openDoor()

      // 只对场景物件启用停留确认，工具栏录制等操作仍需要主动点击。
      // 每帧都以实际命中的物件为准，换一张相片或切到另一个礼盒就重新计时。
      const id = away && onScene ? scene.phase : picked?.part?.uuid ?? picked?.spotId ?? picked?.action
      gestureBridge.pointProgress = 0
      let dwell = false
      if (frame.mode === 'point' && id) {
        if (!point || point.id !== id ||
          ((!point.fired || away) && Math.hypot(x - point.x, y - point.y) > (point.fired ? 72 : 32))) {
          point = { id, x, y, start: now, fired: false }
        }
        if (!point.fired) {
          gestureBridge.pointProgress = Math.min(1, (now - point.start) / 700)
          dwell = gestureBridge.pointProgress >= 1
        }
      } else {
        point = null
      }
      if (dwell && point) point.fired = true

      if ((frame.pinch || dwell) && now - lastActivation > 450) {
        const button = top?.closest('button')
        if (frame.pinch && button) button.click()
        else if (away && onScene) trip.tap(gesturePointer.x, gesturePointer.y)
        else if (modal?.type === 'photo') document.querySelector<HTMLElement>('[data-flip-card]')?.click()
        else if (picked?.spotId) {
          const spot = interaction.spots[picked.spotId]
          if (spot && !interaction.hiddenIds.includes(spot.id)) {
            interaction.discover(spot.id)
            const onSelect = picked.part?.userData.onSelect ?? spot.onTrigger
            onSelect()
          }
        } else if (picked?.action === 'door') {
          scene.openDoor()
        }
        lastActivation = now
      }

      // 挥手：照片预览切换上一张 / 下一张
      if (frame.swipe !== 0 && modal?.type === 'photo') {
        document.querySelector<HTMLElement>(`[data-photo-nav="${frame.swipe > 0 ? 'next' : 'prev'}"]`)?.click()
      }

      // 双手比心和双掌展开均可独立召唤星河。
      const ready = frame.heart >= 1 || frame.spread >= 1
      if (ready && !spreadDone && away) trip.tap(0, -0.58, true)
      if (ready && !spreadDone && scene.phase === 'explore' && !scene.isGalaxyMode && !modal) {
        scene.setGalaxyMode(true)
        if (frame.heart >= 1) interaction.showToast('送你一整片星河')
      }
      spreadDone = ready

      // 握拳保持：收起弹窗；星河态下凝聚回树
      if (frame.fist >= 1 && !fistDone) {
        if (modal) interaction.closeModal()
        else if (away) scene.leaveVoyage()
        else if (scene.isGalaxyMode && scene.phase === 'explore') scene.setGalaxyMode(false)
      }
      fistDone = frame.fist >= 1

      // 单手比耶：金色流星雨与周年告白信。
      const galaxy = useGalaxyStore.getState()
      if (frame.victory && !modal && scene.phase === 'explore' && !showerTimer && !galaxy.finalePending && !galaxy.finaleActive) {
        galaxy.triggerShower()
        interaction.showToast('星雨为你落下')
        letterTimer = window.setTimeout(() => {
          const store = useInteractionStore.getState()
          const { finalePending, finaleActive } = useGalaxyStore.getState()
          const current = useSceneStore.getState()
          if (!store.modal && !finalePending && !finaleActive && current.phase === 'explore' && current.isGalaxyMode === scene.isGalaxyMode) {
            store.openModal({ type: 'letter' })
          }
        }, 1600)
        showerTimer = window.setTimeout(() => {
          useGalaxyStore.getState().endShower()
          showerTimer = null
        }, 5200)
      }

      gesture.setHand(frame.hands > 0, frame.mode, frame.dim)
    }

    const run = async () => {
      setStatus('loading', '正在唤醒星尘手势...')
      try {
        await cameraManager.acquire()
        if (cancelled) {
          cameraManager.release()
          return
        }
        acquired = true
        await gestureEngine.init()
        if (cancelled) return
        const stream = cameraManager.getStream()
        video = document.createElement('video')
        video.muted = true
        video.playsInline = true
        video.srcObject = stream
        await video.play()
        if (cancelled) return
        gestureEngine.attach(video)
        gestureEngine.start()
        unsubscribe = gestureEngine.subscribe(handleFrame)
        setStatus('ready')
        setGestureMode(true)
        if (!useGestureStore.getState().guideDone) useGestureStore.getState().setGuideOpen(true)
      } catch (error) {
        if (cancelled) return
        setStatus('error', error instanceof Error ? error.message : '手势魔法暂时无法启动')
        useGestureStore.getState().setGestureOn(false)
      }
    }

    void run()

    return () => {
      cancelled = true
      unsubscribe()
      gestureEngine.stop()
      setGestureMode(false)
      gestureInput.active = false
      gesturePointer.active = false
      gestureBridge.focus = null
      gestureBridge.pointProgress = 0
      useInteractionStore.getState().setFocus(null)
      if (acquired) cameraManager.release()
      if (video) {
        video.pause()
        video.srcObject = null
        video = null
      }
      if (letterTimer) window.clearTimeout(letterTimer)
      if (showerTimer) {
        window.clearTimeout(showerTimer)
        useGalaxyStore.getState().endShower()
      }
      useGestureStore.getState().setGuideOpen(false)
      useGestureStore.getState().setHand(false, 'none', false)
    }
  }, [gestureOn, setStatus, setHand, setGestureMode])

  return null
}
