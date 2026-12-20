const motion = matchMedia('(prefers-reduced-motion: reduce)');

// A small repeat of loose paper fibres shared by the stationery.
function paperGrain() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 180;
  const ink = tile.getContext('2d');
  if (!ink) return;
  let seed = 7;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let n = 0; n < 13400; n++) {
    ink.fillStyle = n % 2 ? 'rgba(87,50,12,.055)' : 'rgba(255,255,255,.31)';
    ink.fillRect(rand()*180, rand()*180, rand()*1.6, 1);
  }
  ink.strokeStyle = '#784c251c';
  ink.lineWidth = .48;
  for (let n = 0; n < 360; n++) {
    const x=rand()*180, y=rand()*180;
    ink.beginPath();
    ink.moveTo(x,y);
    ink.quadraticCurveTo(x+rand()*5,y+rand()*3,x+rand()*8-3,y+rand()*7-4);
    ink.stroke();
  }
  document.documentElement.style.setProperty('--fibre', 'url(' + tile.toDataURL() + ')');
  return tile;
}

// The water catches light in short broken lines. Wing strokes change shape
// independently of the flight path. Leave the reading surface still.
function morning() {
  const canvas = document.getElementById('air'), ctx = canvas.getContext('2d');
  if (!ctx) return;
  let w, h, portrait, frame, previous = 0;
  const specks = Array.from({length:120}, () => [Math.random(),Math.random(),Math.random()*7,Math.random()]);
  function size() {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    const width=canvas.clientWidth, height=canvas.clientHeight;
    canvas.width=width*d; canvas.height=height*d;
    ctx.setTransform(d,0,0,d,0,0);
    w=width; h=height<=519 && width/height>=4/3 ? height : Math.max(height,475); portrait=w/height<=.8;
  }
  function bird(x,y,r,beat) {
    const up = Math.sin(beat), joint = Math.sin(beat-.72);
    ctx.save();
    ctx.translate(x,y); ctx.rotate(-.12);
    ctx.scale(r,r); ctx.fillStyle='#234252ba';
    ctx.beginPath(); ctx.moveTo(0,.25);
    for (const s of [1,-1]) {
      ctx.quadraticCurveTo(s*.28, -.28-up*.2, s, -.25-joint*.51);
      ctx.quadraticCurveTo(s*.47, -.55-up*.24, 0,.03);
    }
    ctx.lineTo(0,.25); ctx.fill(); ctx.restore();
  }
  function draw(now) {
    frame=requestAnimationFrame(draw);
    if(now-previous<40) return;
    previous=now;
    ctx.clearRect(0,0,w,h);
    const t=now*.001;
    for(const [u,v,ph,amp] of specks) {
      const glow=Math.pow(Math.max(0,Math.sin(t*1.7 + ph)),5);
      if(glow < .09) continue;
      ctx.fillStyle='rgba(255,251,214,'+(.64*glow)+')';
      const x = (portrait?.18+.71*u:.22+.67*u)*w;
      const y = (portrait?.461+.073*v:.549+.114*v)*h;
      ctx.fillRect(x+Math.sin(t+ph)*3,y+Math.sin(t*1.1+ph), (amp*7+2)*glow, .8+amp*.8);
    }
    const start=(portrait?.18:.285), distance=(t*.018+.05)%.96;
    const y0=portrait?.34:.363;
    ctx.globalAlpha=Math.max(0,Math.min(1,distance*25,(.58-distance)*14));
    if(distance<.58) {
      const wing=Math.max(5,Math.min(w*.012,13));
      for(const [dx,dy,scale,speed] of [[0,0,1,4.3],[1.4,-1.25,.73,4.7],[-1.8,.3,.64,4.9]]) {
        bird((start+distance)*w+dx*wing*1.6,(y0+.012*Math.sin(t*.42+dx)-.056*distance)*h+dy*wing,scale*wing,t*speed+dy);
      }
    }
    ctx.globalAlpha=1;
  }
  function play() {
    cancelAnimationFrame(frame);
    if(!motion.matches && !document.hidden && ['cover','letters','sealed'].includes(document.body.dataset.screen)) {
      frame=requestAnimationFrame(draw);
    }
  }
  size(); play();
  window.addEventListener('resize',size);
  motion.addEventListener('change',play);
  document.addEventListener('visibilitychange',play);
  new MutationObserver(play).observe(document.body,{attributes:true,attributeFilter:['data-screen']});
}
const fibre=paperGrain();
morning();

// Each half is a continuous strand from the edge of the packet through
// a loop to its free end. Draw the glint and the twisted fibres on the path.
function tieCord() {
  const svg = document.getElementById('thread');
  const ns='http://www.w3.org/2000/svg';
  function silk() {
    const g=document.createElementNS(ns,'g');
    const paths=[];
    for (const [colour,width,dash] of [['#75190e',7],['url(#silk)',5.8],['#ff8660',1.7],['#ffe0b8',.9]]) {
      const p=document.createElementNS(ns,'path');
      p.setAttribute('stroke',colour);
      p.setAttribute('stroke-width',width);
      if(width<2) p.setAttribute('transform','translate(0,-1.25)');
      if(width<1) p.setAttribute('stroke-dasharray','.7 3.4');
      g.appendChild(p); paths.push(p);
    }
    svg.querySelector('#linework').append(g);
    return d => paths.forEach(path => path.setAttribute('d',d));
  }
  const left=silk(), right=silk(), knot=svg.querySelector('#knot');
  // Six cubics per strand, ordered from the packet edge to the tip.
  const closed=[
    [-3,234, 70,230,239,241,321,235, 267,187,196,174,199,211, 202,246,276,229,322,235,
     289,242,267,268,239,284, 214,300,175,291,160,310],
    [603,230, 534,229,412,239,326,235, 373,206,425,162,450,193, 476,235,382,235,326,234,
     378,246,380,286,425,291, 453,295,490,282,504,300]
  ];
  const undone=[
    [-3,234, 70,230,244,242,318,235, 335,232,339,236,339,240, 339,247,334,246,323,247,
     270,256,253,301,191,321, 109,348,46,330,-28,369],
    [603,230, 530,229,402,240,328,236, 311,232,309,236,309,241, 310,246,321,246,331,248,
     412,253,476,294,543,331, 584,355,627,350,713,372]
  ];
  const lerp=(a,b,t)=>a+(b-a)*t;
  return (progress,dir=1) => {
    const loosen=Math.min(1,progress/.62), away=Math.max(0,(progress-.62)/.38);
    const pull=away*away;
    [left,right].forEach((line,i)=>{
      const side=i*2-1, lead=dir===side;
      const k=lead?Math.min(1,loosen*1.4):Math.pow(loosen,1.55);
      const d=closed[i].map((c,j)=>{
        const forward=j%2===0;
        const mid=lerp(c,undone[i][j],k);
        const offset=forward?side*410*pull:pull*(125-5*j)+Math.sin(away*Math.PI)*j*1.8;
        return (mid+offset).toFixed(1);
      });
      line('M'+d.slice(0,2).join(' ')+'C'+d.slice(2).join(' '));
    });
    knot.style.transform='rotate('+(-dir*loosen*85)+'deg) scale('+Math.max(0,1-Math.pow(loosen,3))+')';
    svg.style.opacity=Math.min(1,(1-progress)*7);
  };
}
