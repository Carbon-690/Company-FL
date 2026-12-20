;(() => {
  'use strict'
  const $ = (id) => document.getElementById(id),
    all = (q) => Array.from(document.querySelectorAll(q))
  const gift = window.frameElement?.storyData || window.storySample,
    sound = createMusic(),
    calm = matchMedia('(prefers-reduced-motion: reduce)')
  const scenes = all('.scene').map((el) => el.id)
  const pos = (el) => el.getBoundingClientRect(),
    clamp = (v, l = 0, h = 1) => Math.max(l, Math.min(h, v))
  const put = (id, s) => ($(id).textContent = s)
  const make = (tag, parent, cls, content) => {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (content !== undefined) e.textContent = content
    parent.append(e)
    return e
  }
  const bind = (id, f) => $(id).addEventListener('click', f)
  // On touch browsers a preceding swipe can suppress the compatibility click.
  // Accept a stationary release on the new action, never a scroll or a drag.
  for (const id of ['surprise', 'bring', 'more', 'back']) {
    const action = $(id)
    let contact
    action.addEventListener(
      'touchstart',
      (e) => {
        if (id === 'back' && page !== 'ticket') return
        contact = e.touches.length === 1 ? e.touches[0] : null
      },
      { passive: true },
    )
    action.addEventListener(
      'touchmove',
      (e) => {
        if (!contact) return
        if (
          e.touches.length !== 1 ||
          Math.hypot(e.touches[0].clientX - contact.clientX, e.touches[0].clientY - contact.clientY) > 8
        )
          contact = null
      },
      { passive: true },
    )
    action.addEventListener('touchcancel', () => {
      contact = null
    })
    action.addEventListener(
      'touchend',
      (e) => {
        const pt = e.changedTouches[0]
        if (!contact || !e.cancelable || pt.identifier !== contact.identifier || e.touches.length) return
        contact = null
        if (!action.contains(document.elementFromPoint(pt.clientX, pt.clientY))) return
        e.preventDefault()
        action.click()
      },
      { passive: false },
    )
  }
  const say = (s) => put('status', s)
  const onReady = () => {
    sound.start()
    updateSpeaker()
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.target.closest('#sound')) onReady()
    },
    { capture: true, passive: true },
  )
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Enter' || e.key === ' ') onReady()
    },
    true,
  )
  function updateSpeaker() {
    $('sound').setAttribute('aria-label', sound.enabled ? 'Mute sound' : 'Turn sound on')
    $('sound').setAttribute('aria-pressed', sound.enabled)
    $('sound')
      .querySelector('use')
      .setAttribute('href', sound.enabled ? '#speaker' : '#silent')
  }
  bind('sound', () => {
    sound.sound(!sound.enabled)
    updateSpeaker()
    sound.fx('tap')
  })
  document.title = 'Happy Birthday, ' + gift.to + '! · Birthday Airmail'
  for (const key of ['to', 'from', 'age'])
    all('[data-' + key + ']').forEach((e) => (e.textContent = gift[key]))
  const head = document.querySelector('.headline'),
    person = document.querySelector('.person')
  const title = head.textContent
  head.textContent = ''
  $('opening')
    .querySelector('h1')
    .setAttribute('aria-label', title + ' ' + gift.to + '!')
  Array.from(title).forEach((s, i) => {
    const a = (i - 7) / 7
    make('i', head, '', s).style.transform =
      'translateY(' + (0.32 * a * a - 0.11) + 'em) rotate(' + a * 10 + 'deg)'
  })
  let page = 'opening',
    epoch = 0,
    activePull = null,
    uncovered = false,
    on = [1, 1, 1],
    cut = 0,
    sliced = false,
    popped = new Set(),
    photo = 0,
    choice = 0,
    stamped = -1
  const later = (f, ms) => {
    const v = epoch
    setTimeout(
      () => {
        if (v === epoch) f()
      },
      calm.matches ? 0 : ms,
    )
  }
  const animate = (el, frames, ms, options = {}) => {
    if (!calm.matches && el.animate)
      return el.animate(frames, { duration: ms, easing: 'cubic-bezier(.22,.78,.25,1)', ...options })
  }
  const colors = ['#ff4872', '#ffe45a', '#6be2eb', '#ff91c0', '#fffbea', '#a38aff']
  let seed = 940
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  function dressSky() {
    for (let i = 0; i < 76; i++) {
      const dot = i > 25,
        e = make('i', $('decor'), 'sparkle' + (dot ? ' dot' : ''))
      e.style.cssText =
        'left:' +
        rand() * 99 +
        '%;top:' +
        rand() * 96 +
        '%;width:' +
        ((dot ? 2 : 8) + rand() * (dot ? 3 : 14)) +
        'px;animation-delay:-' +
        rand() * 3 +
        's'
    }
    for (let [x, y, w, type, angle] of [
      [21, 22, 5, 'star', -19],
      [77, 28, 4.7, 'star', 19],
      [26, 70, 3.25, 'star', -10],
      [72, 69, 3.1, 'heart', 7],
      [11, 48, 5.5, 'heart', -15],
      [85, 53, 2.8, 'star', 18],
    ]) {
      const el = make('div', $('decor'), 'puff'),
        gold = type === 'star'
      el.style.cssText =
        'left:' +
        x +
        '%;top:' +
        y +
        '%;width:min(' +
        w +
        'vw,' +
        w * 1.54 +
        'vh);transform:rotate(' +
        angle +
        'deg)'
      el.innerHTML =
        '<svg viewBox="0 0 100 100"><use href="#' +
        type +
        '" transform="translate(0,4)" fill="' +
        (gold ? '#f08d28' : '#ce2e63') +
        '"/><use href="#' +
        type +
        '" fill="url(#' +
        (gold ? 'butter' : 'jam') +
        ')"/><ellipse cx="' +
        (gold ? 46 : 24) +
        '" cy="22" rx="5" ry="11" transform="rotate(' +
        (gold ? 23 : 45) +
        ' ' +
        (gold ? 46 : 24) +
        ' 22)" fill="#ffffffac"/></svg>'
    }
  }
  dressSky()
  function burst(x = innerWidth / 2, y = innerHeight * 0.49, count = 43, color = null) {
    if (calm.matches) return
    const root = $('bursts')
    for (let i = 0; i < count; i++) {
      const d = make('i', root),
        a = (Math.PI * 2 * i) / count,
        v = (0.26 + Math.random() * 0.74) * Math.min(322, innerWidth * 0.55)
      const dx = v * Math.cos(a),
        dy = v * Math.sin(a) - v * 0.65
      d.style.cssText =
        'left:' +
        x +
        'px;top:' +
        y +
        'px;width:' +
        (5 + Math.random() * 5) +
        'px;height:' +
        (6 + Math.random() * 9) +
        'px;border-radius:' +
        (i % 3 === 0 ? '50%' : '2px') +
        ';background:' +
        (color && i % 2 ? color : colors[i % 6])
      const at = (f, yy) =>
        'translate(' +
        dx * f +
        'px,' +
        (dy * f + yy) +
        'px) rotate(' +
        (i % 2 ? 1 : -1) * f * 560 +
        'deg) rotateY(' +
        f * i * 75 +
        'deg)'
      const b = d.animate(
        [
          { transform: at(0, 0) },
          { transform: at(0.783, 17), offset: 0.37, opacity: 1 },
          { transform: at(1, 316), opacity: 0 },
        ],
        { duration: 719 + Math.random() * 654, easing: 'ease-out' },
      )
      b.onfinish = () => d.remove()
    }
  }
  function celebrate(el, n, color) {
    const r = pos(el)
    burst(r.x + r.width / 2, r.y + r.height / 2, n, color)
  }

  // A single transparent WebGL surface follows the hero, cake and final flight.
  let models,
    frame = 0,
    mode = 'plane',
    px = 0,
    py = 0,
    mx = 0,
    my = 0,
    clock = 0,
    last = 0,
    flat = false
  const toy = $('toy'),
    canvas = $('model')
  const anchors = { opening: '.airfield', cake: '.stand', end: '.lastflight' }
  function fallback() {
    flat = true
    toy.className = 'flat'
    document.body.classList.add('flat')
    $('fallback').src =
      mode === 'plane' ? 'assets/pilot.webp' : cut > 0.5 ? 'assets/slice.webp' : 'assets/cake.webp'
  }
  canvas.addEventListener('webglcontextlost', fallback)
  document.addEventListener(
    'pointermove',
    (e) => {
      px = clamp(e.clientX / innerWidth) * 2 - 1
      py = clamp(e.clientY / innerHeight) * 2 - 1
    },
    { passive: true },
  )
  function paint(now = performance.now(), force = false) {
    frame = 0
    if (!anchors[page] || document.hidden || flat) return
    const gap = now - last
    if (force || gap >= 30) {
      clock += Math.min(gap * 0.001, 0.09)
      last = now
      mx += (px - mx) * 0.098
      my += (py - my) * 0.098
      const quiet = calm.matches
      try {
        models ??= makeToys(canvas)
        models.render(mode, clock, quiet ? 0 : mx, quiet ? 0 : my, quiet, { on, cut })
        toy.className = 'ready'
      } catch {
        fallback()
        return
      }
    }
    if (!calm.matches && (mode === 'plane' || on.some(Boolean))) frame = requestAnimationFrame(paint)
  }
  function redraw() {
    cancelAnimationFrame(frame)
    if (flat) fallback()
    else paint(performance.now(), true)
  }
  function place() {
    if (page === 'opening') {
      person.style.fontSize = ''
      person.style.maxWidth = ''
      person.style.whiteSpace = ''
      const limit = Math.min(innerWidth * 0.75, pos(head).width * 0.95),
        w = pos(person).width
      if (w > limit) {
        const fit = (parseFloat(getComputedStyle(person).fontSize) * limit) / w
        if (fit < 18) {
          person.style.maxWidth = limit + 'px'
          person.style.whiteSpace = 'normal'
        }
        person.style.fontSize = Math.max(18, fit) + 'px'
      }
      person.style.marginTop =
        w > pos(head).width * 0.64 ? Math.round(pos(head).height * 0.17) + 'px' : ''
    }
    toy.hidden = !anchors[page]
    if (toy.hidden) {
      cancelAnimationFrame(frame)
      return
    }
    mode = page === 'cake' ? 'cake' : 'plane'
    const anchor = document.querySelector(anchors[page]),
      r = pos(anchor),
      parent = pos($('gift'))
    Object.assign(toy.style, {
      left: r.left - parent.left + 'px',
      top: r.top - parent.top + 'px',
      width: r.width + 'px',
    })
    redraw()
  }
  window.addEventListener('resize', place)
  new ResizeObserver(place).observe($('gift'))
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) place()
  })
  calm.addEventListener?.('change', place)
  document.fonts.ready.then(place)

  // Pointer capture keeps the object with a finger that slips beyond its edge.
  // Each control decides how to handle a stationary press.
  function drag(el, handlers) {
    let start,
      swallow = false
    function move(e) {
      if (!start || start.id !== e.pointerId) return
      const x = e.clientX - start.x,
        y = e.clientY - start.y
      if (!swallow && Math.hypot(x, y) < 6) return
      swallow = true
      handlers.move(x, y, e)
    }
    function end(cancel, e) {
      if (!start || (e && start.id !== e.pointerId)) return
      const data = start
      start = null
      if (data.owner.hasPointerCapture(data.id)) data.owner.releasePointerCapture(data.id)
      activePull = null
      if (cancel || !swallow) handlers.cancel?.()
      else handlers.end?.(e.clientX - data.x, e.clientY - data.y, e)
    }
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary || start) return
      swallow = false
      start = { x: e.clientX, y: e.clientY, id: e.pointerId }
      activePull = () => end(true)
      // Capture on the original button so a stationary mouse still activates a print.
      start.owner = e.target
      start.owner.setPointerCapture(e.pointerId)
      handlers.start?.(e)
    })
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', (e) => end(false, e))
    for (const kind of ['pointercancel', 'lostpointercapture'])
      el.addEventListener(kind, (e) => end(true, e))
    el.addEventListener(
      'click',
      (e) => {
        if (swallow && e.detail) {
          e.preventDefault()
          e.stopImmediatePropagation()
        }
        swallow = false
      },
      true,
    )
  }
  const ropes = document.querySelector('.cords')
  let unlock = false,
    release
  function resetMail() {
    unlock = false
    $('opening').classList.remove('opened', 'tug')
    $('parcel').style.transform = ''
    $('parcel').style.transition = ''
    ropes.style.scale = ''
  }
  function openMail() {
    if (unlock || page !== 'opening') return
    unlock = true
    sound.fx('lift')
    $('opening').classList.add('tug', 'opened')
    $('parcel').style.transition = 'transform .55s'
    $('parcel').style.transform = 'translateY(13%) scale(1.12)'
    release = animate(ropes, [{ opacity: 1 }, { opacity: 0 }], 230, { fill: 'forwards' })
    animate(
      toy,
      [
        { transform: 'translate(0,0)' },
        { transform: 'translate(3%,-5%) rotate(-4deg)', offset: 0.22 },
        { transform: 'translate(-120vw,-55vh) rotate(18deg)' },
      ],
      944,
      { fill: 'forwards', easing: 'cubic-bezier(.6,0,.94,.67)' },
    )
    later(() => sound.fx('flight'), 98)
    later(() => go('ticket'), 826)
  }
  drag($('parcel'), {
    move(x, y) {
      if (unlock) return
      const d = clamp(y, 0, 88)
      $('opening').classList.add('tug')
      $('parcel').style.transform = 'translateY(' + d + 'px) rotate(' + clamp(x / 8, -9, 9) + 'deg)'
      ropes.style.scale = '1 ' + (1 + d / Math.max(1, ropes.offsetHeight))
    },
    end(x, y) {
      if (y > 24) openMail()
      else if (!unlock) resetMail()
    },
    cancel() {
      if (!unlock) resetMail()
    },
  })
  bind('parcel', openMail)

  // Count distinct patches of foil without reading pixels back during a drag.
  const scratch = $('scratch'),
    foil = scratch.querySelector('canvas'),
    brush = foil.getContext('2d'),
    marked = new Set(),
    cell = 10,
    cols = foil.width / cell,
    rows = foil.height / cell,
    radius = 35
  let prev,
    rasp = 0
  // A solid centre with a broken, grainy edge leaves little flecks along each stroke.
  const tip = document.createElement('canvas')
  tip.width = tip.height = 2 * (radius + 10)
  const ink = tip.getContext('2d')
  ink.translate(tip.width / 2, tip.height / 2)
  ink.beginPath()
  ink.arc(0, 0, radius, 0, 2 * Math.PI)
  ink.fill()
  for (let i = 0; i < 180; i++) {
    const angle = rand() * 2 * Math.PI,
      distance = radius + rand() ** 2 * 8
    ink.fillRect(Math.cos(angle) * distance, Math.sin(angle) * distance, 1 + rand() * 3, 2)
  }
  function coat() {
    marked.clear()
    brush.globalCompositeOperation = 'source-over'
    const g = brush.createLinearGradient(0, 0, 560, 240)
    ;['#b37526', '#f5b633', '#ffde78', '#fff6ba', '#ffcf5f', '#e09829', '#ffd679'].forEach((c, i) =>
      g.addColorStop(i / 6, c),
    )
    brush.fillStyle = g
    brush.fillRect(0, 0, 560, 330)
    for (let i = 0; i < 3100; i++) {
      brush.fillStyle = i % 2 ? '#fff8ca78' : '#a566173a'
      brush.fillRect(rand() * 560, rand() * 330, rand() * 4, rand() * 4)
    }
    for (let i = 0; i < 13; i++) {
      let x = rand() * 560,
        y = rand() * 72 + (i % 2 ? 251 : 0)
      brush.fillStyle = '#fffcda'
      brush.beginPath()
      for (let j = 0; j < 8; j++)
        brush.lineTo(
          x + Math.sin((j * Math.PI) / 4) * (j % 2 ? 4 : 14),
          y + Math.cos((j * Math.PI) / 4) * (j % 2 ? 4 : 14),
        )
      brush.fill()
    }
    brush.font = '700 54px Round, sans-serif'
    brush.fillStyle = '#764110'
    brush.textAlign = 'center'
    brush.fillText('Scratch here', 280, 181)
  }
  function uncover() {
    if (uncovered) return
    uncovered = true
    sound.fx('gold')
    celebrate(scratch, 58)
    animate($('prize'), [{ transform: 'scale(1.06)' }, { transform: 'none' }], 390)
    ticketState()
    say('Flying into ' + gift.age + '!')
    $('bring').focus({ preventScroll: true })
  }
  function ticketState() {
    $('prize').setAttribute('aria-hidden', !uncovered)
    scratch.hidden = $('hint').hidden = uncovered
    $('bring').hidden = !uncovered
  }
  // Local offsets follow the tilted ticket, including during its arrival animation.
  function foilPoint(e) {
    return [
      (e.offsetX * foil.width) / scratch.clientWidth,
      (e.offsetY * foil.height) / scratch.clientHeight,
    ]
  }
  function erase(x, y) {
    brush.drawImage(tip, x - tip.width / 2, y - tip.height / 2)
    const left = Math.max(0, Math.floor((x - radius) / cell)),
      top = Math.max(0, Math.floor((y - radius) / cell))
    for (let j = top; j < rows && j * cell <= y + radius; j++)
      for (let i = left; i < cols && i * cell <= x + radius; i++) {
        const dx = (i + 0.5) * cell - x,
          dy = (j + 0.5) * cell - y
        if (dx * dx + dy * dy <= radius * radius) marked.add(i + j * cols)
      }
  }
  function rub(e) {
    const [x, y] = foilPoint(e),
      [a, b] = prev,
      steps = Math.ceil(Math.hypot(x - a, y - b) / 8),
      before = marked.size
    if (!steps) return
    brush.globalCompositeOperation = 'destination-out'
    for (let k = 0; k <= steps; k++)
      erase(a + ((x - a) * k) / steps, b + ((y - b) * k) / steps)
    prev = [x, y]
    if (marked.size === before) return
    if (performance.now() - rasp > 67) {
      sound.fx('rub')
      rasp = performance.now()
    }
    if (marked.size >= cols * rows * 0.5) uncover()
  }
  drag(scratch, {
    start(e) {
      // Remember the contact point, but leave the foil intact until the finger moves.
      prev = foilPoint(e)
    },
    move(x, y, e) {
      if (!uncovered) rub(e)
    },
  })
  bind('scratch', (e) => {
    // Keep native keyboard and assistive activation without turning a tap into a reveal.
    if (e.isTrusted && e.detail === 0 && !e.pointerType) uncover()
  })
  bind('bring', () => {
    sound.fx('flight')
    go('cake')
  })

  // Candle puffs and the strawberry slice
  const wicks = all('.wick')
  function wishState() {
    const lit = on.some(Boolean)
    wicks.forEach((c, i) => (c.hidden = !on[i]))
    put('wish', lit ? 'Make a wish' : sliced ? 'The first slice is yours!' : 'Time to cut the cake')
    put(
      'cakeLine',
      lit
        ? 'Here’s to ' + gift.age + '! Tap the flames when you’re ready.'
        : sliced
          ? 'I saved you the strawberry.'
          : 'Pull a slice towards you.',
    )
    $('blow').hidden = !lit
    $('take').hidden = $('slice').hidden = lit || sliced
    $('more').hidden = !sliced
    $('cake').classList.toggle('served', sliced)
    if (page === 'cake') place()
  }
  function puff(i) {
    if (!on.some(Boolean)) return
    sound.fx('puff')
    on.forEach((v, k) => {
      if (!v || (i !== undefined && i !== k)) return
      const r = pos(wicks[k])
      if (!calm.matches)
        for (let j = 0; j < 5; j++) {
          const dot = make('i', $('bursts'))
          dot.style.cssText =
            'width:16px;height:16px;border-radius:50%;background:#fffbeb97;filter:blur(4px);left:' +
            (r.x + r.width / 2 - 8) +
            'px;top:' +
            (r.y + r.height / 2) +
            'px'
          dot.animate(
            [
              { opacity: 0 },
              { opacity: 0.95, offset: 0.15 },
              {
                opacity: 0,
                transform: 'translate(' + (j % 2 ? -1 : 1) * (17 + j * 5) + 'px,-89px) scale(2.2)',
              },
            ],
            { duration: 838, delay: j * 71 },
          ).onfinish = () => dot.remove()
        }
      on[k] = 0
    })
    const count = on.filter(Boolean).length
    wishState()
    say(count ? count + ' candles still glowing.' : 'Wish made. Pull out the first slice.')
    if (!count) {
      sound.fx('gold')
      $('take').focus({ preventScroll: true })
    }
  }
  wicks.forEach((w, i) => (w.onclick = () => puff(i)))
  bind('blow', () => puff())
  function serve() {
    if (sliced) return
    sliced = true
    const a = cut,
      start = performance.now(),
      version = epoch
    if (!a) sound.fx('slice')
    function step(now) {
      if (version !== epoch) return
      const t = calm.matches ? 1 : clamp((now - start) / 535)
      cut = a + (1 - a) * (1 - Math.pow(1 - t, 3))
      redraw()
      if (t < 1) requestAnimationFrame(step)
      else {
        sound.fx('plate')
        wishState()
        celebrate($('slice').parentElement, 31)
        $('more').focus({ preventScroll: true })
        say('The first slice is yours!')
      }
    }
    step(start)
  }
  function resetCut() {
    if (!sliced) {
      cut = 0
      redraw()
    }
  }
  drag($('slice'), {
    move(x, y) {
      if (sliced) return
      const progress = clamp((y + 0.5 * x) / (pos($('slice')).height * 0.55))
      if (!cut && progress) sound.fx('slice')
      cut = progress
      redraw()
    },
    end(x, y) {
      if (y + 0.5 * x > 26) serve()
      else resetCut()
    },
    cancel: resetCut,
  })
  bind('slice', serve)
  bind('take', serve)
  bind('more', () => {
    sound.fx('flight')
    go('pop')
  })

  // Navigation keeps every opened note and the current print until an intentional replay.
  function show(id, arrival = true) {
    epoch++
    activePull?.()
    // Keep the suspension and envelope on the same CSS animation timeline after replay.
    release?.cancel()
    toy.getAnimations().forEach((a) => a.cancel())
    if (page === 'end' && sound.playing) sound.song(false)
    if (page === 'cake') cut = sliced ? 1 : 0
    page = id
    document.body.dataset.scene = id
    for (const scene of scenes) $(scene).hidden = scene !== id
    $('back').hidden = page === 'opening'
    sound.quiet(page === 'letter')
    switch (id) {
      case 'opening':
        resetMail()
        break
      case 'ticket':
        ticketState()
        break
      case 'cake':
        wishState()
        break
      case 'pop':
        balloonState()
        break
      case 'plans':
        choosing = false
        all('.choice').forEach((el) => delete el.dataset.won)
        break
      case 'photos':
        turn(photo, false)
        break
      case 'end':
        finale()
        break
    }
    window.scrollTo(0, 0)
    place()
    if (!arrival) return
    $(id).querySelector('h1,h2').focus({ preventScroll: true })
    if (page === 'ticket')
      animate(
        document.querySelector('.pass'),
        [
          { transform: 'translateY(65%) scale(.37) rotate(6deg)', opacity: 0.3 },
          { transform: 'rotate(-5deg)', offset: 0.68 },
          { transform: 'rotate(-2deg)' },
        ],
        638,
      )
    if (page === 'cake')
      animate(
        toy,
        [{ transform: 'translateY(80%) scale(.5) rotate(-21deg)' }, { transform: 'none' }],
        716,
      )
    if (page === 'pop' && popped.size === 0)
      all('.balloon').forEach((el, i) => {
        animate(
          el,
          [{ translate: '0 85vh' }, { translate: '0 -9%', offset: 0.8 }, { translate: '0 0' }],
          740,
          { delay: [66, 0, 145, 245, 189][i], fill: 'backwards' },
        )
      })
    if (page === 'photos')
      animate(
        $('carousel'),
        [{ transform: 'rotateX(16deg) rotateY(46deg) translateZ(-330px)' }, { transform: 'none' }],
        520,
      )
    if (page === 'end') {
      animate(toy, [{ transform: 'translateX(93vw) rotate(14deg)' }, { transform: 'none' }], 1105)
      animate(
        document.querySelector('.voucher'),
        [
          { transform: 'perspective(740px) rotateX(-85deg) translateY(-40%)', opacity: 0 },
          { transform: 'perspective(740px) rotateX(8deg)', opacity: 1, offset: 0.7 },
          { transform: 'none' },
        ],
        654,
        { delay: 287, fill: 'backwards' },
      )
    }
    if (page === 'letter')
      animate(
        document.querySelector('.sheet'),
        [
          { transform: 'perspective(800px) rotateY(-82deg)' },
          { transform: 'perspective(800px) rotateY(0)' },
        ],
        507,
      )
    if (page === 'plans')
      all('.choice').forEach((btn, i) =>
        animate(btn, [{ transform: 'translateX(90vw) rotate(16deg)' }, { transform: 'none' }], 518, {
          delay: 66 * i,
          fill: 'backwards',
        }),
      )
  }
  // The Store dialog and editor own navigation while previewing the gift.
  // Their Close button must not walk backwards through the flight first.
  let browserBack = !document.getElementById('demo-label') && !window.frameElement?.closest('#review')
  const run = Math.random().toString(36)
  function remember(id, replace = false) {
    if (!browserBack) return
    try {
      history[replace ? 'replaceState' : 'pushState']({ run, id }, '')
    } catch {
      browserBack = false
    }
  }
  function go(id) {
    if (page === id) return
    remember(id)
    show(id)
  }
  function back() {
    if (page === 'opening') return
    sound.fx('flip')
    if (browserBack && history.state?.run === run) history.back()
    else show(scenes[scenes.indexOf(page) - 1])
  }
  bind('back', back)
  window.addEventListener('popstate', (e) => {
    if (e.state?.run !== run) return
    if (e.state.print !== undefined) {
      turn(e.state.print, false)
      prints[photo].click()
      return
    }
    if ($('viewer').open) $('viewer').close()
    if (page !== e.state.id) show(e.state.id)
  })
  bind('again', () => {
    sound.fx('flight')
    $('download').lastChild.textContent = ' Save ticket'
    photo = choice = cut = 0
    sliced = uncovered = false
    on = [1, 1, 1]
    stamped = -1
    popped.clear()
    coat()
    buildBalloons()
    if (browserBack && history.state?.run === run) history.go(-scenes.indexOf('end'))
    else show('opening')
  })
  remember(page, true)
  coat()
  document.fonts.ready.then(() => {
    if (!uncovered && !marked.size) coat()
  })
  show('opening', false)

  // Each popped balloon becomes a button for reading its note again.
  const palettes = [
    ['#ff98a8', '#fd5279', '#c51f51'],
    ['#ffec89', '#ffb22c', '#e47924'],
    ['#8eeeff', '#2ab6ec', '#4771c7'],
    ['#bfaaff', '#9463e9', '#7531ba'],
    ['#9bffdf', '#58deba', '#1b9d9b'],
  ]
  function buildBalloons() {
    $('bunch').replaceChildren()
    $('stamps').replaceChildren()
    gift.reasons.forEach((_, i) => {
      const ball = make('button', $('bunch'), 'balloon'),
        stamp = make('button', $('stamps'), 'stamp')
      const [base, mid, shade] = palettes[i % 5]
      stamp.style.cssText = ball.style.cssText =
        '--tint:' + base + ';--mid:' + mid + ';--shadow:' + shade
      ball.setAttribute('aria-label', 'Pop balloon ' + (i + 1))
      stamp.setAttribute('aria-label', 'Read note ' + (i + 1) + ' again')
      ball.innerHTML =
        '<span>♥</span><svg viewBox="0 0 23 75"><path d="M12 0 C-10 28 35 37 9 74"/></svg>'
      ball.onclick = () => {
        if (popped.has(i)) return
        const r = pos(ball)
        sound.fx('pop', i)
        burst(r.x + r.width * 0.5, r.y + r.height * 0.46, 41, mid)
        popped.add(i)
        stamped = i
        balloonState()
        const next = $('bunch').querySelector('button:enabled') || $('album')
        next.focus({ preventScroll: true })
      }
      stamp.onclick = () => {
        stamped = i
        sound.fx('flip')
        balloonState()
      }
    })
  }
  function balloonState() {
    const done = popped.size === gift.reasons.length
    all('.balloon').forEach((e, i) => {
      e.disabled = popped.has(i)
    })
    all('.stamp').forEach((e, i) => {
      e.disabled = !popped.has(i)
      e.setAttribute('aria-pressed', i === stamped)
    })
    $('album').hidden = !done
    $('allNotes').hidden = done || popped.size < 2
    $('pop').classList.toggle('done', done)
    put(
      'invite',
      done
        ? 'Pick a number to read a note.'
        : popped.size
          ? popped.size + ' of ' + gift.reasons.length + ' opened'
          : 'Pop a balloon to read a note.',
    )
    all('.stamp').forEach((el, i) => (el.textContent = popped.has(i) ? i + 1 : ''))
    put('reason', gift.reasons[stamped] || '')
    if (stamped !== -1)
      animate(
        $('reason'),
        [{ transform: 'scale(.73) rotate(4deg)' }, { transform: 'rotate(-1deg)' }],
        324,
      )
  }
  buildBalloons()
  bind('allNotes', () => {
    const remaining = gift.reasons.map((s, i) => i).filter((i) => !popped.has(i))
    if (!remaining.length) return
    remaining.forEach((i) => {
      celebrate(all('.balloon')[i], 20, palettes[i][1])
      popped.add(i)
    })
    stamped = remaining[0]
    sound.fx('pop', remaining.length)
    balloonState()
    all('.stamp')[stamped].focus({ preventScroll: true })
  })
  bind('album', () => {
    sound.fx('flip')
    go('photos')
  })

  // A print can be dragged, opened at full size, or turned with arrow keys.
  const prints = gift.memories.map((memory, i) => {
    const btn = make('button', $('carousel'), 'print'),
      img = make('img', btn)
    img.src = memory.src
    img.alt = memory.alt
    img.draggable = false
    img.onerror = () => {
      img.onerror = null
      img.src = 'assets/pilot.webp'
      img.alt = 'Birthday Air kitten pilot'
    }
    make('span', btn, '', memory.text)
    btn.setAttribute('aria-label', 'Enlarge photo ' + (i + 1) + '. ' + memory.alt + '. ' + memory.text)
    btn.onclick = () => {
      sound.fx('lift')
      const full = $('viewer').querySelector('img')
      full.src = img.src
      full.alt = img.alt
      $('viewer').querySelector('p').textContent = memory.text
      if (browserBack && history.state?.print === undefined) {
        try {
          history.pushState({ run, id: page, print: i }, '')
        } catch {
          browserBack = false
        }
      }
      $('viewer').showModal()
    }
    return btn
  })
  function arrange(offset = 0) {
    prints.forEach((el, i) => {
      const n = i - photo + offset,
        d = Math.abs(n),
        sign = Math.sign(n)
      el.style.transform = calm.matches
        ? 'none'
        : 'translateX(' +
          n * 88 +
          '%) translateZ(' +
          -d * 168 +
          'px) rotateY(' +
          sign * -32 * Math.min(d, 1) +
          'deg) rotateZ(' +
          (n * 4 - 3) +
          'deg)'
      el.style.opacity = calm.matches ? Number(i === photo) : clamp(1.66 - d)
      el.setAttribute('aria-hidden', i !== photo)
      el.disabled = i !== photo
      el.style.zIndex = 7 - Math.round(d * 3)
    })
  }
  function turn(target, noise = true) {
    if (target === prints.length) {
      sound.fx('lift')
      const final = prints[photo]
      animate(final, [{ transform: final.style.transform }, { transform: 'rotateY(-88deg)' }], 215, {
        easing: 'ease-in',
      })
      later(() => {
        if (page === 'photos' && !$('viewer').open && photo === prints.length - 1) go('letter')
      }, 204)
      return
    }
    if (noise && photo !== target && target >= 0) sound.fx('flip')
    photo = clamp(target, 0, prints.length - 1)
    const final = photo === prints.length - 1
    const focused = document.activeElement
    $('right').style.visibility = final ? 'hidden' : 'visible'
    $('right').disabled = final
    $('left').disabled = photo === 0
    $('read').hidden = !final
    $('phototip').hidden = final
    put('count', photo + 1 + ' / ' + prints.length)
    say(gift.memories[photo].text)
    arrange()
    // Don't strand keyboard users when an arrow or the letter action disappears.
    if (final && focused === $('right')) $('read').focus({ preventScroll: true })
    else if (
      (!photo && focused === $('left')) ||
      (!final && focused === $('read')) ||
      (prints.includes(focused) && focused !== prints[photo])
    )
      prints[photo].focus({ preventScroll: true })
  }
  function resetDrag() {
    $('carousel').classList.remove('drag')
    arrange()
  }
  drag($('carousel'), {
    move(x) {
      $('carousel').classList.add('drag')
      arrange(clamp(x / pos($('carousel')).width, -1, photo === 0 ? 0.16 : 1))
    },
    end(x, y) {
      resetDrag()
      if (Math.abs(x) > Math.max(34, Math.abs(y))) turn(photo - Math.sign(x))
    },
    cancel: resetDrag,
  })
  bind('right', () => turn(photo + 1))
  bind('left', () => turn(photo - 1))
  bind('read', () => turn(prints.length))
  bind('dismiss', () => $('viewer').close())
  $('viewer').addEventListener('click', (e) => {
    if (e.target === $('viewer')) $('viewer').close()
  })
  $('viewer').addEventListener('close', () => {
    if (browserBack && history.state?.run === run && history.state.print !== undefined) history.back()
    sound.fx('flip')
    if (page === 'photos') prints[photo].focus({ preventScroll: true })
  })
  document.addEventListener('keydown', (e) => {
    if ($('viewer').open || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'Escape') back()
    if (page === 'photos' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault()
      turn(photo + (e.key === 'ArrowLeft' ? -1 : 1))
    }
  })

  gift.letter.forEach((s) => make('p', $('words'), '', s))
  put('sign', gift.sign)
  put('goodbye', gift.goodbye)
  bind('surprise', () => {
    sound.fx('lift')
    go('plans')
  })
  let choosing = false
  gift.plans.forEach((plan, i) => {
    const btn = make('button', $('choices'), 'choice')
    make('span', btn, 'plan-stamp', i + 1)
    const text = make('span', btn)
    make('strong', text, '', plan.title)
    make('span', text, '', plan.detail)
    btn.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#next"/></svg>')
    btn.onclick = () => {
      if (choosing) return
      choosing = true
      choice = i
      btn.dataset.won = true
      // The stamp lands as the paper compresses.
      later(() => sound.fx('stamp'), 104)
      $('download').lastChild.textContent = ' Save ticket'
      animate(
        btn,
        [
          { transform: 'scale(1)' },
          { transform: 'scale(.953)', offset: 0.27 },
          { transform: 'scale(1.04)' },
          { transform: 'scale(1)' },
        ],
        387,
      )
      later(() => {
        choosing = false
        go('end')
      }, 497)
    }
  })
  function finale() {
    const plan = gift.plans[choice]
    put('chosen', plan.title)
    put('planinfo', plan.detail)
    sound.fx('gold')
    later(() => burst(innerWidth * 0.14, innerHeight * 0.52, 74), 388)
    later(() => burst(innerWidth * 0.89, innerHeight * 0.49, 77), 712)
    songLabel()
  }
  function songLabel() {
    $('song').lastChild.textContent = sound.playing ? ' Stop song' : ' Birthday song'
  }
  bind('song', () => {
    if (!sound.enabled && !sound.playing) {
      sound.sound(true)
      updateSpeaker()
    }
    sound.song(!sound.playing)
    songLabel()
  })
  setInterval(() => {
    if (page === 'end' && sound.playing !== $('song').textContent.includes('Stop')) songLabel()
  }, 500)

  async function ticketImage() {
    await document.fonts.ready
    const plane = new Image(),
      sky = new Image()
    plane.src = 'assets/pilot.webp'
    sky.src = 'assets/tall.webp'
    await Promise.all([plane.decode(), sky.decode()])
    const sheet = document.createElement('canvas')
    sheet.width = 1200
    sheet.height = 1560
    const ctx = sheet.getContext('2d'),
      plan = gift.plans[choice]
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    function line(text, y, size, family, ink = '#492452', max = 960) {
      ctx.fillStyle = ink
      do {
        ctx.font = '700 ' + size + 'px ' + family
        size -= 2
      } while (ctx.measureText(text).width > max && size > 24)
      ctx.fillText(text, 600, y, max)
    }
    const card = (x, y, w, h, color, r = 34) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, r)
      ctx.fill()
    }
    ctx.drawImage(sky, 0, 0, 1200, 1560)
    line('Happy Birthday,', 143, 108, 'Round', '#fffbe8')
    ctx.lineWidth = 21
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#ec4272'
    ctx.strokeText('Happy Birthday,', 600, 143)
    ctx.fillText('Happy Birthday,', 600, 143)
    line(gift.to + '!', 281, 141, 'Round', '#f92b64')
    ctx.strokeStyle = '#fffae9'
    ctx.lineWidth = 17
    ctx.strokeText(gift.to + '!', 600, 281, 960)
    ctx.fillText(gift.to + '!', 600, 281, 960)
    ctx.drawImage(plane, 191, 367, 818, 695)
    ctx.shadowColor = '#99345d5c'
    ctx.shadowBlur = 43
    ctx.shadowOffsetY = 14
    card(88, 854, 1024, 602, '#fff9e9')
    ctx.shadowBlur = ctx.shadowOffsetY = 0
    ctx.shadowColor = 'transparent'
    line(
      'BIRTHDAY AIR     /     FLIGHT  ' + gift.age + '     /     ADMIT TWO',
      931,
      35,
      'Text',
      '#137699',
    )
    ctx.strokeStyle = '#e8b9b3'
    ctx.setLineDash([15, 15])
    ctx.lineWidth = 4
    ctx.beginPath()
    for (let y of [990, 1250]) {
      ctx.moveTo(125, y)
      ctx.lineTo(1075, y)
    }
    ctx.stroke()
    line(plan.title, 1084, 90, 'Round', '#e22a57', 911)
    line(plan.detail, 1182, 45, 'Text', '#4c3753', 914)
    line(gift.to + '  +  ' + gift.from, 1322, 78, 'Note', '#a92955', 900)
    line(gift.goodbye, 1398, 38, 'Text', '#633b52', 885)
    return new Promise((ok, no) =>
      sheet.toBlob((b) => (b ? ok(b) : no(new Error('PNG unavailable'))), 'image/png'),
    )
  }
  bind('download', async () => {
    const label = $('download').lastChild
    const version = epoch
    try {
      $('download').disabled = true
      const b = await ticketImage()
      if (page !== 'end' || version !== epoch) return
      const url = URL.createObjectURL(b),
        a = make('a', document.body)
      a.href = url
      a.download = 'Birthday-Airmail.png'
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
      sound.fx('gold')
      label.textContent = ' Save again'
    } catch {
      label.textContent = ' Try saving again'
      say('The image could not be saved. Please try again.')
    } finally {
      $('download').disabled = false
    }
  })
})()
