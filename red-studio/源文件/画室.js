import * as T from '../vendor/three.module.min.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import daylight from './窗光方向.json';
import {contactStroke} from './落脚笔触.js';
import {oilFinish} from './油画成像.js';
import {studioPassage} from './穿画入室.js';
import {rabbitMovement} from './兔子活动.js';
import {makeRoomRabbit} from './群青兔动作.js';
import {deskDuet} from './桌边双拍.js';
import {stillLife} from './静物回应.js';
import {gestureGuide} from './手势提示.js';
import {furnish} from './室内布置.js';
import {waterSearch} from './水面寻兔.js';
import {paintPlanter} from './花器绘色.js';
import {shapeBlueTable} from './桌形绘色.js';
import {seatWindowHeader} from './窗框上沿.js';
import {paintLemonDish,shapeStudioDesk} from './静物台绘色.js';
import {posterCutout} from './海报留形.js';
import {silverMirror} from './旧镜银层.js';
import {paintedGlass,paintedFish} from './鱼缸绘色.js';

import {gouache} from './颜料材质.js';
import {cobaltPaint} from './群青绘色.js';
import {paintGarden} from './花园绘色.js';
import {painted,paintsReady} from './装饰画材质.js';

import {roomExits} from './画室出入口.js';
import {linkGallery} from './水面连廊.js';
import {walkInput} from './行走输入.js';
import {createChaseScore} from './追兔配乐.js';
const $=id=>document.getElementById(id);
const stage=$('stage'),canvas=$('world'),message=$('hint'),object=$('object'),angle=$('angle');
const clamp=T.MathUtils.clamp,rad=T.MathUtils.degToRad;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const V=(x,y,z)=>new T.Vector3(x,y,z);
const wideViews={
  entry:[[-.17,1.51,3.08],[.095,1.11,-1.49]],
  door:[[-1.68,1.45,2.27],[-1.70,1.17,4.43]],
  table:[[-2.1,1.54,2.28],[-.78,1.11,-.43]],
  window:[[-.53,1.65,.86],[-1.53,1.86,-3.02]],
  chair:[[-1.75,1.44,2.96],[2.05,1.06,.34]],
  studio:[[1.18,1.49,1.23],[.59,1.09,4.09]],
  end:[[1.20,2.07,-.95],[1.76,2.22,-3.38]],
};
wideViews.poster=wideViews.end;
const portraitViews={...wideViews,
  studio:[[.84,1.43,.13],[.61,1.17,4.09]],
  entry:[[-3.56,1.55,2.78],[-.48,1.19,-.39]],
  window:[[-1.45,1.79,1.62],[-1.18,1.92,-3.02]],
  chair:[[-3.81,1.43,4.18],[1.85,.99,.33]],
  end:[[1.43,2.13,-1.45],[1.86,2.18,-3.38]],
};
portraitViews.poster=portraitViews.end;
let views=wideViews;
const scene=new T.Scene();scene.background=new T.Color('#c99673');
function loadFailure(description){
  const load=$('load');
  load.dataset.failed='';load.hidden=false;load.setAttribute('aria-label',description);
  load.querySelector('use').setAttribute('href','#fault');$('retry').hidden=false;
}
$('retry').addEventListener('click',()=>location.reload());
let renderer;
try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});}
catch(error){loadFailure('无法开启三维画面，可开启浏览器硬件加速后重试。');throw error;}
renderer.setPixelRatio(Math.min(1.65,window.devicePixelRatio||1));
renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const finish=oilFinish(renderer);
const camera=new T.PerspectiveCamera(54,1,.045,38);
const set=furnish(scene),loader=new GLTFLoader(),clock=new T.Clock();
const passage=studioPassage(set.doorHinge,stage);
const ptr=new T.Vector2(),ray=new T.Raycaster(),held=new Set();
const actor=new T.Group();actor.userData.action='rabbit';set.chair.add(actor);
const roaming=rabbitMovement(actor,set,stage,reduced);
const water=waterSearch(set.bowl,set.fish,stage,()=>{
  roaming.recall();score.cue();goToClue();
},i=>{score.note(i===1?69:62,.34);pointTo($('lure'));hint('红鱼游开了。唤一声兔子，看哪片倒影会抖两下。');});
const soles=new T.Group();actor.add(soles);
const paws=contactStroke(soles,.76,.37),jarBase=contactStroke(set.bowl,.94,.68);
const desiredPos=V(0,0,0),desiredAim=V(0,0,0),focus=V(0,0,0);
const stationApproach=new T.Line3(),nearestApproach=V(0,0,0);
let rabbitPerformance;
const chairYaw=slider=>rad(daylight.chairRestYaw-slider);
const initialAngle=Number(angle.defaultValue);
let phase='dark',view='entry',curtain=0,chairAngle=initialAngle,shownAngle=initialAngle,stageTime=0,time=0,ready=false;
let drag=null,taken=false,earPhase=0,flightFrom,confirmAngle=false,answerTime=0;
let slot,opening=null,leadAt=null,travel=null;
function nearDesk(){
  return ready&&view==='studio'&&(phase==='dark'||phase==='lit')&&
    Math.hypot(desiredPos.x-set.studioTable.position.x,desiredPos.z-set.studioTable.position.z)<(views===portraitViews?4.05:2.85);
}
let input,returnFromBowl=null;
const score=createChaseScore({onState:state=>input?.music(state)});
const duet=deskDuet(set.studioTable,roaming,stage,score,hint,reduced,nearDesk);
input=walkInput({stage,canvas,held,score,onInteract:primary});
input.music({playing:score.playing,muted:score.muted});
const exits=roomExits(set,stage,camera,focus,reduced);
const gallery=linkGallery(stage,water,score);
const gesture=gestureGuide(stage,camera),guidePoint=new T.Vector3();
let still;
const home=V(0,0,0);
const walkUp=V(0,1,0);
const furniture=[[-1.27,.15,1.05,1.05],[.97,-.87,.88,.91],[.42,3.9,.89,.59],[1.58,4.16,.45,.35]];
function clearFloor(x,z,from){
  return x>=-3.89&&x<=2.34&&z>=-2.85&&z<=4.18&&
    furniture.every(([cx,cz,rx,rz])=>{
      const d=((x-cx)/rx)**2+((z-cz)/rz)**2;
      // Scripted paths can cross a footprint. Allow a manual step out, never farther in.
      return d>=1 || (from && d>((from.x-cx)/rx)**2+((from.z-cz)/rz)**2);
    });
}
function playerLocation(){
  stage.dataset.walkX=desiredPos.x.toFixed(2);stage.dataset.walkZ=desiredPos.z.toFixed(2);
}
function stationHere(){
  const near=(x,z,r)=>Math.hypot(desiredPos.x-x,desiredPos.z-z)<r;
  if(near(-1.70,4.41,1.07))return 'door';
  if(near(.42,3.9,1.65))return 'studio';
  if(near(-1.27,.15,1.70))return 'table';
  if(near(.97,-.87,1.80))return 'chair';
  if(near(-1.66,-3.13,1.78))return 'window';
  return '';
}
function standAt(name){
  view=name;stage.dataset.view=name;
  const target={table:set.table,chair:set.chair,window:set.windowFrame,studio:set.studioTable}[name];
  if(target)stationApproach.set(desiredPos,V(target.position.x,desiredPos.y,target.position.z));
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));
  updateUI();
}
function hint(str){message.setAttribute('aria-label',str);}
function pointTo(control){
  if(!control)return;
  control.getAnimations().forEach(animation=>animation.cancel());
  control.animate([{boxShadow:'inset 0 0 0 3px #d79a34',opacity:.64},
    {boxShadow:'inset 0 0 0 3px #d79a34',opacity:1},
    {boxShadow:'inset 0 0 0 0 transparent',opacity:1}],{duration:reduced.matches?360:820});
}
function stopOpening(){
  if(!opening)return;
  passage.close();opening=null;delete stage.dataset.opening;roaming.reset();slot.empty(true);
}
function leaveWater(){
  water.leave();returnFromBowl=null;
}
function nextClue(){
  if(phase==='done'||!water.found)return 'table';
  return phase==='dark'?'window':'chair';
}
function showGesture(dt){
  if(opening||exits.active||drag||travel||phase==='jump'||water.looking)return gesture(dt,'');
  const next=nextClue();
  if(view==='chair'&&next==='chair'&&roaming.atSeat()){
    if(confirmAngle)return gesture(dt,'ear',earPoint);
    return gesture(dt,chairAngle>0?'left':'right',guidePoint.set(.94,.87,-.73));
  }
  if(next==='window'&&['window','entry','free'].includes(view)){
    if(view==='window')return gesture(dt,'right',guidePoint.set(-.49,1.9,-3.06));
    return gesture(dt,'curtain',guidePoint.set(-.49,1.9,-3.06));
  }
  if(next==='table'&&['entry','table','free'].includes(view)){
    set.bowl.localToWorld(guidePoint.set(0,returnFromBowl?.526:.34,0));
    return gesture(dt,returnFromBowl?'dive':'bowl',guidePoint);
  }
  if(next==='chair'&&['entry','free'].includes(view))return gesture(dt,'seat',guidePoint.set(.97,1.14,-.87));
  gesture(dt,'');
}
function goToClue(){
  const next=nextClue();
  pose(next);
  if(next==='table'&&!water.found)leanOverBowl();
  pointTo(next==='chair'?$('adjust'):water.looking?$('lure'):object);
}
// Ease between framed views. Direct walking and looking don't share this delay.
function frameView(){
  const from=new T.Spherical().setFromVector3(focus.clone().sub(camera.position));
  const to=new T.Spherical().setFromVector3(desiredAim.clone().sub(desiredPos));
  // Look around the shorter side, including when two sights face opposite walls.
  const turn=Math.atan2(Math.sin(to.theta-from.theta),Math.cos(to.theta-from.theta));
  travel=reduced.matches?null:{
    eye:camera.position.clone(),from,to,turn,start:time,
    duration:clamp(.33+.064*camera.position.distanceTo(desiredPos)+.125*Math.abs(turn),.46,1.04)
  };
}
// When a player takes over a travelling shot, the visible eye and gaze are the
// starting pose. The destination may be several metres away, even facing back.
function takeView(){
  leadAt=null;
  if(opening){
    if(!opening.steering){
      opening.steering=true;
      desiredPos.copy(camera.position);
      desiredAim.copy(focus);
    }
    return;
  }
  if(!travel)return;
  travel=null;
  const interrupted=camera.position.distanceToSquared(desiredPos)>.35*.35;
  desiredPos.copy(camera.position);
  desiredAim.copy(focus);
  if(interrupted){
    if(view==='studio')duet.clear();
    standAt('free');
  }
  playerLocation();
}
function pose(name,instant=false){
  cancelDrag();
  leadAt=travel=null;
  if(stage.hasAttribute('data-passage'))instant=true;
  if(view==='studio'&&name!=='studio')duet.clear();
  stopOpening();leaveWater();
  const v=views[name];desiredPos.fromArray(v[0]);desiredAim.fromArray(v[1]);
  standAt(name);playerLocation();stationApproach.set(desiredPos,desiredAim);
  if(instant){camera.position.copy(desiredPos);focus.copy(desiredAim);camera.lookAt(focus);}
  else frameView();
  if(!ready||phase==='jump')return;
  if(name==='door')hint('推开木门，走出画室。回来时还能接着找。');
  if(name==='table')hint(water.found?'两条红鱼绕着那片蓝影游。':'俯身看看水面。');
  if(name==='studio')hint('轻敲两下桌面，听听谁会回应。');
  if(name==='window')hint(phase==='dark'?'把花帘拉向两边。':'窗光照着蓝椅。');
  if(name==='chair')hint(phase==='dark'?'太暗了。去窗边拉开花帘。':'拖扶手转动椅子，留意右墙的影子。');
  if(name==='entry')hint('画上少了只兔子。鱼缸里有什么在动？');
  if(phase==='done'&&name==='table'&&!instant)leanOverBowl();
}
function setPhase(p){phase=p;stage.dataset.phase=p;stageTime=time;updateUI();}
function reset(){
  exits.reset();duet.clear();still.reset();set.ceiling.reset();
  rabbitPerformance?.reset();
  stopOpening();water.reset();slot.empty(true);
  roaming.reset();
  taken=false;curtain=0;chairAngle=shownAngle=initialAngle;angle.value=angle.defaultValue;confirmAngle=false;
  set.chair.rotation.y=chairYaw(chairAngle);$('adjust').removeAttribute('data-aligned');
  input.reset();cancelDrag();setPhase('dark');pose('entry',true);
  if(!reduced.matches){
    const seat=actor.getWorldPosition(V(0,0,0));
    pose('poster',true);scene.attach(actor);
    opening={age:0,seat,from:slot.home(V(0,0,0))};
    stage.dataset.opening='true';actor.position.copy(opening.from);actor.rotation.set(0,0,0);
    actor.scale.set(.83,.83,.13);slot.empty(false);
    passage.start();passage.sample(0,views.poster,desiredPos,desiredAim);
    camera.position.copy(desiredPos);focus.copy(desiredAim);camera.lookAt(focus);
  }
}
function updateUI(){
  const ending=phase==='jump'||phase==='done';
  const turning=view==='chair'&&phase==='lit';
  $('adjust').hidden=!turning;
  $('reach').querySelector('use').setAttribute('href',!water.found?'#fish':confirmAngle?'#ear':'#turn');
  $('reach').setAttribute('aria-label',!water.found?'去水面找耳影':confirmAngle?'捉住兔耳影':'转动蓝椅');
  const next=nextClue();
  const actions={
    door:['推门出去','door'],
    poster:['沿着缺口找兔子',next],
    table:water.looking?null:water.found?['跟着耳影走',next]:['俯身看鱼','wash'],
    window:phase==='dark'?['拉开花帘','curtain']:['找耳影',next],
    chair:phase==='dark'?['去窗边拉帘','window']:null
  };
  const action=phase==='done'&&view!=='door'
    ?(view==='table'&&returnFromBowl?['穿过水面','dive']:['俯身看水门','fish'])
    :actions[view];
  object.hidden=!ready||phase==='jump'||!action;
  $('lure').hidden=!ready||ending||turning||(!object.hidden&&view!=='door');
  $('lure').setAttribute('aria-label',water.looking?'让耳影再抖两下':'让蓝兔指引下一步');
  $('lure').querySelector('use').setAttribute('href',water.looking?'#ear':'#rabbit');
  const local=!object.hidden&&view===next;
  object.toggleAttribute('data-cue',local);
  if(action){
    object.setAttribute('aria-label',action[0]);
    object.querySelector('use').setAttribute('href','#'+(action[1]==='table'?'fish':action[1]));
  }
  document.querySelectorAll('nav button').forEach(b=>{
    b.disabled=phase==='jump';b.toggleAttribute('data-cue',b.dataset.view===next&&!local&&!water.looking&&!(turning&&water.found));
    b.toggleAttribute('data-found',({table:water.found,window:phase!=='dark',chair:phase==='done'})[b.dataset.view]===true);
  });
}
function openCurtain(){
  if(phase!=='dark')return;
  gallery.load();
  roaming.recall();setPhase('lit');pointTo(document.querySelector('nav [data-cue]'));
  if(view==='window')leadAt=time+1.1;
  hint(water.found?'窗光落在蓝椅上，去右墙找那对耳朵。':'光照到水面了。去鱼缸里找那对耳朵。');
}
function rotateChair(value){
  if(phase!=='lit'||view!=='chair')return;
  chairAngle=clamp(value,-65,65);angle.value=String(Math.round(chairAngle));
}
function updateEarCue(){
  const aligned=view==='chair'&&phase==='lit'&&water.found&&roaming.atSeat()&&visibleEar(shownAngle);
  if(aligned===confirmAngle)return;
  confirmAngle=aligned;
  $('adjust').toggleAttribute('data-aligned',confirmAngle);
  updateUI();
  if(aligned){answerTime=time;score.cue();hint('耳影露出来了。碰一碰墙上会动的耳朵。');}
  else if(view==='chair'&&phase==='lit')hint(shownAngle>Math.max(...exposedEarAngles)?'耳影又叠回去了。把扶手往回转一点。':'让椅背斜对窗光，留意从椅影边缘露出来的耳尖。');
}
const exposedEarAngles=new Set(window.ROOM_EAR_ANGLES);
let earsReceiveSun,earHit,paintEcho;
function visibleEar(degrees){
  const angle=Math.round(degrees);
  return curtain>.99&&exposedEarAngles.has(angle)&&earsReceiveSun(angle);
}
function reach(){
  if(!ready||taken||view!=='chair'||phase==='jump'||phase==='done')return;
  if(phase==='dark'){pose('window');return;}
  if(!water.found){pose('table');inspectBowl();return;}
  if(!roaming.atSeat()){roaming.recall();pointTo($('adjust'));hint('兔子正在跳回椅子。等它落稳，再看墙上的耳影。');return;}
  if(!visibleEar(shownAngle)){
    rotateChair(0);
    pointTo($('adjust'));hint('椅子转向了窗光。等两只耳影和椅背分开。');return;
  }
  taken=true;stage.dataset.rabbit='poster-flight';actor.updateWorldMatrix(true,true);flightFrom=actor.getWorldPosition(V(0,0,0));
  scene.attach(actor);setPhase('jump');pose('end');hint('左耳连抖两下。你认出了它，它从椅子上跳回开馆海报。');
}
function leanOverBowl(){
  returnFromBowl={position:desiredPos.clone(),aim:desiredAim.clone()};
  set.bowl.getWorldPosition(desiredAim);desiredAim.y+=.38;
  desiredPos.copy(desiredAim).add(V(-.12,.67,.58));
  stationApproach.set(desiredPos,desiredAim);
  frameView();
  if(phase==='done')hint('两条鱼让开了。轻点水面，潜入水中。');
  else{roaming.recall();water.enter();answerTime=time+(travel?.duration??0)+.30;hint('两条红鱼和一片蓝影。哪一个会连抖两下？');}
  updateUI();
}
function inspectBowl(){
  if(view!=='table'){pose('table');if(!water.found)leanOverBowl();return;}
  if(phase==='done'){if(returnFromBowl)cross('water');else leanOverBowl();return;}
  if(water.looking){lure();$('water-picks').querySelector('button:not([hidden])')?.focus();return;}
  if(water.found){goToClue();return;}
  leanOverBowl();
}
function cross(via,inbound=false){
  leadAt=travel=null;
  stopOpening();leaveWater();duet.clear();input.reset();cancelDrag();
  canvas.focus({preventScroll:true});
  exits.start(via,inbound);
}
function primary(event){
  if(!ready||phase==='jump'||gallery.visiting)return;
  if(event?.detail>0)canvas.focus({preventScroll:true});
  if(exits.active){exits.back();return;}
  if(opening){pose('entry',true);return;}
  if(phase==='done'&&view==='free'&&(event?.currentTarget===object||stationHere()!=='door')){goToClue();return;}
  if(view==='free'){
    const nearby=stationHere();if(!nearby)return;
    standAt(nearby);
    if(nearby==='chair'&&phase==='lit'){angle.focus({preventScroll:true});return;}
  }
  if(view==='door'){cross('door');return;}
  if(view==='table'){inspectBowl();return;}
  if(phase==='done'||view==='poster'){goToClue();return;}
  if(view==='studio'){duet.tap();return;}
  if(view==='window'){if(phase==='dark')openCurtain();else goToClue();}
  else if(view==='chair')reach();
  else if(view==='entry')goToClue();
}
$('reset').addEventListener('click',()=>{if(ready)reset();});object.addEventListener('click',primary);
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',e=>{
  if(!ready||phase==='jump'||exits.active)return;
  if(e.detail>0)canvas.focus({preventScroll:true});
  const name=b.dataset.view;
  if(view===name&&(name==='table'||name==='window'||name==='studio'))primary();
  else pose(name);
}));
angle.addEventListener('input',()=>rotateChair(+angle.value));$('reach').addEventListener('click',reach);
angle.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();reach();}});
function lure(point){
  if(!ready||phase==='jump'||phase==='done')return;
  duet.clear();
  if(opening)pose('entry',true);
  if(!point&&(water.looking||(view==='chair'&&phase==='lit'))){
    score.cue();roaming.recall();answerTime=time;
    if(water.looking)water.echo();
    return;
  }
  if(point){roaming.call(point);hint('兔子朝你点的那块地毯跳了过去。');}
  else {
    if(view==='entry'&&(!stage.dataset.roomGuide||stage.dataset.roomGuide==='arrived-seat')){
      desiredAim.set(0,.50,.30);
      frameView();
    }
    roaming.guide();hint('跟上兔子。它会在地毯上停下来，回头等你。');
  }
}
$('lure').addEventListener('click',()=>{
  if(phase==='done'||phase==='jump'||exits.active)return;
  if(water.looking||view==='chair'&&nextClue()==='chair'){lure();return;}
  if(view==='table'&&!water.found){inspectBowl();return;}
  score.cue();goToClue();
});
let carpetHit=null,bowlHit=null;
function findObject(e){
  const rect=canvas.getBoundingClientRect();ptr.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
  camera.updateMatrixWorld();
  ray.setFromCamera(ptr,camera);
  for(const h of ray.intersectObjects(set.room.children,true)){
    let o=h.object;
    while(o){
      const action=o.userData.action;
      if(action){
        if(action==='wall')return view==='chair'&&confirmAngle&&earHit(ptr,camera,true)?'ear':'';
        if(action==='rabbit'&&view==='chair'&&confirmAngle&&earHit(ptr,camera,false))return 'ear';
        if(action==='carpet')carpetHit=h.point.clone();
        if(action==='bowl')bowlHit=h.point.clone();
        return action;
      }
      o=o.parent;
    }
    if(!h.object.material.transparent||h.object.material.opacity>.6)return '';
  }
  return '';
}
function trigger(name){
  if(name==='door'){if(view==='door'||stationHere()==='door')cross('door');else pose('door');return;}
  if(['instrument','lemons','mirror','book','vaseAnchor','geranium'].includes(name)){
    still.play(name);
    if(name==='instrument')set.ceiling.play();
    return;
  }
  if(name==='blueTable'){if(!water.looking)inspectBowl();return;}
  if(name==='ceiling'){
    set.ceiling.play();
    [62,69,74,77,81].forEach((note,i)=>score.note(note,.45,.153*i));
    return;
  }
  if(phase==='done'){if(name==='bowl')inspectBowl();else if(name==='poster'||name==='rabbit')pose('end');return;}
  if(name==='ear'){reach();return;}
  if(name==='rabbit'&&phase==='dark'&&stage.dataset.rabbit!=='sketchbook'){score.cue();goToClue();return;}
  if(view==='free'&&['rabbit','chair','curtain','knock'].includes(name)){
    const expected={rabbit:'chair',chair:'chair',curtain:'window',knock:'studio'}[name];
    if(stationHere()!==expected){pose(expected);return;}
    standAt(expected);
  }
  if(name==='rabbit'&&nearDesk()&&stage.dataset.rabbit==='sketchbook'){duet.answer();return;}
  if(name==='knock'){if(nearDesk())duet.tap();else pose('studio');return;}
  if(name==='poster'){if(view==='poster')primary();else pose('poster');return;}
  if(name==='carpet')lure(carpetHit);
  if(name==='rabbit'&&phase==='dark'){lure();return;}
  if(name==='curtain'||name==='windowFrame'){if(view!=='window')pose('window');else primary();}
  if(name==='bowl'){if(water.looking)water.touch(bowlHit);else inspectBowl();}
  if(name==='rabbit'||name==='chair'){
    if(view!=='chair')pose('chair');
    else if(phase==='dark'||!water.found||!roaming.atSeat())reach();
    else if(confirmAngle){answerTime=time;pointTo($('reach'));hint('这儿是椅垫。碰一碰右墙上的耳影。');}
    else reach();
  }
}
const gazeVector=V(0,0,0),angles=new T.Spherical();
function cancelDrag(){
  if(!drag)return;
  const id=drag.id;
  drag=null;
  if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
  if(!ready||drag||phase==='jump'||gallery.visiting||![0,2].includes(e.button))return;
  if(exits.active){if(e.button===0)exits.back();return;}
  leadAt=null;
  canvas.focus({preventScroll:true});
  canvas.setPointerCapture(e.pointerId);
  // Never let the gesture that skips the introduction activate a newly revealed object.
  const skip=!!opening;
  const right=e.button===2, touch=e.pointerType==='touch';
  const which=right||skip?'':findObject(e);
  let mode='look';
  if(returnFromBowl)mode='water';
  else if(which==='curtain'&&view==='window'&&phase==='dark')mode='curtain';
  else if(view==='chair'&&phase==='lit'&&['chair','rabbit','ear'].includes(which))mode='chair';
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,priorX:e.clientX,priorY:e.clientY,
    which,mode,angle:chairAngle,moved:false,canTap:!right,skip,threshold:touch?8:4,
    speed:touch?2.35/Math.min(640,canvas.clientWidth):.0035};
});
function updateDrag(e){
  const total=e.clientX-drag.x;
  if(!drag.moved){
    if(Math.hypot(total,e.clientY-drag.y)<drag.threshold)return;
    drag.moved=true;
    if(drag.mode==='look')takeView();
  }
  if(drag.mode==='water')return;
  if(drag.mode==='curtain'){
    if(Math.abs(total)>23)openCurtain();
    return;
  }
  if(drag.mode==='chair'){
    rotateChair(drag.angle+total*clamp(410/canvas.clientWidth,.31,.64));
    return;
  }
  // Integrate each CSS-pixel delta once. Three's polar angle grows downwards.
  const dx=e.clientX-drag.priorX,dy=e.clientY-drag.priorY;
  drag.priorX=e.clientX;drag.priorY=e.clientY;
  if(!dx&&!dy)return;
  angles.setFromVector3(gazeVector.subVectors(desiredAim,desiredPos));
  angles.theta-=dx*drag.speed;
  angles.phi=clamp(angles.phi+dy*drag.speed,.45,2.48);
  desiredAim.copy(desiredPos).add(gazeVector.setFromSpherical(angles));
}
canvas.addEventListener('pointermove',e=>{
  if(drag?.id===e.pointerId)updateDrag(e);
});
canvas.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  updateDrag(e);
  const old=drag;cancelDrag();
  if(old.mode==='water'&&returnFromBowl&&old.moved&&e.clientY-old.y>canvas.clientHeight*.16){
    const spot=returnFromBowl;leaveWater();desiredPos.copy(spot.position);desiredAim.copy(spot.aim);
    standAt('table');frameView();return;
  }
  if(old.canTap&&!old.moved&&phase!=='jump'&&!exits.active){
    if(old.skip)pose('entry',true);
    else trigger(old.which);
  }
});
function dropPointer(e){if(drag?.id===e.pointerId)cancelDrag();}
canvas.addEventListener('pointercancel',dropPointer);
canvas.addEventListener('lostpointercapture',dropPointer);
window.addEventListener('blur',cancelDrag);
window.addEventListener('pagehide',cancelDrag);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelDrag();});
canvas.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.repeat)primary();});
function walk(dt){
  if(exits.active||phase==='jump')return;
  const {pad}=input;
  const ahead=Number(held.has('KeyW')||held.has('ArrowUp'))-Number(held.has('KeyS')||held.has('ArrowDown'))+pad.y;
  const side=Number(held.has('KeyD')||held.has('ArrowRight'))-Number(held.has('KeyA')||held.has('ArrowLeft'))+pad.x;
  const turn=Number(held.has('KeyQ'))-Number(held.has('KeyE'));
  if(!ahead&&!side&&!turn)return;
  if(opening){takeView();return;}
  if(returnFromBowl){
    cancelDrag();
    const spot=returnFromBowl;returnFromBowl=null;
    leaveWater();desiredPos.copy(spot.position);desiredAim.copy(spot.aim);standAt('free');
    frameView();
    if(travel)travel.retreat=true;
    return;
  }
  if(travel?.retreat)return;
  takeView();
  // The poster close-up frames the chair from above its footprint.
  if((ahead||side)&&['end','poster'].includes(view)&&!clearFloor(desiredPos.x,desiredPos.z)){
    pose('chair',true);standAt('free');
  }
  const gaze=desiredAim.clone().sub(desiredPos);
  if(turn){gaze.applyAxisAngle(walkUp,turn*dt*1.75);desiredAim.copy(desiredPos).add(gaze);}
  const forward=gaze.clone();forward.y=0;forward.normalize();
  const speed=held.has('ShiftLeft')||held.has('ShiftRight')?4.0:2.55;
  const scale=speed*dt/Math.max(1,Math.hypot(ahead,side));
  const dx=(forward.x*ahead-forward.z*side)*scale,dz=(forward.z*ahead+forward.x*side)*scale;
  // Resolve each axis in short increments, so grazing a plinth slides along it.
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.085));
  const next=desiredPos.clone();
  for(let i=0;i<steps;i++){
    if(clearFloor(next.x+dx/steps,next.z,next))next.x+=dx/steps;
    if(clearFloor(next.x,next.z+dz/steps,next))next.z+=dz/steps;
  }
  if(Math.abs(next.x+1.70)<.36&&next.z>=4.10&&dz>0&&forward.z>.55){cross('door');return;}
  if(next.distanceToSquared(desiredPos)<.000001)return;
  desiredAim.add(next.clone().sub(desiredPos));desiredPos.copy(next);
  if(view!=='free'){
    const stay=view==='studio'?nearDesk():stationApproach.closestPointToPoint(next,true,nearestApproach).distanceToSquared(next)<=.95*.95;
    if(!stay||phase==='done'){
      if(view==='studio')duet.clear();leaveWater();standAt('free');
    }
  }
  playerLocation();
}
function resize(){
  const r=stage.getBoundingClientRect();renderer.setSize(r.width,r.height,false);finish.resize();camera.aspect=r.width/r.height;
  const nextViews=camera.aspect<.78?portraitViews:wideViews;
  if(ready&&views!==nextViews&&['entry','chair','window','poster','end','studio'].includes(view)&&!opening){
    const [pos,aim]=nextViews[view];
    desiredPos.fromArray(pos);desiredAim.fromArray(aim);stationApproach.set(desiredPos,desiredAim);playerLocation();
  }
  views=nextViews;
  camera.fov=r.width/r.height<1.15?70:46;camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);
const originals=new Map();
const brush=painted('pigment'),blueStudy=painted('blueStudy');
async function asset(key,anchor,height,facing=0){
  const data=window.ROOM_MODELS?.[key];
  if(!data)throw Error('没有装入模型：'+key);
  if(!originals.has(key)){
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    originals.set(key,loader.parseAsync(bytes.buffer,''));
  }
  const model=(await originals.get(key)).scene.clone(true),holder=new T.Group();holder.add(model);
  model.rotation.y=facing;holder.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(holder),size=bounds.getSize(V(0,0,0)),mid=bounds.getCenter(V(0,0,0));
  model.position.sub(V(mid.x,bounds.min.y,mid.z));if(Array.isArray(height))holder.scale.set(height[0]/size.x,height[1]/size.y,height[2]/size.z);
  else holder.scale.setScalar(height/size.y);
  anchor.add(holder);
  model.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;
    const coat=m=>{
      if(key==='bowl')return paintedGlass(n,m.map,brush,set.sun);
      if(key==='fish')return paintedFish(m.map,brush);
      const mat=gouache(m.color,m.map,m.side);
      if(key==='curtain')mat.color.set('#ffdcaa');
      if(key==='tree'||key==='shrub')paintGarden(mat,key);
      if(key==='lemons')paintLemonDish(mat);
      if(key==='chair')cobaltPaint(mat,key,blueStudy);
      if(key==='table'){
        const prepare=mat.onBeforeCompile;
        mat.onBeforeCompile=shader=>{
          prepare(shader);shader.uniforms.blueStudy={value:blueStudy};
          shader.fragmentShader='uniform sampler2D blueStudy;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            vec3 face=pow(abs(normalize(paintFace)),vec3(5.));face/=max(dot(face,vec3(1.)),.001);
            vec3 pos=paintPosition;
            vec3 paintX=texture2D(blueStudy,vec2(pos.z*.66+pos.y*.11,pos.y*.72)).rgb;
            vec3 paintY=texture2D(blueStudy,vec2(pos.x*.63+pos.z*.12,pos.z*.83)).rgb;
            vec3 paintZ=texture2D(blueStudy,vec2(pos.x*.73-pos.y*.08,pos.y*.59)).rgb;
            vec3 gesture=paintX*face.x+paintY*face.y+paintZ*face.z;
            float cobalt=smoothstep(.004,.055,diffuseColor.b-.87*diffuseColor.r);
            float top=smoothstep(.53,.83,normalize(paintFace).y);
            float pull=smoothstep(.10,.39,gesture.b);
            vec3 apron=mix(vec3(.014,.012,.078),vec3(.019,.051,.25),pull);
            float arc=length((pos.xz-vec2(.17,-.28))*vec2(.86,1.12));
            float band=1.-smoothstep(.022,.075,abs(arc-.66)+.024*(.5-pull));
            vec3 plank=mix(vec3(.003,.011,.115),vec3(.018,.062,.42),.18+.63*pull);
            plank=mix(plank,vec3(.043,.20,.55),band*smoothstep(-.28,.48,pos.x)*(.45+.49*pull));
            float rim=length(pos.xz)+.010*(pull-.5);
            float lip=smoothstep(.843,.864,rim)*(.68+.24*pull);
            plank=mix(plank,vec3(.017,.016,.11),lip);
            vec3 blue=mix(apron,plank,top)*(.85+.20*pull)+gesture*.09;
            diffuseColor.rgb=mix(diffuseColor.rgb,blue,cobalt*.94);`);
        };
        mat.customProgramCacheKey=()=>'wide-cobalt';
      }
      return mat;
    };
    n.material=Array.isArray(n.material)?n.material.map(coat):coat(n.material);
    if(key==='window')seatWindowHeader(n);
    if(key==='vase'||key==='geranium')paintPlanter(n,key);
    if(key==='studioDesk')shapeStudioDesk(n);
  }});
  return holder;
}
// The chair silhouette lookup alone cannot tell whether a window bar or a
// branch cuts off an ear's light. Trace the two hot spots before accepting it.
const earPoint=V(0,0,0);
function windowReachesEars(bunny){
  let skin;
  bunny.traverse(m=>{if(m.morphTargetDictionary?.LeftEar!==undefined)skin=m;});
  const geo=skin.geometry,positions=geo.attributes.position;
  geo.computeBoundingBox();
  const {min,max}=geo.boundingBox,peaks=[[],[]];
  for(let i=0;i<positions.count;i++){
    const point=V(0,0,0).fromBufferAttribute(positions,i);
    if(point.y>min.y+.86*(max.y-min.y)){
      point.vertex=i;
      peaks[Number(point.x>min.x+.24*(max.x-min.x))].push(point);
    }
  }
  const tips=peaks.map(points=>V(...['x','y','z'].map(k=>points.map(p=>p[k]).sort((a,b)=>a-b)[Math.floor(points.length/2)])));
  const casters=[];
  for(const root of [set.windowFrame,set.geranium,...set.curtains,...set.trees,...set.shrubs]){
    root.traverse(m=>{if(m.isMesh&&m.castShadow)casters.push(m);});
  }
  const toLight=set.sun.position.clone().sub(set.sun.target.position).normalize();
  const ray=new T.Raycaster(undefined,toLight,.002,30),hits=[],cache=new Map(),up=V(0,1,0);
  function earsReceiveSun(angle){
    if(!cache.has(angle)){
      skin.updateWorldMatrix(true,false);
      cache.set(angle,tips.every(tip=>{
        ray.ray.origin.copy(tip).applyMatrix4(skin.matrixWorld);
        // Sample the indexed angle itself, independent of the animation frame that first reached it.
        set.chair.worldToLocal(ray.ray.origin).applyAxisAngle(up,chairYaw(angle)-set.chair.rotation.y);
        set.chair.localToWorld(ray.ray.origin);
        hits.length=0;ray.intersectObjects(casters,false,hits);
        return hits.length===0;
      }));
    }
    return cache.get(angle);
  }

  // Track the two animated tips along the very same light ray used to cast the shadow.
  const samples=peaks.map((points,i)=>points.reduce((a,b)=>
    a.distanceToSquared(tips[i])<b.distanceToSquared(tips[i])?a:b).vertex);
  const live=tips.map(t=>t.clone()),shadow=tips.map(t=>t.clone());
  const wall=set.shadowWall,wallX=wall.position.x-wall.geometry.parameters.width/2;
  const echoes=[0,1].map(i=>{
    const stroke=new T.Mesh(new T.RingGeometry(.94,1,24,1,.1,1.18),
      new T.MeshBasicMaterial({color:'#ffe799',side:T.DoubleSide,transparent:true,depthWrite:false}));
    stroke.rotation.y=-Math.PI/2;stroke.rotation.order='YXZ';stroke.visible=false;
    stroke.raycast=()=>{};set.room.add(stroke);return stroke;
  });
  function paintEcho(){
    echoes.forEach(s=>s.visible=confirmAngle);
    if(!confirmAngle)return;
    bunny.updateWorldMatrix(true,true);
    for(let i=0;i<2;i++){
      skin.getVertexPosition(samples[i],live[i]).applyMatrix4(skin.matrixWorld);
      shadow[i].copy(live[i]).addScaledVector(toLight,(wallX-live[i].x)/toLight.x);
    }
    const pulse=reduced.matches?0:earPhase;
    earPoint.lerpVectors(shadow[0],shadow[1],.5);
    echoes.forEach((stroke,i)=>{
      stroke.position.copy(earPoint);stroke.position.x-=.012;
      stroke.position.y-=.035;
      stroke.rotation.z=i?Math.PI-1.38:0;
      stroke.scale.set(.30+.05*pulse,.20+.045*pulse,1);
      stroke.material.opacity=.53+.44*pulse;
    });
  }
  function earHit(pointer,cam,onWall){
    const [a,b]=onWall?shadow:live;
    const w=canvas.clientWidth/2,h=canvas.clientHeight/2;
    const px=p=>{const q=p.clone().project(cam);return V(q.x*w,q.y*h,0);};
    const point=V(pointer.x*w,pointer.y*h,0),line=new T.Line3(px(a),px(b));
    const d=line.closestPointToPoint(point,true,V(0,0,0)).distanceTo(point);
    return d<=Math.max(28,line.distance()*.52);
  }
  return {earsReceiveSun,earHit,paintEcho};
}
let frame;
function openingFrame(dt){
  if(opening.steering){
    // While still outside, finish crossing the threshold but give the player
    // the gaze immediately. Stop the scripted move as soon as the door clears.
    if(stage.hasAttribute('data-passage')&&desiredPos.z>3.55){
      gazeVector.subVectors(desiredAim,desiredPos);
      passage.sample(dt,views.poster,desiredPos,desiredAim);
      desiredAim.copy(desiredPos).add(gazeVector);
      camera.position.copy(desiredPos);focus.copy(desiredAim);
    }else{
      stopOpening();standAt('entry');
    }
    playerLocation();
    return;
  }
  if(stage.hasAttribute('data-passage')){
    if(reduced.matches){pose('entry',true);return;}
    passage.sample(dt,views.poster,desiredPos,desiredAim);
    camera.position.copy(desiredPos);focus.copy(desiredAim);
    return;
  }
  opening.age+=dt;
  const t=clamp((opening.age-.50)/1.38,0,1),e=t*t*(3-2*t);
  actor.position.lerpVectors(opening.from,opening.seat,e);
  actor.position.y+=Math.sin(Math.PI*t)*.37;
  actor.scale.set(.83+.17*e,.83+.17*e,.13+.87*e);
  actor.rotation.set(0,chairYaw(chairAngle)*e,Math.sin(Math.PI*t)*.13);
  slot.empty(t>.12);
  desiredPos.fromArray(views.poster[0]).lerp(home.fromArray(views.entry[0]),e);
  desiredAim.fromArray(views.poster[1]).lerp(home.fromArray(views.entry[1]),e);
  if(t===1)pose('entry');
}
function render(){
  frame=requestAnimationFrame(render);
  if(gallery.visiting){clock.getDelta();return;}
  const dt=Math.min(clock.getDelta(),.10);time+=dt;
  still.step(dt);set.ceiling.step(dt,reduced.matches);
  walk(dt);
  if(leadAt!==null&&time>=leadAt&&!drag)goToClue();
  if(opening)openingFrame(dt);
  const blend=reduced.matches?1:1-Math.exp(-dt*5.9);
  if(exits.active){
    const arrival=exits.step(dt,views);
    if(arrival){input.reset();pose(arrival,true);canvas.focus({preventScroll:true});}
  }else if(travel){
    // Freeze only a pending look gesture. A tap resumes the same shot.
    if(drag?.mode==='look'&&!drag.moved)travel.start+=dt;
    const u=reduced.matches?1:T.MathUtils.smoothstep(time-travel.start,0,travel.duration);
    const {from,to,turn}=travel;
    camera.position.lerpVectors(travel.eye,desiredPos,u);
    focus.setFromSphericalCoords(T.MathUtils.lerp(from.radius,to.radius,u),
      T.MathUtils.lerp(from.phi,to.phi,u),from.theta+turn*u).add(camera.position);
    camera.lookAt(focus);
    if(u===1)travel=null;
  }else{
    if(opening){
      camera.position.lerp(desiredPos,blend);focus.lerp(desiredAim,blend);
    }else{
      // No second low-pass filter on manual input. Interpolating world-space
      // targets through the eye on quick reversals can flip the view.
      camera.position.copy(desiredPos);focus.copy(desiredAim);
    }
    camera.lookAt(focus);
  }
  const target=phase==='dark'?0:1;curtain=T.MathUtils.lerp(curtain,target,blend*.84);
  set.curtains.forEach((o,i)=>{o.scale.x=1-.62*curtain;o.rotation.y=(i===0?-1:1)*.065*curtain;});
  set.sun.userData.curtainOpen=curtain;set.fill.intensity=1.14+curtain*.12;
  shownAngle=T.MathUtils.lerp(shownAngle,chairAngle,reduced.matches?1:1-Math.exp(-dt*14));set.chair.rotation.y=chairYaw(shownAngle);
  if(!opening&&!exits.active&&(phase==='dark'||phase==='lit'))roaming.step(dt,phase==='lit'||water.looking,camera.position);
  updateEarCue();
  for(const [i,fish] of set.fish.entries()){
    // From inside the glass, keep the near half of the bowl clear of the camera.
    const depth=exits.underwater;
    fish.scale.setScalar(1-(camera.aspect<.78?.59:.35)*depth);
    if(depth>.5){
      const a=time*.72+i*Math.PI,c=Math.cos(a),s=Math.sin(a);
      fish.position.set(.09+.041*c,.206+.14*i+.014*s,.15*s).applyAxisAngle(walkUp,.36);
      fish.rotation.y=.36+Math.atan2(.15*c,.041*s);
      fish.rotation.z=.07*s;
      continue;
    }
    const t=time*(.39+i*.055)+i*2.62,radius=.146+i*.012;
    fish.position.set(Math.sin(t)*radius,.13+i*.19+Math.sin(t*1.7)*.021,Math.cos(t)*.13);
    fish.rotation.y=Math.atan2(-.13*Math.sin(t),-radius*Math.cos(t));
    fish.rotation.z=.035*Math.cos(t*1.7);
  }
  if(water.looking&&!water.found&&time>=answerTime&&time-answerTime<dt){
    score.cue();water.echo();
  }
  const beat=(time-answerTime)%2.8;
  const pulse=beat<.43?(beat-.07)/.28:(beat-.48)/.28;
  const answering=confirmAngle||(water.looking&&time-answerTime<.9);
  const response=answering?(pulse>0&&pulse<1?Math.sin(pulse*Math.PI):0):duet.step()??roaming.guideCue();
  const hop=opening?clamp((opening.age-.50)/1.38,0,1):
    phase==='jump'?clamp((time-stageTime)/(reduced.matches?.62:1.56),0,1):roaming.motion();
  soles.position.y=0;
  rabbitPerformance.lightFromSurface(actor.parent===set.chair||stage.dataset.rabbit==='sketchbook',dt);
  if(hop!==null){
    soles.position.y=rabbitPerformance.bound(hop);earPhase=0;
  }else{
    const state=stage.dataset.rabbit;
    earPhase=rabbitPerformance.rest(dt,
      response===null&&['carpet','edge','window'].includes(state)?'Sniff':'Listen',response);
  }
  paintEcho();
  water.draw(camera,time,dt,earPhase,phase==='done',exits.underwater);
  if(phase==='jump'){
    const t=clamp((time-stageTime)/(reduced.matches?.62:1.56),0,1),e=t*t*(3-2*t);
    actor.position.lerpVectors(flightFrom,slot.home(home),e);actor.position.y+=Math.sin(t*Math.PI)*.64;
    actor.rotation.set(0,rad(-35+35*t),-.21*Math.sin(Math.PI*2*t));
    actor.scale.set(1-.17*t,1-.17*t,1-.87*t);
    if(t>=1){
      slot.empty(false);stage.dataset.rabbit='poster';setPhase('done');score.cue();
      leadAt=time+1.28;
      hint('兔子跳回了画里。鱼缸中央多了一扇水门。');
    }
  }
  paws.update();
  finish.draw(scene,camera,exits.underwater,reduced.matches?0:time);
  showGesture(dt);
}
async function start(){
  resize();pose('entry',true);
  const [chair,bunny,,blueTable]=await Promise.all([
    asset('chair',set.chair,1.84,0),makeRoomRabbit(loader).then(performance=>{
      rabbitPerformance=performance;
      Object.defineProperty(actor.userData,'rabbitPerformance',{value:performance});
      actor.add(performance.root);return performance.root;
    }),asset('vase',set.vaseAnchor,.71,0),
    asset('table',set.table,[1.82,.97,1.82]),
    asset('studioDesk',set.studioTable,[1.48,.74,.81]),asset('book',set.book,[.52,.075,.36]),
    asset('lemons',set.lemons,[.54,.18,.35]),asset('mandolin',set.instrument,[.44,.96,.18]),
    ...set.trees.map((root,i)=>asset('tree',root,i===0?[2.2,3.7,1.9]:[2.5,4.1,2.1])),
    ...set.shrubs.map((root,i)=>asset('shrub',root,[1.24,.95+i*.16,.88])),
    asset('window',set.windowFrame,[3.38,2.36,.26]),
    asset('geranium',set.geranium,.49),
    asset('mirror',set.mirror,[1.51,1.04,.095]).then(()=>silverMirror(set.mirror)),
    asset('bowl',set.bowl,[.68,.73,.68]),
    ...set.fish.map((f,i)=>asset('fish',f,[.267-i*.028,.139-i*.014,.064])),
    ...set.curtains.map(async (root,i)=>{
      const drape=await asset('curtain',root,[1.22,2.37,.19]);
      drape.position.x=(i===0?1:-1)*.56;
      if(i===0)drape.scale.x*=-1;
    })
  ]);
  chair.userData.action='chair';bunny.userData.action='rabbit';
  await paintsReady();
  shapeBlueTable(blueTable);
  paws.on(chair);paws.on(set.rug);jarBase.on(blueTable);jarBase.update();
  slot=posterCutout(set.art,rabbitPerformance.stencil,brush);water.mountFish();
  paws.on(set.book);
  ({earsReceiveSun,earHit,paintEcho}=windowReachesEars(bunny));
  set.table.userData.action='blueTable';
  set.windowFrame.userData.action='windowFrame';
  still=stillLife(set,score,reduced,()=>{
    score.cue();pointTo(document.querySelector('nav [data-cue]'));
    return phase==='done'?'done':nextClue();
  });
  ready=true;reset();
  if(new URLSearchParams(location.search).get('enter')==='water')cross('water',true);
  $('load').hidden=true;render();
}
document.addEventListener('visibilitychange',()=>{if(!ready)return;cancelAnimationFrame(frame);if(!document.hidden){clock.getDelta();render();}});
start().catch(e=>{console.error(e);loadFailure('画室模型未能加载，可以重试。');});
