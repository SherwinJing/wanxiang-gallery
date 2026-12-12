import {MathUtils} from '../vendor/three.module.min.js';

// Reshape the V2Fun round table in model space. The still lifes have separate
// anchors at the original tabletop height, so the tilt lives only at the edge.
export function shapeBlueTable(holder){
  holder.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const geometry=mesh.geometry.clone(), vertices=geometry.attributes.position;
    geometry.computeBoundingBox();
    const {min,max}=geometry.boundingBox, height=max.y-min.y;
    for(let i=0;i<vertices.count;i++){
      let x=vertices.getX(i), z=vertices.getZ(i);
      const h=(vertices.getY(i)-min.y)/height;
      const level=h<.42?h*.74/.42:h<.74?.74+.125*(h-.42)/.32:.865+.135*(h-.74)/.26;
      const leg=1-MathUtils.smoothstep(h,.69,.74);
      const sx=Math.sign(x), sz=Math.sign(z), drop=1-level, bow=Math.sin(Math.PI*level);
      // Pull the turned beading into the shaft. One side stays broad like the
      // beginning of a loaded brushstroke; the opposite side narrows into it.
      const dx=x-sx*.533, dz=z-sz*.468, radiusAtLeg=Math.hypot(dx,dz);
      const shoulder=MathUtils.smoothstep(h,.35,.425)*(1-MathUtils.smoothstep(h,.705,.746));
      const profile=(.083+.043*h+.007*sx*sz)/Math.max(.039,radiusAtLeg);
      x+=dx*(profile-1)*shoulder;z+=dz*(.94*profile-1)*shoulder;
      x+=leg*((sx*.53-x)*.15+(.090*sx+.022*sz)*drop+.031*sx*sz*bow);
      z+=leg*((sz*.47-z)*.16+(.072*sz-.019*sx)*drop);

      const angle=Math.atan2(z,x), radius=Math.hypot(x,z);
      const contour=1+.042*Math.sin(3*angle+.46)+.032*Math.cos(2*angle-.61);
      const outer=MathUtils.smoothstep(radius,.69,.89)*MathUtils.smoothstep(h,.70,.85);
      const freeEdge=MathUtils.smoothstep(-.49,.18,z-.56*x);
      const tilt=outer*freeEdge*(.017*x-.027*z+.008*Math.sin(3*angle));
      vertices.setXYZ(i,(1.06*x+.12*z)*contour,min.y+height*level+tilt,(z*.88-.035*x)*contour);
    }
    vertices.needsUpdate=true;
    geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
    mesh.geometry=geometry;

    // Carry the existing blue study and its dry brush through the near rim.
    // The two long arcs turn with the actual tabletop when seen from the side.
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      const prepare=material.onBeforeCompile;
      material.onBeforeCompile=shader=>{
        prepare(shader);
        shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',`
          #include <alphamap_fragment>
          {
          vec3 desk=paintPosition;
          float topSide=smoothstep(.27,.82,normalize(paintFace).y)*smoothstep(.39,.432,desk.y);
          float tooth=texture2D(paintStroke,desk.xz*vec2(.71,1.27)+.31).r;
          float knife=texture2D(blueStudy,desk.xz*vec2(.79,1.16)+vec2(.31,.51)).b;
          float sourceBlue=texture2D(map,vMapUv).b;
          float brushLoad=smoothstep(.075,.35,.58*sourceBlue+.42*knife);
          float sweep=desk.z+.16*desk.x*desk.x-.23*desk.x;
          float blueField=smoothstep(-.26,-.19,sweep+.075*(tooth-.56));
          vec3 lapis=mix(vec3(.025,.054,.33),vec3(.046,.135,.49),blueField);
          lapis=mix(lapis*.65,lapis+vec3(.015,.046,.066),brushLoad);
          float bend=sweep-.39-.13*desk.x*desk.x;
          float scuff=(1.-smoothstep(.017,.076,abs(bend)+.046*(.60-tooth)))
            *smoothstep(-.90,-.68,desk.x)*(1.-smoothstep(-.41,-.09,desk.x));
          lapis=mix(lapis,vec3(.039,.168,.50),scuff*(.22+.61*brushLoad));
          float angle=atan(desk.z,desk.x);
          float warmArc=smoothstep(.76,.92,cos(angle-.77))*(.42+.43*tooth);
          float edgePaint=smoothstep(.294,.345,desk.y)*(1.-topSide);
          vec3 underside=mix(vec3(.018,.016,.092),vec3(.111,.054,.15),warmArc);
          float apronLip=(1.-smoothstep(.004,.019,abs(desk.y-.397-.008*sin(3.*angle))+.012*(.67-tooth)));
          float cobaltArc=smoothstep(-.2,.64,cos(2.*angle+.38)+.32*sin(3.*angle));
          underside=mix(underside,vec3(.052,.119,.33),apronLip*cobaltArc*.90);
          underside=mix(underside,vec3(.42,.22,.072),apronLip*warmArc*(1.-cobaltArc)*.73);
          float load=texture2D(blueStudy,vec2(angle*.61+desk.y*.22,desk.y*3.6)).b;
          vec3 post=mix(vec3(.014,.023,.092),vec3(.064,.107,.27),smoothstep(.15,.45,normalize(paintFace).x+.39*load));
          float legFleck=(1.-smoothstep(.020,.123,abs(normalize(paintFace).x-.58)))
            *smoothstep(-.22,.16,desk.y)*(1.-smoothstep(.23,.31,desk.y));
          post=mix(post,vec3(.34,.18,.067),legFleck*(.17+.53*tooth));
          diffuseColor.rgb=mix(diffuseColor.rgb,post,.74*(1.-edgePaint)*(1.-topSide));
          diffuseColor.rgb=mix(diffuseColor.rgb,underside,edgePaint*.90);
          diffuseColor.rgb=mix(diffuseColor.rgb,lapis*(.84+.24*tooth),topSide*.90);
          }`);
      };
      material.customProgramCacheKey=()=>'uneven-cobalt-table';
    }
  });
}
