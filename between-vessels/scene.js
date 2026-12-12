"use strict";

(() => {
  // Safe spawn positions and landmarks. Collision uses the rendered triangles.
  const platforms = [
    { name: "翘边浅陶盘", x: 0, y: 0.20, z: 1.1, rx: 3.7, rz: 3.25, gravity: 1 },
    { name: "悬空半杯", x: -0.2, y: 1.24, z: -4.9, rx: 2.65, rz: 2.03, gravity: 1 },
    { name: "巨型壶柄", x: 1.9, y: 2.46, z: -10.25, rx: 2.85, rz: 2.14, gravity: 1 },
    { name: "粉色浮片", x: 3.3, y: 3.62, z: -15.6, rx: 2.30, rz: 1.88, gravity: 1 },
    { name: "倒悬罐底", x: 3.6, y: 8.30, z: -16.55, rx: 3.65, rz: 3.25, gravity: -1 },
    { name: "摆渡陶盘", x: 3.25, y: 8.65, z: -24.1, rx: 1.78, rz: 1.48, gravity: -1,
      motion: { axis: "z", amplitude: 2.58, period: 6.4 } },
    { name: "回转陶环", x: 1.1, y: 8.10, z: -31.3, rx: 3.05, rz: 2.55, gravity: -1 },
    { name: "接坠陶台", x: 1.1, y: 3.35, z: -31.3, rx: 3.15, rz: 2.55, gravity: 1 },
    { name: "横移石板", x: -.65, y: 4.44, z: -36.4, rx: 1.68, rz: 1.38, gravity: 1,
      motion: { axis: "x", amplitude: 2.10, period: 4.8 } },
    // The last foothold is the near edge of the rolled glass, below the slab.
    { name: "瓶口", x: -.45, y: 1.35, z: -39.97, rx: .16, rz: .16, gravity: 1 }
  ];
  const seals = [
    { x: .92, y: 1.84, z: -5.04, radius: 1.34, index: 1, name: "半杯陶印" },
    { x: 1.1, y: 7.44, z: -31.3, radius: 1.63, index: 6, name: "倒悬陶印" }
  ];
  const exit = { x: -.45, y: platforms[9].y, z: -41.25, radius: 1.06, depth: 4.0 };

  function poseAt(index, time = 0) {
    const platform = platforms[index];
    const motion = platform.motion;
    if (!motion) return platform;
    return { ...platform, [motion.axis]: platform[motion.axis] + motion.amplitude * Math.cos(time * 2 * Math.PI / motion.period) };
  }

  function offsetsAt(time) {
    return platforms.map((base, i) => {
      if (!base.motion) return null;
      const p = poseAt(i, time);
      return [p.x - base.x, p.y - base.y, p.z - base.z];
    });
  }

  const hex = (value) => [value >> 16 & 255, value >> 8 & 255, value & 255].map((c) => c / 255);
  const normalize = (v) => {
    const length = Math.hypot(...v) || 1;
    return v.map((n) => n / length);
  };
  const dot = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];

  function mesh(color, light = 0) {
    return { vertices: [], color: hex(color), light };
  }

  function quad(target, a, b, c, d) {
    target.vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
  }

  function lathe([x, y, z], profile, depth, color, sides = 88, irregularity = 0) {
    const shape = mesh(color);
    const rows = profile.map(([radius, height], row) => {
      const previous = profile[Math.max(row - 1, 0)];
      const next = profile[Math.min(row + 1, profile.length - 1)];
      const dr = next[0] - previous[0];
      const dy = next[1] - previous[1];
      return Array.from({ length: sides + 1 }, (_, index) => {
        const a = index * 2 * Math.PI / sides;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const variation = 1 + irregularity * (.52 * Math.cos(a * 5) + .36 * Math.sin(a * 3));
        return [
          x + c * radius * variation, y + height, z + s * radius * depth * variation,
          ...normalize([dy * c, -dr, dy * s / depth])
        ];
      });
    });
    for (let row = 1; row < rows.length; row++) {
      for (let j = 0; j < sides; j++) {
        quad(shape, rows[row - 1][j], rows[row - 1][j + 1], rows[row][j + 1], rows[row][j]);
      }
    }
    return shape;
  }

  function band(x, y, z, rx, rz, sign, color, width = .025, segments = 72, gap = 1) {
    const target = mesh(color, .72);
    function point(a, inner) {
      return [x + Math.cos(a) * (rx - inner), y, z + Math.sin(a) * (rz - inner), 0, sign, 0];
    }
    for (let i = 0; i < segments; i++) {
      const a = i * Math.PI * 2 / segments;
      const b = (i + gap) * Math.PI * 2 / segments;
      quad(target, point(a, 0), point(b, 0), point(b, width), point(a, width));
    }
    return target;
  }

  function skyDome() {
    const profile = Array.from({ length: 19 }, (_, i) => {
      const angle = Math.PI * (i / 18 - .5);
      return [86 * Math.cos(angle), 86 * Math.sin(angle)];
    });
    return lathe([0, 0, 0], profile, 1, 0xffffff, 42);
  }

  function finalBottle() {
    // One continuous surface from the foot up the shoulder, around the lip
    // and down the inside of the neck. Nothing bridges the open throat.
    const throat = exit.radius;
    const profile = [
      [0,-14],[3.86,-14],[4.08,-13.91],[4.28,-13.65],[4.52,-9.22],
      [4.54,-7.32],[4.50,-6.90],[4.31,-6.45],[3.94,-6.10],[3.19,-5.72],
      [2.26,-5.44],[1.56,-5.08],[1.30,-4.73],[1.22,-4.24],[1.19,-1.08],
      [1.20,-.60],[1.23,-.49],[1.37,-.45],[1.46,-.40],[1.49,-.30],
      [1.49,-.17],[1.46,-.065],[1.39,-.012],[1.33,0],[1.19,0],
      [throat+.04,-.025],[throat,-.10],[throat,-.42],[throat,-4.46],
      [1.16,-4.95],[1.50,-5.31],[2.35,-5.74],[3.78,-6.29],[4.02,-7.10],
      [3.46,-13.21],[0,-13.21]
    ];
    const vessel = lathe([exit.x,exit.y,exit.z], profile, 1, 0x919297, 112, .006);
    vessel.support = 9;
    vessel.portalKind = 1;
    return vessel;
  }

  function vortexMesh() {
    const r = exit.radius;
    // A funnel and a recessed second layer so the light extends down the throat.
    const profile = [[r+.015,.004],[r*.95,.04],[r*.88,.01],[r*.78,-.025],
      [r*.62,-.09],[r*.47,-.20],[r*.32,-.44],[r*.23,-.82],
      [r*.17,-1.33],[r*.13,-1.91],[r*.09,-3.10],[0,-4.5]];
    return lathe([exit.x,exit.y,exit.z],profile,1,0xffffff,112);
  }

  function spiralWisps() {
    const shape = mesh(0xfffaff,1);
    for (let i=0; i<5; i++) {
      let a,b;
      for (let k=0; k<=72; k++) {
        const t = k/72;
        const theta = i * 2.40 + (4.9 + (i%3)*.7)*t;
        const r = 1.04 - .69*t + .095*Math.sin(4*t+i);
        const h = .012 + (1-t)**1.8 * (.24 + .135*(i%4));
        const width = (.016 + .009*(i%3)) * Math.sin(Math.PI*t);
        const point = d => [(r+d)*Math.cos(theta),h+d*.79,(r+d)*Math.sin(theta),0,1,0];
        const c = point(width), d = point(-width);
        if(k) quad(shape,a,b,d,c);
        a=c; b=d;
      }
    }
    return shape;
  }

  function footPlate(index, height, color, irregularity = .012) {
    const p = platforms[index];
    const radius = p.rx * 1.045;
    const outline = [
      [0, -height], [.72 * radius, -height], [.91 * radius, -.79 * height],
      [radius, -.26 * height], [radius, -.06 * height], [.96 * radius, 0], [0, 0]
    ];
    const profile = p.gravity > 0 ? outline : outline.map(([r, y]) => [r, -y]).reverse();
    const shape = lathe([p.x, p.y, p.z], profile, p.rz / p.rx, color, 68, irregularity);
    shape.support = index;
    shape.anchor = p.motion ? index : null;
    return shape;
  }

  function pottery() {
    const lid = platforms[4];
    const scene = [
      footPlate(0, .21, 0xcda985),
      footPlate(1, .18, 0xc5977d),
      footPlate(2, .58, 0xa36f76),
      footPlate(4, .24, 0xbe9f84),
      footPlate(5, .21, 0x939b9e),
      footPlate(6, .26, 0xaf8c9e),
      footPlate(7, .12, 0xb9a18f),
      finalBottle(),
      band(platforms[6].x, platforms[6].y - .023, platforms[6].z, 1.22, 1.13, -1, 0xd9bdf1, .071, 32, .73),
      band(lid.x, lid.y - .024, lid.z, .96, .90, -1, 0xffd3ae, .044, 42, .83)
    ];
    const ferry = platforms[5];
    const rim = band(ferry.x, ferry.y - .013, ferry.z,
      ferry.rx * .86, ferry.rz * .86, -1, 0xf4d2a1, .045, 28, .62);
    rim.anchor = 5;
    scene.push(rim);
    return scene;
  }

  function createView(yaw, pitch, roll, eye) {
    const forward = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
    const right = normalize(cross(forward, [0, 1, 0]));
    const up = cross(right, forward);
    const c = Math.cos(roll);
    const s = Math.sin(roll);
    const r = right.map((n, i) => n * c + up[i] * s);
    const u = up.map((n, i) => n * c - right[i] * s);
    const b = forward.map((n) => -n);
    return new Float32Array([
      r[0], u[0], b[0], 0,
      r[1], u[1], b[1], 0,
      r[2], u[2], b[2], 0,
      -dot(r, eye), -dot(u, eye), -dot(b, eye), 1
    ]);
  }

  function createProjection(aspect, fov) {
    const near = .075;
    const far = 108;
    const scale = 1 / Math.tan(fov / 2);
    return new Float32Array([
      scale / aspect, 0, 0, 0,
      0, scale, 0, 0,
      0, 0, (far + near) / (near - far), -1,
      0, 0, 2 * far * near / (near - far), 0
    ]);
  }

  function renderer(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: true });
    if (!gl) throw new Error("WebGL 2 unavailable");
    const outline = window.createOutlinePass(gl);
    const vertex = `#version 300 es
      in vec3 aPosition;
      in vec3 aNormal;
      in vec2 aTexCoord;
      in vec3 aRawClay;
      uniform bool uHare;
      uniform mat4 uProjection;
      uniform mat4 uView;
      uniform vec3 uOffset;
      uniform vec3 uScale;
      uniform vec2 uTurn;
      out vec3 vPosition;
      out vec3 vNormal;
      out vec2 vTexCoord;
      out vec3 vLocal;
      vec3 rotateY(vec3 point) {
        return vec3(uTurn.x * point.x + uTurn.y * point.z, point.y,
          -uTurn.y * point.x + uTurn.x * point.z);
      }
      void main() {
        vPosition = rotateY(aPosition * uScale) + uOffset;
        vNormal = rotateY(aNormal / uScale);
        vTexCoord = aTexCoord;
        vec4 viewPosition = uView * vec4(vPosition, 1.0);
        vLocal = uHare ? aRawClay : aPosition * uScale;
        gl_Position = uProjection * viewPosition;
      }`;
    const fragment = `#version 300 es
      precision highp float;
      uniform vec3 uColor;
      uniform float uLight;
      uniform bool uTextured;
      uniform bool uSky;
      uniform vec3 uEye;
      uniform vec3 uInlay;
      uniform int uPortal;
      uniform bool uHare;
      uniform float uTime;
      uniform sampler2D uAlbedo;
      uniform sampler2D uCanvas;
      uniform sampler2D uPainting;
      in vec3 vPosition;
      in vec3 vNormal;
      in vec2 vTexCoord;
      in vec3 vLocal;
      out vec4 outColor;
      float hash(vec3 p) {
        p = fract(p * .3183099 + vec3(.11,.37,.73));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float grainNoise(vec2 p) {
        vec2 cell = floor(p);
        vec2 t = smoothstep(vec2(0.), vec2(1.), fract(p));
        float row0 = mix(hash(vec3(cell, 0.)), hash(vec3(cell + vec2(1., 0.), 0.)), t.x);
        float row1 = mix(hash(vec3(cell + vec2(0., 1.), 0.)), hash(vec3(cell + 1., 0.)), t.x);
        return mix(row0, row1, t.y);
      }
      vec3 atmosphere(vec3 ray) {
        float y = ray.y;
        float light = max(0., dot(ray, normalize(vec3(-.18, .21, -1.))));
        vec3 low = vec3(.46, .385, .464);
        vec3 haze = vec3(.86, .724, .655);
        vec3 high = vec3(.536, .51, .607);
        vec3 sky = mix(low, haze, smoothstep(-.87, .06, y));
        sky = mix(sky, high, smoothstep(.04, .91, y));
        return sky + vec3(.146, .113, .069) * pow(light, 18.);
      }
      float pigment(vec2 uv) {
        vec3 paint = texture(uCanvas, uv).rgb;
        return dot(paint, vec3(.30, .54, .16)) - .745;
      }
      // Blend the brush texture along all three axes so it wraps around the pottery.
      float brushwork(vec3 n) {
        vec3 w = pow(abs(n), vec3(3.));
        w /= max(.001, dot(w, vec3(1.)));
        vec3 q = vLocal * .156;
        return dot(w, vec3(pigment(q.zy), pigment(q.xz), pigment(q.xy)));
      }
      float seam(vec2 p, vec2 a, vec2 b) {
        vec2 axis = b - a;
        return length(p - a - axis * clamp(dot(p - a, axis) / dot(axis, axis), 0., 1.));
      }
      vec3 hareGlaze(vec3 base, vec3 p, float brush) {
        // The two spouts have unequal, tilted lips. Follow their original cut.
        float tall = 1. - step(-.305 + .23*(p.y-.62), p.x);
        float lip = mix(.682 + .064*(p.x+.20), .834 + .32*(p.x+.35), tall) - p.y + .035*brush;
        float ear = min(max(0., lip-.019), abs(lip-.060+.006*sin(30.*p.z))*2.8);
        float eyeSide = step(0.,p.z);
        vec2 eyePos = mix(vec2(-.686,.269), vec2(-.693,.263), eyeSide);
        vec2 eyeUV = p.xy - eyePos;
        float eye = length(vec2(eyeUV.x*.56, eyeUV.y-eyeUV.x*.32));

        // A brushed cobalt repair travels around both flanks and forks below
        // the shoulder. Break up the edge in clay space so it stays attached.
        vec2 q = p.xy;
        q.y += .022*brush + .005*sin(93.*p.x + 28.*p.z) + .003*sin(152.*p.x);
        q.x += .008*sin(56.*p.y + 14.*p.z);
        float split = min(seam(q,vec2(-.116,.126),vec2(.053,-.156)),
                          seam(q,vec2(.053,-.156),vec2(.112,-.136)));
        split = min(split,seam(q,vec2(.112,-.136),vec2(.263,-.331)));
        split = min(split,seam(q,vec2(.263,-.331),vec2(.388,-.291)));
        split = min(split,seam(q,vec2(.388,-.291),vec2(.412,-.322)));
        split = min(split,seam(q,vec2(.412,-.322),vec2(.71,-.208)));
        float fork = min(seam(q,vec2(.263,-.331),vec2(.214,-.462)),
                         seam(q,vec2(.214,-.462),vec2(.269,-.516)));
        fork = min(fork,seam(q,vec2(.269,-.516),vec2(.195,-.727)));
        fork = min(fork,seam(q,vec2(.114,-.136),vec2(.222,-.113)));
        fork = min(fork,seam(q,vec2(.222,-.113),vec2(.328,.112)));
        float crack = min(split, fork*(1.87 + 1.66*smoothstep(.5,.72,-p.y)));
        float distanceToLight = min(min(ear, eye), crack);
        float pixel = min(.028, .5*length(fwidth(p)));
        float wave = .5 + .5*cos(4.9*p.y - 5.8*p.x + 2.75*uTime);
        float pulse = wave*wave*wave;
        float cobalt = 1.-smoothstep(.006,.026 + .46*pixel,distanceToLight);
        float bright = 1.-smoothstep(.001,.008+.55*pixel,distanceToLight);
        float light = exp(-distanceToLight * 19.);
        vec3 enamel = mix(vec3(.11,.37,.81), vec3(.15,.63,1.), pulse);
        base = mix(base, enamel, cobalt*.94);
        base += vec3(.0,.17,.49)*light*(.76 + .38*pulse);
        return mix(base, vec3(.63,.94,1.) + .27*brush, bright*(.57 + .37*pulse));
      }
      void main() {
        vec3 ray = normalize(vPosition - uEye);
        vec3 sky = atmosphere(ray);
        if (uSky) {
          // The supplied painting wraps around the far horizon, behind the 3D pieces.
          vec2 coord = vec2(.49 + atan(ray.x, -ray.z) / 3.141593, .495 - asin(ray.y) * .65);
          vec3 distant = texture(uPainting, coord).rgb;
          float brush = pigment(coord * vec2(2.1, 1.42)) * .54;
          float paper = hash(vec3(floor(gl_FragCoord.xy), 1.)) - .5;
          float horizon = 1. - smoothstep(.53, .94, abs(ray.y));
          outColor = vec4(mix(sky, distant, horizon * .41) + brush + .033 * paper, 1.);
          return;
        }
        vec3 n = normalize(vNormal);
        float key = max(dot(n, normalize(vec3(-.64, .85, -.05))), 0.0);
        float fill = max(dot(n, normalize(vec3(.55, -.15, -.60))), 0.0);
        float surface = .66 + .38 * key + .09 * fill;
        float grain = hash(vec3(floor(gl_FragCoord.xy), 1.)) - .5;
        vec2 clayUV = vec2(vLocal.x + vLocal.z * .5, vLocal.z - vLocal.y * .9);
        float mottling = grainNoise(clayUV * vec2(1.2, 2.8)) - .5;
        float brush = brushwork(n);
        float stroke = .04 * grain + .052 * mottling + .78 * brush;
        vec3 colorMap = texture(uAlbedo, vTexCoord).rgb;
        vec3 clay = uTextured
          ? colorMap * (.78 + .31 * key + .10 * fill) + vec3(.043, .026, .041) * (1.0 - key)
          : uColor * surface + vec3(.126, .095, .111) * (1.0 - key);
        clay += stroke * vec3(1., .89, .84) + vec3(.029, .019, .009);
        float rim = pow(clamp(1. - abs(dot(n, ray)), 0., 1.), 3.);
        clay += vec3(1., .78, .63) * (.035 * rim + .075 * rim * key);
        vec3 shaded = mix(clay, uColor, uLight);
        if (uHare) {
          vec3 raw = colorMap * (.71 + .38 * key + .15 * fill);
          vec3 edge = vec3(1., .73, .44) * (.04 + .29 * rim);
          shaded = mix(raw, clay, .45) + edge + .24 * brush;
          shaded = hareGlaze(shaded, vLocal, brush);
        }
        if (uInlay.z > 0.) {
          vec2 point = (vPosition.xz - uInlay.xy) / uInlay.z;
          float angle = atan(point.y, point.x);
          float r = length(point);
          float arc = smoothstep(.15, .3, sin(angle * 20.));
          float outer = 1. - smoothstep(.015, .033, abs(r - 1.));
          float inner = 1. - smoothstep(.005, .019, abs(r - .82));
          float glyph = smoothstep(.10, .85, n.y) * (outer * arc + inner * .67);
          shaded = mix(shaded, vec3(1., .855, .615), glyph);
        }
        if (uPortal != 0) {
          vec3 p = vPosition - vec3(${exit.x}, ${exit.y}, ${exit.z});
          float r = length(p.xz);
          float a = atan(p.z,p.x);
          float u = r / ${exit.radius};
          float pulse = .5 + .5 * sin(uTime * 3.);
          if (uPortal == 2) {
            // Rotating white brush strokes gather around the deep, luminous core.
            float flow = 2. * a + 12.6 * pow(u, .78) + 2.8 * uTime + 1.2*p.y;
            flow += .24*sin(3.*a + u*7. + uTime*1.3) + .65*brush;
            float arm = .5 + .5*cos(flow);
            float streak = pow(.5 + .5*cos(flow*3. + 1.1*u + .24*sin(5.*a)), 11.);
            float threads = pow(.5+.5*sin(7.*flow - 4.5*uTime + 3.*brush), 6.);
            float froth = pow(arm,2.8) + .5*streak + .24*threads + .20*brush;
            vec3 under = mix(vec3(.16,.26,.415),vec3(.54,.64,.74),arm);
            under = mix(under,vec3(.94,.76,.72),.32*u*u);
            float glow = 1. - smoothstep(.12,.5,u);
            float fringe = 1. - smoothstep(.01,.08,abs(u-.97));
            vec3 white = vec3(1.,.995,.981);
            vec3 spiral = mix(under,white,clamp(froth + glow + fringe*.75,0.,1.));
            spiral += vec3(.11,.14,.17) * (pulse*.74 + glow) + .035*grain;
            outColor = vec4(spiral,1.);
            return;
          }
          if (uPortal == 3) {
            float fleck = smoothstep(.05,.84,.6+.45*sin(2.*a + 5.*p.y + uTime*4.)+brush);
            float falloff = (1.-smoothstep(.12,1.45,p.y)) * (.16+.50*fleck);
            outColor = vec4(.83,.95,1.,falloff);
            return;
          }
          if (uPortal == 4) {
            float seal = 1.-smoothstep(.012,.026,abs(u-.82));
            vec2 q = vec2(abs(p.x)-.28,p.z);
            float diamond = 1.-smoothstep(.015,.035,abs(abs(q.x)*1.4+abs(q.y)-.29));
            shaded = mix(shaded,vec3(.93,.77,.58),max(seal,diamond));
          } else {
            float wobble = .009*sin(7.*a)+.004*cos(13.*a)+brush*.032;
            float ring = r + wobble;
            float lip = smoothstep(-.25,0.,p.y);
            float rimLine = min(abs(ring-1.18),abs(ring-1.38));
            float pen = 1.-smoothstep(.007,.023,rimLine);
            float ink = 1.-smoothstep(.013,.025,abs(ring-1.25));
            float dash = (1.-smoothstep(.009,.022,abs(ring-1.31))) * smoothstep(.11,.5,sin(a*48.));
            float flute = min(abs(p.y+.33),abs(p.y+.69));
            float outside = smoothstep(1.10,1.16,r);
            float stripe = 1.-smoothstep(.07,.105,abs(p.y+.23));
            shaded = mix(shaded,vec3(.30,.335,.42)+stroke, stripe*outside*.88);
            shaded += outside * .077 * cos(a*12.+.14*p.y) * smoothstep(.5,1.5,-p.y);
            shaded = mix(shaded,vec3(.29,.295,.37)+stroke,lip*ink*.84);
            shaded = mix(shaded,vec3(.95,.78,.55)+brush,
              max(lip*max(pen,dash),.77*(1.-smoothstep(.012,.044,flute))));
            if (uPortal == 5) {
              float shine = exp(-5.5*max(0.,r-1.03)) * smoothstep(-.53,-.07,p.y);
              shaded = mix(shaded,vec3(.81,.91,1.),.44*shine);
              shaded += shine*(.20+.13*pulse)*vec3(.86,.93,1.);
              float shaft = .5 + .5*cos(a*3. + p.y*4. + uTime*4.3);
              float tube = (1.-smoothstep(-.46,-.04,p.y)) * (1.-outside);
              vec3 stream = mix(vec3(.17,.24,.37),vec3(.85,.94,1.),pow(shaft,2.2));
              shaded = mix(shaded,stream+.65*brush+.045*grain,tube);
            }
          }
        }
        float fog = smoothstep(4., 39., length(vPosition - uEye));
        outColor = vec4(mix(shaded, sky, fog * (uHare ? .32 : .95)), 1.0);
      }`;

    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    }

    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const position = gl.getAttribLocation(program, "aPosition");
    const normal = gl.getAttribLocation(program, "aNormal");
    const texCoord = gl.getAttribLocation(program, "aTexCoord");
    const uniforms = Object.fromEntries(
      ["Projection", "View", "Color", "Light", "Offset", "Scale", "Turn", "Textured", "Albedo",
        "Sky", "Eye", "Canvas", "Painting", "Inlay", "Portal", "Time", "Hare"].map((key) =>
      [key, gl.getUniformLocation(program, "u" + key)]));

    function upload(model, indices = null) {
      const array = gl.createVertexArray();
      gl.bindVertexArray(array);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(model.vertices), gl.STATIC_DRAW);
      const stride = indices ? 32 : 24;
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(normal);
      gl.vertexAttribPointer(normal, 3, gl.FLOAT, false, stride, 12);
      if (indices) {
        gl.enableVertexAttribArray(texCoord);
        gl.vertexAttribPointer(texCoord, 2, gl.FLOAT, false, stride, 24);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      }
      return {
        array, buffer, indexed: !!indices, count: indices?.length ?? model.vertices.length / 6,
        color: model.color, light: model.light, anchor: model.anchor, portalKind: model.portalKind
      };
    }

    function unpack(base64, ArrayType) {
      const string = atob(base64);
      const bytes = Uint8Array.from(string, (character) => character.charCodeAt(0));
      return new ArrayType(bytes.buffer);
    }

    function modelTexture(source, wrap = gl.REPEAT, ready) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
        new Uint8Array([192, 171, 158, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (source) {
        const image = new Image();
        image.addEventListener("load", () => {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
          gl.generateMipmap(gl.TEXTURE_2D);
          if (ready) ready();
        }, { once: true });
        image.src = source;
      }
      return texture;
    }

    const solids = new window.SolidWorld();
    const world = pottery().map((model) => {
      if (model.support != null) {
        solids.add(model.vertices, null, 6, { id: model.support, anchor: model.anchor });
      }
      return upload(model);
    });
    const sky = upload(skyDome());
    const assets = window.BOTTLE_ASSETS;
    if (!assets || !window.RABBIT_ASSET) throw new Error("Missing geometry pack");
    const meshes = new Map();
    const neutralTexture = modelTexture();

    let coatReady = false;
    function assetGeometry(asset) {
      const key = asset.source;
      if (!meshes.has(key)) {
        const vertices = unpack(asset.v, Float32Array);
        const indices = unpack(asset.i, Uint16Array);
        const drawData = upload({ vertices, color: [1, 1, 1], light: 0 }, indices);
        drawData.texture = modelTexture(asset.texture, gl.REPEAT, asset === window.RABBIT_ASSET
          ? () => { coatReady = true; } : null);
        meshes.set(key, { drawData, vertices, indices });
      }
      return meshes.get(key);
    }

    const rabbit = assetGeometry(window.RABBIT_ASSET);
    // Only this VAO needs the rest pose. The main buffer is bent every frame.
    const rawClay = gl.getAttribLocation(program, "aRawClay");
    gl.bindVertexArray(rabbit.drawData.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, rabbit.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(rawClay);
    gl.vertexAttribPointer(rawClay, 3, gl.FLOAT, false, 32, 0);
    gl.bindVertexArray(null);
    function place(id, at, size, { yaw = 0, flipped = false, align = "bottom", support = null } = {}) {
      const asset = assets[id];
      if (!asset) throw new Error("Missing model " + id);
      const [min, max] = asset.bounds;
      const center = min.map((value, index) => (value + max[index]) / 2);
      const scale = size.map((value, index) => value / Math.max(.001, max[index] - min[index]));
      if (flipped) {
        scale[1] *= -1;
        scale[2] *= -1;
      }
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
      const y = align === "center" ? center[1] : align === "top" ? (flipped ? min[1] : max[1]) : (flipped ? max[1] : min[1]);
      const cx = center[0] * scale[0];
      const cz = center[2] * scale[2];
      const { drawData, vertices, indices } = assetGeometry(asset);
      const transform = {
        id: support ?? id, anchor: platforms[support]?.motion ? support : null, scale, turn: [c, s],
        offset: [at[0] - c * cx - s * cz, at[1] - y * scale[1], at[2] + s * cx - c * cz]
      };
      solids.add(vertices, indices, 8, transform);
      const centerY = at[1] + (center[1] - y) * scale[1];
      const bounds = [at[0], centerY, at[2], Math.hypot(...size) / 2];
      world.push({ ...drawData, ...transform, bounds });
    }

    // The inlaid landing surfaces follow the same anchors as the imported pottery.
    const top = { align: "top" };
    place("m10", [0, .30, 1.1], [7.95, 1.92, 7.1], { ...top, support: 0 });
    place("m05", [.58, -.33, -4.9], [9.42, 3.21, 4.56], { support: 1 });
    place("m07", [7.67, -6.53, -10.32], [17.25, 13.83, 8.68], { support: 2 });
    place("m06", [3.29, 3.76, -15.6], [5.3, .53, 4.08], { ...top, support: 3 });
    place("m09", [3.6, 8.41, -16.55], [9.55, 10.5, 7.75], { support: 4 });
    place("m10", [3.25, 8.74, -24.1], [3.86, .99, 3.19], { support: 5 });
    place("m10", [1.1, 8.2, -31.3], [6.46, 1.78, 5.59], { support: 6 });
    place("m09", [1.1, 3.39, -31.3], [6.54, 7.15, 5.5], { ...top, support: 7 });
    place("m06", [-.65, 4.59, -36.4], [3.88, .53, 3.09], { ...top, support: 8 });

    // Complementary faces over the approach and below the inverted crossing.
    place("m10", [0, 6.75, 1.2], [8.1, 2.1, 7.6]);
    place("m06", [-.36, 6.56, -4.76], [5.85, .57, 4.45], { yaw: .13 });
    place("m10", [1.84, 7.58, -10.25], [5.86, 1.64, 4.93]);
    place("m06", [1.1, 1.12, -22.27], [4.16, .61, 3.15], { yaw: -.16 });
    place("m06", [4.03, 1.57, -26.14], [3.58, .53, 2.67], { yaw: .28 });
    place("m06", [-.65, 10.23, -36.17], [7.62, .62, 2.85], { yaw: -.03 });
    place("m10", [-.6, 10.58, -40.2], [7.31, 2.12, 6.04]);

    // Giant vessels frame the approach, the inverted crossing and the exit.
    place("m08", [-9.6, -7.6, -7.74], [11.7, 18.15, 6.39], { yaw: .42 });
    place("m09", [-7.9, -8.8, -19.7], [10.75, 12.5, 10.72], { yaw: -.3 });
    place("m01", [13.5, -1.65, -23.4], [13.1, 8.1, 6.62], { yaw: -.57 });
    place("m03", [-4.15, 1.1, -24.95], [5.8, 10.4, 1.98], { yaw: .45, flipped: true });
    place("m02", [10.8, 1.98, -32.8], [7.7, 11.3, 3.6], { yaw: -.76, flipped: true });
    place("m12", [-10.6, -4.8, -36.14], [13.9, 8.58, 6.95], { yaw: 2.76 });
    place("m11", [8.32, -4.12, -43.4], [10.2, 15.76, 5.61], { yaw: -.72 });
    place("m04", [-.45, 1.15, -50.18], [7.88, 9.8, 2.27], { yaw: -.09 });
    place("m02", [-8.81, -2.69, -49.66], [8.9, 13.03, 4.13], { yaw: .7 });
    place("m01", [8.1, -6.6, 6.84], [16.1, 9.94, 8.1], { yaw: Math.PI });
    place("m04", [-6.78, -2.81, 10.41], [9.03, 11.6, 3.07], { yaw: -.6 });

    const deformed = new Float32Array(rabbit.vertices);
    const sparkle = upload(lathe([0,0,0], [[0,-1],[.13,-.2],[.52,0],[.13,.2],[0,1]], 1, 0xffe2a9, 5));
    sparkle.light = .98;
    const goldDust = sparkle.color, blueDust = hex(0x8edcff);
    let rabbitCollider = null;
    let lastContactTime = -Infinity;
    function collideGuide(player, pose) {
      const near = Math.hypot(player.x - pose.x, player.z - pose.z) < 1.85 &&
        Math.abs(player.y - pose.center[1]) < 2.4;
      if (near && rabbitCollider && pose.now - lastContactTime < .016) return;
      if (rabbitCollider) {
        solids.colliders.pop();
        rabbitCollider = null;
      }
      if (near) {
        window.VesselGuide.deform(rabbit.vertices, deformed, window.RABBIT_ASSET.bounds, pose);
        solids.add(deformed, rabbit.indices, 8, {id:"hare", offset:[pose.x,pose.y,pose.z]});
        rabbitCollider = solids.colliders[solids.colliders.length - 1];
        lastContactTime = pose.now;
      }
    }

    const markers = platforms.map((p, index) => {
      if ([0, 1, 3, 6, 8, 9].includes(index)) return null;
      const shape = band(p.x, p.y + .017 * p.gravity, p.z, .49, .49, p.gravity, 0xffddb0, .038, 32, .78);
      shape.anchor = p.motion ? index : null;
      return upload(shape);
    });
    const portal = upload(vortexMesh());
    portal.portalKind = 2;
    const wisps = upload(spiralWisps());
    wisps.offset = [exit.x,exit.y,exit.z];
    wisps.portalKind = 3;
    const stopperShape = lathe([exit.x,exit.y,exit.z],
      [[0,-.2],[1.07,-.2],[1.08,-.025],[1.065,.005],[.97,.032],[0,.032]],1,0x644f53,88);
    const stopper = upload(stopperShape);
    stopper.portalKind = 4;
    const cap = solids.add(stopperShape.vertices,null,6,{id:9});
    function setPortalOpen(open) { cap.disabled = open; }
    const tokens = seals.map(({ x, y, z, index }) => {
      const p = platforms[index];
      const token = upload(lathe([0, 0, 0],
        [[0, -.37], [.285, -.025], [.29, .022], [0, .37]], 1, 0xffc374, 6));
      const ring = upload(band(x, p.y + p.gravity * .045, z, .55, .55, p.gravity, 0xffd78a, .054, 24, .62));
      return { token, ring, x, y, z };
    });
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(.72, .64, .61, 1);
    gl.uniform1i(uniforms.Albedo, 0);
    const paint = modelTexture(window.VESSEL_ART.paint, gl.MIRRORED_REPEAT);
    const backdrop = modelTexture(window.VESSEL_ART.background, gl.MIRRORED_REPEAT);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, paint);
    gl.uniform1i(uniforms.Canvas, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, backdrop);
    gl.uniform1i(uniforms.Painting, 2);
    gl.activeTexture(gl.TEXTURE0);
    let view;
    let projection;

    function draw(model, poses) {
      const [x, y, z] = model.offset ?? [0, 0, 0];
      const base = model.anchor == null ? null : platforms[model.anchor];
      const pose = base && poses[model.anchor];
      // Keep the full collision mesh even when a vessel is outside the view.
      if (model.bounds) {
        const b = model.bounds;
        const cx = b[0] + (pose ? pose.x - base.x : 0);
        const cy = b[1] + (pose ? pose.y - base.y : 0);
        const cz = b[2] + (pose ? pose.z - base.z : 0);
        const depth = -(view[2]*cx + view[6]*cy + view[10]*cz + view[14]);
        if (depth + b[3] < 0) return;
        const side = view[0]*cx + view[4]*cy + view[8]*cz + view[12];
        const up = view[1]*cx + view[5]*cy + view[9]*cz + view[13];
        if (Math.abs(side * projection[0]) > depth + b[3]*Math.hypot(1, projection[0]) ||
            Math.abs(up * projection[5]) > depth + b[3]*Math.hypot(1, projection[5])) return;
      }
      gl.uniform3f(uniforms.Offset, x + (pose ? pose.x - base.x : 0), y + (pose ? pose.y - base.y : 0),
        z + (pose ? pose.z - base.z : 0));
      gl.uniform3fv(uniforms.Scale, model.scale ?? [1, 1, 1]);
      gl.uniform2fv(uniforms.Turn, model.turn ?? [1, 0]);
      gl.uniform3fv(uniforms.Color, model.color);
      gl.uniform1f(uniforms.Light, model.light);
      gl.uniform1i(uniforms.Textured, model.texture ? 1 : 0);
      gl.uniform1i(uniforms.Portal, model.portalKind === 1 && cap.disabled ? 5 : model.portalKind || 0);
      if (model.id === 3 || model.id === 8) {
        const tile = poses[model.id];
        gl.uniform3f(uniforms.Inlay, tile.x, tile.z, model.id === 3 ? 1.09 : .82);
      } else {
        gl.uniform3f(uniforms.Inlay, 0, 0, 0);
      }
      gl.bindTexture(gl.TEXTURE_2D, model.texture || neutralTexture);
      gl.bindVertexArray(model.array);
      if (model.indexed) gl.drawElements(gl.TRIANGLES, model.count, gl.UNSIGNED_SHORT, 0);
      else gl.drawArrays(gl.TRIANGLES, 0, model.count);
    }

    const ribbons = [0x67baff,0xffe6b5].map(color =>
      upload({vertices:new Float32Array(36 * 32), color:hex(color), light:.96}));
    function brushTrail(trail, eye, poses) {
      if (!trail || trail.length < 3 || !trail.some(p => p.strength > .06)) return;
      // Sweep two tapered strokes along the actual jump in world space.
      for (let stroke=0; stroke<2; stroke++) {
        const strip = {vertices:[]};
        let a, b;
        for (let i=0; i<trail.length; i++) {
          const p = trail[i];
          const prev = trail[Math.max(0,i-1)], next = trail[Math.min(i+1,trail.length-1)];
          const tangent = [next.x-prev.x,next.y-prev.y,next.z-prev.z];
          const side = normalize(cross(tangent,[eye[0]-p.x,eye[1]-p.y,eye[2]-p.z]));
          const u = i/(trail.length-1);
          const taper = Math.sin(u*Math.PI) * p.strength;
          const offset = stroke ? .08+.077*Math.sin(p.time*15.) : 0;
          const width = (stroke ? .016 : .042)*taper;
          const point = d => [p.x+side[0]*d,p.y+side[1]*d,p.z+side[2]*d,0,1,0];
          const c = point(offset-width), d = point(offset+width);
          if (i) quad(strip,a,b,d,c);
          a=c; b=d;
        }
        const ribbon = ribbons[stroke];
        gl.bindBuffer(gl.ARRAY_BUFFER,ribbon.buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(strip.vertices));
        ribbon.count = strip.vertices.length / 6;
        draw(ribbon,poses);
      }
    }

    function drawGuide(pose, poses) {
      window.VesselGuide.deform(rabbit.vertices, deformed, window.RABBIT_ASSET.bounds, pose);
      const actor = rabbit.drawData;
      gl.bindBuffer(gl.ARRAY_BUFFER, actor.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, deformed);
      actor.offset = [pose.x, pose.y, pose.z];
      gl.uniform1i(uniforms.Hare, 1);
      draw(actor, poses);
      gl.uniform1i(uniforms.Hare, 0);
      // Alternate glints of amber and the cool glaze around the moving figure.
      for (let i=0; i<9; ++i) {
        const cycle = (pose.now * .44 + i * .618) % 1;
        const angle = i * 2.4 + pose.now * .83;
        const radius = (.85 + .25 * Math.cos(i * 5.3)) * pose.scale;
        const height = .16 + 1.66 * cycle;
        const size = (.052 + .035 * pose.rise) * (1.35 + .51 * Math.sin(i * 2.2)) * Math.sin(Math.PI * cycle);
        sparkle.offset = [pose.x + Math.cos(angle) * radius,
          pose.y + Math.cos(pose.roll) * height * pose.scale,
          pose.z + Math.sin(angle) * radius + Math.sin(pose.roll) * height * pose.scale];
        sparkle.scale = [size, size, size];
        sparkle.color = i%2 ? blueDust : goldDust;
        draw(sparkle, poses);
      }
    }

    function render(camera, { time = 0, target = null, collected = 0, guide, portrait = false } = {}) {
      if (portrait && !coatReady) return;
      const pixelBudget = 2500000 / Math.max(1, canvas.clientWidth * canvas.clientHeight);
      const ratio = Math.min(window.devicePixelRatio || 1, 1.6, Math.sqrt(pixelBudget));
      const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      outline.begin(width, height);
      const aspect = width / height;
      const fov = portrait ? 43 : (aspect < 1 ? 78 : 66) + (camera.fovOffset || 0);
      projection = createProjection(aspect, fov * Math.PI / 180);
      view = createView(camera.yaw, camera.pitch, camera.roll, camera.eye);
      gl.uniformMatrix4fv(uniforms.Projection, false, projection);
      gl.uniformMatrix4fv(uniforms.View, false, view);
      gl.uniform3fv(uniforms.Eye, camera.eye);
      gl.uniform1f(uniforms.Time, guide?.now ?? time);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const poses = platforms.map((p, index) => p.motion ? poseAt(index, time) : p);
      gl.uniform1i(uniforms.Sky, 0);
      if (guide) drawGuide(guide, poses);
      if (portrait) {
        outline.finish(true);
        if (!canvas.classList.contains("ready")) canvas.classList.add("ready");
        return;
      }
      brushTrail(guide?.trail, camera.eye, poses);
      for (const model of world) draw(model, poses);
      if (target !== null && markers[target]) draw(markers[target], poses);
      for (const [i, entry] of tokens.entries()) {
        if (collected & (1 << i)) continue;
        const { token, ring, x, y, z } = entry;
        const bob = Math.sin(time * 3.6 + i) * .085;
        draw({ ...token, offset: [x, y + bob, z], turn: [Math.cos(time * 2), Math.sin(time * 2)], light: .30 }, poses);
        draw(ring, poses);
      }
      draw(collected === 3 ? portal : stopper, poses);
      sky.offset = camera.eye;
      gl.uniform1i(uniforms.Sky, 1);
      draw(sky, poses);
      if (collected === 3) {
        const angle = (guide?.now ?? time) * 1.34;
        wisps.turn = [Math.cos(angle),Math.sin(angle)];
        gl.uniform1i(uniforms.Sky, 0);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ZERO,gl.ONE);
        gl.depthMask(false);
        draw(wisps, poses);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      outline.finish();
    }

    function project([x, y, z]) {
      const viewX = view[0] * x + view[4] * y + view[8] * z + view[12];
      const viewY = view[1] * x + view[5] * y + view[9] * z + view[13];
      const depth = -(view[2] * x + view[6] * y + view[10] * z + view[14]);
      const cx = (projection[0] * viewX / Math.max(.1, depth) + 1) / 2;
      const cy = (1 - projection[5] * viewY / Math.max(.1, depth)) / 2;
      const visible = depth > .1 && cx > .07 && cx < .93 && cy > .12 && cy < .93;
      const angle = Math.atan2(viewX, viewY);
      return [cx, cy, visible, angle];
    }

    return { render, project, solids, collideGuide, setPortalOpen };
  }

  window.VesselScene = { platforms, poseAt, offsetsAt, exit, seals, renderer };
})();
