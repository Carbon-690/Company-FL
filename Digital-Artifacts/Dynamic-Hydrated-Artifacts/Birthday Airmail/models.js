/* Birthday Airmail. All toy parts are local geometry. One texture per enamel colour,
   no environment downloads or offscreen lighting passes. */
function makeToys(canvas) {
  const T = THREE,
    pi = Math.PI,
    tau = pi * 2,
    V = (...p) => new T.Vector3(...p)
  const params = { alpha: true, antialias: true, powerPreference: 'low-power' }
  const context = canvas.getContext('webgl2', params)
  if (!context) throw Error('Showing the pre-rendered toys')
  const renderer = new T.WebGLRenderer({ canvas, context, ...params })
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-5, 5, 4.25, -4.25, 0.1, 70)
  camera.position.z = 30
  const caps = {},
    geometry = {}
  const cream = '#fff7e1',
    white = '#fffefa',
    red = '#f52758',
    rose = '#ff527b',
    pink = '#ff9db4',
    peach = '#ffc296',
    gold = '#ffb431',
    honey = '#d9812e',
    blue = '#56cce8',
    ink = '#44213c',
    cocoa = '#80352c'
  const texture = (c) => {
    let t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  }
  // A softbox, warm ground bounce and back lights reflected in the vinyl.
  function vinyl(hex, finish = 1) {
    if (typeof hex !== 'string') return hex
    const key = hex + finish
    if (caps[key]) return caps[key]
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d'),
      p = ctx.createImageData(128, 128)
    const rgb = hex
      .slice(1)
      .match(/../g)
      .map((n) => parseInt(n, 16))
    const spot = (x, y, a, b, w, h) => Math.exp(-(((x - a) / w) ** 2 + ((y - b) / h) ** 2))
    for (let j = 0; j < 128; j++)
      for (let i = 0; i < 128; i++) {
        let x = (i - 63.5) / 63.5,
          y = (63.5 - j) / 63.5,
          z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
        const light = Math.max(0, 0.45 * z - 0.5 * x + 0.74 * y),
          rim = (1 - z) ** 2
        const v = 0.74 + 0.3 * light + 0.13 * y
        let shine =
          (0.32 * spot(x, y, -0.36, 0.55, 0.35, 0.23) +
            0.34 * spot(x, y, -0.43, 0.56, 0.23, 0.078) +
            0.4 * spot(x, y, 0.78, 0.37, 0.076, 0.31) +
            0.17 * spot(x, y, -0.68, -0.48, 0.16, 0.062)) *
          finish
        for (let k = 0; k < 3; k++) {
          const base = rgb[k] * (v + [0.055, 0.003, 0.039][k])
          const bounce = (1 - light) * [13, -7, 6][k] + Math.max(0, -y) ** 4 * [38, 26, 22][k]
          let l = base + bounce
          l += (255 - l) * Math.min(0.93, shine + rim * 0.35 + 0.16 * light ** 4)
          p.data[(j * 128 + i) * 4 + k] = l
        }
        p.data[(j * 128 + i) * 4 + 3] = 255
      }
    ctx.putImageData(p, 0, 0)
    return (caps[key] = new T.MeshMatcapMaterial({ matcap: texture(c) }))
  }
  const cached = (id, fn) => geometry[id] || (geometry[id] = fn())
  function at(parent, o, x = 0, y = 0, z = 0) {
    o.position.set(x, y, z)
    parent.add(o)
    return o
  }
  const group = (parent, ...p) => at(parent, new T.Group(), ...p)
  const mesh = (parent, geo, m, ...p) => at(parent, new T.Mesh(geo, vinyl(m)), ...p)
  function ball(parent, m, x, y, z, a, b = a, c = a, n = 28) {
    const size = Math.max(a, b, c)
    n = Math.min(n, size < 0.08 ? 8 : size < 0.16 ? 12 : size < 0.285 ? 15 : size < 0.54 ? 20 : 44)
    const o = mesh(
      parent,
      cached('ball' + n, () => new T.SphereGeometry(1, n, Math.round(n * 0.66))),
      m,
      x,
      y,
      z,
    )
    o.scale.set(a, b, c)
    return o
  }
  const box = (p, m, x, y, z, w, h, d, r = 0.1) =>
    mesh(
      p,
      cached(
        'box' + [w, h, d, r],
        () => new T.RoundedBoxGeometry(w, h, d, r < 0.03 ? 1 : r < 0.08 ? 2 : 3, r),
      ),
      m,
      x,
      y,
      z,
    )
  const ring = (p, m, x, y, z, r, t) =>
    mesh(
      p,
      cached('ring' + [r, t], () => new T.TorusGeometry(r, t, r < 0.8 ? 8 : 10, r < 0.8 ? 32 : 56)),
      m,
      x,
      y,
      z,
    )
  function cyl(p, m, x, y, z, r, h, b = r, n = 56) {
    return mesh(
      p,
      cached('cyl' + [r, h, b, n], () => new T.CylinderGeometry(r, b, h, n)),
      m,
      x,
      y,
      z,
    )
  }
  function line(p, m, r, points) {
    const path = new T.CatmullRomCurve3(points.map((a) => V(...a)))
    return mesh(p, new T.TubeGeometry(path, Math.max(10, points.length * 1.5), r, 6), m)
  }
  function lathe(p, m, x, y, z, points) {
    let curve = new T.CatmullRomCurve3(points.map(([a, b]) => V(a, b, 0)))
    const radius = Math.max(...points.map(([r]) => r))
    const pts = curve
      .getPoints(points.length * (radius < 0.5 ? 2 : 3))
      .map((t) => new T.Vector2(Math.max(0, t.x), t.y))
    return mesh(p, new T.LatheGeometry(pts, radius < 0.5 ? 20 : radius < 2 ? 44 : 64), m, x, y, z)
  }
  function badge(p, m, x, y, z, r, type = 'star') {
    const geo = cached(type, () => {
      const s = new T.Shape()
      if (type === 'star') {
        for (let i = 0; i < 10; i++) {
          const a = (i * pi) / 5,
            b = i % 2 ? 0.51 : 0.86
          s[i ? 'lineTo' : 'moveTo'](b * Math.sin(a), b * Math.cos(a))
        }
      } else if (type === 'ear') {
        s.moveTo(-0.83, -0.5)
        s.bezierCurveTo(-0.86, -0.14, -0.54, 0.91, -0.3, 0.94)
        s.bezierCurveTo(-0.06, 1, 0.77, 0.23, 0.83, -0.42)
      } else {
        s.moveTo(0, -0.78)
        s.bezierCurveTo(-1.77, 0.18, -0.6, 1.4, 0, 0.61)
        s.bezierCurveTo(0.6, 1.4, 1.77, 0.18, 0, -0.78)
      }
      s.closePath()
      const g = new T.ExtrudeGeometry(s, {
        depth: 0.13,
        bevelSegments: 3,
        bevelSize: 0.132,
        bevelThickness: 0.17,
        curveSegments: 10,
      })
      g.center()
      return g
    })
    const o = mesh(p, geo, m, x, y, z)
    o.scale.setScalar(r)
    return o
  }
  // Flatten only fixed parts. Keep hinges, paws, propeller, candles and slice independent.
  function bake(root, skip = []) {
    root.updateWorldMatrix(true, true)
    const inv = root.matrixWorld.clone().invert(),
      sets = new Map()
    function visit(o) {
      if (skip.includes(o)) return
      if (o.isMesh) {
        if (!sets.has(o.material)) sets.set(o.material, [])
        sets.get(o.material).push(o)
      } else o.children.forEach(visit)
    }
    visit(root)
    for (const [material, objects] of sets) {
      if (objects.length < 2) continue
      const list = objects.map((o) => {
        const g = o.geometry.clone()
        // Share vertices along the rings of the sphere and lathe meshes.
        if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
        g.applyMatrix4(o.matrixWorld.clone().premultiply(inv))
        o.removeFromParent()
        return g
      })
      mesh(root, T.mergeGeometries(list), material)
    }
  }
  function glow(p, x, y, z, r, color = '#ffe4a1', strength = 1) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d'),
      g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.3, '#ffffff80')
    g.addColorStop(1, '#ffffff00')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    const sp = at(
      p,
      new T.Sprite(
        new T.SpriteMaterial({
          map: texture(c),
          color,
          opacity: strength,
          transparent: true,
          depthWrite: false,
        }),
      ),
      x,
      y,
      z,
    )
    sp.scale.set(r, r, 1)
    return sp
  }
  function pilot(plane) {
    const kitty = group(plane, 0, 1.74, -0.22),
      eyes = []
    const milk = vinyl('#fff7eb', 0.36),
      dark = vinyl('#331825', 1.45)
    ball(kitty, milk, 0, 0, 0, 1.23, 1.026, 1, 48)
    for (let i of [-1, 1]) {
      const ear = group(kitty, i * 0.796, 0.67, 0)
      ear.scale.x = -i
      ear.rotation.z = -i * 0.11
      badge(ear, milk, 0, 0, 0, 0.55, 'ear').scale.z = 1.58
      badge(ear, pink, -0.05, 0.045, 0.267, 0.355, 'ear')
      const cheek = group(kitty, 0.77 * i, -0.263, 0.75)
      cheek.rotation.y = i * 0.51
      ball(cheek, vinyl('#ff92a4', 0.4), 0, 0, 0, 0.204, 0.112, 0.048)
      const e = group(kitty, i * 0.486, -0.096, 0.923)
      e.rotation.y = i * 0.24
      eyes.push(e)
      ball(e, dark, 0, 0, 0, 0.126, 0.166, 0.078)
      ball(e, '#ffffff', -0.036, 0.062, 0.069, 0.04, 0.04, 0.019, 16)
      ball(e, white, 0.044, -0.058, 0.069, 0.017, 0.016, 0.01, 12)
      line(kitty, ink, 0.024, [
        [0, -0.254, 0.983],
        [i * 0.06, -0.315, 0.964],
        [i * 0.132, -0.313, 0.953],
        [i * 0.18, -0.257, 0.96],
      ])
      for (let j = 0; j < 2; j++) {
        const whisk = group(kitty, i * 1.03, -0.16 - j * 0.13, 0.48)
        whisk.rotation.z = i * (0.13 - 0.35 * j)
        ball(whisk, '#ad625e', 0.124 * i, 0, 0, 0.15, 0.018, 0.022, 16)
      }
    }
    ball(kitty, '#8c3c40', 0, -0.212, 0.99, 0.082, 0.057, 0.061)
    const specs = group(kitty, 0, 0.693, 0.54)
    specs.rotation.x = -0.48
    specs.rotation.z = -0.11
    for (let i of [-1, 1]) {
      const g = group(specs, i * 0.445, 0, 0.03)
      g.rotation.y = i * 0.3
      box(g, honey, i * 0.475, 0.032, -0.25, 0.25, 0.2, 0.8, 0.068).rotation.y = -i * 0.52
      ring(g, honey, 0, 0, 0.025, 0.367, 0.109)
      ring(g, gold, 0, 0, 0.118, 0.371, 0.084)
      ball(g, vinyl('#34adcf', 1.7), 0, 0, 0.133, 0.333, 0.333, 0.092)
      ring(g, cream, 0, 0, 0.148, 0.294, 0.02)
      ball(g, white, -0.102, 0.114, 0.22, 0.111, 0.04, 0.019).rotation.z = 0.58
    }
    ball(specs, gold, 0, 0.03, 0.18, 0.123, 0.078, 0.069)
    ball(plane, cream, 0, 0.86, -0.29, 0.767, 0.643, 0.59)
    ball(plane, red, 0, 0.935, -0.18, 0.915, 0.234, 0.876)
    ball(plane, rose, 0.834, 0.973, -0.47, 0.224, 0.229, 0.26)
    // Two articulated scarf tails tumble in the slipstream.
    let tails = []
    for (let j = 0; j < 2; j++) {
      const a = group(plane, 0.91, 1.03, -0.53)
      tails.push(a)
      let parent = a
      for (let k = 0; k < 10; k++) {
        const joint = group(parent, k ? 0.218 : 0, 0, 0)
        box(joint, k === 7 ? cream : j ? red : rose, 0.106, 0, 0, 0.292, 0.255 - j * 0.053, 0.093, 0.043)
        parent = joint
      }
    }
    ball(plane, milk, -0.695, 0.926, 0.489, 0.233, 0.245, 0.23)
    const arm = group(plane, 0.853, 0.827, 0.24)
    ball(arm, milk, 0.22, 0.206, 0.076, 0.221, 0.433, 0.196).rotation.z = -0.68
    ball(arm, milk, 0.455, 0.534, 0.083, 0.302, 0.284, 0.215)
    for (let i = -1; i <= 1; i++) {
      const a = 0.536 + (1 - Math.abs(i)) * 0.069
      ball(arm, milk, 0.455 + 0.176 * i, a + 0.151, 0.113, 0.129, 0.151, 0.125, 18)
      ball(arm, pink, 0.455 + 0.162 * i, a + 0.106, 0.252, 0.051, 0.065, 0.026, 16)
    }
    ball(arm, rose, 0.458, 0.452, 0.286, 0.114, 0.077, 0.022, 18)
    bake(kitty, eyes)
    bake(arm)
    eyes.forEach((e) => bake(e))
    return { arm, kitty, eyes, tails }
  }
  function airplane() {
    const root = group(scene),
      plane = group(root, 0, 0),
      prop = group(plane, 0, 0, 1.989)
    const length = [
      [0.02, -4],
      [0.152, -3.91],
      [0.258, -3.53],
      [0.47, -2.35],
      [0.875, -0.95],
      [0.98, 0.15],
      [0.93, 0.93],
      [0.88, 1.26],
      [0.02, 1.26],
    ]
    lathe(plane, rose, 0, 0, 0, length).rotation.x = pi / 2
    for (let i of [-1, 1]) {
      const side = group(plane)
      side.scale.x = i
      box(side, rose, 2.38, -0.225, 0.18, 4.635, 0.272, 1.39, 0.136)
      box(side, cream, 3.92, -0.225, 0.18, 0.368, 0.291, 1.407, 0.063)
      box(side, cream, 3.53, -0.225, 0.18, 0.114, 0.291, 1.409, 0.04)
      ball(side, red, 4.57, -0.194, 0.18, 0.308, 0.198, 0.709)
      ball(side, cream, 4.68, -0.14, 0.81, 0.074, 0.066, 0.097)
      box(side, rose, 0.789, 0.114, -3.426, 1.86, 0.165, 0.776, 0.083)
      line(side, gold, 0.074, [
        [0.453, -0.52, 0.76],
        [0.873, -1.178, 0.88],
      ])
      line(side, honey, 0.067, [
        [0.453, -0.52, -0.465],
        [0.873, -1.178, 0.88],
      ])
      const wheel = group(side, 0.88, -1.155, 0.88)
      wheel.rotation.y = pi / 2
      ring(wheel, ink, 0, 0, 0, 0.242, 0.123)
      ball(wheel, gold, 0, 0, 0, 0.216, 0.216, 0.126)
      ball(wheel, cream, 0, 0, 0.116, 0.094, 0.094, 0.037)
      const stripe = [
        [0.26, 0.026, -3.5],
        [0.52, 0.075, -2.23],
        [0.86, 0.128, -0.98],
        [0.971, 0.154, 0.29],
        [0.91, 0.171, 0.992],
      ]
      line(side, cream, 0.06, stripe)
      const stamp = group(side, 0.955, 0.185, 0.02)
      stamp.rotation.y = pi / 2
      stamp.rotation.x = 0.03
      ball(stamp, cream, 0, 0, 0, 0.324, 0.324, 0.065)
      badge(stamp, gold, 0, 0, 0.08, 0.236)
    }
    ball(plane, red, 0, 0.478, -3.36, 0.175, 0.844, 0.449).rotation.x = -0.32
    ball(plane, cream, 0.081, 0.747, -3.39, 0.129, 0.165, 0.16)
    ring(plane, red, 0, 0, 1.021, 0.947, 0.062)
    lathe(plane, cream, 0, 0, 0, [
      [0, 1.023],
      [0.953, 1.035],
      [0.985, 1.13],
      [0.981, 1.33],
      [0.91, 1.448],
      [0.12, 1.45],
    ]).rotation.x = pi / 2
    ball(plane, red, 0, 0, 1.36, 0.928, 0.928, 0.543)
    ring(plane, gold, 0, 0, 1.47, 0.905, 0.04)
    for (let j = 0; j < 10; j++)
      ball(
        plane,
        honey,
        0.802 * Math.sin((j * tau) / 10),
        0.802 * Math.cos((j * tau) / 10),
        1.618,
        0.037,
        0.037,
        0.031,
        12,
      )
    ring(plane, honey, 0, 0, 1.83, 0.312, 0.07)
    for (let i = 0; i < 3; i++) {
      const a = group(prop)
      a.rotation.z = (i * tau) / 3
      ball(a, cream, 0, 0.727, 0, 0.181, 0.685, 0.072)
      ball(a, gold, 0, 1.233, 0.009, 0.129, 0.193, 0.066)
    }
    ball(prop, gold, 0, 0, 0.063, 0.294, 0.294, 0.267)
    ball(prop, '#fff390', 0, 0, 0.313, 0.105, 0.105, 0.046)
    const { arm, kitty, eyes, tails } = pilot(plane)
    bake(prop)
    bake(plane, [prop, arm, kitty, ...tails])
    return { root, plane, prop, arm, kitty, eyes, tails }
  }
  const air = airplane()
  function fly(t, mx, my, still) {
    const { plane, prop, arm, kitty, eyes, tails } = air
    const sin = Math.sin
    plane.rotation.set(
      0.215 + 0.04 * my,
      -0.621 + 0.047 * sin(t * 0.86) + mx * 0.119,
      0.088 + 0.044 * sin(t * 1.23),
    )
    plane.position.set(-0.011, 0.746 + 0.087 * sin(t * 2.14), 0)
    kitty.rotation.set(
      -0.161 + 0.042 * my + 0.029 * sin(t * 2),
      0.46 + 0.117 * mx,
      -0.069 + 0.049 * sin(t * 1.7),
    )
    prop.rotation.z = 0.261 - t * 4.87
    arm.rotation.z = -0.08 + 0.204 * sin(t * 6) * Math.max(0, sin(t * 1.55)) - 0.08
    for (let e of eyes)
      e.scale.y = still ? 1 : 1 - 0.967 * Math.max(0, 1 - Math.abs((t % 3.54) - 3.31) / 0.104)
    tails.forEach((seg, i) => {
      seg.rotation.set(0, 0.28 + i * 0.24, 0.16 - i * 0.35 + 0.1 * sin(t * 4))
      let joint = seg.children[0]
      for (let k = 0; k < 10; k++) {
        joint.rotation.z = 0.16 * sin(k * 0.86 - t * 5 + i * 0.41)
        joint = joint.children[1]
      }
    })
  }
  // CAKE
  function bakery() {
    const root = group(scene),
      tray = group(root),
      piece = group(tray),
      flames = []
    const vanilla = vinyl('#fff5dc', 0.32),
      blush = vinyl('#ff9cb4', 0.52),
      jam = vinyl('#ff4568', 0.52)
    lathe(tray, cream, 0, 0, 0, [
      [0, -2.79],
      [2.85, -2.79],
      [3.52, -2.61],
      [3.65, -2.46],
      [3.64, -2.383],
      [3.5, -2.354],
      [3.13, -2.442],
      [0, -2.442],
    ])
    ring(tray, gold, 0, -2.41, 0, 3.637, 0.065).rotation.x = pi / 2
    ring(tray, rose, 0, -2.39, 0, 3.278, 0.056).rotation.x = pi / 2
    const a = -pi / 11,
      b = (3 * pi) / 11
    function wedge(parent, start, end) {
      function layer(color, r, y, h) {
        const geom = new T.CylinderGeometry(
          r,
          r,
          h,
          Math.ceil((84 * (end - start)) / tau),
          1,
          false,
          start,
          end - start,
        )
        mesh(parent, geom, color, 0, y, 0)
      }
      layer(blush, 2.755, -1.139, 2.604)
      for (let ang of [start, end]) {
        const wall = group(parent)
        wall.rotation.y = ang
        box(wall, cream, 0, 0.087, 1.395, 0.044, 0.309, 2.79, 0.014)
        for (let j = 0; j < 3; j++) {
          const y = -2.447 + 0.847 * j
          box(wall, vanilla, 0, y + 0.34, 1.382, 0.024, 0.717, 2.764, 0.012)
          box(wall, j === 2 ? cream : jam, 0, y + 0.755, 1.382, 0.032, 0.215, 2.764, 0.012)
          for (let k = 0; k < 5; k++) {
            const z = 0.363 + k * 0.494
            if (j !== 2) ball(wall, '#ff8091', 0, y + 0.661, z, 0.037, 0.189, 0.126, 12)
          }
        }
      }
      layer(cream, 2.808, 0.109, 0.28)
      const count = Math.round((44 * (end - start)) / tau)
      for (let j = 0; j < count; j++) {
        const angle = start + ((end - start) * (j + 0.5)) / count,
          u = Math.sin(angle),
          v = Math.cos(angle)
        const drip = j % 2 ? 0.213 : 0.356 + 0.264 * Math.cos(4 * angle) ** 2
        ball(parent, cream, 2.657 * u, 0.056 - drip * 0.36, 2.657 * v, 0.215, drip, 0.202, 18)
        ball(parent, cream, 2.719 * u, -2.295, 2.719 * v, 0.196, 0.151, 0.196, 16)
        if (j % 2 === 0) {
          ball(parent, vinyl('#ff728f', 0.9), 2.751 * u, -1.073, 2.751 * v, 0.071, 0.079, 0.071, 12)
          const ornament = group(parent, 2.774 * u, -1.56, 2.774 * v)
          ornament.rotation.y = angle
          badge(ornament, j % 4 ? cream : red, 0, 0, 0, 0.164, 'heart')
        }
      }
      for (let j = 0; j < count / 2; j++) {
        const angle = start + (2 * (end - start) * (j + 0.5)) / count
        const tuft = group(parent, 2.51 * Math.sin(angle), 0.32, 2.51 * Math.cos(angle))
        tuft.rotation.y = angle
        for (let k = 0; k < 5; k++) {
          const v = group(tuft)
          v.rotation.y = (tau * k) / 5
          ball(v, white, 0.082, 0.066, 0.105, 0.174, 0.222, 0.176, 12).rotation.z = 0.38
        }
        ball(tuft, gold, 0, 0.324, 0, 0.068, 0.068, 0.068, 12)
      }
      for (let i = 0; i < count / 4; i++) {
        const angle = start + (4 * (end - start) * (i + 0.5)) / count
        const berry = group(parent, 2.012 * Math.sin(angle), 0.216, 2.012 * Math.cos(angle))
        berry.rotation.y = angle
        berry.rotation.x = 0.245
        lathe(berry, vinyl('#f51a45', 1.12), 0, 0, 0, [
          [0, 0],
          [0.29, 0.07],
          [0.377, 0.3],
          [0.258, 0.623],
          [0.111, 0.826],
          [0, 0.863],
        ])
        for (let j = 0; j < 3; j++)
          for (let k = 0; k < 6; k++) {
            const ang = ((k + (j % 2) * 0.5) * pi) / 3,
              r = [0.369, 0.341, 0.23][j]
            ball(
              berry,
              '#ffe38a',
              r * Math.sin(ang),
              0.223 + j * 0.215,
              r * Math.cos(ang),
              0.02,
              0.04,
              0.02,
              8,
            )
          }
        for (let j = 0; j < 5; j++) {
          const leaf = group(berry)
          leaf.rotation.y = (j * tau) / 5
          ball(leaf, '#69cb91', 0, 0.105, 0.256, 0.102, 0.052, 0.274, 12).rotation.x = -0.06
        }
      }
    }
    wedge(piece, a, b)
    wedge(tray, b, tau + a)
    // No candles cross the portion that moves.
    for (let i = -1; i <= 1; i++) {
      const stand = group(tray, i * 1.414, 0.216, i === 0 ? -0.547 : -0.15)
      const h = i === 0 ? 2.46 : 1.89
      const color = [blue, rose, '#b89aff'][i + 1]
      cyl(stand, cream, 0, h / 2, 0, 0.142, h)
      const pts = Array.from({ length: 60 }, (_, n) => [
        Math.cos(n * 0.423) * 0.119,
        0.06 + (n * (h - 0.132)) / 59,
        Math.sin(n * 0.423) * 0.119,
      ])
      line(stand, color, 0.044, pts)
      ball(stand, color, 0, h, 0, 0.154, 0.074, 0.15)
      cyl(stand, cocoa, 0, h + 0.059, 0, 0.025, 0.19)
      const flame = group(stand, 0, h + 0.12, 0)
      lathe(flame, '#ff9f16', 0, 0, 0, [
        [0, 0],
        [0.175, 0.142],
        [0.148, 0.334],
        [0, 0.667],
      ])
      ball(flame, '#ffef8e', 0, 0.167, 0.107, 0.124, 0.17, 0.084)
      ball(flame, white, 0, 0.129, 0.18, 0.059, 0.103, 0.03)
      glow(flame, 0, 0.22, 0.23, 1.54, '#ffb327', 0.48)
      glow(flame, 0, 0.146, 0.295, 0.618, '#fffabf', 0.68)
      flames.push(flame)
    }
    bake(tray, [piece, ...flames])
    bake(piece)
    // A continuous outer coat hides both cut faces until the first pull.
    const frosting = group(tray)
    cyl(frosting, blush, 0, -1.139, 0, 2.782, 2.602)
    cyl(frosting, cream, 0, 0.109, 0, 2.818, 0.282)
    return { root, tray, piece, flames, frosting }
  }
  function serveCake(t, { on, cut }) {
    const { tray, piece, flames } = cake,
      f = cut
    cake.frosting.visible = f === 0
    tray.rotation.x = 0.306
    tray.rotation.y = -0.034 + 0.03 * Math.sin(t)
    tray.position.set(-f * 0.915, 0.025 + 0.043 * Math.sin(1.5 * t) + f * 0.455, 0)
    tray.scale.setScalar(1 - f * 0.097)
    // Slide the wedge clear of the frosting before turning the layers toward the camera.
    const turn = Math.max(0, (f - 0.32) / 0.68)
    piece.position.set(
      f * (1.56 + 0.88 * f),
      f * -0.388 + Math.sin(pi * f) * 0.245,
      3.14 * (1 - (1 - f) ** 2.7),
    )
    piece.rotation.y = 1.107 * turn * turn * (3 - 2 * turn)
    flames.forEach((o, i) => {
      o.visible = !!on[i]
      o.rotation.z = 0.11 * Math.sin(t * 7.24 + i) + 0.044 * Math.sin(t * 19)
      o.scale.y = 1 + 0.085 * Math.sin(t * 9 + i)
    })
  }
  let cake,
    previous = '',
    reduced = false
  function render(mode, t, mx = 0, my = 0, still = false, options = {}) {
    reduced = still
    if (previous !== mode) {
      air.root.visible = mode === 'plane'
      if (mode === 'cake' && !cake) cake = bakery()
      if (cake) cake.root.visible = mode === 'cake'
      previous = mode
    }
    if (mode === 'plane') fly(still ? 0 : t, mx, my, still)
    else if (mode === 'cake') serveCake(still ? 0 : t, options)
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    const d = Math.min(1.7, window.devicePixelRatio || 1, 975 / w)
    if (canvas.width !== Math.floor(w * d) || canvas.height !== Math.floor(h * d))
      renderer.setSize(w * d, h * d, false)
    renderer.render(scene, camera)
  }
  return { render }
}
