// Line icons and pen marks. The photographs, stationery and poses live in assets/.
const art = (() => {
  const icon = (paths, width = 1.7) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
  const heart = icon('<path d="M12 20.8 3.5 12A5.7 5.7 0 0 1 12 4.6 5.7 5.7 0 0 1 20.5 12Z"/>')
  const penHeart = icon('<path pathLength="1" d="M12.7 20.8C10.8 16.9.5 9.1 3.2 4.7 5 1.8 10.6 7.2 11.9 9 12.9 2.5 18.5.1 20 5.5 21.1 9.1 15.7 17.8 12.2 21"/>',1.95)
  return {
    heart, penHeart,
    stroke: '<svg class="stroke" aria-hidden="true" viewBox="0 0 140 11" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.45"><path pathLength="1" d="M2 10 Q31 4 90 2 L57 9 Q90 1 138 4"/></svg>',
    arrow: icon('<path d="M3 12h17m-7-7 7 7-7 7"/>'),
    sound: muted => icon('<path fill="currentColor" d="M11.3 3.5 5.5 9H2.2v6h3.3l5.8 5.5Z"/>'+(muted?
      '<path d="m16 10 5 5m-5 0 5-5"/>':'<path d="M15.5 8.7a5 5 0 0 1 0 6.6m2.8-9.9a9 9 0 0 1 0 13.2"/>')),
    send: icon('<path fill="currentColor" d="M2.5 10.3 22 2l-6.3 20-4.9-7.3 7.4-8.5L9 13.3Z"/>',1.2),
    pencil: icon('<path d="m14 5 5 5M3 21l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16z"/>'),
    photo: icon('<rect x="2" y="3" width="20" height="18" rx="3"/><circle cx="8" cy="9" r="2"/><path d="m3 18 5-4 3 2 5-5 6 6"/>',1.6),
    file: icon('<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Zm0 0v7h7M8 13h8m-8 4h5"/>',1.6),
    undo: icon('<path d="M8 4 3 9l5 5M3 9h11c4 0 6 2 6 5.5S18 20 14 20h-3"/>'),
    check: icon('<path pathLength="1" d="m4 12 5 5L20 6"/>',2.4),
    blossom: `<svg viewBox="-10 -10 20 20" fill="currentColor" stroke="#9d434b" stroke-width=".65">
      <path d="M-2.4-3.2C-5-11 6-11 2.4-3.2C9-9 11 2 3.8 1.2C10 6 2 12 0 4C-2 12-10 6-3.8 1.2C-12 1-8-9-2.4-3.2Z"/>
      <circle r="2.4" fill="#ffda83"/></svg>`,
    twinkle: '<svg viewBox="0 0 16 16" fill="#c28028"><path d="M8 0Q9 7 15 8Q9 9 8 16Q7 9 1 8Q7 7 8 0"/></svg>',
    spark: icon('<path d="M2 17 10 18M7 7l7 6M19 2l1 7"/>',2),
    portrait: '<div class="portrait" role="img" aria-label="The two of us, hand in hand"><i></i>'+penHeart+'</div>',
    envelope: `<span class="envelope" aria-hidden="true"><i class="sheet"></i><i class="pocket"></i><i class="flap"></i><i class="seal">${heart}</i></span>`
  }
})()
