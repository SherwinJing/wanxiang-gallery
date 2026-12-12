// Three reductions of the same V2Fun sculpture share a single UV atlas.
function makeRabbits() {
  const coat = new THREE.TextureLoader().load("data:image/jpeg;base64," + rabbitTexture);
  coat.colorSpace = THREE.SRGBColorSpace;
  coat.flipY = false;
  coat.anisotropy = 4;
  // Preserve the scanned surface while restoring the two pigments lost in the warm light.
  const material = new THREE.MeshLambertMaterial({map:coat, flatShading:true});
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
      #include <map_fragment>
      vec3 dye = diffuseColor.rgb;
      float red = smoothstep(.34, .64, (dye.r - max(dye.g, dye.b)) / (.05 + dye.r));
      float blue = smoothstep(.28, .57, (dye.b - max(dye.r, dye.g)) / (.05 + dye.b));
      diffuseColor.rgb = dye + red * vec3(.77,.012,.002) + blue * vec3(0.,.024,.52);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(.16,.25,.32);
    `);
  };
  const ink = new THREE.MeshBasicMaterial();
  const batches = rabbitModels.map((model, i) => {
    const geometry = assetGeometry(model);
    geometry.translate(0, -.5, 0);
    geometry.scale(...model.size);
    const mesh = new THREE.InstancedMesh(geometry, material, [16, 256, 4096][i]);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  const shadow = contact(0, 7.8, 3.6, 1.2, .75);
  const transform = new THREE.Object3D();
  const start = new THREE.Vector3(), end = new THREE.Vector3();
  const {lerp, smoothstep} = THREE.MathUtils;
  const size = [2.24, 1.53, 1.18, .84, .59, .37, .21];
  const ivory = new THREE.Color(0xffffff);
  const colors = [];
  let active;
  const origin = new THREE.Vector2();

  // Pick the projected centre nearest the tap, even when a distant rabbit is only a few pixels tall.
  function pick(camera, x, y) {
    const n = Math.sqrt(active.count);
    let distance = Infinity;
    for (let i = 0; i < active.count; i++) {
      active.getMatrixAt(i, transform.matrix);
      start.setFromMatrixPosition(transform.matrix).project(camera);
      if (start.z > 1 || start.z < -1) continue;
      const d = Math.hypot((start.x+1)*innerWidth/2-x, (1-start.y)*innerHeight/2-y);
      if (d < distance) {
        distance = d;
        origin.set(i % n, Math.floor(i / n));
      }
    }
  }

  // One grid cell spawns four children. Its row and column are their common origin.
  function position(p, level, col, row, t) {
    if (!level) {
      const beat = Math.max(0, Math.sin(t * 3.2));
      return p.set(0, size[0] / 2 + .18 * beat ** 4, 7.8);
    }
    const n = 2 ** level;
    const side = col < n / 2 ? -1 : 1;
    const u = Math.abs(col + .5 - n / 2) / (n / 2);
    const v = row / (n - 1);
    const wave = Math.sin(t * 2.2 + u * 4 - v * 5 + side);
    // Two banks fan into the air, leaving an aisle to the centre of the glass rack.
    const x = 1.02 + u * (1.45 + level * 1.36) + .4 * v + .16 * wave;
    const y = size[level] * .53 + v * (level * 1.5 + .63) + (.5 + .5 * wave) * .31;
    const z = 7.7 - 2.3 * v + .84 * Math.sin(5 * u + v * 4 + t * .56);
    return p.set(side * x, y, z);
  }

  function samplePainting() {
    const swatch = document.createElement("canvas");
    swatch.width = swatch.height = 64;
    const ctx = swatch.getContext("2d");
    ctx.drawImage(artMap.image, 100, 92, 1038, 1027, 0, 0, 64, 64);
    const rgba = ctx.getImageData(0, 0, 64, 64).data;
    for (let i = 0; i < 4096; i++) {
      const j = ((63 - (i >> 6)) * 64 + i % 64) * 4;
      colors.push(new THREE.Color().setRGB(rgba[j]/255, rgba[j+1]/255, rgba[j+2]/255, THREE.SRGBColorSpace));
    }
  }

  function draw(level, progress, time, fold, finish, quiet) {
    const n = 2 ** level;
    const t = quiet ? 0 : time;
    const mesh = batches[level < 3 ? 0 : level < 5 ? 1 : 2];
    if (active !== mesh) {
      if (active) active.visible = false;
      active = mesh;
    }
    shadow.visible = !level;
    shadow.material.opacity = .77 - .25 * Math.max(0, Math.sin(t * 3.2));
    mesh.visible = finish < 1;
    mesh.count = n * n;
    if (!mesh.visible) return;
    const printing = fold > .69;
    if (printing && !colors.length) samplePainting();
    if (printing !== (mesh.material === ink)) {
      mesh.material = printing ? ink : material;
      for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, printing ? colors[i] : ivory);
      mesh.instanceColor.needsUpdate = true;
    }
    for (let i = 0; i < mesh.count; i++) {
      const col = i % n, row = Math.floor(i / n);
      position(end, level, col, row, t);
      let height = size[level];
      let angle = !level ? .18 + .12 * Math.sin(t * 1.6) : Math.sign(end.x) * .27 + .18 * Math.sin(t + row);
      let tilt = 0;
      if (level && progress < 1) {
        const distance = Math.hypot((row >> 1) - origin.y, (col >> 1) - origin.x);
        const delay = quiet ? 0 : .57 * distance / n;
        const part = smoothstep(progress, delay, .61 + delay);
        const jump = quiet ? 0 : Math.sin(part * Math.PI);
        position(start, level-1, col >> 1, row >> 1, t);
        end.lerpVectors(start, end, part);
        end.y += jump * (.9 + (row & 1) * .95);
        const original = !(col & 1) && !(row & 1);
        height = lerp(original ? size[level-1] : .0001, height, Math.min(1, part * 2.2));
        angle += jump * (col & 1 ? -.9 : .9);
        tilt = jump * (row & 1 ? .38 : -.38);
      }
      if (fold > 0) {
        // At eyeHeight the last 64 x 64 rabbits project onto the exact painting bounds.
        const k = (col + row) / 126;
        const f = smoothstep(fold, k * .085, .915 + k * .085);
        // Compress the banks in front of the rack before crossing its front posts.
        const gather = smoothstep(f, 0, .51);
        const slide = smoothstep(f, .48, 1);
        start.set(((col + .5) / 64 - .5) * 2.46, eyeHeight + 1, ((row + .5) / 64 - .5) * 2.44);
        end.x = lerp(end.x, start.x * 1.8 + .46 * Math.sign(end.x), gather);
        end.y = lerp(end.y, 2.19 + .62 * row / 63, gather);
        end.z = lerp(end.z, 4.7 + start.z * .42, gather);
        end.lerp(start, slide);
        height = lerp(height, .036, gather * .76 + slide * .24) * (1 - smoothstep(finish, k * .49, .51 + k * .49));
        angle *= 1 - f;
        tilt = f * Math.PI / 2;
      }
      transform.position.copy(end);
      transform.rotation.set(tilt, angle, 0, "YXZ");
      transform.scale.setScalar(Math.max(.00001, height));
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {draw, pick};
}
