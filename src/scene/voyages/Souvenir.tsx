import { useEffect, useMemo } from 'react'
import * as T from 'three'
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { useSceneStore } from '../../store/useSceneStore'
import { useInteractionStore } from '../../store/useInteractionStore'

type Keepsake = 'tide' | 'meadow' | 'clouds'
type XYZ = [number, number, number]
const tau = Math.PI*2

/** 珍珠贝、压花和鲸鱼摆件都用真实曲面，一件纪念物只需一次实体绘制。 */
function model(kind: Keepsake, mate: boolean) {
  const parts: T.BufferGeometry[] = []
  function tint(g: T.BufferGeometry, hex: string) {
    const colors = new Float32Array(3 * g.getAttribute('position').count)
    const c = new T.Color(hex)
    for (let i=0; i<colors.length; i+=3) c.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.deleteAttribute('uv')
    parts.push(g)
  }
  function bead(hex: string, size: XYZ, at: XYZ, tilt = 0) {
    tint(new T.SphereGeometry(1, 16, 10).scale(...size).rotateZ(tilt).translate(...at), hex)
  }
  function wire(hex: string, width: number, pts: XYZ[]) {
    const curve = new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v)))
    tint(new T.TubeGeometry(curve, 20, width, 6, false), hex)
  }
  const gold = '#eab055'
  if (kind === 'tide') {
    // 贝壳上十六条放射状的肋脊，边沿镶一圈细金线。
    const fan = (u: number, v: number, p: T.Vector3) => {
      const a = (u-.5)*2.05
      const rib = Math.sin(16*tau*u)
      const r = (.13+.87*v)*(.98+.025*rib)
      p.set(1.08*r*Math.sin(a), r*Math.cos(a)-.55,
        .26*Math.sin(Math.PI*v*.85)*Math.cos(a)+.048*rib*r)
    }
    tint(new ParametricGeometry(fan, 160, 16), '#ffe3ce')
    const edge = Array.from({length:161}, (_, i) => {
      const p = new T.Vector3()
      fan(i/160, 1, p)
      return p
    })
    tint(new T.TubeGeometry(new T.CatmullRomCurve3(edge), 160, .021, 5, false), gold)
    bead('#fffcf1', [.155,.155,.155], [0,-.27,.18])
    tint(new T.TorusGeometry(.13,.028,7,24).translate(0,-.54,0), gold)
  } else if (kind === 'meadow') {
    for (const [x,y,r,petals,color] of [
      [-.32,.24,.24,10,'#f3998d'], [.04,.56,.31,13,'#fff2df'], [.38,.13,.21,9,'#edb0cf'],
    ] as const) {
      wire('#678651', .018, [[-.05,-.88,0],[.01,-.36,.01],[x*.7,y-.33,.025],[x,y,.04]])
      bead('#91a962', [.076,.23,.026], [x*.4-.09, y-.72, .07], .87)
      bead('#5a814e', [.069,.21,.023], [x*.5+.12, y-.64, .065], -.91)
      for (let i=0;i<petals;i++) {
        const a = i*tau/petals
        bead(color, [r*.196,r*.46,r*.088], [x-Math.sin(a)*r*.57, y+Math.cos(a)*r*.57, .089+.022*(i%2)], a)
      }
      bead('#ef9d30', [r*.31,r*.31,.057], [x,y,.14])
    }
    for (const sign of [-1,1]) {
      wire(gold, .024, [[0,-.4,.13],[sign*.21,-.33,.12],[sign*.26,-.46,.1],[0,-.4,.13],[sign*.13,-.72,.13]])
    }
  } else {
    // 两个屏幕上沿各停一只小鲸，相向摆放。
    const enamel = mate ? '#8cb1db' : '#edb977'
    tint(new ParametricGeometry((u, v, p) => {
      const size = .34*Math.sqrt(Math.max(0,1-(2*u-1)**2))*(1.33-u)
      p.set(1.64*u-.84, .08 + .18*u**4 + Math.cos(tau*v)*size, Math.sin(tau*v)*size*.83)
    }, 38, 24), enamel)
    bead('#fff9e5',[.38,.113,.198],[-.38,-.089,0],-.11)
    for (const sign of [-1,1]) {
      bead(enamel,[.114,.21,.05],[.82,.26+.128*sign,0],-.84*sign)
      bead(enamel,[.12,.236,.065],[-.035,-.094,.215*sign],.7)
      bead('#192841',[.042,.046,.027],[-.56,.103,.209*sign])
      bead('#faffff',[.012,.012,.01],[-.57,.123,.238*sign])
    }
    for (let i=0;i<4;i++) bead('#fff0bd',[.025,.025,.02],[.13+i*.105,.126+.051*Math.sin(i),.192-i*.023])
    tint(new T.CylinderGeometry(.047,.047,.16,12).translate(-.13,-.256,0), gold)
    tint(new T.CylinderGeometry(.36,.42,.067,32).scale(1,1,.48).translate(-.13,-.35,0),gold)
  }
  const g = mergeGeometries(parts)
  for (const piece of parts) piece.dispose()
  return g
}

function Ornament({ kind, mate }: { kind: Keepsake; mate: boolean }) {
  const shape = useMemo(() => model(kind, mate), [kind, mate])
  useEffect(() => () => shape.dispose(), [shape])
  const select = () => {
    const ui = useInteractionStore.getState()
    ui.setHover(null)
    ui.setFocus(null)
    useSceneStore.getState().enterVoyage(kind)
  }
  return (
    <group userData={{ onSelect: select, souvenir: kind }}>
      <mesh geometry={shape} castShadow>
        <meshStandardMaterial vertexColors side={T.DoubleSide} metalness={.18} roughness={.34} emissive="#513829" emissiveIntensity={.34} />
      </mesh>
      <mesh position-z={kind === 'meadow' ? .41 : .04}>
        <boxGeometry args={kind === 'meadow' ? [1.38,1.98,.76] : [2.05,1.16,.71]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}

export function Souvenir({ kind, mate = false }: { kind: Keepsake; mate?: boolean }) {
  const broughtHome = useSceneStore((s) => s.visited.includes(kind))
  return broughtHome ? <Ornament kind={kind} mate={mate} /> : null
}
