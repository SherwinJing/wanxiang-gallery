// Run with node tests/walker.cjs. Only the texture drawing surface is stubbed.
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
for(const name of ["sculpture.js","room.js","walker.js"]){
  vm.runInContext(fs.readFileSync(path.join(folder,name),"utf8"),context,{filename:name});
}
const room = context.makeCourtyard(new THREE.Scene(),{shadowMap:{}});
const camera = new THREE.PerspectiveCamera();
camera.position.copy(room.stand);
camera.lookAt(room.target);

function check(dt){
  const player = context.galleryWalker(room);
  const p = player.p;
  let open = false;
  const where = () => [p.x,p.y,p.z].map(n=>n.toFixed(3)).join(", ");
  const tick = (right=0, forward=0, sprint=false) => player.update(dt,right,forward,sprint,open);
  const walk = (...input) => {
    assert.notEqual(tick(...input),"fell","unexpected fall on the gallery route");
    assert(!player.arrived(),"reached the rabbit on the gallery route");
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
  room.imprint(camera,.1,0,0);
  assert(!room.connects(),"misaligned exposure");
  room.reveal(false);
  let fell=false;
  for(let i=0;i<4/dt;i++){
    if(tick(0,1)==="fell"){fell=true;break;}
    assert(!player.arrived(),"closed central gap must not admit the player");
  }
  assert(fell && player.nearCamera() && player.camera().at.distanceTo(room.stand)<.001,
    "fall must return to the camera station");
  room.imprint(camera,0,0,0);
  room.arrange(1);
  room.reveal(true);
  open=room.connects();
  assert(open,"registered plate must connect both platforms");
  for(let i=0;i<5/dt && !player.arrived();i++){
    assert.notEqual(tick(0,1),"fell","fell through the printed steps");
    assert(p.grounded,"the steps must be walkable without jumping");
  }
  assert(player.arrived() && Math.abs(p.y-room.landing)<.01,"reach the far landing");
}
for(const fps of [60,20]) check(1/fps);
console.log("PASS gallery circuit, jump platforms, fall recovery and bridge crossing");
