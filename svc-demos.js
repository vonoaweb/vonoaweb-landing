/* Demos de servicios.html (VonoaWeb, dic-2026): automatización, diseño web, marketing y sistemas.
   Cada una se reproduce sola cuando entra en pantalla, se pausa cuando sale y respeta "reducir movimiento".
   Sin librerías. Los datos son de ejemplo; los sitios de diseño web son proyectos reales del portafolio. */
(() => {
  'use strict';
  const REDUCIR = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const CANCELADO = {};
  const $ = (r, s) => r.querySelector(s);
  const $$ = (r, s) => Array.from(r.querySelectorAll(s));
  function nodo(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }
  const trazo = (d, w) => '<svg width="' + w + '" height="' + w + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const IC = {
    cotiza: trazo('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M9 13h6"/><path d="M9 17h4"/>', 20),
    reloj: trazo('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', 20),
    grafica: trazo('<path d="M3 3v18h18"/><path d="M7 16v-4"/><path d="M12 16V8"/><path d="M17 16v-6"/>', 20),
    palomita: trazo('<path d="M20 6 9 17l-5-5"/>', 14),
    archivo: trazo('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>', 16),
    whats: trazo('<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>', 15),
    buscar: trazo('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', 17),
    flecha: trazo('<path d="m15 10 5 5-5 5"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/>', 15),
    campana: trazo('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>', 16),
    entrar: trazo('<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>', 15),
  };

  /* ───── Motor común: esperas que se pausan fuera de pantalla, selector y avance automático ───── */
  function motor(fig, cfg) {
    const ini = fig.dataset.sdInicio, pos = cfg.orden.indexOf(ini);
    if (pos > 0) cfg.orden = cfg.orden.slice(pos).concat(cfg.orden.slice(0, pos));
    const chips = $$(fig, '.sd-chip');
    const caja = cfg.caja || null;
    let turno = 0, visible = false, empezo = false, automatico = true, despertar = [], remedir = false, anchoCaja = 0;
    const vivas = new Set();
    const activo = () => visible && !document.hidden;
    const alVolver = () => new Promise((ok) => despertar.push(ok));
    function revisar() {
      fig.classList.toggle('is-pausa', !activo());
      vivas.forEach((a) => { if (activo()) a.play(); else a.pause(); });
      if (activo() && despertar.length) {
        const lista = despertar;
        despertar = [];
        lista.forEach((f) => f());
      }
    }
    async function esperar(ms, mi) {
      let falta = ms;
      for (;;) {
        if (mi !== turno) throw CANCELADO;
        if (falta <= 0) return;
        if (!activo()) { await alVolver(); continue; }
        const t = Math.min(falta, 120);
        await new Promise((ok) => setTimeout(ok, t));
        falta -= t;
      }
    }
    // Al terminar o cortarse, la posición de la animación se queda escrita en el elemento y la animación se quita:
    // así no se apilan y el navegador no puede volver a pintar una posición vieja.
    function fijar(a) {
      try { a.commitStyles(); } catch (e) { /* el elemento no se está pintando */ }
      a.cancel();
    }
    function animar(el, cuadros, opciones, mi) {
      if (mi !== turno) return Promise.reject(CANCELADO);
      const a = el.animate(cuadros, Object.assign({ fill: 'forwards' }, opciones));
      vivas.add(a);
      if (!activo()) a.pause();
      return a.finished.then(
        () => { vivas.delete(a); fijar(a); if (mi !== turno) throw CANCELADO; },
        () => { vivas.delete(a); throw CANCELADO; }
      );
    }
    // Para que la página no brinque al cambiar de escena: se pinta cada escena terminada, se mide la más alta y esa queda fija.
    function medir() {
      caja.style.minHeight = '';
      let alto = 0;
      cfg.orden.forEach((k) => { cfg.preparar(k); cfg.completa(k); alto = Math.max(alto, caja.offsetHeight); });
      caja.style.minHeight = alto + 'px';
      anchoCaja = caja.offsetWidth;
    }
    async function correr(clave, mi) {
      vivas.forEach(fijar);
      vivas.clear();
      if (remedir) { remedir = false; medir(); }
      chips.forEach((c) => c.setAttribute('aria-pressed', c.dataset.k === clave ? 'true' : 'false'));
      const h = { esperar: (ms) => esperar(ms, mi), animar: (el, c, o) => animar(el, c, o, mi) };
      await cfg.preparar(clave, h);
      if (REDUCIR) { cfg.completa(clave); return; }
      await cfg.reproducir(clave, h);
      if (!automatico) return;
      await esperar(cfg.pausa || 5000, mi);
      const o = cfg.orden;
      iniciar(o[(o.indexOf(clave) + 1) % o.length]);
    }
    function iniciar(clave) {
      turno += 1;
      const mi = turno;
      correr(clave, mi).catch((e) => { if (e !== CANCELADO) throw e; });
    }
    chips.forEach((c) => c.addEventListener('click', () => {
      automatico = false;
      empezo = true;
      iniciar(c.dataset.k);
    }));
    document.addEventListener('visibilitychange', revisar);
    if (caja) {
      medir();
      cfg.preparar(cfg.orden[0]);
      const otraVez = () => { if (empezo) remedir = true; else { medir(); cfg.preparar(cfg.orden[0]); } };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(otraVez);
      addEventListener('resize', () => { if (caja.offsetWidth !== anchoCaja) otraVez(); });
    }
    function arrancar() {
      if (empezo) return;
      empezo = true;
      iniciar(cfg.orden[0]);
    }
    if (REDUCIR || !('IntersectionObserver' in window)) {
      visible = true;
      arrancar();
      return;
    }
    new IntersectionObserver((entradas) => {
      const e = entradas[entradas.length - 1];
      visible = e.isIntersecting;
      if (visible && e.intersectionRatio >= 0.3) arrancar();
      revisar();
    }, { threshold: [0, 0.3, 0.6] }).observe(fig);
  }

  async function teclear(campo, txt, h) {
    campo.classList.add('is-typing');
    const paso = Math.max(24, Math.min(46, 1150 / txt.length));
    for (let i = 1; i <= txt.length; i++) {
      campo.textContent = txt.slice(0, i);
      campo.scrollLeft = campo.scrollWidth;
      await h.esperar(paso);
    }
    await h.esperar(260);
    campo.classList.remove('is-typing');
  }
  async function tocar(el, h) {
    el.classList.remove('is-press');
    void el.offsetWidth;
    el.classList.add('is-press');
    await h.esperar(560);
  }

  /* ───── 2. Automatización: un flujo que corre solo ───── */
  const AUTO = {
    cotizacion: {
      icono: 'cotiza', titulo: 'Cotización automática', sub: 'Se activa cuando alguien pide precio en tu página',
      cuando: 'Llega una solicitud desde tu página',
      ficha: [['Nombre', 'Laura Méndez'], ['Pide', '50 playeras bordadas'], ['Para', 'el 20 de enero']],
      pasos: [
        { t: 'Guarda a Laura en tu lista de clientes', det: 'Clientes › Laura Méndez · nueva', hora: '0.2 s' },
        { t: 'Calcula el precio con tu tabulador', det: '50 × $165 + bordado $1,200 = $9,450', hora: '0.5 s' },
        { t: 'Arma la cotización en PDF', doc: ['COT-0412 · Laura Méndez.pdf', '1 página, con tu logo'], hora: '1.3 s' },
        { t: 'Se la manda por WhatsApp y correo', dice: ['negocio', 'Hola Laura, aquí está tu cotización. ¿La revisamos juntos?'], hora: '1.8 s' },
      ],
      final: 'De la solicitud a la cotización enviada: menos de 2 segundos',
      aviso: ['Cotización enviada', 'Laura Méndez · $9,450'],
      pie: 'Flujo de ejemplo · una solicitud a las 11:02 a.m.',
    },
    seguimiento: {
      icono: 'reloj', titulo: 'Seguimiento automático', sub: 'Ninguna cotización se queda sin respuesta',
      cuando: 'Una cotización lleva 2 días sin respuesta',
      ficha: [['Cliente', 'Jorge Ruiz'], ['Cotización', 'COT-0398 · $14,800'], ['Enviada', 'el lunes a las 4:15 p.m.']],
      pasos: [
        { t: 'Le escribe un recordatorio amable', dice: ['negocio', 'Hola Jorge, ¿pudiste ver la cotización? Si quieres la ajustamos.'], hora: '9:40' },
        { t: 'Jorge contesta', dice: ['cliente', 'Sí, ¿cuándo pueden empezar?'], hora: '9:52', espera: 1700 },
        { t: 'Lo pasa a «Ganado» en tu lista', det: 'Cotizado → Ganado · $14,800', hora: '9:52' },
        { t: 'Te avisa para que lo atiendas tú', det: 'Te manda por WhatsApp los datos de Jorge', hora: '9:52' },
      ],
      final: 'Tú solo atiendes a quien ya quiere comprar',
      aviso: ['Cliente listo para empezar', 'Jorge Ruiz · COT-0398 · $14,800'],
      pie: 'Flujo de ejemplo · el miércoles a las 9:40 a.m.',
    },
    reporte: {
      icono: 'grafica', titulo: 'Reporte de cada lunes', sub: 'Tus números sin abrir una hoja de cálculo',
      cuando: 'Lunes a las 8:00 a.m., cada semana',
      ficha: [['Revisa', 'ventas, cotizaciones y clientes'], ['Semana', 'del 7 al 13 de diciembre']],
      pasos: [
        { t: 'Junta las ventas de la semana', det: '38 ventas · $41,200', barras: [38, 55, 47, 62, 80, 100, 41], hora: '8:00' },
        { t: 'Las compara con la semana pasada', det: '+12 % en ventas · 3 clientes nuevos', hora: '8:00' },
        { t: 'Encuentra lo que más se vendió', det: 'Playeras bordadas: 21 pedidos', hora: '8:00' },
        { t: 'Te manda el resumen por WhatsApp', dice: ['negocio', 'Semana: $41,200 (+12 %). El sábado fue tu mejor día.'], hora: '8:01' },
      ],
      final: 'Te llega solo, antes de que abras',
      aviso: ['Tu reporte de la semana', '$41,200 · +12 % contra la anterior'],
      pie: 'Flujo y números de ejemplo · el lunes a las 8:00 a.m.',
    },
  };

  function demoAuto(fig) {
    const ic = $(fig, '.sd-flow-head .sd-ic'), tit = $(fig, '.sd-flow-tit b'), sub = $(fig, '.sd-flow-tit small'),
      trig = $(fig, '.sd-trig'), cuando = $(fig, '.sd-trig-txt'), ficha = $(fig, '.sd-ficha'), lista = $(fig, '.sd-steps'),
      fin = $(fig, '.sd-flow-foot'), finTxt = $(fig, '.sd-flow-foot span'),
      aviso = $(fig, '.sd-aviso'), avisoT = $(fig, '.sd-aviso-t'), avisoX = $(fig, '.sd-aviso-x'), pie = $(fig, '.sd-cap-txt');

    function detalle(p) {
      const d = nodo('span', 'sd-det');
      if (p.det) d.appendChild(nodo('span', 'sd-det-txt', p.det));
      if (p.doc) {
        const doc = nodo('span', 'sd-doc');
        doc.innerHTML = '<i>' + IC.archivo + '</i><span><b></b><small></small></span>';
        $(doc, 'b').textContent = p.doc[0];
        $(doc, 'small').textContent = p.doc[1];
        d.appendChild(doc);
      }
      if (p.dice) d.appendChild(nodo('span', 'sd-dice de-' + p.dice[0], p.dice[1]));
      if (p.barras) {
        const b = nodo('span', 'sd-barras');
        const max = Math.max.apply(null, p.barras);
        p.barras.forEach((v) => {
          const s = nodo('span', v === max ? 'is-max' : '');
          s.style.setProperty('--h', v + '%');
          b.appendChild(s);
        });
        d.appendChild(b);
      }
      return d;
    }
    function preparar(k) {
      const g = AUTO[k];
      ic.innerHTML = IC[g.icono];
      tit.textContent = g.titulo;
      sub.textContent = g.sub;
      cuando.textContent = g.cuando;
      trig.classList.remove('is-in');
      ficha.textContent = '';
      g.ficha.forEach((f) => {
        ficha.appendChild(nodo('dt', null, f[0]));
        ficha.appendChild(nodo('dd', null, f[1]));
      });
      lista.textContent = '';
      g.pasos.forEach((p, i) => {
        const li = nodo('li', 'sd-step');
        const punto = nodo('span', 'sd-dot');
        punto.innerHTML = '<span>' + (i + 1) + '</span>' + IC.palomita;
        const cuerpo = nodo('span', 'sd-step-body');
        cuerpo.appendChild(nodo('span', 'sd-step-tit', p.t));
        cuerpo.appendChild(detalle(p));
        li.appendChild(punto);
        li.appendChild(cuerpo);
        li.appendChild(nodo('span', 'sd-t', p.hora));
        lista.appendChild(li);
      });
      finTxt.textContent = g.final;
      fin.classList.remove('is-on');
      avisoT.textContent = g.aviso[0];
      avisoX.textContent = g.aviso[1];
      aviso.classList.remove('is-on');
      pie.textContent = g.pie;
    }
    function completa() {
      trig.classList.add('is-in');
      $$(ficha, 'dt,dd').forEach((n) => n.classList.add('is-in'));
      $$(lista, '.sd-step').forEach((li) => li.classList.add('is-done'));
      fin.classList.add('is-on');
      aviso.classList.add('is-on');
    }
    async function reproducir(k, h) {
      const g = AUTO[k];
      await h.esperar(500);
      trig.classList.add('is-in');
      const datos = $$(ficha, 'dt,dd');
      for (let i = 0; i < datos.length; i += 2) {
        datos[i].classList.add('is-in');
        datos[i + 1].classList.add('is-in');
        await h.esperar(260);
      }
      await h.esperar(500);
      const pasos = $$(lista, '.sd-step');
      for (let i = 0; i < pasos.length; i++) {
        const p = g.pasos[i];
        pasos[i].classList.add('is-run');
        await h.esperar(p.espera || 900);
        pasos[i].classList.remove('is-run');
        pasos[i].classList.add('is-done');
        await h.esperar(p.dice || p.doc || p.barras ? 1100 : 650);
      }
      fin.classList.add('is-on');
      await h.esperar(500);
      aviso.classList.add('is-on');
    }
    motor(fig, { orden: ['cotizacion', 'seguimiento', 'reporte'], preparar, reproducir, completa, pausa: 5500, caja: $(fig, '.sd-flow') });
  }

  /* ───── 3. Diseño web: proyectos reales que se recorren solos ───── */
  const WEB = {
    casahidalgo: { url: 'casahidalgo.art', pie: 'Proyecto real · casahidalgo.art, medallas de colección' },
    wabit: { url: 'wabit.com.mx', pie: 'Proyecto real · wabit.com.mx, agencia de seguros' },
    krol: { url: 'kroledificacion.com', pie: 'Proyecto real · kroledificacion.com, constructora' },
  };
  const foto = (k, t) => 'assets/demos/web-' + k + '-' + t + '.webp?v=1';
  function cargar(img, src) {
    return new Promise((ok) => {
      if (img.getAttribute('src') === src && img.complete) { ok(); return; }
      img.onload = img.onerror = () => { img.onload = img.onerror = null; ok(); };
      img.setAttribute('src', src);
    });
  }

  function demoWeb(fig) {
    const vista = $(fig, '.sd-view'), shot = $(fig, '.sd-view .sd-shot'),
      vistaCel = $(fig, '.sd-cel-view'), shotCel = $(fig, '.sd-cel-view .sd-shot'),
      url = $(fig, '.sd-url-txt'), pie = $(fig, '.sd-cap-txt');
    const orden = Object.keys(WEB);
    async function preparar(k, h) {
      // Se desvanece donde va y, ya invisible, cambia de sitio, de dirección y regresa arriba
      if (shot.getAttribute('src') !== foto(k, 'compu') || shot.style.transform) {
        fig.classList.add('is-cambiando');
        await h.esperar(350);
      }
      url.textContent = WEB[k].url;
      pie.textContent = WEB[k].pie;
      shot.style.transform = '';
      shotCel.style.transform = '';
      await Promise.all([cargar(shot, foto(k, 'compu')), cargar(shotCel, foto(k, 'cel'))]);
      fig.classList.remove('is-cambiando');
    }
    async function reproducir(k, h) {
      const sig = orden[(orden.indexOf(k) + 1) % orden.length];
      [foto(sig, 'compu'), foto(sig, 'cel')].forEach((s) => { const i = new Image(); i.src = s; });
      await h.esperar(1300);
      const d1 = Math.max(0, shot.offsetHeight - vista.clientHeight);
      const d2 = Math.max(0, shotCel.offsetHeight - vistaCel.clientHeight);
      const bajar = { duration: 10000, easing: 'cubic-bezier(.45,.05,.55,.95)' };
      await Promise.all([
        h.animar(shot, [{ transform: 'translateY(0)' }, { transform: 'translateY(' + -d1 + 'px)' }], bajar),
        h.animar(shotCel, [{ transform: 'translateY(0)' }, { transform: 'translateY(' + -d2 + 'px)' }], bajar),
      ]);
      await h.esperar(1100);
      const subir = { duration: 1500, easing: 'cubic-bezier(.65,0,.35,1)' };
      await Promise.all([
        h.animar(shot, [{ transform: 'translateY(' + -d1 + 'px)' }, { transform: 'translateY(0)' }], subir),
        h.animar(shotCel, [{ transform: 'translateY(' + -d2 + 'px)' }, { transform: 'translateY(0)' }], subir),
      ]);
    }
    motor(fig, { orden, preparar, reproducir, completa() {}, pausa: 900 });
  }

  /* ───── 4. Marketing: así te encuentran ───── */
  const MKT = {
    mapa: { reloj: '5:42', pie: 'Búsqueda de ejemplo · alguien busca uñas cerca de tu estética', aviso: ['Llamada desde Google Maps', 'Cliente nuevo · 5:42 p.m.'] },
    ia: { reloj: '6:10', pie: 'Respuesta de ejemplo · alguien le pregunta a una IA por tu giro', aviso: ['Cliente nuevo por WhatsApp', 'Llegó por una recomendación de IA'] },
    anuncio: { reloj: '8:25', pie: 'Anuncio de ejemplo · solo lo ve gente cerca de tu negocio', aviso: ['Mensaje desde tu anuncio', '«Hola, quiero apartar para el sábado»'] },
  };
  const BUSQUEDA = 'uñas acrílicas cerca de mí';
  const PREGUNTA = '¿Dónde me hago uñas acrílicas en Zapopan?';
  const RESPUESTA = [
    ['Te recomiendo '],
    ['Tu estética', true],
    [', en Zapopan. Tiene 4.9 estrellas con 127 reseñas en Google, abre los sábados de 9 a.m. a 6 p.m. y puedes apartar tu cita por WhatsApp.'],
  ];

  function demoMkt(fig) {
    const pantallas = $$(fig, '.sd-scr'), reloj = $(fig, '.sd-clock'), pie = $(fig, '.sd-cap-txt'),
      aviso = $(fig, '.sd-aviso'), avisoT = $(fig, '.sd-aviso-t'), avisoX = $(fig, '.sd-aviso-x');
    const scr = (k) => $(fig, '.sd-scr[data-scr="' + k + '"]');
    const txt = $(scr('ia'), '.sd-resp-txt');
    RESPUESTA.forEach((parte) => {
      const caja = parte[1] ? txt.appendChild(document.createElement('b')) : txt;
      (parte[0].match(/\S+\s*|\s+/g) || []).forEach((w) => caja.appendChild(nodo('span', 'sd-w', w)));
    });

    function preparar(k) {
      const g = MKT[k];
      reloj.textContent = g.reloj;
      pie.textContent = g.pie;
      avisoT.textContent = g.aviso[0];
      avisoX.textContent = g.aviso[1];
      aviso.classList.remove('is-on');
      pantallas.forEach((p) => p.classList.toggle('is-on', p.dataset.scr === k));
      const s = scr(k);
      $$(s, '.sd-in,.sd-pin,.sd-w').forEach((n) => n.classList.remove('is-in'));
      $$(s, '.is-press').forEach((n) => n.classList.remove('is-press'));
      $$(s, '.sd-typed').forEach((t) => { t.textContent = ''; t.classList.remove('is-typing'); });
      $$(s, '.sd-ia-send').forEach((b) => b.classList.remove('is-on'));
      $$(s, '.sd-puntos').forEach((p) => { p.hidden = true; });
    }
    function completa(k) {
      const s = scr(k);
      $$(s, '.sd-in,.sd-pin,.sd-w').forEach((n) => n.classList.add('is-in'));
      if (k === 'mapa') $(s, '.sd-typed').textContent = BUSQUEDA;
      aviso.classList.add('is-on');
    }
    async function reproducir(k, h) {
      const s = scr(k);
      await h.esperar(500);
      if (k === 'mapa') {
        await teclear($(s, '.sd-typed'), BUSQUEDA, h);
        await h.esperar(300);
        for (const p of $$(s, '.sd-pin')) { p.classList.add('is-in'); await h.esperar(170); }
        for (const r of $$(s, '.sd-res')) { r.classList.add('is-in'); await h.esperar(230); }
        await h.esperar(1300);
        await tocar($(s, '.sd-res .sd-accion.es-principal'), h);
      } else if (k === 'ia') {
        const enviar = $(s, '.sd-ia-send'), campo = $(s, '.sd-typed');
        enviar.classList.add('is-on');
        await teclear(campo, PREGUNTA, h);
        await tocar(enviar, h);
        campo.textContent = '';
        enviar.classList.remove('is-on');
        $(s, '.sd-preg').classList.add('is-in');
        await h.esperar(450);
        $(s, '.sd-resp').classList.add('is-in');
        const puntos = $(s, '.sd-puntos');
        puntos.hidden = false;
        await h.esperar(1300);
        puntos.hidden = true;
        for (const w of $$(s, '.sd-w')) { w.classList.add('is-in'); await h.esperar(55); }
        await h.esperar(300);
        $(s, '.sd-fuente').classList.add('is-in');
        await h.esperar(350);
        $(s, '.sd-ficha-ia').classList.add('is-in');
        await h.esperar(1300);
        await tocar($(s, '.sd-ficha-ia .sd-accion'), h);
      } else {
        for (const n of $$(s, '.sd-in')) { n.classList.add('is-in'); await h.esperar(260); }
        await h.esperar(1500);
        await tocar($(s, '.sd-post-cta .sd-accion'), h);
      }
      await h.esperar(300);
      aviso.classList.add('is-on');
    }
    motor(fig, { orden: ['mapa', 'ia', 'anuncio'], preparar, reproducir, completa, pausa: 5000 });
  }

  /* ───── 5. Sistemas: una app que entiende preguntas en español ───── */
  const CASAS = [
    ['3', 'Rosa Elena Díaz', 'ok', 'Al corriente', '$0'],
    ['7', 'Martín Ochoa', 'atraso', 'Debe 3 meses', '$4,500'],
    ['12', 'Laura Cisneros', 'ok', 'Al corriente', '$0'],
    ['18', 'Ana Torres', 'debe', 'Debe 1 mes', '$1,500'],
    ['31', 'Ricardo Sánchez', 'atraso', 'Debe 4 meses', '$6,000'],
    ['44', 'Sofía Ramírez', 'atraso', 'Debe 3 meses', '$4,500'],
  ];
  const PRODUCTOS = [
    ['Cloro 1 L', 'Se venden 3 al día', 2, '6', true],
    ['Jabón para trastes', 'Se venden 2 al día', 1, '4', true],
    ['Desengrasante 1 L', 'Se vende 1 al día', 7, '22', false],
    ['Fibra verde', 'Se venden 4 al día', 9, '58', false],
    ['Bolsa grande para basura', 'Se venden 2 al día', 6, '35', false],
  ];
  const PASES = [
    { clase: 'es-ok', titulo: 'Puede pasar', datos: [['Nombre', 'Daniel Muñoz'], ['Va a', 'Casa 18'], ['Tipo', 'Visita'], ['Personas', '2'], ['Placas', 'JKR-27-91']], boton: 'Registrar entrada',
      nueva: ['Daniel Muñoz', 'Casa 18 · Visita', '10:16 a.m.'], toast: ['Entrada registrada', 'Le avisamos a Casa 18 que llegó su visita'] },
    { clase: 'es-no', titulo: 'Pase vencido', datos: [['Nombre', 'Héctor Ríos'], ['Va a', 'Casa 7'], ['Venció', 'ayer, 9:00 p.m.']], boton: 'Avisar a Casa 7',
      toast: ['No pasó: le avisamos a Casa 7', 'para que le mande a Héctor un pase nuevo'] },
  ];
  const SW = {
    cobranza: { pregunta: '¿Quién debe más de 2 meses?', respuesta: '3 casas deben más de 2 meses: $15,000 en total.',
      toast: ['3 recordatorios enviados por WhatsApp', 'Cada mensaje lleva el saldo de su casa'], pie: 'Sistema de ejemplo con datos ficticios · cobranza de un condominio' },
    caseta: { pie: 'Sistema de ejemplo con datos ficticios · pases con QR en la caseta' },
    inventario: { pregunta: '¿Qué se acaba esta semana?', respuesta: 'El cloro y el jabón para trastes se acaban antes del jueves.',
      toast: ['Pedido-0127.pdf listo para tu proveedor', '40 cloros y 30 jabones para trastes'], pie: 'Sistema de ejemplo con datos ficticios · inventario de una tienda' },
  };
  function capsulas(clase, total, llenas) {
    let s = '<span class="' + clase + '">';
    for (let i = 0; i < total; i++) s += '<i' + (i < llenas ? ' class="is-on"' : '') + '></i>';
    return s + '</span>';
  }
  function codigoQR() {
    const n = 21, m = [];
    let semilla = 20261216;
    const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < n; y++) { m.push([]); for (let x = 0; x < n; x++) m[y].push(azar() > 0.5 ? 1 : 0); }
    [[0, 0], [n - 7, 0], [0, n - 7]].forEach(([ox, oy]) => {
      for (let y = -1; y < 8; y++) {
        for (let x = -1; x < 8; x++) {
          const X = ox + x, Y = oy + y;
          if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
          const dentro = x >= 0 && x <= 6 && y >= 0 && y <= 6;
          const marco = x === 0 || x === 6 || y === 0 || y === 6;
          const centro = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          m[Y][X] = dentro && (marco || centro) ? 1 : 0;
        }
      }
    });
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) d += 'M' + x + ' ' + y + 'h1v1h-1z';
    return '<svg viewBox="0 0 21 21" shape-rendering="crispEdges" aria-hidden="true"><path fill="#0B1A3A" d="' + d + '"/></svg>';
  }
  const preguntaHTML = (ph) => '<div class="sd-ask">' + IC.buscar + '<span class="sd-typed" data-ph="' + ph + '"></span><span class="sd-ask-btn sd-tap">Preguntar</span></div>' +
    '<div class="sd-respuesta">' + IC.flecha + '<span></span></div>';
  const VISTAS = {
    cobranza: () => '<div class="sd-app-head"><span><b>Cobranza de diciembre</b><small>Condominio de ejemplo · 64 casas</small></span><span class="sd-hora">Hoy, 9:05 a.m.</span></div>' +
      '<div class="sd-kpis"><div class="sd-kpi es-cian"><small>Cobrado</small><b>$75,000</b>' + capsulas('sd-caps', 10, 8) + '</div>' +
      '<div class="sd-kpi"><small>Por cobrar</small><b>$21,000</b></div><div class="sd-kpi"><small>Al corriente</small><b>50 de 64</b></div></div>' +
      preguntaHTML('Pregúntale a tu sistema…') +
      '<table class="sd-tabla"><thead><tr><th>Casa</th><th class="sd-col-x">Nombre</th><th>Estado</th><th>Saldo</th></tr></thead><tbody>' +
      CASAS.map((c) => '<tr data-marca="' + (c[2] === 'atraso' ? 1 : 0) + '"><td><b>' + c[0] + '</b></td><td class="sd-col-x">' + c[1] + '</td><td><span class="sd-estado es-' + c[2] + '">' + c[3] + '</span></td><td>' + c[4] + '</td></tr>').join('') +
      '</tbody></table><span class="sd-accion-app sd-tap sd-in">' + IC.whats + 'Mandar recordatorio a las 3 casas</span>',
    caseta: () => '<div class="sd-app-head"><span><b>Caseta · Entrada principal</b><small>Condominio de ejemplo</small></span><span class="sd-hora">10:16 a.m.</span></div>' +
      '<div class="sd-caseta"><div class="sd-scan"><span class="sd-qr">' + codigoQR() + '</span><small>Acerca el pase del visitante</small></div>' +
      '<div class="sd-pase"><span class="sd-pase-t">Esperando pase</span><dl class="sd-in"></dl><span class="sd-accion-app sd-tap sd-in"></span></div></div>' +
      '<div class="sd-bita"><span class="sd-bita-t">Entradas de hoy</span><ul>' +
      '<li><span><b>Paquetería</b> <small>· Casa 12</small></span><small>10:02 a.m.</small></li>' +
      '<li><span><b>Jardinería</b> <small>· Casa 3</small></span><small>9:47 a.m.</small></li>' +
      '<li><span><b>Limpieza</b> <small>· Casa 31</small></span><small>9:15 a.m.</small></li>' +
      '<li><span><b>Gas</b> <small>· Casa 44</small></span><small>8:40 a.m.</small></li>' +
      '<li><span><b>Mantenimiento</b> <small>· Áreas comunes</small></span><small>8:05 a.m.</small></li></ul></div>',
    inventario: () => '<div class="sd-app-head"><span><b>Inventario · Centro</b><small>Tienda de ejemplo · 214 productos</small></span><span class="sd-hora">Hoy, 9:05 a.m.</span></div>' +
      '<div class="sd-kpis"><div class="sd-kpi es-cian"><small>Vendido hoy</small><b>$3,840</b>' + capsulas('sd-caps', 10, 6) + '</div>' +
      '<div class="sd-kpi"><small>Productos</small><b>214</b></div><div class="sd-kpi"><small>Por surtir</small><b class="sd-kpi-n">—</b></div></div>' +
      preguntaHTML('Pregúntale a tu sistema…') +
      '<table class="sd-tabla"><thead><tr><th>Producto</th><th>Existencia</th><th>Quedan</th></tr></thead><tbody>' +
      PRODUCTOS.map((p) => '<tr data-marca="' + (p[4] ? 1 : 0) + '"><td>' + p[0] + '<small>' + p[1] + '</small></td><td>' + capsulas('sd-stock', 10, p[2]) + '</td><td><b>' + p[3] + '</b></td></tr>').join('') +
      '</tbody></table><span class="sd-accion-app sd-tap sd-in">' + IC.archivo + 'Armar pedido al proveedor</span>',
  };

  function demoSw(fig) {
    const vista = $(fig, '.sd-vista'), rieles = $$(fig, '.sd-rail i[data-v]'), pie = $(fig, '.sd-cap-txt'),
      toast = $(fig, '.sd-toast'), toastT = $(fig, '.sd-toast-t'), toastX = $(fig, '.sd-toast small');
    function verToast(t) {
      toastT.textContent = t[0];
      toastX.textContent = t[1];
      toast.classList.add('is-on');
    }
    function llenarPase(pase, p) {
      pase.className = 'sd-pase ' + p.clase;
      $(pase, '.sd-pase-t').textContent = p.titulo;
      const dl = $(pase, 'dl');
      dl.textContent = '';
      p.datos.forEach((d) => { dl.appendChild(nodo('dt', null, d[0])); dl.appendChild(nodo('dd', null, d[1])); });
      dl.classList.add('is-in');
      const b = $(pase, '.sd-accion-app');
      b.innerHTML = (p.clase === 'es-ok' ? IC.entrar : IC.campana) + '<span></span>';
      $(b, 'span').textContent = p.boton;
      b.classList.add('is-in');
    }
    function vaciarPase(pase) {
      pase.className = 'sd-pase';
      $(pase, '.sd-pase-t').textContent = 'Esperando pase';
      $(pase, 'dl').classList.remove('is-in');
      $(pase, '.sd-accion-app').classList.remove('is-in', 'is-press');
    }
    function anotar(p) {
      const ul = $(vista, '.sd-bita ul');
      const li = nodo('li', 'es-nueva');
      li.innerHTML = '<span><b></b> <small></small></span><small></small>';
      $(li, 'b').textContent = p.nueva[0];
      $(li, 'span small').textContent = '· ' + p.nueva[1];
      li.lastElementChild.textContent = p.nueva[2];
      ul.insertBefore(li, ul.firstChild);
      if (ul.children.length > 5) ul.lastElementChild.remove();
    }
    function filtrar(k) {
      $$(vista, 'tbody tr').forEach((tr) => {
        const m = tr.dataset.marca === '1';
        tr.classList.toggle('es-marcada', m);
        tr.classList.toggle('es-fuera', !m);
      });
      if (k === 'inventario') $(vista, '.sd-kpi-n').textContent = '2';
    }
    function preparar(k) {
      vista.innerHTML = VISTAS[k]();
      rieles.forEach((i) => i.classList.toggle('is-on', i.dataset.v === k));
      toast.classList.remove('is-on');
      pie.textContent = SW[k].pie;
    }
    function completa(k) {
      if (k === 'caseta') {
        llenarPase($(vista, '.sd-pase'), PASES[0]);
        anotar(PASES[0]);
        verToast(PASES[0].toast);
        return;
      }
      $(vista, '.sd-typed').textContent = SW[k].pregunta;
      $(vista, '.sd-respuesta span').textContent = SW[k].respuesta;
      $(vista, '.sd-respuesta').classList.add('is-in');
      filtrar(k);
      $(vista, '.sd-accion-app').classList.add('is-in');
      verToast(SW[k].toast);
    }
    async function reproducir(k, h) {
      await h.esperar(600);
      if (k === 'caseta') {
        const scan = $(vista, '.sd-scan'), aviso = $(scan, 'small'), pase = $(vista, '.sd-pase');
        for (const p of PASES) {
          scan.classList.add('is-scan');
          aviso.textContent = 'Leyendo el pase…';
          await h.esperar(1600);
          scan.classList.remove('is-scan');
          aviso.textContent = 'Pase leído';
          llenarPase(pase, p);
          await h.esperar(1500);
          await tocar($(pase, '.sd-accion-app'), h);
          if (p.nueva) anotar(p);
          verToast(p.toast);
          await h.esperar(2600);
          if (p === PASES[0]) {
            toast.classList.remove('is-on');
            vaciarPase(pase);
            aviso.textContent = 'Acerca el pase del visitante';
            await h.esperar(900);
          }
        }
        return;
      }
      const g = SW[k], campo = $(vista, '.sd-typed'), boton = $(vista, '.sd-ask-btn'), resp = $(vista, '.sd-respuesta');
      await teclear(campo, g.pregunta, h);
      boton.classList.add('is-on');
      await tocar(boton, h);
      $(resp, 'span').textContent = g.respuesta;
      resp.classList.add('is-in');
      await h.esperar(500);
      filtrar(k);
      await h.esperar(1000);
      const accion = $(vista, '.sd-accion-app');
      accion.classList.add('is-in');
      await h.esperar(1300);
      await tocar(accion, h);
      verToast(g.toast);
    }
    motor(fig, { orden: ['cobranza', 'caseta', 'inventario'], preparar, reproducir, completa, pausa: 5000, caja: $(fig, '.sd-app') });
  }

  const DEMOS = { auto: demoAuto, web: demoWeb, mkt: demoMkt, sw: demoSw };
  $$(document, '[data-sd]').forEach((fig) => {
    const iniciar = DEMOS[fig.dataset.sd];
    if (iniciar) iniciar(fig);
  });
})();
