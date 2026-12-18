import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { createCar } from './model.js'

const $ = (s) => document.querySelector(s)
const stage = $('#stage'),
  status = $('#status')
const gl = stage.getContext('webgl2', { alpha: true, antialias: true })
if (!gl) {
  status.textContent = 'Enable WebGL 2 to view the Astra in 3D.'
  throw Error('WebGL 2 unavailable')
}
const renderer = new T.WebGLRenderer({ canvas: stage, context: gl, alpha: true, antialias: true })
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.07
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(29, 1, 0.012, 90)
const car = createCar()
scene.add(car.root)
const V = (...v) => new T.Vector3(...v)
// A procedural studio panorama provides long, continuous reflections in the enamel.
const w = 1024,
  h = 512,
  hdr = new Float32Array(w * h * 4)
for (let i = 0; i < w * h; i++) {
  const u = (i % w) / w,
    v = Math.floor(i / w) / h
  let c = 0.036 + Math.max(v - 0.54, 0) * 1.22
  if (v < 0.43) c += 0.38 * (0.43 - v) * 2 + 0.1
  if (v > 0.53 && v < 0.58) c += 0.34
  if (v > 0.602 && v < 0.71 && ((u > 0.13 && u < 0.41) || (u > 0.62 && u < 0.86))) c += 2.72
  if (v > 0.46 && v < 0.72 && (u < 0.055 || u > 0.95 || Math.abs(u - 0.5) < 0.036)) c += 1.4
  if (v > 0.78 && v < 0.94 && (u < 0.38 || u > 0.6)) c += 1.12
  if (v > 0.48 && v < 0.59 && Math.abs(u - 0.28) < 0.062) c += 0.88
  hdr.set([c * 1.02, c * 1.015, c * 1.04, 1], i * 4)
}
const env = new T.DataTexture(hdr, w, h, T.RGBAFormat, T.FloatType)
env.mapping = T.EquirectangularReflectionMapping
env.needsUpdate = true
const pm = new T.PMREMGenerator(renderer)
scene.environment = pm.fromEquirectangular(env).texture
pm.dispose()
env.dispose()
scene.environmentIntensity = 0.72
scene.add(new T.HemisphereLight(0xfff9ed, 0xb1bcc9, 0.57))
function key(x, y, z, color, power) {
  const l = new T.DirectionalLight(color, power)
  l.position.set(x, y, z)
  scene.add(l)
}
key(-3, 6, 3, 0xfff4dd, 1.63)
key(2, 3, -6, 0xd7edff, 1.84)
const shadowCanvas = document.createElement('canvas')
shadowCanvas.width = shadowCanvas.height = 256
const ctx = shadowCanvas.getContext('2d')
const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
;[1, 0.98, 0.93, 0.84, 0.71, 0.49, 0.28, 0.14, 0.06, 0.012, 0].forEach((a, i) =>
  grad.addColorStop(i / 10, 'rgba(0,0,0,' + a + ')'),
)
ctx.fillStyle = grad
ctx.fillRect(0, 0, 256, 256)
const tex = new T.CanvasTexture(shadowCanvas)
function shadow(x, z, l, b, a) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(l, b),
    new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: a, depthWrite: false }),
  )
  mesh.position.set(x, 0.001, z)
  mesh.rotation.x = -Math.PI / 2
  scene.add(mesh)
}
shadow(0.22, -0.06, 7.7, 3.95, 0.32)
shadow(-0.04, 0, 6.45, 2.64, 0.7)
for (const x of [-1.39, 1.34]) {
  shadow(x, 0, 2.55, 2.76, 0.65)
  for (const s of [-1, 1]) {
    shadow(x, s * 0.82, 1.02, 0.77, 0.54)
    shadow(x, s * 0.82, 0.52, 0.48, 0.94)
  }
}
const controls = new OrbitControls(camera, stage)
controls.enableDamping = true
controls.dampingFactor = 0.095
controls.maxPolarAngle = Math.PI * 0.492
controls.minPolarAngle = 0.09
controls.enablePan = true
controls.maxDistance = 24
controls.minDistance = 0.24
controls.autoRotateSpeed = 1.25
const views = [
  [-5.405, 2.14, 5.42, -0.175, 0.592, 0],
  [0, 1.33, 7.96, 0, 0.63, 0],
  [5.4, 2.2, -5.62, 0, 0.62, 0],
  [-2.1, 0.665, 2.97, -1.39, 0.357, 0.871],
  [0.34, 1.096, 0.365, -0.363, 0.755, 0.235],
]
const buttons = Array.from(document.querySelectorAll('.views button'))
let current = 0,
  anim = null,
  dirty = true
// Look around from the driver's seat without orbiting through the roof.
let drag = null
stage.addEventListener('pointerdown', (e) => {
  if (current !== 4) return
  camera.rotation.reorder('YXZ')
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pitch: camera.rotation.x, yaw: camera.rotation.y }
  stage.setPointerCapture(e.pointerId)
})
stage.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId || current !== 4) return
  camera.rotation.set(
    T.MathUtils.clamp(drag.pitch + (e.clientY - drag.y) * 0.004, -1.42, 1.42),
    drag.yaw + (e.clientX - drag.x) * 0.004,
    0,
    'YXZ',
  )
  dirty = true
})
stage.addEventListener('lostpointercapture', () => (drag = null))
const pressed = (b, v) => b.setAttribute('aria-pressed', String(v))
function spin(value) {
  controls.autoRotate = value
  pressed($('#spin'), value)
  dirty = true
}
function select(i, snap = false) {
  current = i
  spin(false)
  $('.hint').innerHTML = i === 4 ? 'Drag to look around' : 'Drag to orbit<br>Scroll or pinch to zoom'
  document.body.classList.toggle('close', i >= 3)
  buttons.forEach((b, j) => pressed(b, i === j))
  const [x, y, z, ...t] = views[i],
    to = V(...t)
  const ratio = camera.aspect
  const scale =
    i === 4 ? 1 : i === 3 ? Math.max(1, 1.05 / ratio) : Math.max(1, (i === 1 ? 1.32 : 1.34) / ratio)
  if (i === 0 && ratio < 1) to.x = -0.094
  const dest = V(x, y, z).sub(to).multiplyScalar(scale).add(to)
  const fov = i === 4 ? Math.min(100, 76 * Math.max(1, 0.79 / ratio)) : 29
  controls.enabled = i !== 4
  if (snap || i === 4 || camera.fov !== 29 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    anim = null
    camera.position.copy(dest)
    controls.target.copy(to)
    camera.fov = fov
    camera.updateProjectionMatrix()
    if (i !== 4) controls.update()
    camera.lookAt(to)
  } else {
    const a = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    const b = new T.Spherical().setFromVector3(dest.clone().sub(to))
    b.theta = a.theta + Math.atan2(Math.sin(b.theta - a.theta), Math.cos(b.theta - a.theta))
    anim = { start: performance.now(), a, b, from: controls.target.clone(), to }
  }
  dirty = true
}
buttons.forEach((b, i) => (b.onclick = () => select(i)))
function size() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  camera.setViewOffset(
    innerWidth,
    innerHeight,
    0,
    innerWidth <= 740 && innerHeight > 530 ? innerHeight * 0.06 : 0,
    innerWidth,
    innerHeight,
  )
  camera.updateProjectionMatrix()
  select(current, true)
}
window.addEventListener('resize', size)
controls.addEventListener('start', () => {
  anim = null
  spin(false)
  buttons.forEach((b) => pressed(b, false))
})
controls.addEventListener('change', () => (dirty = true))
$('#spin').onclick = () => {
  if (current === 4) select(0, true)
  spin(!controls.autoRotate)
}
$('#lights').onclick = () => {
  const on = car.lamp.emissiveIntensity === 0
  car.lamp.emissiveIntensity = on ? 3 : 0
  car.lamp.color.setHex(on ? 0xfff3df : 0x45505a)
  car.red.emissiveIntensity = on ? 0.18 : 0
  car.amber.emissiveIntensity = on ? 0.28 : 0
  pressed($('#lights'), on)
  dirty = true
}
for (const [name, hex] of Object.entries({
  'Petrol green': '#075953',
  Vermilion: '#bf270e',
  'Glacier silver': '#bec8d1',
  Midnight: '#162e58',
  Graphite: '#232427',
})) {
  const b = document.createElement('button')
  b.style.background = hex
  b.title = name
  b.setAttribute('aria-label', name)
  pressed(b, hex === '#075953')
  b.onclick = () => {
    car.paint.color.set(hex)
    $('#finish').textContent = name.toUpperCase()
    document.querySelectorAll('#colors button').forEach((t) => pressed(t, t === b))
    dirty = true
  }
  $('#colors').appendChild(b)
}
$('#save').onclick = async () => {
  const save = $('#save')
  save.disabled = true
  try {
    const data = await new GLTFExporter().parseAsync(car.root, { binary: true })
    const url = URL.createObjectURL(new Blob([data], { type: 'model/gltf-binary' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'Astra-72-GT.glb'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  } catch (e) {
    status.textContent = 'Export failed. Please try again.'
    console.error(e)
  } finally {
    save.disabled = false
  }
}
size()
let prev = performance.now()
function draw(time) {
  const dt = Math.min(0.08, (time - prev) / 1000)
  prev = time
  if (anim) {
    const { start, a, b, from, to } = anim
    const t = T.MathUtils.smoothstep(time - start, 0, 790)
    const lerp = (k) => T.MathUtils.lerp(a[k], b[k], t)
    controls.target.lerpVectors(from, to, t)
    camera.position.setFromSphericalCoords(lerp('radius'), lerp('phi'), lerp('theta')).add(controls.target)
    if (t >= 1) anim = null
    dirty = true
  }
  if (controls.enabled) controls.update(dt)
  if (dirty) {
    renderer.render(scene, camera)
    dirty = false
  }
  requestAnimationFrame(draw)
}
draw(prev)
status.textContent = ''
