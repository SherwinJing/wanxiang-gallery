import * as T from '../vendor/three.module.min.js';
import {painted} from './装饰画材质.js';
import {waterContour} from './鱼缸绘色.js';

// Thin patches of paint sit on the water. The live V2Fun fish swim below them.
function dab(parent, shape, color, height=0) {
  const material=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,
    opacity:.93,depthWrite:false});
  const mark=new T.Mesh(new T.ShapeGeometry(shape,16),material);
  mark.rotation.x=-Math.PI/2;
  mark.position.y=height;
  mark.renderOrder=5;
  parent.add(mark);
  return mark;
}

function redReflection(root, fishModel, grain) {
  const flat=new T.Group(),copy=fishModel.clone(true);
  flat.rotation.x=-Math.PI/2;flat.scale.set(.74,.56,.023);
  copy.position.y-=.062;
  copy.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const original=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
    const source=original.uniforms?.source?.value||original.map;
    const ink=new T.MeshBasicMaterial({map:source,transparent:true,opacity:.9,depthWrite:false});
    ink.onBeforeCompile=shader=>{
      shader.uniforms.grain={value:grain};
      shader.vertexShader='varying vec2 fishUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfishUV=uv;');
      shader.fragmentShader='uniform sampler2D grain;varying vec2 fishUV;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float bristle=texture2D(grain,fishUV*vec2(1.4,2.7)).r;
        float ochre=smoothstep(.50,.87,bristle+.24*diffuseColor.g);
        vec3 vermilion=mix(vec3(.55,.023,.026),vec3(.96,.087,.024),ochre);
        float eye=1.-smoothstep(.025,.125,diffuseColor.r);
        diffuseColor.rgb=mix(vermilion,vec3(.073,.035,.031),eye);
        diffuseColor.a*=.62+.38*smoothstep(.34,.71,bristle);`);
    };
    mesh.material=ink;mesh.renderOrder=5;mesh.castShadow=false;mesh.receiveShadow=false;
  });
  flat.add(copy);root.add(flat);
}

function reflectedEar(parent, x, angle, color) {
  const shape=new T.Shape();
  shape.moveTo(0,0);shape.bezierCurveTo(-.021,.054,-.013,.111,.004,.126);
  shape.bezierCurveTo(.022,.092,.020,.053,0,0);
  const pivot=new T.Group();
  pivot.position.x=x;pivot.rotation.y=angle;parent.add(pivot);
  dab(pivot,shape,color,.002);
  return pivot;
}

export function waterSearch(bowl, fish, stage, onFound, onMiss) {
  const layer=document.getElementById('water-picks');
  const buttons=[...layer.querySelectorAll('button')];
  const plane=new T.Group();plane.position.y=.526;bowl.add(plane);
  const marks=buttons.map(()=>{const group=new T.Group();plane.add(group);return group;});
  const grain=painted('pigment');
  // Use the garden when the studio is played on its own.
  const gate=new T.Mesh(new T.CircleGeometry(.235,72),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{garden:{value:painted('sky')},grain:{value:grain},clock:{value:0},crop:{value:new T.Vector2(.28,.49)}},
    vertexShader:`varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D garden,grain;uniform float clock;uniform vec2 crop;varying vec2 st;
      void main(){
        float ink=texture2D(grain,st*vec2(.7,1.5)).r;
        float r=length(st)+.022*sin(st.x*14.+st.y*5.+clock)+.044*(ink-.45);
        float wave=sin(29.*r-3.8*clock);
        vec2 p=st*(1.+(.018+.035*smoothstep(.33,.92,r))*wave);
        vec3 pool=texture2D(garden,vec2(.5)+p*crop).rgb;
        pool=mix(pool,vec3(.006,.07,.19),.055+.74*smoothstep(.58,.96,r));
        float glints=smoothstep(.88,.99,wave)*smoothstep(.36,.85,r);
        pool=mix(pool,vec3(1.,.75,.26),glints*(.55+.45*ink));
        gl_FragColor=vec4(pool,1.-smoothstep(.89,.995,r));
        #include <colorspace_fragment>
      }`
  }));
  gate.rotation.order='YXZ';gate.rotation.set(-Math.PI/2,-.205,0);
  gate.position.y=.002;gate.renderOrder=4.5;gate.visible=false;plane.add(gate);
  function preview(image){
    new T.TextureLoader().load(image,tex=>{
      tex.colorSpace=T.SRGBColorSpace;
      const u=gate.material.uniforms;
      u.garden.value.dispose();u.garden.value=tex;
      // Keep the circular opening round even when the other canvas is portrait.
      const aspect=tex.image.width/tex.image.height;
      u.crop.value.set(.43,.34*aspect);
    });
  }
  function mountFish(){
    for(let i=0;i<2;i++)redReflection(marks[i],fish[i].children[0],grain);
  }
  let deep;
  if(window.ROOM_PAINT.waterStudy){
    const study=painted('waterStudy');
    const wash=(geometry,opacity,side=T.DoubleSide)=>{
      const paint=new T.MeshBasicMaterial({map:study,transparent:true,opacity,side,depthWrite:false});
      paint.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          vec3 samplePaint=texture2D(map,vMapUv).rgb;
          float value=dot(samplePaint,vec3(.26,.59,.15));
          float leaf=smoothstep(-.035,.077,.85*samplePaint.g-samplePaint.r);
          vec3 field=mix(vec3(.29,.41,.44),vec3(.98,.81,.37),smoothstep(.17,.65,value));
          vec3 reflected=mix(vec3(.021,.062,.19),vec3(.075,.32,.68),smoothstep(.04,.28,value));
          diffuseColor.rgb*=mix(field,reflected,leaf);
          diffuseColor.a*=.86+.14*smoothstep(.07,.42,value);`);
      };
      return new T.Mesh(geometry,paint);
    };
    const surface=wash(waterContour(new T.CircleGeometry(.295,64)),.68);
    surface.position.y=-.001;surface.rotation.x=-Math.PI/2;surface.renderOrder=4;plane.add(surface);
    deep=wash(waterContour(new T.CylinderGeometry(.293,.280,.435,56,1,true)),.66,T.BackSide);
    const sideUV=deep.geometry.attributes.uv;
    for(let i=0;i<sideUV.count;i++)sideUV.setY(i,.32+.23*sideUV.getY(i));
    deep.position.y=.289;deep.renderOrder=1;bowl.add(deep);
    const bed=wash(waterContour(new T.CircleGeometry(.283,56)),.69);
    bed.rotation.x=-Math.PI/2;bed.position.y=.049;bowl.add(bed);
  }
  marks[2].position.set(.126,.001,-.06);
  marks[2].rotation.y=-.69;
  const left=reflectedEar(marks[2],-.009,.50,'#152579');
  reflectedEar(marks[2],.010,-.11,'#0b4397');
  const ripple=new T.Mesh(new T.RingGeometry(.84,1,48,1,.20,5.2),
    new T.MeshBasicMaterial({color:'#ffe29a',side:T.DoubleSide,transparent:true,depthWrite:false}));
  ripple.rotation.x=-Math.PI/2;ripple.renderOrder=6;plane.add(ripple);
  const point=new T.Vector3(),corner=new T.Vector3(),scare=[0,0];
  let search=false,found=false,ringAge=2,revealAge=2,echoAge=2;
  function sync() {
    stage.dataset.water=found?'found':search?'looking':'idle';
    layer.hidden=!search||found;
    marks[2].visible=search||found;
  }
  function pick(i) {
    if(!search||found)return;
    echoAge=2;
    ripple.position.copy(marks[i].position);ripple.position.y+=.009;
    ringAge=0;
    if(i===2) {
      found=true;revealAge=0;sync();
      document.getElementById('world').focus({preventScroll:true});
    } else {
      scare[i]=1;onMiss(i);
    }
  }
  function touch(worldPoint){
    if(!search||found||!worldPoint)return;
    const hit=plane.worldToLocal(point.copy(worldPoint));
    let nearest=-1,limit=.104;
    for(let i=0;i<marks.length;i++){
      const center=marks[i].position;
      const distance=Math.hypot(hit.x-center.x,hit.z-center.z+(i===2?.042:0));
      if(distance<limit){nearest=i;limit=distance;}
    }
    if(nearest>=0){pick(nearest);return;}
    const scale=Math.min(1,.19/Math.max(.001,Math.hypot(hit.x,hit.z)));
    ripple.position.set(hit.x*scale,.010,hit.z*scale);ringAge=0;onMiss();
  }
  buttons.forEach((button,i)=>button.addEventListener('click',()=>pick(i)));
  function echo(){
    if(!search||found)return;
    ripple.position.copy(marks[2].position);ripple.position.y+=.009;
    ringAge=echoAge=0;
  }
  function reset() {
    search=found=false;ringAge=revealAge=echoAge=2;scare.fill(0);ripple.visible=false;sync();
  }
  function leave() { search=false;revealAge=echoAge=ringAge=2;sync(); }
  function enter() {
    if(found){onFound();return;}
    search=true;sync();
  }
  function draw(camera, time, dt, twitch, unlocked, submerged) {
    if(deep)deep.material.opacity=.66-.62*submerged;
    gate.visible=unlocked&&submerged<.9;
    gate.material.uniforms.clock.value=time;
    marks[2].visible=(search||found)&&!unlocked&&!submerged;
    for(let i=0;i<2;i++) {
      marks[i].visible=!submerged;
      if(unlocked){
        const a=i*Math.PI+time*.61;
        marks[i].position.set(.198*Math.cos(a),.006,.198*Math.sin(a));
        marks[i].rotation.y=Math.PI/2-a;
        continue;
      }
      scare[i]=Math.max(0,scare[i]-dt*1.8);
      const dart=Math.sin(scare[i]*Math.PI)*.060;
      const p=fish[i].position;
      marks[i].position.set((i?.071:-.137)+p.x*.19+dart,.004,(i?.146:-.015)+p.z*.18-dart*.32);
      marks[i].rotation.y=(i?2.5:-.43)+Math.sin(time*.73+i)*.36+dart*8;
    }
    left.rotation.y=.50+.36*twitch;
    echoAge+=dt;
    if(echoAge-dt<.41&&echoAge>=.41)ringAge=0;
    ringAge+=dt;ripple.visible=ringAge<.68;
    if(ripple.visible) {
      ripple.scale.setScalar(.018+.096*ringAge/.68);
      ripple.material.opacity=.92*(1-ringAge/.68);
    }
    if(found&&search) {
      revealAge+=dt;
      if(revealAge-dt<.32&&revealAge>=.32)ringAge=0;
      if(revealAge>=.78){leave();onFound();}
    }
    if(layer.hidden)return;
    camera.updateMatrixWorld();
    for(let i=0;i<marks.length;i++) {
      point.set(0,0,i===2?-.054:0);
      marks[i].localToWorld(point).project(camera);
      const button=buttons[i];
      button.hidden=point.z<0||point.z>1||Math.abs(point.x)>1||Math.abs(point.y)>1;
      button.style.left=(50+50*point.x)+'%';
      button.style.top=(50-50*point.y)+'%';
      corner.set(i===2?.054:.104,0,i===2?-.10:.041);
      marks[i].localToWorld(corner).project(camera);
      button.style.width=Math.max(44,Math.min(layer.clientWidth*.14,Math.abs(point.x-corner.x)*layer.clientWidth))+'px';
      button.style.height=Math.max(44,Math.min(76,Math.abs(point.y-corner.y)*layer.clientHeight))+'px';
    }
  }
  reset();
  return {enter,leave,reset,draw,mountFish,touch,echo,preview,get looking(){return search;},get found(){return found;}};
}
