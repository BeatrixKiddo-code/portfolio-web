/* Glass room: client sites cast into thick glass slabs, standing in a sunlit space.
   Plain WebGL2, no library. The page works without it: main.js keeps the flat strips then. */
(() => {
  'use strict';

  const COMMON = `
  precision highp float;
  uniform vec3 uEye; uniform float uTime; uniform vec2 uPointer;
  uniform vec3 uLook[10]; uniform vec4 uMood;          // two looks: worn now, and the one spreading over it
  uniform vec4 uWave; uniform float uPx; uniform vec2 uCorner; uniform float uFloorY;
  uniform vec4 uSlabs[6]; uniform vec2 uHalf;
  vec3 WA, WB, FL, LI, TI; float GLOW, LEAVES, RING;
  void wear(){
    float d = distance(gl_FragCoord.xy * uPx, uWave.xy) - uWave.z, m = uWave.w > 0. ? smoothstep(uWave.w * .35, -uWave.w * .35, d) : 0.;
    WA = mix(uLook[0], uLook[5], m); WB = mix(uLook[1], uLook[6], m); FL = mix(uLook[2], uLook[7], m); LI = mix(uLook[3], uLook[8], m); TI = mix(uLook[4], uLook[9], m);
    GLOW = mix(uMood.x, uMood.z, m); LEAVES = mix(uMood.y, uMood.w, m);
    RING = uWave.w > 0. ? exp(-pow(d / (uWave.w * .5), 2.)) : 0.;
  }
  float box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
  mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  vec3 env(vec3 d){
    vec3 c = mix(FL * .82, WB, smoothstep(-.5, .05, d.y));
    c = mix(c, WA, smoothstep(0., .8, d.y));
    vec3 l = normalize(vec3(.62 + uPointer.x * .1, .55, .56)); float k = dot(d, l);
    if (k > 0.) {
      vec3 r = normalize(cross(vec3(0, 1, 0), l)), u = cross(l, r); vec2 a = vec2(dot(d, r), dot(d, u)) / k;
      float win = smoothstep(.05, -.03, box(a, vec2(.42, .55))) * smoothstep(.012, .03, abs(a.x)) ;
      c += LI * win * 1.25;
    }
    c += LI * smoothstep(.16, 0., abs(d.x + .82)) * smoothstep(-.4, .5, d.y) * .7;
    c += TI * smoothstep(.12, 0., abs(d.x - .9)) * .35;
    return c;
  }`;

  const ROOM = `
  uniform sampler2D uBranch;
  float caustic(vec2 p, float t){
    p = mod(p * 6.2831853, 6.2831853) - 250.; vec2 i = p; float c = 1.;
    for (int n = 0; n < 4; n++) {
      float k = t * (1. - 3.5 / float(n + 1));
      i = p + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x));
      c += 1. / length(vec2(p.x * .005 / sin(i.x + k), p.y * .005 / cos(i.y + k)));
    }
    return pow(abs(1.17 - pow(c / 4., 1.4)), 8.);
  }
  float branches(vec2 p){ vec2 a = (p - uCorner) / vec2(5.6, 5.) + vec2(.93, .92); a += vec2(sin(uTime * .5 + a.y * 3.), cos(uTime * .4 + a.x * 3.)) * .008; return texture(uBranch, vec2(a.x, 1. - a.y)).r; }
  vec3 room(vec3 ro, vec3 rd){
    vec3 wall = mix(WB, WA, smoothstep(-1.4, 3.6, ro.y + rd.y * 9.));
    // back wall at z = -5
    float tw = rd.z < -.01 ? (-5. - ro.z) / rd.z : 60.;
    vec2 w = (ro + rd * tw).xy;
    vec2 q = rot(-.62) * (w - uCorner + vec2(4.2 - uPointer.x * .5, 2.9));
    float beam = smoothstep(1.7, .1, abs(q.x - .9)) * .55 + smoothstep(.75, .0, abs(q.x + 2.6)) * .38 + smoothstep(.5, .0, abs(q.x - 4.1)) * .5;
    beam *= smoothstep(-6., 1.5, w.y + w.x * .25) * (.86 + .14 * sin(uTime * .3 + w.x));
    float shade = branches(w) * LEAVES;
    wall = mix(wall, LI, clamp(beam * .8, 0., .85) * (1. - shade * .65));
    wall = mix(wall, WB * .84, shade * .34);
    if (rd.y > -.002) return wall;
    float tf = (uFloorY - ro.y) / rd.y; vec3 f = ro + rd * tf;
    vec3 floorCol = mix(FL, mix(FL, LI, .4), smoothstep(5., -3., length(f.xz - vec2(-2.5 + uPointer.x, 2.))));
    float shadow = 0., near = 0.;
    for (int i = 0; i < 6; i++) {
      vec4 s = uSlabs[i]; if (s.w < .02) continue;
      vec2 l = rot(-s.z) * (f.xz - s.xy) ;
      float d = box(l - vec2(.35, -.1), vec2(uHalf.x * .96 * s.w, .06));
      shadow = max(shadow, (smoothstep(.95, 0., d) * .42 + smoothstep(.22, -.05, d) * .3) * s.w);
      float g = box(l - vec2(-.5, .95), vec2(uHalf.x * 1.05, .5) * s.w);
      near = max(near, smoothstep(1.7, -.4, g) * s.w);
    }
    floorCol *= 1. - shadow * .72;
    vec2 cp = rot(.5) * f.xz * vec2(.16, .3);
    float t = uTime * .22 + uPointer.x * .25;
    float c1 = caustic(cp, t), c2 = caustic(cp + vec2(.006, .004), t);
    float amount = (near * .95 + .1) * GLOW * smoothstep(-6., 1., f.z);
    vec3 sparkle = vec3(c1, (c1 + c2) * .5, c2) * mix(LI, vec3(1.), .35);
    floorCol += sparkle * amount * .62;
    return mix(floorCol, wall, smoothstep(-1.5, -5., f.z));
  }
`;

  const ROOM_VS = `#version 300 es
  in vec2 aP; out vec2 vN; void main(){ vN = aP; gl_Position = vec4(aP, .9999, 1.); }`;
  const ROOM_FS = `#version 300 es
  ${COMMON}${ROOM}
  uniform vec3 uRight, uUp, uFwd; uniform vec4 uLens; in vec2 vN; out vec4 o;
  void main(){
    wear();
    vec3 rd = normalize(uFwd + uRight * (vN.x - uLens.x) * uLens.z + uUp * (vN.y - uLens.y) * uLens.w);
    vec3 c = room(uEye, rd) + LI * RING * .3;
    o = vec4(c, 1.);
  }`;
  // The room is drawn small and soft once per frame; the page background and the glass both read from it.
  const COPY_FS = `#version 300 es
  precision highp float; uniform sampler2D uRoom; in vec2 vN; out vec4 o;
  void main(){ float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); o = vec4(texture(uRoom, vN * .5 + .5).rgb + (n - .5) / 140., 1.); }`;

  const SLAB_VS = `#version 300 es
  in vec3 aP; in vec3 aN; uniform mat4 uVP; uniform mat3 uRot; uniform vec3 uPos; uniform float uScale;
  out vec3 vL, vLN, vW;
  void main(){ vL = aP; vLN = aN; vW = uRot * (aP * uScale) + uPos; gl_Position = uVP * vec4(vW, 1.); }`;
  const SLAB_FS = `#version 300 es
  ${COMMON}
  in vec3 vL, vLN, vW; out vec4 o;
  uniform mat3 uRot; uniform vec3 uPos; uniform float uScale, uDepth, uFade, uReady, uHover; uniform vec2 uPic; uniform vec4 uCrop; uniform sampler2D uTex, uRoom; uniform mat4 uVP; uniform vec2 uSize;
  vec3 seen(vec3 w){ vec4 c = uVP * vec4(w, 1.); return texture(uRoom, clamp(c.xy / c.w * .5 + .5, .002, .998)).rgb; }
  void main(){
    wear();
    vec3 V = normalize(vW - uEye), N = normalize(uRot * vLN);
    vec3 d = V * uRot, n = normalize(vLN);              // into slab space (uRot is orthonormal)
    float facing = clamp(-dot(d, n), 0., 1.);
    float F = .04 + .96 * pow(1. - facing, 5.);
    vec3 r = refract(d, n, 1. / 1.42);
    // way through the glass to the back
    float tb = r.z < -.001 ? (-uDepth - vL.z) / r.z : 9.;
    vec2 tx = (sign(r.xy) * uHalf - vL.xy) / (r.xy + sign(r.xy) * 1e-4);
    float side = min(tx.x, tx.y), tEnd = max(min(tb, side), 0.);
    vec3 e = vL + r * tEnd;
    bool wallHit = side < tb;
    vec3 outDir = wallHit ? normalize(vec3(tx.x < tx.y ? -r.x : r.x, tx.x < tx.y ? r.y : -r.y, r.z)) : normalize(mix(r, d, .8));
    vec3 wOut = uRot * outDir;
    vec3 behind = wallHit ? env(wOut) * .92 : seen(uRot * (e * uScale) + uPos + wOut * 1.6);
    vec3 absorb = exp(-(1. - TI) * tEnd * (wallHit ? .8 : .45));
    vec3 body = behind * absorb;
    body = mix(body, env(reflect(V, N)), .1);
    float rim = -box(vL.xy, uHalf - .16) + .16;          // distance from the outer edge
    body *= 1. - .16 * exp(-abs(rim - .045) * 60.);
    body += mix(TI, vec3(1.), .6) * (exp(-rim * 40.) * .3 + exp(-abs(rim - .1) * 110.) * .22);
    // the picture sits inside the glass
    float zi = .03, tp = r.z < -.001 ? (zi - vL.z) / r.z : -1.;
    float pic = 0.; vec3 img = vec3(0.);
    if (tp > 0. && tp <= tEnd + .001) {
      vec2 h = vL.xy + r.xy * tp; float sd = box(h, uPic - .055) - .055;
      float aa = fwidth(sd) + .002; pic = smoothstep(aa, -aa, sd);
      vec2 uv = h / uPic * .5 + .5; uv.y = 1. - uv.y;
      vec3 t = texture(uTex, uCrop.xy + clamp(uv, 0., 1.) * uCrop.zw).rgb;
      img = mix(mix(WA, LI, uv.y * .4), t, uReady);
      float sweep = dot(h, normalize(vec2(1., .55))) - uPointer.x * 1.4 - .9;
      img += LI * (smoothstep(.55, 0., abs(sweep)) * .045 + smoothstep(.12, 0., abs(sweep - .85)) * .05) * (1. + uHover);
      img = mix(img, img * absorb, .25);
      body = mix(body, body * .82, smoothstep(.07, 0., sd) * (1. - pic));
    }
    vec3 c = mix(body, img, pic);
    vec3 R = reflect(V, N);
    c = mix(c, env(R), clamp(F * (pic > .5 ? .55 : .9), 0., 1.));
    // bright line where the rounded edge catches the sun, split a little like a prism
    vec3 L = normalize(vec3(.62 + uPointer.x * .25, .62 + uPointer.y * .15, .48));
    float bevel = smoothstep(.02, .3, 1. - n.z);
    float k = max(dot(R, L), 0.);
    c += LI * (pow(k, 90.) * 1.5 + pow(k, 14.) * .28) * bevel;
    vec3 rainbow = .5 + .5 * cos(6.283 * (vec3(0., .33, .67) + dot(R, vec3(.9, .7, .2)) * 1.3));
    c += (rainbow - .35) * bevel * .1;
    if (uFade < .995) c = mix(texture(uRoom, gl_FragCoord.xy / uSize).rgb, c, uFade);
    o = vec4(c + LI * RING * .35, 1.);
  }`;

  function compile(gl, vs, fs) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    });
    gl.bindAttribLocation(p, 0, 'aP'); gl.bindAttribLocation(p, 1, 'aN');
    gl.linkProgram(p);
    return { p, u: {} };
  }
  function ready(gl, prog) {
    if (!gl.getProgramParameter(prog.p, gl.LINK_STATUS)) {
      const logs = gl.getAttachedShaders(prog.p).map(s => gl.getShaderInfoLog(s)).join('\n');
      throw new Error('glass: ' + logs + gl.getProgramInfoLog(prog.p));
    }
    const n = gl.getProgramParameter(prog.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(prog.p, i).name; prog.u[a.replace('[0]', '')] = gl.getUniformLocation(prog.p, a); }
  }

  // A rounded slab with softly turned edges: [x y z nx ny nz], front at z = +depth.
  function slabMesh(hw, hh, depth, radius = .17, bevel = .055) {
    const edge = [], per = 10, turn = 5, v = [], idx = [];
    [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].forEach(([sx, sy, a0]) => {
      for (let i = 0; i <= per; i++) { const a = (a0 + 90 * i / per) * Math.PI / 180; edge.push([sx * (hw - radius), sy * (hh - radius), Math.cos(a), Math.sin(a)]); }
    });
    const rings = [];
    for (let i = 0; i <= turn; i++) { const a = i / turn * Math.PI / 2; rings.push([radius - bevel + bevel * Math.sin(a), depth - bevel + bevel * Math.cos(a), Math.sin(a), Math.cos(a)]); }
    for (let i = 0; i <= turn; i++) { const a = i / turn * Math.PI / 2; rings.push([radius - bevel + bevel * Math.cos(a), -depth + bevel - bevel * Math.sin(a), Math.cos(a), -Math.sin(a)]); }
    v.push(0, 0, depth, 0, 0, 1);
    rings.forEach(([r, z, nr, nz]) => edge.forEach(([cx, cy, dx, dy]) => v.push(cx + dx * r, cy + dy * r, z, dx * nr, dy * nr, nz)));
    const m = edge.length;
    for (let i = 0; i < m; i++) idx.push(0, 1 + i, 1 + (i + 1) % m);
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < m; i++) {
      const a = 1 + k * m + i, b = 1 + k * m + (i + 1) % m, c = a + m, d = b + m; idx.push(a, c, b, b, c, d);
    }
    return { v: new Float32Array(v), i: new Uint16Array(idx) };
  }

  // Shadow of branches outside the window: drawn once, softened by its own small size.
  function branchTexture(gl) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), S = 256; c.width = c.height = S;
    x.fillStyle = '#000'; x.fillRect(0, 0, S, S);
    [[1.06, -.02, 3.0, .74, .105], [1.08, .24, 2.92, .56, .1], [.7, -.06, 2.45, .5, .085], [1.06, .5, 2.72, .42, .085]].forEach(([ox, oy, a, len, size], k) => {
      for (let i = 0; i < 10; i++) {
        const f = i / 9, bend = a - f * f * .5, px = ox + Math.cos(bend) * len * f, py = oy + Math.sin(bend) * len * f, side = i % 2 ? 1 : -1, turn = bend + side * (.9 - f * .4) + Math.sin(i * 2.3 + k) * .15, z = size * (1 - f * .4);
        // several faint copies give the edge a window-light softness
        for (let b = 0; b < 7; b++) {
          const g = (b - 3) * .0045 * (1 + k * .4); x.save(); x.translate((px + Math.cos(turn) * z * .9 + g) * S, (py + Math.sin(turn) * z * .9 + g * .6) * S); x.rotate(turn);
          x.globalAlpha = .24; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-z * S, 0); x.quadraticCurveTo(-z * .1 * S, -z * .62 * S, z * S, 0); x.quadraticCurveTo(-z * .1 * S, z * .62 * S, -z * S, 0); x.fill(); x.restore();
        }
      }
    });
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
    return t;
  }

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const mod = (a, n) => ((a % n) + n) % n;

  /* options: canvas, slabs:[{src(portrait), zoom, at}], rooms:{name:{wallA,wallB,floor,light,tint,leaves,glow}}, room, start,
     stage(w,h) -> {x,y,w,h,portrait,tuck} in canvas pixels, still, onFirst, onLost, onSlow */
  window.createGlassRoom = function createGlassRoom(options) {
    const { canvas, slabs, rooms } = options;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'default', failIfMajorPerformanceCaveat: !options.force });
    if (!gl) return null;
    const roomProg = compile(gl, ROOM_VS, ROOM_FS), slabProg = compile(gl, SLAB_VS, SLAB_FS), copyProg = compile(gl, ROOM_VS, COPY_FS);
    const roomTex = gl.createTexture(), roomBuf = gl.createFramebuffer(), branch = branchTexture(gl); let rw = 0, rh = 0;
    const quad = gl.createVertexArray(), solid = gl.createVertexArray();
    gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const vbo = gl.createBuffer(), ibo = gl.createBuffer();
    gl.bindVertexArray(solid); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const n = slabs.length, DEPTH = .17, MARGIN = .15;

    let view = null, count = 0, linked = false, dead = false;
    let pos = options.start || 0, target = pos, speed = 0, clock = 0, last = 0, frame = 0, visible = true, playing = !options.still, busyUntil = 0;
    let look = null, next = null, wave = null, quality = 1, slow = 0, fast = 0, lastDraw = 0, sharp = false, resized = false;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 }, items = slabs.map(() => ({ tex: null, ready: 0, asked: false, hover: 0, shown: 0 }));
    let hovered = -1, scrollTilt = 0, drag = null;
    const parse = r => ({ wallA: rgb(r.wallA), wallB: rgb(r.wallB), floor: rgb(r.floor), light: rgb(r.light), tint: rgb(r.tint), leaves: [r.leaves ?? 1], glow: [r.glow ?? 1] });
    look = next = parse(rooms[options.room]);

    // The page reserves a box for the front slab; the camera is fitted to it.
    function measure() {
      const box = canvas.getBoundingClientRect(), w = Math.max(1, box.width), h = Math.max(1, box.height), stage = options.stage(w, h);
      const portrait = Boolean(stage.portrait), was = view;
      view = portrait
        ? { portrait, hw: .94, hh: 1.6, fov: .5, dist: 9, yaw: -.3, gapR: 2.2, gapL: 2.05, gapZ: 1.2, fan: -.06, reachL: 1.7, reachR: 1.9, dragUnit: 200 }
        : { portrait, hw: 1.98, hh: 1.28, fov: .5, dist: 9, yaw: -.44, gapR: 3.5, gapL: stage.tuck ? 1.12 : 3.3, gapZ: 2, fan: 0, reachL: stage.tuck ? 1.55 : 2.2, reachR: 2.5, dragUnit: 420 };
      Object.assign(view, { w, h, eyeY: .5, pitch: -.045, shiftX: 0, shiftY: 0, floor: -(view.hh + .16) }, options.tune || {});
      const p = { x: pointer.x, y: pointer.y }; pointer.x = pointer.y = 0;
      const rot = [Math.cos(view.yaw), Math.sin(view.yaw)];
      for (let k = 0; k < 6; k++) {
        const cam = camera(), px = [], py = [];
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const c = project(cam.m, [rot[0] * sx * view.hw, sy * view.hh, -rot[1] * sx * view.hw]); px.push(c[0]); py.push(c[1]); }
        const x0 = Math.min(...px), x1 = Math.max(...px), y0 = Math.min(...py), y1 = Math.max(...py);
        view.dist *= Math.max((x1 - x0) / (stage.w / w * 2), (y1 - y0) / (stage.h / h * 2));
        view.shiftX += (stage.x + stage.w / 2) / w * 2 - 1 - (x0 + x1) / 2; view.shiftY += 1 - (stage.y + stage.h / 2) / h * 2 - (y0 + y1) / 2;
      }
      pointer.x = p.x; pointer.y = p.y;
      const cam = camera(), far = [0, 1, 2].map(k => cam.F[k] + cam.R[k] * (1 - cam.lens[0]) * cam.lens[2] + cam.U[k] * (1 - cam.lens[1]) * cam.lens[3]), t = (-5 - cam.eye[2]) / far[2];
      view.corner = [cam.eye[0] + far[0] * t, cam.eye[1] + far[1] * t];
      size();
      if (!was || was.portrait !== portrait) {
        const mesh = slabMesh(view.hw, view.hh, DEPTH);
        gl.bindVertexArray(solid); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, mesh.v, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.i, gl.STATIC_DRAW); count = mesh.i.length;
        if (was) items.forEach(it => { it.asked = false; it.born = 0; });
      }
    }
    function size() {
      const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt((options.maxPixels || 2.2e6) / (view.w * view.h))) * (sharp ? 1 : quality);
      canvas.width = Math.round(view.w * ratio); canvas.height = Math.round(view.h * ratio); view.ratio = ratio;
      rw = Math.max(2, Math.round(canvas.width * .5)); rh = Math.max(2, Math.round(canvas.height * .5));
      gl.bindTexture(gl.TEXTURE_2D, roomTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, rw, rh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, roomBuf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, roomTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    // A weaker graphics card gets a softer picture, not a stuttering page.
    function pace(ms) {
      if (ms > 30 && ms < 400) { fast = 0; if (++slow > 14) { slow = 0; if (quality > .45) { quality *= .8; resized = true; } else if (!options.still) { playing = false; options.onSlow?.(); } } }
      else if (ms < 20 && ++fast > 30) { slow = 0; fast = 0; }
    }
    function project(m, w) { const c = m[3] * w[0] + m[7] * w[1] + m[11] * w[2] + m[15]; return [(m[0] * w[0] + m[4] * w[1] + m[8] * w[2] + m[12]) / c, (m[1] * w[0] + m[5] * w[1] + m[9] * w[2] + m[13]) / c]; }
    function ask(i) {
      const it = items[i]; if (it.asked || dead) return; it.asked = true;
      const image = new Image(); image.decoding = 'async'; image.src = slabs[i].src(view.portrait);
      image.decode().then(() => {
        if (dead) return;
        it.tex ||= gl.createTexture(); it.aspect = image.naturalWidth / image.naturalHeight;
        gl.bindTexture(gl.TEXTURE_2D, it.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        it.born = performance.now(); wake(700);
      }).catch(() => { it.asked = false; });
    }
    function camera() {
      const f = 1 / Math.tan(view.fov / 2), a = view.w / view.h, near = .5, far = 60;
      const eye = [pointer.x * .28, view.eyeY + pointer.y * .12, view.dist], p = view.pitch, c = Math.cos(p), s = Math.sin(p);
      const R = [1, 0, 0], U = [0, c, s], F = [0, s, -c], sx = view.shiftX, sy = view.shiftY;
      const t = [-eye[0], -(U[1] * eye[1] + U[2] * eye[2]), F[1] * eye[1] + F[2] * eye[2]];
      // view rows: R, U, -F; projection carries the lens shift
      const V = [[...R, t[0]], [...U, t[1]], [-F[0], -F[1], -F[2], t[2]]];
      const P = [[f / a, 0, -sx, 0], [0, f, -sy, 0], [0, 0, (far + near) / (near - far), 2 * far * near / (near - far)], [0, 0, -1, 0]];
      const m = new Float32Array(16);
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { let x = 0; for (let j = 0; j < 3; j++) x += P[r][j] * V[j][k]; if (k === 3) x += P[r][3]; m[k * 4 + r] = x; }
      return { eye, R, U, F, m, lens: [sx, sy, a / f, 1 / f] };
    }
    function place(i) {
      let d = mod(i - pos + n / 2, n) - n / 2; const a = Math.abs(d), near = Math.max(0, 1 - a);
      const x = d * (d > 0 ? view.gapR : view.gapL), z = -Math.pow(a, .9) * view.gapZ;
      const bob = options.still ? 0 : Math.sin(clock * .7 + i * 1.9) * .025;
      const yaw = view.yaw + pointer.x * .1 + d * view.fan + scrollTilt + items[i].hover * (d === 0 ? 0 : .05) + speed * .035;
      const tilt = -pointer.y * .045 + bob * .5, size = 1 + items[i].hover * .03 * (1 - near);
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(tilt), sx = Math.sin(tilt);
      const fade = Math.min(1, Math.max(0, ((d > 0 ? view.reachR : view.reachL) - a) / .5));
      return { i, d, a, x, z, yaw, size, fade, y: bob + items[i].hover * .05, rot: [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx] };
    }
    function shared(u, cam, list, px) {
      gl.uniform1f(u.uPx, px);
      gl.uniform3fv(u.uEye, cam.eye); gl.uniform1f(u.uTime, clock + 11); gl.uniform2f(u.uPointer, pointer.x, pointer.y);
      gl.uniform3fv(u.uLook, [look, next].flatMap(l => [l.wallA, l.wallB, l.floor, l.light, l.tint].flat()));
      gl.uniform4f(u.uMood, look.glow[0], look.leaves[0], next.glow[0], next.leaves[0]);
      gl.uniform4f(u.uWave, ...(wave ? [wave.x * view.ratio, canvas.height - wave.y * view.ratio, wave.r * view.ratio, wave.soft * view.ratio] : [0, 0, 0, 0]));
      gl.uniform2fv(u.uCorner, view.corner); gl.uniform1f(u.uFloorY, view.floor); gl.uniform2f(u.uHalf, view.hw, view.hh);
      const s = new Float32Array(24); list.forEach((p, k) => s.set([p.x, p.z, p.yaw, p.fade * p.size], k * 4)); gl.uniform4fv(u.uSlabs, s);
    }
    function draw(now) {
      frame = 0; if (dead || !visible) return;
      if (resized) { resized = false; size(); }           // before drawing, so no empty frame is ever shown
      const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
      if (!options.still && playing) clock += dt;
      if (!drag) { const pull = (target - pos) * 26 - speed * 9.2; speed += pull * dt; pos += speed * dt; if (options.still || (Math.abs(target - pos) < .0006 && Math.abs(speed) < .004)) { pos = target; speed = 0; } }
      const ease = 1 - Math.exp(-dt * 6); pointer.x += (pointer.tx - pointer.x) * ease; pointer.y += (pointer.ty - pointer.y) * ease;
      if (wave) {
        const t = Math.min(1, (now - wave.start) / wave.ms), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; wave.r = e * wave.reach;
        if (t >= 1) { look = next; wave = null; }
      }
      items.forEach((it, i) => { it.hover += ((i === hovered ? 1 : 0) - it.hover) * ease; it.ready = it.born ? Math.min(1, (now - it.born) / 450) : 0; if (options.still && it.born) it.ready = 1; });
      const cam = camera(), list = slabs.map((_, i) => place(i));
      list.forEach(p => { if (p.a < (options.eager || 1.6) * (canvas.dataset.live === undefined ? .5 : 1)) ask(p.i); });
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(quad); gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, roomBuf); gl.viewport(0, 0, rw, rh); gl.useProgram(roomProg.p); shared(roomProg.u, cam, list, canvas.width / rw);
      gl.uniform3fv(roomProg.u.uRight, cam.R); gl.uniform3fv(roomProg.u.uUp, cam.U); gl.uniform3fv(roomProg.u.uFwd, cam.F); gl.uniform4fv(roomProg.u.uLens, cam.lens);
      gl.bindTexture(gl.TEXTURE_2D, branch); gl.uniform1i(roomProg.u.uBranch, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(copyProg.p);
      gl.bindTexture(gl.TEXTURE_2D, roomTex); gl.uniform1i(copyProg.u.uRoom, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(slabProg.p); const u = slabProg.u; shared(u, cam, list, 1); gl.uniform1i(u.uRoom, 1); gl.uniform2f(u.uSize, canvas.width, canvas.height); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, roomTex); gl.uniformMatrix4fv(u.uVP, false, cam.m);
      gl.uniform1f(u.uDepth, DEPTH); gl.bindVertexArray(solid); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTex, 0);
      const pw = view.hw - MARGIN, ph = view.hh - MARGIN; gl.uniform2f(u.uPic, pw, ph);
      list.filter(p => p.fade > .01).sort((a, b) => b.z - a.z).forEach(p => {
        const it = items[p.i], pic = pw / ph, at = it.aspect || pic;
        const cw = at > pic ? pic / at : 1, ch = at > pic ? 1 : at / pic, zoom = view.portrait ? 1 : slabs[p.i].zoom || 1, ax = view.portrait ? .5 : slabs[p.i].at ?? 0;
        gl.uniform4f(u.uCrop, (1 - cw * zoom) * ax, 0, cw * zoom, ch * zoom);
        gl.uniformMatrix3fv(u.uRot, false, p.rot); gl.uniform3f(u.uPos, p.x, p.y, p.z); gl.uniform1f(u.uScale, p.size);
        gl.uniform1f(u.uFade, p.fade); gl.uniform1f(u.uReady, it.ready); gl.uniform1f(u.uHover, it.hover);
        gl.bindTexture(gl.TEXTURE_2D, it.tex || blank); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      });
      if (canvas.dataset.live === undefined) { canvas.dataset.live = ''; busyUntil = now + 300; options.onFirst?.(); }
      const moving = speed !== 0 || drag || wave || now < busyUntil || Math.abs(pointer.tx - pointer.x) > .002;
      if (lastDraw) pace(now - lastDraw); lastDraw = moving ? now : 0;
      if (sharp && moving) { sharp = false; resized = true; }
      if (frame) return;                                  // a callback above may already have asked for the next one
      if (moving) frame = requestAnimationFrame(draw);
      else if (playing && !options.still) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(draw); });   // half rate while idle
      else { last = 0; if (quality < 1 && !sharp) { sharp = resized = true; frame = requestAnimationFrame(draw); } }   // at rest there is time for full detail
    }
    const blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    function wake(ms = 0) { if (ms) busyUntil = Math.max(busyUntil, performance.now() + ms); if (linked && visible && !frame && !dead) frame = requestAnimationFrame(draw); }

    function hit(x, y) {
      if (!view || !linked) return -1;
      const cam = camera(), box = canvas.getBoundingClientRect(), px = (x - box.left) / box.width * 2 - 1, py = 1 - (y - box.top) / box.height * 2;
      let best = -1, z = -99;
      slabs.forEach((_, i) => {
        const p = place(i); if (p.fade < .5) return;
        const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
          const l = [sx * view.hw, sy * view.hh, 0]; return project(cam.m, [0, 1, 2].map(k => p.rot[k] * l[0] + p.rot[k + 3] * l[1] + [p.x, p.y, p.z][k]));
        });
        const inside = c.every((a, k) => { const b = c[(k + 1) % 4]; return (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]) >= 0; });
        if (inside && p.z > z) { z = p.z; best = i; }
      });
      return best;
    }

    const api = {
      canvas, hit, wake,
      get index() { return mod(Math.round(target), n); },
      go(i, instant) { const d = mod(i - target + n / 2, n) - n / 2; target = Math.round(target + d); if (instant || options.still) { pos = target; speed = 0; } wake(60); },
      step(d) { target = Math.round(target) + d; if (options.still) pos = target; wake(60); return api.index; },
      // The new look spreads through the room from the point the visitor touched.
      dress(name, x = view?.w / 2 || 0, y = view?.h / 2 || 0, ms = 1100) {
        if (wave) { look = next; wave = null; }
        next = parse(rooms[name]);
        if (options.still || !linked) { look = next; wake(60); return; }
        const reach = Math.hypot(Math.max(x, view.w - x), Math.max(y, view.h - y)), soft = 150;
        wave = { x, y, r: 0, soft, reach: reach + soft, start: performance.now(), ms }; wake(60);
      },
      point(x, y) { if (options.still) return; pointer.tx = x; pointer.ty = y; wake(60); },
      hover(i) { if (i !== hovered) { hovered = i; wake(500); } },
      dragStart() { drag = { pos, t: performance.now(), v: 0 }; speed = 0; wake(); },
      dragMove(dx) { if (!drag) return; const now = performance.now(), next = drag.pos - dx / view.dragUnit; drag.v = (next - pos) / Math.max(8, now - drag.t) * 1000; drag.t = now; pos = next; wake(); },
      dragEnd() { if (!drag) return api.index; const goal = pos + Math.max(-.7, Math.min(.7, drag.v * .16)); speed = Math.max(-5, Math.min(5, drag.v)); drag = null; target = Math.round(goal); wake(60); return api.index; },
      scroll(p) { scrollTilt = options.still ? 0 : p * .5; wake(60); },
      play(on) { playing = on; wake(60); },
      resize() { measure(); wake(60); },
      show(on) { visible = on; last = 0; if (on) wake(60); },
      destroy() { dead = true; cancelAnimationFrame(frame); gl.getExtension('WEBGL_lose_context')?.loseContext(); }
    };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead) { dead = true; cancelAnimationFrame(frame); options.onLost?.(); } });

    // Let the driver compile in the background where it can, so the page never stalls.
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const started = performance.now();
    (function link() {
      if (dead) return;
      if (parallel && performance.now() - started < 8000 && ![roomProg, slabProg, copyProg].every(x => gl.getProgramParameter(x.p, parallel.COMPLETION_STATUS_KHR))) { setTimeout(link, 40); return; }
      try { ready(gl, roomProg); ready(gl, slabProg); ready(gl, copyProg); } catch (error) { console.warn(error.message); dead = true; options.onLost?.(); return; }
      linked = true; measure(); wake(800);
    })();
    return api;
  };
})();
