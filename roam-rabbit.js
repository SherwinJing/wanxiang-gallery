function createRabbitWalker(){
 // The rabbit waits at the mouth of the thicket until the player enters.
 const route=[[.78,-.87],[.53,-1.56],[.94,-2.18],[1.61,-2.54],[1.85,-3.38],
              [1.03,-3.60],[.37,-4.04],[-.19,-4.80]];
 const b={};
 let stride=null,rest=0;
 function reset(){
  stride=null;rest=0;
  Object.assign(b,{x:route[0][0],z:route[0][1],y:.068,yaw:-.29,pitch:0,phase:0,
   activity:0,head:0,sniff:0,squat:0,age:0,speed:0,hop:0});
 }
 function update(dt,p){
  if(!motionPaused)b.age+=dt;
  const target=route[b.hop+1];
  if(!target){
   b.squat*=.85;
   b.head=.38*Math.sin(b.age*3.7);
   return;
  }
  if(!stride){
   rest+=dt;
   const distance=Math.hypot(p.x-b.x,p.z-b.z);
   const waits=!ride&&(b.hop>=4||distance>2.50);
   if(waits){
    const turn=angleTo(b.yaw,Math.atan2(p.x-b.x,p.z-b.z))-b.yaw;
    b.yaw+=turn*dt*3.5*ease(rest/.32);
    const glance=clamp(turn*.6,-.67,.67)+.16*Math.sin(2.8*b.age);
    b.head+=(glance-b.head)*dt*12;
    b.sniff=Math.max(0,Math.sin(3.7*b.age));
    b.squat=b.hop?-.12*(1-ease(rest/.12)):0;
    return;
   }
   const [x,z]=target;
   const duration=ride||distance<1.75 ? .245 : b.hop===0 ? .43 : .34;
   stride={time:0,duration,squat:b.squat,
    yaw:b.yaw,turn:angleTo(b.yaw,Math.atan2(x-b.x,z-b.z)),
    height:b.hop%2?.23:.31};
  }
  const s=stride;
  s.time+=dt;
  const t=Math.min(1,s.time/s.duration),u=clamp((t-.18)/.82,0,1);
  const arc=4*u*(1-u);
  b.yaw=lerp(s.yaw,s.turn,ease(t/.58));
  b.head*=.79;b.sniff=0;
  b.squat=s.squat*(1-ease(t/.18))-.13*Math.sin(Math.PI*Math.min(1,t/.18))+.06*arc-.12*ease((u-.81)/.19);
  b.phase=u;b.activity=1;
  const [x,z]=route[b.hop];
  b.speed=Math.hypot(target[0]-x,target[1]-z)/s.duration;
  b.x=lerp(x,target[0],u);b.z=lerp(z,target[1],u);
  b.y=.068+arc*s.height;
  b.pitch=-.32*Math.sin(2*Math.PI*u);
  if(t>=1){
   b.hop++;b.activity=0;b.phase=0;b.speed=0;stride=null;rest=0;
  }
 }
 reset();
 return {state:b,reset,update};
}

const layout={"spokes":[76,296],"halfWidth":1.05,"start":3.7,"join":9.15,"inner":8.55,"outer":10.95,"wall":11.73,"shellScale":1.318,"artTurns":{"Curling carmine shoots":-16,"Twisted calligraphy":27,"Ribbon gilding":27,"Hanging wire":27,"Lacquer hull":5,"Gunwale":5,"Stuffed textile anemones":5,"Floating seed eyes":5,"Seed pupils":5,"Woven vortex":-16,"Vortex stitches":-16,"Silver garden":-16,"Bent flower stems":16,"Folded leaves":16,"Leaf midribs":16,"Flared petals":16,"Flower heart":16,"Pollen stipples":16},"reedTurns":{"1":-17,"6":-22},"shellMeshes":["Panoramic frieze","Mirror floor","Vault","Vermilion cornice"]};
const canvas=document.querySelector('canvas'),entry=document.querySelector('#entry'),status=document.querySelector('#status');
const enter=document.querySelector('#enter'),reset=document.querySelector('#reset'),motion=document.querySelector('#motion');
const notice=document.querySelector('#notice'),reticle=document.querySelector('#reticle');
const touch=matchMedia('(pointer:coarse)').matches;
async function fetchBytes(url){
 const r=await fetch(url);
 if(!r.ok)throw new Error('场景文件未能加载，请刷新重试。');
 return r.arrayBuffer();
}
async function models(){
 const inline=document.querySelector('#gallery-data');
 if(inline){
  return [inline,document.querySelector('#zone-data'),document.querySelector('#corridor-data')].map(el=>Uint8Array.from(atob(el.textContent),c=>c.charCodeAt(0)).buffer);
 }
 const parts=Promise.all(["model-0.bin", "model-1-part0.bin", "model-1-part1.bin", "model-1-part2.bin", "model-1-part3.bin", "model-1-part4.bin", "model-2.bin", "model-3-part0.bin", "model-3-part1.bin", "model-3-part2.bin", "model-3-part3.bin", "model-3-part4.bin", "model-4-part0.bin", "model-4-part1.bin", "model-4-part2.bin", "model-4-part3.bin", "model-4-part4.bin", "model-5.bin"].map(n=>fetchBytes('./'+n)));
 return await Promise.all([
  parts.then(parts=>new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),
  Promise.all(["roam-zone-part0.bin", "roam-zone-part1.bin", "roam-zone-part2.bin", "roam-zone-part3.bin", "roam-zone-part4.bin"].map(n=>fetchBytes('./'+n))).then(parts=>new Blob(parts).arrayBuffer()),
  fetchBytes('./lively-corridor.bin').then(b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 ]);
}
function unpack(buffer){
 const data=new Uint8Array(buffer),jl=new DataView(buffer).getUint32(12,true);
 const G=JSON.parse(new TextDecoder().decode(data.subarray(20,20+jl))),start=28+jl;
 return {G,bytes(i){const b=G.bufferViews[i],s=start+(b.byteOffset||0);return data.subarray(s,s+b.byteLength)}};
}
const EYE=1.63, FLOOR=.065, SPEED=2.85, BODY=.20;
const spawn={x:0,y:0,z:1.7,yaw:.344,pitch:-.34,roll:0,vx:0,vz:0,vy:0,grounded:true};
const player={...spawn};
const pressed=new Set();
let playing=false,jumpQueued=false,portalReached=false, motionPaused=matchMedia('(prefers-reduced-motion: reduce)').matches;
const allowed=new Set(['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight']);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function clearInput(){pressed.clear();jumpQueued=false;player.vx=0;player.vz=0}
function resetPosition(){
 ride=null;ridePull.fill(0);delete document.body.dataset.riding;
 Object.assign(player,spawn);walker.reset();clearInput();portalReached=false;
}
const passes=layout.spokes.map(degrees=>{
 const a=degrees*Math.PI/180;
 return [Math.sin(a),Math.cos(a)];
});
function canStand(x,z){
 const r=Math.hypot(x,z);
 if(r<4.03 || (r>=layout.inner && r<=layout.outer-.18))return true;
 if(z< -3.75 && z>=-4.52 && Math.abs(x)<1.43-BODY)return true;
 return passes.some(([sin,cos])=>{
  const along=x*sin-z*cos,across=x*cos+z*sin;
  return along>=layout.start && along<=layout.join && Math.abs(across)<=layout.halfWidth-BODY;
 });
}
let ride=null;
// Seconds, spin energy, release progress, grip.
const ridePull=new Float32Array(4);
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>{const u=clamp(t,0,1);return u*u*(3-2*u)};
const angleTo=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a));
function grab(){
 clearInput();
 ride={t:0,start:{...player}};
 player.grounded=false;player.vy=0;
 document.body.dataset.riding='true';
 if(motionPaused)throwUp();
}
function throwUp(){
 if(!ride||ride.release)return;
 const aim=Math.atan2(-player.x,player.z);
 ride.release={...player,grip:ridePull[3],energy:ridePull[1],
   targetYaw:angleTo(player.yaw,aim),bank:angleTo(0,player.roll),quiet:motionPaused};
 ride.t=0;
}
function swing(dt){
 const g=ride,p=player;
 const t=g.t+=dt;
 if(g.release){
  const a=g.release,u=Math.min(1,t/(a.quiet?1.55:1.26));
  // Center before crossing the six rings at y=6.48, even when skipping at the apex.
  const center=ease(u/.78),aim=ease(u/.42);
  p.x=a.x*(1-center);p.z=a.z*(1-center);
  const lift=a.quiet?center:Math.pow(Math.min(1,u/.78),1.9);
  const eyeHeight=lerp(a.y+EYE+FLOOR,5.56,lift)+1.65*ease((u-.78)/.22);
  p.y=eyeHeight-EYE-FLOOR;
  p.yaw=lerp(a.yaw,a.targetYaw,aim);
  const elevation=center===1?Math.PI/2:Math.atan2(6.48-eyeHeight,Math.hypot(p.x,p.z));
  p.pitch=lerp(a.pitch,elevation,aim);
  p.roll=a.bank*(1-aim);
  ridePull[1]=a.energy*(1-aim)+(a.quiet?0:.80*Math.sin(Math.PI*u));
  ridePull[2]=u;
  ridePull[3]=a.grip*(1-ease(u/.31));
  if(u===1){
   ride=null;portalReached=true;delete document.body.dataset.riding;
   window.dispatchEvent(new CustomEvent('gallery:portal',{detail:{x:p.x,y:p.y,z:p.z}}));
  }
  return;
 }
 ridePull[0]=t;
 if(t<.77){
  // Drop into the coil, hold for a beat, then lift.
  const a=g.start,u=ease(t/.77),dip=Math.sin(Math.PI*u);
  p.x=lerp(a.x,1.42,u);p.z=lerp(a.z,-1.98,u);
  p.y=lerp(a.y,.32,u)-.54*dip;
  p.yaw=lerp(a.yaw,angleTo(a.yaw,-.28),u);
  p.pitch=lerp(a.pitch,-.34,u)-.21*dip;p.roll=-.31*dip;
  ridePull[3]=ease(t/.58);
  return;
 }
 // Two long arcs across the floor. The second turns over and dives to load the throw.
 const u=Math.min(1,(t-.77)/3.24),s=Math.sin(Math.PI*u);
 const a=4*Math.PI*ease(u)-.50*s*Math.sin(4*Math.PI*u),azimuth=a+.62;
 const width=ease(u/.20)*(1-ease((u-.81)/.19));
 const r=2.42+width*(.27+1.18*Math.sin(azimuth)**2);
 p.x=r*Math.sin(azimuth);p.z=-r*Math.cos(azimuth);
 const rise=Math.sin(2*Math.PI*u)**2;
 p.y=lerp(.32,-.78+4.55*rise,ease(u/.18));
 p.yaw=a-.28+.60*s*Math.sin(a*1.5)-(Math.PI-.90)*ease((u-.68)/.32);
 p.pitch=-.34+s*(.24+1.04*Math.cos(4*Math.PI*u-.48))+.62*ease((u-.82)/.18);
 p.roll=s*(1.09*Math.sin(a-.86)-.24)-2*Math.PI*ease((u-.32)/.43);
 ridePull[1]=.40*ease(u/.18)+.60*s;ridePull[3]=1;
 if(u===1)throwUp();
}

function step(dt){
 if(!playing)return;
 if(ride){swing(dt);return;}
 const p=player,front=Number(pressed.has('KeyW'))-Number(pressed.has('KeyS'));
 const side=Number(pressed.has('KeyD'))-Number(pressed.has('KeyA'));
 const length=Math.max(1,Math.hypot(front,side)),sx=Math.sin(p.yaw),cz=Math.cos(p.yaw);
 const running=pressed.has('ShiftLeft')||pressed.has('ShiftRight');
 const speed=running?SPEED*1.64:Math.hypot(p.x,p.z)<4.03?1.76:SPEED;
 const vx=(sx*front+cz*side)*speed/length,vz=(-cz*front+sx*side)*speed/length;
 const ease=1-Math.exp(-dt*19);
 p.vx+=(vx-p.vx)*ease;p.vz+=(vz-p.vz)*ease;
 if(jumpQueued&&p.grounded){p.vy=3.65;p.grounded=false}
 jumpQueued=false;
 if(!p.grounded){
  p.vy-=10.5*dt;const y=p.y+p.vy*dt;
  if(y<=0){p.y=0;p.vy=0;p.grounded=true}
  else if(canStand(p.x,p.z)){p.y=y}
  else if(p.vy>0){p.vy=0}
 }
 const x=p.x+p.vx*dt,z=p.z+p.vz*dt;
 if(canStand(x,p.z))p.x=x;else p.vx=0;
 if(canStand(p.x,z))p.z=z;else p.vz=0;
 if(Math.hypot(p.x-1.65,p.z+2.90)<.98 || (p.z< -3.98&&Math.abs(p.x)<1.4))grab();
}
function look(dx,dy,scale){if(ride)return;player.yaw=(player.yaw+dx*scale)%(2*Math.PI);player.pitch=clamp(player.pitch-dy*scale,-1.5,1.5)}
function begin(lock){
 if(portalReached)return;
 playing=true;entry.hidden=true;reticle.hidden=touch;document.body.classList.add('playing');
 if(lock&&!touch&&canvas.requestPointerLock){
  try{const request=canvas.requestPointerLock();if(request?.catch)request.catch(()=>{});}
  catch{}
 }
}
function pause(){
 playing=false;clearInput();entry.hidden=false;notice.hidden=true;reticle.hidden=true;
 document.body.classList.remove('playing');enter.setAttribute('aria-label','继续漫游');
}
function wireControls(){
 enter.onclick=()=>begin(true);
 reset.onclick=()=>{resetPosition();if(playing&&!touch)begin(true)};
 function updateMotion(){
  motion.setAttribute('aria-label',motionPaused?'恢复动态效果':'减少动态效果');
  motion.setAttribute('aria-pressed',String(motionPaused));
  if(motionPaused)throwUp();
 }
 motion.onclick=()=>{motionPaused=!motionPaused;updateMotion()};updateMotion();
 document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===canvas)begin(false);else if(playing)pause()});
 window.addEventListener('keydown',e=>{
  if(e.code==='Escape'&&playing&&!document.pointerLockElement){pause();return}
  if(!playing||!allowed.has(e.code))return;
  e.preventDefault();
  if(ride){if(e.code==='Space'&&!e.repeat)throwUp();return}
  if(e.code==='Space'&&!e.repeat&&player.grounded)jumpQueued=true;
  pressed.add(e.code);
 });
 window.addEventListener('keyup',e=>pressed.delete(e.code));
 window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',clearInput);
 document.addEventListener('mousemove',e=>{if(playing&&document.pointerLockElement===canvas)look(e.movementX,e.movementY,.0023)});
 let drag=null;
 canvas.addEventListener('pointerdown',e=>{
  if(!playing)return;
  if(ride){throwUp();return;}
  if(document.pointerLockElement===canvas)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
 });
 canvas.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||document.pointerLockElement===canvas)return;
  look(e.clientX-drag.x,e.clientY-drag.y,touch?.004:.0033);drag.x=e.clientX;drag.y=e.clientY;
 });
 for(const e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,()=>{drag=null});
 for(const b of document.querySelectorAll('#touch button')){
  const key=b.dataset.key;
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);pressed.add(key);if(key==='Space'&&player.grounded)jumpQueued=true});
  for(const e of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(e,()=>pressed.delete(key));
 }
}


async function rabbitAssets(){
 const native=document.querySelector('#rabbit-mesh');
 const raw=id=>Uint8Array.from(atob(document.querySelector(id).textContent),c=>c.charCodeAt(0));
 const files=native?[raw('#rabbit-mesh'),new Blob([raw('#rabbit-coat')],{type:'image/jpeg'})]:
  await Promise.all([fetchBytes('./rabbit-mesh.bin'),fetchBytes('./rabbit-coat.jpg').then(b=>new Blob([b],{type:'image/jpeg'}))]);
 const data=new Response(new Blob([files[0]]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 return Promise.all([data,createImageBitmap(files[1])]);
}
const walker=createRabbitWalker();
const wallBitmap=async ()=>{
 const inline=document.querySelector('#wall-coat');
 const data=inline?Uint8Array.from(atob(inline.textContent),c=>c.charCodeAt(0)):await Promise.all(["wall-paint-0.bin", "wall-paint-1.bin", "wall-paint-2.bin"].map(n=>fetchBytes('./'+n))).then(parts=>new Blob(parts).arrayBuffer());
 return createImageBitmap(new Blob([data],{type:'image/jpeg'}));
};
async function main(){
 const [files,[rabbitData,rabbitBitmap],wallImage]=await Promise.all([models(),rabbitAssets(),wallBitmap()]);
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
 if(!gl)throw new Error('请使用支持 WebGL 2 的浏览器打开。');
const vertex=`#version 300 es
precision highp float;layout(location=0)in vec3 pos;layout(location=1)in vec3 norm;layout(location=2)in vec2 uv;out vec3 p,n,sp;out vec2 tex;uniform vec3 eye,fwd,right,up;uniform vec2 lens;uniform float flip,clock;uniform int sway;uniform bool depthPass;
uniform vec4 rabbitPos,rabbitPose,rabbitGait;
uniform bool isRabbit;uniform vec4 grabPull;out float catchLight;out vec3 furPos;
vec3 rotateY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
vec3 rotateX(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);}
vec3 lightCoord(vec3 w){return vec3(dot(w,normalize(vec3(.84,0,.54)))/15.,dot(w-vec3(0,2,0),normalize(vec3(.419,.629,-.652)))/15.,dot(w,normalize(vec3(.34,-.78,-.53)))/22.);}
float closeLid(float clock,float offset,float period){
 float t=mod(clock+offset,period);
 float blink=smoothstep(.0,.093,t)*(1.-smoothstep(.16,.32,t));
 float doubleBlink=.83*smoothstep(.55,.65,t)*(1.-smoothstep(.69,.84,t))*step(3.05,period);
 return min(1.,blink+doubleBlink);
}
vec2 tiltedLid(vec2 p,vec2 center,float angle,float blink){
 vec2 d=p-center;vec2 axis=vec2(cos(angle),sin(angle)),up=vec2(-axis.y,axis.x);
 return center+axis*dot(axis,d)+up*dot(up,d)*(1.-blink*.94);
}
const vec2 eyeCenters[4]=vec2[4](vec2(1.48,2.12),vec2(-.10,3.74),vec2(-1.60,2.27),vec2(-.24,.99));
const float eyeTilts[4]=float[4](-.30,.05,.31,.08);
void main(){
vec3 moved=pos;
if(sway>0&&!depthPass){
 float a=atan(pos.x,-pos.z), t=clock;
 float f=sin(t*1.24+a*5.0+float(sway));
 if(sway==1){moved.xz+=vec2(f,cos(t*1.13+a*3.))*.18; moved.y+=.12*sin(t*1.8+a*6.);}
 if(sway==2){float w=smoothstep(.27,4.8,pos.y);moved.xz+=vec2(f,cos(t*.92+a*5.))*w*.20; moved.y+=.11*w*sin(t*1.48+a*2.);}
 if(sway==3){
  moved.y+=f*.16;moved.x+=.076*cos(t*1.2+a*3.);
  float bloom=smoothstep(.12,.69,grabPull.z)*(1.-smoothstep(.3,4.2,length(pos.xz)));
  moved.xz+=normalize(pos.xz)*bloom*1.06;
 }
 if(sway==17)moved.xz+=normalize(pos.xz)*.79*smoothstep(.18,.70,grabPull.z);
 if(sway==18){
  vec3 core=vec3(0.,6.48,0.);
  moved=mix(pos,core,smoothstep(.16,.48,grabPull.z));
 }
 if(sway==4){float w=smoothstep(0.,.90,7.68-pos.y);moved.x+=.20*f*w;moved.z+=.17*cos(t*1.12+a*3.)*w;}
 if(sway==6){moved.y+=.20*f*max(0.,pos.y)*.28;moved.xz+=.115*vec2(f,sin(a*2.-t)) * smoothstep(.10,2.8,pos.y);}
 if(sway==7||sway==16){moved.y+=.19*sin(t*1.17+a*5.+pos.y*.9)*smoothstep(.20,4.2,pos.y);moved.x+=.20*f*smoothstep(.1,3.1,pos.y);}
 if(sway==2||sway==7||sway==16){
  float reach=smoothstep(.1,2.6,pos.y)*grabPull.w;
  moved.xz-=pos.xz*reach*(.11+.065*sin(t*3.+pos.y*1.8));
 }
 if(sway==8){moved.y+=.16*sin(t*1.8+a*8.)*smoothstep(.12,1.85,pos.y);moved.xz+=.12*vec2(f,cos(t*1.9+a*3.))*smoothstep(.24,1.8,pos.y);}
 if(sway==9){moved.y+=.18*sin(t*1.5+a*8.0);moved.xz+=.12*vec2(f,cos(t*1.6+a*3.));}
 if(sway==10){moved.y+=.19*f;moved.x+=.12*cos(t*.91+a*5.);}
 if(sway==11){moved.y+=.065*sin(t*2.1+a*9.)*smoothstep(.04,.65,pos.y);moved.xz+=.11*vec2(f,cos(t*1.7+a*3.))*smoothstep(.04,.68,pos.y);}
 if(sway==12){
  int k=0;float best=1e4;
  for(int j=0;j<4;j++){vec2 d=(pos.xy-eyeCenters[j])*vec2(.72,1.33);float v=dot(d,d);if(v<best){best=v;k=j;}}
  float id=float(k),blink=closeLid(t,id*1.31+.64,2.84+id*.31);
  moved.xy=tiltedLid(pos.xy,eyeCenters[k],eyeTilts[k],blink);
 }
 if(sway==13){
  float angle=2.44346095;
  float localX=pos.x*cos(angle)+pos.z*sin(angle);
  float k=clamp(floor(localX/.92+2.5),0.,4.);
  float y=3.05+.43*sin(k);
  float blink=closeLid(t,1.1+k*.73,3.4+k*.14);
  moved.y=y+(pos.y-y)*(1.-.92*blink)+.063*sin(t*1.33+k*.9);
 }
 if(sway==5||sway==14||sway==15){
  vec2 d=pos.xy-vec2(0.,2.28);
  if(sway==5){
   float a0=atan(d.y,d.x);
   float spin=t*.32,cs=cos(spin),ss=sin(spin);
   d=mat2(cs,ss,-ss,cs)*d*(1.+.08*sin(2.5*t+a0*4.));
   moved.z+=.24*sin(t*1.9+a0*5.);
  }
  float swayAngle=.046*sin(t*1.05),cp=cos(swayAngle),sp0=sin(swayAngle);
  d=mat2(cp,sp0,-sp0,cp)*d*(1.+.047*sin(t*2.20));
  moved.xy=vec2(.083*sin(t*1.23),2.34+.145*sin(t*1.82))+d;
  moved.z+=.11*cos(t*1.82)+d.x*.039*sin(t*1.29);
 }
}
catchLight=0.;
n=norm;
if(sway==16 && gl_VertexID<495){
 // First shoot, 33 rings with a duplicate vertex at each UV seam.
 float u=uv.y;
 moved+=vec3(-.34,.12,.46)*pow(u,1.72);
 if(grabPull.w>0.){
  float wrap=clamp((u-.34)/.66,0.,1.);
  float a=-.26-(1.65+4.9*grabPull.w)*wrap+.31*sin(grabPull.x*4.3+wrap*3.);
  a+=grabPull.y*.52*sin(grabPull.x*6.3);
  float depth=.78-.26*wrap;
  float r=1.21-.46*wrap+.12*cos(a*2.+grabPull.x*5.);
  r+=.16*grabPull.y*cos(a+grabPull.x*6.3);
  vec3 radial=right*cos(a)+up*sin(a);
  vec3 coil=eye+depth*(fwd+r*(right*cos(a)/lens.x+up*sin(a)/lens.y));
  float arm=min(1.,u/.34);
  vec3 center=mix(vec3(2.54,.07,-4.24),coil,arm);
  center+=sin(arm*3.14159265)*(1.48*right+.55*up+1.33*fwd);
  float phi=uv.x*6.2831853;
  vec3 crossSection=radial*cos(phi)+fwd*sin(phi);
  float width=mix(.21,min(.102,.16/lens.x),arm)*(1.-.57*wrap*wrap)*(1.-smoothstep(.91,1.,u));
  float grip=grabPull.w*smoothstep(0.,.15,u);
  moved=mix(moved,center+width*crossSection,grip);
  n=mix(n,crossSection,grip);
 }
 catchLight=smoothstep(.08,.38,u);
}
if(isRabbit){
 float phase=rabbitGait.x,body=rabbitGait.y,idle=1.-body,sniff=rabbitGait.z;
 float age=rabbitGait.w,head=rabbitPose.z;
 float front=smoothstep(.01,.23,pos.z)*(1.-smoothstep(.064,.265,pos.y));
 float rear=(1.-smoothstep(-.13,.10,pos.z))*(1.-smoothstep(.07,.29,pos.y));
 float airborne=sin(phase*3.14159265)*body;
 float tuck=sin(smoothstep(.12,.79,phase)*3.14159265);
 float reach=smoothstep(.27,.74,phase)*(1.-smoothstep(.8,1.,phase));
 float lead=.049*sign(pos.x);
 float push=sin(smoothstep(.00,.48,phase+lead)*3.14159265)*airborne;
 moved.z+=front*(.121*reach-.050*tuck)*body;
 moved.y+=front*(.082*tuck-.018*reach+lead*.41*airborne)*body;
 moved.z+=rear*(-.119*push+.111*tuck)*body;
 moved.y+=rear*(.076*tuck+.014*push-lead*.29*airborne)*body;
 float headMask=smoothstep(.26,.52,pos.y)*smoothstep(-.15,.12,pos.z);
 float ear=smoothstep(.48,.78,pos.y);
 float side=pos.x>0.?1.:-1.;
 // Each ear trails the takeoff, overshoots on landing, then flicks independently.
 float flick=pow(max(0.,sin(age*3.6+side*1.2)),12.);
 float flap=sin(phase*6.283-side*.48)*airborne;
 moved.z+=ear*(-(.071+.017*rabbitPose.x)*airborne-.085*flap+.058*flick-.32*rabbitPose.w);
 moved.x+=ear*(side*(.05*airborne+.048*flick)+.027*sin(age*2.4+side));
 moved.y+=ear*(.036*flap-.024*flick);
 moved.y+=headMask*idle*sniff*.021*sin(age*14.4);
 moved.x-=headMask*idle*(pos.y-.38)*.17*sin(2.8*age);
 vec3 pivot=vec3(0.,.43,.079);
 moved=mix(moved,pivot+rotateY(moved-pivot,head),headMask);
 moved.y*=1.+rabbitPose.w+.013*idle*sin(age*3.0);
 moved.z*=1.+.102*airborne-.23*rabbitPose.w;
 vec3 bodyPivot=vec3(0.,.23,0.);
 moved=bodyPivot+rotateX(moved-bodyPivot,rabbitPose.y);
 n=rotateY(rotateX(norm,rabbitPose.y),rabbitPos.w+head*headMask);
 moved=rotateY(moved,rabbitPos.w)+rabbitPos.xyz;
}
furPos=pos;
p=moved;tex=uv;sp=lightCoord(moved);if(depthPass){gl_Position=vec4(sp,1);return;}vec3 d=moved*vec3(1,flip,1)-eye;float z=dot(d,fwd);gl_Position=vec4(dot(d,right)*lens.x,dot(d,up)*lens.y,1.00126*z-.10006,z);}`;
const frag=`#version 300 es
precision highp float;in vec3 p,n,sp;in vec2 tex;out vec4 outC;uniform vec3 rgb,eye;uniform sampler2D img,shadowMap,mirror;uniform bool hasMap,depthPass;uniform int kind;uniform float rough,glow,flip,clock;uniform vec2 screen;
uniform vec3 rabbitContact;uniform vec4 grabPull;in float catchLight;in vec3 furPos;
void main(){if(depthPass){outC=vec4(1);return;}vec3 base=hasMap?texture(img,tex).rgb:rgb;
vec3 normal=normalize(n+.00001);vec3 v=normalize(eye*vec3(1,flip,1)-p);if(dot(normal,v)<0.)normal=-normal;
vec3 l=normalize(vec3(-.34,.78,.53));vec3 q=sp*.5+.5;float sh=0.;
for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float dep=texture(shadowMap,q.xy+vec2(x,y)/1024.).r;sh+=q.z-.0011<dep?1.:0.;}sh/=9.;
float diffuse=max(dot(normal,l),0.);float side=max(dot(normal,normalize(vec3(.78,.38,-.46))),0.);
float spec=pow(max(dot(normal,normalize(l+v)),0.),mix(80.,14.,rough));float rim=pow(1.-max(dot(normal,v),0.),3.);
vec3 c=base*(.42+.48*diffuse*(.48+.52*sh)+.14*side+.12*max(normal.y,0.))+vec3(1.,.78,.62)*spec*(1.-rough)*.43*sh+vec3(.19,.16,.30)*rim*.25;
c+=base*glow*.53;
if(kind==5) c=base*(.34+.43*smoothstep(-8.65,-6.21,p.z));

if(kind==7||kind==11) c=base*(.79+.10*max(normal.y,0.)) + vec3(.033,.022,.028);
if(kind==7&&grabPull.z>0.){
 // Recess the painted dots into the vault behind the opening petals.
 float r=length(p.xz),a=atan(p.z,p.x);
 float depth=log(max(r,.006))*2.75+2.2*grabPull.z;
 float angle=a*2.546479+.42*depth;
 vec2 cell=vec2(fract(angle)-.5,fract(depth)-.5);
 float dotInk=1.-smoothstep(.20,.235,length(cell));
 float petal=.5+.5*cos(8.*a+1.35*depth);
 float seam=1.-smoothstep(.009,.027,abs(cell.y));
 vec3 paper=mix(vec3(.12,.04,.14),vec3(.65,.075,.18),petal*petal);
 vec3 ink=mix(vec3(1.,.75,.38),vec3(.55,.88,.75),.5+.5*cos(floor(depth)*3.141593));
 vec3 tunnel=mix(paper,ink,max(dotInk,seam*.43))*smoothstep(.013,.23,r);
 float open=smoothstep(.08,.48,grabPull.z)*(1.-smoothstep(1.17,1.99,r));
 c=mix(c,tunnel,open);
}
if(kind==8) c=base*(.69+.17*sh)+.02*vec3(.57,.43,.55);
if(kind==9) c=base*.34;
if(kind==10) c=base*(.40+.67*smoothstep(-8.86,-6.20,p.z));
if(kind==6){float s=sin(p.z*.85)+.25*sin(p.z*3.);c*=.72+ .27*max(0.,s)+.12*max(0.,1.-abs(p.y-4.)*.23);}
if(kind==12){
 float r=tex.y, a=tex.x*6.2831853, phase=a+7.5*(1.-r)-1.05*clock+.32*sin(clock*1.62+r*7.);
 float swirl=pow(.5+.5*cos(4.*phase+9.*r+1.8*sin(a+r*4.)),10.);
 float ripple=pow(.5+.5*cos(31.*r+2.6*sin(3.*phase)+3.30*clock),16.);
 float veil=exp(-pow((r-.66)/.31,2.));
 float wallglow=exp(-pow((r-(.956+.015*sin(clock*2.2+a*4.)))/.050,2.));
 vec3 cobalt=vec3(.20,.49,.98), lavender=vec3(.72,.24,.92);
 vec3 tint=mix(cobalt,lavender,.5+.5*sin(2.*phase+r*4.));
 c=vec3(.025,.014,.061)+(swirl*.68+ripple*.39)*veil*tint+wallglow*((.72+.20*sin(clock*2.8+a*3.))*tint+.23*vec3(.42,.70,1.));
 vec2 xy=vec2(cos(a),sin(a))*r;
 vec2 cell=floor(xy*43.+12.);
 float f=fract(sin(dot(cell,vec2(23.7,147.9)))*43758.55);
 float star=1.-smoothstep(.052,.135,length(fract(xy*43.+12.)-vec2(.46)));
 c+=star*step(.974,f)*(.62+.27*sin(clock*1.38+f*500.))*vec3(.74,.77,1.);
 float rings=log(max(r,.01))*3.4+clock*.74;
 vec2 dots=vec2(a*2.864789+.39*rings,fract(rings)-.5);
 dots.x=(fract(dots.x)-.5)*1.2;
 float seed=1.-smoothstep(.135,.165,length(dots));
 vec3 ink=mix(vec3(.94,.14,.25),vec3(1.,.75,.46),.5+.5*cos(floor(rings)*3.14159));
 c=mix(c,ink,seed*smoothstep(.07,.35,r)*(1.-smoothstep(.78,.89,r))*.22);
}
if(kind==13){
 float a=atan(p.x,-p.z);
 float run=pow(.5+.5*cos(a*13.-clock*2.9+length(p.xz)*1.9),6.);
 c+=base*(.13+.44*run);
}
if(kind==14){
 float a=atan(p.y-2.32,p.x);
 float glint=pow(.5+.5*cos(a*3.-clock*3.6),10.);
 c+=vec3(.27,.14,.29)*glint;
}
if(kind==11){
 // Eye inks are drawn on the wall itself, so they read from the rear corridor.
 const float tau=6.283185307;
 float col0=floor(tex.x*32.);
 for(int n=-1;n<=1;n++){
  float col=col0+float(n);
  float k=mod(col+32.,32.);
  vec2 center=vec2((col+.35)/32.,.48+.24*sin(tau*k/8.));
  vec2 d=(tex-center)*vec2(4096.,800.);
  float angle=.60*sin(k*1.3),co=cos(angle),si=sin(angle);
  vec2 u=vec2(co*d.x+si*d.y,-si*d.x+co*d.y)/(45.+20.*cos(k*.9));
  float blinkTime=mod(clock+.31+k*.81,3.11+.17*mod(k,7.));
  float blink=smoothstep(.0,.10,blinkTime)*(1.-smoothstep(.18,.34,blinkTime));
  float lid=max(.038,.475*(1.-blink));
  float eyeY=abs(u.y)/max(lid,.001);
  float side=pow(max(0.,1.-abs(u.x)),.77);
  float mask=(1.-smoothstep(side-.050,side+.045,eyeY))*(1.-smoothstep(.99,1.05,abs(u.x)));
  vec3 tint=mix(vec3(.82,.56,.39),vec3(.97,.77,.57),smoothstep(.10,.33,side-eyeY));
  float follow=mix(.13*sin(clock*.7+k),clamp(dot(eye.xz,vec2(cos(tau*k/32.),sin(tau*k/32.)))*.18,-.54,.54),grabPull.w);
  float iris=length(vec2(u.x+follow,u.y/max(.21,1.-blink)*1.15));
  tint=mix(tint,vec3(.27,.12,.24),1.-smoothstep(.236,.266,iris));
  tint=mix(tint,vec3(.11,.07,.17),1.-smoothstep(.103,.123,iris));
  c=mix(c,tint,mask);
 }
 float pulse=.5+.5*sin(atan(p.x,-p.z)*8.-p.y*1.3-clock*1.05);
 c+=base*pulse*.068;
}
if(kind==3)c=base*(.96+.04*sh);
if(kind==4)c=base*(.78+.2*max(normal.y,0.))+.06*vec3(.9,.66,.53);
if(kind==1||kind==2){vec2 uv=gl_FragCoord.xy/screen;vec3 ref=texture(mirror,uv).rgb;float grain=fract(sin(dot(floor(p.xz*170.),vec2(12.98,78.23)))*4375.);float seam=1.-smoothstep(.0,.012,min(fract((p.z+.4)/2.2),1.-fract((p.z+.4)/2.2)));
c*=.74+.12*sh+.055*grain-.11*seam;float weight=(kind==1?.30:.13)*(.67+.33*pow(1.-max(dot(v,normal),0.),1.5));c=mix(c,ref,weight);}
if(kind==15){
 // Remap the original UV bands, preserving the spots as the rabbit moves.
 float value=max(base.r,base.b);
 float red=smoothstep(.18,.81,(base.r-.82*base.g)/max(.16,base.b));
 float spot=smoothstep(.38,.78,base.g/max(.16,value));
 vec3 cream=vec3(1.,.88,.71),wine=vec3(.78,.12,.18),plum=vec3(.17,.065,.16);
 vec3 coat=mix(mix(cream,wine,red),vec3(1.,.79,.40),spot);
 coat=mix(plum,coat,smoothstep(.25,.83,value));
 // Fan out three dots along each lobe, in the local frame before ear flex.
 bool tall=furPos.y+furPos.z>.635;
 float along=tall?furPos.y-.55:.090-furPos.z;
 float across=tall?abs(furPos.x)-.040-.46*along:furPos.y-.545-.49*along;
 vec2 uvDot=vec2(across*1.42,along)*16.;
 float circle=length(vec2(uvDot.x,fract(uvDot.y)-.50));
 float size=.31+.055*sin(clock*3.2-uvDot.y);
 float fringe=(1.-smoothstep(size-.042,size+.042,circle))*smoothstep(.574,.613,furPos.y)*smoothstep(.063,.09,along);
 coat=mix(coat,wine,fringe*(1.-red));
 // The left and right eyes live on separate islands of rabbit-coat.jpg.
 vec2 eyeUV=(tex-(tex.y>.88?vec2(.425,.939):vec2(.338,.81)))*73.;
 coat=mix(coat,plum,1.-smoothstep(.82,1.17,length(eyeUV)));
 coat=mix(coat,cream,1.-smoothstep(.15,.33,length(eyeUV+vec2(.30,.29))));
 c=coat*(.69+.32*diffuse+.09*side)+vec3(1.,.77,.53)*spec*.11;
 c=mix(c,plum,.56*rim);
}
if(kind==1||kind==8||kind==10){
 vec2 d=p.xz-rabbitContact.xy;
 // A small constellation pools under the rabbit and spreads across the mirror.
 float stepWave=(1.-smoothstep(.1,1.1,length(d)))*rabbitContact.z;
 float swell=grabPull.w*(.62+.38*sin(length(p.xz)*3.6-clock*5.));
 vec2 grid=p.xz*3.6;
 grid.x+=.5*mod(floor(grid.y),2.);
 float radius=.29*stepWave+.33*swell;
 float dotMask=1.-smoothstep(radius,radius+.027,length(fract(grid)-.5));
 vec3 ink=mix(vec3(.96,.18,.21),vec3(1.,.81,.48),mod(floor(grid.x)+floor(grid.y),2.));
 c=mix(c,ink,dotMask*min(1.,radius*6.)*.84);
 c*=1.-rabbitContact.z*.48*exp(-dot(d,d)*10.);
}
if(catchLight>0.){
 // More dots appear as the shoot stretches. Anchor them to its skin.
 vec2 uvSpot=tex*vec2(5.,27.);
 uvSpot.x+=.5*mod(floor(uvSpot.y),2.);
 float spot=1.-smoothstep(.28,.32,length(fract(uvSpot)-.5));
 vec3 ink=mix(vec3(.93,.39,.45),vec3(.36,.048,.16),spot);
 c=mix(c,ink*(.63+.39*diffuse+.10*side),catchLight*grabPull.w);
 c+=catchLight*vec3(.15,.075,.054)*(.72+.25*sin(clock*2.6));
}
outC=vec4(c,1);}`;
function shader(t,txt){let s=gl.createShader(t);gl.shaderSource(s,txt);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const pg=gl.createProgram();gl.attachShader(pg,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(pg,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(pg);if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg));gl.useProgram(pg);
let U=Object.fromEntries('eye fwd right up lens flip depthPass rgb img shadowMap mirror hasMap rough glow screen kind clock sway rabbitPos rabbitPose rabbitGait isRabbit rabbitContact grabPull'.split(' ').map(k=>[k,gl.getUniformLocation(pg,k)]));const seti=(k,v)=>gl.uniform1i(U[k],v),setf=(k,v)=>gl.uniform1f(U[k],v),setv=(k,v)=>gl.uniform3fv(U[k],v);

const omitted=new Set(['Scalloped sanctuary','Gilt frame','Afternoon | tilted still life']);
const kinds={'Mirror floor':1,'Panoramic frieze':11,'Vault':7,'Walkable ring':8,'Outer promenade':8,'Connecting passage':8,'Promenade floor lights':13,'Outer wall lights':13,'Outer wall light loops':13,'Radial passage':10,'Dimensional whirlpool':12,'Portal barrel vault':5,'Portal cut stone':5,'Shadow at end of opening':9};
const sways={"Twisted calligraphy":1,"Ribbon gilding":1,"Bent flower stems":2,"Folded leaves":2,"Leaf midribs":2,"Flared petals":2,"Flower heart":2,"Pollen stipples":2,"Ceiling corolla":3,"Oculus":17,"Oculus heart":18,"Petal veins":3,"Canopy sweep":3,"Faceted seed lanterns":4,"Lamp filaments":4,"Drifting iris motes":5,"Fluted gourd":6,"Carved stalk":6,"Stalk flutes":6,"Folded fan":7,"Curling carmine shoots":7,"Votive blades":7,"Stuffed textile anemones":8,"Winged seeds":9,"Silver garden":9,"Outer wall lights":10,"Outer wall light loops":10,"Woven vortex":10,"Vortex stitches":10,"Ground fronds":11,"Painted eye relief":12,"Jewel irises":12,"Black pupils":12,"Catchlights":12,"Floating seed eyes":13,"Seed pupils":13,"Dimensional whirlpool":14};
function transforms(mesh,x,z){
 if(layout.shellMeshes.includes(mesh))return [0,layout.shellScale];
 let degrees=layout.artTurns[mesh]||0;
 if(mesh==='Ground fronds'||mesh==='Threshold reeds'){
  const a=(Math.atan2(x,-z)+2*Math.PI)%(2*Math.PI);
  degrees=layout.reedTurns[Math.floor(a/(Math.PI/4))]||0;
 }
 return [degrees*Math.PI/180,1];
}
function reposition(mesh,array,normal,positions){
 const source=positions||array;
 for(let i=0;i<array.length;i+=3){
  const [angle,scale]=transforms(mesh,source[i],source[i+2]),x=array[i],z=array[i+2];
  if(angle){const c=Math.cos(angle),s=Math.sin(angle);array[i]=x*c-z*s;array[i+2]=x*s+z*c;}
  if(!normal&&scale!==1){array[i]*=scale;array[i+2]*=scale;}
 }
 return array;
}
async function prepare({G,bytes}){
 const textures=await Promise.all(G.images.map(async im=>{
  const bm=await createImageBitmap(new Blob([bytes(im.bufferView)],{type:im.mimeType}));
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,bm);
  gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  bm.close();return t;
 }));
 function buffer(i,target,override){
  const a=G.accessors[i],b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,override||bytes(a.bufferView),gl.STATIC_DRAW);
 }
 return G.meshes.filter(m=>!omitted.has(m.name)).map(mesh=>{
  const p=mesh.primitives[0],vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const change=layout.artTurns[mesh.name]||layout.shellMeshes.includes(mesh.name)||['Ground fronds','Threshold reeds'].includes(mesh.name);
  const position=change?new Float32Array(bytes(G.accessors[p.attributes.POSITION].bufferView).slice().buffer):null;
  const normal=change?new Float32Array(bytes(G.accessors[p.attributes.NORMAL].bufferView).slice().buffer):null;
  if(change){reposition(mesh.name,normal,true,position);reposition(mesh.name,position,false);}
  ['POSITION','NORMAL','TEXCOORD_0'].forEach((k,i)=>{
   buffer(p.attributes[k],gl.ARRAY_BUFFER,i===0?position:i===1?normal:null);gl.enableVertexAttribArray(i);
   gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,0,0);
  });
  buffer(p.indices,gl.ELEMENT_ARRAY_BUFFER);
  const m=G.materials[p.material];
  return {vao,count:G.accessors[p.indices].count,m,t:textures[m.pbrMetallicRoughness.baseColorTexture?.index],kind:kinds[mesh.name]||(mesh.name.startsWith('Hanging gate')||mesh.name.includes('filigree')||mesh.name==='Portal beaded enamel'?14:0),sway:mesh.name==='Curling carmine shoots'&&mesh===G.meshes[15]?16:sways[mesh.name]||(mesh.name.startsWith('Hanging gate')||mesh.name.includes('filigree')||mesh.name==='Portal beaded enamel'?15:0)};
 });
}
const shapes=(await Promise.all(files.map(f=>prepare(unpack(f))))).flat();
const animatedWall=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,animatedWall);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,wallImage);
gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
wallImage.close();
const frieze=shapes.find(b=>b.kind===11);if(frieze)frieze.t=animatedWall;
const rabbitVao=gl.createVertexArray();gl.bindVertexArray(rabbitVao);
const dh=new DataView(rabbitData),vc=dh.getUint32(0,true),ic=dh.getUint32(4,true);
function rabbitBuffer(location,array,stride){
 const target=location<0?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER;
 const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,array,gl.STATIC_DRAW);
 if(location>=0){gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,stride,gl.FLOAT,false,0,0);}
}
rabbitBuffer(0,new Float32Array(rabbitData,8,vc*3),3);
rabbitBuffer(1,new Float32Array(rabbitData,8+vc*12,vc*3),3);
rabbitBuffer(2,new Float32Array(rabbitData,8+vc*24,vc*2),2);
rabbitBuffer(-1,new Uint32Array(rabbitData,8+vc*32,ic));
const rabbitCoat=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,rabbitCoat);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,rabbitBitmap);
gl.generateMipmap(gl.TEXTURE_2D);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
rabbitBitmap.close();
function drawRabbit(){
 const b=walker.state;
 seti('isRabbit',1);seti('sway',0);seti('kind',15);setf('rough',.47);setf('glow',0);
 bind(0,rabbitCoat);seti('hasMap',1);setv('rgb',[1,1,1]);
 gl.uniform4f(U.rabbitPos,b.x,b.y,b.z,b.yaw);
 gl.uniform4f(U.rabbitPose,b.speed,b.pitch,b.head,b.squat);
 gl.uniform4f(U.rabbitGait,b.phase,b.activity,b.sniff,b.age);
 gl.bindVertexArray(rabbitVao);gl.drawElements(gl.TRIANGLES,ic,gl.UNSIGNED_INT,0);
 seti('isRabbit',0);
}
function texture(w,h,depth){let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,w,h,0,depth?gl.DEPTH_COMPONENT:gl.RGBA,depth?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,null);for(let k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,depth?gl.NEAREST:gl.LINEAR);for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return t}
let dummy=texture(1,1,false);function bind(unit,t){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t)}
seti('img',0);seti('shadowMap',1);seti('mirror',2);gl.enable(gl.DEPTH_TEST);

let shadow=texture(1024,1024,true),sf=gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER,sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0);
gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
function draw(reflecting,shadowOnly=false){
 seti('isRabbit',0);
 for(const b of shapes){
  if(reflecting&&[1,8,10].includes(b.kind))continue;
  if(shadowOnly&&[1,7,8,10,11,12].includes(b.kind))continue;
  const m=b.m;
  bind(0,b.t||dummy);seti('hasMap',!!b.t);seti('kind',b.kind);seti('sway',b.sway);
  setf('rough',m.pbrMetallicRoughness.roughnessFactor);setf('glow',m.extras.glow);setv('rgb',m.extras.rgb);
  gl.bindVertexArray(b.vao);gl.drawElements(gl.TRIANGLES,b.count,gl.UNSIGNED_INT,0);
 }
 if(!shadowOnly)drawRabbit();
}
bind(1,dummy);bind(2,dummy);seti('depthPass',1);gl.viewport(0,0,1024,1024);
gl.clear(gl.DEPTH_BUFFER_BIT);draw(false,true);seti('depthPass',0);
let rf=gl.createFramebuffer(),rt,rb,w=0,h=0,rw=0,rh=0;
function resize(){
 const scale=Math.min(devicePixelRatio,1.20,1220/innerWidth,920/innerHeight);
 const nw=Math.max(1,Math.round(innerWidth*scale)),nh=Math.max(1,Math.round(innerHeight*scale));
 if(nw===w&&nh===h)return;
 w=canvas.width=nw;h=canvas.height=nh;rw=Math.max(1,Math.round(w*.55));rh=Math.max(1,Math.round(h*.55));
 if(rt)gl.deleteTexture(rt);if(rb)gl.deleteRenderbuffer(rb);
 bind(0,null);rt=texture(rw,rh,false);rb=gl.createRenderbuffer();
 gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,rw,rh);
 gl.bindFramebuffer(gl.FRAMEBUFFER,rf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,rt,0);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
}
function render(clock){
 resize();
 gl.uniform4fv(U.grabPull,ridePull);
 const b=walker.state;setv('rabbitContact',[b.x,b.z,Math.max(0,1-(b.y-.068)*2.4)]);
 const p=player,sa=Math.sin(p.yaw),ca=Math.cos(p.yaw),sb=Math.sin(p.pitch),cb=Math.cos(p.pitch);
 const cr=Math.cos(p.roll),sr=Math.sin(p.roll);
 setv('eye',[p.x,p.y+FLOOR+EYE,p.z]);setv('fwd',[sa*cb,sb,-ca*cb]);
 setv('right',[ca*cr-sa*sb*sr,cb*sr,sa*cr+ca*sb*sr]);
 setv('up',[-sa*sb*cr-ca*sr,cb*cr,ca*sb*cr-sa*sr]);
 const vertical=1/Math.tan((w<h?.65:.52)+.18*ridePull[1]);
 gl.uniform2f(U.lens,vertical*h/w,vertical);gl.uniform2f(U.screen,w,h);setf('clock',clock);
 gl.clearColor(.079,.05,.102,1);bind(1,shadow);bind(2,dummy);
 gl.bindFramebuffer(gl.FRAMEBUFFER,rf);gl.viewport(0,0,rw,rh);setf('flip',-1);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);draw(true);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);bind(2,rt);setf('flip',1);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);draw(false);
}
wireControls();let last=performance.now(),t=0,carry=0;
function loop(now){
 if(window.gallerySleeping){last=now;requestAnimationFrame(loop);return;}
 const dt=Math.min(.080,(now-last)/1000);last=now;carry+=dt;
 while(carry>=1/120){step(1/120);if(playing)walker.update(1/120,player);carry-=1/120}
 if(!motionPaused&&playing)t+=dt;
 render(t);requestAnimationFrame(loop);
}
render(t);document.body.dataset.ready='true';
status.textContent=touch?'拖动画面环视，使用方向键移动。':'WASD 移动，Shift 加速，空格跳跃。鼠标环视，Esc 暂停。';
enter.disabled=reset.disabled=motion.disabled=false;
window.galleryGame={getState:()=>({...player,playing,portalReached,motionPaused,rabbit:{...walker.state},riding:!!ride,
 stage:portalReached?'complete':ride?.release?'launch':ride?(ride.t<.77?'catch':'spin'):'chase'})};
requestAnimationFrame(loop);

}
main().catch(e=>{status.textContent=e.message;document.body.dataset.error=e.message});
