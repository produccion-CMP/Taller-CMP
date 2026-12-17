'use strict';

const App = { M: null, vista: 'resumen' };

const chip = (txt, col, cls) => '<span class="chip ' + (cls || '') + '"><i style="background:' + col + '"></i>' + esc(txt) + '</span>';
const chipEstado = e => chip(e || '–', Graficos.T().estado[e] || '#8e8e93', 'estado');
const chipCierre = o => o && o.pendienteCierre ? chip('Finalizada · cierre pendiente', 'var(--ok)', 'chip-fin') : '';
const chipCrit = c => chip(c || '–', Graficos.T().criticidad[c] || '#8e8e93', 'crit');
const Textos = {
  slug(t) { return Datos.clave(String(t).replace(/<[^>]*>/g, '')).slice(0, 60) || 'x'; },
  mapa() {
    if (!App.M) return new Map();
    if (this._m && this._v === App.M) return this._m;
    this._v = App.M;
    this._m = new Map((App.M.textos || []).map(x => [x[0], { titulo: x[1], sub: x[2], ayuda: x[3] }]));
    return this._m;
  },
  get(clave) { return this.mapa().get(clave) || null; },
  editable() { return puede('admin.usuarios') && document.body.classList.contains('editando-textos'); },
  lapiz(clave, def) { return puede('admin.usuarios') ? '<button class="tx-ed" data-tx="' + esc(clave) + '" data-def="' + esc(JSON.stringify(def)) + '" title="Editar textos" aria-label="Editar textos">' + ICON.editar + '</button>' : ''; },
  alternar() {
    document.body.classList.toggle('editando-textos');
    toast(document.body.classList.contains('editando-textos') ? 'Edición de textos activa: tocá el lápiz de cada tarjeta' : 'Edición de textos desactivada', 'ok', 3000);
  },
  enlazar() {
    document.addEventListener('click', e => {
      const b = e.target.closest('.tx-ed');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      this.abrir(b.dataset.tx, JSON.parse(b.dataset.def || '{}'));
    }, true);
  },
  abrir(clave, def) {
    const o = this.get(clave) || {};
    const esKpi = clave.indexOf('kpi:') === 0;
    const p = Modal.abrir('<h2>Editar textos</h2><p class="muted">Dejá un campo vacío para usar el texto original. Los cambios se ven para todos los usuarios.</p><form id="fTx" class="form" novalidate>' +
      '<label class="campo-f ancho"><span>Título</span><input id="txT" maxlength="120" value="' + esc(o.titulo || '') + '" placeholder="' + esc(def.titulo || '') + '"></label>' +
      (def.subEditable === false ? '<p class="muted ancho">El subtítulo de esta tarjeta se calcula con los datos y no se puede editar.</p>' : '<label class="campo-f ancho"><span>' + (esKpi ? 'Texto debajo del valor' : 'Subtítulo / explicación') + '</span><textarea id="txS" rows="2" maxlength="400" placeholder="' + esc(def.sub || '') + '">' + esc(o.sub || '') + '</textarea></label>') +
      '<label class="campo-f ancho"><span>Ayuda (al pasar el mouse por «?»)</span><textarea id="txA" rows="3" maxlength="600" placeholder="' + esc(def.ayuda || 'Sin ayuda') + '">' + esc(o.ayuda || '') + '</textarea></label>' +
      '<div class="acciones ancho"><button type="button" class="btn ghost" id="txR">Restaurar original</button><button class="btn pri" id="txOk">' + ICON.ok + 'Guardar</button></div></form>');
    const enviar = async (vals, btn) => {
      btn.disabled = true;
      btn.classList.add('cargando');
      try {
        await api('textosGuardar', { cambios: [Object.assign({ clave }, vals)] });
        Modal.cerrar();
        toast('Textos actualizados', 'ok', 2500);
        await cargar(true, true);
        irA(App.vista);
      } catch (er) {
        if (er.auth === false) return salir(er.message);
        toast(er.message, 'bad', 6000);
      } finally {
        btn.disabled = false;
        btn.classList.remove('cargando');
      }
    };
    $('#txR', p).onclick = () => enviar({ titulo: '', sub: '', ayuda: '' }, $('#txR', p));
    $('#fTx', p).onsubmit = e => { e.preventDefault(); enviar({ titulo: $('#txT', p).value.trim(), sub: $('#txS', p) ? $('#txS', p).value.trim() : '', ayuda: $('#txA', p).value.trim() }, $('#txOk', p)); };
  }
};

const tarjeta = (i, cls, titulo, sub, cuerpo, extra) => {
  const clave = 'card:' + Textos.slug(titulo);
  const o = Textos.get(clave) || {};
  const dinamico = /<[^>]+>/.test(sub || '');
  const t = o.titulo ? esc(o.titulo) : titulo;
  const st = o.sub && !dinamico ? esc(o.sub) : sub;
  const ay = o.ayuda ? ' <i class="ayuda" title="' + esc(o.ayuda) + '">?</i>' : '';
  return '<section class="card ' + (cls || '') + '" style="--i:' + i + '"><header class="card-h"><div><h3>' + t + ay + '</h3>' + (st ? '<p>' + st + '</p>' : '') + '</div>' + (extra || '') + Textos.lapiz(clave, { titulo: String(titulo).replace(/<[^>]*>/g, ''), sub: dinamico ? '' : String(sub || ''), subEditable: !dinamico }) + '</header>' + cuerpo + '</section>';
};
const lienzo = (id, alto) => '<div class="lienzo" style="height:' + alto + 'px"><canvas id="' + id + '"></canvas></div>';
const vacio = txt => '<div class="vacio">' + esc(txt || 'Sin datos para estos filtros') + '</div>';

function rangoActual() { return Filtros.rango(); }

const BarraFiltros = {
  abierto: false,
  render() {
    const M = App.M;
    const F = Filtros.estado;
    const r = rangoActual();
    const Fsin = Object.assign({}, F, { grupo: '*' });
    const base = Datos.filtrarOTs(M, Fsin, r);
    const cuenta = g => base.filter(o => g === '*' || o.grupo === g).length;
    const grupos = [['*', 'Todos']].concat(Datos.GRUPOS.map(g => [g, Datos.GRUPO_CORTO[g]]));
    const T = Graficos.T();
    const segG = grupos.map(([k, t]) => '<button data-grupo="' + esc(k) + '" class="' + (F.grupo === k ? 'on' : '') + '">' +
      (k !== '*' ? '<i style="background:' + Graficos.colorGrupo(k, T) + '"></i>' : '') + esc(t) + '<small>' + cuenta(k) + '</small></button>').join('');
    const segT = Filtros.PRESETS.map(p => '<button data-preset="' + p.k + '" class="' + (F.preset === p.k ? 'on' : '') + '">' + p.t + '</button>').join('');
    const pills = Filtros.DIMS.flatMap(d => F[d.k].map(v => '<button class="pill-f" data-dim="' + d.k + '" data-val="' + esc(v) + '" title="Quitar filtro"><span>' + esc(d.t) + ':</span> ' + esc(v) + ICON.cerrar + '</button>')).join('');
    const nDims = Filtros.DIMS.reduce((n, d) => n + F[d.k].length, 0);
    const panel = Filtros.DIMS.map(d => {
      const lista = M.listas[d.k] || [];
      if (!lista.length) return '';
      return '<div class="fp-g"><h4>' + esc(d.t) + '</h4><div class="fp-ops">' +
        lista.map(v => '<button data-dim="' + d.k + '" data-val="' + esc(v) + '" class="' + (F[d.k].includes(v) ? 'on' : '') + '">' + esc(v) + '</button>').join('') + '</div></div>';
    }).join('');
    $('#filtros').innerHTML =
      '<div class="fb">' +
        '<div class="seg" id="segGrupo" role="tablist" aria-label="Origen del trabajo"><span class="seg-pill"></span>' + segG + '</div>' +
        '<button class="btn sm ' + (nDims ? 'activo' : '') + '" id="btnMas" aria-expanded="' + this.abierto + '">' + ICON.filtro + 'Más filtros' + (nDims ? '<b>' + nDims + '</b>' : '') + '</button>' +
      '</div>' +
      '<div class="fb fb-2">' +
        '<div class="seg seg-t" id="segTiempo" aria-label="Período"><span class="seg-pill"></span>' + segT + '</div>' +
        '<div class="rango ' + (F.preset === 'rango' ? 'on' : '') + '"><input type="date" id="fDesde" value="' + esc(F.desde) + '" aria-label="Desde"><span>–</span><input type="date" id="fHasta" value="' + esc(F.hasta) + '" aria-label="Hasta"></div>' +
        '<span class="periodo">' + esc(Filtros.etiquetaPeriodo()) + '</span>' +
      '</div>' +
      (pills ? '<div class="fb-pills">' + pills + '<button class="btn ghost sm" id="btnLimpiar">Limpiar</button></div>' : '') +
      '<div class="fpanel ' + (this.abierto ? 'on' : '') + '" id="fpanel">' + panel + '</div>';
    this.pildoras();
    this.enlazar();
  },
  pildoras() {
    $$('.seg').forEach(seg => {
      const on = $('button.on', seg);
      const p = $('.seg-pill', seg);
      if (!p) return;
      if (!on) { p.style.opacity = 0; return; }
      p.style.opacity = 1;
      p.style.left = on.offsetLeft + 'px';
      p.style.width = on.offsetWidth + 'px';
      p.style.top = on.offsetTop + 'px';
      p.style.height = on.offsetHeight + 'px';
      p.style.bottom = 'auto';
    });
  },
  enlazar() {
    const F = Filtros.estado;
    $$('#segGrupo button').forEach(b => b.onclick = () => { F.grupo = b.dataset.grupo; Filtros.cambio(); });
    $$('#segTiempo button').forEach(b => b.onclick = () => {
      F.preset = b.dataset.preset;
      if (F.preset === 'rango' && !F.desde) {
        const h = hoy0();
        F.desde = isoDia(new Date(h.getTime() - 29 * DIA));
        F.hasta = isoDia(h);
      }
      Filtros.cambio();
    });
    const cambiaRango = () => { F.desde = $('#fDesde').value; F.hasta = $('#fHasta').value; Filtros.cambio(); };
    $('#fDesde').onchange = cambiaRango;
    $('#fHasta').onchange = cambiaRango;
    $('#btnMas').onclick = () => { this.abierto = !this.abierto; $('#fpanel').classList.toggle('on', this.abierto); $('#btnMas').setAttribute('aria-expanded', this.abierto); };
    $$('#fpanel button, .pill-f').forEach(b => b.onclick = () => Filtros.alternar(b.dataset.dim, b.dataset.val));
    const l = $('#btnLimpiar');
    if (l) l.onclick = () => Filtros.limpiar();
  }
};

function deltaChip(actual, previo, sentido, formato) {
  if (previo == null || actual == null || !isFinite(actual) || !isFinite(previo)) return '';
  const d = actual - previo;
  if (Math.abs(d) < 1e-9) return '<span class="delta neutro">= período anterior</span>';
  const bueno = sentido === 0 ? null : (d > 0) === (sentido > 0);
  const cls = bueno == null ? 'neutro' : bueno ? 'bien' : 'mal';
  return '<span class="delta ' + cls + '">' + (d > 0 ? '▲ ' : '▼ ') + formato(Math.abs(d)) + '<small> vs anterior</small></span>';
}

const ColoresSector = {
  mapa(T) {
    const rank = Array.from(Datos.sumaPor(App.M.ots, 'sector').entries()).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const out = {};
    rank.forEach((s, i) => { out[s] = i < 6 ? T.serie[i] : null; });
    return out;
  }
};

function donaHTML(id) {
  return '<div class="dona-wrap"><div class="lienzo dona-l"><canvas id="' + id + '"></canvas></div><div class="dona-ley" id="' + id + 'Ley"></div></div>';
}

function pintarDona(id, etiquetas, valores, colores, alClic) {
  const total = valores.reduce((s, x) => s + x, 0);
  Graficos.render(id, $('#' + id), 'dona', { etiquetas, valores, colores });
  $('#' + id + 'Ley').innerHTML = etiquetas.map((e, i) => '<button class="dl-f" data-v="' + esc(e) + '"><i style="background:' + colores[i] + '"></i><span>' + esc(e) + '</span><b class="num">' + fmt0(valores[i]) + '</b><small class="num">' + fmtPct(total ? valores[i] / total : 0) + '</small></button>').join('');
  if (alClic) $$('#' + id + 'Ley .dl-f').forEach(b => b.onclick = () => alClic(b.dataset.v));
}

function pintarDonaCumpl(id, grupos, ots, campo, color, alClic) {
  const total = ots.length;
  const et = [], val = [], col = [], cla = [];
  const filas = grupos.map(g => {
    const de = ots.filter(o => o[campo] === g);
    const ok = de.filter(o => o.estado === 'Entregado').length;
    et.push(g + ' · entregadas', g + ' · sin entregar'); val.push(ok, de.length - ok); col.push(color(g), color(g) + '4d'); cla.push(g, g);
    return { g, n: de.length, ok };
  });
  const okT = filas.reduce((s, f) => s + f.ok, 0);
  Graficos.render(id, $('#' + id), 'dona', { etiquetas: et, valores: val, colores: col, sub: fmtPct(total ? okT / total : 0) + ' cumpl.', formatoTip: dp => { const f = filas[dp.dataIndex >> 1]; return fmt0(dp.parsed) + ' de ' + f.n + ' OT · ' + fmtPct(f.n ? dp.parsed / f.n : 0); } });
  $('#' + id + 'Ley').innerHTML = filas.map(f => '<button class="dl-f dl-c" data-v="' + esc(f.g) + '"><i style="background:linear-gradient(90deg,' + color(f.g) + ' 50%,' + color(f.g) + '4d 50%)"></i><span>' + esc(f.g) + '</span><b class="num">' + fmt0(f.n) + '</b><small class="num">' + fmtPct(total ? f.n / total : 0) + '</small>' +
    '<em class="dl-cum"><span class="dl-bar"><span style="width:' + (f.n ? f.ok / f.n * 100 : 0) + '%;background:' + color(f.g) + '"></span></span><span class="num">' + fmtPct(f.n ? f.ok / f.n : 0) + ' cumplido · ' + f.ok + '/' + f.n + '</span></em></button>').join('') +
    '<p class="dl-nota"><i class="dl-m"></i>color pleno: entregadas · <i class="dl-m t"></i>translúcido: sin entregar</p>';
  if (alClic) $$('#' + id + 'Ley .dl-f').forEach(b => b.onclick = () => alClic(b.dataset.v));
}

const VResumen = {
  montar() {
    $('#app').innerHTML =
      '<div class="kpis" id="kpis"></div>' +
      tarjeta(2, '', 'Tendencia de OT', '<span id="tendSub"></span>', lienzo('cTend', 260)) +
      '<div class="grid g2">' +
        tarjeta(3, '', 'Tipo de trabajo por origen', 'Cantidad de OT · columna D (Solicitante)', lienzo('cTipo', 250)) +
        tarjeta(4, '', 'OT por solicitante', 'División por sector · % de cada solicitante · clic en una barra para filtrar ese solicitante', lienzo('cSol', 250)) +
      '</div>' +
      '<div class="grid g2">' +
        tarjeta(5, '', 'Criticidad y cumplimiento', 'Cantidad, % de OT y % entregado de cada criticidad', donaHTML('cCrit')) +
        tarjeta(6, '', 'Lugar de trabajo', 'Cantidad y % de OT', donaHTML('cLug')) +
      '</div>' +
      tarjeta(7, '', 'Tiempo de entrega por tipo de trabajo', 'Días desde la fecha programada hasta el cierre · OT entregadas · pasá el mouse sobre un tipo para ver el detalle', '<div id="cajas" class="cajas-wrap"></div>') +
      '<div class="grid g2">' +
        tarjeta(8, '', 'Concentración de horas-hombre', 'Las 8 OT con más horas registradas · % del total', lienzo('cTop', 280)) +
        tarjeta(9, '', 'Backlog abierto', 'Estado actual, ordenado por antigüedad', '<div class="lista" id="backlog"></div>') +
      '</div>' +
      tarjeta(10, '', 'No entregadas y reasignaciones', 'Qué pasó con cada OT no entregada', '<div id="reasig"></div>');
  },
  actualizar() {
    const M = App.M;
    const F = Filtros.estado;
    const r = rangoActual();
    const ant = Filtros.anterior();
    const k = Datos.kpis(M, F, r);
    const kp = ant ? Datos.kpis(M, F, ant) : null;
    const T = Graficos.T();
    const detDe = rr => { const l = Datos.tiemposOTs(M, Datos.filtrarOTs(M, F, rr), rr, Hora.ahora()); const h = l.reduce((x, y) => x + y.detenida, 0); const tot = l.reduce((x, y) => x + y.total, 0); return { h, pct: tot ? h / tot : 0 }; };
    const det = Object.assign(detDe(r), { vig: Datos.bloqueosVigentes(M, Hora.ahora()).length });
    const detAnt = ant ? detDe(ant) : null;
    const tiles = [
      { t: 'Cumplimiento de OT', v: k.cumplimiento, f: fmtPct, s: '<span class="kc-n"><b class="num">' + fmt0(k.total) + '</b> OT del período</span><span class="kc-n"><b class="num">' + fmt0(k.entregadas) + '</b> entregadas</span>' + (k.noEntregadas ? '<span class="kc-n"><b class="num">' + fmt0(k.noEntregadas) + '</b> no entregadas</span>' : '') + '<span class="kc-n"><b class="num">' + fmt0(k.abiertasPeriodo) + '</b> abiertas' + (k.criticasPeriodo ? ' · <b class="txt-mal">' + k.criticasPeriodo + ' de criticidad alta</b>' : '') + '</span>', d: deltaChip(k.cumplimiento, kp && kp.cumplimiento, 1, x => fmt0(x * 100) + ' pts'), c: 'acento kpi-cum', ayuda: 'OT entregadas sobre OT programadas en el período. «No entregado» es una OT cerrada sin entrega (o reasignada a otra OT): no cuenta como abierta pero sí resta al cumplimiento. Abiertas = En curso + Pendiente. Tocá un estado para filtrar.' },
      { t: 'Antigüedad del backlog', v: k.antiguedad, f: x => x == null ? '–' : fmt0(x) + ' d', s: k.antiguedadMax != null ? 'máx. ' + k.antiguedadMax + ' días' : 'Sin OT abiertas', d: '<span class="delta neutro">promedio de días que llevan abiertas, desde su fecha programada</span>', ayuda: 'Toma las OT que todavía no se entregaron (pendientes, en curso y no entregadas) y calcula cuántos días pasaron desde su fecha programada hasta hoy. Muestra el promedio y el máximo. Cuanto más alto, más atrasado está el trabajo pendiente.' },
      { t: 'Horas-hombre', v: k.hh, f: x => fmt0(x) + ' h', s: fmt0(k.tramos) + ' tramos · <b>' + fmt1(k.tramos ? k.hh / k.tramos : 0) + ' h</b> por tramo', d: deltaChip(k.hh, kp && kp.hh, 0, x => fmt0(x) + ' h'), ayuda: 'Horas registradas por el taller (trabajo en OT y paradas). No incluye al operario «Tercero» ni la demora de terceros. Horas por tramo = horas-hombre ÷ cantidad de tramos registrados.' },
      { t: 'OT detenidas', v: det.h, f: x => fmt0(x) + ' h', s: fmtPct(det.pct) + ' del turno de las OT · <b>' + det.vig + '</b> bloqueadas ahora', d: deltaChip(det.pct, detAnt ? detAnt.pct : null, -1, x => fmt0(x * 100) + ' pts'), ayuda: 'Horas de turno del operario asignado en que sus OT estuvieron bloqueadas (insumo, repuesto, avería, tercero) o interrumpidas por el dueño, sobre el total de horas de turno de esas OT. Es parada de la OT, no del operario.' }
    ];
    const cont = $('#kpis');
    if (!cont.children.length) {
      cont.innerHTML = tiles.map((x, i) => {
        const clave = 'kpi:' + Textos.slug(x.t);
        const o = Textos.get(clave) || {};
        const ay = o.ayuda || x.ayuda;
        return '<div class="kpi ' + (x.c || '') + '" style="--i:' + i + '"' + (ay ? ' title="' + esc(ay) + '"' : '') + '><span class="kpi-t">' + esc(o.titulo || x.t) + (ay ? ' <i class="ayuda">?</i>' : '') + '</span><b class="kpi-v num">–</b><span class="kpi-s"></span><span class="kpi-d"></span>' + Textos.lapiz(clave, { titulo: x.t, ayuda: x.ayuda || '', subEditable: false }) + '</div>';
      }).join('');
    }
    tiles.forEach((x, i) => {
      const el = cont.children[i];
      const v = $('.kpi-v', el);
      if (x.v == null) { v.textContent = '–'; v.dataset.v = 0; } else contar(v, x.v, x.f);
      $('.kpi-s', el).innerHTML = x.s;
      $('.kpi-d', el).innerHTML = x.d;
    });

    const ots = Datos.filtrarOTs(M, F, r);
    const porEstado = Datos.ESTADOS.map(e => [e, ots.filter(o => o.estado === e).length]).filter(x => x[1]);
    const tc = $('.kpi-cum', cont);
    if (!$('.kpi-anillo', tc)) tc.insertAdjacentHTML('beforeend', '<div class="kpi-anillo"></div><div class="kpi-est"></div>');
    $('.kpi-anillo', tc).innerHTML = Graficos.anillo(ots.length ? k.cumplimiento : 0, T, { aria: 'Cumplimiento ' + fmtPct(k.cumplimiento) });
    Graficos.animarAnillos($('.kpi-anillo', tc));
    $('.kpi-est', tc).innerHTML = porEstado.map(([e, n]) => '<button class="kpi-eb" data-estado="' + esc(e) + '" title="Filtrar ' + esc(e) + '"><i style="background:' + (T.estado[e] || '#8e8e93') + '"></i>' + esc(e) + ' <b class="num">' + n + '</b></button>').join('');
    $$('.kpi-eb', tc).forEach(b => b.onclick = () => Filtros.alternar('estado', b.dataset.estado));

    const td = Datos.tendencia(M, F, r);
    $('#tendSub').textContent = 'Creadas (fecha programada) vs entregadas (fecha de cierre), por ' + td.escala;
    Graficos.render('tend', $('#cTend'), 'tendencia', td);

    const grupos = Datos.GRUPOS.filter(g => ots.some(o => o.grupo === g));
    const tipos = Array.from(Datos.sumaPor(ots, 'tipo').entries()).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const matriz = {};
    grupos.forEach(g => { matriz[g] = tipos.map(tp => ots.filter(o => o.grupo === g && o.tipo === tp).length); });
    Graficos.render('tipo', $('#cTipo'), 'apiladoTipoGrupo', { tipos, grupos, matriz, totales: tipos.map(tp => ots.filter(o => o.tipo === tp).length) });

    const colSec = ColoresSector.mapa(T);
    const secs = Array.from(new Set(ots.map(o => o.sector).filter(Boolean)));
    const principales = secs.filter(x => colSec[x]).sort((a, b) => Object.keys(colSec).indexOf(a) - Object.keys(colSec).indexOf(b));
    const otros = secs.filter(x => !colSec[x]);
    const sinSector = ots.some(o => !o.sector);
    const filasSol = grupos.map(g => Datos.GRUPO_CORTO[g]);
    const totSol = grupos.map(g => ots.filter(o => o.grupo === g).length);
    const seriesSol = principales.map(sec => ({ nombre: sec, color: colSec[sec], valores: grupos.map(g => ots.filter(o => o.grupo === g && o.sector === sec).length) }));
    if (otros.length || sinSector) seriesSol.push({ nombre: 'Otros sectores', color: T.motivo.Laboral, valores: grupos.map(g => ots.filter(o => o.grupo === g && (!o.sector || otros.includes(o.sector))).length), otros });
    Graficos.render('sol', $('#cSol'), 'apilado', {
      etiquetas: filasSol, series: seriesSol,
      etiquetaSeg: (i, j, v) => fmtPct(totSol[j] ? v / totSol[j] : 0),
      etiquetaFin: j => fmt0(totSol[j]) + ' OT',
      formatoTip: dp => fmt0(dp.parsed.x) + ' OT · ' + fmtPct(totSol[dp.dataIndex] ? dp.parsed.x / totSol[dp.dataIndex] : 0),
      extraTip: dp => { const sr = seriesSol[dp.datasetIndex]; return sr && sr.otros ? 'Incluye: ' + esc(sr.otros.join(', ')) : ''; },
      onClick: fila => { const g = grupos.find(x => Datos.GRUPO_CORTO[x] === fila); if (g) Filtros.alternar('grupo', g); }
    });

    const crit = Datos.CRITICIDADES.filter(c => ots.some(o => o.criticidad === c));
    pintarDonaCumpl('cCrit', crit, ots, 'criticidad', c => T.criticidad[c], v => Filtros.alternar('criticidad', v));
    const lugares = Array.from(Datos.sumaPor(ots, 'lugar').entries()).sort((a, b) => b[1] - a[1]);
    pintarDona('cLug', lugares.map(x => x[0]), lugares.map(x => x[1]), lugares.map((x, i) => [T.serie[0], T.serie[1], T.serie[4], T.serie[3]][i] || T.motivo.Otro), v => Filtros.alternar('lugar', v));

    const porTipo = {};
    ots.forEach(o => { const d = Datos.diasEntrega(o); if (d != null) (porTipo[o.tipo] = porTipo[o.tipo] || []).push(d); });
    const filasCaja = Object.keys(porTipo).map(tp => ({ nombre: tp, color: Graficos.colorTipo(tp, T), st: Datos.cuartiles(porTipo[tp]) })).sort((a, b) => b.st.n - a.st.n);
    VResumen._cajas = filasCaja;
    $('#cajas').innerHTML = Visual.cajas(filasCaja, T, $('#cajas').clientWidth);
    Visual.enlazarCajas($('#cajas'));

    const regs = Datos.filtrarRegistros(M, F, r);
    const totH = regs.reduce((s, x) => s + x.horas, 0);
    const porOT = Array.from(Datos.sumaPor(regs, 'ot', x => x.horas).entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const otMap = new Map(M.ots.map(o => [o.id, o]));
    Graficos.render('top', $('#cTop'), 'barrasH', {
      etiquetas: porOT.map(x => x[0]), valores: porOT.map(x => x[1]),
      colores: porOT.map(x => { const o = otMap.get(x[0]); return Graficos.colorGrupo(o ? o.grupo : 'Agro', T); }),
      serie: 'Horas-hombre', etiqueta: i => fmt0(porOT[i][1]) + ' h · ' + fmtPct(totH ? porOT[i][1] / totH : 0),
      formatoTip: dp => fmtH(dp.parsed.x),
      extraTip: dp => { const o = otMap.get(porOT[dp.dataIndex][0]); return o ? esc(o.desc) + '<br>' + esc(o.equipo) + ' · ' + esc(o.sector) : 'OT sin registro en el maestro'; },
      onClick: id => Drawer.ot(id)
    });

    const abiertas = Datos.filtrarOTs(M, F, null).filter(o => o.abierta);
    const hoy = hoy0();
    abiertas.sort((a, b) => (a.fecha || hoy) - (b.fecha || hoy));
    $('#backlog').innerHTML = abiertas.length ? abiertas.map((o, i) => {
      const dias = o.fecha ? Math.max(0, Math.round((hoy - o.fecha) / DIA)) : null;
      const vencida = o.fechaReq && o.fechaReq < hoy;
      const req = o.fechaReq ? '<span class="req ' + (vencida ? 'mal' : '') + '">' + (vencida ? 'Vencida ' : 'Requerida ') + fmtFC(o.fechaReq).slice(0, 5) + '</span>' : '';
      return '<button class="fila-b" data-ot="' + esc(o.id) + '" style="--i:' + i + '">' +
        '<span class="dias num ' + (dias > 60 ? 'mal' : dias > 30 ? 'warn' : '') + '">' + (dias == null ? 's/f' : dias + 'd') + '</span>' +
        '<span class="fb-txt"><b>' + esc(o.sinId ? 'Pre-OT' : o.id) + req + '</b><small>' + esc(o.desc || '–') + '</small><small class="faint">' + esc([o.equipo, o.sector, o.operario].filter(Boolean).join(' · ')) + '</small></span>' +
        '<span class="fb-chips">' + chipCrit(o.criticidad) + (o.pendienteCierre ? chipCierre(o) : chipEstado(o.estado)) + '</span></button>';
    }).join('') : vacio('No hay OT abiertas con estos filtros');
    $$('#backlog .fila-b').forEach(b => b.onclick = () => Drawer.ot(b.dataset.ot));

    this.reasignaciones();
  },
  reasignaciones() {
    const M = App.M;
    const links = Datos.reasignaciones(M);
    const otMap = new Map(M.ots.map(o => [o.id, o]));
    const origenes = Array.from(new Set(M.ots.filter(o => o.estado === 'No entregado').map(o => o.id).concat(links.map(l => l.origen))));
    const pend = origenes.filter(id => !links.some(l => l.origen === id));
    const cartaOT = (o, cls) => o ? '<button class="ra-ot ' + (cls || '') + '" data-ot="' + esc(o.id) + '"><b class="num">' + esc(o.id) + '</b><small>' + esc(o.desc) + '</small><span>' + esc([o.operario, o.fecha ? fmtFC(o.fecha) : ''].filter(Boolean).join(' · ')) + '</span><span class="ra-pie">' + chipEstado(o.estado) + '<b class="num">' + fmt1(o.hh) + ' h</b></span></button>' : '';
    $('#reasig').innerHTML = '<div class="ra-kpis"><div><b class="num">' + origenes.length + '</b><span>no entregadas</span></div><div><b class="num">' + (origenes.length - pend.length) + '</b><span>reasignadas</span></div><div><b class="num ' + (pend.length ? 'txt-mal' : '') + '">' + pend.length + '</b><span>sin reasignar</span></div></div>' +
      (origenes.length ? '<div class="ra-lista">' + origenes.map((id, i) => {
        const o = otMap.get(id);
        const dest = links.filter(l => l.origen === id).map(l => otMap.get(l.destino)).filter(Boolean);
        return '<div class="ra-cadena" style="--i:' + i + '">' + cartaOT(o, 'origen') +
          '<div class="ra-flecha"><svg viewBox="0 0 60 16"><path d="M2 8h50M46 3l6 5-6 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><small>' + (dest.length ? 'reasignada' : 'pendiente') + '</small></div>' +
          (dest.length ? '<div class="ra-dest">' + dest.map(d => cartaOT(d, 'destino')).join('') + '</div>' : '<div class="ra-dest ra-vacia"><span>Sin reasignar</span>' + (puede('ot.crear') && o ? '<button class="btn pri sm" data-reasignar="' + esc(id) + '">' + ICON.mas + 'Reasignar</button>' : '') + '</div>') +
          '</div>';
      }).join('') + '</div>' : vacio('No hay OT no entregadas')) +
      '<p class="nota">Una OT se considera reasignada cuando otra OT menciona su código en la descripción (por ejemplo «Reasignación de OTTI-2607-09-R»). Al usar «Reasignar» se hace solo.</p>';
    $$('#reasig .ra-ot').forEach(b => b.onclick = () => Drawer.ot(b.dataset.ot));
    $$('#reasig [data-reasignar]').forEach(b => b.onclick = () => EditorOT.abrir(null, { reasignaDe: otMap.get(b.dataset.reasignar) }));
  }
};

const VEquipo = {
  montar() {
    $('#app').innerHTML =
      '<div class="grid g2">' +
        tarjeta(0, '', 'OT por operario', 'Estado de las OT asignadas · al final, días promedio de entrega de las finalizadas', lienzo('cOpEst', 300)) +
        tarjeta(1, '', 'Jornada de cada operario', 'En qué se fueron las horas de turno · una OT parada no significa un operario parado', lienzo('cOper', 300) + '<p class="nota" id="notaPerd"></p>') +
      '</div>' +
      tarjeta(2, 'hud', 'Mantenimiento de máquinas-herramienta', 'Horas de uso desde el último mantenimiento contra el límite definido · no depende de los filtros', '<div id="mantGrid" class="mant-grid"></div>') +
      '<div class="grid g2">' +
        tarjeta(3, '', 'Paradas de las OT por motivo', 'Horas de turno del operario asignado en que la OT estuvo bloqueada o interrumpida', lienzo('cMot', 300) + '<div class="ley-motivos" id="leyMot"></div>') +
        tarjeta(4, '', 'Lectura de paradas', '', '<div id="lecturaMot" class="lectura"></div>') +
      '</div>' +
      '<div class="grid g2">' +
        tarjeta(5, '', 'Tiempo de turno de las OT', 'Las OT con más tiempo detenido · tocá una barra para ver la OT', lienzo('cTOT', 360)) +
        tarjeta(6, '', 'OT bloqueadas ahora', 'Se desbloquean al marcar el insumo disponible o al registrar avance · alerta a los 5 días hábiles', '<div id="blqVig"></div>') +
      '</div>' +
      tarjeta(7, '', 'Jornadas por operario', 'Turno declarado contra lo registrado y justificado en el período · las horas extra se cuentan aparte', '<div id="tablaJor" class="tabla-scroll"></div>');
  },
  actualizar() {
    const M = App.M;
    const F = Filtros.estado;
    const r = rangoActual();
    const T = Graficos.T();
    const ots = Datos.filtrarOTs(M, F, r);
    const regs = Datos.filtrarRegistros(M, F, r);
    const ext = Datos.filtrarRegistros(M, F, r, true).filter(x => x.externo);

    const ops = Array.from(Datos.sumaPor(ots.filter(o => o.operario && !Datos.esTercero(o.operario)), 'operario').entries()).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const prom = ops.map(op => { const d = ots.filter(o => o.operario === op).map(Datos.diasEntrega).filter(x => x != null); return d.length ? d.reduce((s, x) => s + x, 0) / d.length : null; });
    const promH = ops.map(op => { const d = ots.filter(o => o.operario === op && !o.abierta && o.hh); return d.length ? d.reduce((s, o) => s + o.hh, 0) / d.length : null; });
    const estados = Datos.ESTADOS.filter(e => ots.some(o => o.estado === e));
    Graficos.render('opEst', $('#cOpEst'), 'apilado', {
      etiquetas: ops,
      series: estados.map(e => ({ nombre: e, color: T.estado[e], valores: ops.map(op => ots.filter(o => o.operario === op && o.estado === e).length) })),
      etiquetaFin: j => prom[j] == null ? '' : 'x̄ ' + fmt1(prom[j]) + ' d',
      formatoTip: dp => fmt0(dp.parsed.x) + ' OT',
      extraTip: dp => { const j = dp.dataIndex; return (prom[j] != null ? 'Entrega promedio: ' + fmt1(prom[j]) + ' días' : 'Sin OT finalizadas') + (promH[j] != null ? '<br>Horas promedio por OT finalizada: ' + fmt1(promH[j]) + ' h' : ''); },
      onClick: op => Filtros.alternar('operario', op)
    });

    const C = Bloqueos.colores(T);
    const ahora = Hora.ahora();
    const opsT = Array.from(new Set(regs.filter(x => !x.externo).map(x => x.operario).concat(Array.from(M.jornadas.values()).filter(j => Datos.enRango(j.fecha, r) && (!F.operario.length || F.operario.includes(j.operario))).map(j => j.operario)))).filter(Boolean);
    const TO = opsT.map(op => Datos.tiempoOperario(M, op, r, ahora)).filter(x => x.total > 0).sort((a, b) => b.total - a.total);
    const kOp = ['trabajo', 'interrupcion', 'parado', 'ausencia', 'sinRegistro'];
    Graficos.render('oper', $('#cOper'), 'apilado', {
      etiquetas: TO.map(x => x.operario),
      series: kOp.map(k => ({ nombre: Bloqueos.ETQ_OP[k], color: C[k], valores: TO.map(x => x[k]) })),
      etiquetaFin: j => fmt0(TO[j].total) + ' h · ' + fmtPct(TO[j].trabajo / TO[j].total) + ' en OT',
      etiquetaSeg: (i, j, v) => v >= 3 ? fmt0(v) + ' h' : '',
      formatoTip: dp => fmtH(dp.parsed.x),
      extraTip: dp => { const x = TO[dp.dataIndex]; return x.dias + ' días de turno · ' + fmtH(x.total) + (x.fueraTurno >= 0.1 ? '<br>Trabajo fuera de turno: ' + fmtH(x.fueraTurno) : '') + (x.paradoPorMotivo.size ? '<br>Parado: ' + Array.from(x.paradoPorMotivo.entries()).map(e => esc(e[0]) + ' ' + fmtH(e[1])).join(' · ') : ''); },
      onClick: op => Filtros.alternar('operario', op)
    });
    const sumOp = k => TO.reduce((s, x) => s + x[k], 0);
    const notaExt = ext.length ? ' <b>Operario «Tercero»</b>: ' + ext.length + ' tramos, ' + fmt1(ext.reduce((a, x) => a + x.horas, 0)) + ' h, fuera de estas métricas.' : '';
    $('#notaPerd').innerHTML = 'Horas del turno de cada operario (jornada declarada o, si no la cargó, el día con registros). <b>Tareas e interrupciones del dueño</b> (' + fmt1(sumOp('interrupcion')) + ' h): el operario está ocupado, no parado; para sus OT abiertas sí es parada. <b>Parado sin trabajo</b> (' + fmt1(sumOp('parado')) + ' h): tramos de parada registrados o «Sin trabajo disponible». Lo trabajado fuera del turno (' + fmt1(sumOp('fueraTurno')) + ' h) no entra en la barra.' + notaExt;

    this.mantenimiento();
    this.jornadas(F, r);

    const tOT = Datos.tiemposOTs(M, ots, r, ahora);
    const porMot = new Map();
    const nOT = new Map();
    tOT.forEach(t => {
      t.porMotivo.forEach((h, m) => { porMot.set(m, (porMot.get(m) || 0) + h); nOT.set(m, (nOT.get(m) || 0) + 1); });
      if (t.interrumpida > 0) { porMot.set('Interrupción del dueño', (porMot.get('Interrupción del dueño') || 0) + t.interrumpida); nOT.set('Interrupción del dueño', (nOT.get('Interrupción del dueño') || 0) + 1); }
    });
    const mot = Array.from(porMot.entries()).filter(x => x[1] >= 0.05).sort((a, b) => b[1] - a[1]);
    const tipoDe = new Map(M.form.motivos.map(x => [x.motivo, x.tipo]));
    const colMot = m => m === 'Interrupción del dueño' ? C.interrumpida : T.motivo[tipoDe.get(m)] || T.motivo.Otro;
    const hT = mot.reduce((a, x) => a + x[1], 0);
    const hTot = tOT.reduce((a, x) => a + x.total, 0);
    Graficos.render('mot', $('#cMot'), 'barrasH', {
      etiquetas: mot.map(x => x[0]), valores: mot.map(x => x[1]), colores: mot.map(x => colMot(x[0])),
      serie: 'Horas', etiquetaDentro: i => fmt1(mot[i][1]) + ' h', etiqueta: i => fmtPct(hT ? mot[i][1] / hT : 0) + ' · ' + nOT.get(mot[i][0]) + ' OT',
      formatoTip: dp => fmtH(dp.parsed.x),
      extraTip: dp => 'OT afectadas: ' + nOT.get(mot[dp.dataIndex][0]) + '<br>' + fmtPct(hT ? mot[dp.dataIndex][1] / hT : 0) + ' del tiempo detenido'
    });
    $('#leyMot').innerHTML = chip('Bloqueo · incidencia', T.motivo.Incidencia) + chip('Bloqueo · reinicio', T.motivo.Reinicio) + chip('Interrupción del dueño', C.interrumpida);
    const tops = tOT.filter(x => x.detenida > 0.05 || x.otraOT > 0.05 || x.sinRegistro > 0.05).sort((a, b) => b.detenida - a.detenida || b.total - a.total).slice(0, 12);
    const kOT = ['trabajo', 'bloqueada', 'interrumpida', 'otraOT', 'ausencia', 'sinRegistro'];
    Graficos.render('tot', $('#cTOT'), 'apilado', {
      etiquetas: tops.map(x => x.ot),
      series: kOT.map(k => ({ nombre: Bloqueos.ETQ_OT[k], color: C[k], valores: tops.map(x => x[k]) })),
      etiquetaFin: j => fmt0(tops[j].total) + ' h · ' + fmtPct(tops[j].detenida / tops[j].total) + ' detenida',
      etiquetaSeg: (i, j, v) => v >= 4 ? fmt0(v) + ' h' : '',
      formatoTip: dp => fmtH(dp.parsed.x),
      extraTip: dp => { const x = tops[dp.dataIndex]; const o = M.ots.find(z => z.id === x.ot); return esc((o ? o.desc : '').slice(0, 60)) + '<br>Operario: ' + esc(x.operario) + ' · ' + x.dias + ' días de turno' + (x.porMotivo.size ? '<br>' + Array.from(x.porMotivo.entries()).map(e => esc(e[0]) + ' ' + fmtH(e[1])).join(' · ') : ''); },
      onClick: id => Drawer.ot(id)
    });
    const bv = $('#blqVig');
    bv.innerHTML = Bloqueos.tarjetaVigentes();
    Bloqueos.enlazarVigentes(bv);
    const hBl = tOT.reduce((a, x) => a + x.bloqueada, 0);
    const hIn = tOT.reduce((a, x) => a + x.interrumpida, 0);
    const hOtra = tOT.reduce((a, x) => a + x.otraOT, 0);
    const hSin = tOT.reduce((a, x) => a + x.sinRegistro, 0);
    $('#lecturaMot').innerHTML = hTot ? (
      '<div class="lect-num"><b class="num">' + fmt1(hT) + ' h</b><span>de OT detenidas · <b>' + fmtPct(hTot ? hT / hTot : 0) + '</b> del tiempo de turno de ' + tOT.length + ' OT</span></div>' +
      (mot.length ? '<p>Principal: <b>' + esc(mot[0][0]) + '</b> con ' + fmt1(mot[0][1]) + ' h (' + fmtPct(mot[0][1] / (hT || 1)) + ' del tiempo detenido).</p>' : '') +
      '<p><b>Bloqueadas</b> ' + fmt1(hBl) + ' h (insumos, repuestos, averías, terceros) · <b>Interrumpidas por el dueño</b> ' + fmt1(hIn) + ' h.</p>' +
      '<p>Mientras tanto, el operario asignado estuvo <b>en otras OT</b> ' + fmt1(hOtra) + ' h. Sin registro: ' + fmt1(hSin) + ' h. Una OT parada no implica un operario parado: eso se ve en «Jornada de cada operario».</p>' +
      '<p class="faint">Se cuentan las horas de turno del operario asignado desde la fecha programada de la OT. Un mismo período puede contar como parada para varias OT abiertas del mismo operario.</p>'
    ) : vacio('Sin OT con turnos en el período');
  },
  jornadas(F, r) {
    const box = $('#tablaJor');
    if (!box) return;
    const filas = JornadaUI.resumenOperarios(App.M, F, r);
    if (!filas.length) { box.innerHTML = vacio('Sin jornadas declaradas en el período'); return; }
    const pct = x => x.decl ? fmtPct(Math.min(1, (x.reg + x.just) / x.decl)) : '–';
    box.innerHTML = '<table class="tabla"><thead><tr><th>Operario</th><th class="n">Días</th><th class="n">Turno declarado</th><th class="n">Registrado</th><th class="n">Justificado</th><th class="n">Por validar</th><th class="n">Sin justificar</th><th class="n">Cubierto</th><th class="n">Extra aprobada</th><th class="n">Extra pendiente</th></tr></thead><tbody>' +
      filas.map(x => '<tr><td>' + esc(x.operario) + '</td><td class="n num">' + x.dias + '</td><td class="n num">' + fmt1(x.decl) + ' h</td><td class="n num">' + fmt1(x.reg) + ' h</td><td class="n num">' + fmt1(x.just) + ' h</td><td class="n num">' + (x.pend ? fmt1(x.pend) + ' h' : '–') + '</td><td class="n num' + (x.sin >= 0.5 ? ' txt-mal' : '') + '">' + (x.sin ? fmt1(x.sin) + ' h' : '–') + '</td><td class="n num"><b>' + pct(x) + '</b></td><td class="n num">' + (x.extraA ? fmt1(x.extraA) + ' h' : '–') + '</td><td class="n num' + (x.extraP ? ' txt-warn' : '') + '">' + (x.extraP ? fmt1(x.extraP) + ' h' : '–') + '</td></tr>').join('') +
      '</tbody></table><p class="nota">Cubierto = (registrado + justificado aprobado) ÷ turno declarado. «Sin justificar» suma los huecos de 10 min o más dentro del turno, incluidos los rechazados. El tiempo fuera del turno es extra y no entra en estos porcentajes.</p>';
  },
  mantenimiento() {
    const M = App.M;
    const T = Graficos.T();
    const conf = new Map(M.mantenimiento.map(x => [x.maquina, x]));
    const maquinas = (M.competencias.maquinas.length ? M.competencias.maquinas : M.form.maquinas).filter(m => Datos.clave(m) !== 'ninguna');
    const hoy = hoy0();
    const filas = maquinas.map(m => {
      const c = conf.get(m) || { limite: 0, ultimo: null, icono: '' };
      const horas = M.registros.filter(x => x.maquina === m && (!c.ultimo || (x.fecha && x.fecha >= c.ultimo))).reduce((s, x) => s + x.maqH, 0);
      const pct = c.limite ? horas / c.limite : null;
      return { m, c, horas, pct };
    }).sort((a, b) => (b.pct == null ? -1 : b.pct) - (a.pct == null ? -1 : a.pct) || b.horas - a.horas);
    const color = p => p == null ? T.motivo.Otro : p >= 0.9 ? '#dc3c3d' : p >= 0.7 ? '#dd9c12' : '#1fae8c';
    $('#mantGrid').innerHTML = filas.map((f, i) => {
      const est = f.pct == null ? '<span class="mt-sin">Sin límite definido</span>' : f.pct >= 1 ? '<span class="mt-mal">Vencido por ' + fmt0(f.horas - f.c.limite) + ' h</span>' : '<span>Faltan <b class="num">' + fmt0(f.c.limite - f.horas) + ' h</b></span>';
      return '<div class="mant" style="--i:' + i + '"><div class="mant-h"><span class="mant-ico" style="color:' + color(f.pct) + '">' + Visual.icono(Visual.iconoDe(f.m, f.c.icono)) + '</span><b>' + esc(f.m) + '</b></div>' +
        '<div class="mant-velo" style="color:' + (f.pct == null ? 'var(--faint)' : 'var(--text)') + '">' + Visual.velocimetro(f.pct, color(f.pct)) + '</div>' +
        '<div class="mant-d">' + (f.pct == null ? '' : '<b class="mant-pct num" style="color:' + color(f.pct) + '">' + fmt0(f.pct * 100) + ' %</b>') + '<span class="num">' + fmt0(f.horas) + (f.c.limite ? ' / ' + fmt0(f.c.limite) : '') + ' h</span>' + est + '</div>' +
        '<small class="faint">' + (f.c.ultimo ? 'Último mant.: ' + fmtFC(f.c.ultimo) + ' (' + Math.round((hoy - f.c.ultimo) / DIA) + ' d)' : 'Sin mantenimiento registrado') + '</small></div>';
    }).join('') + (puede('catalogo.editar') ? '<a class="mant-conf" href="#/admin">' + ICON.editar + 'Configurar límites e íconos en Admin › Catálogos</a>' : '');
    Visual.animar($('#mantGrid'));
  }
};

const Tabla = {
  crear(cont, def) {
    const st = { q: '', orden: def.orden || null, dir: def.dir || -1, pag: 0, por: 25 };
    const dibujar = () => {
      const q = Datos.clave(st.q);
      let filas = def.filas();
      if (q) filas = filas.filter(f => def.cols.some(c => Datos.clave(c.txt ? c.txt(f) : f[c.k]).includes(q)));
      if (st.orden) {
        const col = def.cols.find(c => c.k === st.orden);
        const v = f => col && col.sort ? col.sort(f) : f[st.orden];
        filas = filas.slice().sort((a, b) => {
          const x = v(a); const y = v(b);
          if (x == null && y == null) return 0;
          if (x == null) return 1;
          if (y == null) return -1;
          return (x > y ? 1 : x < y ? -1 : 0) * st.dir;
        });
      }
      const pags = Math.max(1, Math.ceil(filas.length / st.por));
      st.pag = Math.min(st.pag, pags - 1);
      const vis = filas.slice(st.pag * st.por, (st.pag + 1) * st.por);
      $('.tb-cuerpo', cont).innerHTML = vis.length ? '<table class="tabla"><thead><tr>' + def.cols.map(c => '<th data-k="' + c.k + '" class="' + (c.num ? 'r ' : '') + (st.orden === c.k ? 'ord' : '') + '">' + esc(c.t) + (st.orden === c.k ? (st.dir > 0 ? ' ↑' : ' ↓') : '') + '</th>').join('') + '</tr></thead><tbody>' +
        vis.map((f, i) => '<tr data-ot="' + esc(f.ot || f.id || '') + '" style="--i:' + i + '">' + def.cols.map(c => '<td class="' + (c.num ? 'r num ' : '') + (c.cls || '') + '">' + (c.html ? c.html(f) : esc(c.txt ? c.txt(f) : f[c.k])) + '</td>').join('') + '</tr>').join('') + '</tbody></table>' : vacio();
      $('.tb-pie', cont).innerHTML = '<span>' + filas.length + ' registros</span>' + (pags > 1 ? '<span class="pag"><button class="btn sm" data-p="-1"' + (st.pag === 0 ? ' disabled' : '') + '>‹</button><b>' + (st.pag + 1) + ' / ' + pags + '</b><button class="btn sm" data-p="1"' + (st.pag >= pags - 1 ? ' disabled' : '') + '>›</button></span>' : '');
      $$('th', cont).forEach(th => th.onclick = () => { if (st.orden === th.dataset.k) st.dir *= -1; else { st.orden = th.dataset.k; st.dir = 1; } dibujar(); });
      $$('tbody tr', cont).forEach(tr => tr.onclick = () => { if (tr.dataset.ot) Drawer.ot(tr.dataset.ot); });
      $$('.tb-pie [data-p]', cont).forEach(b => b.onclick = () => { st.pag += Number(b.dataset.p); dibujar(); });
    };
    cont.innerHTML = '<div class="tb-barra"><label class="buscar">' + ICON.buscar + '<input type="search" placeholder="Buscar en ' + esc(def.nombre) + '…" aria-label="Buscar"></label></div><div class="tb-cuerpo"></div><div class="tb-pie"></div>';
    const inp = $('input', cont);
    let tmr = 0;
    inp.oninput = () => { clearTimeout(tmr); tmr = setTimeout(() => { st.q = inp.value; st.pag = 0; dibujar(); }, 160); };
    return { dibujar };
  }
};

const VRegistros = {
  tab: 'ots',
  tablas: {},
  montar() {
    const tabs = [['ots', 'Órdenes de trabajo'], ['regs', 'Registro diario'], ['cierres', 'Trabajos realizados']];
    $('#app').innerHTML = '<section class="card" style="--i:0"><div class="tabs" id="tabsReg"><span class="seg-pill"></span>' +
      tabs.map(([k, t]) => '<button data-t="' + k + '" class="' + (this.tab === k ? 'on' : '') + '">' + t + '<small id="n-' + k + '"></small></button>').join('') +
      '</div><div id="tbReg"></div></section>';
    $$('#tabsReg button').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.montar(); this.actualizar(); });
    const M = App.M;
    const F = () => Filtros.estado;
    const defs = {
      ots: {
        nombre: 'OT', orden: 'fecha', dir: -1,
        filas: () => Datos.filtrarOTs(M, F(), rangoActual()),
        cols: [
          { k: 'fecha', t: 'Fecha', txt: f => fmtFC(f.fecha), sort: f => f.fecha ? f.fecha.getTime() : null, cls: 'nw' },
          { k: 'id', t: 'N° OT', html: f => '<b class="num">' + esc(f.sinId ? 'Sin N°' : f.id) + '</b>', txt: f => f.id, cls: 'nw' },
          { k: 'desc', t: 'Descripción', cls: 'desc' },
          { k: 'grupo', t: 'Origen', txt: f => Datos.GRUPO_CORTO[f.grupo] || f.grupo },
          { k: 'sector', t: 'Sector' }, { k: 'equipo', t: 'Máquina/Equipo' }, { k: 'tipo', t: 'Tipo' },
          { k: 'operario', t: 'Operario' },
          { k: 'criticidad', t: 'Criticidad', html: f => chipCrit(f.criticidad), sort: f => Datos.CRITICIDADES.indexOf(f.criticidad) },
          { k: 'estado', t: 'Estado', html: f => chipEstado(f.estado) },
          { k: 'hh', t: 'H-h', num: true, txt: f => f.hh ? fmt1(f.hh) : '–' }
        ]
      },
      regs: {
        nombre: 'el registro diario', orden: 'fecha', dir: -1,
        filas: () => Datos.filtrarRegistros(M, F(), rangoActual()),
        cols: [
          { k: 'fecha', t: 'Fecha', txt: f => fmtFC(f.fecha), sort: f => f.fecha ? f.fecha.getTime() + (f.ini || 0) * 60000 : null, cls: 'nw' },
          { k: 'ot', t: 'N° OT', html: f => '<b class="num">' + esc(f.ot) + '</b>', cls: 'nw' },
          { k: 'operario', t: 'Operario' }, { k: 'maquina', t: 'Máquina usada' }, { k: 'equipo', t: 'Equipo' },
          { k: 'ini', t: 'Inicio', txt: f => fmtHora(f.ini), cls: 'num' }, { k: 'fin', t: 'Parada', txt: f => fmtHora(f.fin), cls: 'num' },
          { k: 'horas', t: 'Horas', num: true, txt: f => fmt1(f.horas) },
          { k: 'avance', t: 'Avance', cls: 'desc' },
          { k: 'motivo', t: 'Motivo parada', html: f => chip(f.motivo || '–', Graficos.T().motivo[f.tipoMotivo] || Graficos.T().motivo.Otro) }
        ]
      },
      cierres: {
        nombre: 'trabajos realizados', orden: 'fin', dir: -1,
        filas: () => Datos.filtrarCierres(M, F(), rangoActual(), Datos.filtrarOTs(M, F(), null)),
        cols: [
          { k: 'fin', t: 'Fin', txt: f => fmtFC(f.fin), sort: f => f.fin ? f.fin.getTime() : null, cls: 'nw' },
          { k: 'ot', t: 'N° OT', html: f => '<b class="num">' + esc(f.ot) + '</b>', cls: 'nw' },
          { k: 'operario', t: 'Operario' }, { k: 'puesto', t: 'Puesto' },
          { k: 'desc', t: 'Trabajo realizado', cls: 'desc' },
          { k: 'material', t: 'Materiales' }, { k: 'cant', t: 'Cant.', num: true, txt: f => f.cant ? fmt0(f.cant) : '–' },
          { k: 'horas', t: 'Tiempo total', num: true, txt: f => fmt1(f.horas) + ' h' }
        ]
      }
    };
    this.tablas[this.tab] = Tabla.crear($('#tbReg'), defs[this.tab]);
    this.defs = defs;
    requestAnimationFrame(() => this.pildora());
  },
  pildora() {
    const seg = $('#tabsReg');
    if (!seg) return;
    const on = $('button.on', seg);
    const p = $('.seg-pill', seg);
    p.style.left = on.offsetLeft + 'px';
    p.style.width = on.offsetWidth + 'px';
    p.style.top = on.offsetTop + 'px';
    p.style.height = on.offsetHeight + 'px';
    p.style.bottom = 'auto';
  },
  actualizar() {
    ['ots', 'regs', 'cierres'].forEach(k => { const n = $('#n-' + k); if (n) n.textContent = this.defs[k].filas().length; });
    this.tablas[this.tab].dibujar();
    this.pildora();
  }
};

const Drawer = {
  abrir(html) {
    const d = $('#drawer');
    $('.drawer-panel', d).innerHTML = '<button class="btn ghost icon cerrar" data-cerrar aria-label="Cerrar">' + ICON.cerrar + '</button>' + html;
    d.setAttribute('aria-hidden', 'false');
    d.classList.add('on');
    $$('[data-cerrar]', d).forEach(b => b.onclick = () => this.cerrar());
    Graficos.animarAnillos(d);
  },
  cerrar() {
    const d = $('#drawer');
    d.classList.remove('on');
    d.setAttribute('aria-hidden', 'true');
  },
  ot(id) {
    const M = App.M;
    const o = M.ots.find(x => x.id === id);
    const regs = M.registros.filter(r => r.ot === id).sort((a, b) => (a.fecha || 0) - (b.fecha || 0) || (a.ini || 0) - (b.ini || 0));
    const cierres = M.cierres.filter(k => k.ot === id);
    const T = Graficos.T();
    const campo = (t, v) => v ? '<div class="campo"><span>' + t + '</span><b>' + esc(v) + '</b></div>' : '';
    const hh = regs.reduce((s, r) => s + r.horas, 0);
    const btns = [];
    if (o && puede('ot.crear')) btns.push('<button class="btn sm" id="drEditar">' + ICON.editar + 'Editar</button>');
    if (o && puede('ot.crear') && o.abierta && !o.sinId) btns.push('<button class="btn sm" id="drReasignar">' + ICON.flecha + 'Reasignar</button>');
    if (o && puede('ot.cerrar') && o.abierta && !o.sinId) btns.push('<button class="btn sm' + (o.pendienteCierre ? ' pri' : '') + '" id="drCerrar">' + ICON.ok + 'Cerrar OT</button>');
    if (o && !o.sinId && puede('ot.crear', 'ot.cerrar', 'informe.generar')) btns.push('<button class="btn sm" id="drOrden">' + ICON.doc + 'Orden para operarios</button>');
    if (o && !o.sinId && puede('informe.generar')) btns.push('<button class="btn sm" id="drInfOT">' + ICON.doc + 'Informe de la OT</button>');
    const editar = btns.length ? '<div class="dr-acc">' + btns.join('') + '</div>' : '';
    let html = editar + '<header class="dr-h"><span class="dr-grupo" style="--c:' + Graficos.colorGrupo(o ? o.grupo : 'Agro', T) + '">' + esc(o ? (Datos.GRUPO_CORTO[o.grupo] || o.grupo) : 'Sin maestro') + '</span>' +
      '<h2 class="num">' + esc(o && o.sinId ? 'Pre-OT (sin código)' : id) + '</h2>' +
      (o ? '<p>' + esc(o.desc) + '</p><div class="dr-chips">' + chipEstado(o.estado) + chipCierre(o) + chipCrit(o.criticidad) + chip(o.tipo || '–', Graficos.colorTipo(o.tipo, T)) + '</div>' : '<p class="txt-mal">Esta OT tiene registros pero no figura en la hoja «O.T. Taller de YB».</p>') + '</header>';
    if (o) {
      if (o.finTrabajo) html += '<p class="pz-listo">«Trabajo Finalizado» el ' + fmtFC(o.finTrabajo) + ' ' + fmtHora(o.finTrabajo.getHours() * 60 + o.finTrabajo.getMinutes()) + (o.finPor ? ' por ' + esc(o.finPor) : '') + (o.abierta ? ': falta que el encargado cierre la OT.' : '.') + '</p>';
      html += '<div class="campos">' + campo('Fecha programada', fmtFC(o.fecha)) + campo('Sector', o.sector) + campo('Máquina/Equipo', o.equipo) + campo('Pieza', o.pieza) +
        campo('Operario', o.operario) + campo('Puesto', o.puesto) + campo('Equipo de trabajo', o.equipoTrabajo !== 'Ninguno' ? o.equipoTrabajo : '') + campo('Lugar', o.lugar) + campo('OT mant. asociada', o.otMant) + campo('Fecha requerida', o.fechaReq ? fmtFC(o.fechaReq) : '') + '</div>';
      if (o.horasEst != null) {
        const pct = o.horasEst > 0 ? o.hh / o.horasEst : 0;
        html += '<div class="est"><div class="est-h"><span>Estimado vs real</span><b class="num">' + fmt1(o.hh) + ' / ' + fmt1(o.horasEst) + ' h</b></div><div class="est-barra"><i class="' + (pct > 1 ? 'mal' : pct > 0.85 ? 'warn' : '') + '" style="width:' + Math.min(100, pct * 100).toFixed(0) + '%"></i></div><small class="muted">' + (pct > 1 ? 'Excedido en ' + fmt1(o.hh - o.horasEst) + ' h (' + fmtPct(pct - 1) + ')' : 'Consumido ' + fmtPct(pct)) + '</small></div>';
      }
    }
    if (o && o.pasos && o.pasos.length) {
      const nT = o.pasos.filter(x => x.estado === 'Terminado').length;
      html += '<h4>Pasos <small class="muted">' + nT + ' de ' + o.pasos.length + ' terminados</small></h4>' + (nT === o.pasos.length && o.abierta ? '<p class="pz-listo">Todos los pasos están terminados: la OT queda lista para que el encargado la cierre.</p>' : '') + PasosUI.panel(o, '', Sesion.p ? Sesion.p.operario : '');
    }
    html += Bloqueos.seccionDrawer(o);
    html += DiasOT.seccionDrawer(o);
    html += '<div class="dr-res"><div><b class="num">' + fmt1(hh) + '</b><span>horas-hombre</span></div><div><b class="num">' + regs.length + '</b><span>tramos</span></div><div><b class="num">' +
      (regs.length ? Math.max(1, Math.round(((regs[regs.length - 1].fecha || 0) - (regs[0].fecha || 0)) / DIA) + 1) : 0) + '</b><span>días con avance</span></div></div>';
    if (regs.length && puede('ver.registros')) {
      html += '<h4>Avance diario</h4><ol class="timeline">' + regs.map((r, i) => '<li style="--i:' + i + '"><i style="background:' + (T.motivo[r.tipoMotivo] || T.motivo.Otro) + '"></i><div><div class="tl-h"><b>' + fmtFC(r.fecha) + '</b><span class="num">' + fmtHora(r.ini) + '–' + fmtHora(r.fin) + ' · ' + fmt1(r.horas) + ' h</span></div>' +
        '<p>' + (r.tarea ? '<b class="tl-paso">' + esc(r.tarea) + '</b> ' : '') + esc(r.avance || '–') + '</p><small>' + esc([r.operario, r.maquina, r.lugar].filter(Boolean).join(' · ')) + (r.asignado && r.operario && r.asignado !== r.operario ? ' · <b>asignado a ' + esc(r.asignado) + '</b>' : '') + ' · <em>' + esc(r.motivo) + '</em></small></div></li>').join('') + '</ol>';
    }
    if (cierres.length && puede('ver.registros')) {
      html += '<h4>Cierre</h4>' + cierres.map(k => '<div class="cierre"><p>' + esc(k.desc || '–') + '</p><div class="campos">' + campo('Operario', k.operario) + campo('Materiales', k.material) + campo('Cantidad', k.cant ? String(k.cant) : '') +
        campo('Inicio', k.ini ? fmtFC(k.ini) + ' ' + fmtHora(k.ini.getHours() * 60 + k.ini.getMinutes()) : '') + campo('Fin', k.fin ? fmtFC(k.fin) + ' ' + fmtHora(k.fin.getHours() * 60 + k.fin.getMinutes()) : '') + campo('Tiempo total', fmt1(k.horas) + ' h') + '</div></div>').join('');
    }
    if (o && o.materiales && o.materiales.length) html += '<h4>Materiales consumidos</h4><ul class="mat-ver">' + o.materiales.map(m => '<li><span>' + esc(m.material) + '</span><b class="num">' + fmtNum(m.cantidad) + ' ' + esc(m.unidad) + '</b></li>').join('') + '</ul>';
    this.abrir(html);
    const b = $('#drEditar');
    if (b) b.onclick = () => { this.cerrar(); EditorOT.abrir(o); };
    const ra = $('#drReasignar');
    if (ra) ra.onclick = () => { this.cerrar(); EditorOT.abrir(null, { reasignaDe: o }); };
    const ci = $('#drCerrar');
    if (ci) ci.onclick = () => { this.cerrar(); VTrabajo.cerrarPend = o.id; if (App.vista === 'trabajo') { VTrabajo.formCierre(o.id); VTrabajo.cerrarPend = null; $('#fCierre').scrollIntoView({ behavior: 'smooth' }); } else location.hash = '#/trabajo'; };
    const od = $('#drOrden');
    if (od) od.onclick = () => DocOT.orden(o);
    const io = $('#drInfOT');
    if (io) io.onclick = () => DocOT.informe(o);
    Bloqueos.enlazarDrawer(o);
    DiasOT.enlazarDrawer(o);
  }
};

const Modal = {
  abrir(html, cls) {
    const m = $('#modal');
    const p = $('.modal-panel', m);
    p.className = 'modal-panel ' + (cls || '');
    p.innerHTML = '<button class="btn ghost icon cerrar" data-cerrar aria-label="Cerrar">' + ICON.cerrar + '</button>' + html;
    m.classList.add('on');
    m.setAttribute('aria-hidden', 'false');
    $$('[data-cerrar]', m).forEach(b => b.onclick = () => { if (!p.classList.contains('bloqueado')) this.cerrar(); });
    return p;
  },
  cerrar() {
    const m = $('#modal');
    m.classList.remove('on');
    m.setAttribute('aria-hidden', 'true');
  }
};

const Calidad = {
  pendientes() { return App.M.calidad.filter(x => !App.M.omitidos.has(Datos.claveCalidad(x))); },
  omitidas() { return App.M.calidad.filter(x => App.M.omitidos.has(Datos.claveCalidad(x))); },
  otDe(x) {
    const j = x.cab.findIndex(h => /^n.?\s*ot/i.test(String(h).trim()));
    const id = j >= 0 ? String(x.valores[j] || '').trim().toUpperCase() : '';
    return id && App.M.ots.some(o => o.id === id) ? id : '';
  },
  lista() {
    const q = this.pendientes();
    const om = this.omitidas();
    const edita = puede('catalogo.editar');
    const item = (x, i, omit) => {
      const k = Datos.claveCalidad(x);
      const info = omit ? App.M.omitidos.get(k) : null;
      return '<li class="cq-item' + (omit ? ' omit' : '') + '"><span class="num">Fila ' + x.fila + '</span><div class="cq-txt">' + esc(x.problema) +
        (info ? '<small>Dado por alto por ' + esc(info.usuario) + (info.fecha ? ' · ' + esc(info.fecha) : '') + ': ' + esc(info.motivo) + '</small>' : '') + '</div>' +
        '<div class="cq-acc"><button class="btn sm" data-cq="ver" data-i="' + i + '" data-o="' + (omit ? 1 : 0) + '">' + (edita ? ICON.editar + 'Ver y corregir' : ICON.ojo + 'Ver registro') + '</button>' +
        (edita ? (omit ? '<button class="btn sm ghost" data-cq="rest" data-i="' + i + '" data-o="1">Restaurar</button>' : '<button class="btn sm ghost" data-cq="omit" data-i="' + i + '" data-o="0">Dar por alto</button>') : '') + '</div></li>';
    };
    const grupo = (arr, omit) => {
      const porHoja = {};
      arr.forEach((x, i) => { (porHoja[x.hoja] = porHoja[x.hoja] || []).push([x, i]); });
      return Object.keys(porHoja).map(h => '<h4>' + esc(h) + ' <small>(' + porHoja[h].length + ')</small></h4><ul class="calidad">' + porHoja[h].map(z => item(z[0], z[1], omit)).join('') + '</ul>').join('');
    };
    const p = Modal.abrir('<h2>Calidad de datos</h2><p class="muted">Detectado automáticamente al leer la planilla. El tablero corrige errores de tipeo (Derscarga, Talle Cevil, Mantenimietno, Paso termiando) sin modificar la planilla. Abrí cada observación para ver el registro, corregirlo en la planilla o darlo por alto.</p>' +
      (q.length ? grupo(q, false) : '<p>Sin observaciones pendientes.</p>') +
      (om.length ? '<details class="cq-omit"><summary>Dadas por alto (' + om.length + ')</summary>' + grupo(om, true) + '</details>' : ''));
    $$('[data-cq]', p).forEach(b => b.onclick = () => {
      const x = (b.dataset.o === '1' ? om : q)[Number(b.dataset.i)];
      if (b.dataset.cq === 'ver') this.ver(x);
      else if (b.dataset.cq === 'omit') this.omitir(x);
      else this.restaurar(x, b);
    });
  },
  async enviar(accion, datos, btn, msj) {
    btn.disabled = true;
    btn.classList.add('cargando');
    try {
      const r = await api(accion, datos);
      toast(msj(r), 'ok', 3000);
      await cargar(true, true);
      this.lista();
    } catch (er) {
      if (er.auth === false) return salir(er.message);
      toast(er.message, 'bad', 7000);
    } finally {
      btn.disabled = false;
      btn.classList.remove('cargando');
    }
  },
  claves(x) {
    const p = Datos.clave(x.problema);
    if (/^otdemantenimiento/.test(p)) return /otmant/;
    if (/^tramode|^horadeinicio/.test(p)) return /^hora/;
    if (/^fecha/.test(p)) return /^fecha$/;
    if (/^tipodetrabajo/.test(p)) return /^tipodetrabajo/;
    if (/noexisteenelmaestro|repetido|sinnde?ot|sinnot/.test(p)) return /^n.?ot$|^not$/;
    return null;
  },
  ver(x) {
    const edita = puede('catalogo.editar');
    const foco = this.claves(x);
    const n = Math.max(x.cab.length, x.valores.length);
    const ot = this.otDe(x);
    let campos = '';
    for (let j = 0; j < n; j++) {
      const h = String(x.cab[j] || 'Columna ' + (j + 1)).trim();
      const v = String(x.valores[j] == null ? '' : x.valores[j]);
      campos += '<label class="campo-f' + (foco && foco.test(Datos.clave(h)) ? ' cq-foco' : '') + '"><span>' + esc(h) + '</span>' + (edita ? (v.length > 60 ? '<textarea rows="2" data-col="' + j + '">' + esc(v) + '</textarea>' : '<input data-col="' + j + '" value="' + esc(v) + '">') : '<div class="cq-val">' + (esc(v) || '–') + '</div>') + '</label>';
    }
    const p = Modal.abrir('<h2>' + esc(x.hoja) + ' · fila ' + x.fila + '</h2><p class="cq-prob">' + esc(x.problema) + '</p>' +
      (edita ? '<p class="muted">Corregí solo lo necesario. Fechas como dd/mm/aaaa y horas como hh:mm. Se guarda en la planilla y queda en la auditoría.</p>' : '') +
      '<form id="fCq" class="form" novalidate>' + campos +
      '<div class="acciones ancho"><button type="button" class="btn ghost" id="cqVolver">Volver</button>' + (ot ? '<button type="button" class="btn ghost" id="cqOT">' + ICON.ojo + 'Abrir OT ' + esc(ot) + '</button>' : '') +
      (edita ? '<button type="button" class="btn ghost" id="cqOmit">Dar por alto</button><button class="btn pri" id="cqOk">' + ICON.ok + 'Guardar corrección</button>' : '') + '</div></form>');
    $('#cqVolver', p).onclick = () => this.lista();
    const f1 = $('.cq-foco', p);
    if (f1) { f1.scrollIntoView({ block: 'center' }); const el = $('[data-col]', f1); if (el) el.focus({ preventScroll: true }); }
    if ($('#cqOT', p)) $('#cqOT', p).onclick = () => { Modal.cerrar(); Drawer.ot(ot); };
    if (!edita) return;
    $('#cqOmit', p).onclick = () => this.omitir(x);
    $('#fCq', p).onsubmit = e => {
      e.preventDefault();
      const cambios = $$('[data-col]', p).map(el => ({ col: Number(el.dataset.col), valor: el.value.trim() })).filter(c => c.valor !== String(x.valores[c.col] == null ? '' : x.valores[c.col]).trim());
      if (!cambios.length) return toast('No hay cambios para guardar', 'warn', 2500);
      this.enviar('filaCorregir', { hoja: x.hoja, fila: x.fila, firma: x.firma, cambios }, $('#cqOk', p), r => r.cambios ? 'Fila corregida (' + r.cambios + (r.cambios === 1 ? ' campo)' : ' campos)') : 'Sin cambios');
    };
  },
  omitir(x) {
    const p = Modal.abrir('<h2>Dar por alto</h2><p class="cq-prob">' + esc(x.hoja) + ' · fila ' + x.fila + ' · ' + esc(x.problema) + '</p><p class="muted">Deja de contarse como observación para todos los usuarios. Si la fila se modifica, la observación vuelve a aparecer.</p><form id="fOm" class="form" novalidate><label class="campo-f ancho"><span>Motivo</span><textarea id="omMot" rows="2" maxlength="300" required placeholder="Ej.: el tramo de 13 h es correcto, fue una jornada extendida"></textarea></label><div class="acciones ancho"><button type="button" class="btn ghost" id="omVolver">Volver</button><button class="btn pri" id="omOk">' + ICON.ok + 'Dar por alto</button></div></form>');
    $('#omVolver', p).onclick = () => this.lista();
    $('#fOm', p).onsubmit = e => {
      e.preventDefault();
      const motivo = $('#omMot', p).value.trim();
      if (!motivo) return toast('Indicá el motivo', 'warn', 2500);
      this.enviar('calidadOmitir', { clave: Datos.claveCalidad(x), hoja: x.hoja, fila: x.fila, problema: x.problema, motivo }, $('#omOk', p), () => 'Observación dada por alto');
    };
  },
  restaurar(x, btn) {
    this.enviar('calidadOmitir', { clave: Datos.claveCalidad(x), quitar: true }, btn, () => 'Observación restaurada');
  }
};

function mostrarCalidad() { Calidad.lista(); }
