// The sky outlives the chapters. Distant stars, airborne lanterns and near
// motes move at different depths. Only short-lived effects go over the text.
function nightSky(reduced) {
  const sky = document.getElementById('sky');
  const fx = document.getElementById('sparks');
  const back = sky.getContext('2d'), front = fx.getContext('2d');
  const world = document.querySelector('.world');
  const random = Math.random, tau = Math.PI * 2;
  const group = (n, fn) => Array.from({length:n}, (_,i) => fn(i));
  const stars = group(340, i => ({
    x:random(), y:random(), size: i%13 ? .7+random() : 2.4+random()*3.75,
    z:.25+random()*.75, phase:random()*tau
  }));
  const embers = group(26, () => ({x:random(),y:random(),z:random(),phase:random()*tau}));
  let width, height, starCount, last = 0, frame, time = 0, scene, depth = 1;
  let aimX = 0, aimY = 0, x = 0, y = 0, travel = 0, direction = 1;
  const sparks = [];
  let shooting = null, clearTrail = false;
  // Horizontal position, starting height and proximity. Keep the middle clear.
  const lamps = [
    [.09,.23,1], [.91,.46,.85], [.14,.71,.54],
    [.86,.09,.52], [.76,.75,.42], [.23,.44,.4]
  ];

  // Paint the paper folds and flame once, then reuse the little lantern at different scales.
  const lantern = document.createElement('canvas');
  lantern.width = lantern.height = 256;
  const paint = lantern.getContext('2d');
  paint.translate(128,128);
  const light = paint.createRadialGradient(0,0,6,0,0,123);
  light.addColorStop(0,'#fff6b4'); light.addColorStop(.16,'#ffb253b0');
  light.addColorStop(.4,'#ff874436'); light.addColorStop(1,'#ff603000');
  paint.fillStyle = light; paint.fillRect(-128,-128,256,256);
  const shade = paint.createLinearGradient(0,-34,0,32);
  shade.addColorStop(0,'#ff9250'); shade.addColorStop(.55,'#ffca61');
  shade.addColorStop(.84,'#fff4bb'); shade.addColorStop(1,'#e47a38');
  paint.fillStyle = shade;
  paint.beginPath();
  paint.moveTo(-14,27); paint.quadraticCurveTo(-25,0,-20,-27);
  paint.quadraticCurveTo(0,-35,19,-27); paint.quadraticCurveTo(25,0,14,27);
  paint.quadraticCurveTo(0,31,-14,27); paint.fill();
  paint.fillStyle = '#ff653b55';
  paint.beginPath(); paint.moveTo(14,27); paint.lineTo(7,27);
  paint.lineTo(12,-26);paint.lineTo(19,-27);paint.closePath();paint.fill();
  paint.strokeStyle='#fff4c676';
  paint.beginPath();paint.moveTo(-12,-26);paint.lineTo(-9,26);paint.stroke();
  paint.strokeStyle='#ffe6b547';
  for (let i=0; i<6; i++) {
    const y=i*8-22;
    paint.beginPath();paint.moveTo(-16,y);paint.quadraticCurveTo(0,y+3,16,y);paint.stroke();
  }
  paint.fillStyle = '#a1411c'; paint.beginPath();paint.ellipse(0,27,14,3,0,0,tau);paint.fill();
  paint.fillStyle = '#fffccd';paint.beginPath();paint.ellipse(0,19,4,10,0,0,tau);paint.fill();

  // Reuse a soft point of light for the moving foreground and the star trails.
  const glow = document.createElement('canvas');
  glow.width = glow.height = 80;
  const brush = glow.getContext('2d');
  const halo = brush.createRadialGradient(40,40,0,40,40,40);
  halo.addColorStop(0,'#fff'); halo.addColorStop(.12,'#fff5bd');
  halo.addColorStop(.24,'#ffca69a8');halo.addColorStop(.54,'#ff974536');halo.addColorStop(1,'#ff974500');
  brush.fillStyle=halo;brush.fillRect(0,0,80,80);

  function resize() {
    width = innerWidth; height = innerHeight;
    starCount = Math.min(stars.length,Math.max(102,Math.round(width*height/4700)));
    const scale = Math.min(devicePixelRatio,1.6);
    for (const ctx of [back,front]) {
      ctx.canvas.width = width*scale; ctx.canvas.height = height*scale;
      ctx.setTransform(scale,0,0,scale,0,0);
    }
    draw();
  }
  function glint(ctx,x,y,r) {
    ctx.drawImage(glow,x-2*r,y-2*r,r*4,r*4);
    ctx.beginPath();
    ctx.moveTo(x-r,y); ctx.lineTo(x-.17*r,y-.12*r);ctx.lineTo(x,y-1.35*r);
    ctx.lineTo(x+.17*r,y-.12*r);ctx.lineTo(x+r,y);ctx.lineTo(x+.17*r,y+.12*r);
    ctx.lineTo(x,y+1.35*r);ctx.lineTo(x-.17*r,y+.12*r);ctx.closePath();ctx.fill();
  }
  function draw() {
    back.clearRect(0,0,width,height);
    back.fillStyle = '#fff1c7';
    const dawn = scene === 'end';
    const offset = Math.min(width,900)*.18*direction*travel;
    for (let i=0; i<starCount; i++) {
      const s = stars[i];
      const px = (s.x*width + (x*17 + offset)*s.z + width)%width;
      const py = s.y*height + y*13*s.z;
      const gap = Math.min(1,Math.abs(px/width-.5)*2.7+.16);
      back.globalAlpha = (.56 + .37*Math.sin(s.phase+time*s.z*2.3))*gap*(dawn?.48:1);
      if (s.size > 2) glint(back,px,py,s.size);
      else back.fillRect(px,py,s.size,s.size);
    }
    if (depth > .01) {
      for (let i=0; i<lamps.length; i++) {
        const [left,start,near] = lamps[i];
        const a = (time/(68-30*near)+start)%1;
        const px = (left + Math.sin(time*.22+i*4)*.02)*width + (offset+x*23)*near;
        const py = (1.04 - a*1.1)*height + y*10;
        const distance = Math.abs(px/width-.5);
        const gap = Math.min(1,Math.max(0,(distance-(width<650?.31:.14))*10));
        if (!gap) continue;
        const size = Math.min(138,width*.21)*near*(.84+a*.43);
        const strength = Math.min(1,a*10,(1-a)*10)*depth*gap;
        back.globalAlpha = strength*(.76+.09*Math.cos(time*3+i));
        back.save();back.translate(px,py);back.rotate(Math.sin(time*.8+i)*.12);
        back.drawImage(lantern,-size/2,-size/2,size,size);back.restore();
      }
    }
    for (const f of embers) {
      const p = (f.y+time*(.012+f.z*.032))%1;
      const px = f.x*width + Math.sin(time*.82+f.phase)*22 + x*35*f.z + offset*f.z;
      const py = height*(1.02-p*.53) + Math.cos(time+f.phase)*11;
      const size = 6 + f.z*f.z*16;
      const gap = Math.min(1,Math.abs(px/width-.5)*3);
      back.globalAlpha = Math.max(0,Math.sin(f.phase+time*1.6))*(1-p)*(.4+depth*.38)*gap;
      back.drawImage(glow,px-size/2,py-size/2,size,size);
    }
    back.globalAlpha = 1;
    if (shooting && time < shooting.end) {
      const t = 1-(shooting.end-time)/1.28;
      const px = width*(.97-t*.8), py = height*(shooting.top+t*.36);
      const tail = back.createLinearGradient(px,py,px+width*.19,py-height*.0855);
      tail.addColorStop(0,'#fff9d4');tail.addColorStop(1,'#ffdf9200');
      back.strokeStyle=tail;back.globalAlpha=Math.sin(t*Math.PI);
      back.beginPath(); back.moveTo(px,py);back.lineTo(px+width*.19,py-height*.0855);back.stroke();
      glint(back,px,py,6);
    } else if (time > (shooting?.end ?? -8)+10 && !reduced.matches) shoot();
    if (!clearTrail && !sparks.length) return;
    front.clearRect(0,0,width,height);
    clearTrail=sparks.length>0;
    front.fillStyle='#fff5cd';
    for (let i=sparks.length-1; i>=0; i--) {
      const s=sparks[i], t=(time-s.birth)/s.life;
      if (t >= 1) { sparks.splice(i,1); continue; }
      const dist=1-(1-t)**3;
      front.globalAlpha=(1-t)**1.4;
      glint(front,s.x+s.dx*dist,s.y+s.dy*dist+32*t*t,s.r*(1-.65*t));
    }
  }
  function shoot() { if (!reduced.matches) shooting = {end:time+1.28,top:random()*.12}; }
  function burst(px,py,count=16,range=84) {
    if (reduced.matches) return;
    for(let i=0;i<count && sparks.length<200;i++) {
      const angle = random()*tau, v = range*(.23+random()*.77);
      sparks.push({x:px,y:py,dx:Math.cos(angle)*v,dy:Math.sin(angle)*v-12,
        birth:time,life:.52+random()*.61,r:1+random()*4.8});
    }
  }
  function animate(now) {
    frame=requestAnimationFrame(animate);
    if (now-last<1000/42) return;
    const dt=Math.min(.05,(now-last)/1000);
    last=now;time+=dt;
    x+=(aimX-x)*dt*3.2;y+=(aimY-y)*dt*3.2;
    const target = {welcome:1,letter:.42,flight:.88,cards:.28,letters:.28,song:.34}[scene] || 0;
    depth+=(target-depth)*dt*2.6;
    travel*=Math.exp(-dt*4.6);
    draw();
  }
  function run() {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    if (reduced.matches) {
      sparks.length=0; shooting=null; travel=x=y=0;
      depth=['welcome','flight'].includes(scene)?1:0;
      draw();
    } else {
      last=performance.now();
      frame=requestAnimationFrame(animate);
    }
  }
  function change(name,dir=0) {
    scene=name;direction=dir;travel=dir?1:0;
    if (reduced.matches) run();
  }
  document.addEventListener('pointermove',e=>{
    if (reduced.matches) return;
    aimX=.5-e.clientX/width;aimY=.5-e.clientY/height;
    world.style.setProperty('--x', aimX+'');
    world.style.setProperty('--y', aimY+'');
  },{passive:true});
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',run);
  reduced.addEventListener('change',run);
  scene=document.body.dataset.scene;
  resize();run();
  return {burst,shoot,change,glint};
}
