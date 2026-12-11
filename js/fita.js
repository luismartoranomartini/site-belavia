/* Fita Belavia em WebGL puro.
 * A geometria reproduz o símbolo do logo. Na rolagem, a fita se desfaz em um caminho
 * contínuo atrás do conteúdo e volta a formar o símbolo na seção de contato. */
(function () {
  'use strict';
  var canvas = document.getElementById('fita');
  var gl = canvas && canvas.getContext('webgl', { antialias: true, premultipliedAlpha: true });
  var pause = document.getElementById('pausar');
  if (!gl) { document.documentElement.classList.add('sem-webgl'); if (pause) pause.hidden = true; return; }

  // Bordas do símbolo (coordenadas medidas sobre a arte original, grade de 1110 px).
  // 2 pontos = reta; 4 pontos = curva de Bézier cúbica.
  var S_A = [[437,98,265,99],[265,99,188,101,131,165,131,245],[131,245,131,318],[131,318,131,392,190,450,268,450],[268,450,533,450],[533,450,608,450,668,500,685,562],[685,562,685,568],[685,568,662,630,600,672,525,673],[525,673,265,678],[265,678,180,682,131,735,131,818],[131,818,131,890]];
  var S_B = [[437,183,265,183],[265,183,212,184,162,215,142,268],[142,268,142,285],[142,285,162,325,205,366,300,366],[300,366,533,366],[533,366,625,366,690,440,690,525],[690,525,690,605],[690,605,690,692,625,757,533,757],[533,757,265,763],[265,763,200,764,135,810,131,890],[131,890,131,890]];
  var D_A = [[556,96,790,96,980,285,980,525],[980,525,980,590],[980,590,980,830,780,1027,575,1027],[575,1027,131,1027]];
  var D_B = [[556,181,770,181,950,345,977,555],[977,555,977,568],[977,568,950,782,775,942,560,942],[560,942,131,942]];

  function at(s, t) {
    if (s.length === 4) return [s[0] + (s[2] - s[0]) * t, s[1] + (s[3] - s[1]) * t];
    var u = 1 - t, a = u*u*u, b = 3*u*u*t, c = 3*u*t*t, d = t*t*t;
    return [a*s[0] + b*s[2] + c*s[4] + d*s[6], a*s[1] + b*s[3] + c*s[5] + d*s[7]];
  }
  function strip(A, B) {
    var pts = [], len = 0, prev = null;
    for (var i = 0; i < A.length; i++) {
      for (var k = (i ? 1 : 0); k <= 48; k++) {
        var p = at(A[i], k / 48), q = at(B[i], k / 48);
        var m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if (prev) len += Math.hypot(m[0] - prev[0], m[1] - prev[1]);
        prev = m; pts.push({ p: p, q: q, m: m, l: len });
      }
    }
    var v = [];
    pts.forEach(function (o, j) {
      var a = pts[Math.max(0, j - 1)].m, b = pts[Math.min(pts.length - 1, j + 1)].m;
      var dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      var face = (o.q[1] - o.p[1]) / 85;
      [o.p, o.q].forEach(function (e, side) { v.push(e[0], e[1], o.l / len, side, dx / d, face); });
    });
    return new Float32Array(v);
  }
  function tri(pts) {
    var v = []; pts.forEach(function (p) { v.push(p[0], p[1], 0, 0.5, 1, 1); });
    return new Float32Array(v);
  }
  function buffer(data) {
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return { b: b, n: data.length / 6 };
  }

  var VS = [
    'attribute vec2 a_pos; attribute vec4 a_info;', // info: s, lado, tangente.x, face
    'uniform vec2 u_view, u_center, u_tilt; uniform float u_size, u_morph, u_time, u_scroll, u_phase, u_base, u_width;',
    'varying float v_s, v_light, v_face, v_m;',
    'void main(){',
    '  float s = a_info.x, side = a_info.y;',
    '  float m = smoothstep(0.0, 1.0, clamp(u_morph*1.5 - s*0.5, 0.0, 1.0));',
    // pose do logo, com leve profundidade
    '  vec3 l = vec3((a_pos - vec2(555.5, 561.0)) / 940.0 * u_size, sin(s*9.4 + u_phase)*u_size*0.07);',
    '  float cy = cos(u_tilt.x), sy = sin(u_tilt.x), cx = cos(u_tilt.y), sx = sin(u_tilt.y);',
    '  l = vec3(l.x*cy + l.z*sy, l.y, -l.x*sy + l.z*cy);',
    '  l = vec3(l.x, l.y*cx - l.z*sx, l.y*sx + l.z*cx);',
    '  float pl = 1.0 / (1.0 - l.z/1600.0);',
    '  vec2 logo = u_center + l.xy*pl;',
    // pose de caminho
    '  float t = u_time*0.22 + u_scroll*0.9 + u_phase;',
    '  float x = mix(-0.15, 1.15, s) * u_view.x;',
    '  float y = u_view.y*(u_base + 0.16*sin(s*5.2 + t) + 0.07*sin(s*11.0 - t*1.4));',
    '  float tw = s*7.0 + t*0.8 + sin(s*3.0 - t);',
    '  float w = u_view.y*u_width*(0.25 + 0.75*sin(3.14159*s));',
    '  vec2 flow = vec2(x + sin(tw)*w*0.25*(side-0.5), y + cos(tw)*w*(side-0.5));',
    '  vec2 p = mix(logo, flow, m);',
    '  v_s = s; v_m = m;',
    '  v_face = mix(a_info.w, cos(tw), m);',
    '  v_light = mix(abs(a_info.z), abs(cos(tw)), m);',
    '  gl_Position = vec4(p.x/u_view.x*2.0 - 1.0, 1.0 - p.y/u_view.y*2.0, 0.0, 1.0);',
    '}'].join('\n');
  var FS = [
    'precision highp float;',
    'uniform float u_time, u_draw, u_alpha, u_flat, u_fade;',
    'varying float v_s, v_light, v_face, v_m;',
    'void main(){',
    '  if (u_flat < 0.5 && 1.0 - v_s > u_draw) discard;',
    '  vec3 sombra = vec3(0.44, 0.27, 0.15), ouro = vec3(0.757, 0.506, 0.298), luz = vec3(0.93, 0.74, 0.53);',
    '  float k = clamp(v_light, 0.0, 1.0);',
    '  vec3 c = mix(sombra, ouro, 0.35 + 0.65*k);',
    '  float brilho = pow(max(0.0, sin(v_s*8.0 - u_time*0.9)), 6.0);',
    '  c = mix(c, luz, brilho*0.75*k);',
    '  if (v_face < 0.0) c *= 0.88;',
    '  float a = mix(1.0, u_alpha, v_m) * u_fade;',
    '  gl_FragColor = vec4(c*a, a);',
    '}'].join('\n');

  function shader(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { document.documentElement.classList.add('sem-webgl'); pause.hidden = true; return; }
  gl.useProgram(prog);
  var aPos = gl.getAttribLocation(prog, 'a_pos'), aInfo = gl.getAttribLocation(prog, 'a_info');
  gl.enableVertexAttribArray(aPos); gl.enableVertexAttribArray(aInfo);
  var U = {};
  ['view','center','tilt','size','morph','time','scroll','phase','base','width','draw','alpha','flat','fade'].forEach(function (n) {
    U[n] = gl.getUniformLocation(prog, 'u_' + n);
  });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  var s = buffer(strip(S_A, S_B)), d = buffer(strip(D_A, D_B));
  var setaS = buffer(tri([[436,89],[493,140],[436,189]])), setaD = buffer(tri([[557,92],[502,140],[557,189]]));

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var slots = [document.getElementById('slot-inicio'), document.getElementById('slot-fim')];
  var W = 0, H = 0, time = 0, last = null, paused = reduce, draw = reduce ? 1 : 0;
  var mouse = [0, 0], tilt = [0, 0], raf = 0;

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
    kick();
  }
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function bind(o) {
    gl.bindBuffer(gl.ARRAY_BUFFER, o.b);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(aInfo, 4, gl.FLOAT, false, 24, 8);
  }
  function ribbon(o, phase, base, width, alpha, fade) {
    bind(o);
    gl.uniform1f(U.phase, phase); gl.uniform1f(U.base, base); gl.uniform1f(U.width, width);
    gl.uniform1f(U.alpha, alpha); gl.uniform1f(U.fade, fade); gl.uniform1f(U.flat, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, o.n);
  }
  function frame(now) {
    raf = 0;
    var dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
    if (!paused) { time += dt; draw = Math.min(1, draw + dt / 2.2); }
    var r0 = slots[0].getBoundingClientRect(), r1 = slots[1].getBoundingClientRect();
    // com movimento reduzido o símbolo fica parado em cada posição, sem transformação
    var m0 = clamp(window.scrollY / (H * 0.75));
    var m1 = clamp((r1.top + r1.height / 2 - H * 0.68) / (H * 0.5));
    var fim = m1 < m0;
    var r = fim ? r1 : r0;
    var morph = reduce ? 0 : Math.min(m0, m1);
    var ease = 1 - Math.pow(1 - draw, 3);

    tilt[0] += (mouse[0] * 0.45 + Math.sin(time * 0.5) * 0.12 - tilt[0]) * 0.05;
    tilt[1] += (mouse[1] * -0.25 - tilt[1]) * 0.05;

    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.view, W, H);
    gl.uniform2f(U.center, r.left + r.width / 2, r.top + r.height / 2);
    gl.uniform2f(U.tilt, reduce ? 0 : tilt[0], reduce ? 0 : tilt[1]);
    gl.uniform1f(U.size, Math.min(r.width, r.height) * 0.94);
    gl.uniform1f(U.morph, morph); gl.uniform1f(U.time, time);
    gl.uniform1f(U.scroll, window.scrollY / H);
    gl.uniform1f(U.draw, ease);

    if (morph > 0.02) ribbon(s, 3.9, 0.52, 0.05, 0.24, clamp(morph * 1.2) * 0.9);
    ribbon(d, 0.0, 0.70, 0.13, 0.40, 1);
    ribbon(s, 2.1, 0.30, 0.09, 0.34, 1);

    // as duas pontas se encontram quando o símbolo está completo
    var fade = clamp(1 - morph * 3) * clamp((draw - 0.88) / 0.12);
    if (fade > 0) {
      gl.uniform1f(U.morph, 0); gl.uniform1f(U.flat, 1); gl.uniform1f(U.fade, fade);
      // cada ponta usa a mesma profundidade da fita em que está presa
      [[setaS, 2.1], [setaD, 0]].forEach(function (par) {
        bind(par[0]); gl.uniform1f(U.phase, par[1]);
        gl.drawArrays(gl.TRIANGLES, 0, par[0].n);
      });
    }
    if (!paused && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) { if (paused) last = null; raf = requestAnimationFrame(frame); } }

  window.addEventListener('resize', resize);
  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    mouse = [e.clientX / W * 2 - 1, e.clientY / H * 2 - 1];
  }, { passive: true });
  document.addEventListener('visibilitychange', function () { last = null; if (!document.hidden) kick(); });
  canvas.addEventListener('webglcontextlost', function () { document.documentElement.classList.add('sem-webgl'); });
  if (reduce) pause.hidden = true;
  pause.addEventListener('click', function () {
    paused = !paused; draw = 1; last = null;
    pause.textContent = paused ? 'Retomar animação' : 'Pausar animação';
    kick();
  });
  resize();
})();
