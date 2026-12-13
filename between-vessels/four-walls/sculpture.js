// All five pieces share the same floor origin. The painted face looks along +Z.
function makeSculpture(materials) {
  const rabbit = new THREE.Group();
  rabbit.name = "Geometric rabbit";
  function piece(name) {
    const part = new THREE.Group();
    part.name = name;
    rabbit.add(part);
    return part;
  }
  const red = piece("red-ear");
  const ivory = piece("ivory-ear");
  const breast = piece("head-and-paws");
  const bars = piece("black-and-yellow");
  const rump = piece("blue-and-tail");

  // Bevel inwards so the outside faces still meet at the colour boundaries.
  function solid(part, name, pigment, outline, back, front, edge) {
    const shape = new THREE.Shape(outline.map(([x,y]) => new THREE.Vector2(x,y)));
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth:front-back-2*edge, bevelThickness:edge, bevelSize:edge,
      bevelOffset:-edge, bevelSegments:3
    });
    geometry.translate(0,0,back+edge);
    const mesh = new THREE.Mesh(geometry, materials[pigment]);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    part.add(mesh);
    return mesh;
  }
  function block(part, name, pigment, left, right, bottom, top, back, front, edge=.009) {
    solid(part, name, pigment, [
      [left,bottom], [right,bottom], [right,top], [left,top]
    ], back, front, edge);
  }

  // Tall red ear on a shallow ledge; the narrow ivory bridge is set back.
  block(red, "Ear ledge", "red", -1.58,-.92, 2.045,2.084, -.38,.47, .006);
  block(red, "Tall ear", "red", -1.384,-.962, 2.084,4, -.212,.22, .012);
  block(ivory, "Ear bridge", "ivory", -.962,-.728, 3.44,3.58, -.085,.065, .012);
  block(ivory, "Short ear", "ivory", -.728,-.444, 2.205,3.608, -.235,.22, .011);

  // Continuous stepped profile from the projecting muzzle to the breast.
  solid(breast, "Muzzle and chest", "ivory", [
    [-1.45,.695], [-.66,.695], [-.66,2.205], [-.92,2.205],
    [-.92,2.045], [-1.91,2.045], [-1.91,1.605], [-1.45,1.605]
  ], -.32,.47,.009);
  solid(breast, "Forepaw", "ivory", [
    [-1.84,0], [-.66,0], [-.66,.545], [-1.45,.545],
    [-1.45,.18], [-1.84,.18]
  ], -.32,.47,.009);
  block(breast, "Recessed leg", "ivory", -1.68,-1.45, .18,1.605, -.32,.04);

  // Black spine, belt and overhanging top rail. A flush yellow inlay leaves
  // the dark return of the upright visible on the right of the ear.
  block(bars, "Upright", "black", -.66,-.444, 0,2.205, -.32,.452, .006);
  block(bars, "Upright face", "black", -.66,-.444, 0,1.66, .452,.47, .003);
  block(bars, "Yellow inlay", "yellow", -.66,-.444, 1.66,2.205, .452,.47, .004);
  block(bars, "Belt", "black", -1.45,-.66, .545,.695, -.32,.47, .005);
  block(bars, "Top rail", "black", -.444,.846, 1.24,1.423, -.32,.47, .008);

  // Two short transitions soften the ends of the sloping haunch.
  solid(rump, "Blue haunch", "blue", [
    [-.444,0], [1.69,0], [1.69,.776], [1.685,.813],
    [1.531,1.207], [1.516,1.23], [1.491,1.24], [-.444,1.24]
  ], -.47,.47,.016);
  block(rump, "Tail", "ivory", 1.69,1.91, .307,.705, -.385,.25, .012);
  return rabbit;
}
