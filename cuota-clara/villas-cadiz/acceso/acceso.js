/* Accesos — Cuota Clara (7-dic-2026, Villas Cádiz).
 * Una sola página para tres cuentas:
 *   - casa:   invita (visita o personal de servicio), manda el pase por WhatsApp y recibe el
 *             aviso cuando su visita entra.
 *   - caseta: escanea el QR con la cámara (o teclea el folio) y registra la entrada.
 *   - admin:  bitácora, códigos de las casas y la contraseña de la caseta.
 * Habla con el Worker cuota-clara-nube (/api/cuota-clara/acceso/...).
 */
(function () {
  'use strict';
  var SLUG = document.documentElement.getAttribute('data-condominio');
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = LOCAL ? 'http://127.0.0.1:8787/api/cuota-clara' : '/api/cuota-clara';
  var LLAVE = 'cuotaclara.acceso.' + SLUG;
  var LLAVE_SISTEMA = 'cuotaclara.nube.' + SLUG;   // la sesión del sistema de la administración
  var app = document.getElementById('app');
  var sesion = null, yo = null, condominio = document.documentElement.getAttribute('data-nombre') || '';
  var DIAS_CORTOS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var temporizadores = [];

  /* ---------- Utilidades ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function leer(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function guardar(k, v) { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch (e) { /* nada */ } }
  function hoyMX(dias) {
    var d = new Date(Date.now() - 6 * 3600000 + (dias || 0) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  function fechaLarga(iso) {
    var p = iso.split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return DIAS[d.getUTCDay()] + ' ' + p[2] + ' de ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][p[1] - 1];
  }
  function fechaBonita(iso) {
    if (iso === hoyMX()) return 'hoy';
    if (iso === hoyMX(1)) return 'mañana';
    var p = iso.split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return DIAS[d.getUTCDay()] + ' ' + p[2] + ' ' + MESES[p[1] - 1];
  }
  function horaDe(isoUTC) {
    return new Date(isoUTC).toLocaleTimeString('es-MX', { timeZone: 'America/Mexico_City', hour: 'numeric', minute: '2-digit' });
  }
  function diaDe(isoUTC) { return new Date(Date.parse(isoUTC) - 6 * 3600000).toISOString().slice(0, 10); }
  function cuandoEntro(isoUTC) { var d = diaDe(isoUTC); return (d === hoyMX() ? 'Hoy' : d === hoyMX(-1) ? 'Ayer' : fechaBonita(d)) + ', ' + horaDe(isoUTC); }

  function toast(msg, mal) {
    var t = document.createElement('div');
    t.className = 'toast' + (mal ? ' toast--mal' : '');
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3200);
  }

  function pedir(metodo, ruta, cuerpo) {
    var h = { 'content-type': 'application/json' };
    if (sesion && sesion.token) h.authorization = 'Bearer ' + sesion.token;
    return fetch(API + ruta, { method: metodo, headers: h, cache: 'no-store', body: cuerpo ? JSON.stringify(cuerpo) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { d._status = r.status; return d; }); })
      .catch(function () { return { _status: 0, error: 'Sin conexión. Revisa el internet e intenta de nuevo.' }; })
      .then(function (d) {
        if (d._status === 401 && sesion) { salir(d.error || 'Tu sesión terminó. Entra de nuevo.'); throw new Error('sesion'); }
        if (d._status === 403 && d.vencida) { pantallaVencida(); throw new Error('vencida'); }
        return d;
      });
  }

  function limpiarTemporizadores() { temporizadores.forEach(clearInterval); temporizadores = []; pararCamara(); }
  function cada(ms, fn) { temporizadores.push(setInterval(function () { if (!document.hidden) fn(); }, ms)); }

  function barra(derecha) {
    return '<header class="barra"><div class="barra__marca"><small>Accesos</small><b>' + esc(condominio || 'Cuota Clara') + '</b></div>' + (derecha || '') + '</header>';
  }
  function pie() { return '<p class="pie">Cuota Clara · Vonoa Web · <button class="enlace" id="btnSalir" type="button">Salir</button></p>'; }
  function conectarSalir() { var b = $('#btnSalir'); if (b) b.onclick = function () { salir(); }; }

  /* ---------- Entrar y salir ---------- */
  function salir(msg) {
    limpiarTemporizadores();
    var eraSistema = sesion && sesion.deSistema;
    sesion = null; yo = null;
    guardar(LLAVE, null);
    if (eraSistema) guardar(LLAVE_SISTEMA, null);
    pantallaEntrar(msg);
  }

  function pantallaEntrar(msg) {
    limpiarTemporizadores();
    app.innerHTML = barra() +
      '<form class="tarjeta" id="fEntrar" autocomplete="on">' +
      '<h1 class="titulo">Entra a tus accesos</h1>' +
      '<p class="sub" style="margin-top:6px">Los vecinos entran con su <b>número de casa</b> y el <b>código</b> que les dio la administración.</p>' +
      '<label class="campo"><span>Número de casa</span><input class="input" id="eUsuario" autocomplete="username" autocapitalize="none" spellcheck="false" inputmode="text" placeholder="Ejemplo: 45" required></label>' +
      '<label class="campo"><span>Código</span><input class="input mono" id="eClave" type="password" autocomplete="current-password" placeholder="ABC-123" required></label>' +
      '<p class="error" id="eError" role="alert">' + esc(msg || '') + '</p>' +
      '<div class="btns"><button class="btn" type="submit" id="eOk">Entrar</button></div>' +
      '<p class="sub" style="margin-top:14px">¿Eres de la caseta o de la administración? Escribe tu usuario y contraseña en los mismos campos.</p>' +
      '</form>';
    $('#fEntrar').onsubmit = function (ev) {
      ev.preventDefault();
      var b = $('#eOk'); b.disabled = true; b.textContent = 'Entrando…';
      var usuario = $('#eUsuario').value.trim(), clave = $('#eClave').value;
      pedir('POST', '/entrar', { condominio: SLUG, usuario: usuario, clave: clave }).then(function (d) {
        if (!d.token) { $('#eError').textContent = d.error || 'No se pudo entrar.'; b.disabled = false; b.textContent = 'Entrar'; return; }
        if (d.rol === 'vecinos') { $('#eError').textContent = 'Esa es la cuenta para apartar canchas. Aquí se entra con el número de casa y su código.'; b.disabled = false; b.textContent = 'Entrar'; return; }
        sesion = { token: d.token, rol: d.rol };
        guardar(LLAVE, sesion);
        arrancar();
      }).catch(function () { b.disabled = false; b.textContent = 'Entrar'; });
    };
  }

  function pantallaVencida() {
    limpiarTemporizadores();
    app.innerHTML = barra() + '<div class="tarjeta"><h2>La prueba terminó</h2><p>Para seguir usando los accesos, la administración debe contratar el servicio con Vonoa Web.</p></div>';
  }

  function arrancar() {
    sesion = sesion || leer(LLAVE);
    if (!sesion) {   // ¿la administración ya entró al sistema en este navegador?
      var s = leer(LLAVE_SISTEMA);
      if (s && s.token && s.rol === 'admin') sesion = { token: s.token, rol: 'admin', deSistema: true };
    }
    if (!sesion) return pantallaEntrar();
    app.innerHTML = barra() + '<p class="vacio">Cargando…</p>';
    pedir('GET', '/acceso/yo').then(function (d) {
      if (!d.rol) return pantallaEntrar(d.error);
      yo = d; condominio = d.condominio;
      if (d.rol === 'casa') return vistaCasa();
      if (d.rol === 'caseta') return vistaCaseta();
      if (d.rol === 'admin') return vistaAdmin();
      salir('Esa cuenta no tiene accesos.');
    }).catch(function () { /* ya se mostró */ });
  }

  /* =====================================================================
   *  LA CASA
   * ===================================================================== */
  var vistos = 0;
  function vistaCasa() {
    limpiarTemporizadores();
    app.innerHTML = barra('<span class="chip">Casa ' + esc(yo.casa) + '</span>') +
      '<div id="cAviso"></div>' +
      '<div class="btns"><button class="btn btn--lima" id="cInvitar" type="button">+ Invitar a alguien</button></div>' +
      '<section class="tarjeta"><h2>Mis invitaciones</h2><p>Mándale a cada quien su pase por WhatsApp.</p><div id="cInv"><p class="vacio">Cargando…</p></div></section>' +
      '<section class="tarjeta"><h2>Quién ha entrado</h2><p>Lo que registró la caseta para tu casa.</p><div id="cEnt"><p class="vacio">Cargando…</p></div>' +
      '<div class="btns" id="cNotifCaja" hidden><button class="btn btn--borde" id="cNotif" type="button">Avisarme en este celular</button></div></section>' +
      pie();
    conectarSalir();
    $('#cInvitar').onclick = function () { formularioInvitacion(); };
    if ('Notification' in window && Notification.permission === 'default') {
      $('#cNotifCaja').hidden = false;
      $('#cNotif').onclick = function () {
        Notification.requestPermission().then(function (p) {
          $('#cNotifCaja').hidden = true;
          toast(p === 'granted' ? 'Listo: te avisaremos mientras tengas esta página abierta' : 'No se activaron los avisos');
        });
      };
    }
    cargarInvitaciones();
    cargarAvisos(true);
    cada(15000, function () { cargarAvisos(false); });
  }

  function cargarInvitaciones() {
    pedir('GET', '/acceso/invitaciones').then(function (d) {
      var caja = $('#cInv'); if (!caja) return;
      var l = d.invitaciones || [];
      if (!l.length) { caja.innerHTML = '<p class="vacio">Todavía no invitas a nadie.</p>'; return; }
      caja.innerHTML = '<ul class="lista">' + l.map(function (i) {
        return '<li><div class="lista__txt"><b>' + esc(i.nombre) + '</b><small>' + esc(describir(i)) + '</small></div>' +
          '<button class="btn btn--chico btn--claro" type="button" data-ver="' + esc(i.id) + '">Pase</button></li>';
      }).join('') + '</ul>';
      caja.querySelectorAll('[data-ver]').forEach(function (b) {
        b.onclick = function () { var i = l.filter(function (x) { return x.id === b.getAttribute('data-ver'); })[0]; if (i) mostrarPase(i); };
      });
    }).catch(function () {});
  }

  function describir(i) {
    if (i.tipo === 'servicio') {
      return 'Personal de servicio · ' + i.dias.map(function (d) { return DIAS[d]; }).join(', ') + ' · ' + i.horaIni + ' a ' + i.horaFin;
    }
    var f = i.desde === i.hasta ? fechaBonita(i.desde) : 'del ' + fechaBonita(i.desde) + ' al ' + fechaBonita(i.hasta);
    return 'Visita · ' + f + (i.personas > 1 ? ' · ' + i.personas + ' personas' : '') + (i.placas ? ' · ' + i.placas : '');
  }

  function cargarAvisos(primera) {
    pedir('GET', '/acceso/avisos').then(function (d) {
      var l = d.entradas || [];
      var sinVer = l.filter(function (e) { return !e.visto; });
      var caja = $('#cEnt');
      if (caja) {
        caja.innerHTML = l.length ? '<ul class="lista">' + l.slice(0, 15).map(function (e) {
          return '<li><div class="lista__txt"><b>' + esc(e.nombre) + '</b><small>' + esc(e.tipo) + (e.personas > 1 ? ' · ' + e.personas + ' personas' : '') + (e.placas ? ' · ' + esc(e.placas) : '') + '</small></div>' +
            '<span class="lista__hora">' + esc(cuandoEntro(e.fecha)) + '</span></li>';
        }).join('') + '</ul>' : '<p class="vacio">Nadie ha entrado todavía.</p>';
      }
      var av = $('#cAviso');
      if (av) {
        av.innerHTML = sinVer.length ? '<div class="aviso" role="alert"><div class="aviso__txt"><b>' +
          (sinVer.length === 1 ? 'Llegó ' + esc(sinVer[0].nombre) : 'Llegaron ' + sinVer.length + ' personas') + '</b>' +
          esc(sinVer.length === 1 ? 'Entró ' + cuandoEntro(sinVer[0].fecha).toLowerCase() : sinVer.map(function (e) { return e.nombre; }).join(', ')) +
          '</div><button class="btn btn--chico" type="button" id="cVisto">Enterado</button></div>' : '';
        if (sinVer.length) $('#cVisto').onclick = function () { pedir('POST', '/acceso/avisos/visto').then(function () { vistos = 0; cargarAvisos(true); }).catch(function () {}); };
      }
      if (!primera && sinVer.length > vistos) {
        var nuevo = sinVer[0];
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        if ('Notification' in window && Notification.permission === 'granted') {
          try { new Notification('Llegó ' + nuevo.nombre, { body: condominio + ' · entró ' + horaDe(nuevo.fecha), tag: nuevo.id }); } catch (e) { /* algunos celulares no dejan */ }
        }
      }
      vistos = sinVer.length;
    }).catch(function () {});
  }

  function formularioInvitacion() {
    limpiarTemporizadores();
    var tipo = 'visita';
    app.innerHTML = barra('<span class="chip">Casa ' + esc(yo.casa) + '</span>') +
      '<form class="tarjeta" id="fInv">' +
      '<h1 class="titulo">Invitar a alguien</h1>' +
      '<div class="seg" style="margin-top:14px" role="group" aria-label="Tipo de invitación">' +
      '<button type="button" data-tipo="visita" aria-pressed="true">Una visita</button>' +
      '<button type="button" data-tipo="servicio" aria-pressed="false">Viene seguido</button></div>' +
      '<label class="campo"><span>Nombre de quien viene</span><input class="input" id="iNombre" autocomplete="off" maxlength="80" required placeholder="Nombre y apellido"></label>' +
      '<div id="iVisita">' +
      '<div class="campo"><span>¿Qué día viene?</span><div class="seg" role="group" aria-label="Día">' +
      '<button type="button" data-dia="0" aria-pressed="true">Hoy</button><button type="button" data-dia="1" aria-pressed="false">Mañana</button><button type="button" data-dia="otro" aria-pressed="false">Otro día</button></div></div>' +
      '<div class="fila2" id="iOtro" hidden><label class="campo"><span>Desde</span><input class="input" type="date" id="iDesde"></label><label class="campo"><span>Hasta</span><input class="input" type="date" id="iHasta"></label></div>' +
      '<label class="campo"><span>¿Cuántas personas?</span><input class="input" type="number" id="iPersonas" min="1" max="50" value="1" inputmode="numeric"></label>' +
      '</div>' +
      '<div id="iServicio" hidden>' +
      '<div class="campo"><span>¿Qué días viene?</span><div class="dias">' + DIAS_CORTOS.map(function (d, n) {
        return '<label title="' + DIAS[n] + '"><input type="checkbox" value="' + n + '"' + (n >= 1 && n <= 5 ? ' checked' : '') + '><span>' + d + '</span></label>';
      }).join('') + '</div></div>' +
      '<div class="fila2"><label class="campo"><span>Entra desde</span><input class="input" type="time" id="iIni" value="07:00"></label><label class="campo"><span>Hasta las</span><input class="input" type="time" id="iFin" value="19:00"></label></div>' +
      '<p class="sub" style="margin-top:8px">Para quien trabaja en tu casa: limpieza, jardín, chofer. Su pase vale un año, solo esos días y horas.</p>' +
      '</div>' +
      '<label class="campo"><span>Placas del auto <small style="display:inline;font-weight:400">(si viene en auto)</small></span><input class="input mono" id="iPlacas" maxlength="15" autocapitalize="characters" placeholder="JKL-123-A"></label>' +
      '<label class="campo"><span>Nota para la caseta <small style="display:inline;font-weight:400">(opcional)</small></span><input class="input" id="iNota" maxlength="200" placeholder="Viene a la comida; trae pastel"></label>' +
      '<p class="error" id="iError" role="alert"></p>' +
      '<div class="btns"><button class="btn" type="submit" id="iOk">Crear pase</button><button class="btn btn--claro" type="button" id="iCancel">Cancelar</button></div>' +
      '</form>';
    var dia = '0';
    $('#iDesde').min = hoyMX(); $('#iHasta').min = hoyMX(); $('#iDesde').value = hoyMX(); $('#iHasta').value = hoyMX();
    app.querySelectorAll('[data-tipo]').forEach(function (b) {
      b.onclick = function () {
        tipo = b.getAttribute('data-tipo');
        app.querySelectorAll('[data-tipo]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        $('#iVisita').hidden = tipo !== 'visita'; $('#iServicio').hidden = tipo !== 'servicio';
      };
    });
    app.querySelectorAll('[data-dia]').forEach(function (b) {
      b.onclick = function () {
        dia = b.getAttribute('data-dia');
        app.querySelectorAll('[data-dia]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        $('#iOtro').hidden = dia !== 'otro';
      };
    });
    $('#iCancel').onclick = vistaCasa;
    $('#fInv').onsubmit = function (ev) {
      ev.preventDefault();
      var c = { tipo: tipo, nombre: $('#iNombre').value, placas: $('#iPlacas').value, nota: $('#iNota').value };
      if (tipo === 'visita') {
        if (dia === 'otro') { c.desde = $('#iDesde').value; c.hasta = $('#iHasta').value || c.desde; }
        else { c.desde = c.hasta = hoyMX(Number(dia)); }
        c.personas = Number($('#iPersonas').value) || 1;
      } else {
        c.dias = [].map.call(app.querySelectorAll('.dias input:checked'), function (x) { return Number(x.value); });
        c.horaIni = $('#iIni').value; c.horaFin = $('#iFin').value;
      }
      var b = $('#iOk'); b.disabled = true; b.textContent = 'Creando…';
      pedir('POST', '/acceso/invitaciones', c).then(function (d) {
        if (!d.invitacion) { $('#iError').textContent = d.error || 'No se pudo crear.'; b.disabled = false; b.textContent = 'Crear pase'; return; }
        mostrarPase(d.invitacion, true);
      }).catch(function () { b.disabled = false; b.textContent = 'Crear pase'; });
    };
    $('#iNombre').focus();
  }

  function mensajeWhatsApp(i) {
    var cuando = i.tipo === 'servicio'
      ? 'los ' + i.dias.map(function (d) { return DIAS[d]; }).join(', ') + ', de ' + i.horaIni + ' a ' + i.horaFin
      : (i.desde === i.hasta ? 'el ' + fechaLarga(i.desde) : 'del ' + fechaLarga(i.desde) + ' al ' + fechaLarga(i.hasta));
    return 'Hola ' + i.nombre.split(' ')[0] + ', este es tu pase para entrar a ' + condominio + ' (casa ' + i.casa + '), ' + cuando + '.\n' +
      'En la caseta enseña el código QR de esta liga:\n' + i.liga;
  }

  function mostrarPase(i, recien) {
    limpiarTemporizadores();
    var qr = API + '/acceso/qr/' + (i.liga.match(/t=([a-f0-9]{32})/) || [])[1] + '.gif';
    app.innerHTML = barra('<span class="chip">Casa ' + esc(yo.casa) + '</span>') +
      '<section class="tarjeta">' +
      (recien ? '<p class="etiqueta etiqueta--verde">Pase creado</p>' : '') +
      '<h1 class="titulo" style="margin-top:8px">' + esc(i.nombre) + '</h1>' +
      '<p class="sub" style="margin-top:4px">' + esc(describir(i)) + '</p>' +
      '<img class="qr" src="' + esc(qr) + '" alt="Código QR del pase" width="280" height="280">' +
      '<div class="folio"><small>Folio</small><b class="mono">' + esc(i.folio) + '</b></div>' +
      '<div class="btns">' +
      '<a class="btn btn--verde" id="pWa" href="https://wa.me/?text=' + encodeURIComponent(mensajeWhatsApp(i)) + '" target="_blank" rel="noopener">Mandar por WhatsApp</a>' +
      '<button class="btn btn--claro" type="button" id="pCopiar">Copiar la liga</button>' +
      '<button class="btn btn--borde" type="button" id="pVolver">Listo</button>' +
      '</div>' +
      '<p style="margin-top:18px;text-align:center"><button class="enlace" type="button" id="pCancelar" style="color:var(--rojo)">Cancelar esta invitación</button></p>' +
      '</section>';
    $('#pVolver').onclick = vistaCasa;
    $('#pCopiar').onclick = function () {
      var t = mensajeWhatsApp(i);
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Copiado. Pégalo en WhatsApp'); }, function () { prompt('Copia este mensaje:', t); });
    };
    $('#pCancelar').onclick = function () {
      if (!confirm('¿Cancelar el pase de ' + i.nombre + '? Ya no podrá entrar con él.')) return;
      pedir('POST', '/acceso/invitaciones/' + i.id + '/cancelar').then(function (d) {
        if (d.ok) { toast('Invitación cancelada'); vistaCasa(); } else toast(d.error || 'No se pudo cancelar', true);
      }).catch(function () {});
    };
  }

  /* =====================================================================
   *  LA CASETA
   * ===================================================================== */
  var camara = null, leyendo = false, detector = null, lienzo = null, ultimoCodigo = '', ultimoEn = 0;

  function vistaCaseta() {
    limpiarTemporizadores();
    app.innerHTML = barra('<span class="chip">Caseta</span>') +
      '<div class="btns btns--2"><button class="btn btn--lima" id="kEscanear" type="button">Escanear QR</button><button class="btn" id="kManual" type="button">Sin pase</button></div>' +
      '<div id="kCamara" hidden><div class="camara"><video id="kVideo" playsinline muted></video><div class="camara__marco"></div><p class="camara__msg">Apunta al código QR</p></div>' +
      '<div class="btns"><button class="btn btn--claro" id="kParar" type="button">Cerrar cámara</button></div></div>' +
      '<form class="tarjeta" id="kFolioF"><h2>¿No se lee el QR?</h2><p>Escribe el folio de 6 letras que viene debajo.</p>' +
      '<div style="display:flex;gap:8px;margin-top:12px"><input class="input mono" id="kFolio" maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="ABC123" style="flex:1">' +
      '<button class="btn btn--chico" type="submit" style="min-height:54px">Revisar</button></div></form>' +
      '<div id="kResultado"></div>' +
      '<section class="tarjeta"><h2>Entradas de hoy</h2><div id="kHoy"><p class="vacio">Cargando…</p></div></section>' +
      pie();
    conectarSalir();
    $('#kEscanear').onclick = abrirCamara;
    $('#kParar').onclick = pararCamara;
    $('#kManual').onclick = function () { formularioSinPase(); };
    $('#kFolioF').onsubmit = function (ev) { ev.preventDefault(); var v = $('#kFolio').value.trim(); if (v) revisarCodigo(v); };
    cargarHoy();
    cada(30000, cargarHoy);
  }

  function cargarHoy() {
    pedir('GET', '/acceso/bitacora').then(function (d) {
      var caja = $('#kHoy'); if (!caja) return;
      var l = d.entradas || [];
      caja.innerHTML = l.length ? '<ul class="lista">' + l.map(filaEntrada).join('') + '</ul>' : '<p class="vacio">Todavía no entra nadie hoy.</p>';
    }).catch(function () {});
  }
  function filaEntrada(e) {
    return '<li><div class="lista__txt"><b>' + esc(e.nombre) + '</b><small>Casa ' + esc(e.casa) + ' · ' + esc(e.tipo) +
      (e.personas > 1 ? ' · ' + e.personas + ' personas' : '') + (e.placas ? ' · ' + esc(e.placas) : '') +
      (e.nota ? '<br>' + esc(e.nota) : '') + '</small></div><span class="lista__hora">' + esc(horaDe(e.fecha)) + '</span></li>';
  }

  function abrirCamara() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Este celular no deja usar la cámara aquí. Escribe el folio.', true); return; }
    $('#kResultado').innerHTML = '';
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(function (stream) {
      camara = stream;
      var v = $('#kVideo'); v.srcObject = stream; v.play();
      $('#kCamara').hidden = false;
      leyendo = true;
      prepararLector().then(function () { requestAnimationFrame(leerCuadro); });
    }).catch(function () { toast('No se pudo abrir la cámara. Dale permiso o escribe el folio.', true); });
  }
  function pararCamara() {
    leyendo = false;
    if (camara) { camara.getTracks().forEach(function (t) { t.stop(); }); camara = null; }
    var c = $('#kCamara'); if (c) c.hidden = true;
  }
  function prepararLector() {
    if (detector || window.jsQR) return Promise.resolve();
    if ('BarcodeDetector' in window) {
      return window.BarcodeDetector.getSupportedFormats().then(function (f) {
        if (f.indexOf('qr_code') >= 0) { detector = new window.BarcodeDetector({ formats: ['qr_code'] }); return; }
        return cargarJsQR();
      }).catch(cargarJsQR);
    }
    return cargarJsQR();
  }
  function cargarJsQR() {
    return new Promise(function (ok, mal) {
      var s = document.createElement('script'); s.src = 'jsQR.js'; s.onload = ok; s.onerror = mal; document.head.appendChild(s);
    });
  }
  function leerCuadro() {
    if (!leyendo) return;
    var v = $('#kVideo');
    if (!v || v.readyState < 2) { requestAnimationFrame(leerCuadro); return; }
    var hecho = function (texto) {
      if (texto && (texto !== ultimoCodigo || Date.now() - ultimoEn > 4000)) {
        ultimoCodigo = texto; ultimoEn = Date.now();
        if (navigator.vibrate) navigator.vibrate(120);
        pararCamara();
        revisarCodigo(texto);
        return;
      }
      setTimeout(function () { requestAnimationFrame(leerCuadro); }, 120);
    };
    if (detector) {
      detector.detect(v).then(function (r) { hecho(r && r[0] && r[0].rawValue); }).catch(function () { hecho(null); });
    } else if (window.jsQR) {
      lienzo = lienzo || document.createElement('canvas');
      var w = 480, h = Math.round(480 * v.videoHeight / v.videoWidth) || 480;
      lienzo.width = w; lienzo.height = h;
      var cx = lienzo.getContext('2d', { willReadFrequently: true });
      cx.drawImage(v, 0, 0, w, h);
      var r = window.jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
      hecho(r && r.data);
    } else hecho(null);
  }

  function revisarCodigo(codigo) {
    var caja = $('#kResultado');
    caja.innerHTML = '<p class="vacio">Revisando…</p>';
    pedir('POST', '/acceso/revisar', { codigo: codigo }).then(function (d) {
      if (!d.encontrado) {
        caja.innerHTML = '<div class="resultado resultado--no" role="alert"><p class="resultado__estado">NO PASA</p><p style="margin-top:6px">' + esc(d.motivo || d.error || 'Código no válido.') + '</p></div>';
        return;
      }
      var i = d.invitacion;
      var yaEntro = (d.entradasHoy || []).length;
      caja.innerHTML = '<div class="resultado ' + (d.vale ? 'resultado--si' : 'resultado--no') + '" role="alert">' +
        '<p class="resultado__estado">' + (d.vale ? 'PUEDE PASAR' : 'NO PASA') + '</p>' +
        (d.vale ? '' : '<p style="margin-top:6px;font-weight:700">' + esc(d.motivo) + '</p>') +
        '<dl class="datos"><dt>Nombre</dt><dd>' + esc(i.nombre) + '</dd><dt>Va a</dt><dd>Casa ' + esc(i.casa) + '</dd>' +
        '<dt>Tipo</dt><dd>' + esc(i.tipo === 'servicio' ? 'Personal de servicio' : 'Visita') + '</dd>' +
        (i.personas > 1 ? '<dt>Personas</dt><dd>' + i.personas + '</dd>' : '') +
        (i.placas ? '<dt>Placas</dt><dd class="mono">' + esc(i.placas) + '</dd>' : '') +
        (i.nota ? '<dt>Nota</dt><dd>' + esc(i.nota) + '</dd>' : '') +
        (yaEntro ? '<dt>Hoy</dt><dd>Ya entró ' + yaEntro + (yaEntro === 1 ? ' vez' : ' veces') + ' (' + d.entradasHoy.map(horaDe).join(', ') + ')</dd>' : '') +
        '</dl><div class="btns">' +
        (d.vale ? '<button class="btn btn--verde" id="kRegistrar" type="button">Registrar entrada</button>'
          : '<button class="btn btn--borde" id="kForzar" type="button">Dejar pasar de todos modos</button>') +
        '<button class="btn btn--claro" id="kOtro" type="button">Escanear otro</button></div></div>';
      var registrar = function (forzar) {
        pedir('POST', '/acceso/entrada', { invitacion: i.id, forzar: !!forzar }).then(function (r) {
          if (!r.entrada) { toast(r.error || 'No se pudo registrar', true); return; }
          toast('Entrada registrada: ' + i.nombre + ' a las ' + horaDe(r.entrada.fecha));
          caja.innerHTML = ''; $('#kFolio').value = '';
          cargarHoy();
        }).catch(function () {});
      };
      if (d.vale) $('#kRegistrar').onclick = function () { registrar(false); };
      else $('#kForzar').onclick = function () { if (confirm('El pase no es válido: ' + d.motivo + '\n\n¿Lo dejas pasar? Quedará anotado.')) registrar(true); };
      $('#kOtro').onclick = function () { caja.innerHTML = ''; abrirCamara(); };
    }).catch(function () { caja.innerHTML = ''; });
  }

  function formularioSinPase() {
    pararCamara();
    var caja = $('#kResultado');
    caja.innerHTML = '<form class="tarjeta" id="mF"><h2>Entrada sin pase</h2><p>Para quien llega sin invitación: la casa debe autorizarlo.</p>' +
      '<div class="fila2"><label class="campo"><span>Casa</span><input class="input" id="mCasa" inputmode="text" maxlength="10" required placeholder="45"></label>' +
      '<label class="campo"><span>Tipo</span><select class="input" id="mTipo">' + ['Visita', 'Paquetería', 'Servicio', 'Proveedor', 'Taxi o app', 'Otro'].map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></label></div>' +
      '<label class="campo"><span>Nombre</span><input class="input" id="mNombre" maxlength="80" required autocomplete="off"></label>' +
      '<div class="fila2"><label class="campo"><span>Placas</span><input class="input mono" id="mPlacas" maxlength="15" autocapitalize="characters"></label>' +
      '<label class="campo"><span>Personas</span><input class="input" type="number" id="mPersonas" min="1" max="50" value="1"></label></div>' +
      '<label class="campo"><span>Nota</span><input class="input" id="mNota" maxlength="200" placeholder="Autorizó la señora por teléfono"></label>' +
      '<p class="error" id="mError" role="alert"></p>' +
      '<div class="btns btns--2"><button class="btn btn--claro" type="button" id="mCancel">Cancelar</button><button class="btn" type="submit">Registrar</button></div></form>';
    $('#mCancel').onclick = function () { caja.innerHTML = ''; };
    $('#mF').onsubmit = function (ev) {
      ev.preventDefault();
      pedir('POST', '/acceso/entrada', { casa: $('#mCasa').value, nombre: $('#mNombre').value, tipo: $('#mTipo').value,
        placas: $('#mPlacas').value, personas: Number($('#mPersonas').value) || 1, nota: $('#mNota').value }).then(function (r) {
        if (!r.entrada) { $('#mError').textContent = r.error || 'No se pudo registrar.'; return; }
        toast('Entrada registrada a las ' + horaDe(r.entrada.fecha));
        caja.innerHTML = '';
        cargarHoy();
      }).catch(function () {});
    };
    $('#mCasa').focus();
  }

  /* =====================================================================
   *  LA ADMINISTRACIÓN
   * ===================================================================== */
  var pestana = 'bitacora';
  function vistaAdmin() {
    limpiarTemporizadores();
    app.innerHTML = barra('<span class="chip">Administración</span>') +
      '<div class="tabs" role="tablist">' +
      '<button role="tab" data-p="bitacora">Bitácora</button><button role="tab" data-p="cuentas">Códigos de las casas</button><button role="tab" data-p="caseta">Caseta</button></div>' +
      '<div id="aCuerpo"></div><div class="imprimible" id="aImprimir"></div>' + pie();
    conectarSalir();
    app.querySelectorAll('[data-p]').forEach(function (b) {
      b.setAttribute('aria-selected', String(b.getAttribute('data-p') === pestana));
      b.onclick = function () { pestana = b.getAttribute('data-p'); vistaAdmin(); };
    });
    if (pestana === 'bitacora') adminBitacora();
    else if (pestana === 'cuentas') adminCuentas();
    else adminCaseta();
  }

  function adminBitacora() {
    var c = $('#aCuerpo');
    c.innerHTML = '<section class="tarjeta"><h2>Quién entró</h2><p>Por día, o todo lo de una casa.</p>' +
      '<div class="fila2"><label class="campo"><span>Día</span><input class="input" type="date" id="bDia" value="' + hoyMX() + '" max="' + hoyMX() + '"></label>' +
      '<label class="campo"><span>Casa</span><input class="input" id="bCasa" placeholder="Todas" maxlength="10"></label></div>' +
      '<div id="bLista"><p class="vacio">Cargando…</p></div></section>';
    var cargar = function () {
      var casa = $('#bCasa').value.trim();
      pedir('GET', '/acceso/bitacora?' + (casa ? 'casa=' + encodeURIComponent(casa) : 'dia=' + $('#bDia').value)).then(function (d) {
        var l = d.entradas || [];
        $('#bLista').innerHTML = l.length ? '<p class="sub" style="margin-top:12px">' + l.length + (l.length === 1 ? ' entrada' : ' entradas') + '</p>' +
          '<table class="tabla"><thead><tr><th>Hora</th><th>Quién</th><th>Casa</th></tr></thead><tbody>' + l.map(function (e) {
            return '<tr><td><b>' + esc(casa ? cuandoEntro(e.fecha) : horaDe(e.fecha)) + '</b></td><td>' + esc(e.nombre) + '<br><small class="sub">' + esc(e.tipo) +
              (e.placas ? ' · ' + esc(e.placas) : '') + (e.invitacion ? ' · con pase' : ' · sin pase') + (e.nota ? ' · ' + esc(e.nota) : '') + '</small></td><td>' + esc(e.casa) + '</td></tr>';
          }).join('') + '</tbody></table>' : '<p class="vacio">Nadie entró.</p>';
      }).catch(function () {});
    };
    $('#bDia').onchange = cargar;
    var t; $('#bCasa').oninput = function () { clearTimeout(t); t = setTimeout(cargar, 400); };
    cargar();
    cada(30000, cargar);
  }

  function adminCuentas() {
    var c = $('#aCuerpo');
    c.innerHTML = '<section class="tarjeta"><p class="vacio">Cargando…</p></section>';
    pedir('GET', '/acceso/cuentas').then(function (d) {
      var con = (d.casas || []).map(function (x) { return x.casa; });
      var claves = d.clavesSistema && d.clavesSistema.length ? d.clavesSistema : null;
      c.innerHTML = '<section class="tarjeta"><h2>Códigos de las casas</h2>' +
        '<p>Cada casa entra con su número y su código. ' + con.length + ' casas ya tienen código.</p>' +
        (claves ? '<p class="sub" style="margin-top:8px">El sistema tiene ' + claves.length + ' casas dadas de alta.</p>'
          : '<label class="campo"><span>¿Cuántas casas tiene el condominio?</span><input class="input" type="number" id="cTotal" min="1" max="600" value="131"><small>Casas numeradas del 1 al total.</small></label>') +
        '<div class="btns"><button class="btn btn--lima" id="cGenerar" type="button">Dar código a las casas que no tienen</button></div>' +
        '<label class="campo" style="margin-top:22px"><span>Cambiar el código de una casa</span><small>Si una casa perdió su código o se mudaron. El código anterior deja de servir.</small></label>' +
        '<div style="display:flex;gap:8px"><input class="input" id="cUna" placeholder="Casa" maxlength="10" style="flex:1"><button class="btn btn--chico" id="cReponer" type="button" style="min-height:54px">Nuevo código</button></div>' +
        '</section><div id="cNuevos"></div>';
      $('#cGenerar').onclick = function () {
        var lista = claves || Array.from({ length: Math.max(1, Math.min(600, Number($('#cTotal').value) || 0)) }, function (_, n) { return String(n + 1); });
        var faltan = lista.filter(function (k) { return con.indexOf(String(k).toUpperCase()) < 0; });
        if (!faltan.length) { toast('Todas las casas ya tienen código'); return; }
        if (!confirm('Se van a crear códigos para ' + faltan.length + ' casas. Los verás una sola vez: imprímelos o mándalos al momento. ¿Seguimos?')) return;
        generar(faltan, false);
      };
      $('#cReponer').onclick = function () {
        var k = $('#cUna').value.trim(); if (!k) return;
        if (!confirm('¿Nuevo código para la casa ' + k + '? El anterior deja de servir.')) return;
        generar([k], true);
      };
    }).catch(function () {});
  }

  function mensajeCodigo(x) {
    var url = location.origin + location.pathname;
    return 'Hola, casa ' + x.casa + '. Ya pueden invitar a sus visitas con pase QR en ' + condominio + '.\n' +
      'Entren aquí: ' + url + '\nNúmero de casa: ' + x.casa + '\nCódigo: ' + x.codigo + '\nNo compartan su código.';
  }

  function generar(casas, reponer) {
    pedir('POST', '/acceso/cuentas/casas', { casas: casas, reponer: reponer }).then(function (d) {
      if (!d.codigos) { toast(d.error || 'No se pudo', true); return; }
      var l = d.codigos;
      $('#cNuevos').innerHTML = '<section class="tarjeta tarjeta--tinta"><h2>' + l.length + (l.length === 1 ? ' código nuevo' : ' códigos nuevos') + '</h2>' +
        '<p>Se ven solo esta vez. Imprímelos o mándalos ahora.</p><div class="btns"><button class="btn btn--lima" id="cImprimir" type="button">Imprimir tarjetitas</button></div>' +
        '<table class="tabla" style="color:#fff"><thead><tr><th style="color:#B9BDB2;border-color:var(--lima)">Casa</th><th style="color:#B9BDB2;border-color:var(--lima)">Código</th><th style="border-color:var(--lima)"></th></tr></thead><tbody>' +
        l.map(function (x, n) {
          return '<tr><td><b>' + esc(x.casa) + '</b></td><td class="mono"><b>' + esc(x.codigo) + '</b></td><td style="text-align:right">' +
            '<a class="enlace" style="color:var(--lima)" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(mensajeCodigo(x)) + '">WhatsApp</a></td></tr>';
        }).join('') + '</tbody></table></section>';
      $('#aImprimir').innerHTML = l.map(function (x) {
        return '<div class="codigo-tarjeta">' + esc(condominio) + ' · Accesos<br>Casa <b>' + esc(x.casa) + '</b><br>Código: <b class="mono">' + esc(x.codigo) + '</b><br>' + esc(location.origin + location.pathname) + '</div>';
      }).join('');
      $('#cImprimir').onclick = function () { window.print(); };
      $('#cNuevos').scrollIntoView({ behavior: 'smooth' });
    }).catch(function () {});
  }

  function adminCaseta() {
    var c = $('#aCuerpo');
    c.innerHTML = '<section class="tarjeta"><h2>Cuenta de la caseta</h2>' +
      '<p>El guardia entra en el celular de la caseta con el usuario <b>caseta</b>. Escanea los pases y registra quién entra.</p>' +
      '<div class="btns"><button class="btn btn--lima" id="kNueva" type="button">Crear o cambiar la contraseña</button></div><div id="kClave"></div></section>';
    $('#kNueva').onclick = function () {
      if (!confirm('¿Crear una contraseña nueva para la caseta? Si ya había una, deja de servir y el guardia tendrá que entrar de nuevo.')) return;
      pedir('POST', '/acceso/cuentas/caseta').then(function (d) {
        if (!d.clave) { toast(d.error || 'No se pudo', true); return; }
        $('#kClave').innerHTML = '<div class="tarjeta tarjeta--tinta"><dl class="datos"><dt style="color:#B9BDB2">Página</dt><dd style="word-break:break-all">' + esc(location.origin + location.pathname) + '</dd>' +
          '<dt style="color:#B9BDB2">Usuario</dt><dd class="mono">caseta</dd><dt style="color:#B9BDB2">Contraseña</dt><dd class="mono">' + esc(d.clave) + '</dd></dl>' +
          '<p style="margin-top:10px;color:#B9BDB2">Se ve solo esta vez. Apúntala para la caseta.</p></div>';
      }).catch(function () {});
    };
  }

  arrancar();
})();
