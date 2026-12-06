/* IPUC Café Madrid — Gestión de cumpleaños
   Calendario mensual / semanal / anual, próximos cumpleaños, registro, edición,
   búsqueda, exportar/importar y saludo por WhatsApp. Solo HTML + CSS + JS. */
(function () {
  'use strict';

  /* ============================== Constantes ============================== */
  var STORAGE_KEY = 'ipuc-hermanos'; // misma clave que la versión anterior: tus datos se conservan
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var MESES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  var DIAS_CORTO = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  var DIAS_INICIAL = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  var TITULOS = /^(hermano|hermana|hno\.?|hna\.?|pastor|pastora|pbro\.?|diácono|diacono|misionero|misionera)$/i;

  /* ============================== Utilidades ============================== */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function diasEnMes(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function hoyFecha() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function diffDays(a, b) { return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); }
  function toKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fromKey(k) { var p = parseISO(k); return p ? new Date(p.y, p.m, p.d) : hoyFecha(); }
  function mondayOf(d) { return addDays(d, -((d.getDay() + 6) % 7)); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // Evita el error de zona horaria de new Date('YYYY-MM-DD') (que corre la fecha un día atrás en Colombia)
  function parseISO(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    if (!m) return null;
    var y = +m[1], mo = +m[2] - 1, d = +m[3];
    if (mo < 0 || mo > 11 || d < 1 || d > 31) return null;
    return { y: y, m: mo, d: d };
  }

  function relLabel(n) {
    if (n === 0) return 'Hoy';
    if (n === 1) return 'Mañana';
    if (n === -1) return 'Ayer';
    if (n > 1) return 'En ' + n + ' días';
    return 'Hace ' + (-n) + ' días';
  }
  function fechaLarga(d) { return DIAS[(d.getDay() + 6) % 7] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); }
  function diaMes(h) { var p = P(h); return p.d + ' de ' + MESES[p.m]; }

  /* ============================== Datos ============================== */
  var hermanos = load();
  var idxCache = {};

  function normalize(h) {
    if (!h || typeof h !== 'object') return null;
    var p = parseISO(h.fecha);
    var nombre = String(h.nombre || '').replace(/\s+/g, ' ').trim();
    if (!p || !nombre) return null;
    if (p.m === 1 && p.d > 29) return null;
    return {
      id: h.id != null ? String(h.id) : uid(),
      nombre: nombre.slice(0, 80),
      fecha: h.fecha.slice(0, 10),
      sinAnio: !!h.sinAnio,
      tel: String(h.tel || '').replace(/\D/g, '').slice(0, 15)
    };
  }
  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw.map(normalize).filter(Boolean);
    } catch (e) { return []; }
  }
  function save() {
    idxCache = {};
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(hermanos)); return true; }
    catch (e) { toast('No se pudo guardar: el navegador bloquea el almacenamiento.', { error: true }); return false; }
  }
  function P(h) { return parseISO(h.fecha); }

  // Fecha del cumpleaños en un año dado (29 de febrero → 28 en años no bisiestos)
  function occ(h, year) {
    var p = P(h), d = p.d;
    if (p.m === 1 && d === 29 && !isLeap(year)) d = 28;
    return new Date(year, p.m, d);
  }
  function ageAt(h, date) {
    if (h.sinAnio) return null;
    var a = date.getFullYear() - P(h).y;
    return a > 0 ? a : null;
  }
  function nextOcc(h, from) {
    var y = from.getFullYear(), o = occ(h, y);
    if (o < from) o = occ(h, y + 1);
    return { date: o, days: diffDays(from, o), age: ageAt(h, o) };
  }
  function getIndex(year) {
    if (idxCache[year]) return idxCache[year];
    var idx = {};
    hermanos.forEach(function (h) {
      var o = occ(h, year), k = o.getMonth() * 100 + o.getDate();
      (idx[k] = idx[k] || []).push(h);
    });
    idxCache[year] = idx;
    return idx;
  }
  function bdaysOn(date) { return getIndex(date.getFullYear())[date.getMonth() * 100 + date.getDate()] || []; }

  function iniciales(nombre) {
    var w = nombre.split(' ').filter(function (x) { return x && !TITULOS.test(x); });
    if (!w.length) w = nombre.split(' ');
    return ((w[0] || '?').charAt(0) + (w[1] ? w[1].charAt(0) : '')).toUpperCase();
  }
  function avatar(h) {
    var n = 0; for (var i = 0; i < h.nombre.length; i++) n += h.nombre.charCodeAt(i);
    return '<span class="avatar avatar--' + (n % 5) + '" aria-hidden="true">' + esc(iniciales(h.nombre)) + '</span>';
  }
  function waLink(h) {
    var t = h.tel; if (!t) return '';
    if (t.length === 10) t = '57' + t;
    var msg = '¡Feliz cumpleaños hn@, ' + h.nombre + '! 🎂 Que Dios te bendiga grandemente en este nuevo año de vida. 🙏';
    return 'https://wa.me/' + t + '?text=' + encodeURIComponent(msg);
  }

  /* ============================== Iconos ============================== */
  var IC = {
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
    wa: '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.2-5.4A8.4 8.4 0 1 1 21 11.5Z"/><path d="M8.5 9.5c.4 2.2 2.3 4.1 4.6 4.8l1.3-1.3-1.9-1-.8.7a4 4 0 0 1-1.9-1.9l.7-.8-1-1.9Z"/>'
  };
  function ico(n) { return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[n] + '</svg>'; }
  function actions(h, withWa) {
    var w = withWa !== false && h.tel ? '<a class="act act--wa" href="' + esc(waLink(h)) + '" target="_blank" rel="noopener" aria-label="Enviar saludo por WhatsApp a ' + esc(h.nombre) + '" title="Saludar por WhatsApp">' + ico('wa') + '</a>' : '';
    return w +
      '<button class="act" data-action="edit" data-id="' + esc(h.id) + '" aria-label="Editar a ' + esc(h.nombre) + '" title="Editar">' + ico('edit') + '</button>' +
      '<button class="act act--del" data-action="delete" data-id="' + esc(h.id) + '" aria-label="Eliminar a ' + esc(h.nombre) + '" title="Eliminar">' + ico('trash') + '</button>';
  }

  /* ============================== Estado ============================== */
  var hoy = hoyFecha();
  var state = { view: 'month', cursor: hoy, selected: hoy, range: 30, editing: null };

  /* ============================== Calendario ============================== */
  var calBody = $('#calBody');

  function renderCalendar() {
    var c = state.cursor, html = '';
    if (state.view === 'month') {
      html = monthHTML(c);
      $('#calTitle').textContent = MESES[c.getMonth()] + ' ' + c.getFullYear();
    } else if (state.view === 'week') {
      html = weekHTML(c);
      var a = mondayOf(c), b = addDays(a, 6);
      $('#calTitle').textContent = a.getMonth() === b.getMonth()
        ? a.getDate() + ' – ' + b.getDate() + ' ' + MESES_CORTO[b.getMonth()] + ' ' + b.getFullYear()
        : a.getDate() + ' ' + MESES_CORTO[a.getMonth()] + ' – ' + b.getDate() + ' ' + MESES_CORTO[b.getMonth()] + ' ' + b.getFullYear();
    } else {
      html = yearHTML(c.getFullYear());
      $('#calTitle').textContent = c.getFullYear();
    }
    calBody.innerHTML = html;
    $$('.cal-tab').forEach(function (t) {
      var on = t.getAttribute('data-view') === state.view;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function dayAria(d, list) {
    var s = d.getDate() + ' de ' + MESES[d.getMonth()];
    if (list.length) s += ', ' + list.length + (list.length === 1 ? ' cumpleaños' : ' cumpleaños') + ': ' + list.map(function (h) { return h.nombre; }).join(', ');
    return s;
  }
  function dayClasses(d, extra) {
    var c = extra || '';
    if (sameDay(d, hoy)) c += ' is-today';
    if (sameDay(d, state.selected)) c += ' is-selected';
    return c;
  }

  function monthHTML(cur) {
    var y = cur.getFullYear(), m = cur.getMonth();
    var start = (new Date(y, m, 1).getDay() + 6) % 7;
    var total = Math.ceil((start + diasEnMes(y, m)) / 7) * 7;
    var h = '<div class="cal-weekdays" aria-hidden="true">';
    for (var w = 0; w < 7; w++) h += '<span><span class="long">' + DIAS_CORTO[w] + '</span><span class="short">' + DIAS_INICIAL[w] + '</span></span>';
    h += '</div><div class="cal-grid" role="grid">';
    for (var i = 0; i < total; i++) {
      var d = new Date(y, m, 1 - start + i), list = bdaysOn(d);
      var cls = dayClasses(d, 'day' + (d.getMonth() !== m ? ' is-out' : '') + (list.length ? ' has-bday' : ''));
      h += '<button class="' + cls + '" data-date="' + toKey(d) + '" aria-label="' + esc(dayAria(d, list)) + '" aria-pressed="' + sameDay(d, state.selected) + '">';
      h += '<span class="day-num">' + d.getDate() + '</span>';
      if (list.length) {
        h += '<span class="chips">';
        list.slice(0, 2).forEach(function (p) { h += '<span class="chip">' + esc(p.nombre) + '</span>'; });
        if (list.length > 2) h += '<span class="chip chip--more">+' + (list.length - 2) + ' más</span>';
        h += '</span><span class="day-dots">';
        for (var k = 0; k < Math.min(list.length, 3); k++) h += '<i></i>';
        h += '</span>';
      }
      h += '</button>';
    }
    return h + '</div>';
  }

  function weekHTML(cur) {
    var a = mondayOf(cur), h = '<div class="week-grid">';
    for (var i = 0; i < 7; i++) {
      var d = addDays(a, i), list = bdaysOn(d);
      h += '<button class="' + dayClasses(d, 'wk') + '" data-date="' + toKey(d) + '" aria-label="' + esc(dayAria(d, list)) + '" aria-pressed="' + sameDay(d, state.selected) + '">';
      h += '<span class="wk-head"><span class="wk-dow">' + DIAS_CORTO[i] + '</span><span class="wk-num">' + d.getDate() + '</span></span>';
      h += '<span class="wk-list">';
      if (list.length) {
        list.forEach(function (p) {
          var age = ageAt(p, d);
          h += '<span class="wk-person"><b>' + esc(p.nombre) + '</b>' + (age ? '<small>Cumple ' + age + ' años</small>' : '<small>Cumpleaños</small>') + '</span>';
        });
      } else h += '<span class="wk-empty">Sin cumpleaños</span>';
      h += '</span></button>';
    }
    return h + '</div>';
  }

  function yearHTML(y) {
    var h = '<div class="year-grid">';
    for (var m = 0; m < 12; m++) {
      var start = (new Date(y, m, 1).getDay() + 6) % 7, n = diasEnMes(y, m), count = 0, cells = '';
      for (var w = 0; w < 7; w++) cells += '<span class="dow" aria-hidden="true">' + DIAS_INICIAL[w] + '</span>';
      for (var b = 0; b < start; b++) cells += '<span></span>';
      for (var d = 1; d <= n; d++) {
        var date = new Date(y, m, d), list = bdaysOn(date);
        count += list.length;
        var cls = 'md' + (list.length ? ' has-bday' : '') + (sameDay(date, hoy) ? ' is-today' : '') + (sameDay(date, state.selected) ? ' is-selected' : '');
        cells += '<button class="' + cls + '" data-date="' + toKey(date) + '" aria-label="' + esc(dayAria(date, list)) + '">' + d + '</button>';
      }
      var cur = (y === hoy.getFullYear() && m === hoy.getMonth()) ? ' is-current' : '';
      h += '<div class="mini' + cur + '"><button class="mini-head" data-goto-month="' + m + '" aria-label="Ver ' + MESES[m] + ' en vista mensual"><span>' + MESES[m] + '</span><span class="mini-count' + (count ? '' : ' is-zero') + '">' + count + '</span></button><div class="mini-grid">' + cells + '</div></div>';
    }
    return h + '</div>';
  }

  function setSelected(d, focus) {
    state.selected = d;
    if (state.view === 'month' && (d.getMonth() !== state.cursor.getMonth() || d.getFullYear() !== state.cursor.getFullYear())) state.cursor = d;
    if (state.view === 'week' && toKey(mondayOf(d)) !== toKey(mondayOf(state.cursor))) state.cursor = d;
    if (state.view === 'year' && d.getFullYear() !== state.cursor.getFullYear()) state.cursor = d;
    renderCalendar();
    renderPanel();
    if (focus) { var el = $('[data-date="' + toKey(d) + '"]', calBody); if (el) el.focus(); }
  }

  function navigate(dir) {
    var c = state.cursor;
    if (state.view === 'month') state.cursor = new Date(c.getFullYear(), c.getMonth() + dir, 1);
    else if (state.view === 'week') state.cursor = addDays(c, 7 * dir);
    else state.cursor = new Date(c.getFullYear() + dir, c.getMonth(), 1);
    renderCalendar();
  }

  /* ============================== Panel del día ============================== */
  function renderPanel() {
    var d = state.selected, list = bdaysOn(d), rel = diffDays(hoy, d);
    var h = '<p class="panel-rel">' + relLabel(rel) + '</p><h3 class="panel-date">' + esc(cap(fechaLarga(d))) + '</h3>';
    if (list.length) {
      h += '<ul class="panel-list">';
      list.forEach(function (p) {
        var age = ageAt(p, d);
        h += '<li class="person-mini">' + avatar(p) + '<div class="p-body"><div class="p-name">' + esc(p.nombre) + '</div><div class="p-meta">' +
          (age ? (rel > 0 ? 'Cumplirá ' : rel === 0 ? 'Cumple ' : 'Cumplió ') + age + ' años' : 'Cumpleaños') + '</div></div><div class="p-actions">' + actions(p) + '</div></li>';
      });
      h += '</ul>';
      h += '<p class="panel-foot"><button data-action="add-date">+ Añadir otro cumpleaños este día</button></p>';
    } else {
      h += '<p class="panel-empty">No hay cumpleaños registrados en esta fecha.</p><button class="btn btn--gold btn--small" data-action="add-date">Añadir cumpleaños aquí</button>';
    }
    $('#dayPanel').innerHTML = h;
  }

  /* ============================== Hero y estadísticas ============================== */
  function renderHero() {
    var hoyList = bdaysOn(hoy);
    var mes = hermanos.filter(function (h) { return P(h).m === hoy.getMonth(); }).length;
    var semana = hermanos.filter(function (h) { var n = nextOcc(h, hoy).days; return n >= 0 && n <= 7; }).length;
    $('#statTotal').textContent = hermanos.length;
    $('#statMes').textContent = mes;
    $('#statSemana').textContent = semana;
    $('#statHoy').textContent = hoyList.length;

    var f = $('#featured'), h = '';
    f.classList.toggle('featured--today', hoyList.length > 0);
    if (!hermanos.length) {
      h = '<p class="featured-label">Para comenzar</p><p class="featured-empty">Aún no hay hermanos registrados. Añade el primer cumpleaños o carga unos datos de ejemplo para ver cómo funciona.</p>' +
        '<div class="featured-actions"><a class="btn btn--gold btn--small" href="#registrar">Registrar el primero</a><button class="btn btn--ghost btn--small" data-action="sample">Cargar ejemplos</button></div>';
    } else if (hoyList.length) {
      h = '<p class="featured-label">🎉 Hoy celebramos</p><ul class="featured-names">';
      hoyList.forEach(function (p) { var a = ageAt(p, hoy); h += '<li>' + esc(p.nombre) + (a ? '<small>' + a + ' años</small>' : '') + '</li>'; });
      h += '</ul><div class="featured-actions"><button class="btn btn--gold btn--small" data-action="confetti">¡Celebrar!</button>' +
        '</div>';
      var sig = proximos(1, 400)[0];
      if (sig) h += '<p class="featured-more">Sigue: <strong>' + esc(sig.h.nombre) + '</strong> · ' + relLabel(sig.n.days).toLowerCase() + '</p>';
    } else {
      var list = proximos(1, 400), p = list[0];
      if (p) {
        h = '<p class="featured-label">Próximo cumpleaños</p><h3 class="featured-name">' + esc(p.h.nombre) + '</h3>' +
          '<p class="featured-date">' + esc(cap(fechaLarga(p.n.date))) + (p.n.age ? ' · cumple ' + p.n.age + ' años' : '') + '</p>' +
          '<div class="featured-count"><strong>' + p.n.days + '</strong><span>' + (p.n.days === 1 ? 'día' : 'días') + ' para celebrar</span></div>';
        if (p.h.tel) h += '<div class="featured-actions"><a class="btn btn--ghost btn--small" href="' + esc(waLink(p.h)) + '" target="_blank" rel="noopener">Enviar saludo</a></div>';
        if (list[1]) h += '<p class="featured-more">Luego: <strong>' + esc(list[1].h.nombre) + '</strong> · ' + esc(list[1].n.date.getDate() + ' ' + MESES_CORTO[list[1].n.date.getMonth()]) + '</p>';
      }
    }
    f.innerHTML = h;
  }

  /* Próximos cumpleaños (desde minDays hasta maxDays) ordenados por cercanía */
  function proximos(minDays, maxDays) {
    return hermanos.map(function (h) { return { h: h, n: nextOcc(h, hoy) }; })
      .filter(function (x) { return x.n.days >= minDays && x.n.days <= maxDays; })
      .sort(function (a, b) { return a.n.days - b.n.days || a.h.nombre.localeCompare(b.h.nombre, 'es'); });
  }

  /* ============================== Próximos (sección) ============================== */
  function renderUpcoming() {
    var list = hermanos.map(function (h) { return { h: h, n: nextOcc(h, hoy) }; })
      .filter(function (x) { return x.n.days <= state.range; })
      .sort(function (a, b) { return a.n.days - b.n.days || a.h.nombre.localeCompare(b.h.nombre, 'es'); });
    var ul = $('#upcomingList');
    if (!list.length) {
      var txt = !hermanos.length ? 'Aún no hay hermanos registrados.' : 'Nadie cumple años en los próximos ' + (state.range === 365 ? 'doce meses' : state.range + ' días') + '.';
      ul.innerHTML = '<li class="empty-note">' + txt + '</li>';
      return;
    }
    ul.innerHTML = list.slice(0, 24).map(function (x) {
      var d = x.n.date;
      return '<li class="up-item"><div class="up-date"><b>' + d.getDate() + '</b><small>' + MESES_CORTO[d.getMonth()] + '</small></div>' +
        '<div class="up-body"><div class="up-name">' + esc(x.h.nombre) + '</div><div class="up-meta">' + cap(DIAS[(d.getDay() + 6) % 7]) + (x.n.age ? ' · cumple ' + x.n.age + ' años' : '') + '</div></div>' +
        '<span class="badge' + (x.n.days === 0 ? ' badge--hoy' : '') + '">' + relLabel(x.n.days) + '</span></li>';
    }).join('');
  }

  /* ============================== Lista de hermanos ============================== */
  function renderList() {
    var q = $('#buscar').value.trim().toLowerCase(), mes = $('#filtroMes').value, orden = $('#orden').value;
    var list = hermanos.map(function (h) { return { h: h, n: nextOcc(h, hoy) }; }).filter(function (x) {
      return (!q || x.h.nombre.toLowerCase().indexOf(q) !== -1) && (mes === '' || P(x.h).m === +mes);
    });
    list.sort(function (a, b) {
      if (orden === 'nombre') return a.h.nombre.localeCompare(b.h.nombre, 'es');
      if (orden === 'mes') return P(a.h).m - P(b.h).m || P(a.h).d - P(b.h).d || a.h.nombre.localeCompare(b.h.nombre, 'es');
      return a.n.days - b.n.days || a.h.nombre.localeCompare(b.h.nombre, 'es');
    });
    var ul = $('#peopleList');
    $('#listCount').textContent = hermanos.length ? (list.length === hermanos.length ? hermanos.length + (hermanos.length === 1 ? ' hermano registrado' : ' hermanos registrados') : 'Mostrando ' + list.length + ' de ' + hermanos.length) : '';
    if (!hermanos.length) {
      ul.innerHTML = '<li class="list-empty">Todavía no hay nadie en la lista.<br>Usa el formulario para registrar el primer cumpleaños.<br><button class="btn btn--outline btn--small" data-action="sample">Cargar datos de ejemplo</button></li>';
      return;
    }
    if (!list.length) { ul.innerHTML = '<li class="list-empty">Ningún resultado con ese filtro.</li>'; return; }
    ul.innerHTML = list.map(function (x, i) {
      var p = P(x.h), isToday = x.n.days === 0;
      return '<li class="person' + (isToday ? ' is-today' : '') + '" style="animation-delay:' + Math.min(i, 12) * 25 + 'ms">' + avatar(x.h) +
        '<div class="p-body"><div class="p-name">' + esc(x.h.nombre) + '</div><div class="p-meta">' + diaMes(x.h) + (x.h.sinAnio ? '' : ' de ' + p.y) +
        (x.n.age ? ' · próximo: ' + x.n.age + ' años' : '') + '</div></div>' +
        '<div class="p-side"><span class="badge' + (isToday ? ' badge--hoy' : '') + '">' + relLabel(x.n.days) + '</span>' + actions(x.h) + '</div></li>';
    }).join('');
  }

  function renderAll() { renderHero(); renderCalendar(); renderPanel(); renderUpcoming(); renderList(); }

  /* ============================== Formulario ============================== */
  var form = $('#registroForm');
  var fNombre = $('#nombre'), fDia = $('#dia'), fMes = $('#mes'), fAnio = $('#anio'), fTel = $('#tel');

  function initSelects() {
    var d = '', m = '', f = '<option value="">Todos los meses</option>';
    for (var i = 1; i <= 31; i++) d += '<option value="' + i + '">' + i + '</option>';
    MESES.forEach(function (n, i) { m += '<option value="' + i + '">' + cap(n) + '</option>'; f += '<option value="' + i + '">' + cap(n) + '</option>'; });
    fDia.innerHTML = d; fMes.innerHTML = m; $('#filtroMes').innerHTML = f;
    fAnio.max = hoy.getFullYear();
    fDia.value = '1'; fMes.value = '0';
  }
  function setErr(id, msg, input) {
    $('#err-' + id).textContent = msg || '';
    if (input) input.classList.toggle('is-invalid', !!msg);
  }
  function clearErrors() {
    setErr('nombre', '', fNombre); setErr('fecha', ''); setErr('tel', '', fTel);
    [fDia, fMes, fAnio].forEach(function (i) { i.classList.remove('is-invalid'); });
  }
  function resetForm() {
    form.reset(); clearErrors();
    fDia.value = '1'; fMes.value = '0';
    state.editing = null;
    $('#formTitle').textContent = 'Añadir cumpleaños';
    $('#submitBtn').textContent = 'Registrar hermano';
    $('#cancelEdit').hidden = true;
    $('.form-card').classList.remove('is-editing');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault(); clearErrors();
    var nombre = fNombre.value.replace(/\s+/g, ' ').trim();
    var dia = +fDia.value, mes = +fMes.value, anioTxt = fAnio.value.trim(), tel = fTel.value.replace(/\D/g, '');
    var ok = true, anio = null;

    if (nombre.length < 2) { setErr('nombre', 'Escribe el nombre del hermano o hermana.', fNombre); ok = false; }
    if (anioTxt !== '') {
      anio = parseInt(anioTxt, 10);
      if (isNaN(anio) || anio < 1900 || anio > hoy.getFullYear()) { setErr('fecha', 'El año debe estar entre 1900 y ' + hoy.getFullYear() + '.'); fAnio.classList.add('is-invalid'); ok = false; anio = null; }
    }
    if (ok || anio !== null) {
      var yCheck = anio !== null ? anio : 2000;
      if (dia > diasEnMes(yCheck, mes)) { setErr('fecha', 'Esa fecha no existe (' + cap(MESES[mes]) + ' no tiene ' + dia + ' días' + (mes === 1 && dia === 29 ? ' en ' + yCheck : '') + ').'); fDia.classList.add('is-invalid'); ok = false; }
    }
    if (tel && (tel.length < 7 || tel.length > 15)) { setErr('tel', 'Revisa el número: debe tener entre 7 y 15 dígitos.', fTel); ok = false; }
    if (!ok) { var bad = $('.is-invalid', form); if (bad) bad.focus(); return; }

    var duplicado = hermanos.some(function (h) {
      return h.id !== state.editing && h.nombre.toLowerCase() === nombre.toLowerCase() && P(h).m === mes && P(h).d === dia;
    });
    if (duplicado) { setErr('nombre', 'Ya existe un registro con ese nombre y esa fecha.', fNombre); fNombre.focus(); return; }

    var y = anio !== null ? anio : 2000;
    var fecha = String(y).padStart(4, '0') + '-' + pad(mes + 1) + '-' + pad(dia);
    var editing = state.editing, nuevo;
    if (editing) {
      nuevo = hermanos.filter(function (h) { return h.id === editing; })[0];
      if (nuevo) { nuevo.nombre = nombre; nuevo.fecha = fecha; nuevo.sinAnio = anio === null; nuevo.tel = tel; }
    } else {
      nuevo = { id: uid(), nombre: nombre, fecha: fecha, sinAnio: anio === null, tel: tel };
      hermanos.push(nuevo);
    }
    if (!save()) return;
    resetForm();
    // Mostrar el cumpleaños en el calendario
    var o = nextOcc(nuevo, hoy).date;
    state.cursor = o; state.selected = o;
    renderAll();
    toast(editing ? 'Cambios guardados.' : nombre + ' fue registrado.');
    $('#calendario').scrollIntoView({ behavior: 'smooth' });
  });

  $('#cancelEdit').addEventListener('click', resetForm);

  function startEdit(id) {
    var h = hermanos.filter(function (x) { return x.id === id; })[0];
    if (!h) return;
    var p = P(h);
    state.editing = id;
    fNombre.value = h.nombre; fDia.value = p.d; fMes.value = p.m;
    fAnio.value = h.sinAnio ? '' : p.y; fTel.value = h.tel || '';
    $('#formTitle').textContent = 'Editar cumpleaños';
    $('#submitBtn').textContent = 'Guardar cambios';
    $('#cancelEdit').hidden = false;
    $('.form-card').classList.add('is-editing');
    clearErrors();
    $('#registrar').scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(function () { fNombre.focus(); }, 400);
  }

  function removePerson(id) {
    var i = -1;
    hermanos.forEach(function (h, n) { if (h.id === id) i = n; });
    if (i < 0) return;
    var quitado = hermanos.splice(i, 1)[0];
    if (state.editing === id) resetForm();
    if (!save()) { hermanos.splice(i, 0, quitado); return; }
    renderAll();
    toast('Se eliminó a ' + quitado.nombre + '.', {
      label: 'Deshacer', ms: 7000,
      action: function () { hermanos.splice(Math.min(i, hermanos.length), 0, quitado); save(); renderAll(); toast('Restaurado.'); }
    });
  }

  /* ============================== Exportar / importar ============================== */
  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function stamp() { return toKey(hoy); }
  function exportJSON() { download('cumpleanos-ipuc-' + stamp() + '.json', JSON.stringify({ app: 'ipuc-cumpleanos', version: 2, hermanos: hermanos }, null, 2), 'application/json'); }
  function csvCell(v) {
    v = String(v);
    if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; // evita fórmulas al abrir en Excel
    return '"' + v.replace(/"/g, '""') + '"';
  }
  function exportCSV() {
    var rows = [['Nombre', 'Día', 'Mes', 'Año de nacimiento', 'WhatsApp', 'Próximo cumpleaños', 'Edad que cumple']];
    hermanos.slice().sort(function (a, b) { return nextOcc(a, hoy).days - nextOcc(b, hoy).days; }).forEach(function (h) {
      var p = P(h), n = nextOcc(h, hoy);
      rows.push([h.nombre, p.d, cap(MESES[p.m]), h.sinAnio ? '' : p.y, h.tel, toKey(n.date), n.age || '']);
    });
    download('cumpleanos-ipuc-' + stamp() + '.csv', '\ufeff' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n'), 'text/csv;charset=utf-8');
  }
  function icsEsc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function exportICS() {
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//IPUC Cafe Madrid//Cumpleanos//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Cumpleaños IPUC Café Madrid'];
    var now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    hermanos.forEach(function (h) {
      var o = occ(h, hoy.getFullYear()), e = addDays(o, 1);
      var f = function (d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); };
      L.push('BEGIN:VEVENT', 'UID:' + h.id + '@ipuc-cumpleanos', 'DTSTAMP:' + now, 'DTSTART;VALUE=DATE:' + f(o), 'DTEND;VALUE=DATE:' + f(e),
        'RRULE:FREQ=YEARLY', 'SUMMARY:' + icsEsc('🎂 Cumpleaños de ' + h.nombre), 'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc('Hoy cumple años ' + h.nombre), 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    download('cumpleanos-ipuc.ics', L.join('\r\n'), 'text/calendar;charset=utf-8');
  }

  function importFile(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var data = JSON.parse(r.result);
        var arr = Array.isArray(data) ? data : data.hermanos;
        if (!Array.isArray(arr)) throw new Error('formato');
        var added = 0, skipped = 0;
        arr.map(normalize).forEach(function (n) {
          if (!n) { skipped++; return; }
          var dup = hermanos.some(function (h) { return h.id === n.id || (h.nombre.toLowerCase() === n.nombre.toLowerCase() && P(h).m === P(n).m && P(h).d === P(n).d); });
          if (dup) { skipped++; return; }
          hermanos.push(n); added++;
        });
        save(); renderAll();
        toast('Importados ' + added + (skipped ? ' · ' + skipped + ' omitidos (repetidos o inválidos)' : '') + '.');
      } catch (e) { toast('El archivo no es una copia válida.', { error: true }); }
    };
    r.readAsText(file);
  }

  function cargarEjemplos() {
    var y = hoy.getFullYear();
    function f(off, anio, extra) { var d = addDays(hoy, off); return String(anio).padStart(4, '0') + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    [['Jose', 22, 1978], ['Rut ', 1, 1990], ['Moises', 5, 2001], ['Esteban', 12, 1985],
     ['Josué', 220, 1999]]
      .forEach(function (e) { hermanos.push({ id: uid(), nombre: e[0], fecha: f(e[1], e[2]), sinAnio: false, tel: '' }); });
    save(); renderAll(); toast('Datos de ejemplo cargados. Puedes borrarlos cuando quieras.');
  }

  /* ============================== Toasts y confeti ============================== */
  function toast(msg, o) {
    o = o || {};
    var box = $('#toasts'), t = document.createElement('div');
    t.className = 'toast' + (o.error ? ' is-error' : '');
    t.setAttribute('role', o.error ? 'alert' : 'status');
    var s = document.createElement('span'); s.textContent = msg; t.appendChild(s);
    function close() { t.classList.add('is-out'); setTimeout(function () { t.remove(); }, 320); }
    if (o.action) {
      var b = document.createElement('button'); b.textContent = o.label || 'Deshacer';
      b.addEventListener('click', function () { o.action(); close(); }); t.appendChild(b);
    }
    box.appendChild(t);
    setTimeout(close, o.ms || 3800);
  }

  var confettiRunning = false;
  function confetti() {
    if (confettiRunning || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var cv = $('#confetti'), ctx = cv.getContext('2d'), W, H, parts = [], colors = ['#D6A94D', '#F0D590', '#3979B9', '#DCEBFA', '#FFFFFF', '#193A68'];
    function size() { W = cv.width = window.innerWidth; H = cv.height = window.innerHeight; }
    size(); confettiRunning = true;
    for (var i = 0; i < 140; i++) parts.push({ x: W / 2 + (Math.random() - .5) * 200, y: H * .35, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4, s: Math.random() * 7 + 4, r: Math.random() * 6, vr: (Math.random() - .5) * .35, c: colors[(Math.random() * colors.length) | 0] });
    var t0 = performance.now();
    (function frame(t) {
      ctx.clearRect(0, 0, W, H);
      parts.forEach(function (p) { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); ctx.restore(); });
      if (t - t0 < 3500) requestAnimationFrame(frame); else { ctx.clearRect(0, 0, W, H); confettiRunning = false; }
    })(t0);
  }

  /* ============================== Eventos ============================== */
  document.addEventListener('click', function (e) {
    var el;
    if ((el = e.target.closest('[data-date]'))) { var d = fromKey(el.getAttribute('data-date')); setSelected(d, true); return; }
    if ((el = e.target.closest('[data-goto-month]'))) {
      state.view = 'month'; state.cursor = new Date(state.cursor.getFullYear(), +el.getAttribute('data-goto-month'), 1);
      state.selected = state.cursor; renderCalendar(); renderPanel(); return;
    }
    if ((el = e.target.closest('[data-view]'))) {
      state.view = el.getAttribute('data-view');
      if (state.view !== 'year') state.cursor = state.selected;
      renderCalendar(); return;
    }
    if ((el = e.target.closest('[data-range]'))) {
      state.range = +el.getAttribute('data-range');
      $$('.seg-btn').forEach(function (b) { b.classList.toggle('is-active', b === el); });
      renderUpcoming(); return;
    }
    if ((el = e.target.closest('[data-export]'))) { var k = el.getAttribute('data-export'); if (!hermanos.length) { toast('No hay datos para exportar.', { error: true }); return; } if (k === 'json') exportJSON(); else if (k === 'csv') exportCSV(); else exportICS(); return; }
    if ((el = e.target.closest('[data-action]'))) {
      var a = el.getAttribute('data-action'), id = el.getAttribute('data-id');
      if (a === 'edit') startEdit(id);
      else if (a === 'delete') removePerson(id);
      else if (a === 'sample') cargarEjemplos();
      else if (a === 'confetti') confetti();
      else if (a === 'add-date') {
        var s = state.selected; resetForm(); fDia.value = s.getDate(); fMes.value = s.getMonth();
        $('#registrar').scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(function () { fNombre.focus(); }, 450);
      }
    }
  });

  $('#calPrev').addEventListener('click', function () { navigate(-1); });
  $('#calNext').addEventListener('click', function () { navigate(1); });
  $('#calToday').addEventListener('click', function () { hoy = hoyFecha(); state.cursor = hoy; state.selected = hoy; renderCalendar(); renderPanel(); });

  // Navegación con teclado dentro del calendario
  calBody.addEventListener('keydown', function (e) {
    var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step || !e.target.hasAttribute('data-date')) return;
    e.preventDefault();
    setSelected(addDays(fromKey(e.target.getAttribute('data-date')), step), true);
  });

  ['input', 'change'].forEach(function (ev) {
    $('#buscar').addEventListener(ev, renderList);
    $('#filtroMes').addEventListener(ev, renderList);
    $('#orden').addEventListener(ev, renderList);
  });

  $('#importBtn').addEventListener('click', function () { $('#importFile').click(); });
  $('#importFile').addEventListener('change', function (e) { if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = ''; });
  $('#printBtn').addEventListener('click', function () { window.print(); });

  /* Menú móvil */
  var nav = $('#nav'), toggle = $('#navToggle');
  function closeNav() { nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Abrir menú'); }
  toggle.addEventListener('click', function () {
    var open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) closeNav(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNav(); });

  /* Header + scroll spy + reveal */
  var header = $('#siteHeader');
  function onScroll() { header.classList.toggle('is-scrolled', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  if ('IntersectionObserver' in window) {
    var links = $$('.nav-link');
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) links.forEach(function (l) { l.classList.toggle('is-active', l.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section').forEach(function (s) { spy.observe(s); });

    var rev = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); rev.unobserve(en.target); } });
    }, { threshold: .12 });
    $$('.section-head, .cal-card, .day-panel, .upcoming, .manage-layout').forEach(function (el) { el.classList.add('reveal'); rev.observe(el); });
  }

  /* ============================== Inicio ============================== */
  initSelects();
  renderAll();
  if (bdaysOn(hoy).length) setTimeout(confetti, 700);

  // Si la pestaña queda abierta de un día para otro, refresca "hoy"
  setInterval(function () {
    var n = hoyFecha();
    if (!sameDay(n, hoy)) { hoy = n; state.cursor = n; state.selected = n; renderAll(); }
  }, 60000);
})();
