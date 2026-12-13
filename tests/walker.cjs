// Run with node tests/walker.cjs. Only canvas pixels and drawing are stubbed.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const folder = path.join(__dirname, "../between-vessels/four-walls");
const THREE = require(path.join(folder, "three.min.js"));
const drawing = {
  createImageData: (w,h) => ({data:new Uint8ClampedArray(w*h*4)}),
  putImageData(){}, fillRect(){},
  createRadialGradient: () => ({addColorStop(){}})
};
const context = vm.createContext({
  THREE, innerWidth:1280,
  document: {createElement: () => ({getContext: () => drawing})}
});
for(const name of ["sculpture.js","room.js","terrain.js","walker.js"]){
  vm.runInContext(fs.readFileSync(path.join(folder,name),"utf8"),context,{filename:name});
}
const scene = new THREE.Scene();
const room = context.makeCourtyard(scene,{shadowMap:{}});
const terrain = context.makeTerrain(scene,room);
const sightZ = Math.hypot(room.stand.x,room.stand.z);
const permanent = room.solids.length;

// Keep the middle and left of the frame identical. Only the right bank changes.
function paper(tint){
  const width=100, height=100, data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    data.set(tint && x>=68?[238,30,13,255]:[245,232,220,255],(y*width+x)*4);
  }
  return {width,height,getContext:()=>({getImageData:()=>({data})})};
}
const blank=paper(false), red=paper(true);

function check(dt){
  const player = context.galleryWalker(room);
  const p = player.p;
  const where = () => [p.x,p.y,p.z].map(n=>n.toFixed(3)).join(", ");
  const tick = (right=0, forward=0, sprint=false) => player.update(dt,right,forward,sprint,terrain.solids);
  const walk = (...input) => {
    assert.notEqual(tick(...input),"fell","unexpected fall on the gallery route");
  };
  function settle(){
    player.stop();
    for(let i=0;i<1/dt;i++)walk();
  }
  function face(yaw,pitch=-.035){
    player.turn(yaw-p.yaw,p.pitch-pitch);
  }
  function take(canvas=blank){
    const {at,target}=player.camera();
    const eye=new THREE.PerspectiveCamera(2*Math.atan(.254)*180/Math.PI,1,.035,130);
    eye.position.copy(at);
    eye.lookAt(target);
    const layer=terrain.add(p,{canvas,eye,...room.measure(eye)});
    player.refresh();
    assert(layer.boxes.length && layer.print.parent,"print needs both geometry and collisions");
    return layer;
  }
  function undo(layer){
    const count=terrain.solids.length;
    terrain.undo();
    player.refresh();
    assert.equal(layer.print.parent,null);
    assert.equal(terrain.solids.length,count-layer.boxes.length);
  }
  // All coordinates are targets for movement inputs. Never teleport the body.
  function reach(x,z,floor,jump=false){
    if(jump) player.jump();
    const limit = (2+Math.hypot(x-p.x,z-p.z)/3)/dt;
    for(let i=0;i<limit;i++){
      const dx=x-p.x, dz=z-p.z, distance=Math.hypot(dx,dz);
      if(distance < Math.max(.05,dt*(jump?3:2))) break;
      const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
      walk((c*dx+s*dz)/distance,(s*dx-c*dz)/distance,jump);
    }
    settle();
    assert(Math.hypot(x-p.x,z-p.z)<.18 && p.grounded && (floor===undefined||Math.abs(p.y-floor)<.01),
      `could not reach (${x}, ${floor}, ${z}) at dt=${dt}, ended at ${where()}`);
  }

  assert.equal(p.z,sightZ+3.90);
  assert.equal(p.pitch,-.035);
  assert.equal(p.yaw,0);
  const start = player.camera().at;
  player.turn(Math.PI/2,0);
  for(let i=0;i<.5/dt;i++) walk(0,1);
  assert(p.x>1.5 && Math.abs(start.y-player.camera().at.y)<.001,"movement follows yaw");
  player.reset();
  player.jump();
  let peak=0;
  for(let i=0;i<1/dt;i++){
    walk();
    if(i===0) assert(!p.grounded && !p.onPrint);
    peak=Math.max(peak,p.y-room.entry);
  }
  assert(peak>1 && peak<1.25 && p.grounded && p.y===room.entry,"jump and settle without walking");

  // Cross both staircases, the red portal and the rear balcony in both directions.
  const loop = [
    [-6.18,p.z,room.entry],[-6.18,4,.39],[-6.18,-4,2.26],[-6.18,-8,2.26],
    [10.2,-8,2.26],[10.2,4.56,.55],[7.8,4.56,.55],[7.8,12,room.entry]
  ];
  for(const point of loop) reach(...point);
  for(const point of loop.reverse()) reach(...point);
  player.reset();
  reach(7.8,p.z,room.entry);
  reach(7.8,4.56,.55);
  for(let i=0;i<1/dt;i++) walk(0,1,true);
  assert(p.z>3.4 && p.z<3.6,"the first column must block sprinting");
  reach(7.8,4.56,.55);
  reach(6.4,4.56,.55);
  reach(5.22,4.56,1.27,true);
  reach(5.64,2.79,2.14,true);
  reach(5.64,1.0,3.08,true);

  player.reset(true);
  let fell=false;
  for(let i=0;i<4/dt;i++){
    if(tick(0,1)==="fell"){fell=true;break;}
  }
  assert(fell && !p.onPrint && player.camera().at.distanceTo(start)<.001,
    "fall must return to the start");

  // The fixed stairs are valid places to take a picture. The original
  // terminal island can be reached from here by jumping, but is not a win.
  reach(-6.18,p.z,room.entry);
  reach(-6.18,.6,1.485);
  face(1.68);
  const stairShot=take();
  assert(!stairShot.solution && Math.abs(stairShot.angle-p.yaw)<.001);
  undo(stairShot);
  reach(-2.1,.6,room.landing,true);
  assert(!terrain.arrived(p),"the side jump must not bypass registration");

  // The same position and heading with different pitch must land at
  // different points. A steep wall shot gets climbable turning shelves.
  player.reset();
  face(Math.PI,-.96);
  const near=take();
  assert(near.hit && near.target.z>p.z && near.target.y<room.entry+.08);
  const nearZ=near.target.z;
  undo(near);
  face(Math.PI,.77);
  const high=take();
  assert(high.hit&&high.target.z>nearZ+.3&&high.target.y>room.entry+2);
  assert(high.boxes.some(b=>Math.abs(b.top-high.target.y)<.05 && Math.abs(b.z-high.target.z)<.80));
  const maxHeight=Math.max(...high.boxes.map(b=>b.top));
  assert(maxHeight>p.y+2);
  undo(high);

  // Both exposures use the default start pose. Jump onto the same shelf
  // and check the actual body height before and after recolouring it.
  function shelf(canvas){
    player.reset();
    const layer=take(canvas);
    assert(!layer.solution && !terrain.solved(),"the start pose is out of register");
    reach(0,startZ-1.5);
    assert(p.onPrint);
    reach(1.35,startZ-1.5,undefined,true);
    assert(p.onPrint);
    const height=p.y;
    undo(layer);
    settle();
    assert(!p.onPrint && p.grounded && p.y===room.entry,"idle undo must drop the player to the floor");
    return height;
  }
  const startZ=sightZ+3.90;
  assert(shelf(red)>shelf(blank)+.3,"tint must change walkable ledge height");

  // Branch from a generated staircase, then photograph from the branch.
  player.reset();
  const path=take();
  reach(0,startZ-4.6);
  assert(p.onPrint && p.y>room.entry);
  face(1.24);
  const branch=take();
  assert.equal(branch.origin.y,p.y);
  assert(Math.abs(branch.angle-p.yaw)<.001 && !branch.solution);
  for(let i=0;i<1/dt;i++)walk(0,1);
  settle();
  assert(p.onPrint && p.x>3 && p.y>branch.origin.y,"rotated ledges must support the player");
  face(.29,.08);
  const last=take();
  for(let i=0;i<.8/dt;i++)walk(0,1);
  settle();
  assert(p.onPrint && p.y>last.origin.y && terrain.count===3);
  undo(last);
  settle();
  assert(!p.onPrint && p.y===room.entry && terrain.count===2);
  terrain.clear();
  player.refresh();
  assert(!branch.print.parent && !path.print.parent && terrain.count===0);
  assert.equal(terrain.solids.length,permanent);

  // The eye must face the rabbit as well as stand near the floor marks.
  player.reset();
  reach(0,sightZ,room.entry);
  for(const [yaw,pitch] of [[Math.PI,0],[-Math.PI/2,0],[.48,-.035],[0,.52]]){
    face(yaw,pitch);
    const miss=take();
    assert(!miss.solution && !terrain.solved(),"wrong viewing direction");
    undo(miss);
  }
  face(0);
  const bridge=take();
  assert(bridge.solution && terrain.solved() && !terrain.arrived(p));
  let crossed=false;
  for(let i=0;i<5/dt && !terrain.arrived(p);i++){
    walk(0,1);
    assert(p.grounded,"registered steps should be walkable without jumping");
    if(p.onPrint && p.z<room.front && p.z>room.end)crossed=true;
  }
  assert(crossed && terrain.arrived(p),"walk the exposed bridge to the rabbit");
  assert(!terrain.arrived({...p,grounded:false}),"arrival requires landing");
  undo(bridge);
  assert(!terrain.arrived(p) && !terrain.solved(),"undo must revoke completion");

  // A mistaken shot is still a usable walkway, even to the landing itself.
  player.reset();
  const miss=take();
  reach(0,1.75,room.landing);
  assert(!terrain.arrived(p),"a misprint must never complete the level");
  undo(miss);
  assert.equal(room.solids.length,permanent);
  assert.equal(terrain.solids.length,permanent);
}
for(const fps of [60,20]) check(1/fps);
console.log("PASS gallery, jumps, arbitrary photo stairs, colour relief, undo and final bridge");
