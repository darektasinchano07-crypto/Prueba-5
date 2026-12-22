/* Une el scroll con el cliente, la carta de color y la cita. */
(function () {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const raiz = document.documentElement;
  raiz.classList.add('js');
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tactil = matchMedia('(pointer: coarse)').matches;
  const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const tramo = (v, a, b) => limitar((v - a) / (b - a));
  const suave = v => v * v * (3 - 2 * v);
  const mezcla = (a, b, t) => a + (b - a) * t;

  /* ---------- Scroll suave (Lenis) con anclas ---------- */
  let lenis = null;
  if (!quieto) {
    lenis = new Lenis({ autoRaf: false, lerp: .12 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const pasos = $$('.paso');
  // Al saltar a un paso se llega a la mitad, con la animación a la vista
  function destino(el) {
    const y = el.getBoundingClientRect().top + scrollY;
    if (el.classList.contains('paso') && el.id !== 'inicio') return y + (el.offsetHeight - innerHeight) * .5;
    return el.id === 'inicio' ? 0 : y - (el.id === 'cita' ? 0 : 66);
  }
  function irA(el) {
    const y = destino(el);
    if (lenis) lenis.scrollTo(y, { duration: limitar(Math.abs(y - scrollY) / 2600, .7, 1.8), easing: t => 1 - Math.pow(1 - t, 4) });
    else scrollTo(0, y);
  }
  document.addEventListener('click', ev => {
    const a = ev.target.closest('a[href^="#"]');
    if (!a || ev.metaKey || ev.ctrlKey) return;
    const el = document.getElementById(a.hash.slice(1));
    if (!el) return;
    ev.preventDefault();
    if (a.dataset.servicio) elegirServicio(a.dataset.servicio);
    irA(el);
    history.replaceState(null, '', a.hash);
    el.tabIndex = -1; el.focus({ preventScroll: true }); el.style.outline = 'none';
  });

  /* ---------- El cliente ---------- */
  let lienzo = $('#pelo');
  const ligero = tactil || innerWidth < 821 || (navigator.hardwareConcurrency || 8) <= 4;
  let cabeza = Cabeza.crear(lienzo, { ligero, quieto });
  if (!cabeza) {
    const otro = lienzo.cloneNode(); lienzo.replaceWith(otro); lienzo = otro;
    cabeza = Cabeza.respaldo(lienzo);
  }

  const tinte = { tonoA: '#d2521c', tonoB: '#d2521c', cambio: 1, forzar: 0 };
  // peine: altura del peine en la cara. maquina y tijera: 0 a 1.7 (cortar y caer).
  const e = { peine: 3, maquina: 0, tijera: 0, cera: 0, tinte: 0, scroll: 0, empuje: 0 };
  const medida = {};
  const cara = $('#cara'), peine = $('#peine'), maquina = $('#maquina'), tijeras = $('#tijeras');
  const hojaA = $('#hoja-a'), hojaB = $('#hoja-b'), pupilas = $('#pupilas'), parA = $('#parpado-a'), parB = $('#parpado-b');
  const enlaces = $$('.etapas a'), etapas = $('.etapas');
  let cambio = true;

  function medir() {
    const w = lienzo.clientWidth, h = lienzo.clientHeight, asp = w / h, movil = innerWidth < 821;
    const techo = 1 - 2 * 68 / h;                       // justo bajo la cabecera
    let escala = Math.min(.42, asp * .24);
    if (movil) {
      // La cabeza ocupa lo que deja libre el texto más alto
      const libre = Math.min(...pasos.map(p => $('.texto', p).firstElementChild.offsetTop));
      escala = Math.max(.12, Math.min((techo - 1 + 2 * libre / h) / 4.1, asp / 1.72));
    }
    Object.assign(medida, { w, h, movil, escala, y: movil ? techo - escala * 1.75 : .07, der: movil ? 0 : asp * .45, izq: movil ? 0 : -asp * .45 });
    const u = medida.u = escala * h / 2;                // píxeles por unidad de la cara
    cara.style.width = 6 * u + 'px';
    peine.style.width = 6.2 * u + 'px';
    maquina.style.width = 1.05 * u + 'px';
    tijeras.style.width = Math.max(3.2 * u, 170) + 'px';
    cabeza.medir();
    cambio = true;
  }

  // entra: el paso llega a su sitio. dentro: avance mientras el texto está fijo.
  const avances = pasos.map((el, i) => ({
    el, texto: $('.texto', el),
    entra: i ? ScrollTrigger.create({ trigger: el, start: 'top bottom', end: 'top top' }) : { progress: 1 },
    dentro: ScrollTrigger.create({ trigger: el, start: 'top top', end: 'bottom bottom' }),
    sale: ScrollTrigger.create({ trigger: el, start: 'bottom bottom', end: 'bottom top' })
  }));
  const final = ScrollTrigger.create({ trigger: '#cita', start: 'top bottom', end: 'top top' });
  const curva = ScrollTrigger.create({ trigger: '#recorrido', start: 'top top', end: 'bottom top' });
  const escalon = v => (quieto ? (v > .02 ? 1 : 0) : v);

  // El estado sale siempre de la posición del scroll: se puede ir y volver
  // o saltar a cualquier punto sin que nada se descoloque.
  function calcular() {
    const [, p1, p2, p3, p4, p5] = avances.map(a => a.dentro.progress);
    const en = avances.map(a => suave(a.entra.progress)), { der, izq } = medida;
    let x = mezcla(mezcla(mezcla(der, izq, en[2]), der, en[3]), izq, en[5]);
    e.peine = mezcla(2.3, -2.9, quieto ? escalon(p1) : tramo(p1, .1, .88));
    e.maquina = quieto ? (p2 > .02 ? 1.7 : 0) : tramo(p2, .08, 1) * 1.7;
    e.tijera = quieto ? (p3 > .02 ? 1.7 : 0) : tramo(p3, .1, 1) * 1.7;
    // La carta tiñe aunque aún no se haya bajado lo suficiente
    e.tinte = Math.max(escalon(tramo(p4, .05, .6)), tinte.forzar * suave(en[4]));
    e.cera = escalon(tramo(p5 + (en[5] - 1) * .2, .05, .75));
    if (final.progress > 0) x = der;
    Object.assign(e, { x, y: medida.y, escala: medida.escala, borrar: medida.movil ? 1 : 0, tonoA: tinte.tonoA, tonoB: tinte.tonoB, cambio: tinte.cambio });
    return { p1, p2, p3 };
  }

  function utiles({ p1, p2, p3 }) {
    const { w, h, u, y } = medida;
    const X = v => w / 2 + e.x * h / 2 + v * u, Y = v => (1 - y) * h / 2 - v * u;
    gsap.set(cara, { x: X(-3), y: Y(2) });
    // La sombra del pelo corto sobre la piel también coge el tono
    const pct = Math.round(limitar(e.tinte * 1.4 - .2) * 100);
    if (pct !== medida.pct) { medida.pct = pct; cara.style.color = `color-mix(in srgb, var(--pelo) ${pct}%, #5b3a2c)`; }

    const poner = (el, ve) => { el.style.visibility = ve && !quieto ? 'visible' : 'hidden'; return ve && !quieto; };
    if (poner(peine, p1 > 0 && p1 < 1)) {
      const esc = 6.2 * u / 620, fuera = 1 - suave(tramo(p1, 0, .12)) + suave(tramo(p1, .88, 1));
      gsap.set(peine, { x: X(-1.75) + fuera * (w - X(-1.75) + 20), y: Y(e.peine) - 90 * esc, rotation: Math.sin(p1 * 9) * 1.6 });
    }
    if (poner(maquina, p2 > 0 && p2 < 1)) {
      // La máquina rodea la cabeza de izquierda a derecha con la cuchilla hacia dentro
      const c = limitar(e.maquina), an = Math.PI * (1.02 - c * 1.04), fuera = 1 - suave(tramo(p2, 0, .09)) + suave(tramo(p2, .62, .8));
      const r = 1 + fuera * 2.6, esc = 1.05 * u / 120;
      gsap.set(maquina, {
        x: X(Math.cos(an) * 1.12 * r) - 60 * esc, y: Y(.12 + Math.sin(an) * 1.26 * r) - 10 * esc,
        transformOrigin: `${60 * esc}px ${10 * esc}px`, rotation: 270 - an * 180 / Math.PI + (Math.sin(c * 60) * 1.5)
      });
    }
    if (poner(tijeras, p3 > 0 && p3 < 1)) {
      // Entran por la derecha, en espejo; cada cierre es un tijeretazo
      const c = limitar(e.tijera), an = tijeras.clientWidth, esc = an / 380;
      const fuera = 1 - suave(tramo(p3, 0, .1)) + suave(tramo(p3, .68, .86));
      const punta = X(1.15 - c * 2.2);
      gsap.set(tijeras, { x: punta - 12 * esc + fuera * (w - punta + 20), y: Y(-1.98) - 90 * esc, scaleX: -1 });
      const abre = e.tijera > 1 ? 14 : 3 + 19 * Math.abs(Math.sin(Math.PI * 4 * c)) + (p3 < .1 ? 12 : 0);
      hojaA.setAttribute('transform', `rotate(${-abre})`);
      hojaB.setAttribute('transform', `rotate(${abre})`);
    }
  }

  /* Los ojos siguen al útil que esté trabajando o al puntero; parpadea y al final guiña */
  let mira = [0, 0], raton = null, guino = 0, parpadeo = 3;
  function gesto(dt, { p1, p2, p3 }) {
    let mx = 0, my = 0;
    const { w, h, u, y } = medida, cx = w / 2 + e.x * h / 2, cy = (1 - y) * h / 2;
    if (p1 > 0 && p1 < 1) my = limitar(-e.peine / 1.6, -1, 1);
    else if (p2 > 0 && p2 < .7) { const an = Math.PI * (1 - limitar(e.maquina)); mx = Math.cos(an); my = -Math.sin(an); }
    else if (p3 > 0 && p3 < .7) { mx = .7 - 1.4 * limitar(e.tijera); my = 1; }
    else if (raton) { mx = limitar((raton[0] - cx) / (u * 3), -1, 1); my = limitar((raton[1] - cy) / (u * 3), -1, 1); }
    const k = 1 - Math.pow(.002, dt);
    mira = [mezcla(mira[0], mx, k), mezcla(mira[1], my, k)];
    pupilas.setAttribute('transform', `translate(${(mira[0] * 7).toFixed(2)} ${(mira[1] * 3.6).toFixed(2)})`);
    parpadeo -= dt; if (parpadeo < -.2) parpadeo = 2.5 + Math.random() * 3.5;
    const cierra = parpadeo < 0 ? Math.sin(-parpadeo / .2 * Math.PI) : 0;
    guino = mezcla(guino, e.cera > .8 && e.cera < 1 ? 1 : 0, k);
    const par = (el, v) => el.setAttribute('transform', `translate(0 ${(-20 * (1 - v)).toFixed(2)}) scale(1 ${Math.max(.001, v).toFixed(3)})`);
    par(parA, cierra); par(parB, Math.max(cierra, guino));
  }

  function textos() {
    avances.forEach((a, i) => {
      const o = i === avances.length - 1 ? 1 : 1 - tramo(a.sale.progress, .08, .42);
      const v = Math.min(o, i ? tramo(a.entra.progress, .5, .85) : 1).toFixed(2);
      if (a.v !== v) { a.v = v; a.texto.style.opacity = v; a.texto.style.pointerEvents = v > 0 ? '' : 'none'; }
      if (i) {
        const p = (.35 * a.entra.progress + .65 * a.dentro.progress).toFixed(3);
        if (a.p !== p) {
          a.p = p; enlaces[i - 1].style.setProperty('--p', p);
        }
      }
    });
    let act = -1;
    avances.forEach((a, i) => { if (i && a.entra.progress > .5) act = i - 1; });
    enlaces.forEach((n, i) => i === act ? n.setAttribute('aria-current', 'step') : n.removeAttribute('aria-current'));
    etapas.classList.toggle('fuera', avances[5].sale.progress > .02);
  }

  /* Puntero: rozar el pelo lo mueve */
  let golpe = 0;
  addEventListener('pointermove', ev => {
    if (quieto || !medida.h) return;
    const { w, h, u } = medida;
    if (raton && Math.abs(ev.clientX - (w / 2 + e.x * h / 2)) < 2.2 * u) golpe = limitar(golpe + (ev.clientX - raton[0]) / u * 1.4, -3, 3);
    raton = [ev.clientX, ev.clientY];
  }, { passive: true });
  addEventListener('pointerdown', () => { raton = null; }, { passive: true });

  ScrollTrigger.addEventListener('refresh', () => { cambio = true; });
  addEventListener('scroll', () => { cambio = true; }, { passive: true });
  let yAntes = scrollY, vis = true, pasosP = { p1: 0, p2: 0, p3: 0 };
  gsap.ticker.add((t, ms) => {
    const dt = Math.min(ms / 1000, .25), y = scrollY;
    const v = (y - yAntes) / innerHeight / Math.max(dt, .008); yAntes = y;
    // Solo se dibuja cuando se ve: en el recorrido y en la cita
    const ahora = curva.progress < 1 || final.progress > 0;
    if (ahora !== vis) { vis = ahora; lienzo.style.visibility = cara.style.visibility = vis ? '' : 'hidden'; }
    if (cambio) { pasosP = calcular(); utiles(pasosP); textos(); }
    if (vis && !document.hidden && (!quieto || cambio)) {
      e.scroll = limitar(v, -3, 3);
      golpe *= Math.pow(.002, dt); e.empuje = golpe;
      gesto(quieto ? 0 : dt, pasosP);
      cabeza.dibujar(e, dt);
    }
    cambio = false;
  });

  medir();
  let anchoAntes = innerWidth;
  addEventListener('resize', () => {
    // En móvil la barra del navegador cambia el alto: no se recoloca nada por eso
    if (tactil && innerWidth === anchoAntes) return;
    anchoAntes = innerWidth; medir();
  });
  document.fonts?.ready.then(() => { medir(); ScrollTrigger.refresh(); });

  /* ---------- Carta de color: tiñe al cliente y la web ---------- */
  function ponerTono(op, animar) {
    const d = op.dataset, largo = d.nombre + (/^\d/.test(d.num) ? ' ' + d.num : '');
    raiz.style.setProperty('--tinte', d.fondo);
    raiz.style.setProperty('--sobre-tinte', d.texto);
    raiz.style.setProperty('--pelo', d.pelo);
    $('#tono-nombre').textContent = d.nombre;
    $('#tono-num').textContent = d.num;
    $('#cita-tono').textContent = largo;
    tinte.nombre = largo;
    gsap.killTweensOf(tinte);
    // Si se cambia a mitad de camino, parte del tono que más se ve
    tinte.tonoA = tinte.cambio > .5 ? tinte.tonoB : tinte.tonoA;
    tinte.tonoB = d.pelo;
    if (!animar || quieto) { tinte.cambio = 1; if (animar) tinte.forzar = 1; cambio = true; return; }
    if (e.tinte < .05) tinte.tonoA = d.pelo;
    tinte.cambio = 0;
    gsap.to(tinte, { cambio: 1, duration: 1.3, ease: 'power2.out', onUpdate: () => { cambio = true; } });
    gsap.to(tinte, { forzar: 1, duration: 1.3, ease: 'power2.out' });
  }
  const tonos = $$('.tono input');
  tonos.forEach(r => r.addEventListener('change', () => { ponerTono(r, true); $('#quiero-tono').checked = true; }));
  ponerTono(tonos.find(r => r.checked), false);

  /* ---------- Cabecera del color de cada banda ---------- */
  const cabecera = $('.cabecera');
  $$('[data-barra]').forEach(b => ScrollTrigger.create({
    trigger: b, start: 'top 34px', end: 'bottom 34px',
    onToggle: s => { if (s.isActive) cabecera.dataset.barra = b.dataset.barra; else if (cabecera.dataset.barra === b.dataset.barra) delete cabecera.dataset.barra; }
  }));

  /* ---------- Cuándo volver: las hebras crecen ---------- */
  if (!quieto) {
    gsap.from('.crece svg', {
      clipPath: 'inset(0 100% 0 0)', ease: 'none', stagger: .12,
      scrollTrigger: { trigger: '.crece', start: 'top 85%', end: 'bottom 88%', scrub: .6 }
    });
    gsap.from('.pie .gigante', { yPercent: 38, ease: 'none', scrollTrigger: { trigger: '.pie', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  }

  /* ---------- Horario en directo (hora de la península) ---------- */
  const HORARIO = { 2: [10, 20], 3: [10, 20], 4: [10, 20], 5: [10, 20], 6: [9, 15] };
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  (function () {
    const m = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Madrid' }));
    const d = m.getDay(), h = m.getHours() + m.getMinutes() / 60, hoy = HORARIO[d];
    let txt;
    if (hoy && h >= hoy[0] && h < hoy[1]) txt = `Abierto ahora, hasta las ${hoy[1]}:00`;
    else if (hoy && h < hoy[0]) txt = `Hoy abrimos a las ${hoy[0]}:00`;
    else { let s = (d + 1) % 7, n = 1; while (!HORARIO[s]) { s = (s + 1) % 7; n++; } txt = `Cerrado ahora. Abrimos ${n === 1 ? 'mañana' : 'el ' + DIAS[s]} a las ${HORARIO[s][0]}:00`; }
    $('[data-abierto]').textContent = txt;
  })();

  /* ---------- Cita ---------- */
  const form = $('#form-cita'), listo = $('.listo'), dia = $('#dia'), servicio = $('#servicio');
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const deIso = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
  dia.min = iso(new Date());
  function elegirServicio(s) { volver(); servicio.value = s; error(servicio, ''); }
  function volver() { listo.hidden = true; form.hidden = false; }

  function error(campo, txt) {
    const id = campo.id + '-error';
    let s = document.getElementById(id);
    if (!txt) { s?.remove(); campo.removeAttribute('aria-invalid'); campo.removeAttribute('aria-describedby'); return; }
    if (!s) { s = document.createElement('span'); s.id = id; s.className = 'error'; campo.after(s); }
    s.textContent = txt;
    campo.setAttribute('aria-invalid', 'true'); campo.setAttribute('aria-describedby', id);
  }
  const reglas = {
    nombre: v => v.trim() ? '' : 'Escribe tu nombre para saber a quién esperamos.',
    servicio: v => v ? '' : 'Elige un servicio. Si dudas, pon «Corte clásico».',
    dia: v => {
      if (!v) return 'Elige un día.';
      if (v < iso(new Date())) return 'Ese día ya ha pasado. Elige otro.';
      return HORARIO[deIso(v).getDay()] ? '' : 'Domingos y lunes cerramos. Elige otro día.';
    }
  };
  const campos = Object.keys(reglas).map(id => document.getElementById(id));
  campos.forEach(c => c.addEventListener('change', () => { if (c.value) error(c, reglas[c.id](c.value)); }));
  // Sábado solo se abre por la mañana
  const tarde = $('input[value="por la tarde"]');
  dia.addEventListener('change', () => {
    const sabado = dia.value && deIso(dia.value).getDay() === 6;
    tarde.disabled = sabado; tarde.nextElementSibling.style.opacity = sabado ? .4 : '';
    if (sabado && tarde.checked) $('input[value="por la mañana"]').checked = true;
  });

  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const malos = campos.filter(c => { const t = reglas[c.id](c.value); error(c, t); return t; });
    if (malos.length) { malos[0].focus(); return; }
    const f = new FormData(form);
    const fecha = deIso(f.get('dia')).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    const txt = `Hola, soy ${f.get('nombre').trim()}. Quiero pedir cita para «${f.get('servicio')}» el ${fecha} ${f.get('franja')}.`
      + (f.get('quiero-tono') ? ` Me gusta el tono ${tinte.nombre}.` : '');
    $('#mensaje').textContent = txt;
    const num = form.dataset.whatsapp.replace(/\D/g, '');
    const enviar = $('#enviar');
    enviar.hidden = !num;
    if (num) {
      enviar.href = `https://wa.me/${num}?text=${encodeURIComponent(txt)}`;
      $('#como-enviar').textContent = 'La cita queda reservada cuando te contestemos.';
      $('#copiar').className = 'enlace';
    }
    form.hidden = true; listo.hidden = false; listo.focus({ preventScroll: true });
    ScrollTrigger.refresh();
  });
  $('#cambiar').addEventListener('click', () => { volver(); $('#nombre').focus(); });
  $('#copiar').addEventListener('click', async ev => {
    const b = ev.currentTarget;
    try { await navigator.clipboard.writeText($('#mensaje').textContent); b.textContent = 'Copiado'; }
    catch { getSelection().selectAllChildren($('#mensaje')); b.textContent = 'Seleccionado, cópialo'; }
    setTimeout(() => { b.textContent = 'Copiar mensaje'; }, 2200);
  });

  // Para depurar y para las capturas
  window.contrapelo = { estado: e, tinte };
})();
