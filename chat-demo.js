/* Demo del chatbot por WhatsApp en servicios.html (VonoaWeb, dic-2026).
   Tres conversaciones de ejemplo que se escriben solas cuando la sección entra en pantalla.
   Sin librerías. Se pausa fuera de pantalla y respeta "reducir movimiento". */
(() => {
  'use strict';
  const fig = document.querySelector('[data-chat-demo]');
  if (!fig) return;

  const REDUCIR = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const q = (s) => fig.querySelector(s);
  const chat = q('.cd-chat'), nombre = q('.cd-name'), sub = q('.cd-sub'), reloj = q('.cd-clock'),
    avatar = q('.cd-avatar'), campo = q('.cd-typed'), enviar = q('.cd-send'), aviso = q('.cd-aviso'),
    avisoT = q('.cd-aviso-t'), avisoX = q('.cd-aviso-x'), pie = q('.cd-cap-txt');
  const chips = Array.from(fig.querySelectorAll('.cd-giro'));

  const trazo = (d, w) => '<svg width="' + w + '" height="' + w + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICONO = {
    tijeras: trazo('<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>', 18),
    cubiertos: trazo('<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>', 18),
    llave: trazo('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>', 18),
    archivo: trazo('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>', 20),
    pin: '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a8 8 0 0 0-8 8c0 6 8 12 8 12s8-6 8-12a8 8 0 0 0-8-8Z"/><circle cx="12" cy="10" r="3" fill="#0D2C45"/></svg>',
  };
  const PALOMITAS = '<svg class="cd-ticks" width="16" height="11" viewBox="0 0 16 11" aria-hidden="true"><path fill="currentColor" d="M11.07.65 4.7 7.02 2.06 4.38 1 5.44l3.7 3.7 7.43-7.43zM14.95.65 8.58 7.02l-.66-.66-1.06 1.06 1.72 1.72 7.43-7.43z"/></svg>';

  /* Conversaciones de ejemplo. No traen precios ni datos de un negocio real. */
  const GIROS = {
    estetica: {
      nombre: 'Tu estética', icono: 'tijeras', reloj: '11:48',
      pie: 'Conversación de ejemplo · 11:48 p.m., con el negocio cerrado',
      aviso: ['Nueva cita en tu agenda', 'Andrea · uñas · sábado 11:00 a.m.'],
      pasos: [
        { de: 'cliente', hora: '11:48 p.m.', txt: 'Hola, ¿tienen lugar el sábado para uñas?' },
        { de: 'bot', hora: '11:48 p.m.', txt: '¡Hola! Sí, el sábado hay lugar a las 11:00 a.m. y a las 4:00 p.m. ¿Cuál te acomoda?', botones: ['11:00 a.m.', '4:00 p.m.'] },
        { de: 'toque', hora: '11:49 p.m.', boton: 0 },
        { de: 'bot', hora: '11:49 p.m.', txt: 'Perfecto. ¿A nombre de quién la aparto?' },
        { de: 'cliente', hora: '11:49 p.m.', txt: 'Andrea' },
        { de: 'bot', hora: '11:49 p.m.', txt: 'Listo, Andrea. Tu cita quedó el sábado a las 11:00 a.m. Un día antes te mando recordatorio.' },
      ],
    },
    restaurante: {
      nombre: 'Tu restaurante', icono: 'cubiertos', reloj: '2:15',
      pie: 'Conversación de ejemplo · 2:15 p.m., en plena hora de la comida',
      aviso: ['Nuevo pedido a domicilio', '2 tortas ahogadas · 1 horchata'],
      pasos: [
        { de: 'cliente', hora: '2:15 p.m.', txt: '¿Tienen servicio a domicilio?' },
        { de: 'bot', hora: '2:15 p.m.', txt: '¡Sí! Llevamos a domicilio en Zapopan y Guadalajara. Te comparto el menú:' },
        { de: 'bot', hora: '2:15 p.m.', doc: ['Menú del día.pdf', '1 página · PDF'] },
        { de: 'cliente', hora: '2:16 p.m.', txt: 'Quiero 2 tortas ahogadas y una horchata' },
        { de: 'bot', hora: '2:16 p.m.', txt: 'Anotado: 2 tortas ahogadas y 1 horchata. ¿A qué dirección te las llevo?' },
        { de: 'cliente', hora: '2:16 p.m.', ubicacion: 'Ubicación actual' },
        { de: 'bot', hora: '2:16 p.m.', txt: 'Gracias. Tu pedido llega en 35 a 45 minutos. Pagas al recibir, en efectivo o con tarjeta.' },
      ],
    },
    taller: {
      nombre: 'Tu taller', icono: 'llave', reloj: '6:40',
      pie: 'Conversación de ejemplo · 6:40 a.m., antes de que abras',
      aviso: ['Cliente nuevo para hoy', 'Versa 2018 · afinación · 9:00 a.m.'],
      pasos: [
        { de: 'cliente', hora: '6:40 a.m.', txt: 'Buen día, ¿cuánto cuesta la afinación?' },
        { de: 'bot', hora: '6:40 a.m.', txt: '¡Buen día! Depende del auto. ¿Qué modelo y año es?' },
        { de: 'cliente', hora: '6:41 a.m.', txt: 'Versa 2018' },
        { de: 'bot', hora: '6:41 a.m.', txt: 'Gracias. Hoy te puedo apartar lugar para tu Versa. ¿A qué hora lo traes?', botones: ['9:00 a.m.', '12:00 p.m.'] },
        { de: 'toque', hora: '6:41 a.m.', boton: 0 },
        { de: 'bot', hora: '6:41 a.m.', txt: 'Listo, te esperamos a las 9:00 a.m. Le paso tus datos al encargado para que te confirme el precio exacto.' },
      ],
    },
  };
  const ORDEN = ['estetica', 'restaurante', 'taller'];
  const CANCELADO = {};

  let turno = 0, visible = false, empezo = false, automatico = true;
  let despertar = [];

  /* Esperas que se detienen si la demo sale de la pantalla o la pestaña se oculta */
  const alVolver = () => new Promise((ok) => despertar.push(ok));
  function revisarVisible() {
    if (visible && !document.hidden && despertar.length) {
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
      if (!visible || document.hidden) { await alVolver(); continue; }
      const t = Math.min(falta, 120);
      await new Promise((ok) => setTimeout(ok, t));
      falta -= t;
    }
  }

  function bajar() {
    chat.scrollTo({ top: chat.scrollHeight, behavior: REDUCIR ? 'auto' : 'smooth' });
  }
  function hora(texto, palomitas, leido) {
    const m = document.createElement('span');
    m.className = 'cd-meta';
    m.textContent = texto;
    if (palomitas) {
      m.insertAdjacentHTML('beforeend', PALOMITAS);
      if (leido) m.lastElementChild.classList.add('is-read');
    }
    return m;
  }
  function burbuja(deBot, rica) {
    const b = document.createElement('div');
    b.className = 'cd-msg ' + (deBot ? 'cd-in' : 'cd-out') + (rica ? ' cd-rich' : '') + (REDUCIR ? '' : ' cd-entra');
    return b;
  }
  function conTexto(b, txt) {
    b.textContent = txt;
    const sp = document.createElement('span');
    sp.className = 'cd-sp';
    b.appendChild(sp);
  }

  function ponerCliente(p, leido) {
    const b = burbuja(false, !!p.ubicacion);
    if (p.ubicacion) {
      b.innerHTML = '<span class="cd-map">' + ICONO.pin + '</span><span class="cd-loc"></span>';
      b.querySelector('.cd-loc').textContent = p.ubicacion;
    } else {
      conTexto(b, p.txt);
    }
    b.appendChild(hora(p.hora, true, leido));
    chat.appendChild(b);
    bajar();
  }

  function ponerBot(p) {
    const b = burbuja(true, !!p.doc);
    if (p.doc) {
      b.innerHTML = '<span class="cd-doc"><span class="cd-doc-ic">' + ICONO.archivo + '</span><span><b></b><small></small></span></span>';
      b.querySelector('b').textContent = p.doc[0];
      b.querySelector('small').textContent = p.doc[1];
    } else {
      conTexto(b, p.txt);
    }
    b.appendChild(hora(p.hora, false));
    let nodo = b;
    if (p.botones) {
      nodo = document.createElement('div');
      nodo.className = 'cd-grp' + (REDUCIR ? '' : ' cd-entra');
      b.classList.remove('cd-entra');
      nodo.appendChild(b);
      p.botones.forEach((txt) => {
        const x = document.createElement('span');
        x.className = 'cd-btn';
        x.textContent = txt;
        nodo.appendChild(x);
      });
    }
    chat.appendChild(nodo);
    bajar();
  }

  function escribiendo(si) {
    sub.textContent = si ? 'escribiendo…' : 'en línea';
    sub.classList.toggle('is-typing', si);
    const t = chat.querySelector('.cd-typing');
    if (si && !t) {
      const x = document.createElement('div');
      x.className = 'cd-typing' + (REDUCIR ? '' : ' cd-entra');
      x.innerHTML = '<i></i><i></i><i></i>';
      chat.appendChild(x);
      bajar();
    } else if (!si && t) {
      t.remove();
    }
  }
  function leer() {
    chat.querySelectorAll('.cd-ticks:not(.is-read)').forEach((t) => t.classList.add('is-read'));
  }
  function boton(p) {
    const grupos = chat.querySelectorAll('.cd-grp');
    const g = grupos[grupos.length - 1];
    const b = g ? g.querySelectorAll('.cd-btn')[p.boton] : null;
    if (b) { b.classList.add('is-press'); g.classList.add('is-used'); }
    return b ? b.textContent : '';
  }

  async function teclear(txt, mi) {
    enviar.classList.add('is-send');
    campo.classList.add('is-typing');
    const paso = Math.max(24, Math.min(48, 1250 / txt.length));
    for (let i = 1; i <= txt.length; i++) {
      campo.textContent = txt.slice(0, i);
      campo.scrollLeft = campo.scrollWidth;
      await esperar(paso, mi);
    }
    await esperar(280, mi);
    enviar.classList.add('is-press');
    await esperar(130, mi);
    enviar.classList.remove('is-press', 'is-send');
    campo.classList.remove('is-typing');
    campo.textContent = '';
  }

  function preparar(clave) {
    const g = GIROS[clave];
    nombre.textContent = g.nombre;
    reloj.textContent = g.reloj;
    avatar.innerHTML = ICONO[g.icono];
    pie.textContent = g.pie;
    avisoT.textContent = g.aviso[0];
    avisoX.textContent = g.aviso[1];
    aviso.classList.remove('is-on');
    sub.textContent = 'Cuenta de empresa';
    sub.classList.remove('is-typing');
    chips.forEach((c) => c.setAttribute('aria-pressed', c.dataset.giro === clave ? 'true' : 'false'));
    Array.from(chat.children).forEach((n) => { if (!n.classList.contains('cd-date')) n.remove(); });
    chat.scrollTop = 0;
    campo.textContent = '';
    campo.classList.remove('is-typing');
    enviar.classList.remove('is-send', 'is-press');
    return g;
  }

  function pintarCompleta(g) {
    g.pasos.forEach((p) => {
      if (p.de === 'bot') ponerBot(p);
      else if (p.de === 'toque') ponerCliente({ hora: p.hora, txt: boton(p) }, true);
      else ponerCliente(p, true);
    });
    sub.textContent = 'en línea';
    aviso.classList.add('is-on');
  }

  async function reproducir(clave, mi) {
    const g = preparar(clave);
    if (REDUCIR) { pintarCompleta(g); return; }
    await esperar(600, mi);
    let anterior = '';
    for (const p of g.pasos) {
      if (p.de === 'cliente') {
        if (p.txt) await teclear(p.txt, mi);
        else await esperar(600, mi);
        ponerCliente(p, false);
        await esperar(500, mi);
      } else if (p.de === 'toque') {
        await esperar(700, mi);
        const txt = boton(p);
        await esperar(420, mi);
        ponerCliente({ hora: p.hora, txt: txt }, false);
        await esperar(500, mi);
      } else {
        if (anterior !== 'bot') { leer(); await esperar(380, mi); }
        escribiendo(true);
        const largo = p.txt ? p.txt.length : 30;
        await esperar(Math.max(800, Math.min(1700, largo * 20)), mi);
        escribiendo(false);
        ponerBot(p);
        await esperar(p.botones ? 900 : 650, mi);
      }
      anterior = p.de === 'toque' ? 'cliente' : p.de;
    }
    await esperar(350, mi);
    aviso.classList.add('is-on');
    if (!automatico) return;
    await esperar(5500, mi);
    iniciar(ORDEN[(ORDEN.indexOf(clave) + 1) % ORDEN.length]);
  }

  function iniciar(clave) {
    turno += 1;
    const mi = turno;
    reproducir(clave, mi).catch((e) => { if (e !== CANCELADO) throw e; });
  }

  chips.forEach((c) => c.addEventListener('click', () => {
    automatico = false;
    empezo = true;
    iniciar(c.dataset.giro);
  }));

  /* "Platica con Vona": abre el chat real del sitio; si no cargó, sigue el enlace */
  const real = q('[data-abrir-vona]');
  if (real) {
    real.addEventListener('click', (ev) => {
      if (typeof window.vonoaToggle !== 'function') return;
      ev.preventDefault();
      const panel = document.getElementById('vonoa-panel');
      if (!(panel && panel.classList.contains('open'))) window.vonoaToggle();
      if (window.dataLayer) window.dataLayer.push({ event: 'demo_chatbot_vona' });
    });
  }

  document.addEventListener('visibilitychange', revisarVisible);
  if (REDUCIR) {
    visible = true;
    empezo = true;
    iniciar('estetica');
  } else if ('IntersectionObserver' in window) {
    new IntersectionObserver((entradas) => {
      const e = entradas[entradas.length - 1];
      visible = e.isIntersecting;
      if (visible && !empezo && e.intersectionRatio >= 0.35) {
        empezo = true;
        iniciar('estetica');
      }
      revisarVisible();
    }, { threshold: [0, 0.35, 0.6] }).observe(fig);
  } else {
    visible = true;
    empezo = true;
    iniciar('estetica');
  }
})();
