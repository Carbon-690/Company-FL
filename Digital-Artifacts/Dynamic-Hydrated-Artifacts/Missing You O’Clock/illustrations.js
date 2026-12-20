// All artwork shares one coordinate system. Feet sit on the local baseline.
// The same props and characters can appear at different times and scales.
(() => {
  const ink='#5c3c33', cream='#fff6da', coral='#dd5b43', sky='#83afba';
  const group=(x,y,contents,scale=1,angle=0,attr='')=>
    `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})" ${attr}>${contents}</g>`;
  const path=(d,fill='none',attr='')=>`<path d="${d}" fill="${fill}" ${attr}/>`;
  const oval=(x,y,w,h,fill,attr='')=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${fill}" ${attr}/>`;
  const rect=(x,y,w,h,r,fill,attr='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${attr}/>`;
  const colors=(id,...stops)=>`<linearGradient id="${id}" x2="0" y2="1">${stops.map((s,i)=>`<stop offset="${i/(stops.length-1)}" stop-color="${s.replace('~','')}" stop-opacity="${s.startsWith('~')?0:1}"/>`).join('')}</linearGradient>`;
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const flat='stroke="none"';
  const gradients=colors('fur','#fffdf0','#fff7df','#f6d4a5')+colors('plush','#fffae3','#efd09e')+
    colors('glassDay','#91c8d6','#ffeac1')+colors('glassNight','#242447','#525d89')+
    colors('dawn','~#b0d7da','#b0d7da','#fbe6b4')+colors('dusk','~#ac88a6','#f3a394','#ffdb91')+
    colors('hill','#b3bb72','#d1ce80','#f7de9f','#fff4d9')+colors('darkHill','#44567a','#36415f','~#26314b')+
    colors('red','#ff9265','#d85443')+colors('table','#e2a568','#f6c78d','~#ffe3ba')+
    colors('nightTable','#995864','#674355','~#34314a')+colors('teal','#92bfc5','#5f8f9e')+
    colors('sofa','#d48061','#af5141')+colors('blanket','#90b3bc','#7199a5')+
    colors('mail','#fff9dd','#f9d799')+colors('lamps','#ffbc56','#fff6bf');
  const defs=document.createElementNS('http://www.w3.org/2000/svg','defs');
  defs.innerHTML=gradients+'<radialGradient id="glow"><stop stop-color="#ffda91" stop-opacity=".7"/><stop offset="1" stop-color="#ffb15a" stop-opacity="0"/></radialGradient>';
  document.querySelector('.defs').append(defs);
  const heart=(x,y,s=1,c=coral,angle=0)=>group(x,y,
    path('M0 10C-5 5-16-1-12-8Q-7-15 0-7C8-20 24-8 0 10Z',c,'stroke-width="1.5"'),s,angle);
  const spark=(x,y,s=1,c='#fbd584')=>group(x,y,path('M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12',c,flat),s,0,'class="spark"');
  const cloud=(x,y,s=1)=>group(x,y,path('M-66 9Q-63 1-46 0Q-48-14-28-9C-24-41 25-43 28-12Q46-19 48 0Q67-1 73 6Q18 12-66 9Z','#fffbe7',flat)+path('M-42 16h33m12-2h9','none','stroke="#fffbe7" stroke-width="3"'),s,0,'opacity=".84"');
  const shadow=(x,y,w,h=8)=>oval(x,y,w,h,'#733d32',flat+' opacity=".19"');
  const cheeks=(x,y)=>[-1,1].map(i=>group(i*x,y,oval(0,0,11,6,'#ffa68a',flat+' opacity=".84"')+path('M-4-2l-2 3m7-3-2 4m7-3L4 2','none','stroke="#eb846d" stroke-width="1.3"'))).join('');
  // Expressions and gestures are separate parts, including the eyelids, ears, arms and scarf.
  function face(mood){
    const sleepy=mood==='sleep', happy=mood==='happy';
    const eyes=[-1,1].map(i=>group(19*i,0,
      sleepy?path('M-5 0q5 6 10 0'):happy?path('M-5 1q5-8 10 0'):
      oval(0,0,3.5,5,'#422e2b',flat)+oval(1,-2,.95,1.3,'#fff',flat))).join('');
    const mouth=sleepy?oval(1,10,2.6,3,ink,flat):path('M-6 9q3 4 6 0q4 4 7 0M0 5v4','none','stroke-width="2"');
    return cheeks(32,8)+'<g class="eyes">'+eyes+'</g>'+path('M-4 4Q0 1 4 4Q1 10-4 4','#573931',flat)+mouth;
  }
  function bear({blue=false,mood='',pose='',tilt=0,look=0}={}){
    const scarf=blue?'#679bb1':'#e65a40', trim=blue?'#356583':'#b33d2e';
    const ears=[-1,1].map(i=>group(42*i,-31,oval(0,0,15,16,'url(#fur)')+oval(0,0,8.4,9.5,'#f3b487',flat))).join('');
    const head=ears+path('M-55 5C-56-29-34-49-6-49Q-9-57 1-51Q8-60 10-48C39-46 57-21 56 7C57 33 32 43 1 43C-30 43-56 36-55 5Z','url(#fur)')+
      path('M-48 17Q-39 39 0 39Q34 39 46 23Q38 41 0 42Q-43 43-48 17','#eebf90',flat+' opacity=".6"')+
      group(look,7,face(mood));
    const body=path('M-24-58C-46-41-44-8-32-4Q-5 6 31-2C47-4 43-39 26-55Z','url(#plush)')+
      oval(0,-19,21,16,'#fff5d9',flat)+path('M-27-44Q-56-38-62-20L-48-21L-46-15Q-36-26-12-31Z',scarf)+
      path('M-32-53C-49-47-35-33-8-33Q31-31 38-43Q41-48 32-53Z',scarf)+path('M-33-43Q-9-34 18-41','none','stroke="'+trim+'" stroke-width="2"');
    const arms=[-1,1].map(i=>group(0,0,
      pose==='pour'&&i===1?'':pose==='wave'&&i===1?'<g class="waving">'+path('M28-34Q43-65 54-52C61-42 46-23 32-19','url(#fur)')+'</g>':
      path('M31-34C44-25 41-12 30-13Q19-14 19-26','url(#fur)'),i+' 1')).join('');
    const feet=[-1,1].map(i=>group(i*28,-9,oval(0,0,13.7,16,'url(#fur)')+oval(0,2,6,6.4,'#efa880',flat)+oval(0,-7,2.5,2.5,'#efa880',flat),1,i*24)).join('');
    return body+group(0,-84,'<g class="head">'+head+'</g>',1,tilt)+arms+feet;
  }
  function plant(x,y,s,night=false){
    const leaf=night?'#4c7981':'#749865',light=night?'#8ca888':'#a2b55e';
    return group(x,y,path('M-3-22Q-2-58 5-87M-2-27Q-3-54-27-67M0-33Q7-63 25-69','none','stroke="#53663c"')+
      [[-8,-41,-64],[-15,-58,-42],[3,-69,28],[11,-48,57],[1,-78,-11],[26,-68,57]].map(([a,b,r],i)=>group(a,b,
        path('M0 0Q-19-16 0-32Q17-11 0 0Z',i%2?leaf:light,'stroke="#4c6546" stroke-width="1.7"')+path('M0 0V-20','none','stroke="#546748" stroke-width="1.5"'),1,r)).join('')+
      path('M-21-32L-16-2Q0 4 17-2L21-32Z','#d87b54')+rect(-24,-37,48,9,3,'#f3a677')+
      path('M-15-21l7 6 8-6 8 6 8-6','none','stroke="#ffdfb1"'),s);
  }
  const bird=(x,y,s=1)=>group(x,y,path('M-13-4Q-3-6 0 3Q3-6 15-8','none','stroke-width="2.1"'),s);
  function plane(x,y,s=1,angle=0){
    return group(x,y,path('M-41-7L41-21L-9 19L-13 4Z','#fff9df')+path('M-13 4L41-21L-5 10L-9 19Z','#e4b781')+
      path('M-5 10L41-21L13 24Z','#fff8d8')+heart(10,8,.38,coral,-16),s,angle);
  }
  function stars(){
    return repeat(29,i=>oval((i*137+21)%470,(i*i*23+67)%185+14,1+i%2*.5,1+i%2*.5,'#ffe6aa',flat))+
      [[72,91,.7],[168,41,.5],[317,72,.8],[271,121,.55],[418,57,.68],[52,176,.4]].map(a=>spark(...a)).join('');
  }
  function moon(x,y,r=1){
    return group(x,y,oval(0,0,70,70,'url(#glow)',flat+' opacity=".48"')+path('M12-25A26 26 0 1 0 24 13Q-9 12 12-25','#ffdd86','stroke="#ffe8a9"'),r);
  }
  function houses(y,night=false){
    const colors=night?['#62648a','#494f73','#434965']:['#fce0a7','#e8b27a','#f9e4b0'];
    return group(0,y,repeat(15,i=>{
      const h=22+i*13%36;
      return group(i*34-5,-h,rect(0,0,31,h,1,colors[i%3])+rect(21,-12,5,14,0,colors[i%3])+
        path('M-4 1L12-13H22L35 1Z',night?'#3a395a':['#be7452','#8c9382','#d09265'][i%3])+
        repeat(3,j=>rect(5+j*9,5,4,7,1,night?((i*j)%4?'#ffca73':'#373857'):'#987859')));
    }),1,0,flat);
  }
  function flower(x,y,s,r,c='#fffbce'){
    return group(x,y,path('M0 0Q-3-7 1-19M0-6Q-10-6-11-14Q-3-14 0-6M0-4Q7-12 10-10Q8-3 0-4','#799551','stroke="#6c8348" stroke-width="1.45"')+
      group(1,-20,repeat(5,i=>group(0,0,oval(0,-4,3.1,4.6,c,flat),1,i*72))+oval(0,0,3.4,3.6,'#eb9a36',flat)),s,r);
  }
  function hill(end=false){
    const top=end?stars()+moon(116,84,1.1):
      rect(0,0,480,250,0,'url(#dawn)',flat)+cloud(35,123,1.35)+cloud(396,102,1.2)+cloud(228,82,.5)+
      oval(369,137,46,46,'#fff1af',flat)+bird(42,60,.7)+bird(69,75,.54);
    const range=path('M0 161Q64 130 156 186Q233 202 314 161Q406 118 480 148V253H0',end?'#444973':'#96b9ac',flat)+
      path('M0 190Q139 137 262 194Q369 211 480 171V257H0',end?'#33395d':'#819e7c',flat)+
      houses(232,end)+repeat(16,i=>oval(i*32,225+(i*23%8),22,11+i*17%18,end?'#2e3456':'#839c60',flat))+
      path('M0 231Q71 208 188 218Q340 194 480 226V400H0',end?'url(#darkHill)':'url(#hill)',flat);
    const grass=repeat(62,i=>{
      const x=i*127%484,y=231+(i*43%109);
      return group(x,y,path('M-4 0l-3-4m6 3 2-7m3 8 3-3','none','stroke="'+(end?'#91a191':'#78874f')+'" stroke-width="2" opacity=".56"'),.6+i%5/10);
    });
    const flowers=repeat(29,i=>{
      const x=(i*137+7)%480,y=252+(i*43%103);
      return x>115&&x<348&&y<315?'':flower(x,y,.55+(i%5)*.19,i*19%60-30,i%4?'#fffada':'#f68c51');
    });
    const pair=end?shadow(240,280,141,12)+group(181,273,bear({mood:'happy',tilt:8}),1.08)+group(302,273,bear({blue:true,mood:'happy',tilt:-9}),1.08)+group(240,91,heart(0,0,1.25,coral,-6),1,0,'class="love"')+plane(358,316,.85,20):
      shadow(183,286,104,13)+group(173,277,bear({tilt:-9,look:10}),1.33)+
      path('M-9 101C61 108 77 15 153 39S232 98 248 68C262 43 216 31 220 60S274 91 318 58','none','stroke="#785746" stroke-width="2.1" stroke-dasharray="5 7"')+
      group(353,38,plane(0,0,1.09,-9),1,0,'class="airmail"')+spark(316,17,.57,'#df903b');
    return top+range+grass+pair+flowers;
  }
  function windowView(x,y,night=false) {
    return group(x,y,rect(0,0,186,155,8,night?'#9d7870':'#e7a770')+
      rect(8,8,170,141,4,night?'url(#glassNight)':'url(#glassDay)')+
      (night?moon(125,45,.75)+spark(48,23,.42)+spark(35,63,.55)+spark(145,79,.32):
        oval(128,54,26,26,'#fff4ae',flat)+cloud(42,88,.58)+bird(56,39,.49))+
      path('M9 119Q46 74 89 106T177 101V145H9Z',night?'#333953':'#92a485',flat)+
      path('M92 9V146M9 85H177','none','stroke="'+(night?'#d8996c':'#ffedc1')+'" stroke-width="7"')+
      rect(-11,147,208,12,4,night?'#996863':'#f6c38b')+
      path('M-6 0H41C28 39 57 92 24 140Q18 148-8 138Q1 69-6 0Z',night?'#797089':'#e9aa76')+
      path('M8 8Q20 66 10 98M26 17Q36 81 21 121','none','stroke="#fff3c5" opacity=".49" stroke-width="4"')+
      path('M-11-2H193','none','stroke-width="6"'));
  }
  function bed(night=false){
    const dark=night?'#474b67':'#a85e3e';
    return windowView(53,25,night)+plant(387,203,.84,night)+
      rect(52,165,358,134,23,dark)+rect(64,178,334,104,11,night?'#956462':'#e9a470')+
      rect(30,229,390,82,24,dark)+rect(30,219,390,65,24,night?'#b2a4ab':'#ffdfa8')+
      '<g class="pillow">'+path('M93 213Q84 158 104 134Q99 116 122 123Q211 107 289 138Q319 129 305 160Q323 231 285 238H101Z',night?'#d0c4c0':'#fff3d8')+
      path('M116 139l15 13m143 1 15-4m-176 32q4 9 13 10','none','stroke="#d09f7e"')+'</g>'+
      group(201,273,'<g class="sleeping">'+bear({mood:'sleep',tilt:-13})+'</g><g class="awake">'+bear({look:10,tilt:8})+'</g>',1.33)+
      path('M32 251Q56 197 177 216T357 231Q399 226 418 245L432 311Q259 337 18 309Z',night?'#6e789a':'url(#blanket)')+
      repeat(6,i=>path('M'+(82+i*55)+' 238l-8 75','none','stroke="#fff7d8" opacity=".42" stroke-width="3"'))+
      path('M46 277Q183 275 416 292M38 300Q240 303 416 313','none','stroke="#fff8d7" stroke-width="4" opacity=".43"')+
      path('M35 232C102 182 269 237 379 215Q407 207 415 241C324 266 101 209 33 261Q17 243 35 232Z',night?'#a4a6ba':'#bfdbcc')+
      group(147,224,oval(0,0,17,12,'url(#fur)'),1,-13)+group(246,231,oval(0,0,17,12,'url(#fur)'),1,12)+
      rect(322,247,137,75,12,dark)+rect(340,278,103,32,7,night?'#805460':'#d48a57')+
      oval(391,294,6,6,'#f5bb66')+path('M317 268Q308 268 310 257L332 223Q333 219 342 219H429Q436 219 440 225L465 257Q469 268 459 268Z',night?'#9d6b62':'#f4c58a')+
      group(387,242,'<g class="device">'+rect(-35,-14,70,31,7,'#46393e')+rect(-35,-18,70,31,7,night?'#7184a5':'#736977')+
      rect(-29,-14,58,22,4,'#fff0bc','class="screen" stroke="none"')+heart(0,-4,.69)+'</g>',1,-6)+
      '<g class="dream">'+path('M94 81h18L97 102h21M121 50h24l-22 25h27','none','stroke="'+(night?'#ffe4ad':'#756158')+'" stroke-width="3.2"')+'</g>'+
      group(302,123,heart(0,0,1.04,coral,13),1,0,'class="hello"');
  }
  function steam(x,y,s=1){
    return group(x,y,'<g class="vapour">'+path('M-8-4C6-18-23-23-6-43M7-8C21-23-2-25 11-36','none','stroke="#fffef4" stroke-width="4"')+'</g>',s);
  }
  function mug(x,y,blue=false,s=1,empty=false){
    return group(x,y,
      group(0,0,path('M-29-42C-63-52-56-16-26-15L-25-24C-47-27-46-40-29-33Z',blue?sky:'#e58859'),blue?'-1 1':1)+
      path('M-33-48Q-34-5-18-2Q2 3 20-2Q34-5 33-48Z',blue?'url(#teal)':'url(#red)')+
      oval(0,-48,33,10,cream)+oval(0,-47,28,7,'#e5c7a4',flat)+
      '<g class="'+(empty?'refill':'full')+'">'+oval(0,-46,27.4,6.5,'#9c5432',flat)+path('M-18-46q7-4 20-3','none','stroke="#ffe198" stroke-width="2"')+'</g>'+
      heart(0,-22,.92,'#fff2cb',-7)+path('M-25-32l2 11','none','stroke="#fff7cd" stroke-width="3" opacity=".7"')+
      '<g class="'+(empty?'secondSteam':'firstSteam')+'">'+steam(0,-53)+'</g>',s);
  }
  function tea(){
    const pot=path('M-38-58C-93-91-88-2-39-15L-35-25C-73-19-72-67-40-48Z','#b86a46')+
      path('M28-46Q44-36 62-61L78-59C70-45 67-10 35-15Z','#fff4d0')+
      path('M-25-64C-57-54-69-1-12 0H20C63-3 58-50 25-64Z','url(#mail)')+
      path('M-49-36Q0-23 48-36M-41-12Q9 0 41-13','none','stroke="#d26948" stroke-width="4"')+
      oval(0,-81,9,8,'#ba6441')+path('M-32-62Q-18-83 14-76Q28-72 32-62Q9-54-32-62Z','#dd7446')+
      repeat(3,i=>heart(i*24-24,-21,.42,coral));
    return windowView(67,22)+plant(407,234,.96)+group(132,232,bear({look:10,tilt:5,pose:'pour'}),1.17)+
      group(164,194,'<g class="reach">'+path('M-2-11Q10-14 32-9V9Q13 16-3 11','url(#fur)')+'</g>')+
      path('M38 221Q221 193 443 221L485 310V340H-5V310Z','url(#table)',flat)+
      path('M18 221Q221 193 460 221M16 307Q239 324 462 307','none','stroke="#ae6a46" stroke-width="2.2"')+
      [126,338].map(x=>shadow(x,287,72)+oval(x,280,64,16,'#ffedc4')+oval(x,280,50,11,'#dfae78',flat)).join('')+
      mug(126,278,false,1.19)+mug(338,278,true,1.19,true)+
      path('M338 156Q341 169 338 186L338 222','none','class="stream" stroke="#ab5428" stroke-width="7" pathLength="1"')+
      group(338,157,'<g class="pourPot">'+group(-74,60,pot+oval(-70,-35,12,13,'url(#fur)'))+'</g>')+
      group(365,141,heart(0,0,.75,coral,8),1,0,'class="hello"');
  }
  const cat=path('M-20 0Q-50-3-39-28C-35-37-26-33-31-23Q-39-10-16-10','url(#mail)')+
      path('M-21-29L-23-54L-9-44Q-1-47 9-44L22-54L19-29Q28-13 19 0H-18Q-28-10-21-29Z','url(#mail)')+
      path('M-13-30l5-1m16 0 6 1M-3-24q3 3 6 0M-5-8v7M5-8v7')+path('M-8-44v7m7-7v9m8-9v6','none','stroke="#da8646" stroke-width="3.2"');
  function walk(){
    const shop=rect(18,120,245,166,2,'#f6d098')+rect(40,162,88,122,5,sky)+rect(51,175,66,62,2,'#fef1c9')+
      path('M84 175v61m-33-30h66M64 254h40')+oval(112,246,4,4,ink)+rect(147,166,92,78,4,'#93b6b2')+
      path('M167 207l19-23m5 15 13-16','none','stroke="#fff5d5" stroke-width="5" opacity=".65"')+
      rect(139,236,107,11,3,'#b77648')+rect(27,66,227,44,3,'#edac68')+
      repeat(9,i=>path('M'+(28+i*25)+' 97h25l'+(i*2-7)+' 46q-13 19-27 0Z',i%2?'#ffe6b0':'#d66549'))+
      group(139,78,heart(0,0,1.14,'#fff3c7'),1,0,'class="shopHeart treat"');
    return rect(0,0,480,231,0,'url(#dawn)',flat)+cloud(372,68,1.07)+group(371,53,face('happy'),.66,0,'class="cloudFace treat"')+
      houses(236)+path('M0 242Q151 209 480 213V292Q249 343 0 300Z','#e8bd84',flat)+
      shop+group(334,160,plant(0,118,1.72))+
      '<g class="flowers treat">'+repeat(7,i=>flower(149+i*14,237,.64+i%3*.2,i*10-30,i%2?coral:'#fffde1'))+'</g>'+
      group(68,287,'<g class="kitty treat">'+cat+'</g>')+shadow(277,295,68)+group(271,289,bear({tilt:-8,look:-10,pose:'wave'}),.92)+
      shadow(416,289,43)+group(416,288,plant(0,0,.8)+flower(0,-55,1.5,10,coral)+path('M9-52Q3-71 28-70Q24-52 9-52Z','#9fbb63','class="newLeaf treat"'))+
      group(285,84,bird(0,0,1)+bird(22,-21,.7));
  }
  function bench(){
    return rect(0,0,480,253,0,'url(#dusk)',flat)+oval(320,137,57,57,'#ffedb7',flat)+cloud(65,93,.85)+
      cloud(414,136,.9)+bird(248,72)+bird(222,68,.68)+houses(204,true)+
      path('M0 198Q206 209 480 198V314Q222 333 0 307Z','#926575',flat)+
      shadow(240,301,197,15)+path('M54 289V75Q54 31 100 45Q119 49 119 64','none','stroke-width="7"')+
      oval(119,86,68,68,'url(#glow)',flat+' class="lampLight"')+path('M98 77L106 113H130L139 77Z','url(#lamps)')+
      path('M92 78L118 58L144 78ZM105 112h26M43 288l6-29h10l7 29Z',ink)+
      rect(117,175,12,123,3,'#6a4544')+rect(371,175,12,123,3,'#6a4544')+
      repeat(3,i=>rect(99,168+i*27,301,21,3,'#cc7f4f')+oval(122,178+i*27,2.8,2.8,ink,flat)+oval(377,178+i*27,2.8,2.8,ink,flat))+
      rect(89,243,322,18,4,'#dc9960')+group(197,243,bear({tilt:6,look:10}),.99)+
      '<g class="beside">'+group(307,243,bear({mood:'happy',blue:true,tilt:-7}),.99)+heart(257,103,.87,coral,-7)+'</g>'+
      repeat(8,i=>flower(i*57+42,312,.8,i*12%47-25))+
      path('M309 186Q424 123 379 52C358 30 336 52 345 69C313 46 296 89 347 94Q384 108 423 39','none','class="trail" pathLength="1" stroke="#fff5b4" stroke-width="3"');
  }
  // The fireflies travel above both layers of glass and settle around the memory.
  function fireflies(){
    const halo=(id,core,edge)=>`<radialGradient id="${id}"><stop stop-color="${core}"/><stop offset=".45" stop-color="${edge}" stop-opacity=".46"/><stop offset="1" stop-color="${edge}" stop-opacity="0"/></radialGradient>`;
    const night='<defs>'+colors('haze','~#d07987','#d08484','#f4b474')+
      colors('meadow','#40546a','#283850','#24304a','~#303051')+
      colors('jarTint','#b1e2e2','#77bbc6','#659cb1')+
      halo('firelight','#fffdd2','#ffc13e')+halo('warmGrass','#e7b353','#d49344')+
      halo('afterglow','#ffd392','#fd9286')+'</defs>'+
      rect(0,95,480,211,0,'url(#haze)',flat+' opacity=".63"')+
      stars()+moon(69,97,.93)+
      path('M0 226Q60 186 139 225T345 223T480 205V320H0Z','#635776',flat)+
      houses(300,true)+
      path('M0 289Q83 267 171 308T480 275V437H0Z','url(#meadow)',flat)+
      oval(280,374,218,43,'url(#warmGrass)',flat+' opacity=".58"')+
      oval(236,380,182,18,'#131e3e',flat+' opacity=".42"');
    const sprig=(x,y,scale,angle)=>group(x,y,
      path('M0 0Q7-40-7-73','none','stroke="#759b88" stroke-width="2"')+
      repeat(6,i=>group(1-i*i*.26,-6-10*i,
        path('M0 0Q-21-1-21-22Q-3-22 0 0',i%3?'#518080':'#84a58b',flat),i%2?'-1 1':1,i%2?13:-5)),scale,angle);
    const garden=sprig(69,364,1,-14)+sprig(67,362,.72,25)+sprig(406,352,1.28,16)+
      sprig(438,375,.71,-19)+sprig(396,367,.87,34)+
      repeat(35,i=>group(i*53%474,326+i*23%74,path('M-6-6L0 0L3-9','none','stroke="#749491" stroke-width="2"'),.48+i%4*.15,i%3*12-12))+
      [[51,342,1.05,8],[38,376,1,-23],[440,316,.97,13],[416,347,1.35,17],[457,357,.92,10]].map(a=>flower(...a)).join('');
    const foreground=[[53,397,1.3,-26],[77,399,1,-13],[191,406,1.23,15],[209,403,.72,32],[391,402,1.26,-20],[416,400,.9,15],[441,388,1.3,27]].map((a,i)=>flower(...a,i%3?'#fff6ca':'#f5b1a1')).join('')+
      repeat(22,i=>oval((i*157%430)+27,388+i*19%24,2+i%3,1.4,i%2?'#cf9973':'#88a291',flat));
    const bearHug=group(136,375,bear({look:10,tilt:-8,pose:'pour'}),1.63,0,'class="teddy"')+
      path('M183 324Q211 295 241 307L242 337Q196 353 181 343','url(#fur)');
    const glass='M245 195L245 217C245 226 214 224 214 255L214 354Q214 379 239 383Q304 396 379 383Q404 379 404 353V254C404 226 373 227 373 217V195Z';
    const jar=path(glass,'#22344d','stroke="#382e42" stroke-width="7"')+
      path(glass,'url(#jarTint)','fill-opacity=".37" stroke="#ffe7af" stroke-width="3"')+
      oval(309,368,84,13,'#86afae','stroke="#fff6d0" stroke-width="1.6" opacity=".43"')+
      oval(309,296,124,146,'url(#firelight)',flat+' class="litGlass"')+
      path('M225 273V255Q226 244 236 240M226 285v9M390 337v14q0 12-12 15','none','stroke="#fff8dc" stroke-width="6" opacity=".76"')+
      path('M235 265V249M392 253v34M252 374Q299 381 336 377','none','stroke="#c2ffff" opacity=".75"')+
      path('M240 193Q308 181 378 193V203Q314 213 240 203Z','#88b1b9','stroke="#fff5cd" stroke-width="3"')+
      oval(309,193,69,7,'#394359','stroke="#fff6d4" stroke-width="3"')+
      path('M250 193Q310 188 353 193','none','stroke="#efc990" stroke-width="2"')+
      path('M244 212Q307 222 375 212M244 217Q309 226 375 217','none','stroke="#ffa56c" stroke-width="4"')+
      group(368,216,'<g class="jarBow">'+
        path('M-2 1Q-29-24-33-9Q-37 6-2 1Q16-27 23-14Q33 2 2 1L23 25L13 24L11 32L0 5L-11 25L-14 18L-23 18Z','url(#red)')+
        oval(0,0,6,6,'#f58861')+'</g>',.95,6)+
      group(214,315,oval(0,0,20,18,'url(#fur)')+path('M11 3l7-2m-8 9 7-2','none','stroke="#dba274" stroke-width="2"'),1,8);
    const heartPath='M255 49C218-2 160 21 160 69C160 105 218 133 255 158C292 133 350 105 350 69C350 21 292-2 255 49Z';
    const skyHeart='<g class="skyHeart">'+oval(255,92,138,107,'url(#afterglow)',flat+' opacity=".6"')+
      [17,8,3].map((w,i)=>path(heartPath,'none',`stroke="${i===2?'#fff8ac':'#ffab44'}" stroke-width="${w}" opacity="${[.15,.38,1][i]}" pathLength="1"`)).join('')+
      [[183,28],[315,24],[194,113],[316,113],[338,44],[230,35]].map(([x,y],i)=>spark(x,y,.5+i%3*.22,'#fffcc2')).join('')+'</g>';
    // Miniature scenes recall the two breakfast cups, pink sunset and little cat on the walk.
    const memories=[
      mug(-20,21,false,.56)+mug(20,21,true,.56),
      oval(0,-5,31,31,'#ffa091','stroke="#ffdeaf" stroke-width="2"')+
        oval(0,-3,14,14,'#fff1ac',flat)+path('M-47 6H47M-32 14H32M-17 22H17','none','stroke="#ffdaad" stroke-width="5"')+
        bird(-19,-18,.63)+bird(5,-26,.46),
      group(8,25,cat,.97,-9)+heart(38,-21,.64,'#ff8d7f',14),
      group(-19,24,bear({tilt:11,mood:'happy'}),.4)+group(19,24,bear({blue:true,tilt:-11,mood:'happy'}),.4)
    ];
    const keepsakes=group(255,93,memories.map(m=>'<g class="keepsake">'+oval(0,0,73,64,'url(#glow)',flat)+m+'</g>').join(''));
    const bug=oval(0,3,52,52,'url(#firelight)',flat+' class="halo"')+
      path('M-3-10q-1-6-6-7M3-10q0-5 5-7','none','stroke="#492e33" stroke-width="1.7"')+
      [-1,1].map(dir=>group(0,0,'<g class="wing">'+path('M1-3C11-25 25-15 17-5Q12 1 1 1Z','#fff9cd','stroke="#efb467" stroke-width="1.6"')+'</g>',dir+' 1')).join('')+
      oval(0,-6,5.4,6,'#4f3231',flat)+oval(0,5,9.4,10.5,'#fffecf','stroke="#ffbc45" stroke-width="2.5"')+
      oval(-2,3,4,4,'white',flat);
    const bugs=[[267,262,-19],[346,273,14],[274,335,12],[354,335,-18]].map(([x,y,a],i)=>
      `<g class="firefly" data-x="${x}" data-y="${y}" transform="translate(${x} ${y})" style="--lag:${-i*.73}s">
        <g class="hoverBug">${group(0,0,bug,1,a)}</g></g>`).join('');
    return night+garden+bearHug+jar+foreground+skyHeart+keepsakes+'<g id="flightTrails"></g>'+bugs;
  }
  function record(){
    const disc=oval(0,0,82,82,'#373344')+repeat(5,i=>oval(0,0,34+i*10,34+i*10,'none','stroke="#5e5260" stroke-width="2"'))+
      '<g class="spin">'+oval(0,0,31,31,'url(#red)')+heart(0,-16,.71,cream)+oval(0,0,4.5,4.5,'#f9cf94')+
      path('M35-22L52-55L66-38L40-13ZM-35 22L-52 55L-66 38L-40 13Z','#f1dad8',flat+' opacity=".15"')+'</g>';
    return stars()+moon(394,78,.93)+group(143,271,bear({mood:'sleep',tilt:-8}),1.32)+
      group(143,157,path('M-80 1C-89-117 86-117 81 0','none','stroke-width="13" stroke="#5d4141"')+
        path('M-80 1C-89-117 86-117 81 0','none','stroke-width="8" stroke="#ef975f"')+
        rect(-89,-10,24,49,11,'#dc7554')+rect(65,-10,24,49,11,'#dc7554'))+
      path('M6 247Q194 213 474 242V330H6Z','url(#nightTable)',flat)+
      rect(206,217,233,90,12,'#a35340')+rect(206,184,233,92,12,'#eda269')+group(307,229,disc,'1 .49')+
      group(408,206,oval(0,0,13,13,'#916861')+path('M1 0l-8 31-49 8','none','stroke-width="6" stroke="#ffe1a8"')+
      rect(-59,34,19,11,3,'#744d4a'),1,0,'class="arm"')+oval(412,290,9,9,cream)+
      path('M64 194C5 353 196 228 187 289S89 303 154 277T206 296','none','stroke="#f7c887" stroke-width="3"')+
      [240,282,335].map((x,i)=>group(x,122-i*19,path('M-9 8v-24l20-5v24M-9-12l20-5','none','stroke="#ffe2a1" stroke-width="3.6"')+
        oval(-15,8,7,5,'#ffe2a1',flat)+oval(5,3,7,5,'#ffe2a1',flat),.86,i%2?14:-7,'class="musicNote"')).join('');
  }
  function room(){
    return windowView(65,18,true)+oval(393,101,109,109,'url(#glow)',flat)+path('M395 116V262','none','stroke-width="7"')+
      path('M354 133L369 70H421L441 133Z','url(#lamps)')+path('M385 80l-6 43M406 80l6 43','none','stroke="#f3b25a" stroke-width="3"')+
      shadow(242,312,193,18)+rect(62,123,356,164,42,'url(#sofa)')+rect(92,277,22,38,5,'#73463f')+rect(369,277,22,38,5,'#73463f')+
      rect(71,220,337,58,19,'#f29f73')+path('M240 229v45M240 134v75','none','stroke="#ae5544"')+
      rect(58,272,365,23,10,'#be624d')+rect(39,197,64,99,23,'#d67355')+rect(377,197,64,99,23,'#d67355')+
      group(177,246,bear({look:7,tilt:6}),1.14)+
      '<g class="friend">'+group(302,246,bear({blue:true,tilt:-8,mood:'happy'}),1.14)+'</g>'+
      path('M107 236Q171 209 245 227T355 228L375 303Q347 317 299 301Q247 287 221 309T102 300Z','url(#blanket)')+
      repeat(6,i=>path('M'+(128+i*43)+' 237l-3 65','none','stroke="#ffeecb" opacity=".55" stroke-width="4"'))+
      path('M112 259Q171 237 245 252T357 255M111 281Q171 259 245 274T364 277','none','stroke="#ffebc6" stroke-width="4" opacity=".47"')+
      mug(168,241,false,.71)+'<g class="friend">'+mug(316,241,true,.71)+'</g>'+
      group(242,72,heart(0,0,1.12),1,0,'class="hello"');
  }
  function envelope(){
    const flap=path('M72 85L214 182Q240 201 266 182L408 85Q404 78 392 78H88Q75 78 72 85Z','url(#mail)')+
      path('M91 86L223 175Q241 188 257 175L389 86','none','stroke-dasharray="5 7" stroke-width="2.4" stroke="#ba7552"');
    return group(240,163,group(-240,-163,
      rect(70,78,340,194,12,'#c7855e')+'<g class="backFlap">'+flap+'</g>'+
      rect(91,98,298,154,4,'#fff6d7','class="slip"')+
      path('M70 91V259Q70 272 84 272H396Q410 272 410 259V91L240 197Z','#ecc18e')+
      path('M74 267L211 162Q240 139 269 162L406 267Q402 272 390 272H90Q79 272 74 267Z','url(#mail)')+
      '<g class="frontFlap">'+flap+oval(240,171,28,28,'#bc493c')+oval(240,168,25,25,'#e36246')+
      heart(240,170,1.27,'#fff3cc')+'</g>'),1,-5)+spark(53,129,1)+spark(361,39,1.2)+spark(400,31,.55)+spark(429,210,.6);
  }
  const scenes={cover:()=>hill(),wake:()=>bed(),tea,walk,bench,fireflies,record,room,midnight:()=>bed(true),envelope,end:()=>hill(true)};
  for(const host of document.querySelectorAll('[data-scene]')){
    const key=host.dataset.scene;
    const height={cover:400,fireflies:440,end:376}[key]||340;
    host.insertAdjacentHTML('afterbegin',`<svg class="picture" viewBox="0 0 480 ${height}" aria-hidden="true" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${scenes[key]()}</svg>`);
  }
})();
