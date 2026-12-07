/* Shared form handling for the TapeList web calculators. */
(function () {
  'use strict';
  var C = window.TapeCalc;
  var metric = false;

  function $(id) { return document.getElementById(id); }
  function fmt(x, d) { return (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('en-US', { maximumFractionDigits: d }); }
  function area(ft2) { return metric ? fmt(ft2 * C.FT2, 1) + ' m²' : fmt(ft2, 0) + ' sq ft'; }
  function vol(L) { return metric ? fmt(L, 1) + ' L' : fmt(L, 1) + ' L (' + fmt(L / 3.785411784, 2) + ' US gal)'; }
  function litres(L) { return fmt(L, 1) + ' L'; }

  function readLen(id) {
    var el = $(id), v = C.parseLength(el.value, metric);
    var ok = isFinite(v) && v > 0 && v < (metric ? 100 : 330);
    el.classList.toggle('bad', !ok && el.value.trim() !== '');
    return ok ? (metric ? v / C.FT : v) : NaN;
  }
  function readInt(id, min, max) {
    var v = parseInt($(id).value, 10);
    return isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
  }

  function setUnits(m) {
    metric = m;
    $('u-ft').setAttribute('aria-pressed', String(!m));
    $('u-m').setAttribute('aria-pressed', String(m));
    var ph = m ? ['4.2', '3.6', '2.44'] : ["14'", "12'", "8'"];
    ['len', 'wid', 'hgt'].forEach(function (id, i) { $(id).placeholder = ph[i]; $(id).value = ''; });
    document.querySelectorAll('.unit-hint').forEach(function (e) {
      e.textContent = m ? 'metres, e.g. 3.6' : "feet and inches, e.g. 12' 6\" or 12.5";
    });
    run();
  }

  function li(what, sub, qty, cost) {
    return '<li><span class="what">' + what + (sub ? '<small>' + sub + '</small>' : '') + '</span><span class="qty">' + String(qty).split(' + ').map(function (x) { return '<span class="nw">' + x + '</span>'; }).join(' + ') +
      (cost ? '<span class="cost"><span class="sr">, </span>' + cost + '</span>' : '') + '</span></li>';
  }

  /* Optional prices: the person types their store's prices; nothing is assumed or sent. */
  var PRICE_IDS = ['p-gal', 'p-qt', 'p-pail', 'p-cgal', 'p-prgal', 'p-prpail'];
  function parsePrice(raw) {
    var t = raw.replace(/[$\s]/g, '');
    if (t === '') return { empty: true };
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');      /* 1,299 or 1,299.99 */
    else if (/^\d*,\d{1,2}$/.test(t)) t = t.replace(',', '.');               /* 54,99 */
    if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return { bad: true };
    var c = Math.round(Number(t) * 100);                                    /* cents */
    return c <= 10000000 ? { c: c } : { bad: true };
  }
  function price(id, name) {
    var el = $(id), p = el ? parsePrice(el.value) : { empty: true };
    p.name = name; return p;
  }
  function checkPrices() {
    PRICE_IDS.forEach(function (id) {
      var el = $(id); if (!el) return;
      var bad = !!parsePrice(el.value).bad;
      el.classList.toggle('bad', bad);
      if (bad) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    });
  }
  function money(c) { return '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function anyPrice() { return PRICE_IDS.some(function (id) { return $(id) && $(id).value.trim() !== ''; }); }
  function cost(pack, pr) {
    var sum = 0, add = [], fix = [];
    ['gal', 'qt', 'pail'].forEach(function (k) {
      if (!(pack[k] > 0)) return;
      var p = pr[k];
      if (p && p.c !== undefined) sum += pack[k] * p.c; else (p && p.bad ? fix : add).push(p ? p.name : k);
    });
    var msg = [];
    if (fix.length) msg.push('fix the ' + fix.join(' and ') + ' price');
    if (add.length) msg.push('add the ' + add.join(' and ') + (add.length > 1 ? ' prices' : ' price'));
    return msg.length ? { ok: false, text: msg.join('; ') } : { ok: true, sum: sum, text: money(sum) };
  }

  function runPaint() {
    var L = readLen('len'), W = readLen('wid'), H = readLen('hgt');
    var out = $('out');
    if (!(L > 0 && W > 0 && H > 0)) { out.innerHTML = '<p class="why">Enter the length, width and wall height of the room.</p>'; return; }
    var r = C.paint({ lengthFt: L, widthFt: W, heightFt: H, doors: readInt('doors', 0, 20), windows: readInt('windows', 0, 30),
      coats: readInt('coats', 1, 4), ceiling: $('ceil').checked, primer: $('primer').checked });
    var coats = readInt('coats', 1, 4);
    var priced = anyPrice(), costs = [];
    var pw = { gal: price('p-gal', 'paint gallon'), qt: price('p-qt', 'paint quart'), pail: price('p-pail', 'paint pail') };
    var cg = price('p-cgal', 'ceiling gallon');
    var pc = { gal: cg.empty ? pw.gal : cg, qt: pw.qt, pail: pw.pail };
    var pp = { gal: price('p-prgal', 'primer gallon'), qt: null, pail: price('p-prpail', 'primer pail') };
    function c(pack, pr) { if (!priced) return ''; var x = cost(pack, pr); costs.push(x); return x.text; }
    var html = '<h3>What to buy</h3><ul class="buy">';
    html += li('Wall paint', area(r.walls) + ' of wall, ' + coats + (coats === 1 ? ' coat' : ' coats') + ', needs ' + vol(r.wallsL), C.cansText(r.wallsPack), c(r.wallsPack, pw));
    if ($('ceil').checked) html += li('Ceiling paint', area(r.ceil) + ' of ceiling, ' + coats + (coats === 1 ? ' coat' : ' coats') + ', needs ' + vol(r.ceilL), C.cansText(r.ceilPack), c(r.ceilPack, pc));
    if ($('primer').checked) html += li('Primer', 'one coat, needs ' + vol(r.primerL), C.cansText(r.primerPack), c(r.primerPack, pp));
    html += '</ul>';
    if (priced) {
      var all = costs.every(function (x) { return x.ok; });
      html += '<p class="total"><span>Total, before tax</span><span>' + (all ? money(costs.reduce(function (a, x) { return a + x.sum; }, 0)) : '<span class="need">add the missing prices above</span>') + '</span></p>';
    }
    html += '<p class="why"><b>Why this amount?</b> Walls: perimeter ' + (metric ? fmt(r.perim * C.FT, 2) + ' m' : fmt(r.perim, 1) + ' ft') +
      ' × height = ' + area(r.gross) + ', minus doors and windows ' + area(r.openings) + ' = ' + area(r.walls) +
      '. Paint covers about 375 sq ft per gallon per coat (9.2 m² per litre, within or below the range on most paint labels, to allow for real walls), plus 10% for loss and cutting in. ' +
      'Cans: whole gallons plus at most one quart, a 5-gallon pail above 3 gallons + 1 quart; a gallon can is counted as 3.66 L, a quart as 0.887 L, a pail as 18 L. Check the litres on your can.</p>';
    html += '<div class="promo"><p>Rooms with closets, an accent wall, drywall, baseboard and trim, and the whole house in one shopping list: that is what the app does, free and without ads.</p>' +
      '<a class="btn" href="' + window.PLAY_URL + '">Get TapeList on Google Play</a></div>';
    out.innerHTML = html;
  }

  function runDrywall() {
    var L = readLen('len'), W = readLen('wid'), H = readLen('hgt');
    var out = $('out');
    if (!(L > 0 && W > 0 && H > 0)) { out.innerHTML = '<p class="why">Enter the length, width and wall height of the room.</p>'; return; }
    var waste = parseFloat($('waste').value) / 100;
    var r = C.drywall({ lengthFt: L, widthFt: W, heightFt: H, doors: readInt('doors', 0, 20), windows: readInt('windows', 0, 30),
      ceiling: $('ceil').checked, waste: waste });
    var html = '<h3>What to buy</h3><ul class="buy">';
    html += li('Wall drywall, ' + r.sheet.name + ' sheets', '1/2 in, ' + r.sheet.note + ', ' + area(r.walls) + ' of wall', r.wallSheets + ' sheets');
    if ($('ceil').checked) html += li('Ceiling drywall, 4 x 8 ft sheets', '1/2 in sag-resistant ceiling board, ' + area(r.ceil), r.ceilSheets + ' sheets');
    var sp = r.screwPack, st = [];
    if (sp.big) st.push(sp.big + ' × 5 lb'); if (sp.small) st.push(sp.small + ' × 1 lb');
    html += li('Drywall screws, 1-1/4 in coarse', 'about ' + r.screws + ' screws', st.join(' + '));
    var mp = r.mudPack, mt = [];
    if (mp.big) mt.push(mp.big + ' × 17 L pail'); if (mp.small) mt.push(mp.small + ' × 2 L');
    html += li('Joint compound, premixed', 'needs ' + litres(r.mudL), mt.join(' + '));
    html += '</ul>';
    html += '<p class="why"><b>Why this amount?</b> Walls: perimeter × height = ' + area(r.gross) + ', minus half of the doors and windows (' + area(r.openings / 2) +
      '): the cut-outs rarely come back as usable pieces. Plus ' + Math.round(waste * 100) + '% for waste, then divided by the sheet: ' +
      fmt(r.wallSheetsExact, 2) + ' → ' + r.wallSheets + ' sheets. Screws: one per sq ft of board, 30% more on the ceiling, about 238 to a pound. ' +
      'Compound: about 0.45 L per m² of board for tape, two coats and loss.</p>';
    html += '<div class="promo"><p>The app adds the joint tape, corner bead, primer, paint and baseboard for the same room, and every line shows how it was counted. Free, no ads.</p>' +
      '<a class="btn" href="' + window.PLAY_URL + '">Get TapeList on Google Play</a></div>';
    out.innerHTML = html;
  }


  /* Room in the address: ?length=12&width=12&height=8&doors=1&windows=1&coats=2&ceiling=1&primer=0&waste=10&units=m
     (paint prices, optional: pgal, pqt, ppail, pcgal, prgal, prpail)
     Lets a link (from a person or an AI assistant) open the calculator with the room already filled in. */
  var KEYS = { length: 'len', width: 'wid', height: 'hgt', doors: 'doors', windows: 'windows', coats: 'coats', waste: 'waste',
    pgal: 'p-gal', pqt: 'p-qt', ppail: 'p-pail', pcgal: 'p-cgal', prgal: 'p-prgal', prpail: 'p-prpail' };
  function readParams() {
    var q = new URLSearchParams(location.search), any = false;
    if (q.get('units') === 'm') { setUnits(true); any = true; }
    Object.keys(KEYS).forEach(function (k) {
      var el = $(KEYS[k]), v = q.get(k);
      if (el && v !== null && v !== '') {
        if (el.tagName === 'SELECT') {
          var ok = [].some.call(el.options, function (o) { return (o.value || o.text) === v; });
          if (ok) el.value = v;
        } else el.value = v;
        any = true;
      }
    });
    [['ceiling', 'ceil'], ['primer', 'primer']].forEach(function (p) {
      var el = $(p[1]), v = q.get(p[0]);
      if (el && v !== null) { el.checked = !(v === '0' || v === 'false' || v === 'no'); any = true; }
    });
    if ($('prices') && anyPrice()) $('prices').open = true;
    return any;
  }
  function writeParams() {
    if (!window.history || !history.replaceState) return;
    var q = new URLSearchParams(location.search);
    Object.keys(KEYS).forEach(function (k) {
      var el = $(KEYS[k]);
      if (el && el.value.trim() !== '') q.set(k, el.value.trim()); else q.delete(k);
    });
    [['ceiling', 'ceil'], ['primer', 'primer']].forEach(function (p) { var el = $(p[1]); if (el) q.set(p[0], el.checked ? '1' : '0'); });
    if (metric) q.set('units', 'm'); else q.delete('units');
    var s = q.toString();
    try { history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); } catch (e) {}
  }

  var run = function () { checkPrices(); (window.CALC === 'drywall' ? runDrywall : runPaint)(); };
  document.addEventListener('DOMContentLoaded', function () {
    $('u-ft').addEventListener('click', function () { setUnits(false); writeParams(); });
    $('u-m').addEventListener('click', function () { setUnits(true); writeParams(); });
    document.querySelectorAll('#form input, #form select').forEach(function (el) {
      el.addEventListener('input', run); el.addEventListener('change', run);
      el.addEventListener('input', writeParams); el.addEventListener('change', writeParams);
    });
    readParams();
    run();
  });
})();
