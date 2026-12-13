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
const original = scene.children.slice(), originalCount = room.solids.length;

// A 12x12 pixel patch per terrain sample. Change just the bottom middle-right
// patch between exposures so the height change must come from the pixel data.
function photograph(offset,yellow,dy=0){
  const camera = new THREE.PerspectiveCamera(2*Math.atan(.254)*180/Math.PI,1,.035,130);
  camera.position.copy(room.stand).add(room.point(offset,dy,0));
  camera.lookAt(room.target);
  const width=96, height=108, data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const changed=yellow && x>=48 && x<60 && y>=96;
    data.set(changed?[250,190,35,255]:[245,232,220,255],(y*width+x)*4);
  }
  const canvas={width,height,getContext:()=>({getImageData:()=>({data})})};
  return {...room.measure(camera),canvas};
}

// Even the nearest rejected aim must leave at least one seam out of register.
// Sample the edge of the focus tolerance, including vertical and diagonal misses.
for(let n=0;n<24;n++){
  const angle=n*Math.PI/12;
  const shot=photograph(.039*15.5*Math.cos(angle),false,.039*8.2*Math.sin(angle));
  assert(!shot.registered,"off-axis exposure at "+angle);
}

function check(dt){
  const player = context.galleryWalker(room);
  const p = player.p;
  let boxes = room.solids;
  const where = () => [p.x,p.y,p.z].map(n=>n.toFixed(3)).join(", ");
  const tick = (right=0, forward=0, sprint=false) => player.update(dt,right,forward,sprint,boxes);
  const walk = (...input) => {
    assert.notEqual(tick(...input),"fell","unexpected fall on the gallery route");
  };
  // All coordinates are targets for movement inputs. Never teleport the body.
  function reach(x,z,floor,jump=false){
    if(jump) player.jump();
    const limit = (2+Math.hypot(x-p.x,z-p.z)/3)/dt;
    for(let i=0;i<limit;i++){
      const dx=x-p.x, dz=z-p.z, distance=Math.hypot(dx,dz);
      if(distance < Math.max(.05,dt*(jump?3:2))) break;
      walk(dx/distance,-dz/distance,jump);
    }
    player.stop();
    for(let i=0;i<1/dt;i++) walk();
    assert(Math.hypot(x-p.x,z-p.z)<.18 && p.grounded && Math.abs(p.y-floor)<.01,
      `could not reach (${x}, ${floor}, ${z}) at dt=${dt}, ended at ${where()}`);
  }

  assert(player.nearCamera());
  const start = player.camera().at;
  player.turn(Math.PI/2,0);
  for(let i=0;i<.5/dt;i++) walk(0,1);
  assert(p.x>1.5 && Math.abs(start.y-player.camera().at.y)<.001,"movement follows yaw");
  player.reset();
  player.jump();
  let peak=0;
  for(let i=0;i<1/dt;i++){
    walk();
    if(i===0) assert(!p.grounded && !player.nearCamera());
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
  assert(fell && player.nearCamera() && player.camera().at.distanceTo(room.stand)<.001,
    "fall must return to the camera station");

  function enter(shot){
    const space=context.buildPhotoSpace(scene,room,shot);
    assert(space.entrance.visible && !space.world.visible);
    boxes=space.approach;
    player.reset(true);
    reach(0,space.gateZ,room.entry);
    space.enter(true);
    boxes=space.solids;
    assert(space.world.visible && !space.entrance.visible && !room.stone.visible);
    player.reset(true,space.gateZ-.65);
    assert.equal(p.z,space.gateZ-.65);
    return space;
  }
  function leave(space){
    space.enter(false);
    assert(!space.arrived(p),"a closed photo cannot win");
    assert(room.stone.visible && room.impression.visible && !space.world.visible);
    space.dispose();
    assert.deepEqual(scene.children,original,"orphaned photo meshes");
    assert.equal(room.solids.length,originalCount,"orphaned gallery colliders");
    boxes=room.solids;
  }

  const clear=photograph(0,false), tinted=photograph(0,true);
  assert(clear.registered && tinted.registered);
  const first=enter(clear);
  const tile=first.relief.find(t=>t.x>0);
  reach(0,tile.z,room.entry);
  reach(tile.x,tile.z,tile.top);
  const originalHeight=p.y;
  leave(first);
  const second=enter(tinted);
  const changed=second.relief.find(t=>t.x===tile.x && t.z===tile.z);
  assert.equal(changed.color,"yellow");
  reach(0,changed.z,room.entry);
  reach(changed.x,changed.z,changed.top,true);
  assert(p.y>originalHeight+.3,"different pixels must change the actual landing height");
  player.reset(true,second.gateZ-.65);
  for(let i=0;i<9/dt && !second.arrived(p);i++){
    walk(0,1);
    assert(p.grounded,"registered photo has a gap on the main route");
  }
  assert(second.arrived(p),"aligned exposure should lead to the rabbit");
  const goal={...p};
  assert(!second.arrived({...goal,grounded:false}),"arrival requires landing");
  leave(second);

  // Re-shoot after a win. No residual bridge, even with a running jump.
  const wrong=photograph(3.5,false);
  assert(!wrong.registered && wrong.error>clear.error);
  const broken=enter(wrong);
  assert(!broken.arrived(goal),"a bad photo cannot win even at the same coordinates");
  let jumped=false;
  fell=false;
  for(let i=0;i<6/dt;i++){
    if(!jumped && p.z<=-5.9 && p.grounded){
      player.jump();
      jumped=true;
    }
    if(tick(0,1,true)==="fell"){fell=true;break;}
    assert(!broken.arrived(p),"misaligned exposure must not finish");
  }
  assert(jumped && fell,"walk into a failed print, then fall short of the missing bridge");
  leave(broken);
}
for(const fps of [60,20]) check(1/fps);
console.log("PASS gallery circuit, jumps, falls, photo relief, registration and cleanup");
