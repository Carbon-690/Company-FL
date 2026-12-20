(() => {
  const $ = selector => document.querySelector(selector)
  const cfg = window.gift
  const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const writing = value => escape(value).replaceAll('♡', art.penHeart)
  const to = escape(cfg.to), from = escape(cfg.from)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const story = $('#story')
  const fade = $('#story-fade')
  const button = label => `<button class="cta" id="next">${label} ${art.arrow}</button>`
  const flowers = kind => `<i class="sprig ${kind}" aria-hidden="true"></i>`
  const title = (heading, sub='') => `<div class="title"><h2>${heading}</h2>${sub ? '<p>'+sub+'</p>' : ''}</div>`
  const fmt = n => n.toLocaleString('en-IN')
  const today = new Date()
  const nowDay = Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())
  const daysSince = date => Math.round((nowDay-Date.parse(date+'T00:00:00Z'))/86400000)
  const days = cfg.meetingOn ? -daysSince(cfg.meetingOn) : cfg.sampleDaysToGo
  const together = cfg.togetherSince ? Math.max(0,daysSince(cfg.togetherSince)) : cfg.sampleDaysTogether
  const countdown = days>0 ? `<strong>${fmt(days)}</strong> ${days===1?'day':'days'} until we meet`
    : days===0 ? '<strong>Today</strong> we meet!' : '<strong>At last</strong> our day has come'
  const counters = `<div class="numbers"><div>${countdown}</div><div><strong>${fmt(together)}</strong>
    ${together===1?'day':'days'} of loving you</div></div>`
  const chapters = ['For '+cfg.to, 'Memories', 'Talk', 'When we meet', 'Hug', 'Letter']
  const data = {chat:[], ticketOpened:false, plans:new Set(), distance:0}
  let step = 0, moving = false, frame, timer, storyFade

  // The front edge of the stationery casts a ragged shadow, including at different aspect ratios.
  const edge = []
  for(let side=0;side<4;side++){
    for(let i=0;i<84;i++){
      const pos = (i/84*100).toFixed(2)+'%'
      const dent = (1.25+Math.sin(i*2.4+side)*.7+Math.cos(i*8.2)*.6+Math.sin(i/2)*.42).toFixed(2)+'px'
      const invert = x => 'calc(100% - '+x+')'
      edge.push([pos+' '+dent, invert(dent)+' '+pos, invert(pos)+' '+invert(dent), dent+' '+invert(pos)][side])
    }
  }
  document.documentElement.style.setProperty('--deckle','polygon('+edge.join(',')+')')

  $('#back').innerHTML = art.arrow
  $('#back').onclick = () => {
    if(!moving && step){ sounds.rustle(); go(step-1) }
  }
  $('#audio').innerHTML = art.sound(false)
  $('#audio').onclick = () => {
    const muted = sounds.toggle()
    $('#audio').innerHTML = art.sound(muted)
    $('#audio').setAttribute('aria-label',muted?'Turn on sound':'Mute sound')
  }

  function cover(){
    story.innerHTML = `
      <div class="salute">
        <div class="dedication">For ${to} ${art.penHeart}${art.stroke}</div>
        <h1>${escape(cfg.heading)}</h1>
        <p>${writing(cfg.opening)}</p>
      </div>
      ${art.portrait}
      <div class="welcome">
        <div class="paper counter">${counters}</div>
        ${button('Come closer')}
      </div>
      ${flowers('pink')}<i class="corner" aria-hidden="true"></i>`
    $('.salute h1').classList.toggle('long', cfg.heading.length > 14)
    $('#next').onclick = () => { sounds.rustle(); go(1) }
  }

  // Each print turns over once, then slips off the stack.
  function album(){
    const cards = cfg.memories
    let index = 0
    story.innerHTML = `
      ${title('Remember this?', 'Tap the photo to flip it')}
      <div class="deck">
        <div class="under" aria-hidden="true"></div>
        <button id="photo"></button>
        ${flowers('ivory')}
      </div>`
    const pic = $('#photo'), under = $('.under'), hint = $('.title p')
    function front(m){
      const scene = ['date','car','goodbye','last'].includes(m.scene) ? m.scene : 'date'
      const picture = m.photo ? `<img src="${escape(m.photo)}" alt="" draggable="false">` : ''
      return `<span class="front"><span class="print ${m.photo?'custom':scene}">${picture}</span>
        <span class="caption">${escape(m.title)} ${art.penHeart}</span></span>`
    }
    function render(){
      const m = cards[index]
      hint.textContent = 'Tap the photo to flip it'
      pic.classList.remove('read')
      pic.setAttribute('aria-label', m.title+'. Tap to read the note.')
      pic.innerHTML = front(m)+`<span class="rear">${art.penHeart}<span>${writing(m.note)}</span></span>`
      under.innerHTML = cards[index+1] ? front(cards[index+1]) : ''
    }
    function talk(){
      if(moving)return
      clearTimeout(timer)
      sounds.rustle()
      if(motion.matches){go(2);return}

      moving = true
      // Use the paper background so the flowers keep their blend during the fade.
      fade.hidden = false
      storyFade = fade.animate([{opacity:0},{opacity:1}],
        {duration:360,easing:'ease-in-out',fill:'forwards'})
      storyFade.onfinish = () => {
        go(2)
        if(!motion.matches){
          fade.hidden = false
          storyFade = fade.animate([{opacity:1},{opacity:0}],
            {duration:540,easing:'ease-out'})
          storyFade.onfinish = () => { fade.hidden = true }
        }
      }
    }
    function flip(){
      const m = cards[index], last = index===cards.length-1
      sounds.rustle()
      pic.classList.add('read')
      hint.textContent = last ? m.title : 'Tap again for the next photo'
      pic.setAttribute('aria-label', m.note+' '+(last ? 'Tap to open the conversation now.' : hint.textContent))
      if(last){
        // Leave reading time for the final note, including personalised versions.
        const words = m.note.trim().split(/\s+/).length
        timer = setTimeout(talk, Math.max(4500, 1200+words*400, m.note.length*80))
      }
    }
    function nextPhoto(){
      sounds.rustle()
      const turn = () => {
        index++
        render()
        moving = false
      }
      if(motion.matches){turn();return}
      moving = true
      pic.animate([{transform:'none'},{transform:'translateX(-112%) rotate(-14deg)',opacity:0}],
        {duration:235,easing:'ease-in'}).onfinish = () => {
        turn()
        pic.animate([{transform:'rotate(5deg) translateY(5px)'},{transform:'none'}],{duration:275,easing:'ease-out'})
      }
    }
    pic.onclick = () => {
      if(moving)return
      if(!pic.classList.contains('read'))flip()
      else if(index<cards.length-1)nextPhoto()
      else talk()
    }
    render()
  }

  // Use a browser-readable file URL when the portable gift contains an attachment.
  const ticket = cfg.ticket || ''
  const ticketIsPDF = cfg.ticketIsPDF || ticket.startsWith('data:application/pdf;') || /\.pdf$/i.test(ticket)
  let ticketURL
  function getTicketURL(){
    if(!ticket.startsWith('data:'))return ticket
    if(!ticketURL){
      const bytes = atob(ticket.slice(ticket.indexOf(',')+1))
      const content = new Uint8Array(bytes.length)
      for(let i=0;i<bytes.length;i++)content[i] = bytes.charCodeAt(i)
      const type = ticket.slice(5,ticket.indexOf(';'))
      ticketURL = URL.createObjectURL(new Blob([content], {type}))
    }
    return ticketURL
  }

  function ticketCard(){
    const card = document.createElement(ticket ? 'a' : 'div')
    card.className = 'ticket'
    if(ticket){
      card.href = getTicketURL()
      card.target = '_blank'
      card.rel = 'noopener noreferrer'
      card.setAttribute('aria-label',ticketIsPDF ? 'Open attached PDF' : 'View full-size attachment')
    }
    if(ticket && !ticketIsPDF){
      const image = document.createElement('img')
      image.alt = 'Your attachment'
      image.src = card.href
      card.append(image)
    }
    card.insertAdjacentHTML('beforeend', `
      <small><strong>${ticket ? 'For you' : 'Train ticket'}</strong>${ticket ? (ticketIsPDF ? 'Open PDF' : 'View photo') : cfg.lastBubble ? 'For you' : 'Sample'}</small>
      <span class="route"><span>${from}</span><i></i>${art.penHeart}<i></i><span>${to}</span></span>`)
    return card
  }

  function chat(){
    story.innerHTML = `
      ${title('something to say')}
      <article class="chatbox">
        <div class="person"><span class="avatar"></span>
          <div><strong>${from}${art.penHeart}</strong><small class="online">Online</small></div>
          <button class="round" id="undo" aria-label="Undo last reply" title="Undo last reply" hidden>${art.undo}</button>
        </div>
        <div id="log" role="log" tabindex="0" aria-label="Our conversation"></div>
        <div id="choices"></div>
      </article><i class="corner" aria-hidden="true"></i>`
    const log = $('#log'), choices = $('#choices'), undo = $('#undo')
    const turns = data.chat

    function bottom(){
      log.scrollTop = log.scrollHeight
    }

    function message(text, me=false){
      const bubble = document.createElement('p')
      bubble.innerHTML = writing(text)
      bubble.classList.toggle('me',me)
      log.append(bubble)
    }

    function typing(lines, done, opening=false){
      const [line, ...rest] = lines
      const dots = document.createElement('p')
      dots.className = 'typing'
      dots.setAttribute('aria-label','Typing')
      dots.innerHTML = '<i></i><i></i><i></i>'
      log.append(dots)
      bottom()
      const delay = motion.matches ? 130 : Math.min(1300, 520 + line.length*16)
      timer = setTimeout(() => {
        dots.remove()
        sounds.message(false)
        message(line)
        bottom()
        if(rest.length)typing(rest,done)
        else done()
      }, opening ? 2000 : delay)
    }

    function edit(choice, text, index){
      undo.hidden = true
      choices.innerHTML = `
        <small>Say it your way</small>
        <form>
          <textarea aria-label="Edit your reply" rows="2" maxlength="240"></textarea>
          <button id="send" aria-label="Send reply">${art.send}</button>
        </form>
        <button id="cancel">Cancel</button>`
      const input = choices.querySelector('textarea')
      const send = $('#send')
      input.value = text
      input.oninput = () => { send.disabled = !input.value.trim() }
      input.onkeydown = e => {
        if(e.isComposing)return
        if(e.key==='Enter' && !e.shiftKey){
          e.preventDefault()
          send.click()
        }
      }
      choices.querySelector('form').onsubmit = e => {
        e.preventDefault()
        const reply = input.value.trim()
        if(reply)choose(choice,reply,true)
      }
      $('#cancel').onclick = () => {
        options()
        choices.querySelectorAll('.edit')[index].focus({preventScroll:true})
      }
      input.focus()
      bottom()
    }

    function options(keyboard=false){
      const available = turns.length ? turns.at(-1).choice.choices : cfg.chat
      undo.hidden = !turns.length
      choices.innerHTML = '<small>Pick a reply</small>'
      available.forEach((choice,index) => {
        const text = choice.reply.replace('{from}', () => cfg.from.toLowerCase())
        const row = document.createElement('div')
        row.className = 'reply-row'
        row.innerHTML = `
          <button class="reply"><span>${escape(text)}</span>${art.send}</button>
          <button class="edit" title="Edit wording">${art.pencil}</button>`
        row.querySelector('.reply').onclick = e => choose(choice,text,e.detail===0)
        const pencil = row.querySelector('.edit')
        pencil.setAttribute('aria-label','Edit wording of “'+text+'”')
        pencil.onclick = () => edit(choice,text,index)
        choices.append(row)
      })
      bottom()
      if(keyboard)choices.querySelector('button').focus({preventScroll:true})
    }

    function choose(choice, text, keyboard){
      // Keep the selected branch even when the recipient rewrites the reply.
      turns.push({choice,text})
      choices.replaceChildren()
      undo.hidden = true
      sounds.message(true)
      message(text,true)
      typing(choice.answer, () => {
        if(choice.choices)options(keyboard)
        else timer = setTimeout(() => {
          sounds.message(false)
          attach(keyboard)
        },motion.matches ? 120 : 680)
      })
    }

    function attach(keyboard){
      const file = document.createElement('button')
      const photo = ticket && !ticketIsPDF
      const label = photo ? '1 photo' : ticketIsPDF ? '1 PDF' : '1 attachment'
      file.id = 'attachment'
      file.innerHTML = `${photo ? art.photo : art.file}
        <span>${label}<small>Tap to open</small></span>${art.arrow}`
      log.append(file)
      undo.hidden = false
      bottom()
      if(keyboard)file.focus({preventScroll:true})
      file.onclick = e => {
        const card = ticketCard()
        data.ticketOpened = true
        undo.hidden = true
        sounds.rustle()
        file.replaceWith(card)
        bottom()
        if(ticketIsPDF)card.click()
        timer = setTimeout(() => {
          typing([cfg.lastBubble || turns.at(-1).choice.caption], () => finish(e.detail===0))
        },motion.matches ? 140 : 600)
      }
    }

    function finish(keyboard){
      undo.hidden = false
      choices.innerHTML = `<button type="button" class="cta chat-next" id="next" aria-label="When we meet">${art.arrow}</button>`
      const next = $('#next')
      next.onclick = () => { sounds.rustle(); go(3) }
      bottom()
      if(keyboard)next.focus({preventScroll:true})
    }

    function transcript(keyboard=false){
      log.replaceChildren()
      for(const line of cfg.hello)message(line)
      for(const turn of turns){
        message(turn.text,true)
        for(const line of turn.choice.answer)message(line)
      }
      const last = turns.at(-1)?.choice
      if(!last || last.choices)options(keyboard)
      else if(!data.ticketOpened)attach(keyboard)
      else {
        log.append(ticketCard())
        message(cfg.lastBubble || last.caption)
        finish(keyboard)
      }
    }

    undo.onclick = e => {
      turns.pop()
      data.ticketOpened = false
      sounds.rustle()
      transcript(e.detail===0)
    }
    if(turns.length)transcript()
    else typing(cfg.hello, () => options(), true)
  }

  function bloom(mark){
    if(motion.matches)return
    // Fan out above the tick, leaving the promise and the next row clear.
    const petals = [
      [art.blossom, -25, -24, 19,  0, '#df8184'],
      [art.blossom,   1, -43, 15, 80, '#f6bbb0'],
      [art.blossom,  22, -17, 13, 45, '#ed9990'],
      [art.twinkle, -19, -43, 10, 95],
      [art.twinkle,   6, -24, 12, 35],
      [art.twinkle,  23, -36,  9, 140]
    ]
    for(const [artwork,x,y,size,delay,color] of petals){
      const petal = document.createElement('span')
      petal.className = 'bloom'
      petal.setAttribute('aria-hidden','true')
      petal.innerHTML = artwork
      petal.style.color = color || ''
      petal.style.width = size+'px'
      mark.append(petal)
      const tilt = x < 0 ? -1 : 1
      petal.animate([
        {transform:'scale(.15)',opacity:0,easing:'ease-out'},
        {transform:`translate(${x*.85}px,${y*.85}px) rotate(${tilt*28}deg)`,opacity:1,offset:.4},
        {transform:`translate(${x}px,${y}px) rotate(${tilt*45}deg)`,opacity:1,offset:.63},
        {transform:`translate(${x*1.1}px,${y+4}px) rotate(${tilt*58}deg) scale(.3)`,opacity:0}
      ],{duration:760,delay,fill:'both'}).onfinish = () => petal.remove()
    }
  }

  function plans(){
    story.innerHTML = `
      ${title('When we meet…','I Promise ...')}
      <div class="list">${cfg.promises.map((plan,i) => `
        <button aria-pressed="${data.plans.has(i)}">${art.heart}
          <span>${escape(plan)}</span><i>${art.check}</i></button>`).join('')}
      </div>
      ${button('One more thing')}${flowers('ivory')}`
    $('.list').querySelectorAll('button').forEach((b,i) => b.onclick = () => {
      const checked = !data.plans.has(i)
      if(checked)data.plans.add(i)
      else data.plans.delete(i)
      sounds.mark(checked)
      b.setAttribute('aria-pressed',checked)
      if(checked)bloom(b.querySelector('i'))
      else b.querySelectorAll('.bloom').forEach(petal => petal.remove())
    })
    $('#next').onclick = () => {sounds.rustle(); go(4)}
  }

  function hug(){
    story.innerHTML = `
      ${title('A long-distance hug','<span id="miles"></span>')}
      <div id="pair" role="img" aria-label="The two of us holding hands">
        <i class="wash"></i><i class="pose"></i>${art.spark}
      </div>
      <div class="sendhug">
        <button class="cta" id="hold"><i></i><span>Hold to hug me ${art.heart}</span></button>
        <p class="tap">A tap works too</p>
      </div>`
    const hold = $('#hold'), pair = $('#pair'), miles = $('#miles')
    let pointer = null, auto = false, last = 0, start = 0, beat = -1
    function paint(){
      const d = data.distance
      const pose = d>=.86 ? 3 : d>=.56 ? 2 : d>=.23 ? 1 : 0
      const frameIndex = motion.matches && d<1 ? 0 : pose
      if(Number(pair.dataset.pose)!==frameIndex)pair.dataset.pose = frameIndex
      if(beat!==pose && (pointer!==null || auto)){
        beat = pose
        sounds.heart()
      }
      hold.firstElementChild.style.transform = 'scaleX('+d+')'
      miles.textContent = d>=1 ? '0 km. Right where I want to be.' : fmt(Math.ceil(cfg.distanceKm*(1-d)))+' km between us'
    }
    function reached(play){
      if(play)sounds.arrival()
      pair.setAttribute('aria-label','Together in a long hug')
      const keyboard = document.activeElement===hold && hold.matches(':focus-visible')
      $('.sendhug').innerHTML = `
        <button id="letter">${art.envelope}<span>Open my letter ${art.arrow}</span></button>`
      const letter = $('#letter')
      if(keyboard)letter.focus({preventScroll:true})
      // A touch can finish above the newly revealed envelope. Only a fresh press
      // should open it. Keyboard and assistive clicks don't have a pointer.
      let pressed = false
      letter.onpointerdown = () => { pressed = true }
      letter.onpointercancel = () => { pressed = false }
      letter.onclick = e => {
        if(moving || (e.detail && !pressed))return
        sounds.open()
        moving = true
        letter.classList.add('opening')
        timer = setTimeout(() => go(5),motion.matches?0:830)
      }
    }
    function run(t){
      // Count time between frames even when the browser throttles rendering.
      const elapsed = Math.max(0,t-last)
      last = t
      data.distance = Math.min(1,data.distance+elapsed/(motion.matches?230:auto?1320:2160))
      paint()
      if(data.distance>=1){reached(true);return}
      if(pointer!==null || auto)frame = requestAnimationFrame(run)
    }
    function begin(id){
      if(pointer!==null || auto || data.distance===1)return
      sounds.start()
      pointer = id
      start = last = performance.now()
      frame = requestAnimationFrame(run)
    }
    function release(e){
      if(e.pointerId!==pointer)return
      pointer = null
      if(data.distance===1)return
      if(e.type==='pointerup' && performance.now()-start<340)auto = true
      else {
        cancelAnimationFrame(frame)
        if(e.type==='pointerup')run(performance.now())
        if(data.distance===1)return
        hold.querySelector('span').innerHTML = 'Keep hugging '+art.heart
        $('.tap').textContent = 'Or tap to close the gap'
      }
    }
    hold.onpointerdown = e => {
      if(e.button!==0 || pointer!==null || auto)return
      hold.setPointerCapture(e.pointerId)
      begin(e.pointerId)
    }
    hold.onpointerup = hold.onpointercancel = hold.onlostpointercapture = release
    hold.onclick = e => {
      if(e.detail===0 && pointer===null){begin(null);auto=true}
    }
    hold.oncontextmenu = e => e.preventDefault()
    paint()
    if(data.distance===1)reached(false)
  }

  function letter(){
    story.innerHTML = `
      <div class="letter-scene">
        <article class="paper letter">
          <p class="greeting">${writing(cfg.greeting)}</p>
          ${cfg.paragraphs.map(p => `<p>${writing(p)}</p>`).join('')}
          <p class="signature"><span>— ${from}</span></p>
        </article>
        ${art.portrait}${flowers('ivory')}
      </div>
      <h2 class="ending">${writing(cfg.closing)}</h2>`
  }

  function go(n){
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    storyFade?.cancel()
    storyFade = undefined
    fade.hidden = true
    moving = false
    step = n
    document.body.dataset.step = n
    $('#back').hidden = n===0
    $('#progress').innerHTML = chapters.map((_,i) => `<i class="${i<=n?'filled':''}"></i>`).join('')
    $('#progress').setAttribute('aria-label', (n+1)+' of '+chapters.length+' · '+chapters[n])
    story.setAttribute('aria-label',chapters[n])
    const pages = [cover,album,chat,plans,hug,letter]
    pages[n]()
    window.scrollTo(0,0)
    story.focus({preventScroll:true})
  }

  document.addEventListener('keydown',e => {
    if(moving || e.key!=='Escape' || e.isComposing)return
    const cancel = $('#cancel')
    if(cancel)cancel.click()
    else if(step)$('#back').click()
  })
  go(0)
})()
