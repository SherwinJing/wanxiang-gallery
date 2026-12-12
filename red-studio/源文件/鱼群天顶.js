import * as T from '../vendor/three.module.min.js';

// One unfolded sheet: the outer 26 cm turn down onto the four walls.
function sheet(size,width,paint){
  const board=document.createElement('canvas');
  board.width=board.height=size;
  const c=board.getContext('2d'),scale=size/width;
  c.setTransform(scale,0,0,scale,size/2,size/2);
  const cut=(ink,d)=>{c.fillStyle=ink;c.fill(new Path2D(d));};
  paint(c,cut);
  const texture=new T.CanvasTexture(board);
  texture.flipY=false;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

const blue='#193980',deep='#2b2157',paper='#ffdf9a';
function canopy(c,cut){
  c.fillStyle='#bd2634';c.fillRect(-5,-5,10,10);
  cut('#e44a2d','M-3.48 -3.84 Q-.9 -3.71 3.39 -3.83 L3.51 .4 3.37 3.84 Q-.4 3.76 -3.43 3.85Z');
  cut('#e99346','M-3.36 -3.69 Q-1.45 -3.82 3.3 -3.62 L3.33 3.69 Q.3 3.55 -3.31 3.68Z');
  cut('#ffd08b','M-3.17 -3.56 Q.45 -3.43 3.16 -3.53 Q3.05 -.2 3.21 3.44 L.55 3.53 -3.07 3.41Z');
  cut('#ffe1a5','M-3 -2.3 Q-1.6 -4.2 1.72 -3.1 Q3.63 -2.17 2.88 .97 Q2.14 3.65 -1.72 3.26 Q-3.51 2.65 -3 -2.3');
  // Cut paper lobes branch from the same dark stems as the window hanging.
  function leaf(x,z,r,s,ink){
    c.save();c.translate(x,z);c.rotate(r);c.scale(s,s);
    cut(ink,'M0 0 Q-.23 -.33 -.58 -.56 C-1.05 -.86 -.69 -1.14 -.42 -.87 Q-.11 -.55 -.21 -.91 C-.29 -1.2 -.84 -1.44 -.48 -1.63 C-.24 -1.79 -.1 -1.14 -.04 -1.4 C-.04 -2.39 .48 -2.26 .28 -1.66 Q.04 -1.07 .26 -1.25 C.99 -1.95 1.03 -1.17 .52 -.98 Q.2 -.85 .16 -.59 C.42 -.5 .67 -1.02 .84 -.72 Q.93 -.52 .51 -.39 Q.12 -.29 0 0');
    c.restore();
  }
  for(const [x,z,a,s,ink] of [
    [-2.37,-4.21,.31,.87,deep], [3.87,-2.55,-1.43,.69,blue],
    [-3.89,1.82,1.15,.69,blue], [1.76,4.18,.21,.79,deep]
  ])leaf(x,z,a+(Math.abs(x)<3&&z<0?Math.PI:0),s,ink);
  // Leave broad stretches of the apricot ground between the cut-outs.
  cut('#ec994c','M-2.43 -.41 C-2.58 -3.1 2.18 -3.05 2.45 -.7 Q1.65 -2.24 -.53 -1.99 Q-2.13 -1.84 -2.43 -.41');
}
function dance(c,cut){
  const inks=[blue,'#cc2523',blue,deep,'#d33b21'];
  for(let i=0;i<5;i++){
    c.save();c.rotate(i*Math.PI*.4+.08);c.translate(0,-1.32+.104*Math.sin(i*3.71));
    c.rotate(.19*Math.cos(i*4));c.scale(.84,.84);
    cut(inks[i],'M.79 .05 Q.35 -.59 -.35 -.19 Q-.46 -.09 -.75 -.38 Q-.87 -.52 -.92 -.47 L-.85 -.03 -1 .27 Q-.79 .32 -.43 .02 Q-.32 -.06 -.17 .18 Q.23 .52 .79 .05');
    cut(inks[i],'M-.11 -.17 Q-.23 -.4 -.42 -.44 Q-.16 -.57 .31 -.25 M.04 .23 Q-.07 .54 -.31 .49 L-.17 .13');
    cut(paper,'M.28 -.21 Q.15 -.1 .32 .19 Q.04 -.05 .28 -.21');
    c.fillStyle=paper;c.beginPath();c.arc(.49,-.043,.066,0,Math.PI*2);c.fill();
    c.fillStyle=deep;c.beginPath();c.arc(.51,-.044,.031,0,Math.PI*2);c.fill();
    c.restore();
  }
}

export function ceilingDance(){
  const base={value:sheet(1792,8.5,canopy)},fish={value:sheet(1024,4.5,dance)};
  const spin={value:0};
  let age=2,angle=0;
  function edge(material,top=false){
    const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.onBeforeCompile=shader=>{
      previous(shader);
      Object.assign(shader.uniforms,{ceilingSheet:base,school:fish,spin});
      shader.vertexShader='varying vec3 seam;\n'+shader.vertexShader.replace('#include <project_vertex>',
        'seam=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
      shader.fragmentShader='uniform sampler2D ceilingSheet,school;uniform float spin;varying vec3 seam;\n'+
        shader.fragmentShader.replace('#include <alphamap_fragment>',`
        #include <alphamap_fragment>
        vec2 xy=seam.xz-vec2(-.975,.5375);
        float down=3.695-seam.y;
        vec2 inset=vec2(3.58,3.9325)-abs(xy);
        float end=min(inset.x,inset.y);
        float grain=texture2D(paintStroke,vec2(xy.x+.64*xy.y,seam.y+.81*xy.y)*.81).r;
        float streak=texture2D(paintStroke,vec2(xy.y-.7*seam.y,xy.x+.41*seam.y)*vec2(.86,1.79)).r;
        ${top?'':`
          float side=max(inset.x,inset.y);
          float crease=1.-smoothstep(.007,.033,abs(side-.012+.022*(grain-.44)));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.119,.009,.065),.74*crease);
          float brass=1.-smoothstep(.001,.014,abs(side-.039+.024*(streak-.45)));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.43,.11),.56*brass*smoothstep(.34,.75,grain));
          diffuseColor.rgb*=.72+.28*smoothstep(.08,.32,seam.y+.066*streak);
          if(down<.29){
            xy+=sign(xy)*vec2(1.-step(.001,inset.x),1.-step(.001,inset.y))*down;`}
        vec2 q=xy+.048*(vec2(grain,streak)-.51);
        vec3 color=texture2D(ceilingSheet,.5+q/8.5).rgb;
        ${top?`
          vec2 arc=vec2(xy.x+.38*xy.y,xy.y-.28*xy.x);
          float dab=texture2D(map,arc*vec2(.36,.58)).r;
          float scrub=texture2D(map,arc*vec2(1.38,.57)+.34).r;
          float pigment=smoothstep(.24,.81,dab*.66+.34*scrub);
          vec3 dry=texture2D(ceilingSheet,.5+(q+vec2(.025,-.036)*scrub)/8.5).rgb;
          color=mix(color,dry,.35);
          if(length(q)<2.21){
            vec2 uv=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*q;
            vec4 mark=texture2D(school,.5+uv/4.5);
            float border=texture2D(school,.5+(uv+vec2(.024,.017)*scrub)/4.5).a;
            color=mix(color,vec3(.095,.018,.046),border*.6);
            color=mix(color,mark.rgb,mark.a);
          }
          color=color*(.91+.54*pigment)+vec3(.035,.022,.015)*smoothstep(.60,.88,scrub);`:`
          float underline=1.-smoothstep(.005,.023,abs(down-.199+.026*(streak-.45)));
          color=mix(color,vec3(.98,.56,.12),underline*(.47+.39*grain));`}
        color*=.76+.38*grain+.15*streak;
        diffuseColor.rgb=mix(diffuseColor.rgb,color,${top?'1.':'1.-smoothstep(.19,.281,down+.034*(grain-.5))'});
        ${top?'':'}'}
        `);
    };
    material.customProgramCacheKey=()=>key+'-fold-'+top;
    return material;
  }
  function step(dt,reduced){
    if(age>=1.65)return;
    age=reduced?1.65:Math.min(1.65,age+dt);
    const u=age/1.65;
    spin.value=angle+Math.PI*.4*u*u*(3-2*u);
  }
  return {edge,step,play(){angle=spin.value;age=0;},reset(){age=2;spin.value=angle=0;}};
}
