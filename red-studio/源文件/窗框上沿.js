import * as T from 'three';

// The header uses the V2Fun sill mesh and its original painted UVs. Its sill
// nose projected into the room while the upright face sat behind the wall.
export function seatWindowHeader(mesh){
  if(mesh.name!=='窗楣')return;
  const geometry=mesh.geometry.clone(),p=geometry.attributes.position;
  geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  for(let i=0;i<p.count;i++){
    const y=(p.getY(i)-min.y)/(max.y-min.y);
    const z=p.getZ(i),front=-.030;
    const profile=.052+(z-front)*(z<front?1.56:.12);
    p.setXYZ(i,p.getX(i)*.987,.451+.051*y,profile);
  }
  p.needsUpdate=true;geometry.computeVertexNormals();
  geometry.computeBoundingBox();geometry.computeBoundingSphere();mesh.geometry=geometry;

  // The imported sill is an open moulding. In an upward view the red wall
  // reveal otherwise shows between its nose and the three inset uprights.
  const lining=new T.BoxGeometry(1.75,.052,.215);
  const {position,normal,uv}=lining.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const across=Math.abs(normal.getY(i))>.5?z/.215:y/.052;
    // Stay inside the ochre strip below the grey UV island in the V2Fun atlas.
    uv.setXY(i,.719+.025*across,.665+.51*x/1.75);
  }
  const soffit=new T.Mesh(lining,mesh.material);
  soffit.name='窗楣底木';soffit.position.set(0,.471,-.055);
  soffit.castShadow=true;soffit.receiveShadow=true;mesh.add(soffit);
}
