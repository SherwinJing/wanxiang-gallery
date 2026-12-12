import * as T from '../vendor/three.module.min.js';
import {gouache} from './颜料材质.js';

const blend=T.MathUtils.smoothstep;
const point=(x,y,z)=>new T.Vector3(x,y,z);

// Five folded blades emerge from the mouth of the original V2Fun vase.
// Their ridges and stalks stay visible when the player walks around the table.
function broadLeaves(mesh,center,floor,height){
  const spray=new T.Group();
  spray.position.set(center.x,floor,center.z);spray.scale.setScalar(height);
  const stemPaint=gouache('#53663b',null);
  const leafPaint=gouache(0xffffff,null,T.DoubleSide);leafPaint.vertexColors=true;
  const prepare=leafPaint.onBeforeCompile;
  leafPaint.onBeforeCompile=shader=>{
    prepare(shader);
    shader.vertexShader='attribute vec2 leafCoordinates;varying vec2 blade;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nblade=leafCoordinates;');
    shader.fragmentShader='varying vec2 blade;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float bristle=texture2D(paintStroke,vec2(blade.x*.63+blade.y*.19,blade.y*.79)).r;
      float sweep=blade.x+.24*sin(4.4*blade.y)-.35*blade.y;
      float stroke=(1.-smoothstep(.035,.17,abs(sweep-.22)+.09*(.60-bristle)))
        *smoothstep(.12,.34,blade.y)*(1.-smoothstep(.70,.95,blade.y))*smoothstep(.45,.81,bristle);
      float fringe=smoothstep(.64,.96,-blade.x)*smoothstep(.19,.57,blade.y)*smoothstep(.39,.76,bristle);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.42,.18),stroke*.87);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.008,.079,.090),fringe*.71);`);
  };
  leafPaint.customProgramCacheKey=()=>'creased-paint-leaf';
  const positions=[],colors=[],coordinates=[],indices=[];
  const mouth=point(-.042,.307,.046);
  const blades=[
    [[.047,.61,.015],[.248,1.04,-.058],.095,.10,'#126d4d','#38864a'],
    [[-.070,.49,.052],[-.452,.68,.105],.132,.52,'#287f55','#13674f'],
    [[.073,.55,.024],[.436,.69,.225],.105,-.61,'#397f47','#20875c'],
    [[-.025,.54,-.035],[-.235,.866,-.23],.087,-1.1,'#276345','#43834b'],
    [[.003,.466,.09],[.234,.411,.314],.081,.40,'#226b50','#599248']
  ];
  for(const [base,tip,width,twist,left,right] of blades){
    const root=point(...base),end=point(...tip),axis=end.clone().sub(root);
    const length=axis.length(),front=point(Math.sin(twist),.12,Math.cos(twist));
    const side=axis.clone().cross(front).normalize();
    const normal=side.clone().cross(axis).normalize();
    const bend=mouth.clone().lerp(root,.57);bend.x-=.023;bend.z+=.012;
    const stalk=new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(mouth,bend,root),7,.0065,5,false),stemPaint);
    stalk.castShadow=true;spray.add(stalk);
    const dark=new T.Color(left),light=new T.Color(right);
    const edge=dark.clone().multiplyScalar(.73),rib=light.clone().lerp(new T.Color('#b0ae5e'),.26);
    const first=positions.length/3;
    for(let step=0;step<=10;step++){
      const t=step/10,fullness=Math.pow(Math.sin(Math.PI*Math.pow(t,.80)),.87);
      const mid=root.clone().lerp(end,t).addScaledVector(side,.03*Math.sin(t*Math.PI)).addScaledVector(normal,.043*fullness);
      for(const [w,fold,pigment] of [[-1,.18,edge],[-.84,.29,dark],[-.035,.04,dark],[.002,0,rib],[.035,.03,light],[.85,.18,light]]){
        const skew=1+Math.sign(w)*.16*Math.sin(4.7*t+.6);
        const lobe=width>.12?.65:.15;
        const notch=lobe*width*Math.pow(Math.abs(w),1.3)*Math.exp(-Math.pow((t-.20)/.19,2))*Math.min(1,t*8);
        const v=mid.clone().addScaledVector(side,w*width*fullness*skew).addScaledVector(normal,-fold*width*fullness).addScaledVector(axis,-notch/length);
        positions.push(v.x,v.y,v.z);colors.push(pigment.r,pigment.g,pigment.b);
        coordinates.push(w,t);
      }
      if(step)for(let lane=0;lane<5;lane++){
        const a=first+(step-1)*6+lane;indices.push(a,a+6,a+1,a+1,a+6,a+7);
      }
    }
  }
  const shape=new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  shape.setAttribute('leafCoordinates',new T.Float32BufferAttribute(coordinates,2));
  shape.setIndex(indices);shape.computeVertexNormals();
  const leaves=new T.Mesh(shape,leafPaint);leaves.castShadow=true;leaves.receiveShadow=true;
  spray.add(leaves);
  // The importer is traversing the source mesh here; attach our finished leaves
  // afterwards so the importer cannot replace their vertex-colour material.
  queueMicrotask(()=>mesh.add(spray));
}

export function paintPlanter(mesh,key){
  const vase=key==='vase',geometry=mesh.geometry.clone(),pos=geometry.attributes.position;
  geometry.computeBoundingBox();
  const box=geometry.boundingBox,center=box.getCenter(point(0,0,0)),floor=box.min.y,H=box.max.y-floor;
  const cx=vase?.029:-.233,cz=vase?.045:0,lip=vase?.50:.305;
  const forms=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){
    const x=(pos.getX(i)-center.x)/H-cx,z=(pos.getZ(i)-center.z)/H-cz,h=(pos.getY(i)-floor)/H;
    const t=blend(h,0,lip),a=Math.atan2(z,x),lobe=1+.043*Math.cos(3*a+.4)+.029*Math.sin(2*a-.6);
    const reach=blend(h,lip,1);
    const X=x*(vase?.81+.28*t:1+.11*t)*lobe-(vase?.073:.046)*t+(vase?0:.089)*reach;
    const Z=z*(vase?.76:.87)*lobe+.011*t;
    const Y=h*(vase?.71:.94)+(.23*x-.11*z)*t*(1.-.77*reach);
    forms.set([x,h,z],3*i);
    pos.setXYZ(i,center.x+(X+cx)*H,floor+Y*H,center.z+(Z+cz)*H);
  }
  if(vase){
    // The imported mesh joins the old rose bouquet and the pot. Retain the pot
    // through its flared lip; the new tapered stems cover the cut inside its mouth.
    const source=geometry.index,keep=[];
    for(let i=0;i<(source?.count??pos.count);i+=3){
      const a=source?source.getX(i):i,b=source?source.getX(i+1):i+1,c=source?source.getX(i+2):i+2;
      if(Math.max(forms[3*a+1],forms[3*b+1],forms[3*c+1])<.505)keep.push(a,b,c);
    }
    geometry.setIndex(keep);
    broadLeaves(mesh,center,floor,H);
  }
  geometry.setAttribute('planterForm',new T.BufferAttribute(forms,3));
  geometry.computeBoundingSphere();geometry.computeBoundingBox();mesh.geometry=geometry;
  const glaze=material=>{
    const prepare=material.onBeforeCompile;
    material.onBeforeCompile=shader=>{
      prepare(shader);
      shader.vertexShader='attribute vec3 planterForm; varying vec3 pot;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npot=planterForm;');
      shader.fragmentShader='varying vec3 pot;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 under=diffuseColor.rgb;
        float grain=texture2D(paintStroke,pot.xy*vec2(1.7,.81)+pot.z*.29).r;
        float stroke=smoothstep(.43,.79,grain);
        float field=smoothstep(-.025,.015,pot.x+.53*pot.z-.10*pot.y+.05*(grain-.64));
        vec3 ochre=mix(vec3(.36,.146,.025),vec3(.82,.49,.080),field);
        vec3 terra=mix(vec3(.30,.064,.035),vec3(.68,.188,.064),field);
        vec3 ceramic=${vase?'ochre':'terra'}*(.87+.18*stroke);
        float rim=smoothstep(${vase?'.468,.482':'.256,.281'},pot.y);
        ceramic=mix(ceramic,ceramic*.44+vec3(.024,.022,.016),rim*(.65+.30*stroke));
        float pick=pot.x+.37*pot.z+.23*pot.y-.14;
        float slip=(1.-smoothstep(.007,.029,abs(pick)+.016*(.66-grain)))
          *smoothstep(.09,.16,pot.y)*(1.-smoothstep(.25,.33,pot.y))*smoothstep(.42,.78,grain);
        ceramic=mix(ceramic,vec3(.90,.60,.19),slip*.81);
        ${vase?`
          // Lift a broken part of the V2Fun bottle's painted blue sprig.
          float original=smoothstep(.016,.099,under.b-max(.92*under.r,.99*under.g));
          float flank=smoothstep(.053,.15,pot.y)*(1.-smoothstep(.28,.34,pot.y));
          vec3 teal=mix(vec3(.025,.080,.091),vec3(.095,.197,.133),stroke);
          ceramic=mix(ceramic,teal,original*flank*(.45+.48*stroke));
          float umber=1.-smoothstep(.005,.023,abs(pot.x+.60*pot.z+.05*pot.y+.103)+.015*(.66-grain));
          float end=smoothstep(.08,.15,pot.y)*(1.-smoothstep(.205,.29,pot.y));
          diffuseColor.rgb=mix(ceramic,vec3(.34,.111,.043),umber*end*stroke*.76);
        `:`
          float coral=smoothstep(.012,.065,under.r-max(.98*under.g,.88*under.b));
          float pale=smoothstep(.36,.70,min(under.r,under.g));
          float block=smoothstep(.055,.15,dot(under,vec3(.25,.64,.11))+.06*(grain-.65));
          vec3 leaf=mix(vec3(.018,.123,.069),vec3(.069,.305,.12),block);
          float petal=smoothstep(.18,.50,under.r+.17*(grain-.63)+.07*sin(14.*pot.x+6.*pot.y)+.05*cos(21.*pot.z+8.*pot.x));
          vec3 flower=mix(vec3(.34,.019,.071),vec3(.80,.123,.195),petal+.08*pale);
          float bloom=smoothstep(.47,.53,pot.y);
          float plant=max(bloom,smoothstep(.27,.33,pot.y)*(1.-coral));
          diffuseColor.rgb=mix(ceramic,mix(leaf,flower,coral*bloom),plant);
        `}
      `).replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,diffuseColor.rgb,.60);\n#include <opaque_fragment>');
    };
    material.customProgramCacheKey=()=>`still-life-pot-${key}`;
  };
  if(Array.isArray(mesh.material))mesh.material.forEach(glaze);else glaze(mesh.material);
}
