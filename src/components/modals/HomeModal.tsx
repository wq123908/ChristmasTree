import { Armchair, BedDouble, Gamepad2, Tv, AirVent, Bath, CookingPot, GalleryVertical, Flower2, Moon, Snowflake, Stars, type LucideIcon } from 'lucide-react'
import { roomIds, rooms, partitions, type Zone } from '../../data/apartment'
import { HOME_CAMERA } from '../../scene/layout'
import { bedroomViews } from '../../scene/zones/Bedrooms'
import { dayViews } from '../../scene/zones/DayRooms'
import { moods, qualities, useAmbienceStore, type Mood, type Quality } from '../../store/useAmbienceStore'
import { useInteractionStore } from '../../store/useInteractionStore'
import { useSceneStore } from '../../store/useSceneStore'
import { ModalShell, ModalTag } from './ModalShell'

const symbols: Record<Zone, LucideIcon> = {
  master: BedDouble, second: Gamepad2, studio: GalleryVertical, kitchen: CookingPot,
  garden: Flower2, living: Armchair, bath: Bath,
}
const views = [...bedroomViews, ...dayViews]
const skyOptions = [
  { id: 'snow', name: '雪夜', icon: Snowflake },
  { id: 'aurora', name: '极光', icon: Stars },
  { id: 'stars', name: '星夜', icon: Moon },
] as const

function Plan() {
  const current = useSceneStore((s) => s.currentRoom)
  function go(id: Zone) {
    const view = views.find((v) => v.id === id) ?? HOME_CAMERA
    useInteractionStore.getState().closeModal()
    useSceneStore.getState().flyTo(id,view.position,view.lookAt)
  }
  return (
    <div className="relative aspect-[18/11] w-full rounded-sm border border-[#dcc6a3]/45 bg-black/15">
      {roomIds.map((id) => {
        const { rect: [x0,x1,z0,z1], label } = rooms[id]
        const Icon = symbols[id]
        const active = current === id
        return <button key={id} type="button" aria-current={active ? 'location' : undefined}
          style={{ left: (x0+9)*100/18+'%', top: (z0+7.5)*100/11+'%', width: (x1-x0)*100/18+'%', height: (z1-z0)*100/11+'%' }}
          className={`absolute cursor-pointer flex items-center justify-center gap-1 sm:gap-2 text-[11px] sm:text-sm tracking-widest transition-colors hover:bg-[#ebcc96]/20
            ${id === 'garden'||id === 'bath' ? 'flex-row' : 'flex-col'} ${active ? 'bg-[#ebcc96]/15 text-[#fad69f]' : 'text-white/75'}`}
          onClick={() => go(id)}>
          <Icon strokeWidth={1.2} className="h-4 w-4 sm:h-5 sm:w-5" />
          {label}
          {active && <span className="absolute right-2 top-2 h-1 w-1 rounded-full bg-[#fbd899] shadow-[0_0_10px_#fbd899]" />}
        </button>
      })}
      <svg className="pointer-events-none absolute inset-0" viewBox="-9 -7.5 18 11">
        {partitions.map(([x0,x1,z0,z1],i) =>
          <rect key={i} x={x0} y={z0} width={x1-x0} height={z1-z0} fill="#c4ae8d" opacity=".65" />)}
        <path d="M-.5 3.5v-1a1 1 0 0 1 1 1" fill="none" stroke="#e5c398" strokeWidth=".035" />
      </svg>
    </div>
  )
}

const option = 'cursor-pointer flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs tracking-[.1em] transition-colors hover:bg-white/10 aria-pressed:bg-[#e8d5b7]/15 aria-pressed:text-[#f3d49e]'
export function HomeModal() {
  const { quality, setQuality, mood, setMood, curtains, toggleCurtains, skyMode, setSkyMode,
    candleLit, toggleCandle, tvOn, toggleTV, acOn, toggleAC, floorLampOn, toggleFloorLamp,
    pcOn, togglePC, bedsideOn, toggleBedside } = useAmbienceStore()
  return <ModalShell className="max-w-3xl max-h-[90dvh] overflow-y-auto thin-scroll">
    <ModalTag>我们的小家　·　2019.12.25</ModalTag>
    <div className="grid items-center gap-6 md:grid-cols-[1.65fr_1fr]">
      <div>
        <Plan />
        <p className="mt-3 text-[11px] tracking-widest text-white/60">点房间就能过去，走近房门也会自动打开。</p>
      </div>
      <div className="space-y-3 text-white/75">
        <h3 className="text-xs tracking-[.24em] text-[#e8d5b7]">全屋灯光</h3>
        <div className="grid grid-cols-4 gap-1 md:grid-cols-2">
          {(Object.keys(moods) as Mood[]).map((id) =>
            <button type="button" key={id} className={option} aria-pressed={mood===id} onClick={() => setMood(id)}>{moods[id].label}</button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-1 border-y border-white/10 py-2">
          <button type="button" className={option} aria-pressed={curtains} onClick={toggleCurtains}>{curtains ? '拉开' : '合上'}窗纱</button>
          <button type="button" className={option} aria-pressed={candleLit} onClick={toggleCandle}>{candleLit ? '吹灭' : '点亮'}蜡烛</button>
          <button type="button" className={option} aria-pressed={floorLampOn} onClick={toggleFloorLamp}>落地灯{floorLampOn ? '开' : '关'}</button>
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button type="button" className={option} aria-pressed={tvOn} onClick={toggleTV}>
            <Tv className="h-4 w-4" strokeWidth={1.4} />电视{tvOn ? '开' : '关'}
          </button>
          <button type="button" className={option} aria-pressed={acOn} onClick={toggleAC} title="电竞房空调">
            <AirVent className="h-4 w-4" strokeWidth={1.4} />空调{acOn ? ' 25°C' : '关'}
          </button>
          <button type="button" className={option} aria-pressed={pcOn} onClick={togglePC}>
            <Gamepad2 className="h-4 w-4" strokeWidth={1.4} />双机{pcOn ? '开' : '关'}
          </button>
          <button type="button" className={option} aria-pressed={bedsideOn} onClick={toggleBedside}>
            <BedDouble className="h-4 w-4" strokeWidth={1.4} />床头灯{bedsideOn ? '开' : '关'}
          </button>
        </div>
        <div className="grid grid-cols-3">
          {skyOptions.map(({id,icon: Icon,name}) =>
            <button key={id} className={option} aria-pressed={skyMode===id} onClick={() => setSkyMode(id)}>
              <Icon className="h-3.5 w-3.5" strokeWidth={1.4} />{name}
            </button>
          )}
        </div>
        <div className="space-y-2 border-t border-white/10 pt-3">
          <h3 className="text-xs tracking-[.24em] text-[#e8d5b7]">画质</h3>
          <div className="grid grid-cols-3 gap-1">
            {(Object.keys(qualities) as Quality[]).map((q) => (
              <button key={q} className={option} type="button" aria-pressed={q===quality} onClick={() => setQuality(q)}>
                {qualities[q].label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  </ModalShell>
}
