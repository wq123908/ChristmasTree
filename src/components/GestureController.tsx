import { useEffect } from 'react'
import { cameraManager } from '../systems/cameraManager'
import { gestureEngine, type GestureFrame } from '../systems/gestureEngine'
import { useGalaxyStore } from '../store/useGalaxyStore'
import { useGestureStore } from '../store/useGestureStore'
import { useInteractionStore } from '../store/useInteractionStore'
import { useSceneStore } from '../store/useSceneStore'
import { gestureBridge, type PickResult } from '../scene/gestureBridge'
import { gestureInput, gesturePointer } from '../scene/gestureInput'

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
    let video: HTMLVideoElement | null = null
    let unsubscribe = () => {}
    let letterTimer: number | null = null
    let showerTimer: number | null = null
    let baseline = 0
    let spreadDone = false
    let fistDone = false
    let picked: PickResult = null

    const handleFrame = (frame: GestureFrame) => {
      const gesture = useGestureStore.getState()
      const interaction = useInteractionStore.getState()
      const scene = useSceneStore.getState()
      const canvas = document.querySelector('canvas')
      const x = frame.cursor.x * window.innerWidth
      const y = frame.cursor.y * window.innerHeight
      const top = document.elementFromPoint(x, y)
      const modal = interaction.modal

      // 星尘虚拟光标：悬停高亮 + 拨动星尘
      if (frame.cursor.visible && canvas && top === canvas) {
        const ndcX = frame.cursor.x * 2 - 1
        const ndcY = -(frame.cursor.y * 2 - 1)
        gesturePointer.active = true
        gesturePointer.x = ndcX
        gesturePointer.y = ndcY
        picked = gestureBridge.pick?.(ndcX, ndcY) ?? null
        const id = picked?.spotId ?? null
        if (interaction.hoveredId !== id) interaction.setHover(id)
      } else {
        gesturePointer.active = false
        picked = null
        if (interaction.hoveredId) interaction.setHover(null)
      }

      // 张开手掌移动：环顾四周；手掌靠近/远离镜头：前进/后退
      if (frame.mode === 'palm' && frame.palm && !modal) {
        const dx = frame.palm.x - 0.5
        const dy = frame.palm.y - 0.5
        const dead = 0.1
        baseline += (frame.size - baseline) * 0.03
        const depth = frame.size - baseline
        gestureInput.active = true
        gestureInput.yawRate = Math.abs(dx) > dead ? -Math.sign(dx) * (Math.abs(dx) - dead) * 3.4 : 0
        gestureInput.pitchRate = Math.abs(dy) > dead ? -Math.sign(dy) * (Math.abs(dy) - dead) * 2.2 : 0
        gestureInput.move = Math.abs(depth) > 0.02 ? clamp(depth * 14, -1, 1) : 0
      } else {
        gestureInput.active = false
        baseline = frame.size
      }

      // 门廊态：前推手掌直接推开木门
      if (frame.push > 0 && scene.phase === 'porch') scene.openDoor()

      // 捏合：隔空确认
      if (frame.pinch) {
        if (modal?.type === 'photo') {
          document.querySelector<HTMLElement>('[data-flip-card]')?.click()
        } else if (top && top !== canvas) {
          top.closest('button')?.click()
        } else if (canvas && top === canvas && !modal) {
          if (picked?.spotId) {
            const spot = interaction.spots[picked.spotId]
            if (spot) {
              interaction.discover(spot.id)
              spot.onTrigger()
            }
          } else if (picked?.action === 'door') {
            scene.openDoor()
          }
        }
      }

      // 挥手：照片预览切换上一张 / 下一张
      if (frame.swipe !== 0 && modal?.type === 'photo') {
        document.querySelector<HTMLElement>(`[data-photo-nav="${frame.swipe > 0 ? 'next' : 'prev'}"]`)?.click()
      }

      // 双手向外展开（保持 0.6 秒）：化作星河
      if (frame.spread >= 1 && !spreadDone) {
        if (scene.phase === 'explore' && !scene.isGalaxyMode && !modal) scene.setGalaxyMode(true)
      }
      spreadDone = frame.spread >= 1

      // 握拳保持：收起弹窗；星河态下凝聚回树
      if (frame.fist >= 1 && !fistDone) {
        if (modal) interaction.closeModal()
        else if (scene.isGalaxyMode && scene.phase === 'explore') scene.setGalaxyMode(false)
      }
      fistDone = frame.fist >= 1

      // 比耶 / 双手比心：浪漫彩蛋（金色流星雨 + 周年告白信）
      if (frame.victory && !modal && scene.phase === 'explore') {
        useGalaxyStore.getState().triggerShower()
        interaction.showToast('星雨为你落下')
        letterTimer = window.setTimeout(() => useInteractionStore.getState().openModal({ type: 'letter' }), 1600)
        showerTimer = window.setTimeout(() => useGalaxyStore.getState().endShower(), 5200)
      }

      gesture.setHand(frame.hands > 0, frame.mode, frame.dim)
    }

    const run = async () => {
      setStatus('loading', '正在唤醒星尘手势...')
      let acquired = false
      try {
        await cameraManager.acquire()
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
        if (acquired) cameraManager.release()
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
      cameraManager.release()
      if (video) {
        video.pause()
        video.srcObject = null
        video = null
      }
      if (letterTimer) window.clearTimeout(letterTimer)
      if (showerTimer) window.clearTimeout(showerTimer)
      useGestureStore.getState().setHand(false, 'none', false)
    }
  }, [gestureOn, setStatus, setHand, setGestureMode])

  return null
}
