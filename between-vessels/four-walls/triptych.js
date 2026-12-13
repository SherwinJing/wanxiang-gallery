// A single print, three independently turning panels and a miniature proof.
function makeTriptych(group, quiet) {
  const sheet = document.createElement("canvas");
  sheet.width = 1536;
  sheet.height = 512;
  const ctx = sheet.getContext("2d");
  ctx.scale(sheet.width / 1200, sheet.height / 400);
  const ink = "#171817", paper = "#fff4da", red = "#dc2a1b", blue = "#1246aa", gold = "#ffca16";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 10;
  ctx.lineJoin = "round";
  function draw(path, fill) {
    const shape = new Path2D(path);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(shape);
    }
    ctx.stroke(shape);
  }
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 1200, 400);
  draw("M-6 -6H108V76H-6Z", gold);
  draw("M108 76V163M0 163H213M619 0V115M619 46H1200M1056 46V227H1200");
  draw("M1114 -6H1206V46H1114Z", red);
  draw("M-6 349H124V406H-6Z", blue);
  draw("M124 349H1200M352 349V400M754 349V400M1056 349V400");
  draw("M754 349H911V406H754Z", gold);

  // Tail, swept ears and the two farther paws sit behind the blue silhouette.
  draw("M895 161a62 62 0 1 0 124 0a62 62 0 1 0-124 0", "#fffef5");
  draw("M242 151L321 47L377 22H444L385 107L309 160Z", red);
  draw("M287 128L449 58H574L516 114L382 166Z", red);
  draw("M287 210L97 272L74 304H183L390 253Z", "#fffef5");
  draw("M819 244L962 296H1070L1041 252H1007L926 184Z", "#fffef5");

  draw("M266 177L346 138H543L707 84H825Q922 84 952 168L962 241L895 276L674 245H605L499 292H317Z", blue);
  draw("M566 131V263M566 190H762M716 84V190");
  draw("M717 232Q727 133 827 133Q909 133 949 219L1019 304H1101L1139 349H982L809 246H747", blue);
  draw("M1019 304H1101L1139 349H994Z", gold);
  draw("M496 199L368 255L210 306L168 349H280L478 297L528 255", "#fffef5");
  draw("M210 306L168 349H280L302 306Z", gold);
  draw("M340 139L411 139L363 257L296 274Z", red);

  draw("M88 218L160 146L220 122H271L343 158L349 210L278 258H161L116 245Z", "#fffef5");
  draw("M88 218L118 188L145 218L116 245Z", ink);
  draw("M198 179a16 16 0 1 0 32 0a16 16 0 1 0-32 0", ink);
  ctx.fillStyle = "#fffef5";
  ctx.fillRect(205, 171, 9, 9);
  ctx.lineWidth = 6;
  draw("M157 219L32 209M160 232L36 247M168 245L78 275");

  const print = new THREE.CanvasTexture(sheet);
  print.colorSpace = THREE.SRGBColorSpace;
  print.anisotropy = 4;
  const art = new THREE.MeshBasicMaterial({map:print});
  const steel = new THREE.MeshStandardMaterial({color:0x1c1e20});
  const ceramic = new THREE.MeshStandardMaterial({color:0xfff5df});
  const brass = new THREE.MeshBasicMaterial({color:gold});
  function mount(x, y, z, w, h, d, material) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    part.position.set(x, y, z);
    group.add(part);
    return part;
  }
  mount(0, .072, -.04, 5.08, .144, .88, steel);
  mount(0, .163, -.04, 4.88, .038, .72, ceramic);
  for (const side of [-1,1]) {
    mount(1.87*side, .57, -.08, .11, .8, .2, steel);
    mount(1.87*side, .25, -.08, .12, .14, .21, brass);
  }
  mount(0, 1.75, -.10, 4.71, 1.66, .18, steel);
  mount(0, .56, -.10, 1.78, .76, .17, ceramic);
  mount(0, .56, .00, 1.54, .54, .04, steel);
  const proof = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .5), art);
  proof.position.set(0, .56, .022);
  group.add(proof);

  const shade = document.createElement("canvas");
  shade.width = 256;
  shade.height = 64;
  const brush = shade.getContext("2d");
  brush.scale(256,64);
  const fade = brush.createRadialGradient(.5,.5,.12,.5,.5,.5);
  fade.addColorStop(0,"rgba(48,29,19,.65)");
  fade.addColorStop(1,"rgba(48,29,19,0)");
  brush.fillStyle = fade;
  brush.fillRect(0,0,1,1);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.58,1.28),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shade), transparent:true, depthWrite:false}));
  shadow.rotation.x = -Math.PI/2;
  shadow.position.y = .006;
  group.add(shadow);

  const lamps = [];
  const targets = [0,1,2].map(i => {
    const x = (i-1)*1.53;
    const face = new THREE.PlaneGeometry(1.5,1.5);
    const uv = face.attributes.uv;
    for (let j=0; j<uv.count; j++) uv.setX(j,(i+uv.getX(j))/3);
    const panel = new THREE.Mesh(face, art);
    panel.position.set(x,1.75,.071);
    group.add(panel);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.5,1.5,.078),ceramic);
    back.position.z = -.04;
    panel.add(back);
    lamps.push(mount(x,.953,.004,.23,.028,.018,ceramic));
    return panel;
  });

  const goal = [0,0,0], angle = [0,0,0];
  const names = ["左边","中间","右边"];
  const aligned = turn => turn % 4 === 0;
  function update(dt) {
    for (let i=0; i<3; i++) {
      if (angle[i] === goal[i]) continue;
      angle[i] += (goal[i]-angle[i]) * (1-Math.exp(-18*dt));
      if (quiet || Math.abs(goal[i]-angle[i]) < .005) angle[i] = goal[i];
      const panel = targets[i];
      const a = -angle[i]*Math.PI/2;
      // Retract the edges during a turn so the corners clear the fixed frame.
      const fit = 1/(Math.abs(Math.sin(a))+Math.abs(Math.cos(a)));
      panel.rotation.z = a;
      panel.scale.set(fit, fit, 1);
      panel.position.z = .071 + (1-fit)*.42;
      lamps[i].material = aligned(angle[i]) ? brass : ceramic;
    }
  }
  function reset() {
    for (let i=0; i<3; i++) {
      goal[i] = 3-i;
      angle[i] = 0;
    }
    update(1);
  }
  function press(i) {
    if (!Number.isInteger(i) || !targets[i]) return {done:false, message:hint()};
    goal[i]++;
    update(0);
    const count = goal.filter(aligned).length;
    return {done:count===3, message:count===3 ? "蓝兔拼好了！" : "画板已对齐 " + count + " / 3"};
  }
  function hint() {
    const i = goal.findIndex(turn => !aligned(turn));
    if (i < 0) return "三块画板都已对齐。";
    return "对照下方小画，再点" + names[i] + "的画板 " + (4-goal[i]%4) + " 次。";
  }
  reset();
  return {targets, reset, press, update, hint};
}
