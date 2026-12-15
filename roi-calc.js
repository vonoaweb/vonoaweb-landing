/* ── Calculadora Interactiva de Ventas Perdidas (MXN / USD) ────────────────
   Product-Led CRO 2026: cuantifica antes de mostrar precios cuánto dinero
   pierde el negocio por responder tarde en WhatsApp o no captar leads 24/7. */
(function () {
  var roots = document.querySelectorAll('[data-roi-calc]');
  if (!roots.length) return;

  roots.forEach(function (root) {
    var cur = (root.dataset.currency || 'MXN').toUpperCase();
    var isUsd = cur === 'USD';
    var planMonthly = parseInt(root.dataset.planMonthly || (isUsd ? '495' : '3500'), 10);
    var waNum = root.dataset.wa || '5215644645574';

    var inMsgs = root.querySelector('[data-roi-msgs]');
    var inTicket = root.querySelector('[data-roi-ticket]');
    var inMiss = root.querySelector('[data-roi-miss]');
    if (!inMsgs || !inTicket || !inMiss) return;

    var outMsgs = root.querySelector('[data-out-msgs]');
    var outTicket = root.querySelector('[data-out-ticket]');
    var outMiss = root.querySelector('[data-out-miss]');
    var outCold = root.querySelector('[data-out-cold]');
    var outMonths = root.querySelectorAll('[data-out-month]');
    var outYear = root.querySelector('[data-out-year]');
    var outClients = root.querySelector('[data-out-clients]');
    var barLoss = root.querySelector('[data-bar-loss]');
    var barCost = root.querySelector('[data-bar-cost]');
    var cta = root.querySelector('[data-roi-cta]');

    function fmt(n) {
      return '$' + Math.round(n).toLocaleString(isUsd ? 'en-US' : 'es-MX') + (isUsd ? ' USD' : ' MXN');
    }

    function update() {
      var msgs = parseInt(inMsgs.value, 10) || 0;
      var ticket = parseInt(inTicket.value, 10) || 0;
      var missPct = parseInt(inMiss.value, 10) || 0;

      // Estimacion conservadora: de las consultas enfriadas por demora (>15 min / noche),
      // un 22% se cierra cuando se atiende en <30 seg con pre-calificacion.
      var coldLeads = Math.max(1, Math.round(msgs * (missPct / 100)));
      var recoveredSales = Math.max(1, Math.round(coldLeads * 0.22));
      var monthlyLoss = recoveredSales * ticket;
      var yearlyLoss = monthlyLoss * 12;
      var clientsToPay = Math.max(1, Math.ceil(planMonthly / Math.max(1, ticket)));

      if (outMsgs) outMsgs.textContent = msgs.toLocaleString(isUsd ? 'en-US' : 'es-MX');
      if (outTicket) outTicket.textContent = fmt(ticket);
      if (outMiss) outMiss.textContent = missPct + '%';
      if (outCold) outCold.textContent = coldLeads + (isUsd ? ' leads/mo' : ' consultas/mes');
      outMonths.forEach(function (el) { el.textContent = fmt(monthlyLoss); });
      if (outYear) outYear.textContent = fmt(yearlyLoss);
      if (outClients) {
        outClients.textContent = isUsd
          ? (clientsToPay === 1 ? '1 recovered job/mo' : clientsToPay + ' recovered jobs/mo')
          : (clientsToPay === 1 ? '1 cliente recuperado al mes' : clientsToPay + ' clientes recuperados al mes');
      }

      if (barLoss && barCost) {
        var maxV = Math.max(monthlyLoss, planMonthly, 1);
        barLoss.style.width = Math.max(18, Math.round((monthlyLoss / maxV) * 100)) + '%';
        barCost.style.width = Math.max(8, Math.round((planMonthly / maxV) * 100)) + '%';
      }

      if (cta) {
        if (isUsd) {
          cta.addEventListener('click', function () {
            var msgEl = document.querySelector('#contact-form-en [name="msg"]');
            if (msgEl && !msgEl.value.trim()) {
              msgEl.value = 'ROI calculator estimate: ~' + msgs + ' inquiries/mo, avg job ' + fmt(ticket) +
                ', ~' + missPct + '% after-hours/slow replies (~' + fmt(monthlyLoss) + '/mo left on the table).';
            }
          }, { once: true });
        } else {
          var txt = 'Hola, usé la calculadora en vonoaweb.com: recibimos ~' + msgs +
            ' consultas/mes, nuestro ticket promedio es de ' + fmt(ticket) +
            ' y calculamos ~' + fmt(monthlyLoss) + '/mes en ventas enfriadas. Quiero agendar mi diagnóstico de 15 min.';
          cta.href = 'https://wa.me/' + waNum + '?text=' + encodeURIComponent(txt);
        }
      }
    }

    [inMsgs, inTicket, inMiss].forEach(function (el) {
      el.addEventListener('input', update);
      el.addEventListener('change', update);
    });
    update();
  });
})();
