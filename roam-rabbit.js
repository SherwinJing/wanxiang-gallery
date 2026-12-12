function createRabbitWalker(){
 // Lead the player past the flowers, eyes and gourds before entering the thicket.
 const route=[[.78,-.87],[.31,-1.48],[-.35,-2],[-1.23,-2.18],[-2.04,-1.93],
              [-2.55,-1.21],[-2.79,-.4],[-2.75,.5],[-2.43,1.38],[-1.85,2.05],
              [-1.12,2.57],[-.25,2.72],[.54,2.58],[1.41,2.25],[2.07,1.71],
              [2.53,.97],[2.70,.07],[2.59,-.81],[2.33,-1.62],[1.93,-2.42],
              [1.70,-3.36],[.90,-3.68],[.24,-4.04],[-.19,-4.80]];
 const lure=route.length-4;
 const b={},tracks=new Float32Array(12);
 let stride=null,rest=0;
 function reset(){
  stride=null;rest=0;tracks.fill(-10);
  Object.assign(b,{x:route[0][0],z:route[0][1],y:.068,yaw:-.29,pitch:0,phase:0,
   activity:0,head:0,sniff:0,squat:0,age:0,speed:0,hop:0});
 }
 function update(dt,p){
  if(!motionPaused&&ridePull[0]<=.97)b.age+=dt;
  if(ridePull[0]>.49){
   if(ridePull[0]>.97)return;
   const t=ease((ridePull[0]-.49)/.43);
   b.y=.068+1.07*t;
   b.yaw=lerp(b.yaw,angleTo(b.yaw,.79),t*.18);
   b.squat=.08*Math.sin(Math.PI*t);b.pitch=-.12*t;
   b.head=.28*t;b.phase=.46;b.activity=t;b.speed=0;
   return;
  }
  const target=route[b.hop+1];
  if(!target){
   b.squat*=.85;
   b.head=.38*Math.sin(b.age*3.7);
   return;
  }
  if(!stride){
   rest+=dt;
   const distance=Math.hypot(p.x-b.x,p.z-b.z);
   const glanceBack=(b.hop===5||b.hop===12)&&rest<.40;
   const waits=!ride&&(b.hop>=lure||distance>2.50||glanceBack);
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
   // Two long leaps suspend the rabbit above the mirror before it looks back.
   const leap=!motionPaused&&(b.hop===4||b.hop===11);
   const duration=leap ? .51 : ride||distance<1.75 ? .245 : b.hop===0 ? .43 : .34;
   stride={time:0,duration,squat:b.squat,
    yaw:b.yaw,turn:angleTo(b.yaw,Math.atan2(x-b.x,z-b.z)),
    height:leap ? .73 : b.hop%2 ? .23 : .31};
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
   if(!motionPaused&&!ride){
    tracks.copyWithin(0,4);
    tracks.set([b.x,b.z,b.age,b.yaw],8);
   }
  }
 }
 reset();
 return {state:b,tracks,reset,update,atThicket:()=>b.hop>=lure};
}

const layout={"spokes":[76,296],"halfWidth":1.05,"start":3.7,"join":9.15,"inner":8.55,"outer":10.95,"wall":11.73,"shellScale":1.318,"artTurns":{"Curling carmine shoots":-16,"Twisted calligraphy":27,"Ribbon gilding":27,"Hanging wire":27,"Lacquer hull":5,"Gunwale":5,"Stuffed textile anemones":5,"Woven vortex":-16,"Vortex stitches":-16,"Silver garden":-16,"Bent flower stems":16,"Folded leaves":16,"Leaf midribs":16,"Flared petals":16,"Flower heart":16,"Pollen stipples":16},"reedTurns":{"1":-17,"6":-22},"shellMeshes":["Panoramic frieze","Mirror floor","Vault","Vermilion cornice"]};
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
let manualLook=0,drag=null,dirty=false;
let playing=false,jumpQueued=false,portalReached=false, motionPaused=matchMedia('(prefers-reduced-motion: reduce)').matches;
const allowed=new Set(['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight']);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function clearInput(){drag=null;pressed.clear();jumpQueued=false;player.vx=0;player.vz=0}
function resetPosition(){
 dirty=true;ride=null;ridePull.fill(0);delete document.body.dataset.riding;
 Object.assign(player,spawn);walker.reset();clearInput();portalReached=false;manualLook=0;
}
const passes=layout.spokes.map(degrees=>{
 const a=degrees*Math.PI/180;
 return [Math.sin(a),Math.cos(a)];
});
function canStand(x,z){
 const r=Math.hypot(x,z);
 if(r<4.02-BODY || (r>=layout.inner+BODY && r<=layout.outer-BODY))return true;
 if(z< -3.50 && z>=-4.12 && Math.abs(x)<1.36-BODY)return true;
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
  // Bank into the last stretch of the tunnel at the speed of the next camera.
  const dive=a.quiet?0:Math.max(0,(u-.78)/.22);
  p.roll=a.bank*(1-aim)-.4*dive*dive;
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
 if(t<1.93){
  // Follow the last leap, hold on the split, then pull against the coil.
  const a=g.start,turn=ease(t/.51),lift=ease((t-.48)/.51),u=ease((t-1.26)/.67);
  p.x=lerp(a.x,1.42,turn);p.z=lerp(a.z,-1.98,turn);
  const dip=Math.sin(Math.PI*u);
  p.y=a.y*(1-turn)+.32*u-.49*dip;
  p.yaw=lerp(a.yaw,angleTo(a.yaw,-.48),turn)+.20*u;
  const follow=ease((t-1.01)/.43)*(1.-ease((t-1.44)/.49));
  p.pitch=lerp(a.pitch,-.43,turn)+.46*lift-.37*u-.16*dip+.39*follow;
  p.roll=-.27*dip;
  ridePull[3]=ease((t-1.17)/.64);
  return;
 }
 // Two long arcs across the floor. The second turns over and dives to load the throw.
 const u=Math.min(1,(t-1.93)/3.24),s=Math.sin(Math.PI*u);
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
 const b=walker.state,dx=b.x-p.x,dz=b.z-p.z,distance=Math.hypot(dx,dz);
 manualLook=Math.max(0,manualLook-dt);
 // Assist a forward chase only while the player is looking at the rabbit.
 const turn=angleTo(p.yaw,Math.atan2(dx,-dz))-p.yaw;
 const assist=1-ease(manualLook/.22);
 if(front>0&&!side&&assist>0&&distance<3.5&&Math.abs(turn)<1.22&&Math.hypot(p.x,p.z)<4){
  const portrait=innerWidth<innerHeight;
  p.yaw+=(portrait?clamp(turn*11,-2.4,2.4):clamp(turn*7,-1.85,1.85))*dt*assist;
  const tilt=motionPaused?-Math.atan2(1.15+p.y,distance):.325-Math.atan2(1.63+p.y,distance);
  p.pitch+=(tilt-p.pitch)*dt*4*assist;
 }
 const length=Math.max(1,Math.hypot(front,side)),sx=Math.sin(p.yaw),cz=Math.cos(p.yaw);
 const running=pressed.has('ShiftLeft')||pressed.has('ShiftRight');
 let speed=running?SPEED*1.64:Math.hypot(p.x,p.z)<4.03?1.76:SPEED;
 if((sx*front+cz*side)*dx+(sx*side-cz*front)*dz>0)
  speed=Math.min(speed,Math.max(0,distance-.78)*2.5);
 const vx=(sx*front+cz*side)*speed/length,vz=(-cz*front+sx*side)*speed/length;
 const damping=1-Math.exp(-dt*19);
 p.vx+=(vx-p.vx)*damping;p.vz+=(vz-p.vz)*damping;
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
 if(walker.atThicket()&&(distance<.88||Math.hypot(p.x-1.65,p.z+2.90)<1.06))grab();
}
function look(dx,dy,scale){
 if(ride||(!dx&&!dy))return;
 // Let a deliberate pan take over, but never lose the chase to a stray pixel.
 manualLook=Math.min(.62,manualLook+Math.hypot(dx,dy)*scale*2.2);
 player.yaw=(player.yaw+dx*scale)%(2*Math.PI);
 player.pitch=clamp(player.pitch-dy*scale,-1.5,1.5);
}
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
  dirty=true;
  motion.setAttribute('aria-label',motionPaused?'恢复动态效果':'减少动态效果');
  motion.setAttribute('aria-pressed',String(motionPaused));
  if(motionPaused){
   walker.tracks.fill(-10);
   throwUp();
  }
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
 canvas.addEventListener('pointerdown',e=>{
  if(!playing)return;
  if(ride){throwUp();return;}
  if(document.pointerLockElement===canvas)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
 });
 canvas.addEventListener('pointermove',e=>{
  if(!playing||!drag||drag.id!==e.pointerId||document.pointerLockElement===canvas)return;
  look(e.clientX-drag.x,e.clientY-drag.y,touch?.004:.0033);drag.x=e.clientX;drag.y=e.clientY;
 });
 for(const e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,ev=>{if(drag?.id===ev.pointerId)drag=null});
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
 const [files,[rabbitData,rabbitBitmap],wallImage,eyeData]=await Promise.all([models(),rabbitAssets(),wallBitmap(),fetchBytes('./porcelain-eye.bin')]);
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
 if(!gl)throw new Error('请使用支持 WebGL 2 的浏览器打开。');
const vertex=`#version 300 es
precision highp float;layout(location=0)in vec3 pos;layout(location=1)in vec3 norm;layout(location=2)in vec2 uv;out vec3 p,n,sp;out vec2 tex;uniform vec3 eye,fwd,right,up;uniform vec2 lens;uniform float flip,clock;uniform int sway;uniform bool depthPass;
layout(location=3)in vec3 chip;
uniform vec4 rabbitPos,rabbitPose,rabbitGait;
uniform vec4 chase;uniform mediump int kind;uniform vec3 rabbitContact;
uniform bool isRabbit;uniform vec4 grabPull;out float catchLight;out vec3 localPos;flat out vec3 glance;
vec3 rotateY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
vec3 rotateX(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);}
vec3 lightCoord(vec3 w){return vec3(dot(w,normalize(vec3(.84,0,.54)))/15.,dot(w-vec3(0,2,0),normalize(vec3(.419,.629,-.652)))/15.,dot(w,normalize(vec3(.34,-.78,-.53)))/22.);}
float closeLid(float clock,float offset,float period){
 float t=mod(clock+offset,period);
 float blink=smoothstep(.0,.093,t)*(1.-smoothstep(.16,.32,t));
 float doubleBlink=.83*smoothstep(.55,.65,t)*(1.-smoothstep(.69,.84,t))*step(3.05,period);
 return min(1.,blink+doubleBlink);
}
const vec2 eyeCenters[4]=vec2[4](vec2(1.48,2.12),vec2(-.10,3.74),vec2(-1.60,2.27),vec2(-.24,.99));
// Four porcelain eyes above the fan, five smaller ones above the boat.
// One rigid frame per eye keeps the dot rows, lids and gaze together in the mirror.
void floatEye(out vec3 point,out vec3 normal){
 int k=gl_InstanceID;
 float t=clock,i=float(k),motion=chase.w;
 vec3 center,across;
 float width,tilt,blink;
 if(k<4){
  const vec4 sizes=vec4(1.04,1.35,1.02,.68);
  const vec4 angles=vec4(.30,-.05,-.31,-.08);
  width=sizes[k];tilt=angles[k];across=vec3(-1,0,0);
  center=vec3(eyeCenters[k],5.36);
  center+=motion*vec3(.22*sin(2.78*t),.22*cos(3.4*t+.42*i),-.29*(1.+sin(3.2*t+1.9*i)));
  blink=closeLid(t,1.31*i+.64,2.84+.31*i);
 }else{
  float j=i-4.;
  across=vec3(-.707107,0,.707107);
  width=.285;tilt=.18*sin(j*2.7);
  center=vec3(4.89,3.41+.38*sin(j),4.89)+across*((j-2.)*.644);
  float wave=3.*t+(center.x-center.z)*.56;
  center+=motion*vec3(.26*cos(3.*t),.31+.40*sin(wave)+.063*sin(t*1.33+j*.9),-.26*cos(3.*t));
  blink=closeLid(t,1.1+j*.73,3.4+j*.14);
 }
 blink*=motion;
 vec3 upAxis=vec3(0,1,0);
 mat3 frame=mat3(across*cos(tilt)-upAxis*sin(tilt),upAxis*cos(tilt)+across*sin(tilt),cross(across,upAxis));
 // Squeeze the shell. The upper lid sweeps over the iris independently.
 vec3 squeeze=vec3(1.,1.-.48*blink,1.-.21*blink);
 point=center+width*(frame*(pos*squeeze));
 normal=frame*(norm/squeeze);
 vec3 look=normalize((eye-center)*frame);
 // Follow the player, then pass a short eye roll down the row.
 vec2 gaze=vec2(.42,.18)*look.xy;
 float phase=mod(t-.16*i+(k<4 ? .37 : 2.06),3.92);
 float roll=6.283185*smoothstep(.02,1.14,phase);
 float sweep=smoothstep(.0,.23,phase)*(1.-smoothstep(.82,1.16,phase));
 gaze=mix(gaze,.3*gaze+vec2(.335*cos(roll),.175*sin(roll)),sweep);
 gaze=mix(gaze,vec2(.0,.165),smoothstep(1.08,1.6,grabPull.x));
 glance=vec3(gaze*motion,blink);
}
void main(){
vec3 moved=pos;
if(sway>0&&!depthPass){
 float a=atan(pos.x,-pos.z), t=clock;
 float f=sin(t*1.24+a*5.0+float(sway));
 float awake=chase.w;
 // The stems bow together. The ribbon folds back a beat later.
 if(sway==1){
  float bend=smoothstep(.05,1.6,pos.y)*(1.-smoothstep(3.5,7.8,pos.y));
  moved.xz+=vec2(sin(t*2.9+pos.y*1.4),cos(t*2.9-pos.y))*.47*bend*awake;
 }
 if(sway==2){
  float nod=.5+.5*sin(3.6*t+pos.y*.54);
  float flex=smoothstep(.06,3.9,pos.y)*awake;
  moved.y-=pos.y*awake*(.18*nod+.07*chase.z);
  moved.xz+=flex*vec2(.55*sin(t*2.65),.54*nod-.15);
 }
 if(sway==20)moved=rotateY(pos,awake*(.46*t+.094*chase.x));
 if(sway==3){
  float r=length(pos.xz),bloom=smoothstep(.12,.69,grabPull.z);
  moved.y+=.038*f;
  moved.xz+=normalize(pos.xz)*(1.-smoothstep(.46,4.6,r))*bloom*1.04;
  // Turn the three tiers in opposite directions without crossing their gaps.
  float rate=pos.y<6.97?1.:pos.y<7.27?-.73:.47;
  moved=rotateY(moved,awake*rate*(t*.36+2.2*grabPull.x+2.8*grabPull.z));
 }
 if(sway==17)moved.xz+=normalize(pos.xz)*.79*smoothstep(.18,.70,grabPull.z);
 if(sway==18){
  vec3 core=vec3(0.,6.48,0.);
  moved=mix(pos,core,smoothstep(.16,.48,grabPull.z));
 }
 if(sway==4){
  float w=smoothstep(0.,.90,7.68-pos.y);
  moved.x+=.115*f*w;moved.z+=.11*cos(t*1.12+a*3.)*w;
  if(pos.y>7.65)moved.y=7.81;
 }
 if(sway==6||sway==21){
  // Move each pumpkin with its own stalk. The two little ones follow in canon.
  int k=sway==21?0:gl_VertexID/(kind==18?5203:kind==19?414:612);
  vec2 axis=k==0?vec2(-4.051,4.344):k==1?vec2(-4.838,2.308):vec2(-3.251,6.380);
  float beat=fract(.92*t-float(k)*.23);
  float squash=smoothstep(0.,.15,beat)*(1.-smoothstep(.15,.32,beat));
  float spring=clamp((beat-.21)/.72,0.,1.);
  float jump=4.*spring*(1.-spring);
  float energy=awake*(.55+.45*smoothstep(1.,5.,chase.x));
  if(sway==21){
   int seed=gl_VertexID/363;
   if(seed==2||seed==3)moved.y+=.29+.50*energy*jump;
   if(seed==4)moved.y+=.28*energy*jump;
  }else{
   float stretch=energy*(.065*sin(6.283185*spring)-.29*squash);
   moved.xz=axis+(pos.xz-axis)*(1.-stretch*.10);
   moved.y=pos.y*(1.+stretch)+energy*jump*(.45+.18*float(k));
  }
 }
 if(sway==22){
  // All four layers of the fan bend together behind the blinking relief.
  moved.x+=awake*.48*sin(2.6*t-pos.y*1.35)*smoothstep(0.,3.,pos.y);
 }
 if(sway==7||sway==16){
  float tip=smoothstep(.1,3.25,pos.y)*awake;
  float phase=3.8*t+3.4*a-1.3*pos.y;
  moved.xz+=tip*vec2(.52*sin(phase),.32*cos(phase));
  moved.y+=tip*(.36*cos(phase)+.27*chase.z);
 }
 if(sway==2||sway==7||sway==16){
  float reach=smoothstep(.1,2.6,pos.y)*grabPull.w;
  moved.xz-=pos.xz*reach*(.11+.065*sin(t*3.+pos.y*1.8));
 }
 if(sway==8){moved.y+=.16*sin(t*1.8+a*8.)*smoothstep(.12,1.85,pos.y);moved.xz+=.12*vec2(f,cos(t*1.9+a*3.))*smoothstep(.24,1.8,pos.y);}
 if(sway==9){
  float w=smoothstep(.03,1.5,pos.y)*awake;
  moved.y+=.35*w*sin(t*3.3+a*8.);
  moved.xz+=.10*w*vec2(f,cos(t*1.6+a*3.));
 }
 if(sway==10){moved.y+=.19*f;moved.x+=.12*cos(t*.91+a*5.);}
 if(sway==11){moved.y+=.065*sin(t*2.1+a*9.)*smoothstep(.04,.65,pos.y);moved.xz+=.11*vec2(f,cos(t*1.7+a*3.))*smoothstep(.04,.68,pos.y);}
 if(sway==19||sway==8){
  float wave=3.*t+(pos.x-pos.z)*.56;
  moved.y+=awake*(.31+.40*sin(wave));
  moved.xz+=awake*vec2(.26,-.26)*cos(3.*t);
 }
 if(sway==5||sway==14||sway==15){
  vec2 d=pos.xy-vec2(0.,2.28);
  if(sway==5){
   float a0=atan(d.y,d.x);
   float spin=t*1.08,cs=cos(spin),ss=sin(spin);
   d=mat2(cs,ss,-ss,cs)*d*(1.+.08*sin(2.5*t+a0*4.));
   moved.z+=.24*sin(t*1.9+a0*5.);
  }
  float swayAngle=.145*sin(t*1.64),cp=cos(swayAngle),sp0=sin(swayAngle);
  d=mat2(cp,sp0,-sp0,cp)*d*(1.+.075*sin(t*3.40));
  moved.xy=vec2(.083*sin(t*1.23),2.34+.145*sin(t*1.82))+d;
  moved.z+=.11*cos(t*1.82)+d.x*.039*sin(t*1.29);
 }
}
catchLight=0.;
n=norm;glance=vec3(0);
if(kind==27)floatEye(moved,n);
// Paint lifts from the outside edge of the dais in three staggered strands.
// Each dot begins flat, rounds out, then winds into the ceiling aperture.
if(kind==26){
 float i=float(gl_InstanceID),strand=floor(i/48.),slot=mod(i,48.);
 float a=slot*.130899694+strand*2.14;
 float seed=fract(i*.618034);
 float wake=smoothstep(4.0,8.0,chase.x+1.7*sin(3.*a)-.65*strand);
 float rush=smoothstep(1.,2.88,grabPull.x-.38*strand);
 float exitTime=smoothstep(.0,.63,grabPull.z);
 float lift=wake*(.55+.45*sin(3.*a+clock*2.72+strand));
 float height=mix(lift*(1.55+1.26*strand),5.66+.21*strand,rush);
 float angle=a+clock*.53+wake*(.8*strand+1.35*lift)+rush*3.1+exitTime*3.2;
 float radius=mix(3.68-.22*strand,1.53+.79*strand,rush)*(1.-exitTime);
 vec3 center=vec3(sin(angle)*radius,.085+height,-cos(angle)*radius);
 float size=(.049+.083*seed)*smoothstep(.0,.16,wake)*(1.-exitTime);
 // Keep the pursuit lane clear and avoid slicing spheres at the near plane.
 size*=smoothstep(.64,1.52,distance(center,eye));
 size*=mix(1.,smoothstep(1.,2.19,length(center.xz-rabbitContact.xy)),1.-smoothstep(.8,2.1,height));
 vec3 ray=normalize(center-eye);
 size*=smoothstep(.003,.057,1.-dot(ray,fwd));
 int cell=gl_VertexID/6,corner=gl_VertexID%6;
 float u=float(cell%12)+float(corner==1||corner==2||corner==4);
 float v=float(cell/12)+float(corner==2||corner==4||corner==5);
 float lat=v*.39269908,lon=u*.52359878;
 n=vec3(sin(lat)*cos(lon),cos(lat),sin(lat)*sin(lon));
 moved=center+n*size*vec3(1.,.045+.955*wake,1.);
}
if(sway==16 && gl_VertexID<495){
 // First shoot, 33 rings with a duplicate vertex at each UV seam.
 float u=uv.y;
 moved+=vec3(-.34,.12,.46)*pow(u,1.72);
 if(grabPull.w>0.){
  float wrap=clamp((u-.34)/.66,0.,1.);
  float a=-.26-(1.65+4.9*grabPull.w)*wrap+.38*sin(grabPull.x*4.3+wrap*3.);
  a+=grabPull.y*.52*sin(grabPull.x*6.3);
  float depth=.78-.26*wrap;
  float r=1.27-.45*wrap+.105*cos(a*2.+grabPull.x*5.);
  r+=.16*smoothstep(4.65,5.17,grabPull.x); // loosen just before the throw
  r+=.16*grabPull.y*cos(a+grabPull.x*6.3);
  vec3 radial=right*cos(a)+up*sin(a);
  vec3 coil=eye+depth*(fwd+r*(right*cos(a)/lens.x+up*sin(a)/lens.y));
  float arm=min(1.,u/.34);
  vec3 center=mix(vec3(3.11,.01,-3.84),coil,arm);
  center+=sin(arm*3.14159265)*(1.48*right+.55*up+1.33*fwd);
  float phi=uv.x*6.2831853;
  vec3 crossSection=radial*cos(phi)+fwd*sin(phi);
  float width=mix(.21,min(.096,.16/lens.x),arm)*(1.-.57*wrap*wrap)*(1.-smoothstep(.91,1.,u));
  // Let the stem follow the tangent out of view once it coils around the player.
  float tow=smoothstep(.65,1.,grabPull.w);
  center=mix(center,coil+(1.-arm)*radial*1.95,tow);
  float grip=grabPull.w*mix(smoothstep(0.,.15,u),1.,tow);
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
 // Lift on the last bound, then separate patches of the actual painted skin.
 float t=grabPull.x,hover=smoothstep(.49,.93,t);
 moved*=1.+hover*.44;
 moved=rotateY(moved,rabbitPos.w)+rabbitPos.xyz;
 if(t>.98){
  float seed=fract(sin(dot(chip,vec3(12.7,81.1,38.5)))*3572.7);
  float phi=6.2831853*seed;
  float life=max(0.,t-.98-.17*seed);
  float burst=1.-exp(-4.2*life),rise=smoothstep(.20,1.52,life);
  float release=grabPull.z;
  vec3 pivot=rabbitPos.xyz+rotateY(chip*1.44,rabbitPos.w);
  vec3 shard=rotateX(rotateY(moved-pivot,life*(2.+5.*seed)),life*(6.-9.*seed));
  vec3 center=vec3(.30,1.61,-4.13);
  vec3 spray=vec3(cos(phi),.79*sin(phi)+.36,.44*cos(phi*4.));
  float radius=(.76+.66*fract(seed*23.))*burst*min(1.,.63+.45*lens.y/lens.x);
  vec3 fan=mix(pivot,center,burst)+radius*spray;
  float a=phi+life*1.77+release*4.;
  float r=(1.16+1.19*fract(seed*13.))*(1.-smoothstep(.04,.62,release));
  vec3 orbit=vec3(r*cos(a),6.05+.065*sin(3.*a),r*sin(a));
  float scale=(1.+.55*burst)*(1.-smoothstep(.18,.63,release));
  moved=mix(fan,orbit,rise)+shard*scale;
  n=rotateX(rotateY(n,life*(2.+5.*seed)),life*(6.-9.*seed));
 }
}
localPos=pos;
if(kind==27)localPos.z=norm.z; // Keep the back of the ceramic shell unpainted.
p=moved;tex=kind==26?vec2(float(gl_InstanceID),0.):uv;sp=lightCoord(moved);if(depthPass){gl_Position=vec4(sp,1);return;}vec3 d=moved*vec3(1,flip,1)-eye;float z=dot(d,fwd);gl_Position=vec4(dot(d,right)*lens.x,dot(d,up)*lens.y,1.00126*z-.10006,z);}`;
const frag=`#version 300 es
precision highp float;in vec3 p,n,sp;in vec2 tex;out vec4 outC;uniform vec3 rgb,eye;uniform sampler2D img,shadowMap,mirror;uniform bool hasMap,depthPass;uniform int kind;uniform float rough,glow,flip,clock;uniform vec2 screen;
uniform vec3 rabbitContact;uniform vec4 grabPull,chase,tracks[3];in float catchLight;in vec3 localPos;flat in vec3 glance;
// One painted eye appears first in the paw prints, then in the wall vortex.
vec3 openEye(vec3 ground,vec2 q,float lid,vec2 gaze,float phase){
 float edge=abs(q.y)-.59*lid*max(0.,1.-pow(abs(q.x),1.72));
 if(abs(q.x)>1.03||edge>.055)return ground;
 vec3 black=vec3(.042,.013,.091),gold=vec3(1.,.78,.15);
 vec2 d=q-gaze;
 float r=length(d),a=atan(d.y,d.x);
 float rays=cos(19.*a-3.*phase+7.*r);
 vec3 iris=mix(vec3(.025,.20,.64),vec3(.07,.90,.71),.54+.46*rays);
 iris=mix(iris,gold,1.-smoothstep(.007,.017,abs(r-.32)));
 iris=mix(iris,black,1.-smoothstep(.213,.228,r));
 iris=mix(iris,vec3(1.),1.-smoothstep(.05,.063,length(d-vec2(-.087,.10))));
 vec3 paint=mix(iris,black,smoothstep(.38,.403,r));
 paint=mix(paint,vec3(1.,.90,.67),smoothstep(.418,.432,r));
 paint=mix(paint,vec3(.97,.06,.34),smoothstep(-.12,-.075,edge));
 paint=mix(paint,black,smoothstep(-.062,-.04,edge));
 paint=mix(paint,gold,smoothstep(.003,.018,edge));
 return mix(ground,paint,(1.-smoothstep(.032,.052,edge))*(1.-smoothstep(.99,1.03,abs(q.x))));
}
// Fine, uneven loops on a dark ground. The wall repeats on an even cell count.
float net(vec2 uv){
 vec2 phase=uv*(6.2831853/215.);
 vec2 u=uv+.21*sin(phase.yx*78.+.57*sin(phase*96.))+.043*sin(phase.yx*161.);
 vec2 period=vec2(1.,1.73205);
 vec2 a=mod(u+.5*period,period)-.5*period,b=mod(u,period)-.5*period;
 vec2 d=abs(dot(a,a)<dot(b,b)?a:b);
 float edge=.5-max(d.x,dot(d,vec2(.5,.866025)));
 float aa=clamp(length(fwidth(u))*.47,.007,.105);
 return 1.-smoothstep(.020-aa,.022+aa,edge);
}
float printSpot(vec2 cells,float radius){
 float d=length(fract(cells+.5)-.5);
 float aa=clamp(fwidth(d)*.72,.012,.19);
 return 1.-smoothstep(radius-aa,radius+aa,d);
}
// Roll a painted pupil across a spherical cap. Clip the whole painting,
// including both catchlights, with a single pair of lids.
vec3 porcelainEye(vec3 local,vec3 glaze){
 vec3 ink=vec3(.035,.012,.083),gold=vec3(1.,.83,.105);
 float x=local.x,blink=glance.z;
 float arc=max(0.,.35*(1.-1.62*x*x+.65*x*x*x*x));
 float seam=-.24*arc;
 float gap=arc*(1.-blink);
 float edge=max(local.y-seam-1.24*gap,seam-local.y-.76*gap);
 float aa=clamp(fwidth(local.y)+.32*fwidth(x),.002,.032);
 // Keep the hand-shaped, spotted ceramic border from the original V2Fun mesh.
 float whiteGlaze=smoothstep(.30,.59,glaze.b)*smoothstep(.026,.09,arc)*smoothstep(.0,.28,local.z);
 vec3 border=glaze*vec3(1.34,1.12,1.06);
 vec3 lid=mix(vec3(.72,.016,.14),vec3(1.,.07,.24),smoothstep(.0,.27,edge));
 lid=mix(ink,lid,smoothstep(.007-aa,.016+aa,edge));
 vec2 q=vec2(x,local.y*(1.-.48*blink))/.76;
 vec3 ball=vec3(q,sqrt(max(0.,1.-dot(q,q))));
 vec2 g=glance.xy/.76;
 vec3 axis=vec3(g,sqrt(1.-dot(g,g)));
 vec2 d=.76*(q-g*(ball.z+dot(axis,ball))/(1.+axis.z));
 float r=length(d),angle=atan(d.y,d.x);
 float sun=.5+.5*cos(angle*23.+r*16.);
 vec3 iris=mix(vec3(.035,.30,.78),vec3(.01,.94,.80),sun*.54+.40);
 iris=mix(iris,ink,smoothstep(.242-aa,.242+aa,r));
 iris=mix(iris,gold,printSpot(vec2(angle*3.1831,(r-.219)*14.),.19));
 iris=mix(ink,iris,smoothstep(.148-aa,.148+aa,r));
 float glint=min(length(d-vec2(-.051,.069))-.048,length(d-vec2(.05,.102))-.016);
 iris=mix(iris,vec3(1.),1.-smoothstep(-aa,aa,glint));
 vec3 white=glaze*vec3(1.17,1.17,1.14);
 vec3 paint=mix(iris,white,smoothstep(.269-aa,.269+aa,r));
 paint=mix(paint,lid,max(smoothstep(-aa,aa,edge),smoothstep(.946,1.,blink)));
 return mix(border,paint,whiteGlaze);
}
void main(){
 if(depthPass){outC=vec4(1);return;}
 // The disused radial spurs and the north plank used to cover the floor mosaic.
 if((kind==10||kind==17)&&(p.z>0.||length(p.xz)<4.01))discard;
 if(kind==26){
  float hue=mod(floor(tex.x+.5),4.);
  vec3 dotColour=hue<1.?vec3(1.,.07,.34):hue<2.?vec3(1.,.82,.06):hue<3.?vec3(.23,1.,.86):vec3(1.,.89,.68);
  vec3 normal=normalize(n);
  float key=max(dot(normal,vec3(-.36,.82,.44)),0.);
  vec3 paint=dotColour*(.63+.47*key)+.43*pow(key,22.);
  outC=vec4(paint,1.);return;
 }
 vec3 base=hasMap?texture(img,tex).rgb:rgb;
vec3 normal=normalize(n+.00001);vec3 v=normalize(eye*vec3(1,flip,1)-p);if(dot(normal,v)<0.)normal=-normal;
vec3 l=normalize(vec3(-.34,.78,.53));vec3 q=sp*.5+.5;float sh=1.;
if(kind<5||kind==6||kind==8||kind==13||kind==14||kind==16||kind==17||kind==20||kind==25){
 sh=0.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float dep=texture(shadowMap,q.xy+vec2(x,y)/1024.).r;sh+=q.z-.0011<dep?1.:0.;}sh/=9.;
}
float diffuse=max(dot(normal,l),0.);float side=max(dot(normal,normalize(vec3(.78,.38,-.46))),0.);
float spec=pow(max(dot(normal,normalize(l+v)),0.),mix(80.,14.,rough));float rim=pow(1.-max(dot(normal,v),0.),3.);
vec3 c=base*(.42+.48*diffuse*(.48+.52*sh)+.14*side+.12*max(normal.y,0.))+vec3(1.,.78,.62)*spec*(1.-rough)*.43*sh+vec3(.19,.16,.30)*rim*.25;
c+=base*glow*.53;
if(kind==27){
 vec3 enamel=porcelainEye(localPos,base);
 c=enamel*(.85+.13*diffuse+.16*side)+vec3(.22,.14,.12)*spec+.045*rim;
}
if(kind==5) c=base*(.34+.43*smoothstep(-8.65,-6.21,p.z));

if(kind==7||kind==11){
 vec2 paper=kind==7?p.xz*2.5:tex*vec2(215.,23.);
 float lace=net(paper);
 vec3 dark=vec3(.028,.027,.086)+base*vec3(.25,.32,.48);
 vec3 thread=mix(vec3(.11,.55,.58),vec3(1.,.78,.21),smoothstep(.15,.45,base.r));
 c=dark+thread*lace*(kind==7?.54:.44);
}
if(kind==16||kind==20){
 float cross=tex.x*2.-1.,width=pow(max(.001,sin(tex.y*3.14159)),.62);
 vec2 cells=vec2(cross*3.,tex.y*(kind==16?13.:8.));
 float radius=(.18+.24*abs(cross))*(.68+.32*width);
 float spots=printSpot(cells,radius);
 vec3 ink=rgb.r>.92&&rgb.g<.4?vec3(1.,.96,.75):vec3(.04,.018,.072);
 vec3 dye=mix(rgb,ink,spots);
 float outline=smoothstep(.914,.99,abs(cross));
 if(kind==16){
  // A wave of the rabbit's colours runs out from the iris, then flows back in.
  float d=length(p.xz),arrival=grabPull.x-2.06-.29*d;
  float wave=smoothstep(0.,.9,arrival)*(1.-smoothstep(.52,.94,grabPull.z));
  float band=.5+.5*cos(atan(p.z,p.x)*5.+d*2.7-grabPull.x*3.);
  vec3 petal=mix(vec3(.028,.07,.86),vec3(.97,.035,.49),band*band);
  dye=mix(dye,mix(petal,vec3(.45,1.,.90),spots),wave);
 }
 float rib=1.-smoothstep(.013,.047,abs(cross));
 c=mix(dye*(.82+.18*diffuse+.07*sh),vec3(1.,.86,.48),max(rib,outline*.78)*width);
}
if(kind==22){
 float seeds=printSpot(tex*vec2(6.,21.),.26);
 c=mix(vec3(.025,.57,.34),vec3(.01,.11,.15),seeds)*(.78+.29*diffuse);
}
if(kind==23)c=base*(.91+.15*diffuse);
if(kind==18){
 // Seven lines of ink per rib. Narrow the dots toward both seams.
 float u=tex.x*84.,latitude=sin(3.14159265*tex.y);
 float crown=.5+.5*cos(6.2831853*floor(u+.5)/7.);
 float size=(.135+.306*crown)*(.64+.36*latitude);
 vec2 cells=vec2(u,tex.y*34.+.5*mod(floor(u+.5),2.));
 float dots=printSpot(cells,size);
 float groove=.5+.5*cos(75.3982237*tex.x);
 vec3 rind=mix(vec3(.87,.56,.028),vec3(1.,.91,.055),sqrt(groove));
 c=mix(rind,vec3(.027,.015,.042),dots)*(.81+.19*diffuse+.08*side)+.06*spec;
}
if(kind==19)c=mix(vec3(.035,.018,.045),vec3(1.,.82,.05),printSpot(tex*vec2(10.,14.),.25))*(.8+.22*diffuse);
if(kind==24){
 vec2 cells=tex*vec2(8.,29.);
 float dots=printSpot(cells,.26+.11*cos(6.283185*tex.y));
 c=mix(rgb,vec3(.024,.015,.055),dots)*(.70+.22*diffuse+.11*side);
}
if(kind==21){
 vec2 cells=tex*vec2(8.,14.);
 cells.x+=.5*mod(floor(cells.y+.5),2.);
 float dots=printSpot(cells,.30+.105*cos(6.283185*tex.y));
 vec3 ink=rgb.g>.7?vec3(.96,.022,.095):rgb.b>.26?vec3(.11,.008,.085):vec3(1.,.94,.78);
 c=mix(rgb,ink,dots)*(.67+.33*diffuse+.16*side)+.16*spec;
}
if(kind==7&&grabPull.z>0.){
 // Recess the painted dots into the vault behind the opening petals.
 float r=length(p.xz),a=atan(p.z,p.x);
 float through=max(0.,grabPull.z-1.);
 float rush=smoothstep(.75,1.65,grabPull.z)*chase.w;
 float depth=log(max(r,.006))*2.75+2.2*min(1.,grabPull.z)-through*(1.4+1.8*rush);
 float angle=a*2.546479+.42*depth;
 vec2 cell=vec2(fract(angle)-.5,fract(depth)-.5);
 float dotInk=1.-smoothstep(.20,.235,length(cell*vec2(1.,1.-.41*rush)));
 float petal=.5+.5*cos(8.*a+1.35*depth);
 float seam=1.-smoothstep(.009,.027,abs(cell.y));
 vec3 paper=mix(vec3(.006,.004,.07),vec3(.05,.14,.93),petal*petal);
 vec3 ink=mix(vec3(1.,.07,.55),vec3(.35,1.,.92),.5+.5*cos(floor(depth)*3.141593));
 // Let the porcelain and the ochre seal bleed outwards through the last rings.
 float glaze=smoothstep(.06,1.03,through+.14-r*.81);
 paper=mix(paper,mix(vec3(.26,.14,.23),vec3(.82,.58,.50),petal),glaze);
 ink=mix(ink,vec3(1.,.87,.61),glaze);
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
 vec3 cobalt=vec3(.035,.57,.60), lavender=vec3(.94,.13,.36);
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
 float awake=chase.w*smoothstep(13.,17.,chase.x);
 if(awake>0.){
  float blink=1.-smoothstep(1.64,2.09,grabPull.x);
  vec2 gaze=vec2(.28*sin(clock*2.)*(1.-grabPull.w),-.09*cos(clock*1.48));
  c=mix(c,openEye(c,xy*1.16,blink*awake,gaze,clock),awake*blink);
 }
}
if(kind==13&&p.y>.08){
 // Only light the bridge chevrons on a detour. Send the pulse back to the chase.
 float show=smoothstep(3.87,5.25,length(eye.xz));
 if(show==0.)discard;
 float pulse=.5+.5*cos(1.26*length(p.xz)+clock*4.);
 c=mix(vec3(.17,.14,.19),base*(.72+.72*pulse*pulse),show);
}else if(kind==13){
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
 // The nearest section of the frieze wakes with the rabbit. Each almond fits
 // inside one repeat of the net, including its tilt, so the seam stays clear.
 float k=floor(tex.x*32.);
 vec2 d=vec2((fract(tex.x*32.)-.5)*128.,(tex.y-.48-.21*sin(.785398*k+clock*1.2))*460.);
 float angle=.38*sin(k*1.3+clock*1.6),co=cos(angle),si=sin(angle);
 vec2 u=vec2(co*d.x+si*d.y,-si*d.x+co*d.y)/(39.+6.*cos(k*.9+clock*2.9));
 vec2 dir=normalize(p.xz);
 float nearRabbit=smoothstep(.54,.98,dot(dir,normalize(rabbitContact.xy)));
 float blinkTime=mod(clock+.31+k*.81,3.11+.17*mod(k,7.));
 float blink=smoothstep(.0,.10,blinkTime)*(1.-smoothstep(.18,.34,blinkTime));
 float alert=chase.w*max(nearRabbit,grabPull.w);
 float lid=mix(.38,.98,alert)*(1.-blink);
 vec2 gaze=vec2(.34*dot(vec2(-dir.y,dir.x),rabbitContact.xy)/3.,-.04+.16*grabPull.w);
 c=mix(c,openEye(c,u,lid,gaze,clock),.23+.47*alert);
 float pulse=.5+.5*sin(atan(p.x,-p.z)*8.-p.y*1.3-clock*1.05);
 c+=base*pulse*.068;
}
if(kind==3)c=base*(.96+.04*sh);
if(kind==4)c=base*(.78+.2*max(normal.y,0.))+.06*vec3(.9,.66,.53);
if(kind==1||kind==2){vec2 uv=gl_FragCoord.xy/screen;vec3 ref=texture(mirror,uv).rgb;float grain=fract(sin(dot(floor(p.xz*170.),vec2(12.98,78.23)))*4375.);float seam=1.-smoothstep(.0,.012,min(fract((p.z+.4)/2.2),1.-fract((p.z+.4)/2.2)));
c*=.74+.12*sh+.055*grain-.11*seam;float weight=(kind==1?.30:.13)*(.67+.33*pow(1.-max(dot(v,normal),0.),1.5));c=mix(c,ref,weight);}
if(kind==15){
 // Preserve the original electric blue, rose and mint UV islands.
 vec3 blue=vec3(.036,.20,1.),midnight=vec3(.008,.013,.14);
 float rose=smoothstep(.15,.83,(base.r-.8*base.g)/max(.17,base.b));
 float mint=smoothstep(.30,.78,base.g/max(.16,max(base.r,base.b)));
 vec3 coat=mix(blue,vec3(.99,.048,.52),rose);
 coat=mix(coat,vec3(.39,1.,.89),mint);
 coat=mix(midnight,coat,smoothstep(.06,.58,max(base.r,base.b)));
 // Fan out three dots along each lobe, in the local frame before ear flex.
 bool tall=localPos.y+localPos.z>.635;
 float along=tall?localPos.y-.55:.090-localPos.z;
 float across=tall?abs(localPos.x)-.040-.46*along:localPos.y-.545-.49*along;
 vec2 uvDot=vec2(across*1.42,along)*16.;
 float circle=length(vec2(uvDot.x,fract(uvDot.y)-.50));
 float size=.31+.055*sin(clock*3.2-uvDot.y);
 float fringe=(1.-smoothstep(size-.042,size+.042,circle))*smoothstep(.574,.613,localPos.y)*smoothstep(.063,.09,along);
 coat=mix(coat,vec3(.39,1.,.89),fringe*(1.-rose));
 // The left and right eyes live on separate islands of rabbit-coat.jpg.
 vec2 eyeUV=(tex-(tex.y>.88?vec2(.425,.939):vec2(.338,.81)))*73.;
 coat=mix(coat,midnight,1.-smoothstep(.82,1.17,length(eyeUV)));
 coat=mix(coat,vec3(.92,1.,1.),1.-smoothstep(.15,.33,length(eyeUV+vec2(.30,.29))));
 float shine=smoothstep(.96,1.19,grabPull.x)*(1.-smoothstep(1.25,1.70,grabPull.x));
 c=coat*(.82+.24*diffuse+.12*side)+vec3(.64,.94,1.)*(.16*spec+.24*rim+.27*shine);
}
// Project onto one plane so the iris stays intact across raised brass inlays.
vec2 floorXY=p.xz+(eye.xz-p.xz)*((.035-p.y)/max(.1,eye.y-p.y));
// The edge of the stage dissolves inwards. The same live room is visible
// below the path, rippled by the rabbit's footsteps.
bool paintedFloor=kind==1||kind==8||kind==10||kind==25;
if(paintedFloor&&flip>0.&&chase.w>0.){
 float r=length(floorXY);
 float wet=smoothstep(4.,9.,chase.x+.66*r)*(1.-smoothstep(4.1,5.65,r));
 float waves=sin(10.*r-clock*5.)*.0038;
 vec2 uv=gl_FragCoord.xy/screen+waves*vec2(cos(r),sin(r));
 vec3 below=texture(mirror,clamp(uv,vec2(.002),vec2(.998))).rgb;
 float moat=smoothstep(1.91,2.28,r);
 vec3 glass=vec3(.025,.018,.092)+below*vec3(.62,.57,.81);
 c=mix(c,glass,wet*(.36+.62*moat));
}
if(paintedFloor){
 vec2 d=floorXY-rabbitContact.xy;
 // A small constellation pools under the rabbit and spreads across the mirror.
 float stepWave=(1.-smoothstep(.1,1.1,length(d)))*rabbitContact.z;
 float swell=grabPull.w*(.62+.38*sin(length(p.xz)*3.6-clock*5.));
 vec2 grid=floorXY*3.6;
 grid.x+=.5*mod(floor(grid.y),2.);
 // When the rabbit waits, the nearest dots ripple out from its feet.
 float waiting=chase.w*smoothstep(.48,.86,chase.y-tracks[2].z)*(1.-smoothstep(.01,.42,grabPull.x));
 float breath=waiting*(.5+.5*cos(8.*length(d)-clock*4.8));
 float radius=(.23+.13*breath)*stepWave+.33*swell;
 float dotMask=1.-smoothstep(radius,radius+.027,length(fract(grid)-.5));
 vec3 ink=mix(vec3(.95,.11,.46),vec3(.49,.99,.85),mod(floor(grid.x)+floor(grid.y),2.));
 c=mix(c,ink,dotMask*min(1.,radius*6.)*.74);
 c*=1.-rabbitContact.z*.55*exp(-dot(d,d)*8.);
}
// The last three landings stay in world space when the rabbit moves on.
if(paintedFloor&&chase.w>0.){
 for(int j=0;j<3;j++){
  vec4 printAt=tracks[j];
  float t=chase.y-printAt.z;
  if(t<0.||t>1.38)continue;
  vec2 d=floorXY-printAt.xy;
  float distance=length(d);
  float wave=distance-t*3.65;
  float fade=1.-smoothstep(.44,.94,t);
  vec3 ink=mix(vec3(.99,.055,.42),vec3(.24,1.,.82),step(0.,wave));
  float ring=1.-smoothstep(.016,.044,abs(wave));
  float angle=atan(d.y,d.x);
  vec2 beads=vec2((fract(angle*4.456338+.5)-.5)*max(.12,distance)*.224,wave+.155);
  ring=max(ring,1.-smoothstep(.053,.072,length(beads)));
  c=mix(c,ink,ring*fade*.58);
  if(distance>1.16)continue;
  float watch=1.-smoothstep(6.,9.,chase.x)*(1.-smoothstep(15.,18.,chase.x));
  // Let the foot leave the print before its eyelid opens.
  float left=smoothstep(.12,.53,length(printAt.xy-rabbitContact.xy));
  float open=smoothstep(.07,.26,t)*(1.-smoothstep(.53,.93,t))*watch*left;
  if(open<.01)continue;
  float ca=cos(printAt.w),sa=sin(printAt.w);
  mat2 facing=mat2(ca,sa,-sa,ca);
  vec2 q=facing*d/(.45+.074*sin(t*3.8));
  vec2 look=facing*(eye.xz-printAt.xy);
  vec2 gaze=vec2(.29,.12)*look/max(.45,length(look));
  vec3 painted=openEye(c,q,open,gaze,t*3.);
  c=mix(c,painted,.80*smoothstep(.0,.33,open));
 }
}
// The split sends a single band of blue ink through the room. The old
// pigment remains visible until the expanding front reaches each surface.
if(grabPull.x>1.02&&chase.w>0.&&kind!=15&&kind!=16&&kind!=7&&kind!=12){
 float front=(grabPull.x-1.02)*8.-distance(p,vec3(.30,1.61,-4.13));
 float spread=smoothstep(-.55,1.12,front)*(1.-smoothstep(.23,.75,grabPull.z));
 float light=dot(c,vec3(.27,.57,.16));
 vec3 night=mix(vec3(.012,.008,.089),vec3(.039,.13,.86),smoothstep(.09,.46,light));
 vec3 glowInk=mix(vec3(1.,.075,.56),vec3(.19,1.,.85),smoothstep(-.08,.18,c.g-c.r));
 night=mix(night,glowInk,smoothstep(.39,.78,light));
 c=mix(c,night,.90*spread);
 c+=vec3(.06,.53,.74)*(1.-smoothstep(0.,.42,abs(front)));
}
if(catchLight>0.){
 // A pulse of the rabbit's blue travels along the same lacquered coil.
 float t=tex.y;
 vec2 cells=tex*vec2(6.,29.);
 cells.x+=.5*mod(floor(cells.y+.5),2.);
 float pulse=smoothstep(1.62,2.16,grabPull.x)*pow(.5+.5*cos(9.*t-5.2*grabPull.x),3.);
 float spots=printSpot(cells,.28+.086*cos(t*12.)+.036*pulse);
 vec3 lacquer=mix(vec3(.97,.024,.15),vec3(1.,.07,.48),.37+.33*cos(t*11.));
 vec3 ink=mix(lacquer,vec3(.068,.045,.79),pulse);
 vec3 pearls=mix(vec3(1.,.9,.62),vec3(.18,1.,.91),pulse);
 vec3 paint=mix(ink,pearls,spots);
 vec3 shine=vec3(1.,.64,.48)*pow(max(dot(normal,normalize(v+l*.58)),0.),26.);
 c=mix(c,paint*(.66+.30*diffuse+.19*side)+.25*shine+.13*rim,catchLight*grabPull.w);
}
outC=vec4(c,1);}`;
function shader(t,txt){let s=gl.createShader(t);gl.shaderSource(s,txt);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const pg=gl.createProgram();gl.attachShader(pg,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(pg,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(pg);if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg));gl.useProgram(pg);
let U=Object.fromEntries('eye fwd right up lens flip depthPass rgb img shadowMap mirror hasMap rough glow screen kind clock sway rabbitPos rabbitPose rabbitGait isRabbit rabbitContact grabPull chase tracks'.split(' ').map(k=>[k,gl.getUniformLocation(pg,k)]));const seti=(k,v)=>gl.uniform1i(U[k],v),setf=(k,v)=>gl.uniform1f(U[k],v),setv=(k,v)=>gl.uniform3fv(U[k],v);

const omitted=new Set(['Ground fronds','Scalloped sanctuary','Gilt frame','Afternoon | tilted still life',
 'Petal veins','Canopy sweep','Folded fan','Threshold reeds','Portal direction inlay',
 'Painted eye relief','Jewel irises','Black pupils','Catchlights','Floating seed eyes','Seed pupils']);
const kinds={'Curling carmine shoots':21,'Floor enamel marquetry':25,'Floor gilt veins':25,'Inlaid circles':25,'Inner brass band':25,'Outer brass band':25,'Outer engraved line':25,'Terrazzo joints':25,'Inlaid route markers':25,'Porcelain eye':27,'Votive blades':24,'Bent flower stems':22,'Flower heart':23,'Fluted gourd':18,'Carved stalk':19,'Flared petals':20,'Mirror floor':1,'Panoramic frieze':11,'Vault':7,'Walkable ring':8,'Outer promenade':8,'Connecting passage':8,'Promenade floor lights':13,'Outer wall lights':13,'Outer wall light loops':13,'Radial passage':10,'Passage brass inlay':17,'Paving joints':17,'Ceiling corolla':16,'Dimensional whirlpool':12,'Portal barrel vault':5,'Portal cut stone':5,'Shadow at end of opening':9};
const sways={"Twisted calligraphy":1,"Ribbon gilding":1,"Hanging wire":1,"Bent flower stems":2,"Folded leaves":2,"Leaf midribs":2,"Flared petals":2,"Flower heart":2,"Pollen stipples":2,"Ceiling corolla":3,"Oculus":17,"Oculus heart":18,"Faceted seed lanterns":4,"Lamp filaments":4,"Drifting iris motes":5,"Fluted gourd":6,"Carved stalk":6,"Stalk flutes":6,"Curling carmine shoots":7,"Votive blades":22,"Stuffed textile anemones":8,"Winged seeds":21,"Lacquer hull":19,"Gunwale":19,"Floor enamel marquetry":20,"Floor gilt veins":20,"Silver garden":9,"Outer wall lights":10,"Outer wall light loops":10,"Woven vortex":10,"Vortex stitches":10,"Ground fronds":11,"Dimensional whirlpool":14};
// Perimeter exhibits have a dedicated arc. Keep the two walkways open.
function transforms(mesh,x,z){
 if(layout.shellMeshes.includes(mesh))return [0,layout.shellScale];
 const degrees=layout.artTurns[mesh]||0;
 const a=Math.atan2(x,-z)*180/Math.PI+degrees;
 let angle=degrees;
 if(degrees===27)angle+=-14.5-.54*(a-116); // ribbons
 if(degrees===16)angle+=-7-.24*(a+28); // flowers
 if(degrees===-16)angle+=12-.30*(a+105); // wire garden
 let scale=1;
 if(mesh==='Floor enamel marquetry'||mesh==='Floor gilt veins'){
  const r=Math.hypot(x,z);
  scale=(r<=1.31?r:r<2.82?lerp(1.31,2.18,(r-1.31)/1.51):lerp(2.18,4.58,(r-2.82)/1.76))/r;
 }
 return [angle*Math.PI/180,scale];
}
// Keep the original 33-ring shoots, with room for their tips to swing.
function seatShoots(p,index){
 const slots={13:[0,2,4,6,8,10,12,14,16,18,20],14:[1,5,9,13,17],15:[3,7,11,15,19]};
 for(const [j,slot] of slots[index].entries()){
  const row=Math.floor(slot/7),a=(18+7*(slot%7)+3*(row%2))*Math.PI/180;
  const radius=4.94+row*1.14,start=3*495*j;
  const x=(p[start]+p[start+21])*.5,z=(p[start+2]+p[start+23])*.5;
  for(let i=start;i<start+3*495;i+=3){
   p[i]=radius*Math.sin(a)+.72*(p[i]-x);
   p[i+1]=i<start+45?0:Math.max(.003,p[i+1]);
   p[i+2]=-radius*Math.cos(a)+.72*(p[i+2]-z);
  }
 }
}
// Three independent pumpkins. Fit the stem, its flutes and the rind to the
// same axis, then sculpt twelve rounded lobes on the 43 x 121 vertex grid.
function carvePumpkins(name,p,n){
 const stride={'Fluted gourd':5203,'Carved stalk':414,'Stalk flutes':612}[name];
 const beds=[[-3.684,4.462,-137,5.94,1.39],[-4.907,2.602,-115.5,5.36,.68],[-2.786,6.010,-153,7.16,.54]];
 for(let i=0;i<p.length;i+=3){
  const [cx,cz,deg,r,size]=beds[Math.floor(i/(3*stride))],a=deg*Math.PI/180;
  let x=p[i]-cx,z=p[i+2]-cz;
  if(name==='Fluted gourd'){
   const j=(i/3)%stride,u=(j%121)*Math.PI/60,t=Math.floor(j/121)/42;
   const lobe=Math.cos(12*u),belly=Math.pow(Math.sin(t*Math.PI),.67);
   const radius=size*belly*(.91+.09*lobe)*(.94+.10*t);
   x=-radius*Math.sin(u);z=-radius*Math.cos(u);
   p[i+1]=size*(.88+.87*Math.cos(t*Math.PI)+.07*lobe*(1-belly)*belly);
   const slope=.73*Math.sin(12*u);
   n[i]=-Math.sin(u)-slope*Math.cos(u);n[i+1]=.76*Math.cos(t*Math.PI)/Math.max(.03,belly);
   n[i+2]=-Math.cos(u)+slope*Math.sin(u);
  }else{
   p[i+1]=(p[i+1]-.13)*1.10;
  }
  p[i]=x+r*Math.sin(a);p[i+2]=z-r*Math.cos(a);
 }
}
// Recut the four flower heads on their existing 23 x 15 petal grids.
// The tips curl forward, clear of the stem. Leave a slit between neighbours.
function sculptFlowers(p,index){
 const heads={54:[-5.03,3.62,-3.17,.97],57:[-3.75,4.58,-4.34,1.07],
              58:[-2.64,2.64,-5.,.73],59:[-3.47,1.58,-3.25,.53]};
 const [x,y,z,size]=heads[index],count=p.length/(345*3),axis=Math.atan2(-x,-z);
 for(let j=0;j<p.length/3;j++){
  const blade=Math.floor(j/345),t=Math.floor((j%345)/15)/22,u=(j%15)/7-1;
  const belly=Math.sin(Math.PI*t),theta=2*Math.PI*blade/count+.37*t+.28;
  const angle=theta+u*2.93/count*Math.pow(belly,.46);
  const r=size*(.11+.94*t+.066*t*Math.sin(3*theta));
  const fold=size*(.045+.22*t*t-.12*belly+.105*u*u*belly+.13*t*Math.cos(theta*4));
  p[j*3]=x+Math.cos(axis)*r*Math.cos(angle)+Math.sin(axis)*fold;
  p[j*3+1]=y+r*Math.sin(angle);
  p[j*3+2]=z-Math.sin(axis)*r*Math.cos(angle)+Math.cos(axis)*fold;
 }
}
function seatBoatAndBlades(name,index,p,n){
 if(name==='Votive blades'){
  // Keep the four layers behind the moving eyes.
  const z0=6.94+(index-29)*.25;
  for(let i=0;i<p.length;i+=3){
   p[i]*=.86;p[i+1]*=.803;p[i+2]=z0+(p[i+2]-6.25)*.10;
   n[i]/=.86;n[i+1]/=.803;n[i+2]/=.10;
  }
  return;
 }
 if(!['Lacquer hull','Gunwale','Stuffed textile anemones'].includes(name))return;
 const c=Math.cos(140*Math.PI/180),s=Math.sin(140*Math.PI/180),q=Math.SQRT1_2;
 const anemone=name==='Stuffed textile anemones';
 const width=.7*(anemone ? .72:1),depth=anemone ? .67:1;
 for(let i=0;i<p.length;i+=3){
  const x=(c*p[i]+s*p[i+2])*width,z=6.13+(s*p[i]-c*p[i+2]-6.13)*depth;
  const nx=(c*n[i]+s*n[i+2])/width,nz=(s*n[i]-c*n[i+2])/depth;
  if(anemone){p[i+1]=.91*p[i+1]+.21;n[i+1]/=.91;}
  p[i]=(z-x)*q;p[i+2]=(z+x)*q;
  n[i]=(nz-nx)*q;n[i+2]=(nz+nx)*q;
 }
}
// Each original corolla strip has 22 rows of 10 vertices. Fit the blades
// inside their own sectors and keep the three overlapping tiers vertically apart.
function seatPetals(array){
 for(let start=0;start<array.length;start+=220*3){
  const x=array[start],z=array[start+2],base=Math.hypot(x,z);
  const tier=base<1?0:base<3?1:2;
  const count=[12,17,24][tier],axis=Math.atan2(x,-z);
  for(let j=0;j<220;j++){
   const t=Math.floor(j/10)/21,cross=j%10/4.5-1;
   const arch=Math.sin(Math.PI*t);
   const angle=axis+.36*t+.09*arch+cross*.94*Math.PI/count*Math.pow(arch,.62);
   const r=lerp([.46,1.71,3.52][tier],[2.22,4.05,5.38][tier],t);
   const i=start+j*3;
   array[i]=r*Math.sin(angle);
   array[i+1]=6.82+.30*tier+.075*t-.112*arch*(1.-.5*cross*cross);
   array[i+2]=-r*Math.cos(angle);
  }
 }
}
// The high lights are pairs of quads on the bridges. Reverse each pair
// around its own centre, leaving the lights on the outer ring as they are.
function turnBridgeLights(p){
 for(let i=0;i<p.length;i+=24){
  if(p[i+1]<.08)continue;
  for(const axis of [0,2]){
   let sum=0;
   for(let j=i+axis;j<i+24;j+=3)sum+=p[j];
   for(let j=i+axis;j<i+24;j+=3)p[j]=2*(sum/8)-p[j];
  }
 }
}
function reposition(mesh,array,normal,positions){
 const source=positions||array;
 for(let i=0;i<array.length;i+=3){
  const [angle,scale]=transforms(mesh,source[i],source[i+2]),x=array[i],z=array[i+2];
  if(angle){const c=Math.cos(angle),s=Math.sin(angle);array[i]=x*c-z*s;array[i+2]=x*s+z*c;}
  if(normal)continue;
  const y=array[i+1];
  if(mesh==='Panoramic frieze')array[i+1]*=7.81/7.70;
  if(layout.artTurns[mesh]===16)array[i+1]=Math.max(0,y-.075)*.758;
  if(layout.artTurns[mesh]===27)array[i+1]=y>7.5?7.81:y*.736;
  if(mesh==='Silver garden')array[i+1]*=.55;
  if(mesh==='Winged seeds'||mesh==='Woven vortex'||mesh==='Vortex stitches')array[i+1]*=.862;
  if(scale!==1){array[i]*=scale;array[i+2]*=scale;}
 }
 return array;
}
// Mesh indices in the gallery GLB distinguish colourways of the same sculpture.
const inks={13:[1,.041,.11],14:[1,.91,.78],15:[.99,.115,.49],
 29:[.94,.072,.23],30:[.14,.78,.65],31:[.87,.095,.52],32:[1,.76,.044],
 54:[.90,.09,.48],57:[1,.063,.18],58:[1,.78,.037],59:[.14,.88,.72],
 69:[1,.04,.11],71:[1,.91,.78],72:[.92,.085,.43],73:[1,.82,.045],74:[.17,.84,.69]};
// Conservative spheres for the perimeter exhibits. Keep the moving camera
// coil, rotating floor and ceiling, and other unbounded groups in both passes.
function exhibitBounds(sway,xyz){
 let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
 for(let i=0;i<xyz.length;i+=3){
  x0=Math.min(x0,xyz[i]);x1=Math.max(x1,xyz[i]);
  y0=Math.min(y0,xyz[i+1]);y1=Math.max(y1,xyz[i+1]);
  z0=Math.min(z0,xyz[i+2]);z1=Math.max(z1,xyz[i+2]);
 }
 // Include the sway amplitude and the inward pull on the flowers during a grab.
 const pad=sway===2?1.25:sway===10?.26:1.1;
 return {x:(x0+x1)/2,y:(y0+y1)/2,z:(z0+z1)/2,
  r:Math.hypot(x1-x0,y1-y0,z1-z0)/2+pad,pull:sway===2?1.55:0};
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
  const name=mesh.name,index=G.meshes.indexOf(mesh);
  const pumpkin=['Fluted gourd','Carved stalk','Stalk flutes'].includes(name);
  const change=layout.artTurns[name]||layout.shellMeshes.includes(name)||pumpkin||
   ['Promenade floor lights','Votive blades','Winged seeds','Ceiling corolla','Floor enamel marquetry','Floor gilt veins'].includes(name);
  const position=change?new Float32Array(bytes(G.accessors[p.attributes.POSITION].bufferView).slice().buffer):null;
  const normal=change?new Float32Array(bytes(G.accessors[p.attributes.NORMAL].bufferView).slice().buffer):null;
  if(name==='Promenade floor lights')turnBridgeLights(position);
  else if(name==='Ceiling corolla')seatPetals(position);
  else if(name==='Curling carmine shoots')seatShoots(position,index);
  else if(pumpkin)carvePumpkins(name,position,normal);
  else if(change){
   if(name==='Flared petals')sculptFlowers(position,index);
   if(name==='Folded leaves'||name==='Leaf midribs'){
    const stride=3*(name==='Folded leaves'?273:119);
    for(let i=0;i<position.length;i++){
     const base=i-i%stride+i%3;
     position[i]=lerp(position[base],position[i],.73);
    }
   }
   reposition(name,normal,true,position);reposition(name,position,false);
   seatBoatAndBlades(name,index,position,normal);
  }
  ['POSITION','NORMAL','TEXCOORD_0'].forEach((k,i)=>{
   buffer(p.attributes[k],gl.ARRAY_BUFFER,i===0?position:i===1?normal:null);gl.enableVertexAttribArray(i);
   gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,0,0);
  });
  buffer(p.indices,gl.ELEMENT_ARRAY_BUFFER);
  const m=G.materials[p.material];
  const glaze=mesh.name==='Silver garden'?4:mesh.name==='Stuffed textile anemones'?3:undefined;
  const sway=mesh.name==='Curling carmine shoots'&&mesh===G.meshes[15]?16:sways[mesh.name]||(mesh.name.startsWith('Hanging gate')||mesh.name.includes('filigree')||mesh.name==='Portal beaded enamel'?15:0);
  const bounds=[1,2,6,8,9,10,14,15,19,21,22].includes(sway)
   ?exhibitBounds(sway,position||new Float32Array(bytes(G.accessors[p.attributes.POSITION].bufferView).slice().buffer)):null;
  return {vao,bounds,sway,count:G.accessors[p.indices].count,m,ink:[16,20,21,24].includes(kinds[name])?inks[index]:null,t:textures[m.pbrMetallicRoughness.baseColorTexture?.index??glaze],kind:kinds[mesh.name]||(mesh.name.startsWith('Hanging gate')||mesh.name.includes('filigree')||mesh.name==='Portal beaded enamel'?14:0)};
 });
}
const shapes=(await Promise.all([...files,eyeData].map(f=>prepare(unpack(f))))).flat();
const animatedWall=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,animatedWall);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,wallImage);
gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
wallImage.close();
const frieze=shapes.find(b=>b.kind===11);if(frieze)frieze.t=animatedWall;
const rabbitVao=gl.createVertexArray();gl.bindVertexArray(rabbitVao);
const dh=new DataView(rabbitData),vc=dh.getUint32(0,true),ic=dh.getUint32(4,true);
// Give each triangle a single cell anchor. Neighbours in a cell fly as one
// piece, while shared vertices on opposite sides of a crack can come apart.
const faces=new Uint32Array(rabbitData,8+vc*32,ic),xyz=new Float32Array(rabbitData,8,vc*3);
const anchors=new Float32Array(ic*3);
for(let i=0;i<ic;i+=3){
 for(let k=0;k<3;k++){
  const mid=(xyz[3*faces[i]+k]+xyz[3*faces[i+1]+k]+xyz[3*faces[i+2]+k])/3;
  const axis=(Math.floor(mid*8.5)+.5)/8.5;
  for(let j=i;j<i+3;j++)anchors[3*j+k]=axis;
 }
}
function rabbitBuffer(location,source,stride){
 const values=location===3?source:new Float32Array(ic*stride);
 if(location!==3)for(let i=0;i<ic;i++){
  for(let j=0;j<stride;j++)values[stride*i+j]=source[stride*faces[i]+j];
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,values,gl.STATIC_DRAW);
 gl.enableVertexAttribArray(location);
 gl.vertexAttribPointer(location,stride,gl.FLOAT,false,0,0);
}
rabbitBuffer(0,xyz,3);
rabbitBuffer(1,new Float32Array(rabbitData,8+vc*12,vc*3),3);
rabbitBuffer(2,new Float32Array(rabbitData,8+vc*24,vc*2),2);
rabbitBuffer(3,anchors,3);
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
 gl.bindVertexArray(rabbitVao);gl.drawArrays(gl.TRIANGLES,0,ic);
 seti('isRabbit',0);
}
function texture(w,h,depth){let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,w,h,0,depth?gl.DEPTH_COMPONENT:gl.RGBA,depth?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,null);for(let k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,depth?gl.NEAREST:gl.LINEAR);for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return t}
let dummy=texture(1,1,false);function bind(unit,t){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t)}
seti('img',0);seti('shadowMap',1);seti('mirror',2);gl.enable(gl.DEPTH_TEST);

let shadow=texture(1024,1024,true),sf=gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER,sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0);
gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
function draw(reflecting,visible){
 const shadowOnly=!visible;
 seti('isRabbit',0);
 for(const b of shapes){
  if(ridePull[2]>1&&b.kind!==7)continue;
  if(reflecting&&[1,8,10,17,25].includes(b.kind))continue;
  if(shadowOnly&&[1,7,8,10,11,12,17,27].includes(b.kind))continue;
  if(visible&&b.bounds&&!visible(b.bounds,reflecting))continue;
  const m=b.m;
  bind(0,b.t||dummy);seti('hasMap',!!b.t);seti('kind',b.kind);seti('sway',b.sway);
  setf('rough',m.pbrMetallicRoughness.roughnessFactor);setf('glow',m.extras.glow);setv('rgb',b.ink||m.extras.rgb);
  gl.bindVertexArray(b.vao);
  if(b.kind===27)gl.drawElementsInstanced(gl.TRIANGLES,b.count,gl.UNSIGNED_INT,0,9);
  else gl.drawElements(gl.TRIANGLES,b.count,gl.UNSIGNED_INT,0);
 }
 if(!shadowOnly&&ridePull[2]<=1){
  if(!motionPaused&&walker.state.hop>=3&&ridePull[2]<.63){
   seti('sway',0);seti('kind',26);gl.bindVertexArray(null);
   gl.drawArraysInstanced(gl.TRIANGLES,0,12*8*6,48*3);
  }
  drawRabbit();
 }
}
bind(1,dummy);bind(2,dummy);seti('depthPass',1);gl.viewport(0,0,1024,1024);
gl.clear(gl.DEPTH_BUFFER_BIT);draw(false);seti('depthPass',0);
let rf=gl.createFramebuffer(),rt,rb,w=0,h=0,rw=0,rh=0;
function resize(){
 const scale=Math.min(devicePixelRatio,1.20,1220/innerWidth,920/innerHeight);
 const nw=Math.max(1,Math.round(innerWidth*scale)),nh=Math.max(1,Math.round(innerHeight*scale));
 if(nw===w&&nh===h)return;
 w=canvas.width=nw;h=canvas.height=nh;rw=Math.max(1,Math.round(w*.72));rh=Math.max(1,Math.round(h*.72));
 if(rt)gl.deleteTexture(rt);if(rb)gl.deleteRenderbuffer(rb);
 bind(0,null);rt=texture(rw,rh,false);rb=gl.createRenderbuffer();
 gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,rw,rh);
 gl.bindFramebuffer(gl.FRAMEBUFFER,rf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,rt,0);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
}
function render(clock){
 resize();
 gl.uniform4fv(U.grabPull,ridePull);
 const b=walker.state;
 setv('rabbitContact',[b.x,b.z,Math.max(0,1-(b.y-.068)*2.4)]);
 gl.uniform4f(U.chase,b.hop+b.phase,b.age,b.activity*Math.sin(b.phase*Math.PI),motionPaused?0:1);
 gl.uniform4fv(U.tracks,walker.tracks);
 const p=player,sa=Math.sin(p.yaw),ca=Math.cos(p.yaw),sb=Math.sin(p.pitch),cb=Math.cos(p.pitch);
 const cr=Math.cos(p.roll),sr=Math.sin(p.roll);
 const fwd=[sa*cb,sb,-ca*cb],right=[ca*cr-sa*sb*sr,cb*sr,sa*cr+ca*sb*sr];
 const up=[-sa*sb*cr-ca*sr,cb*cr,ca*sb*cr-sa*sr],eyeY=p.y+FLOOR+EYE;
 setv('eye',[p.x,eyeY,p.z]);setv('fwd',fwd);setv('right',right);setv('up',up);
 const wide=(motionPaused?0:.085)*(1.-ease(ridePull[0]/.56));
 const vertical=1/Math.tan((w<h?.65:.52)+wide+.18*ridePull[1]),horizontal=vertical*h/w;
 const scaleX=Math.hypot(1,horizontal),scaleY=Math.hypot(1,vertical);
 function visible(b,mirror){
  const x=b.x-p.x,y=(mirror?-b.y:b.y)-eyeY,z=b.z-p.z,r=b.r+b.pull*ridePull[3];
  const depth=x*fwd[0]+y*fwd[1]+z*fwd[2];
  return depth+r>0 &&
   Math.abs(x*right[0]+y*right[1]+z*right[2])*horizontal<=depth+r*scaleX &&
   Math.abs(x*up[0]+y*up[1]+z*up[2])*vertical<=depth+r*scaleY;
 }
 gl.uniform2f(U.lens,horizontal,vertical);gl.uniform2f(U.screen,w,h);setf('clock',clock);
 gl.clearColor(.079,.05,.102,1);bind(1,shadow);
 // No reflected pixel can reach the screen when every corner looks above the horizon.
 if(fwd[1]<Math.abs(right[1])/horizontal+Math.abs(up[1])/vertical){
  bind(2,dummy);
  gl.bindFramebuffer(gl.FRAMEBUFFER,rf);gl.viewport(0,0,rw,rh);setf('flip',-1);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);draw(true,visible);
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);bind(2,rt);setf('flip',1);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);draw(false,visible);
}
window.addEventListener('resize',()=>{dirty=true});
wireControls();let last=performance.now(),t=0,carry=0;
function loop(now){
 // Only the vault is still visible. Keep it travelling behind the expanding opening.
 if(portalReached&&!motionPaused&&ridePull[2]<2.5){
  const s=ridePull[2]=Math.min(2.5,ridePull[2]+Math.min(.08,(now-last)/1000));
  const u=(s-1)/2.02;
  player.roll=-.4-(Math.PI*2-.4)*u*(1+u-u*u);
  ridePull[1]=.8*Math.sin(Math.PI*u);
  render(t);last=now;requestAnimationFrame(loop);return;
 }
 if(window.gallerySleeping||(!playing&&!dirty)){last=now;requestAnimationFrame(loop);return;}
 const dt=Math.min(.080,(now-last)/1000);last=now;carry+=dt;
 while(carry>=1/120){step(1/120);if(playing)walker.update(1/120,player);carry-=1/120}
 if(!motionPaused&&playing)t+=dt;
 render(t);dirty=false;requestAnimationFrame(loop);
}
render(t);document.body.dataset.ready='true';
status.textContent=touch?'拖动画面环视，使用方向键移动。':'WASD 移动，Shift 加速，空格跳跃。鼠标环视，Esc 暂停。';
enter.disabled=reset.disabled=motion.disabled=false;
window.galleryGame={getState:()=>({...player,playing,portalReached,motionPaused,rabbit:{...walker.state},riding:!!ride,
 stage:portalReached?'complete':ride?.release?'launch':ride?(ride.t<1.93?'catch':'spin'):'chase'})};
requestAnimationFrame(loop);

}
main().catch(e=>{status.textContent=e.message;document.body.dataset.error=e.message});
