"use strict";

window.createOutlinePass = function createOutlinePass(gl) {
  const vertex = `#version 300 es
    out vec2 uv;
    void main() {
      uv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
      gl_Position = vec4(2. * uv - 1., 0., 1.);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    precision highp sampler2D;
    uniform sampler2D pigment;
    uniform sampler2D depth;
    uniform bool portrait;
    in vec2 uv;
    out vec4 color;

    float tooth(vec2 p) {
      vec3 h = fract(p.xyx * vec3(.1031, .1030, .0973));
      h += dot(h, h.yzx + 33.33);
      return fract((h.x + h.y) * h.z);
    }

    // Inverse camera depth is affine across a planar face. Its second
    // difference flags discontinuities without outlining every sloped floor.
    float inverseZ(vec2 p) {
      return mix(1. / .075, 1. / 108., texture(depth, p).r);
    }

    vec2 stroke(vec2 p, vec2 stepUV) {
      float center = inverseZ(p);
      vec4 nearby = vec4(inverseZ(p - stepUV.xy), inverseZ(p + stepUV.xy),
                         inverseZ(p - vec2(stepUV.x, -stepUV.y)),
                         inverseZ(p + vec2(stepUV.x, -stepUV.y)));
      float nearest = max(center, max(max(nearby.x, nearby.y), max(nearby.z, nearby.w)));
      vec2 bend = abs(nearby.xz + nearby.yw - 2. * center) / nearest;
      float edge = smoothstep(.004, .044, max(bend.x, bend.y));
      float focus = 1. - smoothstep(9., 36., 1. / nearest);
      return vec2(edge * focus, center / nearest);
    }

    void main() {
      if (portrait && texture(depth, uv).r > .999999) {
        color = vec4(0.);
        return;
      }
      vec2 pixel = 1. / vec2(textureSize(depth, 0));
      vec2 paper = gl_FragCoord.xy;
      vec3 paint = texture(pigment, uv).rgb;
      float grain = tooth(paper);
      float pressure = .5 + .5 * sin(dot(paper, vec2(.046, .025)) +
                                  1.4 * sin(dot(paper, vec2(.022, -.062))));
      vec2 edge = stroke(uv, pixel);
      float ink = edge.x * mix(.24, .63, edge.y) * (.56 + .31 * pressure + .24 * grain);

      // A dry, slightly wandering retrace, anchored to the paper as the view moves.
      vec2 retrace = vec2(1.6 + pressure + .32 * grain, sin(.031 * paper.x) * 1.7);
      float echo = stroke(uv + retrace * pixel, pixel).x;
      ink += echo * smoothstep(.38, .79, pressure) * (.08 + .17 * grain);
      if (edge.x > .01) {
        vec2 d = .55 * pixel;
        vec3 neighbours = texture(pigment, uv - d).rgb + texture(pigment, uv + d).rgb
          + texture(pigment, uv + vec2(d.x, -d.y)).rgb + texture(pigment, uv + vec2(-d.x, d.y)).rgb;
        paint = mix(paint, neighbours * .25, .44 * edge.x);
      }
      vec3 graphite = vec3(.164, .102, .100) + paint * .103;
      color = vec4(mix(paint, graphite, min(ink, .73)), 1.);
    }`;

  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertex);
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));

  const previous = gl.getParameter(gl.CURRENT_PROGRAM);
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, "pigment"), 6);
  gl.uniform1i(gl.getUniformLocation(program, "depth"), 7);
  const transparent = gl.getUniformLocation(program, "portrait");
  gl.useProgram(previous);
  const framebuffer = gl.createFramebuffer();
  const triangle = gl.createVertexArray();
  const pigment = gl.createTexture();
  const depth = gl.createTexture();
  let width = 0;
  let height = 0;

  function attachment(texture, slot, storage, format, type, filter) {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, storage, width, height, 0, format, type, null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, slot, gl.TEXTURE_2D, texture, 0);
  }

  function begin(w, h) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    if (width !== w || height !== h) {
      width = w;
      height = h;
      gl.activeTexture(gl.TEXTURE6);
      attachment(pigment, gl.COLOR_ATTACHMENT0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
      attachment(depth, gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
      gl.bindTexture(gl.TEXTURE_2D, null);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error("Unable to allocate contour render target");
      }
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.viewport(0, 0, width, height);
  }

  function finish(portrait = false) {
    const sceneProgram = gl.getParameter(gl.CURRENT_PROGRAM);
    const sceneArray = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const useDepth = gl.isEnabled(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(program);
    gl.uniform1i(transparent, portrait);
    gl.bindVertexArray(triangle);
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, pigment);
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    if (useDepth) gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(sceneArray);
    gl.useProgram(sceneProgram);
  }

  return { begin, finish };
};
