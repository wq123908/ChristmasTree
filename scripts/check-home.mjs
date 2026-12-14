// Run with `node scripts/check-home.mjs`. No browser, WebGL context, or network listener.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { PerspectiveCamera, Vector3 } from 'three'
import { createServer } from 'vite'

// Load the actual TS/TSX data and movement solver without adding test exports to the app.
const vite = await createServer({
  root: fileURLToPath(new URL('../', import.meta.url)),
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  define: { 'import.meta.env.DEV': 'false' },
  plugins: [{
    name: 'home-check',
    transform(source, id) {
      if (id.endsWith('/src/scene/PlayerRig.tsx')) return source + '\nexport { resolveCollisions }'
    },
  }],
})

async function load() {
  try {
    return await Promise.all([
      'scene/layout.ts', 'scene/PlayerRig.tsx', 'data/apartment.ts', 'data/spots.ts',
      'data/tourSpots.ts', 'scene/zones/Bedrooms.tsx', 'scene/zones/DayRooms.tsx',
      'scene/galaxyState.ts', 'data/coupleConfig.ts', 'store/useAmbienceStore.ts',
      'scene/arrival.ts', 'store/useInteractionStore.ts', 'store/useGalaxyStore.ts', 'data/galaxyStars.ts',
      'scene/zones/gamingMotion.ts', 'scene/finaleCamera.ts',
      'store/useSceneStore.ts', 'scene/wetland/journey.ts', 'scene/wetland/MirrorLake.tsx',
      'scene/voyages/trip.ts', 'data/memories.ts', 'scene/gestureInput.ts',
    ].map((file) => vite.ssrLoadModule('/src/' + file)))
  } finally {
    await vite.close()
  }
}

const [
  { HOME_CAMERA, PORCH_CAMERA, PLAYER_RADIUS, ROOM, OBSTACLES }, { resolveCollisions },
  { rooms, roomIds, zoneAt, canReachSpot, doorways, gardenDoor, partitions },
  { SPOT_LIST }, { tourSpots }, { bedroomViews, bedroomObstacles }, { dayViews, dayObstacles },
  { galaxyMorph, advanceMorph, MORPH_DURATION }, { daysTogether }, { useAmbienceStore, qualities },
  { arrival, setArrival, bulbPower, entranceCamera }, { useInteractionStore }, { useGalaxyStore },
  { WHISPER_STARS, HEART_STAR, HERO_STARS, HEART_CENTER, heartPoint },
  { deskCenter, deskView, fanMounts, impeller }, { finaleCamera },
  { useSceneStore }, { boatPosition }, { reflectCamera },
  { startWalk, advanceTrip, trip }, { memories }, { gestureInput },
] = await load()

const get = useAmbienceStore.getState
assert.equal(get().quality, 'balanced')
for (const key of Object.keys(qualities)) {
  get().setQuality(key)
  assert.equal(get().quality, key)
}
get().toggleAC()
assert(!get().acOn && get().tvOn)
get().toggleTV()
assert(!get().acOn && !get().tvOn)
get().toggleAC()
get().setMood('home')
assert(get().tvOn && get().acOn && get().pcOn && get().bedsideOn)
get().togglePC()
assert(!get().pcOn && get().acOn && get().bedsideOn)
get().toggleBedside()
assert(!get().bedsideOn && !get().pcOn && get().floorLampOn)
get().setMood('reading')
assert(get().bedsideOn && get().pcOn)
get().setMood('sleep')
assert(!get().tvOn && get().acOn && !get().floorLampOn && !get().pcOn && !get().bedsideOn)
get().toggleFloorLamp()
assert(get().floorLampOn && !get().tvOn)
get().setMood('home')

// Include the porch breathing offset when the door is first touched.
for (const hz of [12, 20, 30, 60, 90, 120]) {
  const cam = new PerspectiveCamera(40, 16 / 9, 0.08, 220)
  const outside = new Vector3(...PORCH_CAMERA.position).add(new Vector3(-0.03, 0.012, 0))
  cam.position.copy(outside)
  cam.lookAt(...PORCH_CAMERA.lookAt)
  setArrival(0)
  const step = entranceCamera(cam.position)
  const previous = outside.clone()
  let done = false
  for (let i = 1; i <= Math.ceil(6.1 * hz); i++) {
    done = step(cam, 1 / hz)
    if (i / hz <= 0.55) assert(cam.position.distanceTo(outside) < 1e-7, 'Camera moved before door opened')
    assert(cam.position.z <= previous.z + 1e-6, 'Camera jumped back to the porch')
    assert(previous.distanceTo(cam.position) < 2.1 / hz, 'Jump in the entrance camera')
    if (Math.abs(cam.position.z - ROOM.halfZ) < 0.25) assert(Math.abs(cam.position.x) < 0.1)
    previous.copy(cam.position)
    if (done) break
  }
  assert(done && arrival.star === 1)
  assert(cam.position.distanceTo(new Vector3(...HOME_CAMERA.position)) < 1e-6)
}

for (let i = 0; i <= 100; ++i) {
  setArrival(i / 100)
  assert(arrival.cove >= arrival.lounge && arrival.lounge >= arrival.tree && arrival.tree >= arrival.star)
  assert(bulbPower(0) >= bulbPower(0.5) && bulbPower(0.5) >= bulbPower(1))
  if (i === 0) assert.equal(bulbPower(0), 0)
}
assert.equal(arrival.star, 1)
assert.equal(bulbPower(1), 1)

const modal = useInteractionStore.getState
const galaxy = useGalaxyStore.getState
for (const star of WHISPER_STARS) {
  modal().openModal({ type: 'whisper', id: star.id })
  assert(!galaxy().finalePending && !galaxy().finaleActive, 'Finale must wait for the card to close')
  modal().closeModal()
  assert(galaxy().litWhispers.includes(star.id))
}
assert(galaxy().finalePending && !galaxy().finaleActive)
assert.equal(galaxy().finaleNonce, 0, 'Meteors must wait for the camera')

// Each whisper can be the last one. The four guided views all face away from the heart.
for (const { id, camera } of [...WHISPER_STARS, HEART_STAR]) {
  for (const aspect of [16 / 9, 16 / 10, 4 / 3, 1, 9 / 16]) {
    for (const hz of [12, 30, 60, 120]) {
      const cam = new PerspectiveCamera(40, aspect, 0.08, 220)
      cam.position.set(...camera.position)
      cam.lookAt(...camera.lookAt)
      const step = finaleCamera(cam)
      const previous = cam.quaternion.clone()
      let ready = false
      for (let frame = 0; frame < 2.5 * hz && !ready; frame++) {
        ready = step(cam, 1 / hz)
        assert(previous.angleTo(cam.quaternion) < 2.2 / hz, 'Sudden spin from ' + id)
        previous.copy(cam.quaternion)
      }
      assert(ready, 'Finale camera did not settle from ' + id)
      cam.updateMatrixWorld()
      const count = HERO_STARS.length - 1
      const stars = Array.from({ length: count }, (_, i) => heartPoint(i, count, aspect))
      for (const position of [...stars, HEART_CENTER]) {
        const p = new Vector3(...position).project(cam)
        assert(Math.abs(p.z) < 1 && Math.max(Math.abs(p.x), Math.abs(p.y)) < 0.85,
          'Heart cropped from ' + id + ' at aspect ' + aspect)
      }
    }
  }
}
galaxy().startFinale()
assert(galaxy().finaleActive && !galaxy().finalePending && galaxy().heartLit)
galaxy().endFinale()
modal().openModal({ type: 'whisper', id: WHISPER_STARS[0].id })
modal().closeModal()
assert(!galaxy().finalePending)
assert.equal(galaxy().finaleNonce, 1, 'Reading a card twice must not restart the finale')
galaxy().triggerFinale()
galaxy().endFinale()
galaxy().startFinale()
assert.equal(galaxy().finaleNonce, 1, 'Cancelled flight started the finale')
galaxy().triggerFinale()
galaxy().startFinale()
assert.equal(galaxy().finaleNonce, 2, 'Manual replay should work')
galaxy().endFinale()
console.log('Entry lights, finale timing and 100 heart framing checks passed.')

// Only closing the window wish card leads out to the water. The previous home view survives.
const scene = useSceneStore.getState
scene().enterExplore()
const bay = tourSpots.find((view) => view.id === 'window')
scene().flyTo(bay.id, bay.position, bay.lookAt)
const savedView = scene().flyTarget
modal().openModal({ type: 'note' })
modal().closeModal()
assert.equal(scene().phase, 'explore')
modal().openModal({ type: 'wish' })
modal().toggleWish(1)
assert.equal(scene().phase, 'explore')
modal().closeModal()
assert.equal(scene().phase, 'wetland')
assert.equal(modal().modal, null)
scene().toggleGalaxy()
scene().flyTo('tree', HOME_CAMERA.position, HOME_CAMERA.lookAt)
modal().openModal({ type: 'letter' })
assert(!scene().isGalaxyMode && !modal().modal && scene().flyTarget === savedView)

for (const hz of [12, 30, 60, 120]) {
  const cam = new PerspectiveCamera(60, 16/9, .08, 220)
  const mirror = new PerspectiveCamera(60, 16/9, .08, 220)
  const walk = startWalk('wetland')
  const lake = trip
  const keys = new Set()
  assert(lake.rings.every((ring) => ring.w === 0))
  advanceTrip(walk, cam, keys, 1/hz)
  cam.updateMatrixWorld()
  for (const i of [0, 1]) {
    const boat = boatPosition(new Vector3(), i, lake.time)
    boat.y = .115
    const tap = boat.project(cam)
    assert(Math.abs(tap.x) < .9 && Math.abs(tap.y) < .92)
    lake.tap(tap.x, tap.y)
    advanceTrip(walk, cam, keys, 1/hz)
    assert.equal(lake.heart, lake.time, 'Missed the floating lantern')
  }
  const lastHeart = lake.heart
  lake.tap(.37,-.65)
  advanceTrip(walk, cam, keys, 1/hz)
  assert(lake.pulse > lastHeart && lake.heart === lastHeart)
  for (const key of ['KeyW', 'ArrowRight', 'KeyS', 'ArrowLeft']) {
    keys.clear()
    keys.add(key)
    for (let frame=0; frame<hz*10; frame++) {
      advanceTrip(walk, cam, keys, 1/hz)
      const { x, y, z } = cam.position
      assert(Math.hypot(x/5.5,(z-1)/6.5) <= 1.000001, 'Left the shallow water')
      assert(y > 1.42 && y < 1.5)
    }
    assert(lake.rings.some((ring) => ring.w === .48))
  }
  // A point at the water line and its mirror must meet despite yaw and pitch.
  for (const pitch of [-1.15, -.35, .11, .44]) {
    for (const yaw of [-2.71,-.63,0,1.25,3.14]) {
      cam.rotation.set(pitch, yaw, 0, 'YXZ')
      cam.updateMatrixWorld()
      reflectCamera(cam, mirror)
      const p = new Vector3(cam.position.x-4*Math.sin(yaw),0,cam.position.z-4*Math.cos(yaw))
      const a = p.clone().project(cam), b = p.clone().project(mirror)
      assert(Math.abs(.96*a.x-b.x) < 1e-6 && Math.abs(.96*a.y+b.y) < 1e-6)
    }
  }
}
scene().leaveVoyage()
assert(scene().visited.includes('wetland') && scene().phase === 'explore' && scene().flyTarget === savedView)
assert(modal().checkedWishes.includes(1))
scene().enterVoyage('wetland')
assert.equal(scene().phase, 'wetland')
scene().leaveVoyage()
console.log('Wetland arrival, boats, wake, 80 reflection angles, boundary and revisit checks passed.')

const sea = memories.findIndex((m) => m.id === 'seaside')
assert(sea >= 0)
for (const [card, destination] of [
  [{ type: 'keepsake', id: 'studio' }, 'meadow'],
  [{ type: 'photo', index: sea }, 'tide'],
  [{ type: 'keepsake', id: 'second' }, 'clouds'],
]) {
  modal().openModal(card)
  assert.equal(scene().phase, 'explore')
  modal().closeModal()
  assert.equal(scene().phase, destination)
  const still = startWalk(destination, true)
  const final = still.position.clone()
  const idle = new Set()
  const view = new PerspectiveCamera(60, 16/9, .08, 220)
  advanceTrip(still, view, idle, 1/30)
  assert(!still.directed && view.position.equals(final))
  const reference = view.quaternion.clone()
  for (const hz of [24, 60, 120]) {
    const shot = startWalk(destination)
    const first = shot.position.clone()
    for (let i = 0; i <= hz * 11; i++) {
      const last = view.position.clone()
      const facing = view.quaternion.clone()
      advanceTrip(shot, view, idle, 1/hz)
      if (i) {
        assert(view.position.distanceTo(last) < 1.7/hz, 'Camera position jumped')
        assert(view.quaternion.angleTo(facing) < .21/hz, 'Camera direction jumped')
      }
      assert(view.fov >= 48 && view.fov <= 54)
    }
    assert(!shot.directed && view.position.distanceTo(final) < .007)
    assert(view.quaternion.angleTo(reference) < .00001 && first.distanceTo(final) > 2)
  }
  for (const input of ['drag', 'gesture', 'heart', 'walk']) {
    const shot = startWalk(destination)
    const narrow = new PerspectiveCamera(60, 9/16, .08, 220)
    for (let i = 0; i < 153; i++) advanceTrip(shot, narrow, idle, 1/60)
    assert(shot.directed && narrow.fov > 60)
    const before = narrow.position.clone(), fov = narrow.fov
    if (input === 'drag') shot.yaw += .04
    if (input === 'gesture') Object.assign(gestureInput, { active: true, pitchRate: .5 })
    if (input === 'heart') trip.tap(0, 0, true)
    advanceTrip(shot, narrow, input === 'walk' ? new Set(['KeyW']) : idle, 1/60)
    Object.assign(gestureInput, { active: false, pitchRate: 0 })
    assert(!shot.directed && narrow.position.distanceTo(before) < .04 && narrow.fov === fov)
    for (let i = 0; i < 60; i++) advanceTrip(shot, narrow, idle, 1/60)
    assert(narrow.position.distanceTo(before) < .07, 'Opening resumed after ' + input)
  }
  const walk = startWalk(destination)
  const cam = new PerspectiveCamera(60, 16/9, .08, 220)
  const keys = new Set()
  advanceTrip(walk, cam, keys, 1/60)
  cam.updateMatrixWorld()
  const pt = boatPosition(new Vector3(), 0, trip.time).project(cam)
  trip.tap(pt.x, pt.y)
  advanceTrip(walk, cam, keys, 1/60)
  assert(trip.pulse === trip.time && trip.point.y === 0)
  assert(trip.heart < 0, 'A boat from the wetland leaked into ' + destination)
  trip.tap(0, -.5, true)
  advanceTrip(walk, cam, keys, 1/60)
  assert(trip.heart === trip.time && trip.center.clone().project(cam).lengthSq() < 1)
  keys.add('KeyW')
  for (let i=0; i<300; i++) advanceTrip(walk, cam, keys, 1/30)
  // 斜向入场时，向前漫步会抵达椭圆边缘而非正北端。
  assert(cam.position.z < -5 && Math.abs(Math.hypot(cam.position.x/5.5, (cam.position.z-1)/6.5) - 1) < .0001)
  scene().leaveVoyage()
  assert.equal(scene().phase, 'explore')
  assert(scene().visited.includes(destination) && scene().flyTarget === savedView)
  scene().enterVoyage(destination)
  scene().leaveVoyage()
}
assert.equal(scene().visited.length, 4)
modal().openModal({ type: 'photo', index: sea })
modal().stepPhoto(1)
modal().closeModal()
assert.equal(scene().phase, 'explore', 'Moving on from the seaside photo must cancel its portal')
modal().openModal({ type: 'photo', index: sea + 1 })
modal().stepPhoto(-1)
modal().closeModal()
assert.equal(scene().phase, 'tide')
scene().leaveVoyage()
scene().setGalaxyMode(true)
modal().openModal({ type: 'photo', index: sea })
modal().closeModal()
assert(scene().phase === 'explore' && scene().isGalaxyMode, 'Memory stars stay in the galaxy')
scene().setGalaxyMode(false)
console.log('Meadow, tide and clouds: hidden triggers, album navigation, controls and returns passed.')

// Desktop views at the 58-degree field of view used by PlayerRig during exploration.
function checkFraming(view, points) {
  for (const aspect of [16 / 10, 16 / 9]) {
    const cam = new PerspectiveCamera(58, aspect, 0.08, 220)
    cam.position.set(...view.position)
    cam.lookAt(...view.lookAt)
    cam.updateMatrixWorld()
    for (const point of points) {
      const { x, y, z } = new Vector3(...point).project(cam)
      assert(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1, view.id + ' crops ' + point)
    }
  }
}
checkFraming(bedroomViews.find((view) => view.id === 'second'), [
  [-6.56, 2.69, -1.026], [-6.56, 0.92, -0.48],
  ...[-1, 1].flatMap((d) => [
    [-6.56 + d * 0.84, 1.24, -0.89], [-6.56 + d * 1.724, 1.03, -0.854],
    [-6.56 + d * 1.46, 0.9, 0.44],
  ]),
])
checkFraming(tourSpots.find((view) => view.id === 'cinema'),
  [0.708, 2.292].flatMap((y) => [-1.218, 1.598].map((z) => [3.838, y, z])))
checkFraming(bedroomViews.find((view) => view.id === 'master'),
  [[-5.08, 0.9, -6.91], [-5.08, 1.72, -6.94], [-8.06, 1.72, -6.94], [-8.06, 0.785, -6.94]])
for (const side of [-1, 1]) {
  const [x] = deskCenter(side)
  const view = deskView(side)
  checkFraming({ id: 'desk ' + side, ...view }, [-1, 1].flatMap((sign) => [
    [x + sign * 0.425, 1.455, -0.888],
    [x - 0.079 + sign * 0.183, 0.813, -0.548],
  ]))
}
const mounts = fanMounts()
assert.equal(mounts.length, 6)
assert.equal(new Set(mounts.map((m) => new Vector3().setFromMatrixPosition(m).toArray().join())).size, 6)
const rotor = impeller()
rotor.computeBoundingSphere()
assert(rotor.boundingSphere.radius < 0.045, 'Fan rotor intersects its shroud')
rotor.dispose()
console.log('Smart controls and desktop camera framing checks passed.')

assert.equal(daysTogether(new Date(2019, 11, 25)), 1)
assert.equal(daysTogether(new Date(2026, 11, 25)), 2558)
for (const hz of [12, 20, 30, 60, 90, 120]) {
  galaxyMorph.hold = true
  assert.equal(advanceMorph(true, 1 / hz), 0, 'The sky must wait until the camera is back at the tree')
  galaxyMorph.hold = false
  for (const forward of [true, false]) {
    const goal = forward ? 1 : 0
    let last = galaxyMorph.value
    for (let i = 0; i <= Math.ceil(hz * MORPH_DURATION); i++) {
      const value = advanceMorph(forward, 1 / hz)
      assert(Math.abs(goal - value) <= Math.abs(goal - last), 'Morph must be monotone')
      assert(Math.abs(value - last) <= 1.51 / (hz * MORPH_DURATION), 'Unexpected jump in morph')
      last = value
    }
    assert.equal(last, goal)
  }
}
console.log('Anniversary and bidirectional morph checks passed.')
const errors = []
const check = (ok, message) => { if (!ok) errors.push(message) }
const rects = roomIds.map((id) => rooms[id].rect)
const [left, right, back, front] = [0, 1, 2, 3].map((i) =>
  (i % 2 === 0 ? Math.min : Math.max)(...rects.map((rect) => rect[i])))
const physical = [...OBSTACLES, ...bedroomObstacles, ...dayObstacles, ...partitions]
const player = new Vector3()
function free(x, z) {
  player.set(x, HOME_CAMERA.position[1], z)
  resolveCollisions(player)
  return Math.abs(x - player.x) < 1e-8 && Math.abs(z - player.z) < 1e-8
}
for (const rect of physical) {
  const [x0, x1, z0, z1] = rect
  check(x0 < x1 && z0 < z1 && !free((x0+x1)/2, (z0+z1)/2), 'Invalid or ignored obstacle ' + rect)
}
for (const [x, z] of [[left, 0], [right, 0], [0, back], [0, front]]) {
  check(!free(x, z), 'Exterior boundary missing at ' + [x, z])
}

// Four-way reachability on a 5 cm grid. Do not cut diagonally across furniture corners.
const scale = 20
assert(1 / scale < PLAYER_RADIUS)
const width = Math.round((right - left) * scale) + 1
const depth = Math.round((front - back) * scale) + 1
const point = (i) => [left + (i % width) / scale, back + Math.floor(i / width) / scale]
const cell = (x, z) => Math.round((z - back) * scale) * width + Math.round((x - left) * scale)
const [sx, , sz] = HOME_CAMERA.position
assert(free(sx, sz) && zoneAt(sx, sz) === 'living', 'HOME_CAMERA must start in clear living-room space')
const queue = [cell(sx, sz)]
const visited = new Set(queue)
const crossings = new Set()
const leaks = new Set()
const reachedZones = new Set()
for (let cursor = 0; cursor < queue.length; cursor++) {
  const i = queue[cursor]
  const [x, z] = point(i)
  const zone = zoneAt(x, z)
  reachedZones.add(zone)
  for (const j of [i - width, i + width, i - 1, i + 1]) {
    if (j < 0 || j >= width * depth) continue
    const [nx, nz] = point(j)
    if (Math.abs(nx - x) > 1.01 / scale || !free(nx, nz)) continue
    const next = zoneAt(nx, nz)
    if (next !== zone) {
      const room = zone === 'living' ? next : zone
      const door = doorways.find((d) => d.zone === room)
      const opening = room === 'garden'
        ? x >= gardenDoor[0] && x <= gardenDoor[1]
        : door && Math.abs(x - door.x) <= 1.01 / scale && z >= door.from && z <= door.to
      if (opening && (zone === 'living' || next === 'living')) crossings.add(room)
      else leaks.add([zone, next].sort().join(' / '))
    }
    if (!visited.has(j)) {
      visited.add(j)
      queue.push(j)
    }
  }
}
for (const leak of leaks) errors.push('Walkable wall outside a doorway between ' + leak)
for (const id of roomIds) {
  check(reachedZones.has(id), 'Unreachable room ' + id)
  if (id !== 'living') check(crossings.has(id), 'Blocked doorway into ' + id)
}

const views = [...tourSpots, ...bedroomViews, ...dayViews]
const spots = SPOT_LIST.filter((s) => !s.hero)
const roomViews = new Map([['living', HOME_CAMERA], ...[...bedroomViews, ...dayViews].map((v) => [v.id, v])])
function camera(name, view, expected) {
  const { position, lookAt } = view
  const [x, y, z] = position
  check([...position, ...lookAt].every(Number.isFinite) && y > 0 && y < ROOM.height, name + ' has invalid coordinates')
  check(new Vector3(...position).distanceTo(new Vector3(...lookAt)) > 0.08, name + ' looks at itself')
  check(zoneAt(x, z) === expected, name + ' is in the wrong room')
  check(free(x, z), name + ' collides at ' + position + ', adjusted to ' + [player.x, player.z])
  // The exact position can lie between grid points, e.g. close to a cabinet.
  const near = cell(x, z)
  check([0, -1, 1].some((u) => [0, -1, 1].some((v) =>
    visited.has(near + u + v * width))), name + ' is unreachable on foot')
}
camera('HOME_CAMERA', HOME_CAMERA, 'living')
for (const side of [-1, 1]) camera('desk ' + side, deskView(side), 'second')
for (const view of views) camera('view ' + view.id, view, roomIds.includes(view.id) ? view.id : 'living')
for (const id of roomIds) {
  check(roomViews.has(id), 'No overview for ' + id)
  check(spots.some(({ position: [x, , z] }) => zoneAt(x, z) === id), 'No keepsake for ' + id)
}
check(new Set(spots.map((s) => s.id)).size === spots.length, 'Duplicate surprise id')
for (const spot of spots) {
  const [x, y, z] = spot.position
  const zone = zoneAt(x, z)
  check(x >= left && x <= right && z >= back && z <= front && y > 0 && y < ROOM.height,
    spot.id + ' is outside the apartment')
  camera('spot ' + spot.id, spot.camera, zone)
  const eye = new Vector3(...spot.camera.position)
  const axis = new Vector3(...spot.camera.lookAt).sub(eye)
  const target = new Vector3(...spot.position).sub(eye)
  check(axis.angleTo(target) < 29 * Math.PI / 180, spot.id + ' is outside the camera cone')
  check(canReachSpot(eye.x, eye.z, spot.id), spot.id + ' cannot be picked from its own camera')
  for (const [id, { position: [cx, , cz] }] of roomViews) {
    check(canReachSpot(cx, cz, spot.id) === (id === zone), spot.id + ' has incorrect input gating in ' + id)
  }
}
console.log(`${visited.size} reachable cells, ${reachedZones.size} rooms, ${crossings.size} doorways, ${physical.length} collision boxes`)
console.log(`${views.length} tour views and ${spots.length} surprise cameras checked from HOME_CAMERA`)
assert.equal(errors.length, 0, errors.join('\n'))
console.log('Home layout checks passed.')
