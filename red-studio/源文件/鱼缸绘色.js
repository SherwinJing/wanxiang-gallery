import * as T from '../vendor/three.module.min.js';

const palette=`
  vec3 pigment(vec3 srgb){return pow(srgb,vec3(2.2));}
  uniform sampler2D brush;
  varying vec3 jar;
  varying vec2 sourceUV;
`;

export function paintedGlass(mesh,map,brush,sun){
  mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=3;
  mesh.geometry.computeBoundingBox();
  const bounds=mesh.geometry.boundingBox;
  const glass=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{source:{value:map},brush:{value:brush},low:{value:bounds.min},extent:{value:bounds.getSize(new T.Vector3())},
      curtainOpen:{value:0}},
    vertexShader:`
      uniform vec3 low,extent;varying vec3 jar;varying vec2 sourceUV;
      varying vec3 shellNormal,eyeVector,worldGlass;
      vec3 bentGlass(vec3 p){
        vec2 radial=p.xz-.5;
        float a=atan(radial.y,radial.x),y=p.y;
        float radialShift=.036*sin(3.*a+.4)+.017*cos(5.*a-.8)+.019*sin(a+4.*y);
        vec3 body=low+extent*p;
        body.xz+=extent.xz*(radial*radialShift+vec2(.027,-.012)*y*y);
        float upper=y*y*(.021*sin(2.*a+.8)+.012*cos(4.*a-.7)+.006*sin(7.*a));
        body.y+=extent.y*upper*smoothstep(.23,.46,length(radial));
        return body;
      }
      void main(){
        jar=(position-low)/extent;sourceUV=uv;
        vec3 body=bentGlass(jar);
        vec3 axis=abs(normal.y)<.85?vec3(0.,1.,0.):vec3(1.,0.,0.);
        vec3 t=normalize(cross(axis,normal)),b=cross(normal,t);
        vec3 bentT=bentGlass(jar+.002*t/extent)-body;
        vec3 bentB=bentGlass(jar+.002*b/extent)-body;
        shellNormal=normalMatrix*normalize(cross(bentT,bentB));
        worldGlass=(modelMatrix*vec4(body,1.)).xyz;
        vec4 eye=modelViewMatrix*vec4(body,1.);eyeVector=-eye.xyz;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:palette+`
      uniform sampler2D source;uniform float curtainOpen;
      varying vec3 shellNormal,eyeVector,worldGlass;
      void main(){
        vec3 n=normalize(shellNormal),v=normalize(eyeVector);
        float grazing=1.-abs(dot(n,v));
        vec2 radial=jar.xz-.5;
        float a=atan(radial.y,radial.x);
        vec3 swatch=texture2D(source,sourceUV).rgb;
        float drag=texture2D(brush,vec2(radial.x*1.8+radial.y*2.3,jar.y*.7)).r;
        float nick=texture2D(brush,vec2(radial.x*2.1-radial.y,jar.y*3.7)).r;
        float cobalt=smoothstep(.004,.095,swatch.b-swatch.r*.78);
        float amber=smoothstep(.01,.22,swatch.r-swatch.b);
        float h=jar.y+(nick-.68)*.024;
        float outer=smoothstep(.434,.476,length(radial));
        float pressure=.5+.5*sin(a*2.+.4)*cos(a-.48);
        float width=.014+.036*pressure;
        float lip=smoothstep(1.-width-.009,1.-width+.004,h)*outer;
        float heel=(1.-smoothstep(.032,.075,h))*outer;
        float stroke=smoothstep(.49,.78,drag+.24*sin(a*3.+.7*jar.y));
        float arc=.55*cos(3.*a+.27)+.35*sin(5.*a-.43)+.1*sin(8.*a);
        float topInk=smoothstep(-.25,.23,arc+(nick-.65)*.75);
        float rim=max(lip*(.72+.28*topInk),heel*(.53+.47*smoothstep(-.35,.44,-arc)))*(.77+.23*stroke);
        float rise=jar.y+.19*sin(a*2.)+.09*sin(a*5.+.2);
        float sideStroke=smoothstep(.012,.12,abs(rise-.52))*(.52+.44*sin(a*2.+rise*6.));
        float edge=smoothstep(.52,.88,grazing)*(.25+.75*sideStroke)*(.58+.42*stroke);
        // A second stroke lifts away briefly below the lip, with tapered, dry tips.
        float echoCenter=.936+.013*sin(a*3.)+.006*nick;
        float echo=(1.-smoothstep(.002,.011,abs(h-echoCenter)))*outer;
        echo*=smoothstep(.37,.82,cos(a-.52))*smoothstep(.38,.69,drag);
        float scumble=outer*amber*.12*smoothstep(.65,.83,drag);
        float coverage=max(max(rim,edge),max(.89*echo,scumble));
        vec3 indigo=pigment(vec3(.084,.16,.27)),ochre=pigment(vec3(.74,.55,.29));
        vec3 shell=mix(indigo,ochre,.48*amber*(1.-cobalt));
        float pale=smoothstep(.64,.93,nick+.23*cos(a-1.3))*(.76-.45*cobalt);
        shell=mix(shell,pigment(vec3(.99,.93,.76)),max(max(pale,echo),lip*(.30+.70*topInk)));
        // Transmitted colour comes from the live scene behind the transparent shell.
        // A longer, oblique path through its edge picks up more blue-green paint.
        float tint=outer*(.012+.16*pow(grazing,2.4));
        vec3 tintColor=pigment(vec3(.30,.55,.51));
        vec3 premultiplied=shell*coverage+tintColor*(1.-coverage)*tint;
        float alpha=coverage+(1.-coverage)*tint;

        // Trace the reflected eye ray to the window and the curtains in front of it.
        vec3 viewRay=reflect(-v,n);
        vec3 ray=vec3(dot(viewMatrix[0].xyz,viewRay),dot(viewMatrix[1].xyz,viewRay),dot(viewMatrix[2].xyz,viewRay));
        float towardWindow=-min(ray.z,-.0001);
        vec2 windowHit=worldGlass.xy+ray.xy*(worldGlass.z+3.49)/towardWindow;
        vec2 clothHit=worldGlass.xy+ray.xy*(worldGlass.z+3.12)/towardWindow;
        float clearance=min(min(windowHit.x+3.23,-.10-windowHit.x),min(windowHit.y-.91,3.02-windowHit.y));
        float pane=step(ray.z,-.0001)*smoothstep(0.,.10,clearance);
        pane*=smoothstep(.033,.093,abs(windowHit.x+1.665));
        float gathered=smoothstep(.06,1.12,abs(clothHit.y-1.68));
        float curtainWidth=mix(.55,1.10,gathered)*mix(1.,.38,curtainOpen);
        float clothGap=min(clothHit.x+3.23,-.10-clothHit.x)-curtainWidth;
        pane*=smoothstep(-.018,.12,clothGap+(nick-.65)*.034);
        float dry=smoothstep(.39,.78,drag+.11*sin(jar.y*16.+a));
        float glint=outer*pane*(.21+.35*dry)*(.36+.64*pow(grazing,1.8))*(1.-.48*coverage);
        vec3 lightPaint=mix(pigment(vec3(.62,.70,.59)),pigment(vec3(.94,.88,.73)),dry);
        premultiplied=mix(premultiplied,lightPaint,glint);
        alpha+=(1.-alpha)*glint;
        gl_FragColor=vec4(premultiplied/max(alpha,.00001),alpha);
        #include <colorspace_fragment>
      }`
  });
  glass.onBeforeRender=()=>{
    glass.uniforms.curtainOpen.value=sun.userData.curtainOpen??0;
    glass.uniformsNeedUpdate=true;
  };
  return glass;
}

function meniscusScale(angle){
  return 1+.038*Math.sin(3*angle+.4)+.017*Math.cos(5*angle-.8)+.014*Math.sin(angle+2.8);
}

// Both the water wash and its reflected colour follow the same imperfect oval.
export function waterContour(geometry){
  const p=geometry.attributes.position,flat=geometry.type==='CircleGeometry';
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=flat?-p.getY(i):p.getZ(i);
    const factor=meniscusScale(Math.atan2(z,x));
    p.setX(i,x*factor);
    if(flat)p.setY(i,-z*factor);else p.setZ(i,z*factor);
  }
  return geometry;
}

export function waterEdge(brush){
  const marks=new T.Group();
  // Angular spans, radius and half-width describe five unequal strokes and one split tip.
  const runs=[
    [-2.94,-1.86,.300,.009,'#253b4d'],[-1.91,-.87,.298,.007,'#fff0bb'],
    [-.66,.36,.300,.010,'#34585e'],[.44,1.32,.298,.008,'#fae5a2'],
    [1.64,2.63,.300,.009,'#466c5c'],[.84,1.35,.288,.004,'#ffebb7']
  ];
  for(const [from,to,radius,weight,color] of runs){
    const positions=[],uv=[],indices=[];
    for(let i=0;i<=24;i++){
      const t=i/24,angle=from+(to-from)*t,c=Math.cos(angle),s=Math.sin(angle);
      const width=weight*Math.pow(Math.sin(Math.PI*t),.65)*(.78+.22*Math.cos(5*t));
      const center=radius*meniscusScale(angle);
      for(const sign of [-1,1]){
        const r=center+sign*width;
        positions.push(r*c,.529+sign*width*.42,r*s);
        uv.push(.5+c*.65+t*.23,.5+s*.61+sign*.09);
      }
      if(i){const k=2*i;indices.push(k-2,k-1,k,k,k-1,k+1);}
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
    const stroke=new T.Mesh(geometry,new T.MeshBasicMaterial({map:brush,color,side:T.DoubleSide,
      transparent:true,opacity:.88,depthWrite:false}));
    stroke.renderOrder=4;marks.add(stroke);
  }
  return marks;
}

export function paintedFish(map,brush){
  return new T.ShaderMaterial({
    uniforms:{source:{value:map},brush:{value:brush}},side:T.DoubleSide,
    vertexShader:`
      varying vec2 fishUV;varying vec3 flank;
      void main(){fishUV=uv;flank=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform sampler2D source,brush;varying vec2 fishUV;varying vec3 flank;
      void main(){
        vec3 base=texture2D(source,fishUV).rgb;
        float drag=texture2D(brush,fishUV*vec2(.85,2.4)).r;
        vec3 face=normalize(flank);
        float plane=smoothstep(.38,.46,.32*face.y+.36*base.r+drag*.46);
        vec3 body=mix(vec3(.53,.035,.004),vec3(.99,.12,.008),plane);
        vec3 vermilion=mix(body,base,.24);
        // One dragged belly mark turns with the flank, like the pale edge beneath the fish in the study.
        float lift=smoothstep(.34,.80,-face.y)*smoothstep(.15,.30,fishUV.x)*(1.-smoothstep(.50,.71,fishUV.x));
        lift*=smoothstep(.56,.81,drag);
        vermilion=mix(vermilion,vec3(.94,.36,.14),.62*lift);
        float eye=1.-smoothstep(.071,.16,base.r);
        gl_FragColor=vec4(mix(vermilion,vec3(.082,.037,.039),eye),1.);
        #include <colorspace_fragment>
      }`
  });
}
