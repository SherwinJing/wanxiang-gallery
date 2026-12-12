// Both V2Fun plants retain their geometry and cast shadows from their real branches.
// Group the clusters into areas of colour so each cap reads as blossom or foliage.
export function paintGarden(material,kind){
  const prepare=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
    prepare(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 nativeInk=diffuseColor.rgb;
      float lightInk=dot(nativeInk,vec3(.28,.47,.25));
      vec3 at=paintPosition;
      float sweep=at.y+.31*at.x-.14*at.z+.14*at.x*at.x;
      float grassBrush=texture2D(paintStroke,vec2(at.x+.48*at.z+.43*at.y,at.y*1.82)).r;
      ${kind==='tree'?`
        float violet=smoothstep(-.014,.028,nativeInk.b-.84*nativeInk.g);
        float blossom=smoothstep(-.50,-.26,sweep)*violet;
        vec3 underLeaves=mix(vec3(.009,.056,.049),vec3(.010,.19,.126),
          smoothstep(-.42,-.09,sweep+.15*grassBrush));
        // Expose green between flowers, including inside each large V2Fun cluster.
        // Native UV pigment indicates the individual brush groups on every side.
        float litPaint=lightInk+.036*normalize(paintFace).y+.042*(grassBrush-.62);
        vec3 crown=mix(vec3(.030,.18,.099),vec3(.24,.44,.23),smoothstep(.038,.083,litPaint));
        crown=mix(crown,vec3(.51,.65,.38),smoothstep(.080,.135,litPaint));
        float flowerDrag=texture2D(paintStroke,vec2(at.x*1.76-at.y*.81+at.z*.52,at.y*3.42)).r;
        crown=mix(crown,vec3(.77,.76,.51),
          smoothstep(.15,.235,litPaint)*(.52+.42*smoothstep(.45,.85,flowerDrag)));
        // The eye can follow these two forks up from the real trunk into the flower heads.
        float branch=at.x+.17*at.z;
        float fork=clamp((at.y+.47)/1.13,0.,1.);
        float spread=.036*(1.-.77*fork);
        float bough=min(abs(branch-(.08-.46*fork-.08*fork*fork)),
                        abs(branch-(.08+.59*fork-.12*fork*fork)));
        float twig=abs(branch-(.09-.10*fork+.045*sin(fork*4.)));
        float bark=max(1.-smoothstep(spread*.44,spread*1.48,bough),
          (1.-smoothstep(spread*.30,spread*.86,twig))*(1.-smoothstep(.65,.89,fork)));
        bark*=smoothstep(-.60,-.47,at.y)*(1.-smoothstep(.55,.72,at.y));
        crown=mix(crown,vec3(.020,.092,.055),bark*(.68+.23*grassBrush));
        diffuseColor.rgb=mix(underLeaves,crown,blossom);
        diffuseColor.rgb*=.95+.095*grassBrush;`:`
        float yellow=smoothstep(.04,.19,nativeInk.r-nativeInk.b)*
          smoothstep(.07,.24,lightInk)*smoothstep(-.04,.19,sweep);
        float plane=smoothstep(-.20,-.08,sweep+.12*grassBrush);
        vec3 leaves=mix(vec3(.008,.087,.071),vec3(.038,.28,.083),plane);
        diffuseColor.rgb=mix(leaves,vec3(.72,.49,.069),yellow*.79);
        diffuseColor.rgb*=.94+.14*grassBrush;`}
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight=mix(diffuseColor.rgb,outgoingLight,.37);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>kind+'-orchard-oil';
}
