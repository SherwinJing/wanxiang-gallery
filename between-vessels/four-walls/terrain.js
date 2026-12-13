"use strict";

// Fold the square negative out into a second, full-scale gallery. Coordinates in
// this gallery and its collision boxes use the same axes as the entrance hall.
function buildPhotoSpace(scene,room,shot){
  const T=THREE, {clamp}=T.MathUtils, {paint,entry,bounds}=room;
  const gateZ=9.16, finish=-17.30, lip=-14.44, edge=-6.08;
  const entrance=new T.Group(),world=new T.Group();
  entrance.rotation.y=world.rotation.y=room.angle;
  world.visible=false;
  scene.add(entrance,world);
  const solids=[],approach=room.solids.slice(),owned=[];
  const own=value=>{owned.push(value);return value;};
  const texture=own(new T.CanvasTexture(shot.canvas));
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  const ink=own(new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
  function cut(parent,x,y,z,w,h,u=0,v=0,du=1,dv=1,angle=0){
    const sheet=own(new T.PlaneGeometry(w,h));
    const uv=sheet.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,u+uv.getX(i)*du,1-v-dv+uv.getY(i)*dv);
    const photo=new T.Mesh(sheet,ink);
    photo.position.set(x,y,z);photo.rotation.y=angle;
    parent.add(photo);
    return photo;
  }
  function block(parent,color,x,y,z,w,h,d,physical=false){
    const mesh=room.block(parent,paint[color],x,y,z,w,h,d);
    if(physical)(parent===entrance?approach:solids).push(bounds(x,y,z,w,h,d));
    return mesh;
  }
  const box=(...args)=>block(world,...args);
  function floor(color,x,y,z,w,h,d){
    return box(color,x,y-h/2,z,w,h,d,true);
  }

  // The same print is visible from both sides of the threshold.
  function doorway(parent){
    const top=entry+4.55;
    for(const x of [-2.34,2.34]){
      block(parent,"black",x,entry+2.31,gateZ,.22,4.62,.36,true);
      block(parent,"white",x,entry+2.31,gateZ+.19,.135,4.62,.028);
    }
    block(parent,"black",0,top,gateZ,4.9,.21,.36,true);
    for(const [i,color] of ["red","yellow","blue"].entries()){
      block(parent,color,-1.91+i*.69,top,gateZ+.19,.66,.14,.025);
    }
    block(parent,"yellow",0,entry+.01,gateZ,4.45,.018,.18);
    return cut(parent,0,entry+2.23,gateZ,4.46,4.46);
  }
  const outside=doorway(entrance),inside=doorway(world);
  // See the space behind the photograph from the player's current eye. Both
  // rooms share one coordinate frame, so parallax continues across the seam.
  const view=own(new T.WebGLRenderTarget(1,1));
  const windowInk=own(ink.clone());
  const viewport={value:new T.Vector2(1,1)},amount={value:0};
  windowInk.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{beyond:{value:view.texture},viewport,amount});
    shader.fragmentShader="uniform sampler2D beyond; uniform vec2 viewport; uniform float amount;\n"+
      shader.fragmentShader.replace("#include <map_fragment>",[
        "#include <map_fragment>",
        "if (amount > 0.) {",
        "  vec2 offset = abs(2.0 * vMapUv - 1.0);",
        "  float seam = max(offset.x, offset.y + .14 * step(.62, vMapUv.x));",
        "  float edge = amount * 1.24 - .04 - seam;",
        "  vec3 roomColor = texture2D(beyond, gl_FragCoord.xy / viewport).rgb;",
        "  diffuseColor.rgb = mix(diffuseColor.rgb, roomColor, smoothstep(-.006,.006,edge));",
        "  diffuseColor.rgb = mix(vec3(.009), diffuseColor.rgb, smoothstep(.006,.011,abs(edge)));",
        "}"
      ].join("\n"));
  };
  inside.material=outside.material=windowInk;
  const hallShadow=room.sun.shadow, printShadow=own(hallShadow.clone());
  printShadow.mapSize.set(1024,1024);
  let ready=false;
  // Approach lines lead right into the photographic surface.
  for(const s of [-1,1]){
    block(entrance,"black",s*.79,entry+.021,11.42,.064,.014,4.43);
  }
  for(let i=0;i<3;i++){
    block(entrance,["red","yellow","blue"][i],0,entry+.021,10.08+i*.36,1.5,.015,.16);
  }

  // Each patch of the actual captured image has an elevation and a pigment.
  // Sampling a grid within the patch keeps narrow black strokes from dominating.
  const {width:w,height:h}=shot.canvas;
  const pixels=shot.canvas.getContext("2d").getImageData(0,0,w,h).data;
  function sample(u,v,du,dv){
    const votes={blue:0,red:0,yellow:0,black:0,white:0};
    let luma=0;
    for(let i=0;i<12;i++)for(let j=0;j<12;j++){
      const x=clamp(Math.floor((u+du*(i+.5)/12)*w),0,w-1);
      const y=clamp(Math.floor((v+dv*(j+.5)/12)*h),0,h-1);
      const k=(y*w+x)*4,r=pixels[k],g=pixels[k+1],b=pixels[k+2];
      luma+=(r*.30+g*.59+b*.11)/255;
      const color=b>r+35&&b>g+25?"blue":r>g*1.65&&r>b+50?"red":
        r>b+78&&g>b+45?"yellow":Math.max(r,g,b)<78?"black":"white";
      votes[color]+=color==="white"?1:2.55;
    }
    const color=Object.keys(votes).reduce((a,b)=>votes[b]>votes[a]?b:a);
    const height={red:1.24,blue:.82,yellow:.46,black:-.43,white:0}[color];
    return {color,rise:Math.round((height+(.80-luma/144)*.55)*12)/12};
  }
  // The image's lower edge is at the player's feet. The photographed rails
  // determine the centre and width of each landing. Every visible slab has
  // its own actual height and footprint in the movement solver.
  const front=7.78, depth=(front-edge)/shot.rails.length;
  floor("white",0,entry,9.39,10.1,.48,3.24);
  for(const x of [-.79,.79])box("black",x,entry+.008,8.39,.054,.012,1.2);
  const rises=[0,.15,.30,.45,.45,.30,.15,0,0];
  const relief=[];
  for(let i=0;i<shot.rails.length;i++){
    const ray=shot.rails[i];
    const z=front-(i+.5)*depth;
    const cx=clamp(ray.x*3.7,-.84,.84);
    const half=clamp(1.04+ray.width*1.40,1.23,1.94);
    const level=entry+rises[i];
    floor("white",cx,level,z,2*half,.36,depth);
    box("black",cx,level-.36,z,2*half-.06,.085,depth-.023);
    for(const s of [-1,1]){
      const rail=cx+s*.79;
      box("black",rail,level+.009,z,.066,.012,depth);
      // Fold four adjoining columns of the print out to each side.
      for(let j=0;j<4;j++){
        const col=s<0?3-j:4+j;
        const tile=sample(col/8,1-(i+1)/9,1/8,1/9);
        const span=1.83, x=cx+s*(half+(j+.5)*span);
        const top=entry+tile.rise+.16*Math.min(j,2);
        const color=tile.color==="white"&&(i+j)%4===0?"stone":tile.color;
        relief.push({x,z,top,color});
        floor(color,x,top,z,span-.018,top+3.4,depth-.022);
        if((i+j)%3===0)box("black",x,top+.005,z-depth*.46,span-.02,.01,.06);
      }
    }
    const tint=sample(.5+ray.x*.5-.03,.5-ray.y*.5-.016,.06,.032);
    const color=["red","yellow","blue"].includes(tint.color)?tint.color:["white","white","blue","white","white","yellow","white","red","white"][i];
    if(color!=="white")box(color,cx,level+.012,z,2*half,.015,.46);
  }

  // Three long strokes span the final void only if the seams agree in the
  // actual exposure. A failed print leaves over eight metres of clear air.
  const segments=6;
  const pitch=(edge-lip)/segments;
  for(let i=0;i<segments;i++){
    const z=edge-(i+.5)*pitch;
    const tint=["blue","white","white","yellow","white","red"][i];
    if(shot.registered){
      const y=entry-(i+1)*.087;
      floor(tint,0,y,z,2.32,.245,pitch+.003);
      box("black",0,y-.27,z,2.35,.06,pitch);
      for(const x of [-.79,.79])box("black",x,y+.007,z,.062,.011,pitch);
    }else{
      const part=shot.pieces[i%5];
      // Broken strokes lie on the bottom of the well, below the fall plane.
      box(tint,clamp(part.dx*15,-4,4),-4.38+part.dy,z,2.4,.30,pitch-.09);
    }
  }
  const goalY=entry-segments*.087;
  floor("white",0,goalY,finish,7.4,6.5,2*(lip-finish));
  box("black",0,goalY-.19,lip+.02,7.42,.16,.07);
  box(shot.registered?"yellow":"red",0,goalY-1.72,lip+.05,2.32,2.71,.08);
  floor("black",0,goalY+.07,finish,6.26,.07,2.35);
  floor("white",0,goalY+.17,finish,6.25,.10,2.34);
  const figure=room.rabbit.clone();
  figure.rotation.y=-room.angle;
  figure.position.set(0,goalY+.17,finish);
  figure.scale.setScalar(1.45);
  figure.children.forEach((part,i)=>{
    const mark=shot.pieces[i];
    part.scale.setScalar(1);
    part.position.set(mark.dx*4.6,mark.dy*4.6,shot.registered?0:(i-2)*.32);
  });
  world.add(figure);
  solids.push(bounds(0,goalY+1.7,finish,5.75,3.29,1.57));

  // Tall cropped strips retain details of this specific shot on the flanks.
  // Everything above the walk is suspended, leaving the gulf unbridgeable.
  box("stone",0,-5.2,-5,70,.54,72);
  box("white",0,4,-26,60,42,1);
  for(const x of [-14,-6,6,15])box("black",x,5,-25.36,.24,34,.32);
  box("red",-10,6,-25.35,7.78,10,.24);
  box("black",-10,1,-25.18,8.1,.24,.29);
  box("blue",10.52,.72,-25.35,8.73,7.45,.24);
  box("black",10.52,4.46,-25.16,9,.2,.24);
  box("yellow",10.52,9.3,-25.35,8.73,6,.24);
  for(const s of [-1,1]){
    box("white",s*14.5,4,-2,1,36,65);
    box("black",s*13.91,4,-2,.16,.20,49);
    for(let i=0;i<3;i++){
      const x=s*(11.5+i*.7), z=3.7-i*7.7;
      const column=sample(s<0?0:.76,i*.26,.24,.26);
      const height=7.8+column.rise*2;
      box("black",x,4,z,.32,height+.22,4.24);
      cut(world,x-s*.171,4,z,4.02,height,s<0?0:.76,i*.26,.24,.26,-s*Math.PI/2);
      box(i===1?"yellow":s>0?"blue":"red",x-s*.04,4,z+2.62,.38,height+.22,1);
    }
    for(const x of [3.56,8.7]){
      box("black",x*s,8.45,-2,.12,.16,30);
    }
    box(s>0?"yellow":"red",s*6.13,8.46,-3+s*5,4.96,.14,6);
  }
  for(const z of [-15,-6.6,3.8,10.6])box("black",0,8.5,z,29,.18,.16);
  box("white",0,4,15,30,26,1);
  function display(value){
    world.visible=value;
    room.stone.visible=room.impression.visible=entrance.visible=!value;
    room.sun.shadow=value?printShadow:hallShadow;
  }
  function enter(value){
    display(value);
    room.relight();
  }
  function preview(renderer,camera,p){
    const here=world.visible;
    const distance=Math.abs(p.z-gateZ);
    const facing=Math.cos(p.yaw)*(p.z-gateZ)-Math.sin(p.yaw)*p.x;
    amount.value=facing<0||Math.abs(p.x)>6?0:1-T.MathUtils.smoothstep(distance,2.7,4.98);
    if(!amount.value)return;
    const size=renderer.getDrawingBufferSize(viewport.value);
    const ratio=Math.min(1,1152/Math.max(size.x,size.y));
    view.setSize(Math.round(size.x*ratio),Math.round(size.y*ratio));
    const oldTarget=renderer.getRenderTarget(),dirty=renderer.shadowMap.needsUpdate;
    try{
      display(!here);
      outside.visible=inside.visible=false;
      renderer.setRenderTarget(view);
      renderer.shadowMap.needsUpdate=!ready;
      renderer.render(scene,camera);
      ready=true;
    }finally{
      display(here);
      inside.visible=outside.visible=true;
      renderer.setRenderTarget(oldTarget);
      renderer.shadowMap.needsUpdate=dirty;
    }
  }
  function dispose(){
    enter(false);
    scene.remove(entrance,world);
    for(const resource of owned)resource.dispose();
  }
  function arrived(p){
    return shot.registered&&world.visible&&p.grounded&&Math.abs(p.x)<3.65&&
      p.z<lip-.16&&p.z>finish-2.86&&Math.abs(p.y-goalY)<.18;
  }
  return {solids,approach,relief,enter,preview,dispose,arrived,gateZ,entrance,world};
}
