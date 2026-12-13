"use strict";

// Local Z follows the promenade; the rabbit itself faces a few degrees to its left.
function makeCourtyard(scene,renderer) {
  const T=THREE, pi=Math.PI;
  const angle=Math.atan2(2.4,14);
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const point=(x,y,z)=>V(x,y,z).applyAxisAngle(V(0,1,0),angle);
  const stand=point(0,3.12,Math.hypot(2.4,14)), target=V(0,2.72,0);
  scene.background=new T.Color(0xefe6d5);
  let seed=139;
  function random(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296;}
  const stone=new T.Group(), impression=new T.Group();
  stone.rotation.y=angle;
  scene.add(stone,impression);
  const plate=new T.Group();
  plate.rotation.y=angle;
  impression.add(plate);
  const ambient=new T.HemisphereLight(0xfffcf0,0xe4dacf,1.69);
  const sun=new T.DirectionalLight(0xfff3dc,2.52);
  sun.position.copy(point(-11,15,10));
  sun.castShadow=true;
  const soft=innerWidth<700?1024:2048;
  sun.shadow.mapSize.set(soft,soft);
  Object.assign(sun.shadow.camera,{left:-17,right:17,top:16,bottom:-16,near:.35,far:56});
  sun.shadow.normalBias=.012;
  sun.shadow.bias=-.00019;
  sun.shadow.camera.updateProjectionMatrix();
  const skyLight=new T.DirectionalLight(0xc6d7ff,.66);
  skyLight.position.set(7,4,-5);
  scene.add(ambient,sun,skyLight);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const relight=()=>{renderer.shadowMap.needsUpdate=true;};
  relight();
  const tex=document.createElement('canvas');
  tex.width=tex.height=512;
  const brush=tex.getContext('2d'), grains=brush.createImageData(512,512);
  for(let j=0;j<512*512;j++){
    const k=j*4,noise=random()*23+random()*18+(j%3)*3;
    const tint=207+noise-(random()<.006?random()*65:0);
    grains.data.set([tint,tint,tint,255],k);
  }
  brush.putImageData(grains,0,0);
  const pores=new T.CanvasTexture(tex);
  pores.wrapS=pores.wrapT=T.RepeatWrapping;
  pores.anisotropy=4;
  function pigment(color,roughness=.86,scale=1) {
    const m=new T.MeshStandardMaterial({color,roughness,map:pores});
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 vSurface;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\n vSurface=(modelMatrix * vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 vSurface;\n'+shader.fragmentShader.replace('#include <map_fragment>',[
        'vec2 grainUV = (vSurface.xy + vSurface.z*vec2(.59,.84))*'+scale.toFixed(2)+';',
        'float g = texture2D(map,grainUV).r;',
        'float fine = texture2D(map,grainUV*.23).r;',
        'diffuseColor.rgb *= clamp(.98+(g-.89)*1.45+(fine-.89)*.82,.48,1.25);'
      ].join('\n'));
    };
    m.customProgramCacheKey=()=>String(scale);
    return m;
  }
  const materials={
    red:pigment(0xe52e17,.68,1.6),blue:pigment(0x0835bc,.62,1.6),yellow:pigment(0xffbf08,.71,1.6),
    ivory:pigment(0xf6e4ce,.78,1.6),black:pigment(0x191822,.72,1.6)
  };
  const stoneWhite=pigment(0xf4f0e7), limestone=pigment(0xe7e3df), sand=pigment(0xb9b3a9),
    red=pigment(0xd32018), yellow=pigment(0xffc60b), blue=pigment(0x073fa8), coal=pigment(0x15151a);
  const cube=new T.BoxGeometry();
  function mesh(parent,geo,mat,x,y,z){
    const obj=new T.Mesh(geo,mat);
    obj.position.set(x,y,z);
    obj.castShadow=obj.receiveShadow=true;
    parent.add(obj);
    return obj;
  }
  // Collision boxes are in the gallery's own axes. Keep paint and shadow
  // decals out of the collision pass, but include plinths, beams and stairs.
  const solids=[];
  function bounds(x,y,z,w,h,d){
    return {left:x-w/2,right:x+w/2,bottom:y-h/2,top:y+h/2,back:z-d/2,front:z+d/2};
  }
  function block(parent,mat,x,y,z,w,h,d){
    if(parent===stone && h>.03 && y+h/2>-.5 && y-h/2<7)solids.push(bounds(x,y,z,w,h,d));
    const obj=mesh(parent,cube,mat,x,y,z);
    obj.scale.set(w,h,d);
    return obj;
  }
  // Feathered contact darkening at the foot of each object.
  const shade=document.createElement('canvas');shade.width=shade.height=128;
  const c=shade.getContext('2d'),gr=c.createRadialGradient(64,64,0,64,64,64);
  gr.addColorStop(0,'#29170c');gr.addColorStop(.52,'#2d1a0e96');gr.addColorStop(1,'#3a241800');
  c.fillStyle=gr;c.fillRect(0,0,128,128);
  const shadowTex=new T.CanvasTexture(shade);
  function stain(parent,x,y,z,w,d,strength){
    const plane=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
      map:shadowTex,transparent:true,opacity:strength,depthWrite:false
    }));
    plane.rotation.x=-pi/2;plane.position.set(x,y+.005,z);parent.add(plane);
    return plane;
  }
  // The two landings are permanent. Every step between them belongs to the exposure.
  block(stone,limestone,0,-3.56,0,4.77,8.45,4.42);
  block(stone,coal,0,.711,0,4.87,.12,4.48);
  block(stone,stoneWhite,0,.84,0,4.86,.138,4.47);
  block(stone,coal,-1.04,.06,2.217,.105,1.19,.04);
  block(stone,yellow,-1.74,-.54,2.218,1.28,2.31,.05);
  block(stone,blue,.71,-2.04,2.218,3.36,2.26,.05);
  block(stone,coal,0,-.86,2.251,4.79,.10,.055);
  const landing=.909;
  block(stone,limestone,0,.13,14.4,24,2.72,12.1);
  block(stone,stoneWhite,0,1.515,14.44,24,.14,12.18);
  for(const x of [-.79,.79])block(stone,coal,x,1.588,9.18,.045,.006,1.65);
  const entry=1.585, end=2.12, front=8.37;
  const treads=[],railMarks=[];
  for(let i=0;i<9;i++){
    const step=new T.Group();
    plate.add(step);treads.push(step);
    const height=entry-(entry-landing)*i/8, depth=(front-end)/9;
    const z=front-depth*(i+.5);
    railMarks.push(V(0,height,z));
    block(step,i===2?blue:i===5?yellow:i===7?red:stoneWhite,0,height-.077,z,1.82,.154,depth-.012);
    block(step,coal,0,height-.202,z,1.68,.102,depth+.004);
    for(const x of [-.79,.79])block(step,coal,x,height+.002,z,.052,.005,depth-.012);
  }
  const podium=1.12;
  block(plate,limestone,0,.955,0,4.10,.1,1.43);
  block(plate,coal,0,1.016,0,4.02,.028,1.33);
  block(plate,stoneWhite,0,1.075,0,4.16,.09,1.46);
  const rabbit=makeSculpture(materials);
  impression.add(rabbit);
  const contact=stain(impression,.02,podium,0,4.35,1.76,.65);
  const center=V(0,podium,0);
  // Homotheties around the pinhole conserve the entire silhouette, even the bevels.
  // Keep the elevated red ear behind the rear aisle, clear of the player's head.
  const depths=[1.82,.736,1.19,.865,1.02];
  const stepDepths=[1,.905,.94,.985,1.04,.83,.88,.96,1];
  const railEye=V(0,stand.y,Math.hypot(stand.x,stand.z));
  function arrange(t){
    rabbit.children.forEach((part,i)=>{
      const scale=T.MathUtils.lerp(depths[i],1,t);
      part.position.lerpVectors(stand,center,scale);
      part.scale.setScalar(scale);
    });
    // The displaced stairs can look continuous in the photo but cannot yet be walked on.
    treads.forEach((step,i)=>{
      const scale=T.MathUtils.lerp(stepDepths[i],1,t);
      step.position.copy(railEye).multiplyScalar(1-scale);
      step.scale.setScalar(scale);
    });
    contact.material.opacity=.25+.51*t;
    relight();
  }
  arrange(0);

  // Architectural paintings: positive space, a very deep well, and two flank galleries.
  // Dimensions are in metres. Orthogonal bars are physical beams casting shadows.
  const wall=(mat,x,y,z,w,h,d=.16)=>block(stone,mat,x,y,z,w,h,d);
  const line=(x,y,z,w,h,d)=>wall(coal,x,y,z,w,h,d);
  wall(stoneWhite,0,3,-17.9,60,45,1.2);
  wall(limestone,0,-7,0,65,.7,52);
  for(const x of [-12,-6,-1,4,9,13])wall(coal,x,-6.63,0,.12,.06,40);
  for(const z of [-14,-8,-4,1,7,12])wall(coal,0,-6.63,z,49,.06,.11);
  wall(blue,-3.5,-6.6,4,4.84,.065,5.84);
  wall(red,6.5,-6.6,-6,4.84,.065,3.88);
  // Framed, off-centre colour planes leave a quiet band behind the sculpture.
  wall(red,-13,5.4,-16.4,12,10,1.65);
  wall(yellow,12.38,9.66,-16.45,10.54,7.2,1.5);
  wall(blue,11.7,-1.38,-16.36,9,5.26,1.6);
  for(const x of [-19,-7,7,17.7])line(x,3,-15.42,.32,29,.48);
  line(-12,.36,-15.41,10,.32,.5);
  line(-12,10.4,-15.41,10,.32,.5);
  line(12.36,6.05,-15.41,10.7,.32,.5);
  line(13.6,1.29,-15.41,13,.32,.5);
  line(0,-3.98,-15.4,48,.3,.6);
  line(.12,11.1,-15.4,14.1,.33,.62);
  // Left: vermilion monolith on an open stair.
  wall(stoneWhite,-9,-3.05,-.74,9,6.43,16.9);
  wall(coal,-8.98,.23,-.74,9.14,.14,17);
  wall(stoneWhite,-8.98,.34,-.74,9.13,.1,17);
  // A rectangular opening through the vermilion screen leads to the rear balcony.
  wall(red,-7.83,7.14,-2.63,6.33,4.48,1.25);
  wall(red,-9.21,3.63,-2.63,3.58,2.54,1.25);
  wall(red,-4.93,3.63,-2.63,.54,2.54,1.25);
  line(-6.29,4.88,-1.98,2.29,.12,.31);
  line(-4.58,5.44,-1.98,.16,9.43,.31);
  line(-7.76,2.28,-1.98,6.53,.16,.31);
  wall(limestone,-7.81,1.34,-2.61,6.37,1.72,1.22);
  wall(stoneWhite,-11,3.1,0,1.62,10.8,12);
  for(let i=0;i<12;i++){
    const h=.155*(i+1);
    wall(stoneWhite,-6.18,.4+h/2,2.8-i*.416,3.13,h,.417);
  }
  line(-6.19,2.32,-2.22,3.22,.13,.29);
  wall(blue,-8.93,1.48,1.48,1.84,2.16,4.28);
  // Right: an open colonnade, a floating blue block, and a slit of yellow light.
  wall(limestone,8.15,-3.51,-1.74,7.3,7.65,15.2);
  line(8.14,.38,-1.74,7.36,.15,15.26);
  wall(stoneWhite,8.14,.5,-1.74,7.36,.10,15.26);
  for(let i=0;i<5;i++){
    const z=2.5-i*3.02;
    wall(stoneWhite,7.42,4.48,z,1.05,7.93,1.50);
    line(6.85,4.42,z-.69,.09,7.89,.12);
  }
  wall(stoneWhite,8.25,8.65,-3.47,7.46,.74,14.8);
  line(4.5,8.3,-3.47,.19,.22,14.8);
  wall(blue,6.56,1.63,-.3,3.36,2.2,3.82);
  line(6.5,2.78,-.3,3.44,.12,3.87);
  wall(stoneWhite,6.51,2.96,-.3,3.42,.24,3.86);
  wall(yellow,4.89,5.9,-5.9,.56,5.15,1.1);
  line(4.59,5.9,-5.43,.12,5.13,.18);
  wall(stoneWhite,11.9,4.5,-4,1.23,17.5,45);
  // Light from the open roof skims the canvas walls.
  for(const z of [-10,-6,-1,4])wall(limestone,0,10.55,z,26,.42,.48);
  for(const x of [-11.5,-8.4,7.4])line(x,10.28,-1,.14,.42,26);
  line(0,9.5,-5,20,.17,.18);
  // Real seams on the near platform mark where a projected bridge can take hold.
  wall(coal,0,1.588,8.415,23,.012,.09);
  for(const x of [-4.85,3.42])wall(coal,x,1.588,10,.054,.012,3.3);
  wall(red,-3,1.589,9.77,3.55,.015,2.55);
  wall(yellow,1.73,1.59,9.2,1.4,.015,1.45);
  stain(stone,-4.95,.4,.48,1.52,6.3,.43);
  stain(stone,5.15,.55,.03,1.81,5.84,.51);
  stain(stone,0,.913,.02,4.88,3.36,.58);
  // The promenade circles the well. Each flight connects real gallery levels.
  function flight(x,width,z0,z1,y0,y1,count){
    const depth=(z1-z0)/count;
    for(let i=0;i<count;i++){
      const h=T.MathUtils.lerp(y0,y1,(i+1)/count);
      wall(stoneWhite,x,h-.13,z0+depth*(i+.5),width,.26,Math.abs(depth)+.003);
    }
  }
  flight(-6.18,3.13,8.351,5.15,entry,.39,8);
  flight(7.8,3.25,8.351,5.40,entry,.55,7);
  wall(stoneWhite,-6.21,2.13,-5.56,3.12,.26,7.25);
  wall(coal,-4.72,2.27,-5.82,.065,.018,6.53);
  wall(stoneWhite,-.49,2.13,-8.32,10.76,.26,2.50);
  wall(coal,-.37,2.27,-7.21,10.64,.018,.07);
  wall(yellow,.03,2.27,-8.28,2.1,.02,1.88);
  wall(coal,.03,2.27,-9.38,10.94,.018,.075);
  flight(6.18,2.7,-7.07,-2.30,2.26,.55,11);
  wall(stoneWhite,6.18,2.13,-8.32,2.72,.26,2.5);
  // Keep a clear, light field immediately behind the ears.
  for(const x of [-7.67,-5.38,5.56,9.30]){
    line(x,3.97,-9.29,.105,3.42,.105);
  }
  wall(blue,-6.52,3.96,-9.36,2.21,3.34,.11);
  wall(red,7.44,5.22,-9.36,3.67,.77,.11);
  line(-6.52,5.68,-9.29,2.4,.115,.105);
  line(7.44,5.68,-9.29,3.84,.115,.105);
  // Three optional jump blocks up to the cobalt plinth. The outer aisle stays open.
  wall(yellow,5.22,.91,4.56,1.35,.72,1.27);
  wall(stoneWhite,5.64,1.33,2.79,1.48,1.56,1.42);
  wall(coal,5.64,2.11,2.79,1.48,.06,1.42);
  wall(red,8.74,1.65,-1.13,1.63,2.20,2.03);
  wall(stoneWhite,8.74,.975,.95,1.63,.85,1.74);
  // Leave a level aisle behind the pillars for the step-free return.
  wall(stoneWhite,9.49,.42,-5.9,3.63,.26,6.24);
  wall(stoneWhite,8.3,2.13,-8.32,1.54,.26,2.5);
  flight(9.91,2.20,-7.08,-2.35,2.26,.55,11);
  wall(stoneWhite,9.92,2.13,-8.32,2.23,.26,2.50);
  // Close the reverse view with another asymmetrical composition.
  wall(limestone,-12.12,4.56,8.4,.62,17.8,40);
  wall(stoneWhite,0,4.45,20.63,24,17,.5);
  wall(coal,0,4.88,20.31,23.6,.16,.16);
  for(const x of [-7.2,-3.8,4.7,9.2])line(x,5.5,20.31,.16,13.3,.16);
  wall(blue,-5.5,3.21,20.38,3.27,3.16,.14);
  wall(yellow,6.95,7.7,20.38,4.35,5.48,.14);
  wall(red,-9.48,7.7,20.38,4.37,5.48,.14);
  line(0,9.04,16.48,24,.16,.18);
  wall(stoneWhite,0,10.55,13.5,26,.42,.54);
  for(const x of [-8.95,8.95])wall(stoneWhite,x,4.75,14,.62,6.33,.76);
  wall(coal,-.01,entry+.01,11.36,22.7,.016,.072);
  wall(coal,0,entry+.01,16.14,22.7,.016,.066);
  for(const x of [-4.81,3.45])wall(coal,x,entry+.01,15.84,.072,.016,9.04);
  wall(blue,-6.6,entry+.01,18.24,3.46,.017,4.1);
  wall(red,5.21,entry+.01,13.75,3.40,.017,4.62);
  // A side composition to discover on the way back from the upper gallery.
  wall(coal,-11.75,4.4,14,.15,8.80,.15);
  wall(coal,-11.75,4.4,17.56,.15,8.80,.15);
  wall(coal,-11.75,3.68,14.88,.15,.13,11.04);
  wall(yellow,-11.78,5.23,15.78,.08,2.98,3.43);
  wall(red,-11.78,2.62,11.75,.08,1.95,4.39);
  wall(coal,-11.75,6.77,15.78,.15,.13,3.53);
  // A gallery camera on a lacquered pedestal. Its rear glass shows the proof.
  const stationStart=stone.children.length;
  const station={x:-1.00,z:railEye.z};
  const {x:cx,z:cz}=station;
  wall(yellow,cx,entry+.01,cz,1.81,.017,1.82);
  wall(coal,cx,entry+.065,cz,.82,.13,.69);
  wall(stoneWhite,cx,entry+.58,cz,.47,1.01,.42);
  wall(coal,cx,entry+1.055,cz,.88,.1,.65);
  wall(red,cx,entry+1.385,cz,.85,.58,.60);
  wall(coal,cx,entry+1.385,cz+.315,.76,.51,.07);
  wall(coal,cx,entry+1.40,cz-.43,.47,.45,.32);
  wall(yellow,cx-.215,entry+1.739,cz,.23,.11,.29);
  wall(blue,cx+.18,entry+1.78,cz,.27,.20,.35);
  stain(stone,cx,entry+.015,cz,1.89,1.32,.74);
  const equipment=stone.children.slice(stationStart);
  function loadProof(canvas){
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    const glass=new T.Mesh(new T.PlaneGeometry(.44,.44),new T.MeshBasicMaterial({map}));
    glass.position.set(cx,entry+1.385,cz+.352);
    stone.add(glass);
    equipment.push(glass);
  }
  function reveal(visible,usingCamera){
    treads.forEach(step=>step.visible=visible);
    equipment.forEach(part=>part.visible=!usingCamera);
    relight();
  }
  // Each pair is the same seam on two sculpture fragments. Their positions
  // coincide in the photograph only when the entrance pupil is in register.
  function measure(eye){
    eye.updateMatrixWorld();
    impression.updateMatrixWorld(true);
    const project=(part,v)=>part.localToWorld(v.clone()).project(eye);
    const pairs=[
      [0,1,-.962,3.51,0],[0,2,-1.18,2.045,.42],[1,3,-.55,2.205,.2],
      [2,3,-.66,.62,.47],[3,4,-.444,1.21,.45]
    ];
    let error=0;
    for(const [a,b,x,y,z] of pairs){
      const seam=V(x,y,z);
      const u=project(rabbit.children[a],seam),v=project(rabbit.children[b],seam);
      error=Math.max(error,Math.hypot(u.x-v.x,u.y-v.y));
    }
    const marks=[[-1.17,4],[-.58,3.61],[-1.83,.18],[-.56,2.1],[1.8,.48]];
    const pieces=marks.map(([x,y],i)=>{
      const v=V(x,y,.2);
      const screen=project(rabbit.children[i],v);
      const base=v.add(center).project(eye);
      return {dx:screen.x-base.x,dy:screen.y-base.y,
        inside:Math.abs(screen.x)<.99&&Math.abs(screen.y)<.99&&Math.abs(screen.z)<1};
    });
    const rails=treads.map((mesh,i)=>{
      const mark=railMarks[i],a=project(mesh,mark);
      const b=project(mesh,mark.clone().add(V(.79,0,0)));
      return {x:a.x,y:a.y,width:Math.abs(a.x-b.x)};
    });
    return {rails,pieces,error,registered:error<.009&&pieces.every(p=>p.inside)};
  }
  return {stand,target,angle,point,solids,station,loadProof,reveal,impression,arrange,
    measure,materials,relight,landing,front,end,entry,stone,rabbit,bounds,block,sun,
    paint:{white:stoneWhite,stone:limestone,black:coal,blue,red,yellow}};
}
