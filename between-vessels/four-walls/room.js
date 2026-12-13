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
  function block(parent,mat,x,y,z,w,h,d){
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
  const treads=[];
  for(let i=0;i<9;i++){
    const step=new T.Group();
    plate.add(step);treads.push(step);
    const height=entry-(entry-landing)*i/8, depth=(front-end)/9;
    const z=front-depth*(i+.5);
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
  const depths=[1.54,.736,1.19,.865,1.02];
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
  wall(red,-7.83,5.87,-2.63,6.33,7.02,1.25);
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
  wall(yellow,5.14,5.9,-5.9,1.01,5.15,1.1);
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
  // The paper moves in the camera plane. In camera coordinates x/w and y/w
  // are screen positions; shearing by depth moves every vertex by the same pixels.
  function imprint(cam,dx,dy,roll){
    cam.updateMatrixWorld();
    const c=Math.cos(roll),s=Math.sin(roll);
    const screen=new T.Matrix4().set(
      c,s,-dx,0,
      -s,c,dy,0,
      0,0,1,0,
      0,0,0,1
    );
    impression.matrixAutoUpdate=false;
    impression.matrix.copy(cam.matrixWorld).multiply(screen).multiply(cam.matrixWorldInverse);
    impression.matrixWorldNeedsUpdate=true;
    relight();
  }
  // Check both ends of the developed print in world space. A rotated or
  // displaced plate cannot meet both landings, even if one joint lines up.
  function connects(){
    const meets=(height,z)=>plate.localToWorld(V(0,height,z)).distanceTo(point(0,height,z))<.035;
    return meets(entry,front)&&meets(landing,end);
  }
  return {stand,target,angle,point,impression,arrange,imprint,connects,materials,relight,landing,front,end,entry};
}
