import * as T from '../vendor/three.module.min.js';
import {painted} from './装饰画材质.js';

// Brush marks live on the meshes. This narrow, edge-aware finishing pass blends
// neighbouring pigment within a stroke without painting over silhouetted ears.
export function oilFinish(renderer){
  const target=new T.WebGLRenderTarget(1,1,{samples:2,depthBuffer:true});
  target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  target.texture.colorSpace=T.SRGBColorSpace;
  const size=new T.Vector2();
  const uniforms={colour:{value:target.texture},depthMap:{value:target.depthTexture},immersion:{value:0},clock:{value:0},
    grain:{value:painted('pigment')},clipToWorld:{value:new T.Matrix4()},worldToClip:{value:new T.Matrix4()},pixel:{value:new T.Vector2(1,1)}};
  const mat=new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 uv0;
      uniform sampler2D colour,depthMap,grain;uniform vec2 pixel;uniform mat4 clipToWorld,worldToClip;
      uniform float immersion,clock;
      float lightness(vec3 c){return dot(c,vec3(.24,.63,.13));}
      vec3 ink(vec2 delta){return texture2D(colour,uv0+delta*pixel).rgb;}
      void main(){
        vec3 center=ink(vec2(0.));
        vec4 h=clipToWorld*vec4(uv0*2.-1.,texture2D(depthMap,uv0).r*2.-1.,1.);
        vec3 world=h.xyz/h.w;
        vec3 surface=cross(dFdx(world),dFdy(world));
        vec3 normal=surface/max(length(surface),.000001);
        vec3 dir=vec3(.68,.33,.62);dir-=normal*dot(normal,dir);
        vec4 next=worldToClip*vec4(world+dir*.03,1.);
        vec2 brushDir=(next.xy/next.w*.5+.5-uv0)/pixel;
        brushDir/=max(length(brushDir),.01);
        vec2 uv=vec2(world.x+.57*world.z+.24*world.y,world.y+.38*world.z);
        float fiber=texture2D(grain,uv*vec2(2.1,5.7)).r;
        float daub=texture2D(grain,uv*vec2(.61,1.26)+.37).r;
        vec2 grad=vec2(lightness(ink(vec2(1.7,0.))-ink(vec2(-1.7,0.))),
                       lightness(ink(vec2(0.,1.7))-ink(vec2(0.,-1.7))));
        vec2 tangent=normalize(vec2(-grad.y+.002,grad.x+.004));
        vec3 sum=center*2.;float weights=2.;
        for(int i=-2;i<=2;i++){
          vec3 p=ink(float(i)*1.28*tangent),delta=p-center;
          float w=1./(1.+95.*dot(delta,delta));
          sum+=p*w;weights+=w;
        }
        vec3 paint=mix(center,sum/weights,.67);
        float edge=smoothstep(.018,.19,length(grad));
        vec2 turn=vec2(-brushDir.y,brushDir.x);
        vec2 offset=brushDir*((fiber-.63)*6.2+(daub-.64)*3.8)+turn*(daub-.65)*2.1;
        paint=mix(paint,ink(offset),edge*.82);
        if(immersion>0.){
          vec2 p=uv0*2.-1.;
          float radius=length(p);
          float ripple=sin(p.y*35.+clock*2.+sin(p.x*6.+clock));
          vec2 refractUV=.5+p*(.39+.055*radius*radius)+.007*vec2(ripple,sin(12.*p.x-clock));
          vec3 room=ink(clamp(refractUV,.001,.999));
          float depth=smoothstep(.38,1.4,radius+.045*ripple+.12*(fiber-.5));
          vec3 teal=mix(room*vec3(.73,1.,.94)+vec3(.008,.08,.095),vec3(.008,.18,.22)*(.72+fiber),.78*depth);
          paint=mix(paint,teal,immersion);
        }
        gl_FragColor=vec4(paint,1.);
        #include <colorspace_fragment>
      }`
  });
  const surface=new T.Scene();surface.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
  const camera=new T.Camera();
  return {
    resize(){
      renderer.getDrawingBufferSize(size);target.setSize(size.x,size.y);
      uniforms.pixel.value.set(1/size.x,1/size.y);
    },
    draw(scene,view,immersion=0,time=0){
      uniforms.immersion.value=immersion;uniforms.clock.value=time;
      view.updateMatrixWorld();
      uniforms.worldToClip.value.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
      uniforms.clipToWorld.value.copy(uniforms.worldToClip.value).invert();
      renderer.setRenderTarget(target);renderer.render(scene,view);
      renderer.setRenderTarget(null);renderer.render(surface,camera);
    }
  };
}
