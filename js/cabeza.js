/*
  El pelo, la barba, el bigote y las cejas del cliente: miles de pelos dibujados en la GPU
  con WebGL2, sin librerías. Cada pelo guarda cuatro peinados (curvas de Bézier):
    0 enredado · 1 peinado y largo · 2 cortado · 3 con cera
  y el shader pasa de uno a otro. web.js decide cuánto según el scroll.
  La cara es un SVG normal (#cara) colocado debajo, con las mismas medidas:
  1 unidad = media anchura de la cara; el origen está entre los ojos y la nariz.
*/
(function () {
  const PELO = 0, BARBA = 1, BIGOTE = 2, CEJA = 3;

  const VERT = `#version 300 es
precision highp float;
uniform highp sampler2D uCurvas;    // 16 puntos por pelo: 4 peinados x 4 puntos
layout(location=0) in vec4 aAzar;
layout(location=1) in vec2 aTipo;   // x: zona, y: turno en el corte (0..1)
uniform float uSeg, uAspecto, uGrosor, uTiempo, uTrozo, uBorrar;
uniform float uPeine, uMaquina, uTijera, uCera, uVaiven;
uniform vec3 uSitio;                // x, y, escala
out vec3 vTan; out float vT, vY, vAncho; flat out vec4 vAzar; flat out vec2 vTipo; flat out vec3 vNor; out float vLargo;

vec3 bez(int e, float t){
  int f = gl_InstanceID, c = e * 4; float s = 1. - t;
  return texelFetch(uCurvas, ivec2(c, f), 0).xyz * s*s*s + texelFetch(uCurvas, ivec2(c+1, f), 0).xyz * 3.*s*s*t
       + texelFetch(uCurvas, ivec2(c+2, f), 0).xyz * 3.*s*t*t + texelFetch(uCurvas, ivec2(c+3, f), 0).xyz * t*t*t;
}
const float TC = .3;                // por dónde se corta el pelo largo

vec3 largo(float t){
  vec3 b = bez(1, t);
  vec3 a = bez(0, t);
  float m = aAzar.w * 40.;
  float suelto = smoothstep(0., .45, t) * (aTipo.x < 1.5 ? 1. : .28);
  a.x += suelto * (.13 * sin(t * 8. + floor(m)) + .06 * sin(t * 17. + m + aAzar.x * 2.) + .02 * sin(t * 29. + aAzar.y * 6.28));
  a.y += suelto * (.09 * sin(t * 10. + floor(m) * 1.7) + .03 * sin(t * 21. + aAzar.z * 6.28));
  b.x += .025 * sin(t * 7. + floor(m)) * t;
  // Peinado por encima de donde va el peine
  vec3 p = mix(a, b, smoothstep(uPeine - .06, uPeine + .22, mix(a.y, b.y, .5)));
  float aire = t * t * (aTipo.x < 1.5 ? 1. : .15);
  p.x += aire * (uVaiven + .035 * sin(uTiempo * 1.1 + p.y * 1.6 + aAzar.w * 3.));
  return p;
}
vec3 pelo(float t, float corte, float tras){
  if (corte < .5) return largo(t);
  vec3 c = bez(2, t);
  if (aTipo.x > 1.5 && aTipo.x < 2.5) c = mix(c, bez(3, t), smoothstep(aAzar.x * .25, .75 + aAzar.x * .25, uCera));
  c.x += t * t * uVaiven * .1;
  return mix(largo(t * TC), c, smoothstep(0., .4, tras));
}

void main(){
  float u = floor(float(gl_VertexID) * .5) / uSeg, lado = float(gl_VertexID & 1) * 2. - 1.;
  float reloj = aTipo.x < .5 ? uMaquina : uTijera;
  float tras = reloj - aTipo.y, corte = step(0., tras) * step(.0001, reloj), caida = clamp(tras / .6, 0., 1.);
  bool trozo = uTrozo > .5;
  if (trozo && (corte < .5 || caida >= 1. || aTipo.x > 1.5)) { gl_Position = vec4(3., 3., 3., 1.); return; }

  vec3 p, q;
  if (trozo) {
    float t = mix(TC, 1., u);
    p = largo(t); q = largo(t + .02);
    vec3 c = largo(.6);
    float g = caida * (fract(aAzar.w * 7.) - .5) * 3.2; mat2 r = mat2(cos(g), sin(g), -sin(g), cos(g));
    p.xy = c.xy + r * (p.xy - c.xy); q.xy = c.xy + r * (q.xy - c.xy);
    vec2 d = vec2(caida * (aAzar.x - .5) * .7, -caida * caida * 5.4 + caida * .2);
    p.xy += d; q.xy += d;
  } else { p = pelo(u, corte, tras); q = pelo(u + .02, corte, tras); }

  vec3 tn = q - p; vLargo = length(tn) * 50.;
  tn = normalize(tn + vec3(0., -1e-5, 0.));
  float fin = trozo ? 1. - uBorrar * smoothstep(.12, .4, caida) : mix(1., .3, smoothstep(.7, 1., u));
  vec2 nor = normalize(vec2(-tn.y, tn.x) + 1e-5);
  vec2 xy = uSitio.xy + p.xy * uSitio.z + nor * lado * uGrosor * fin * (.65 + .7 * aAzar.y) * mix(.58, 1., smoothstep(.12, .45, vLargo));
  gl_Position = vec4(xy.x / uAspecto, xy.y, -p.z * .3, 1.);
  vec3 raiz = texelFetch(uCurvas, ivec2(0, gl_InstanceID), 0).xyz;
  vNor = normalize(vec3(raiz.x * .95, raiz.y * .5, .8));
  vTan = tn; vT = u; vY = p.y; vAncho = lado; vAzar = aAzar; vTipo = aTipo;
}`;

  const FRAG = `#version 300 es
precision highp float;
in vec3 vTan; in float vT, vY, vAncho, vLargo; flat in vec4 vAzar; flat in vec2 vTipo; flat in vec3 vNor;
uniform vec3 uNatural, uTonoA, uTonoB; uniform float uTinte, uCambio;
out vec4 color;
void main(){
  vec3 T = normalize(vTan), N = normalize(vNor + vec3(vAncho * .1, 0., 0.));
  vec3 L = normalize(vec3(-.5, .62, .6)), H = normalize(L + vec3(0., 0., 1.));
  // El tinte baja de arriba abajo
  float y = vY + (vAzar.x - .5) * .3, frente = mix(2.5, -3., uTinte), frente2 = mix(2.5, -3., uCambio);
  float cana = step(vTipo.x > .5 ? .7 : .84, vAzar.z);
  vec3 natural = mix(uNatural, vec3(.42, .40, .38), cana);
  vec3 base = mix(natural, mix(uTonoA, uTonoB, smoothstep(frente2, frente2 + .2, y)), smoothstep(frente, frente + .16, y));
  float mecha = fract(floor(vAzar.w * 40.) * .618);
  base *= .72 + .42 * vAzar.y + .22 * (mecha - .5);

  // Kajiya-Kay: el brillo del pelo depende de su dirección
  float tl = dot(T, L);
  float dif = sqrt(max(0., 1. - tl * tl)) * (.5 + .5 * max(0., dot(N, L)));
  float d1 = dot(normalize(T + N * (.12 + (vAzar.x - .5) * .3)), H), d2 = dot(normalize(T + N * (-.1 + (vAzar.y - .5) * .35)), H);
  float b1 = pow(sqrt(max(0., 1. - d1 * d1)), 110.), b2 = pow(sqrt(max(0., 1. - d2 * d2)), 22.);
  float sombra = mix(.38, 1., smoothstep(0., .45, vT)) * mix(.6, 1., mecha);
  sombra = mix(1., sombra, smoothstep(.15, .5, vLargo));
  vec3 c = base * (.24 + 1.05 * dif) + base * b2 * .7 + mix(vec3(1.), base, .4) * b1 * .3 * vAzar.x;
  color = vec4(pow(c * sombra, vec3(1. / 2.2)), 1.);
}`;

  const lineal = hex => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
  function azar(s) {
    return () => {
      s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---- Barbero: dónde nace cada pelo y qué forma toma en cada peinado ---- */
  function peinar(n) {
    const r = azar(11), curvas = new Float32Array(n * 64), datos = new Float32Array(n * 6);
    const j = a => (r() - .5) * 2 * a;
    const zona = i => { const k = (i * .61803) % 1; return k < .54 ? PELO : k < .9 ? BARBA : k < .97 ? BIGOTE : CEJA; };
    const caraAncho = y => y > -.45 ? 1 : Math.sqrt(Math.max(0, 1 - ((-.45 - y) / 1) ** 2));

    for (let i = 0; i < n; i++) {
      const z = zona(i), a = [r(), r(), r(), r()];
      let x, y, turno, e;
      if (z === PELO) {
        const lateral = r() < .24;
        if (lateral) {
          const s = r() < .5 ? -1 : 1; y = -.08 + r() * .82; x = s * (1.0 - r() * .13 - Math.max(0, y - .3) * .3);
        } else {
          x = (r() * 2 - 1) * .93;
          const bajo = .8 - .72 * Math.abs(x) ** 4, alto = .25 + 1.1 * Math.sqrt(1 - (x / 1.02) ** 2);
          y = bajo + (alto - bajo) * r();
        }
        const s = x + j(.12) < 0 ? -1 : 1, ax = Math.abs(x), v = Math.min(1, Math.max(0, (y - .7) / .65));
        const k = .25 + .5 * (1 - v) + r() * .25, fleco = !lateral && r() < .16;
        const largo = [
          fleco ? [[x, y, k], [x + s * .1, y + .3, k + .3], [s * (.15 + r() * .5), .75, k + .5], [s * (.2 + r() * .6), .28 - r() * .55, k + .4]]
            : [[x, y, k], [x + s * .22, y + .3 + r() * .25, k + .2], [s * (1.3 + r() * .4), .75 + j(.3), k + .1], [s * (1.12 + r() * .55), -.55 - r() * .85, k - .1]],
          [[x, y, k], [x + s * .3, y + .22, k + .2], [s * (1.18 + r() * .14), .7, k + .1], [s * (1.05 + r() * .24), -.95 - r() * .22, k - .1]]
        ];
        let corto;
        if (lateral || ax > .84) {        // degradado: más corto cuanto más abajo
          const l = .035 + .11 * Math.max(0, y + .05), d = Math.sign(x);
          corto = [[x, y, k], [x + d * .012, y - l * .3, k], [x + d * .016, y - l * .7, k], [x + d * .012, y - l, k]];
        } else {                          // tupé hacia arriba y a un lado
          const alza = (.66 - .3 * v) * (1 - .42 * ax * ax) + j(.05);
          corto = [[x, y, k], [x - .05, y + alza * .75, k + .22], [x + .08, y + alza * 1.12, k + .16], [x + .38 + j(.06) - .16 * v, y + alza * .82, k]];
        }
        e = [largo[0], largo[1], corto, corto];
        turno = Math.min(1, Math.max(.02, (Math.PI - Math.atan2(Math.max(y, -.05), x)) / Math.PI));
      } else if (z === BARBA) {
        let ax, ok = false;
        while (!ok) {
          x = r() * 2 - 1; y = .08 - r() * 1.5; ax = Math.abs(x);
          const mejilla = ax > .32 ? -.62 + .72 * ((ax - .32) / .66) ** 2.3 : -.62;
          ok = ax < caraAncho(y) * .99 && y < mejilla && (x / .37) ** 2 + ((y + .68) / .17) ** 2 > 1;
        }
        const k = .55 + .4 * (1 - ax) + r() * .28, abajo = Math.max(0, Math.min(1, (-.35 - y) / 1));
        const fin = -2.3 + ax * 1.05 + j(.16);
        const cae = [[x, y, k], [x * 1.12, y - .3, k + .12], [x * 1.18, y + (fin - y) * .62, k + .1], [x * .82 + j(.06), fin, k]];
        const loco = [[x, y, k], [x * 1.25 + j(.2), y - .25, k + .15], [x * 1.4 + j(.4), y + (fin - y) * .6, k + .1], [x * 1.15 + j(.4), fin + j(.22), k]];
        const l = (.07 + .5 * abajo * abajo * (1 - .55 * ax)) * (.88 + r() * .14);
        const corto = [[x, y, k], [x * 1.02, y - l * .35, k + .05], [x * 1.02, y - l * .7, k + .05], [x * (1 - .2 * abajo), y - l, k]];
        e = [loco, cae, corto, corto]; turno = Math.ceil(Math.min(.99, Math.max(.01, (1 - x) / 2)) * 4) / 4;
      } else if (z === BIGOTE) {
        x = (r() * 2 - 1) * .4; const ax = Math.abs(x), s = x < 0 ? -1 : 1, g = r();
        y = -.41 - g * .13 - ax * .16; const k = 1.25 + r() * .15;
        const cae = [[x, y, k], [x + s * .07, y - .1, k + .05], [x * 1.25 + s * .08, y - .28, k + .05], [x * 1.3 + s * .1 + j(.03), -.86 - r() * .14, k]];
        const loco = cae.map((p, q) => q ? [p[0] + j(.12), p[1] + j(.08), p[2]] : p);
        const corto = [[x, y, k], [x + s * .1, y - .03, k + .05], [x + s * .2, y - .1, k + .04], [s * (.36 + .22 * r() + ax * .2), -.66 - g * .07, k]];
        const cera = [[x, y, k], [s * (.3 + ax * .3), -.62 - g * .07, k + .05], [s * (1.0 + j(.02)), -.9 - g * .05, k + .05], [s * (.8 + j(.02)), -.24 + j(.03), k + .02]];
        e = [loco, cae, corto, cera]; turno = .6;
      } else {
        const s = r() < .5 ? -1 : 1, u = r(); x = s * (.17 + u * .44); y = .31 + .1 * Math.sin(u * 2.4) + j(.035); const k = .9, l = .13;
        const f = [[x, y, k], [x + s * l * .3, y + .035, k], [x + s * l * .7, y + .035, k], [x + s * l, y, k]];
        const loco = f.map((p, q) => [p[0] + q * j(.03), p[1] + q * (.02 + j(.025)), k]);
        e = [loco, loco, f, f]; turno = .5;
      }
      e.flat().forEach((p, q) => curvas.set([p[0], p[1], p[2], 0], i * 64 + q * 4));
      datos.set([...a, z, turno], i * 6);
    }
    return { curvas, datos };
  }

  function crear(lienzo, { ligero, quieto }) {
    const gl = lienzo.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    const MAX = Math.min(ligero ? 3200 : 7000, gl.getParameter(gl.MAX_TEXTURE_SIZE)), SEG = ligero ? 22 : 30;
    const modelo = peinar(MAX);
    let u, cuantos = MAX, perdido = false;

    function preparar() {
      const prog = gl.createProgram();
      for (const [tipo, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const s = gl.createShader(tipo);
        gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) { console.error(gl.getShaderInfoLog(s)); return false; }
      }
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return false; }
      gl.useProgram(prog);
      u = new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(prog, k) });
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 16, MAX, 0, gl.RGBA, gl.FLOAT, modelo.curvas);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, modelo.datos, gl.STATIC_DRAW);
      [[0, 4, 0], [1, 2, 16]].forEach(([loc, tam, desde]) => {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, tam, gl.FLOAT, false, 24, desde);
        gl.vertexAttribDivisor(loc, 1);
      });
      gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
      return true;
    }
    if (!preparar()) return null;
    lienzo.addEventListener('webglcontextlost', ev => { ev.preventDefault(); perdido = true; });
    lienzo.addEventListener('webglcontextrestored', () => { perdido = !preparar(); });

    // Un muelle da peso a la melena
    let pos = 0, vel = 0, xAntes = null, reloj = 0, lentos = 0, vistos = 0;
    function fisica(dt, e) {
      xAntes ??= e.x;
      const dx = e.x - xAntes; xAntes = e.x;
      if (quieto) return;
      reloj += dt;
      vel += Math.max(-.2, Math.min(.2, -dx)) * 14 + e.scroll * Math.sin(reloj * 3) * .06 + e.empuje * dt * 6;
      for (let r = Math.min(dt, .05); r > 0; r -= .008) { vel += (-pos * 46 - vel * 4.2) * .008; pos += vel * .008; }
      pos = Math.max(-.45, Math.min(.45, pos));
    }
    // Si el equipo no llega, menos pelos y algo más gruesos
    function vigilar(dt) {
      if (dt > .2) return;
      vistos++; if (dt > .026) lentos++;
      if (vistos < 50) return;
      if (lentos > 25 && cuantos > 1500) cuantos = Math.round(cuantos * .7);
      vistos = lentos = 0;
    }
    return {
      medir() {
        const d = Math.min(devicePixelRatio || 1, ligero ? 2 : 1.75);
        const w = Math.round(lienzo.clientWidth * d), h = Math.round(lienzo.clientHeight * d);
        if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
      },
      dibujar(e, dt) {
        if (perdido) return;
        fisica(dt, e); vigilar(dt);
        const w = lienzo.width, h = lienzo.height, f = (n, v) => gl.uniform1f(u[n], v);
        gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        f('uSeg', SEG); f('uAspecto', w / h); f('uTiempo', reloj); f('uVaiven', pos); f('uBorrar', e.borrar);
        f('uGrosor', Math.max(e.escala * .0085 * Math.sqrt(7000 / cuantos), 1.1 / h));
        gl.uniform3f(u.uSitio, e.x, e.y, e.escala);
        f('uPeine', e.peine); f('uMaquina', e.maquina); f('uTijera', e.tijera); f('uCera', e.cera);
        f('uTinte', e.tinte); f('uCambio', e.cambio);
        gl.uniform3fv(u.uNatural, lineal('#5a3d2b')); gl.uniform3fv(u.uTonoA, lineal(e.tonoA)); gl.uniform3fv(u.uTonoB, lineal(e.tonoB));
        f('uTrozo', 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, cuantos);
        const cae = c => c > 0 && c < 1.65;
        if (cae(e.maquina) || cae(e.tijera)) { f('uTrozo', 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, cuantos); }
      }
    };
  }

  // Sin WebGL2: las mismas curvas dibujadas en 2D
  function respaldo(lienzo) {
    const c = lienzo.getContext('2d'), N = 1500, m = peinar(N);
    const orden = [...Array(N).keys()].sort((a, b) => m.curvas[a * 64 + 2] - m.curvas[b * 64 + 2]);
    return {
      medir() { lienzo.width = lienzo.clientWidth; lienzo.height = lienzo.clientHeight; },
      dibujar(e) {
        const H = lienzo.height / 2, X = lienzo.width / 2 + e.x * H, Y = H - e.y * H, S = e.escala * H;
        c.clearRect(0, 0, lienzo.width, lienzo.height); c.lineWidth = Math.max(1, S * .022);
        for (const i of orden) {
          const [, y, , , z, turno] = m.datos.subarray(i * 6, i * 6 + 6);
          const reloj = z === PELO ? e.maquina : e.tijera;
          const est = reloj > turno ? (z === BIGOTE && e.cera > .5 ? 3 : 2) : e.peine < 0 ? 1 : 0;
          const p = q => [X + m.curvas[i * 64 + est * 16 + q * 4] * S, Y - m.curvas[i * 64 + est * 16 + q * 4 + 1] * S];
          c.globalAlpha = .55 + .45 * y; c.strokeStyle = e.tinte > .5 ? e.tonoB : '#5a3d2b';
          c.beginPath(); c.moveTo(...p(0)); c.bezierCurveTo(...p(1), ...p(2), ...p(3)); c.stroke();
        }
      }
    };
  }
  window.Cabeza = { crear, respaldo };
})();
