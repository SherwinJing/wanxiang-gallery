import {painted} from './装饰画材质.js';

let leaf,brushedGround;

// Local positions are in the fitted V2Fun meshes. Strokes stay on a turning
// chair and follow the resting coordinates of the rabbit's moving left ear.
export function cobaltPaint(material,kind,blueStudy){
  const chair=kind==='chair';
  brushedGround??=painted('wallPass');
  if(chair)leaf??=painted('chairLeaf');
  const prepare=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
    prepare(shader);
    shader.uniforms.oilBlue={value:blueStudy};
    shader.uniforms.dryGround={value:brushedGround};
    if(chair)shader.uniforms.leafSprig={value:leaf};
    shader.fragmentShader='uniform sampler2D oilBlue,dryGround;\n'+(chair?'uniform sampler2D leafSprig;\n':'')+`
      // A loaded flat brush follows a bowed path. The leading end has a broad heel,
      // the trailing end splits, and the V2Fun pigment breaks the sides of the stroke.
      float draggedOil(vec2 xy,vec2 heel,vec2 tip,float bend,float width,float pigment){
        vec2 axis=tip-heel;float span=length(axis);axis/=span;
        vec2 offset=xy-heel;
        float along=dot(offset,axis)/span;
        float t=clamp(along,0.,1.);
        float across=dot(offset,vec2(-axis.y,axis.x))-bend*4.*t*(1.-t);
        float reach=smoothstep(-.035,.038,along)*(1.-smoothstep(.92,1.02,along));
        float spread=width*(.37+.66*sqrt(max(0.,1.-pow(2.*t-1.,2.))))*(1.-.45*t);
        float crossBrush=across/max(spread,.0001);
        float fibers=texture2D(dryGround,vec2(.27+t*.83,.46+crossBrush*.34)).r;
        float edge=abs(crossBrush+.27*(pigment-.5)+.48*(fibers-.32));
        float gap=smoothstep(.29,.40,crossBrush)*(1.-smoothstep(.49,.61,crossBrush))*
                  smoothstep(.38,.78,t);
        return reach*(1.-smoothstep(.72,1.04,edge))*(1.-.86*gap)*(.35+.33*pigment+.42*fibers);
      }
    `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 localNormal=normalize(paintFace);
      vec3 coatPoint=paintPosition;
      vec3 weights=localNormal*localNormal;weights/=dot(weights,vec3(1.));
      vec3 daubs=vec3(
        texture2D(oilBlue,vec2(coatPoint.z+.27*coatPoint.y,coatPoint.y*1.8)).b,
        texture2D(oilBlue,vec2(coatPoint.x+.17*coatPoint.z,coatPoint.z*1.4)).b,
        texture2D(oilBlue,vec2(coatPoint.x-.37*coatPoint.y,coatPoint.y*1.7)).b);
      float bristle=dot(daubs,weights);
      float raised=smoothstep(.13,.39,bristle);
      ${chair?`
        // Select the blue cloth from its UV painting, preserving wood and cream leaves.
        float cloth=smoothstep(.007,.05,diffuseColor.b-.86*diffuseColor.r);
        vec3 indigo=vec3(.003,.006,.047),ultramarine=vec3(.005,.015,.156);
        vec3 cobalt=vec3(.006,.048,.245),cornflower=vec3(.058,.157,.388);
        // The front fabric is bluer than the plum side; the scene lights shade both.
        float sidePlane=.29+.55*smoothstep(.04,.70,localNormal.z);
        float seat=smoothstep(.42,.72,localNormal.y)*smoothstep(-.46,-.30,coatPoint.y);
        vec3 textile=mix(indigo,cobalt,sidePlane);
        // The backrest is cut from a single intense blue field. The lighter seat and
        // dark skirt meet along the stitched front lip rather than a soft gradient.
        float backCloth=smoothstep(.17,.34,coatPoint.y);
        float foldSweep=coatPoint.x+.58*coatPoint.y+.13*coatPoint.y*coatPoint.y;
        textile=mix(textile,mix(ultramarine,cobalt,smoothstep(-.27,-.19,foldSweep)),backCloth*.89);
        textile=mix(textile,cornflower,seat*(.79+.14*raised));
        float hem=(1.-smoothstep(-.33,-.25,coatPoint.y))*smoothstep(.40,.57,coatPoint.z);
        textile=mix(textile,indigo,hem*.81);
        textile+=vec3(.006,.013,.025)*raised;
        // A single bowed seam separates the rear upholstery into two quiet blues.
        float backPanel=smoothstep(.27,.65,-localNormal.z)*smoothstep(.06,.34,-coatPoint.z);
        float seam=coatPoint.y-(.21+.26*coatPoint.x-.60*coatPoint.x*coatPoint.x);
        vec3 rear=mix(indigo,ultramarine,smoothstep(-.029,.012,seam));
        float sweep=coatPoint.x+.63*coatPoint.y-.77*coatPoint.y*coatPoint.y;
        rear=mix(rear,cobalt,smoothstep(-.33,-.26,sweep)*smoothstep(.03,.15,seam)*.88);
        rear+=vec3(.009,.016,.032)*raised;
        float brushSeam=(1.-smoothstep(.009,.035,abs(seam+.009*(raised-.45))))*
          smoothstep(-.69,-.36,coatPoint.x)*(1.-smoothstep(.35,.72,coatPoint.x));
        rear=mix(rear,vec3(.145,.104,.24),brushSeam*(.34+.47*raised));
        // Two asymmetric clusters follow the curve of the back and its lower fold.
        vec2 upholstery=coatPoint.xy;
        float pigment=smoothstep(.04,.38,texture2D(oilBlue,upholstery*vec2(.94,1.62)+.38).b);
        float highBrush=draggedOil(upholstery,vec2(-.55,.30),vec2(.10,.76),.17,.069,pigment);
        highBrush=max(highBrush,draggedOil(upholstery,vec2(-.49,.25),vec2(-.04,.67),.11,.039,pigment)*.88);
        rear=mix(rear,vec3(.045,.19,.49),highBrush);
        float rimBrush=draggedOil(upholstery,vec2(.07,.79),vec2(.56,.45),.056,.043,pigment);
        rear=mix(rear,vec3(.102,.103,.285),rimBrush);
        float warmBrush=draggedOil(upholstery,vec2(-.58,-.29),vec2(-.38,.27),.075,.072,pigment);
        warmBrush=max(warmBrush,draggedOil(upholstery,vec2(.48,-.48),vec2(.67,-.12),-.040,.052,pigment)*.85);
        rear=mix(rear,vec3(.128,.022,.160),warmBrush*.81);
        float fold=draggedOil(upholstery,vec2(-.47,-.16),vec2(.48,-.30),-.073,.068,pigment);
        float foldLip=draggedOil(upholstery,vec2(-.22,-.255),vec2(.40,-.28),-.033,.031,pigment);
        rear=mix(rear,vec3(.011,.012,.070),fold);
        rear=mix(rear,vec3(.080,.086,.218),foldLip);
        textile=mix(textile,rear,backPanel*.91);
        diffuseColor.rgb=mix(diffuseColor.rgb,textile,cloth*.92);
        // Repeat the side sprig only on the two outer arm panels, at a lower value than the backrest.
        vec2 leafUV=vec2((coatPoint.z+.29)/.79,(coatPoint.y+.59)/.61);
        vec3 leafInk=texture2D(leafSprig,clamp(leafUV,0.,1.)).rgb;
        vec2 online=min(leafUV,1.-leafUV);float inside=smoothstep(0.,.035,min(online.x,online.y));
        float gold=smoothstep(.04,.18,leafInk.r-leafInk.b)*(1.-smoothstep(.44,.68,leafInk.g));
        float arm=smoothstep(.48,.67,abs(coatPoint.x))*smoothstep(.48,.78,abs(localNormal.x));
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.27,.13,.075),vec3(.74,.52,.24),raised),gold*arm*inside*cloth*.87);`:`
        // Shape these few marks in the rabbit's anatomical axes, on both flanks.
        vec3 night=vec3(.019,.016,.126),lapis=vec3(.014,.054,.445),lake=vec3(.013,.300,.50);
        float belly=smoothstep(-.37,-.31,coatPoint.y-.18*coatPoint.x+.12*coatPoint.z+.13*coatPoint.x*coatPoint.x);
        vec3 fur=mix(night,lapis,belly);
        vec2 haunch=(coatPoint.xy-vec2(.39,-.29))/vec2(.43,.51);
        float ring=length(haunch);
        float crest=smoothstep(.02,.54,haunch.y)*smoothstep(-1.02,-.79,haunch.x);
        float outer=(1.-smoothstep(.040,.084,abs(ring-.93)))*crest;
        float inner=(1.-smoothstep(.025,.095,abs(ring-.68)))*smoothstep(.05,.39,haunch.x)*
          smoothstep(.36,.61,haunch.y);
        float flank=smoothstep(.08,.23,abs(coatPoint.z));
        fur=mix(fur,lake,(outer*.25+inner*.22)*flank);
        float dorsal=.28-.99*(coatPoint.x-.38)*(coatPoint.x-.38);
        float topBand=smoothstep(.005,.049,coatPoint.y-dorsal)*smoothstep(-.32,-.10,coatPoint.x)*
          (1.-smoothstep(.27,.38,abs(coatPoint.z)));
        fur=mix(fur,vec3(.015,.21,.53),topBand*.91);
        // One broad turn of cobalt defines the thigh; the drawn stroke overlaps
        // its boundary so the painted mass reads at the entrance as well as close up.
        float thighFace=smoothstep(.00,.095,1.-ring)*smoothstep(-.34,-.27,coatPoint.y+.18*coatPoint.x);
        fur=mix(fur,vec3(.026,.160,.46),thighFace*flank*.85);
        float earRoot=smoothstep(.13,.43,coatPoint.y)*(1.-smoothstep(-.14,-.04,coatPoint.x));
        float earStroke=1.-smoothstep(.023,.079,abs(coatPoint.x+.51+.42*(coatPoint.y-.13)));
        fur=mix(fur,night,earRoot*.46);
        fur=mix(fur,lake,earRoot*earStroke*.85);
        // Load pigment along the haunch and drag it down into the thigh. Change its
        // placement slightly on the far side, leaving the belly and paw silhouettes clear.
        vec2 thigh=coatPoint.xy+vec2(.035,.025)*sign(coatPoint.z);
        float pigment=smoothstep(.035,.36,texture2D(oilBlue,thigh*vec2(1.34,1.73)+.47).b);
        float haunchBlue=draggedOil(thigh,vec2(-.06,-.19),vec2(.48,.15),.13,.094,pigment);
        haunchBlue=max(haunchBlue,draggedOil(thigh,vec2(.17,-.03),vec2(.69,-.12),.13,.068,pigment));
        float haunchDeep=draggedOil(thigh,vec2(.71,-.12),vec2(.31,-.54),.13,.080,pigment);
        float clay=draggedOil(thigh,vec2(.09,-.43),vec2(.32,-.60),-.048,.063,pigment);
        float forearm=draggedOil(thigh,vec2(-.61,-.23),vec2(-.08,-.21),.058,.049,pigment);
        fur=mix(fur,vec3(.016,.39,.56),haunchBlue*flank);
        fur=mix(fur,vec3(.034,.017,.102),haunchDeep*flank);
        fur=mix(fur,vec3(.168,.060,.180),clay*flank*.85);
        fur=mix(fur,vec3(.051,.18,.37),forearm*flank);
        diffuseColor.rgb=fur*(.96+.10*raised);`}
      vec2 ridgeUV=vec2(coatPoint.x+.27*coatPoint.y-.53*coatPoint.z,
                        coatPoint.y+.67*coatPoint.z+.19*coatPoint.x);
      float laid=texture2D(dryGround,ridgeUV*vec2(1.52,1.26)+.37).r;
      float split=texture2D(dryGround,ridgeUV*vec2(1.27,3.45)-.21).r;
      float scratch=smoothstep(.21,.57,laid)*smoothstep(.22,.64,split);
      float coverage=${chair?'cloth':'1.'};
      diffuseColor.rgb*=1.+coverage*((laid-.27)*.31);
      diffuseColor.rgb+=coverage*scratch*vec3(.009,.019,.031);
    `);
    // The dark brush catches parts of the silhouette; the other segments merge with their surroundings.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float grazing=1.-abs(dot(normalize(normal),normalize(vViewPosition)));
      float dryEdge=smoothstep(.19,.42,laid+.21*raised);
      float broken=dryEdge*smoothstep(.58,.92,grazing);
      outgoingLight=mix(outgoingLight,vec3(.018,.013,.085),broken*${chair?'cloth*.64':'.32'});
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>kind+'-cobalt-planes';
}
