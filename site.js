(() => {
  // ── Hero starfield + cursor spotlight ──
  const hero = document.querySelector('.hero');
  const canvas = document.getElementById('stars');
  const spot = document.getElementById('spot');
  const ring = document.getElementById('ring');
  const content = document.getElementById('hero-content');
  if (canvas && hero) {
    const ctx = canvas.getContext('2d');
    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0, H = 0;
    function resize() {
      const r = hero.getBoundingClientRect();
      W = r.width; H = r.height;
      canvas.width = W * DPR; canvas.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();
    // Cambiar el tamano del canvas lo borra: si la animacion esta en pausa se
    // repinta un cuadro. (El callback corre despues de iniciar `running`.)
    new ResizeObserver(() => { resize(); if (!running) frame(); }).observe(hero);

    const COLORS = ['#ffffff','#ffffff','#ffffff','#2EE9B9','#1CA0F4'];
    const STARS = Array.from({length:110},()=>({
      x:Math.random(), y:Math.random(),
      r:Math.random()*1.4+0.3,
      depth:Math.random()*0.8+0.2,
      color:COLORS[Math.floor(Math.random()*COLORS.length)],
      tw:Math.random()*Math.PI*2,
      twSpeed:0.006+Math.random()*0.015,
      vx:(Math.random()-0.5)*0.00008,
      vy:(Math.random()-0.5)*0.00008
    }));
    const PLUS = Array.from({length:10},()=>({
      x:Math.random(), y:Math.random(),
      s:5+Math.random()*6,
      depth:Math.random()*0.6+0.3,
      color:Math.random()<0.4?'rgba(46,233,185,.4)':'rgba(148,163,184,.28)',
      tw:Math.random()*Math.PI*2,
      twSpeed:0.005+Math.random()*0.012
    }));

    const mouse = { x:0.5, y:0.5, sx:0.5, sy:0.5 };
    hero.addEventListener('mousemove', e => {
      const r = hero.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) / r.width;
      mouse.y = (e.clientY - r.top) / r.height;
    });
    hero.addEventListener('mouseleave', () => { mouse.x = 0.5; mouse.y = 0.4; });
    if (window.innerWidth >= 768) {
      hero.addEventListener('touchmove', e => {
        if (!e.touches[0]) return;
        const r = hero.getBoundingClientRect();
        mouse.x = (e.touches[0].clientX - r.left) / r.width;
        mouse.y = (e.touches[0].clientY - r.top) / r.height;
      }, { passive: true });
    }

    function frame() {
      mouse.sx += (mouse.x - mouse.sx) * 0.06;
      mouse.sy += (mouse.y - mouse.sy) * 0.06;
      if (spot) {
        spot.style.setProperty('--mx', (mouse.sx * 100).toFixed(2) + '%');
        spot.style.setProperty('--my', (mouse.sy * 100).toFixed(2) + '%');
      }
      if (ring) {
        ring.style.setProperty('--rx', ((0.5 - mouse.sx) * 24).toFixed(1) + 'px');
        ring.style.setProperty('--ry', ((0.5 - mouse.sy) * 16).toFixed(1) + 'px');
      }
      if (content && window.innerWidth >= 768) {
        content.style.transform = `translate3d(${((mouse.sx-0.5)*4).toFixed(2)}px, ${((mouse.sy-0.5)*2).toFixed(2)}px, 0)`;
      }
      ctx.clearRect(0, 0, W, H);
      const paraX = (mouse.sx - 0.5);
      const paraY = (mouse.sy - 0.5);
      for (const s of STARS) {
        s.x += s.vx; s.y += s.vy; s.tw += s.twSpeed;
        if (s.x < -0.02) s.x = 1.02; if (s.x > 1.02) s.x = -0.02;
        if (s.y < -0.02) s.y = 1.02; if (s.y > 1.02) s.y = -0.02;
        const px = s.x*W - paraX*28*s.depth;
        const py = s.y*H - paraY*18*s.depth;
        const twinkle = 0.5 + Math.sin(s.tw) * 0.45;
        const r = s.r * (0.85 + s.depth * 0.5);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI*2);
        ctx.fillStyle = s.color;
        ctx.globalAlpha = Math.min(1, 0.3 + twinkle * 0.6 * s.depth);
        ctx.fill();
        if (s.depth > 0.75 && r > 1.1) {
          ctx.globalAlpha = 0.12 * twinkle;
          ctx.beginPath();
          ctx.arc(px, py, r*3.5, 0, Math.PI*2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = 'round';
      for (const p of PLUS) {
        p.tw += p.twSpeed;
        const a = 0.2 + (Math.sin(p.tw) * 0.5 + 0.5) * 0.45;
        const px = p.x*W - paraX*48*p.depth;
        const py = p.y*H - paraY*32*p.depth;
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = a;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(px-p.s/2, py); ctx.lineTo(px+p.s/2, py);
        ctx.moveTo(px, py-p.s/2); ctx.lineTo(px, py+p.s/2);
        ctx.stroke();
      }
      if (running) rafId = requestAnimationFrame(frame);
    }

    // Un cuadro estatico enseguida, asi el hero se ve igual desde el primer
    // pintado. La animacion arranca con el primer gesto del visitante (mover
    // el mouse, tocar, hacer scroll): en celular competia con la carga y
    // PageSpeed la contaba como pagina que nunca termina de pintarse.
    // Se pausa fuera de pantalla.
    let running = false, rafId = 0, heroVisible = true, started = false;
    frame();
    function setRunning(on) {
      if (on === running) return;
      running = on;
      if (running) rafId = requestAnimationFrame(frame);
      else cancelAnimationFrame(rafId);
    }
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion) {
      const GESTOS = ['pointermove', 'pointerdown', 'touchstart', 'scroll', 'keydown'];
      const start = () => {
        if (started) return;
        started = true;
        GESTOS.forEach(ev => window.removeEventListener(ev, start));
        setRunning(heroVisible);
      };
      GESTOS.forEach(ev => window.addEventListener(ev, start, { passive: true }));
      new IntersectionObserver(entries => {
        heroVisible = entries[0].isIntersecting;
        if (started) setRunning(heroVisible);
      }).observe(hero);
    }
  }

  // ── Nav active section tracking ──
  const navLinks = document.querySelectorAll('.site-nav .links a');
  const sections = ['top','servicios','portafolio','precios','contacto']
    .map(id => document.getElementById(id)).filter(Boolean);
  function updateActive() {
    const y = window.scrollY + 120;
    let active = 'top';
    for (const s of sections) {
      if (s.offsetTop <= y) active = s.id;
    }
    navLinks.forEach(a => {
      const href = a.getAttribute('href').replace('#','');
      a.classList.toggle('active', href === active);
    });
  }
  window.addEventListener('scroll', updateActive, { passive: true });
  updateActive();

  // ── Nav scroll effect ──
  const siteNav = document.querySelector('.site-nav');
  if (siteNav) {
    window.addEventListener('scroll', () => {
      siteNav.classList.toggle('scrolled', window.scrollY > 60);
    }, { passive: true });
  }

  // ── Mobile Menu ──
  const burger = document.getElementById('burger');
  const mobileMenu = document.getElementById('mobile-menu');
  if (burger && mobileMenu) {
    function setMenu(open) {
      mobileMenu.classList.toggle('open', open);
      burger.classList.toggle('active', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('menu-open', open);
      document.body.style.overflow = open ? 'hidden' : '';
    }
    burger.addEventListener('click', () => setMenu(!mobileMenu.classList.contains('open')));
    mobileMenu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && mobileMenu.classList.contains('open')) setMenu(false);
    });
  }

  // ── Scroll Reveal (rapido, seguro en mobile y en saltos por #ancla) ──
  const reveals = document.querySelectorAll('.reveal');
  if (reveals.length) {
    function revealVisibleNow() {
      const vh = window.innerHeight || 800;
      reveals.forEach(el => {
        const rect = el.getBoundingClientRect();
        if (rect.top < vh + 120) el.classList.add('visible');
      });
    }
    if ('IntersectionObserver' in window) {
      const revealObs = new IntersectionObserver((entries) => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            e.target.classList.add('visible');
            revealObs.unobserve(e.target);
          }
        });
      }, { threshold: 0.01, rootMargin: '0px 0px 80px 0px' });
      reveals.forEach(el => revealObs.observe(el));
    } else {
      reveals.forEach(el => el.classList.add('visible'));
    }
    revealVisibleNow();
    window.addEventListener('hashchange', () => setTimeout(revealVisibleNow, 50));
    setTimeout(revealVisibleNow, 650);
  }

  // ── Pausa de animaciones decorativas fuera de pantalla ──
  // Los robots y el aro del encabezado se mueven igual cuando se ven. Fuera de
  // vista se pausan (.anim-pausa en styles.css): el robot de beneficios no se
  // puede mover en la tarjeta de video y, sin esto, el celular recalculaba la
  // pagina en cada cuadro aunque nadie lo estuviera viendo.
  const decorados = document.querySelectorAll('.vono-stage, .hero');
  if (decorados.length && 'IntersectionObserver' in window) {
    const pausaObs = new IntersectionObserver((entries) => {
      entries.forEach(e => e.target.classList.toggle('anim-pausa', !e.isIntersecting));
    }, { rootMargin: '150px 0px' });
    decorados.forEach(el => pausaObs.observe(el));
  }

  // ── Counter Animation (rapida, respeta <small> y prefers-reduced-motion) ──
  const statNums = document.querySelectorAll('.stat .num');
  if (statNums.length && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    const counterObs = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const el = e.target;
        const smallEl = el.querySelector('small');
        const smallHTML = smallEl ? smallEl.outerHTML : '';
        const text = (smallEl ? el.textContent.replace(smallEl.textContent, '') : el.textContent).trim();
        const match = text.match(/^([\+<]?)(\d+)(.*)$/);
        if (!match) { counterObs.unobserve(el); return; }
        const prefix = match[1] || '';
        const target = parseInt(match[2], 10);
        const suffix = (match[3] || '') + smallHTML;
        const duration = 480;
        const start = performance.now();
        function tick(now) {
          const progress = Math.min((now - start) / duration, 1);
          const ease = 1 - Math.pow(1 - progress, 3);
          el.innerHTML = prefix + Math.round(target * ease) + suffix;
          if (progress < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
        counterObs.unobserve(el);
      });
    }, { threshold: 0.1 });
    statNums.forEach(el => counterObs.observe(el));
  }

  // ── Pre-seleccion de plan al hacer clic en botones de precios hacia #contacto ──
  function preselectPlan(planName, serviceVal, budgetVal) {
    const formEl = document.getElementById('contact-form');
    if (!formEl) return;
    const svc = formEl.querySelector('[name=service]');
    const bud = formEl.querySelector('[name=budget]');
    const msg = formEl.querySelector('[name=msg]');
    if (svc && serviceVal) {
      for (const opt of svc.options) {
        if (opt.text.toLowerCase().includes(serviceVal.toLowerCase())) { svc.value = opt.value; break; }
      }
    }
    if (bud && budgetVal) {
      for (const opt of bud.options) {
        if (opt.text.toLowerCase().includes(budgetVal.toLowerCase())) { bud.value = opt.value; break; }
      }
    }
    if (msg && planName && !msg.value.trim()) {
      msg.value = 'Me interesa el plan ' + planName + '. Quisiera revisar mi negocio con ustedes.';
    }
  }
  document.addEventListener('click', e => {
    const btn = e.target.closest && e.target.closest('a[data-plan]');
    if (!btn) return;
    preselectPlan(btn.dataset.plan, btn.dataset.service || '', btn.dataset.budget || '');
  });
  try {
    const qs = new URLSearchParams(location.search);
    if (qs.get('plan')) preselectPlan(qs.get('plan'), qs.get('service') || '', qs.get('budget') || '');
  } catch (e) {}

  // ── Captcha checkbox ──
  let captchaOk = false;
  const captchaBtn = document.getElementById('captcha-btn');
  const captchaBox = document.getElementById('captcha-box');
  if (captchaBtn) {
    captchaBtn.addEventListener('click', () => {
      captchaOk = true;
      captchaBox.classList.add('verified');
      captchaBtn.innerHTML = `
        <svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" width="26" height="26">
          <rect width="20" height="20" rx="4" fill="#2EE9B9"/>
          <path d="M5 10.5l3.5 3.5 6.5-7" stroke="#07102a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
      captchaBtn.disabled = true;
    });
  }

  // ── Form ──
  const WEB3_KEY = 'd020189e-7d19-48ea-a42f-d911acc2ff72';
  const form = document.getElementById('contact-form');
  if (form) {
    // Basta con el WhatsApp o con el correo. Donde el correo lleva "required"
    // (maqueta-gratis.html) el navegador lo sigue pidiendo.
    const correo = form.querySelector('[name=email]');
    const tel = form.querySelector('[name=phone]');
    const revisaContacto = () => {
      const digitos = tel.value.replace(/\D/g, '').length;
      const falta = !digitos && !correo.value.trim() && !correo.required;
      tel.setCustomValidity(falta ? 'Déjanos tu WhatsApp o tu correo para poder contestarte.'
        : digitos && digitos < 10 ? 'Revisa tu WhatsApp: deben ser al menos 10 números.' : '');
    };
    if (correo && tel) {
      [correo, tel].forEach(el => el.addEventListener('input', revisaContacto));
      form.querySelector('button[type=submit]').addEventListener('click', revisaContacto);
    }

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!captchaOk) {
        captchaBox && captchaBox.style.setProperty('border-color', '#F87171');
        captchaBtn && captchaBtn.focus();
        return;
      }
      if (form.querySelector('[name=_honey]')?.value) return;
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      btn.textContent = 'Enviando…';

      const val = (sel) => (form.querySelector(sel)?.value || '').trim();
      const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const svcVal = val('[name=service]');
      const payload = {
        access_key: WEB3_KEY,
        // El servicio en el asunto distingue en la bandeja, p. ej. el video-diagnóstico gratis
        subject: 'Nueva solicitud desde VonoaWeb' + (svcVal ? ' · ' + svcVal : ''),
        from_name: 'VonoaWeb Contacto',
        replyto: val('[name=email]'),
        name:    val('[name=name]'),
        email:   val('[name=email]'),
        negocio: val('[name=biz]'),
        servicio: svcVal,
        presupuesto: val('[name=budget]'),
        mensaje: val('[name=msg]'),
        // Opcionales: solo los tiene el formulario de maqueta-gratis.html
        whatsapp: val('[name=phone]'),
        sitio_actual: val('[name=site]'),
        // Como llego el cliente (ChatGPT, la IA de Meta, Google...)
        como_nos_encontro: val('[name=fuente]')
      };
      ['replyto', 'email', 'whatsapp', 'sitio_actual', 'como_nos_encontro'].forEach(k => { if (!payload[k]) delete payload[k]; });
      // contacto.html lo marca cuando la persona viene del cotizador
      const conCotizacion = form.dataset.cotizacion || 'no';

      // Si el envio falla (sin conexion, Web3Forms caido o bloqueado por la CSP
      // de Cloudflare, como paso en sep-2026) el prospecto no se pierde: se le
      // ofrece mandar los mismos datos por WhatsApp con un clic.
      const planB = () => {
        const numero = typeof WA_NUMBER !== 'undefined' ? WA_NUMBER : '5215644645574';
        const texto = [
          'Hola, les escribo desde vonoaweb.com (el formulario no se envió).',
          'Nombre: ' + payload.name,
          payload.negocio ? 'Negocio: ' + payload.negocio : '',
          payload.servicio ? 'Servicio: ' + payload.servicio : '',
          payload.presupuesto ? 'Presupuesto: ' + payload.presupuesto : '',
          payload.email ? 'Correo: ' + payload.email : '',
          payload.whatsapp ? 'WhatsApp: ' + payload.whatsapp : '',
          payload.sitio_actual ? 'Sitio o redes: ' + payload.sitio_actual : '',
          payload.como_nos_encontro ? 'Nos encontró por: ' + payload.como_nos_encontro : '',
          payload.mensaje ? 'Mensaje: ' + payload.mensaje : ''
        ].filter(Boolean).join('\n');
        const box = document.createElement('div');
        box.className = 'form-planb';
        box.style.cssText = 'margin-top:14px;';
        const p = document.createElement('p');
        p.style.cssText = 'color:var(--fg-muted);font-size:14px;margin-bottom:10px;';
        p.textContent = 'No pudimos enviar el formulario desde aquí. Tus datos ya están listos: mándalos por WhatsApp con un clic y te respondemos.';
        const a = document.createElement('a');
        a.className = 'btn primary full';
        a.href = 'https://wa.me/' + numero + '?text=' + encodeURIComponent(texto);
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = 'Enviar por WhatsApp →';
        box.append(p, a);
        form.querySelector('.form-planb')?.remove();
        btn.disabled = false;
        btn.textContent = 'Enviar solicitud →';
        btn.insertAdjacentElement('afterend', box);
      };

      // La CSP de Cloudflare bloquea fetch() hacia Web3Forms, pero no los envios
      // normales de formulario (no define form-action). Si fetch falla, se manda
      // como formulario tradicional y Web3Forms regresa al visitante a /gracias.html,
      // que es donde se registran las conversiones en ese caso.
      const envioTradicional = () => {
        const f = document.createElement('form');
        f.method = 'POST';
        f.action = 'https://api.web3forms.com/submit';
        f.style.display = 'none';
        const campos = Object.assign({}, payload, { redirect: location.origin + '/gracias.html' });
        Object.keys(campos).forEach(k => {
          const i = document.createElement('input');
          i.type = 'hidden';
          i.name = k;
          i.value = campos[k] == null ? '' : String(campos[k]);
          f.appendChild(i);
        });
        try {
          sessionStorage.setItem('vw_lead', JSON.stringify({ servicio: payload.servicio || '', presupuesto: payload.presupuesto || '', cotizacion: conCotizacion }));
        } catch (e) { /* sin sessionStorage: /gracias.html no registra la conversion */ }
        document.body.appendChild(f);
        btn.textContent = 'Enviando…';
        f.submit();
      };

      try {
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const result = await res.json();
        if (result.success) {
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({
            event: 'form_submit_contacto',
            form_name: 'contacto_vonoaweb',
            servicio: payload.servicio || '',
            presupuesto: payload.presupuesto || ''
          });
          if (typeof fbq === 'function') {
            fbq('track', 'Lead', { content_name: payload.servicio || 'contacto_general' });
          }
          if (typeof gtag === 'function') {
            gtag('event', 'generate_lead', { servicio: payload.servicio || '', presupuesto: payload.presupuesto || '', con_cotizacion: conCotizacion });
            // TODO Google Ads: cuando crees la etiqueta exclusiva "Formulario enviado", reemplaza el send_to de abajo.
            gtag('event', 'conversion', { send_to: 'AW-10804436682/0icSCKGEqtUcEMq9-p8o' });
          }
          const name = escHtml(payload.name || 'amigo');
          form.classList.add('sent');
          form.innerHTML = `
            <div class="check">✓</div>
            <h3 style="font-family:var(--font-display);font-size:24px;margin-bottom:10px;">¡Gracias, ${name}!</h3>
            <p style="color:var(--fg-muted);font-size:14px;">${/diagn[oó]stico/i.test(payload.servicio || '')
              ? 'Recibimos tus datos. Auditaremos tu Google Maps, visibilidad en ChatGPT y WhatsApp y te enviaremos tu video-diagnóstico de 5 min en menos de 24 horas hábiles.'
              : 'Recibimos tu mensaje. Fernando o Karina te escriben en menos de 24 horas hábiles.'}</p>
          `;
        } else {
          planB();
        }
      } catch {
        try { envioTradicional(); } catch (e) { planB(); }
      }
    });
  }
})();

/* ── WhatsApp click tracking for ALL buttons (not just the chatbot) ──
   Delegated listener: fires a GA4 'whatsapp_click' event on any wa.me /
   WhatsApp link click anywhere on the site (calculator CTA, footer, etc.).
   Chatbot links (.vwacta) already fire their own event, so they are excluded
   here to avoid double counting. It also fires the Google Ads conversion
   "Contacto WhatsApp" (AW-10804436682/0icSCKGEqtUcEMq9-p8o), set as a PRIMARY
   conversion in Ads so the campaign optimizes toward people who message us. */
(() => {
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest(
      'a[href*="wa.me"]:not(.vwacta), a[href*="api.whatsapp"]:not(.vwacta), a[href*="whatsapp.com/send"]:not(.vwacta)'
    );
    if (!a) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function(){ window.dataLayer.push(arguments); };
    const source = a.id === 'wa-fab' ? 'wa_fab' : a.id === 'calc-cta' ? 'cotizador' : 'site_link';
    window.dataLayer.push({ event: 'whatsapp_click', source });
    if (typeof fbq === 'function') {
      fbq('track', 'Contact', { content_name: source });
    }
    window.gtag('event', 'whatsapp_click', { source });
    // Evita contaminar Smart Bidding con toques accidentales en el boton flotante;
    // solo dispara conversion Ads en botones comerciales explicitos del contenido.
    if (source !== 'wa_fab') {
      window.gtag('event', 'conversion', { send_to: 'AW-10804436682/0icSCKGEqtUcEMq9-p8o' });
    }
  }, true);
})();

/* ── Sticky WhatsApp button (all pages) ──
   En el Hero (portada) aparece despues de bajar 220px para no tapar la prueba social;
   en paginas internas aparece de inmediato y se oculta al abrir el menu o el chat. */
(() => {
  if (document.getElementById('wa-fab')) return;
  var WA = '5215644645574';
  var MSG = (document.body && document.body.dataset && document.body.dataset.waMsg) ||
    'Hola, vengo de vonoaweb.com 👋 Me interesa una página web. ¿Me pasas información?';
  var hasHero = !!document.querySelector('.hero');
  var css = document.createElement('style');
  css.textContent =
    '#wa-fab{position:fixed;left:20px;bottom:20px;bottom:calc(20px + env(safe-area-inset-bottom,0px));z-index:9998;display:flex;align-items:center;gap:9px;' +
    'background:#25D366;color:#07102A;text-decoration:none;padding:11px 17px 11px 12px;border-radius:50px;' +
    'font-family:inherit;font-weight:700;font-size:14px;line-height:1;box-shadow:0 6px 20px rgba(37,211,102,.42);' +
    'transition:opacity .22s ease,transform .22s ease,box-shadow .2s ease}' +
    /* El latido es un aro aparte que solo cambia de tamano y transparencia: lo mueve
       la tarjeta de video sin volver a pintar la pagina en cada cuadro (antes era
       box-shadow). Es del mismo verde que el boton, asi que por dentro no se nota. */
    '#wa-fab::before{content:"";position:absolute;inset:0;border-radius:inherit;background:rgba(37,211,102,.45);' +
    'z-index:-1;pointer-events:none;animation:waPulse 2.6s infinite}' +
    '#wa-fab.fab-hidden{opacity:0;pointer-events:none;transform:translateY(14px)}' +
    '#wa-fab:hover{transform:translateY(-2px);box-shadow:0 10px 28px rgba(37,211,102,.6)}' +
    '#wa-fab svg{width:24px;height:24px;flex:0 0 auto}' +
    /* Crece unos 12px por lado, igual que la sombra de antes: en la pastilla de
       escritorio (~140x46) eso es 1.17 a lo ancho y 1.52 a lo alto. */
    '@keyframes waPulse{0%{transform:scale(1);opacity:1}70%{transform:scale(1.17,1.52);opacity:0}100%{transform:scale(1);opacity:0}}' +
    '@media(max-width:600px){#wa-fab{left:16px;bottom:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px))}}' +
    '@media(max-width:1559px){#wa-fab span{display:none}#wa-fab{padding:13px;border-radius:50%}' +
    '@keyframes waPulse{0%{transform:scale(1);opacity:1}70%{transform:scale(1.48);opacity:0}100%{transform:scale(1);opacity:0}}}' +
    '@media (prefers-reduced-motion:reduce){#wa-fab::before{animation:none;opacity:0}}';
  document.head.appendChild(css);
  var a = document.createElement('a');
  a.id = 'wa-fab';
  if (hasHero && window.scrollY < 220) a.className = 'fab-hidden';
  a.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(MSG);
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.setAttribute('aria-label', 'Escríbenos por WhatsApp');
  a.innerHTML = '<svg viewBox="0 0 32 32" fill="#07102A" xmlns="http://www.w3.org/2000/svg"><path d="M16 .4C7.4.4.5 7.3.5 15.9c0 2.8.7 5.5 2 7.8L.4 31.6l8.1-2.1a15.4 15.4 0 0 0 7.5 1.9c8.6 0 15.5-6.9 15.5-15.5S24.6.4 16 .4zm0 28.3c-2.4 0-4.7-.6-6.7-1.8l-.5-.3-4.8 1.3 1.3-4.7-.3-.5a12.7 12.7 0 0 1-2-6.8C3.2 8.8 8.9 3.2 16 3.2c3.4 0 6.6 1.3 9 3.7a12.6 12.6 0 0 1 3.7 9c0 7.1-5.7 12.8-12.7 12.8zm7-9.5c-.4-.2-2.3-1.1-2.6-1.3-.3-.1-.6-.2-.9.2-.3.4-1 1.3-1.2 1.5-.2.2-.4.3-.8.1-.4-.2-1.6-.6-3.1-1.9-1.1-1-1.9-2.3-2.1-2.7-.2-.4 0-.6.2-.8l.6-.7c.2-.2.3-.4.4-.7.1-.3 0-.5 0-.7-.1-.2-.9-2.1-1.2-2.9-.3-.8-.6-.6-.9-.7h-.7c-.2 0-.6.1-1 .5-.3.4-1.3 1.3-1.3 3.1s1.4 3.6 1.5 3.8c.2.2 2.6 4 6.3 5.6.9.4 1.6.6 2.1.8.9.3 1.7.2 2.3.1.7-.1 2.3-.9 2.6-1.8.3-.9.3-1.7.2-1.8-.1-.2-.3-.3-.7-.5z"/></svg>' +
    '<span>Escríbenos</span>';
  document.body.appendChild(a);
  if (hasHero) {
    window.addEventListener('scroll', function () {
      a.classList.toggle('fab-hidden', window.scrollY < 220);
    }, { passive: true });
  }
})();
