import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Font } from 'three/addons/loaders/FontLoader.js'
import letters from './letters.json' with { type: 'json' }

const font = new Font(letters)
const { sin, cos, PI, abs, sqrt, pow, exp } = Math,
  tau = 2 * PI
const sides = [-1, 1],
  axles = [-1.39, 1.34],
  mix = (a, b, t) => a + (b - a) * t
const V = (...v) => new T.Vector3(...v)
function spline(...knots) {
  return (x) => {
    let i = 1
    while (i < knots.length - 1 && x > knots[i][0]) i++
    const [x0, y0] = knots[i - 1],
      [x1, y1] = knots[i],
      [xa, ya] = knots[Math.max(0, i - 2)],
      [xb, yb] = knots[Math.min(knots.length - 1, i + 1)]
    const t = T.MathUtils.clamp((x - x0) / (x1 - x0), 0, 1)
    return (
      mix(y0, y1, t * t * (3 - 2 * t)) +
      t * (1 - t) * (x1 - x0) * (((1 - t) * (y1 - ya)) / (x1 - xa) - (t * (yb - y0)) / (xb - x0))
    )
  }
}
export function createCar() {
  const root = new T.Group()
  root.name = 'Astra 72 GT'
  function mat(name, color, metalness = 0.05, roughness = 0.46, extra = {}) {
    return new T.MeshStandardMaterial({ name, color, metalness, roughness, side: T.DoubleSide, ...extra })
  }
  const paint = new T.MeshPhysicalMaterial({
    name: 'Petrol enamel',
    color: 0x075953,
    metalness: 0.62,
    roughness: 0.29,
    clearcoat: 0.72,
    clearcoatRoughness: 0.17,
    side: T.DoubleSide,
  })
  const chrome = mat('Brightwork', 0xe2e5e4, 0.96, 0.155),
    alloy = mat('Satin aluminium', 0xa2a6a4, 0.82, 0.32),
    dark = mat('Gunmetal', 0x28292b, 0.65, 0.34)
  const rubber = mat('Rubber', 0x17181a, 0, 0.69),
    tire = mat('Tread', 0x202124, 0, 0.78),
    voids = mat('Recess', 0x06070a, 0, 0.91),
    black = mat('Satin black', 0x101416, 0.26, 0.4)
  const gold = mat('Champagne bronze', 0xd69c50, 0.82, 0.275),
    stripe = mat('Coach lines', 0xf9ce86, 0.42, 0.31),
    cream = mat('Ivory', 0xfff1d3, 0.18, 0.35)
  const glass = mat('Smoked glass', 0x26404a, 0.46, 0.105, {
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    side: T.FrontSide,
  })
  const amber = mat('Indicator', 0xf96a03, 0.22, 0.19, { emissive: 0xff4200, emissiveIntensity: 0.28 })
  const red = mat('Ruby', 0x94040b, 0.38, 0.18, { emissive: 0xff0314, emissiveIntensity: 0.18 })
  const lamp = mat('Running lights', 0xfff3df, 0.1, 0.22, { emissive: 0xffe5bb, emissiveIntensity: 3 })
  const lens = mat('Fluted glass', 0xcad8db, 0.3, 0.15, {
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  })
  const leather = mat('Cognac', 0x9d4623, 0, 0.58),
    tan = mat('Saddle', 0xc26a37, 0, 0.55)
  const groupData = new Map()
  let group
  function section(name) {
    group = new T.Group()
    group.name = name
    root.add(group)
    groupData.set(group, new Map())
  }
  // Batch the parts of each assembly by finish for low draw-call overhead.
  function add(g, m, p = [0, 0, 0], r = [0, 0, 0]) {
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
    g.deleteAttribute('uv')
    if (r.isQuaternion) g.applyQuaternion(r)
    else if (r.some(Boolean)) g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...r)))
    g.translate(...p)
    const data = groupData.get(group)
    if (!data.has(m)) data.set(m, [])
    data.get(m).push(g)
    return g
  }
  function box(p, d, m, b = 0, r) {
    return add(b ? new RoundedBoxGeometry(...d, 2, b) : new T.BoxGeometry(...d), m, p, r)
  }
  function oval(p, d, m, n = 24, r) {
    return add(new T.SphereGeometry(1, n, Math.max(8, n / 2)).scale(...d), m, p, r)
  }
  function cyl(p, r, h, m, axis = 'z', n = 40, r2 = r) {
    return add(
      new T.CylinderGeometry(r, r2, h, n),
      m,
      p,
      axis === 'z' ? [PI / 2, 0, 0] : axis === 'x' ? [0, 0, -PI / 2] : axis === 'y' ? undefined : axis,
    )
  }
  function ring(p, r, b, m, axis = 'z', n = 64, k = 8) {
    return add(
      new T.TorusGeometry(r, b, k, n),
      m,
      p,
      axis === 'x' ? [0, PI / 2, 0] : axis === 'y' ? [PI / 2, 0, 0] : axis === 'z' ? undefined : axis,
    )
  }
  function rod(a, b, w, m, n = 10) {
    const d = V(...b).sub(V(...a))
    cyl(
      a.map((v, i) => (v + b[i]) / 2),
      w,
      d.length(),
      m,
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()),
      n,
    )
  }
  function pipe(pts, w, m, closed = false, n = pts.length * 2, k = 8) {
    const curve = new T.CatmullRomCurve3(
      pts.map((v) => V(...v)),
      closed,
    )
    add(new T.TubeGeometry(curve, n, w, k, closed), m)
  }
  const seq = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n))
  function grid(n, k, m, f, flip = false) {
    const pts = [],
      ix = []
    for (let j = 0; j <= k; j++)
      for (let i = 0; i <= n; i++) {
        pts.push(...f(i / n, j / k))
        let q = j * (n + 1) + i
        if (i * j) ix.push(q - n - 2, q - n - 1, q, q, q - 1, q - n - 2)
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    g.setIndex(flip ? ix.reverse() : ix)
    g.computeVertexNormals()
    return add(g, m)
  }
  function label(str, height, m, project, italic = 0) {
    const g = new T.ShapeGeometry(font.generateShapes(str, height), 5)
    g.computeBoundingBox()
    const c = g.boundingBox.getCenter(V()),
      p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) - c.y
      p.setXYZ(i, ...project(p.getX(i) - c.x + italic * y, y))
    }
    g.computeVertexNormals()
    add(g, m)
  }
  const nose = -2.24,
    tail = 2.18
  const width = spline(
    [nose, 0.808],
    [-2.13, 0.87],
    [-1.5, 0.908],
    [-1.25, 0.903],
    [-0.58, 0.856],
    [0.1, 0.851],
    [0.8, 0.89],
    [1.36, 0.927],
    [1.96, 0.894],
    [tail, 0.844],
  )
  const crown = spline(
    [nose, 0.723],
    [-2.16, 0.767],
    [-1.78, 0.793],
    [-0.69, 0.836],
    [-0.15, 0.838],
    [0.58, 0.859],
    [1.26, 0.901],
    [1.87, 0.874],
    [tail, 0.896],
  )
  const shoulder = spline(
    [nose, 0.73],
    [-2.12, 0.8],
    [-1.52, 0.862],
    [-1.16, 0.85],
    [-0.56, 0.82],
    [0.22, 0.838],
    [0.87, 0.896],
    [1.36, 0.93],
    [1.94, 0.901],
    [tail, 0.894],
  )
  const inset = spline(
    [0.12, 0.088],
    [0.21, 0.059],
    [0.38, 0.031],
    [0.52, 0.009],
    [0.63, 0.003],
    [0.7, 0],
    [0.74, 0.006],
    [0.78, 0.007],
    [0.86, 0.009],
    [0.9, 0.012],
  )
  const archD = (x) => Math.min(...axles.map((a) => abs(x - a)))
  function side(x, y) {
    const h = y / shoulder(x),
      dy = Math.max(y - 0.345, 0)
    return (
      width(x) -
      inset(h) +
      0.044 *
        Math.min(1, Math.max(0, (0.9 - h) * 21)) *
        exp(-pow((Math.hypot(archD(x) * 0.96, dy) - 0.397) / 0.086, 2))
    )
  }
  function deck(x, z) {
    const u = abs(z) / (width(x) - 0.09)
    return (
      mix(crown(x), shoulder(x), u ** 3) +
      0.017 * sin(PI * u) ** 2 +
      0.023 *
        exp(-(((u - 0.84) / 0.125) ** 2)) *
        Math.min(1, (1 - u) * 9) *
        sqrt(Math.max(0, sin((PI * (x - nose)) / (tail - nose))))
    )
  }
  const flank = (s, x, y, d = 0) => [x, y, s * (side(x, y) + d)]
  const baseX = (e, q) => (e < 0 ? -0.77 + 0.14 * q * q : 1.77 - 0.14 * q * q)
  section('Coachwork')
  for (const s of sides) {
    function panel(f) {
      grid(80, 42, paint, (u, v) => {
        const [x, base] = f(u)
        return flank(s, x, mix(base, shoulder(x) * 0.9, v))
      })
    }
    let from = nose
    for (const a of axles) {
      const start = a - 0.414
      panel((u) => [mix(from, start, u), 0.14])
      panel((u) => [a - 0.414 * cos(u * PI), 0.345 + 0.397 * sin(u * PI)])
      from = a + 0.414
      box([a, 0.447, s * 0.561], [0.89, 0.584, 0.077], voids, 0.024)
      grid(90, 1, voids, (u, v) => [
        a - 0.423 * cos(PI * u),
        0.345 + 0.405 * sin(u * PI),
        s * (0.54 + v * 0.282),
      ])
      for (const k of sides) box([a + 0.427 * k, 0.252, s * 0.69], [0.033, 0.222, 0.284], voids)
      const rim = (t) =>
        t < 0
          ? [a - 0.414, 0.345 + t]
          : t > PI
            ? [a + 0.414, 0.345 - (t - PI)]
            : [a - 0.414 * cos(t), 0.345 + 0.397 * sin(t)]
      const lip = (t, d, w) => {
        let [x, y] = rim(t),
          ang = T.MathUtils.clamp(t, 0, PI)
        return flank(s, x - d * cos(ang), y + d * sin(ang), w)
      }
      const profile = [
        [-0.003, -0.048],
        [-0.003, 0.001],
        [0, 0.006],
        [0.009, 0.009],
        [0.022, 0.007],
        [0.043, 0.001],
        [0.051, 0],
      ]
      for (let i = 1; i < profile.length; i++)
        grid(100, 1, paint, (u, v) => lip(mix(-0.205, PI + 0.205, u), ...profile[i - 1 + v]))
      grid(100, 1, black, (u, v) => lip(mix(-0.205, PI + 0.205, u), 0, mix(-0.25, -0.015, v)))
      for (let i = 0; i < 9; i++) {
        let p = lip((i * PI) / 8, 0.019, 0.009)
        cyl(p, 0.006, 0.004, dark, 'z', 10)
        cyl([p[0], p[1], p[2] + s * 0.003], 0.0038, 0.002, alloy, 'z', 6)
      }
    }
    panel((u) => [mix(from, tail, u), 0.14])
    grid(160, 10, paint, (u, v) => {
      const x = mix(nose, tail, u),
        q = (v * PI) / 2
      return [x, shoulder(x) * (0.9 + 0.1 * sin(q)), s * (width(x) - 0.09 + 0.078 * cos(q))]
    })
    grid(160, 14, paint, (u, v) => {
      const x = mix(nose, tail, u),
        z = mix(0.706, width(x) - 0.09, v)
      return [x, deck(x, z), s * z]
    })
    for (const e of sides)
      grid(70, 40, paint, (u, v) => {
        const x = mix(e < 0 ? nose : tail, baseX(e, v), u),
          z = 0.706 * v
        return [x, deck(x, z), s * z]
      })
    box([-0.02, 0.153, s * 0.82], [1.88, 0.068, 0.092], paint, 0.023)
    box([-0.02, 0.121, s * 0.843], [1.92, 0.032, 0.103], black, 0.012)
    box([-0.02, 0.15, s * 0.867], [1.84, 0.008, 0.005], chrome)
    for (const [offset, w] of [
      [0.177, 0.012],
      [0.201, 0.0038],
    ]) {
      for (const [a, b] of [
        [nose + 0.01, -1.731],
        [-1.05, 1.093],
        [1.6, tail - 0.01],
      ])
        grid(120, 1, stripe, (u, v) => {
          let x = mix(a, b, u)
          return flank(s, x, shoulder(x) - offset + v * w, 0.002)
        })
    }
  }
  box([0, 0.168, 0], [4.24, 0.074, 1.46], black, 0.032)

  section('Greenhouse')
  glass.side = T.DoubleSide
  function canopy(u, t, q) {
    const x0 = mix(baseX(-1, q), baseX(1, q), u)
    const x1 = mix(-0.094 + 0.073 * q * q, 0.974 - 0.09 * q * q, u)
    return [
      mix(x0, x1, t) - 0.045 * cos(u * PI) * sin(t * PI),
      mix(deck(x0, 0.706 * q), 1.322 - 0.05 * q * q + 0.045 * sin(u * PI) - 0.018 * u, t) +
        0.041 * sin(PI * t),
      q * (0.706 - 0.134 * t + 0.019 * sin(PI * t)),
    ]
  }
  grid(48, 48, paint, (u, v) => canopy(u, 1, 2 * v - 1))
  function surround(f, w = 0.01, m = chrome) {
    const path = [
      ...seq(36, (u) => f(u, 0)),
      ...seq(16, (v) => f(1, v)).slice(1),
      ...seq(36, (u) => f(1 - u, 1)).slice(1),
      ...seq(16, (v) => f(0, 1 - v)).slice(1, -1),
    ]
    pipe(path, w, m, true, 180)
  }
  for (const e of sides) {
    const f = (u, v) => canopy((e + 1) / 2, v, u * 2 - 1)
    const window = (u, v) => f(0.036 + 0.928 * u, 0.042 + 0.906 * v)
    grid(46, 26, glass, window)
    for (const a of [0, 0.964]) grid(4, 26, paint, (u, v) => f(a + u * 0.036, v))
    for (const [a, b] of [
      [0, 0.042],
      [0.948, 1],
    ])
      grid(52, 4, paint, (u, v) => f(u, mix(a, b, v)))
    surround(window, 0.016, rubber)
    surround((u, v) => {
      let p = window(u, v)
      p[0] += 0.01 * e
      p[1] += 0.008
      return p
    }, 0.007)
    pipe(
      seq(48, (u) => f(u, 1)),
      0.02,
      paint,
    )
    if (e === 1)
      for (let i = 1; i < 13; i++)
        pipe(
          seq(20, (u) => window(u, i / 14)),
          0.00085,
          alloy,
        )
  }
  for (const s of sides) {
    const f = (u, v) => canopy(u, v, s)
    const rear = (t) => 0.881 - 0.08 * t
    const win = (u, v) => f(mix(0.026, rear(0.06 + 0.856 * v), u), 0.06 + 0.856 * v)
    grid(52, 24, glass, win)
    grid(5, 30, paint, (u, v) => f(0.026 * u, v))
    grid(18, 30, paint, (u, v) => f(mix(rear(v), 1, u), v))
    for (const [a, b] of [
      [0, 0.06],
      [0.916, 1],
    ])
      grid(60, 4, paint, (u, v) => f(u, mix(a, b, v)))
    surround(win, 0.013, black)
    surround((u, v) => {
      let p = win(u, v)
      p[2] += 0.01 * s
      return p
    }, 0.006)
    for (const [x, w] of [
      [0.578, 0.018],
      [-0.385, 0.006],
    ]) {
      let path = seq(22, (t) => {
        let v = 0.06 + t * 0.856
        let u = (x - 0.08 * t - f(0, v)[0]) / (f(1, v)[0] - f(0, v)[0])
        return f(Math.max(0.027, u), v)
      }).filter((p) => p[0] < x + 0.02)
      pipe(path, w, black)
      pipe(
        path.map(([x, y, z]) => [x, y, z + s * w]),
        w * 0.4,
        chrome,
      )
    }
    pipe(
      seq(50, (u) => f(u, 1)),
      0.015,
      paint,
    )
    pipe(
      seq(70, (u) => f(u, 0)),
      0.009,
      chrome,
    )
    // Door cut, lock and pull
    const cut = [
      [-0.6, 0.774],
      [-0.603, 0.69],
      [-0.61, 0.48],
      [-0.59, 0.262],
      [-0.544, 0.218],
      [-0.4, 0.208],
      [0.426, 0.208],
      [0.546, 0.23],
      [0.596, 0.316],
      [0.626, 0.55],
      [0.641, 0.792],
    ]
    pipe(
      cut.map(([x, y]) => flank(s, x, y, 0.002)),
      0.0036,
      black,
      false,
      100,
    )
    for (const x of [-0.6, 0.641]) {
      pipe(
        seq(14, (t) => {
          const a = (t * PI) / 2
          return [x, shoulder(x) * (0.9 + 0.1 * sin(a)), s * (width(x) - 0.09 + 0.079 * cos(a))]
        }),
        0.003,
        black,
      )
      pipe(
        seq(8, (t) => {
          let z = mix(0.706, width(x) - 0.09, t)
          return [x, deck(x, z), s * z]
        }),
        0.003,
        black,
      )
    }
    const y = 0.75
    oval(flank(s, 0.472, y, 0.001), [0.092, 0.026, 0.006], dark)
    box(flank(s, 0.472, y, 0.016), [0.161, 0.019, 0.028], chrome, 0.008, [0, -s * 0.06, 0])
    cyl(flank(s, 0.546, 0.717, 0.004), 0.013, 0.01, chrome)
    box(flank(s, 0.546, 0.717, 0.011), [0.003, 0.014, 0.003], black)
    // Enamel race number, conforming to the door
    const sticker = (a, r, d) => flank(s, 0.008 + cos(a) * r, 0.471 + sin(a) * r, d)
    grid(90, 28, cream, (u, v) => sticker(tau * u, 0.222 * v, 0.004))
    for (const r of [0.211, 0.228])
      grid(90, 2, r > 0.22 ? stripe : black, (u, v) => sticker(tau * u, r + 0.003 * v, 0.005))
    label('72', 0.219, black, (u, v) => flank(s, 0.008 + s * u, 0.472 + v, 0.006), 0.16)
    // Fender vents, markers, mirrors
    for (let i = 0; i < 4; i++) {
      let x = -0.889 + 0.053 * i
      box(flank(s, x, 0.477, 0.002), [0.032, 0.142, 0.016], black, 0.007, [0, 0, -0.23])
      box(flank(s, x - 0.012, 0.48, 0.012), [0.007, 0.143, 0.01], chrome, 0.003, [0, 0, -0.23])
    }
    for (const x of [-2.02, 1.97]) {
      box(flank(s, x, 0.473, 0.004), [0.134, 0.039, 0.018], chrome, 0.008, [
        0,
        s * (x > 0 ? 0.18 : -0.115),
        0,
      ])
      box(flank(s, x, 0.473, 0.016), [0.119, 0.028, 0.015], x > 0 ? red : amber, 0.005, [
        0,
        s * (x > 0 ? 0.18 : -0.115),
        0,
      ])
    }
    oval([-0.497, 0.835, s * 0.754], [0.066, 0.02, 0.041], black)
    rod([-0.51, 0.836, s * 0.75], [-0.534, 0.934, s * 0.93], 0.016, chrome)
    oval([-0.54, 0.945, s * 0.932], [0.102, 0.064, 0.104], paint, 32)
    oval([-0.487, 0.945, s * 0.932], [0.059, 0.061, 0.101], chrome)
    oval([-0.459, 0.945, s * 0.932], [0.051, 0.055, 0.092], black)
    oval([-0.449, 0.945, s * 0.932], [0.049, 0.05, 0.089], alloy)
    // Bonnet channels
    for (const z0 of [0.559, 0.366]) {
      const f = (t) => {
        let x = mix(-2.201, -0.691, t),
          z = z0 * (0.88 + 0.12 * t)
        return [x, deck(x, z), s * z]
      }
      if (z0 > 0.5) pipe(seq(60, f), 0.0035, black)
      else
        grid(56, 18, paint, (u, v) => {
          let [x, , z] = f(u),
            w = sin(PI * u) ** 0.55
          z += (v - 0.5) * 0.116 * w
          return [x, deck(x, z) + 0.014 * sin(v * PI) ** 2 * w, z]
        })
    }
    for (let i = 0; i < 15; i++) {
      let z = 0.135 + i * 0.021,
        x = -0.86 + 0.22 * z * z
      box([x, deck(x, z) + 0.002, s * z], [0.083, 0.007, 0.011], black, 0.003, [0, 0, 0.039])
    }
    const wiper = (t) => {
      const p = canopy(0, 0.072 + 0.068 * t, s * 0.41 - 0.36 + 0.74 * t)
      p[0] -= 0.011
      p[1] += 0.011
      return p
    }
    pipe(seq(18, wiper), 0.0055, rubber)
    rod(canopy(0, 0.02, s * 0.41 + 0.34), wiper(0.48), 0.006, dark)
  }
  for (const [x0, d] of [
    [-2.2, 0],
    [-0.69, -0.088],
  ]) {
    pipe(
      seq(48, (t) => {
        const z = (t * 2 - 1) * (d ? 0.559 : 0.492),
          x = x0 + d * (1 - (z / 0.559) ** 2)
        return [x, deck(x, z), z]
      }),
      0.0035,
      black,
    )
  }
  section('Front fascia')
  for (const e of sides) {
    const x = e < 0 ? nose : tail
    grid(64, 28, paint, (u, v) => {
      const y = mix(0.14, shoulder(x) * 0.9, v)
      return [x, y, (u * 2 - 1) * side(x, y)]
    })
    grid(64, 10, paint, (u, v) => {
      const a = (v * PI) / 2,
        z = (u * 2 - 1) * (width(x) - 0.09 + 0.078 * cos(a))
      return [x, mix(shoulder(x) * (0.9 + 0.1 * sin(a)), deck(x, z), v), z]
    })
  }
  box([-2.245, 0.541, 0], [0.059, 0.309, 1.57], chrome, 0.029)
  box([-2.26, 0.541, 0], [0.056, 0.289, 1.552], black, 0.027)
  box([-2.281, 0.542, 0], [0.025, 0.249, 1.521], voids, 0.012)
  for (let j = -33; j <= 33; j++) box([-2.301, 0.54, j * 0.022], [0.011, 0.24, 0.004], dark)
  for (let i = -5; i <= 5; i++) box([-2.308, 0.54 + i * 0.022, 0], [0.014, 0.006, 1.48], dark)
  for (const s of sides) {
    for (const [z, r] of [
      [0.638, 0.117],
      [0.406, 0.099],
    ]) {
      const pt = (x, y = 0, d = 0) => [x, 0.542 + y, s * z + d]
      cyl(pt(-2.305), r + 0.014, 0.059, black, 'x', 64)
      ring(pt(-2.335), r, 0.009, chrome, 'x')
      cyl(pt(-2.34), r - 0.008, 0.012, alloy, 'x', 64)
      for (let i = 1; i <= 5; i++) ring(pt(-2.348), r * i * 0.14, 0.003, i % 2 ? chrome : dark, 'x')
      ring(pt(-2.349), r * 0.813, 0.008, lamp, 'x')
      oval(pt(-2.354), [0.019, r * 0.421, r * 0.421], chrome)
      oval(pt(-2.367), [0.012, r * 0.268, r * 0.268], lamp)
      oval(pt(-2.347), [0.034, r * 0.905, r * 0.905], lens, 36)
      for (let i = -8; i <= 8; i++) {
        let q = i / 10
        pipe(
          seq(10, (t) => {
            let h = (t * 2 - 1) * sqrt(0.81 - q * q)
            return pt(-2.348 - 0.034 * sqrt(1 - (h * h + q * q) / 0.82), r * h, r * q)
          }),
          0.0013,
          lens,
        )
      }
    }
    box([-2.269, 0.273, s * 0.577], [0.072, 0.122, 0.32], black, 0.03)
    box([-2.302, 0.276, s * 0.577], [0.031, 0.085, 0.271], chrome, 0.013)
    box([-2.319, 0.276, s * 0.577], [0.022, 0.069, 0.252], amber, 0.009)
    for (let j = -10; j <= 10; j++) box([-2.331, 0.276, s * 0.577 + j * 0.011], [0.004, 0.063, 0.003], amber)
    box([-2.287, 0.368, s * 0.561], [0.123, 0.057, 0.531], chrome, 0.028)
    box([-2.349, 0.365, s * 0.561], [0.011, 0.022, 0.465], rubber, 0.005)
    rod([-2.281, 0.367, s * 0.802], [-2.094, 0.367, s * 0.841], 0.026, chrome)
    for (let i = 0; i < 4; i++)
      box([-2.302, 0.149, s * (0.482 + i * 0.077)], [0.142, 0.076, 0.013], black, 0.005)
  }
  // Wrap the air dam around both front corners
  for (const s of sides) {
    grid(26, 16, paint, (u, v) => {
      const d = 0.13 + 0.228 * v
      const x = -2.324 + 0.162 * (1 - cos((u * PI) / 2)) + 0.042 * v
      return [x, d, s * (0.698 + 0.117 * sin((u * PI) / 2) - 0.007 * v)]
    })
    grid(28, 1, paint, (u, v) => [
      -2.282 + 0.162 * (1 - cos((u * PI) / 2)),
      0.358,
      s * (0.611 + (0.08 + 0.117 * sin((u * PI) / 2)) * v),
    ])
    grid(4, 4, paint, (u, v) => [-2.324 + 0.089 * u + 0.042 * v, 0.13 + 0.228 * v, s * (0.698 - 0.007 * v)])
    box([-2.262, 0.232, s * 0.406], [0.131, 0.216, 0.042], paint, 0.019)
  }
  box([-2.269, 0.265, 0], [0.084, 0.196, 0.802], black, 0.039)
  for (let i = -3; i <= 3; i++) box([-2.314, 0.265 + 0.022 * i, 0], [0.013, 0.007, 0.754], dark)
  box([-2.269, 0.142, 0], [0.157, 0.062, 1.57], paint, 0.03)
  box([-2.262, 0.105, 0], [0.289, 0.029, 1.675], black, 0.014)
  box([-2.401, 0.104, 0], [0.012, 0.009, 1.602], gold, 0.004)
  cyl([-2.334, 0.541, 0], 0.065, 0.022, gold, 'x', 6)
  cyl([-2.346, 0.541, 0], 0.056, 0.005, black, 'x', 6)
  label('A', 0.064, stripe, (u, v) => [-2.35, 0.545 + v, u])
  section('Tail and exhaust')
  box([2.188, 0.622, 0], [0.065, 0.306, 1.604], chrome, 0.032)
  box([2.2, 0.622, 0], [0.063, 0.288, 1.585], black, 0.031)
  for (const s of sides) {
    for (const [j, z] of [0.382, 0.545, 0.708].entries()) {
      const p = (x) => [x, 0.623, z * s]
      cyl(p(2.231), 0.079, 0.041, chrome, 'x')
      cyl(p(2.252), 0.071, 0.015, rubber, 'x')
      cyl(p(2.264), 0.064, 0.022, j === 2 ? amber : red, 'x')
      for (let i = 0; i < 6; i++) ring(p(2.276), 0.011 + i * 0.009, 0.002, j === 2 ? amber : red, 'x', 48)
      cyl(p(2.277), 0.016, 0.005, j === 0 ? cream : red, 'x')
    }
    for (const x of [0.508, 0.652]) {
      cyl([2.182, 0.226, s * x], 0.062, 0.228, chrome, 'x', 48)
      cyl([2.297, 0.226, s * x], 0.053, 0.004, voids, 'x')
      ring([2.3, 0.226, s * x], 0.056, 0.005, alloy, 'x')
    }
    rod([2.208, 0.425, s * 0.806], [1.971, 0.425, s * 0.86], 0.032, chrome)
  }
  box([2.229, 0.425, 0], [0.132, 0.073, 1.686], chrome, 0.036)
  box([2.295, 0.424, 0], [0.022, 0.033, 1.62], rubber, 0.01)
  box([2.198, 0.273, 0], [0.056, 0.174, 0.445], black, 0.017)
  box([2.228, 0.273, 0], [0.009, 0.142, 0.414], cream, 0.004)
  label('NOSA  72', 0.066, black, (u, v) => [2.234, 0.273 + v, -u])
  for (let i = 0; i < 5; i++)
    label('ASTRA'[i], 0.064, cream, (u, v) => [2.236, 0.631 + v, (2 - i) * 0.099 - u])
  grid(68, 14, paint, (u, v) => {
    const z = 0.828 * (2 * u - 1),
      x = 2.001 + 0.219 * v
    return [x, deck(x, z) + (0.075 * v * v + 0.006 * v) * sin(PI * u) ** 0.45, z]
  })
  grid(68, 2, paint, (u, v) => {
    const z = 0.828 * (2 * u - 1)
    return [2.22 - 0.04 * v, deck(2.18, z) + 0.081 * (1 - v) * sin(PI * u) ** 0.45 - 0.009 * v, z]
  })
  for (const s of sides) {
    const f = (x, z) => [x, deck(x, z), z * s]
    pipe(
      seq(36, (t) => f(1.69 + 0.32 * t, 0.623)),
      0.003,
      black,
    )
  }
  const cap = [1.831, 0.765, 0.892]
  cyl(cap, 0.077, 0.022, chrome)
  cyl([1.831, 0.765, 0.906], 0.065, 0.011, dark)
  cyl([1.831, 0.765, 0.914], 0.052, 0.011, alloy)
  box([1.831, 0.765, 0.923], [0.085, 0.018, 0.013], chrome, 0.006)
  for (let j = 0; j < 8; j++)
    cyl(
      [1.831 + 0.059 * cos((j * PI) / 4), 0.765 + 0.059 * sin((j * PI) / 4), 0.915],
      0.004,
      0.008,
      chrome,
      'z',
      6,
    )
  // A single local wheel assembly, instanced at each corner.
  section('Front left wheel')
  const wheel = group
  const polar = (a, r, z) => [r * cos(a), r * sin(a), z]
  function lathe(profile, m, n = 112) {
    for (let j = 1; j < profile.length; j++) {
      grid(n, 1, m, (u, v) => polar(u * tau, ...profile[j - 1 + v]))
    }
  }
  lathe(
    [
      [0.221, -0.127],
      [0.274, -0.134],
      [0.308, -0.125],
      [0.332, -0.11],
      [0.339, -0.095],
      [0.339, 0.095],
      [0.332, 0.11],
      [0.312, 0.124],
      [0.286, 0.132],
      [0.254, 0.133],
      [0.232, 0.129],
      [0.221, 0.12],
    ],
    rubber,
  )
  for (const r of [0.241, 0.245, 0.305, 0.308])
    ring([0, 0, r < 0.25 ? 0.132 : 0.127], r, 0.0016, tire, 'z', 100, 5)
  for (let j = 0; j < 74; j++)
    for (let k = -2; k <= 2; k++) {
      const a = (j * tau) / 74 + abs(k) * 0.019
      const p = (u, v, h) =>
        polar(
          a + u * 0.075 + (k > 0 ? 0.019 : -0.019) * v,
          0.339 + h * (0.006 - (abs(k) === 2 ? 0.004 : 0)),
          k * 0.042 + (v - 0.5) * 0.037,
        )
      grid(2, 1, tire, (u, v) => p(u, v, 1))
      for (const q of [0, 1]) {
        grid(1, 1, tire, (u, v) => p(q, u, v))
        grid(2, 1, tire, (u, v) => p(u, q, v))
      }
    }
  for (let i = 0; i < 4; i++) {
    let text = ['A S T R A', '255 / 40', 'S P O R T', 'R 18'][i]
    label(
      text,
      i % 2 ? 0.016 : 0.028,
      mat('Raised type ' + i, i % 2 ? 0x555555 : 0xbdb6a2, 0, 0.65),
      (u, v) => polar((PI * (i + 1)) / 2 - u / 0.277, 0.276 + v, 0.134),
    )
  }
  lathe(
    [
      [0.228, -0.117],
      [0.228, 0.131],
      [0.225, 0.139],
      [0.214, 0.139],
      [0.211, 0.132],
      [0.211, 0.11],
      [0.205, 0.098],
      [0.202, 0.093],
    ],
    chrome,
  )
  lathe(
    [
      [0.202, 0.093],
      [0.201, -0.11],
      [0.228, -0.117],
    ],
    dark,
  )
  ring([0, 0, 0.095], 0.2, 0.007, gold, 'z', 96)
  cyl([0, 0, 0.028], 0.18, 0.027, alloy, 'z', 96)
  cyl([0, 0, 0.048], 0.095, 0.029, dark, 'z', 64)
  for (let j = 0; j < 36; j++) {
    for (let k = 0; k < 3; k++)
      cyl(polar((tau * j) / 36 + k * 0.038, 0.132 + k * 0.018, 0.042), 0.0045, 0.0018, dark, 'z', 8)
    cyl(polar((tau * j) / 36, 0.209, 0.113), 0.004, 0.005, black, 'z', 6)
    cyl(polar((tau * j) / 36, 0.209, 0.116), 0.0027, 0.003, chrome, 'z', 6)
  }
  box([0.149, 0, 0.055], [0.067, 0.154, 0.069], red, 0.023)
  box([0.144, 0, 0.09], [0.033, 0.106, 0.01], red, 0.005)
  label('GT', 0.018, cream, (u, v) => [0.144 - v, u, 0.096])
  function spoke(a, r0, r1, z0, z1, w0, w1, sweep) {
    const a0 = polar(a, r0, z0),
      a1 = polar(a + sweep, r1, z1)
    const p = (u, v, h) => [
      mix(a0[0], a1[0], u) - v * mix(w0, w1, u) * sin(a),
      mix(a0[1], a1[1], u) + v * mix(w0, w1, u) * cos(a),
      mix(z0, z1, u) + h,
    ]
    const section = [
      [-1, -0.022],
      [-1, -0.004],
      [-0.73, 0],
      [0.73, 0],
      [1, -0.004],
      [1, -0.022],
      [-1, -0.022],
    ]
    for (let j = 0; j < 6; j++) grid(1, 1, gold, (u, v) => p(u, ...section[j + v]))
  }
  for (let j = 0; j < 10; j++) {
    let a = (tau * j) / 10
    spoke(a, 0.047, 0.124, 0.104, 0.131, 0.019, 0.014, 0)
    for (let s of sides) spoke(a, 0.115, 0.205, 0.13, 0.111, 0.013, 0.008, s * 0.181)
  }
  cyl([0, 0, 0.088], 0.068, 0.035, gold, 'z', 60)
  for (let j = 0; j < 5; j++) {
    const p = (z) => polar((tau * j) / 5 + PI / 10, 0.047, z)
    cyl(p(0.107), 0.012, 0.005, dark)
    cyl(p(0.113), 0.008, 0.013, chrome, 'z', 6)
  }
  cyl([0, 0, 0.108], 0.032, 0.016, chrome)
  cyl([0, 0, 0.117], 0.028, 0.007, black)
  label('A', 0.03, stripe, (u, v) => [u, v, 0.121])
  section('Cabin')
  box([-0.099, 0.286, 0], [0.828, 0.061, 1.373], voids, 0.026)
  for (const s of sides) {
    box([0.006, 0.316, s * 0.369], [0.631, 0.018, 0.499], rubber, 0.007)
    for (let k = 0; k < 10; k++) box([-0.134, 0.326, s * (0.22 + 0.032 * k)], [0.253, 0.006, 0.012], black)
  }
  box([0.286, 0.252, 0], [2.23, 0.095, 1.516], rubber, 0.036)
  box([1.29, 0.559, 0], [0.799, 0.581, 1.417], black, 0.062)
  box([-0.636, 0.56, 0], [0.232, 0.546, 1.464], black, 0.053)
  for (const s of sides) {
    const z = 0.372 * s
    box([0.21, 0.42, z], [0.576, 0.161, 0.542], leather, 0.08)
    box([0.491, 0.707, z], [0.148, 0.69, 0.516], leather, 0.074, [0, 0, -0.177])
    for (let j = -4; j <= 4; j++) {
      box([0.158, 0.499, z + 0.038 * j], [0.411, 0.043, 0.036], tan, 0.016)
      box([0.412, 0.741, z + 0.038 * j], [0.043, 0.484, 0.036], tan, 0.017, [0, 0, -0.177])
    }
    for (const k of sides) {
      oval([0.181, 0.489, z + 0.204 * k], [0.267, 0.088, 0.071], leather)
      oval([0.426, 0.732, z + 0.204 * k], [0.082, 0.3, 0.067], leather, 28, [0, 0, -0.177])
      rod([0.54, 1.01, z + 0.084 * k], [0.563, 1.156, z + 0.084 * k], 0.009, chrome)
      pipe(
        seq(18, (t) => [0.329 + 0.089 * t, 0.552 + 0.394 * t, z + 0.168 * k]),
        0.002,
        stripe,
      )
    }
    box([0.577, 1.103, z], [0.141, 0.165, 0.301], tan, 0.06, [0, 0, -0.115])
    box([-0.01, 0.548, s * 0.751], [1.774, 0.529, 0.081], black, 0.03)
    box([0.059, 0.596, s * 0.705], [1.082, 0.205, 0.034], leather, 0.016)
    box([0.128, 0.561, s * 0.67], [0.454, 0.06, 0.091], black, 0.029)
    box([-0.122, 0.673, s * 0.679], [0.127, 0.018, 0.042], chrome, 0.009)
    box([0.756, 0.529, z], [0.31, 0.184, 0.589], leather, 0.058)
    box([0.945, 0.671, z], [0.122, 0.364, 0.592], leather, 0.048, [0, 0, -0.32])
  }
  box([-0.516, 0.75, 0], [0.342, 0.233, 1.417], black, 0.065)
  box([-0.343, 0.738, 0], [0.021, 0.153, 1.367], leather, 0.01)
  box([-0.328, 0.684, 0], [0.015, 0.008, 1.36], chrome)
  box([-0.416, 0.831, 0.368], [0.235, 0.093, 0.425], rubber, 0.045)
  for (const [i, z] of [0.293, 0.443, -0.102, 0, 0.102].entries()) {
    const r = i < 2 ? 0.069 : 0.042,
      y = i < 2 ? 0.766 : 0.754
    cyl([-0.318, y, z], r, 0.039, chrome, 'x')
    cyl([-0.295, y, z], r * 0.917, 0.01, black, 'x')
    for (let k = 0; k < 31; k++) {
      let a = PI * (0.77 + (1.46 * k) / 30)
      rod(
        [-0.288, y + r * 0.814 * sin(a), z + r * 0.814 * cos(a)],
        [-0.288, y + r * (k % 3 ? 0.748 : 0.63) * sin(a), z + r * (k % 3 ? 0.748 : 0.63) * cos(a)],
        0.0014,
        cream,
        6,
      )
    }
    rod([-0.284, y, z], [-0.284, y + r * 0.73 * sin(i + 2.1), z + r * 0.73 * cos(i + 2.1)], 0.002, red)
    ring([-0.289, y, z], r * 0.944, 0.0028, chrome, 'x', 48)
    if (i < 2)
      for (let k = 0; k <= 6; k++) {
        let a = PI * (0.77 + (1.46 * k) / 6)
        label(String(i ? k : k * 40), 0.008, cream, (u, v) => [
          -0.286,
          y + 0.035 * sin(a) + v,
          z + 0.035 * cos(a) - u,
        ])
      }
    label(['KM/H', 'RPM', 'OIL', 'TEMP', 'FUEL'][i], 0.006, cream, (u, v) => [-0.286, y - 0.014 + v, z - u])
    cyl([-0.28, y, z], 0.007, 0.008, chrome, 'x')
  }
  box([-0.323, 0.744, -0.425], [0.026, 0.111, 0.401], dark, 0.009)
  box([-0.307, 0.744, -0.425], [0.014, 0.098, 0.387], leather, 0.006)
  box([-0.295, 0.766, -0.425], [0.01, 0.015, 0.082], chrome, 0.003)
  label('ASTRA', 0.022, stripe, (u, v) => [-0.291, 0.724 + v, -0.425 - u], 0.22)
  for (const s of sides) {
    box([-0.32, 0.752, 0.588 * s], [0.049, 0.073, 0.089], rubber, 0.019)
    for (let j = -2; j <= 2; j++) box([-0.294, 0.752 + j * 0.012, 0.588 * s], [0.012, 0.004, 0.077], dark)
  }
  for (let j = 0; j < 3; j++) {
    let z = 0.258 + j * 0.118
    rod([-0.521, 0.498, z], [-0.405, 0.349, z], 0.008, alloy)
    box([-0.405, 0.349, z], [0.022, 0.09, 0.066], alloy, 0.009, [0, 0, 0.311])
    for (let k = -2; k <= 2; k++)
      box([-0.388 - 0.005 * k, 0.35 + 0.016 * k, z], [0.009, 0.009, 0.056], rubber)
  }
  const hub = [-0.115, 0.754, 0.368]
  rod([-0.35, 0.644, 0.368], hub, 0.039, black)
  ring(hub, 0.165, 0.014, leather, [0, PI / 2, -0.341], 80, 12)
  for (const a of [0, PI, 1.5 * PI]) {
    const p = (r) => [hub[0] - 0.335 * r * sin(a), hub[1] + 0.942 * r * sin(a), hub[2] + r * cos(a)]
    rod(hub, p(0.161), 0.015, alloy)
    for (const r of [0.07, 0.099, 0.128]) {
      const [x, y, z] = p(r)
      cyl([x + 0.015, y, z], 0.006, 0.005, dark, 'x', 10)
    }
  }
  cyl(hub, 0.052, 0.069, black, 'x')
  cyl([-0.078, 0.754, 0.368], 0.031, 0.008, gold, 'x')
  label('A', 0.033, black, (u, v) => [-0.073, 0.754 + v, 0.368 - u])
  box([0.02, 0.397, 0], [1.03, 0.201, 0.208], black, 0.048)
  box([-0.025, 0.497, 0], [0.326, 0.024, 0.176], alloy, 0.012)
  for (let i = 0; i < 5; i++) cyl([-0.043, 0.523 + i * 0.012, 0], 0.067 - 0.009 * i, 0.02, rubber, 'y')
  rod([-0.044, 0.554, 0], [0.007, 0.691, 0], 0.012, chrome)
  oval([0.007, 0.69, 0], [0.036, 0.038, 0.036], leather)
  cyl([0.007, 0.723, 0], 0.019, 0.007, black, 'y')
  label('1 3 5', 0.006, cream, (u, v) => [0.001 - v, 0.727, -u])
  label('2 4 R', 0.006, cream, (u, v) => [0.013 - v, 0.727, -u])
  box([-0.321, 0.58, 0], [0.14, 0.248, 0.251], dark, 0.029, [0, 0, -0.127])
  for (let i = -2; i <= 2; i++) {
    cyl([-0.242, 0.606, i * 0.042], 0.012, 0.034, chrome, 'x')
    cyl([-0.221, 0.606, i * 0.042], 0.009, 0.01, black, 'x')
    box([-0.215, 0.61, i * 0.042], [0.002, 0.006, 0.002], cream)
  }
  box([-0.233, 0.551, 0], [0.016, 0.059, 0.204], chrome, 0.006)
  box([-0.221, 0.551, 0], [0.012, 0.052, 0.197], black, 0.004)
  for (let j = 0; j < 21; j++)
    box([-0.214, 0.558, (j - 10) * 0.006], [0.002, j % 5 ? 0.006 : 0.012, 0.001], stripe)
  label('F M   9 2 . 5', 0.012, amber, (u, v) => [-0.213, 0.541 + v, -u])
  for (const s of sides) cyl([-0.211, 0.552, s * 0.079], 0.014, 0.024, alloy, 'x')
  rod([-0.093, 1.292, 0], [-0.075, 1.183, 0], 0.009, black)
  box([-0.074, 1.183, 0], [0.033, 0.071, 0.249], black, 0.016)
  box([-0.056, 1.183, 0], [0.006, 0.055, 0.225], alloy)
  for (const [assembly, data] of groupData) {
    for (const [finish, parts] of data) {
      const geometry = mergeGeometries(parts)
      // Supply a stable normal at collapsed poles of parametric surfaces.
      const normals = geometry.getAttribute('normal')
      const n = V()
      for (let i = 0; i < normals.count; i++) {
        n.fromBufferAttribute(normals, i)
        if (n.lengthSq() < 1e-10) normals.setXYZ(i, 0, 1, 0)
      }
      const mesh = new T.Mesh(geometry, finish)
      mesh.name = assembly.name + ' · ' + finish.name
      assembly.add(mesh)
    }
  }
  for (const a of axles)
    for (const s of sides) {
      const part = a < 0 && s === 1 ? wheel : wheel.clone()
      part.name = (a < 0 ? 'Front' : 'Rear') + (s === 1 ? ' left' : ' right') + ' wheel'
      part.position.set(a, 0.345, s * (a < 0 ? 0.807 : 0.822))
      part.rotation.y = s > 0 ? 0 : PI
      if (part !== wheel) root.add(part)
    }
  return { root, paint, glass, lamp, red, amber }
}
