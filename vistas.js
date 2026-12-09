'use strict';

const App = { M: null, vista: 'resumen' };

const chip = (txt, col, cls) => '<span class="chip ' + (cls || '') + '"><i style="background:' + col + '"></i>' + esc(txt) + '</span>';
const chipEstado = e => chip(e || '–', Graficos.T().estado[e] || '#8e8e93', 'estado');
const chipCrit = c => chip(c || '–', Graficos.T().criticidad[c] || '#8e8e93', 'crit');
const tarjeta = (i, cls, titulo, sub, cuerpo, extra) =>
  '<section class="card ' + (cls || '') + '" style="--i:' + i + '"><header class="card-h"><div><h3>' + titulo + '</h3>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (extra || '') + '</header>' + cuerpo + '</section>';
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
        '<div class="seg seg-t" id="segTiempo" aria-label="Período"><span class="seg-pill"></span>' + segT + '</div>' +
        '<div class="rango ' + (F.preset === 'rango' ? 'on' : '') + '"><input type="date" id="fDesde" value="' + esc(F.desde) + '" aria-label="Desde"><span>–</span><input type="date" id="fHasta" value="' + esc(F.hasta) + '" aria-label="Hasta"></div>' +
        '<button class="btn sm ' + (nDims ? 'activo' : '') + '" id="btnMas" aria-expanded="' + this.abierto + '">' + ICON.filtro + 'Filtros' + (nDims ? '<b>' + nDims + '</b>' : '') + '</button>' +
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
      if (!on) { p.style.opacity = 0; return; }
      p.style.opacity = 1;
      p.style.left = on.offsetLeft + 'px';
      p.style.width = on.offsetWidth + 'px';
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

const VResumen = {
  montar() {
    $('#app').innerHTML =
      '<div class="kpis" id="kpis"></div>' +
      '<div class="grid g-anillo">' +
        tarjeta(1, 'hud', 'Cumplimiento', 'OT entregadas sobre OT programadas en el período', '<div class="anillo-wrap" id="anillo"></div>') +
        tarjeta(2, 'span2', 'Tendencia de OT', '<span id="tendSub"></span>', lienzo('cTend', 260)) +
      '</div>' +
      '<div class="grid g2">' +
        tarjeta(3, '', 'Tipo de trabajo por origen', 'Cantidad de OT · columna D (Solicitante)', lienzo('cTipo', 250)) +
        tarjeta(4, '', 'OT por sector', 'Hacé clic en una barra para filtrar', lienzo('cSector', 250)) +
      '</div>' +
      '<div class="grid g2">' +
        tarjeta(5, '', 'Concentración de horas-hombre', 'Las 8 OT con más horas registradas · % del total', lienzo('cTop', 280)) +
        tarjeta(6, '', 'Backlog abierto', 'Estado actual, ordenado por antigüedad', '<div class="lista" id="backlog"></div>') +
      '</div>';
  },
  actualizar() {
    const M = App.M;
    const F = Filtros.estado;
    const r = rangoActual();
    const ant = Filtros.anterior();
    const k = Datos.kpis(M, F, r);
    const kp = ant ? Datos.kpis(M, F, ant) : null;
    const T = Graficos.T();
    const tiles = [
      { t: 'OT del período', v: k.total, f: fmt0, s: k.entregadas + ' entregadas', d: deltaChip(k.total, kp && kp.total, 0, fmt0) },
      { t: 'Cumplimiento', v: k.cumplimiento, f: fmtPct, s: k.entregadas + ' de ' + k.total, d: deltaChip(k.cumplimiento, kp && kp.cumplimiento, 1, x => fmt0(x * 100) + ' pts'), c: 'acento' },
      { t: 'OT abiertas', v: k.abiertas, f: fmt0, s: k.criticasAbiertas ? '<b class="txt-mal">' + k.criticasAbiertas + ' de criticidad alta</b>' : 'Ninguna de criticidad alta', d: '<span class="delta neutro">estado actual</span>' },
      { t: 'Antigüedad del backlog', v: k.antiguedad, f: x => x == null ? '–' : fmt0(x) + ' d', s: k.antiguedadMax != null ? 'máx. ' + k.antiguedadMax + ' días' : 'Sin OT abiertas', d: '<span class="delta neutro">días desde fecha programada</span>' },
      { t: 'Horas-hombre', v: k.hh, f: x => fmt0(x) + ' h', s: k.tramos + ' tramos registrados', d: deltaChip(k.hh, kp && kp.hh, 0, x => fmt0(x) + ' h') },
      { t: 'Tramos cortados por incidencia', v: k.pctIncidencias, f: fmtPct, s: k.incidencias + ' de ' + k.tramos + ' tramos', d: deltaChip(k.pctIncidencias, kp && kp.pctIncidencias, -1, x => fmt0(x * 100) + ' pts') }
    ];
    const cont = $('#kpis');
    if (!cont.children.length) {
      cont.innerHTML = tiles.map((x, i) => '<div class="kpi ' + (x.c || '') + '" style="--i:' + i + '"><span class="kpi-t">' + x.t + '</span><b class="kpi-v num">–</b><span class="kpi-s"></span><span class="kpi-d"></span></div>').join('');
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
    $('#anillo').innerHTML = (ots.length ? Graficos.anillo(k.cumplimiento, T, { aria: 'Cumplimiento ' + fmtPct(k.cumplimiento) }) +
      '<div class="anillo-centro"><b class="num">' + fmtPct(k.cumplimiento) + '</b><span>' + k.entregadas + ' / ' + k.total + ' OT</span></div>' : vacio()) +
      '<div class="anillo-ley">' + porEstado.map(([e, n]) => '<button class="ley-b" data-estado="' + esc(e) + '">' + chipEstado(e) + '<b class="num">' + n + '</b></button>').join('') + '</div>';
    Graficos.animarAnillos($('#anillo'));
    $$('#anillo .ley-b').forEach(b => b.onclick = () => Filtros.alternar('estado', b.dataset.estado));

    const td = Datos.tendencia(M, F, r);
    $('#tendSub').textContent = 'Creadas (fecha programada) vs entregadas (fecha de cierre), por ' + td.escala;
    Graficos.render('tend', $('#cTend'), 'tendencia', td);

    const grupos = Datos.GRUPOS.filter(g => ots.some(o => o.grupo === g));
    const tipos = Array.from(Datos.sumaPor(ots, 'tipo').entries()).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const matriz = {};
    grupos.forEach(g => { matriz[g] = tipos.map(tp => ots.filter(o => o.grupo === g && o.tipo === tp).length); });
    Graficos.render('tipo', $('#cTipo'), 'apiladoTipoGrupo', { tipos, grupos, matriz, totales: tipos.map(tp => ots.filter(o => o.tipo === tp).length) });

    const sec = Array.from(Datos.sumaPor(ots, 'sector').entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const colSec = F.grupo !== '*' ? Graficos.colorGrupo(F.grupo, T) : T.serie[0];
    Graficos.render('sector', $('#cSector'), 'barrasH', {
      etiquetas: sec.map(x => x[0]), valores: sec.map(x => x[1]), color: colSec, serie: 'OT',
      etiqueta: i => fmt0(sec[i][1]), formatoTip: dp => fmt0(dp.parsed.x) + ' OT',
      onClick: v => Filtros.alternar('sector', v)
    });

    const regs = Datos.filtrarRegistros(M, F, r);
    const totH = regs.reduce((s, x) => s + x.horas, 0);
    const porOT = Array.from(Datos.sumaPor(regs, 'ot', x => x.horas).entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const otMap = new Map(M.ots.map(o => [o.id, o]));
    Graficos.render('top', $('#cTop'), 'barrasH', {
      etiquetas: porOT.map(x => x[0]), valores: porOT.map(x => x[1]),
      colores: porOT.map(x => { const o = otMap.get(x[0]); return Graficos.colorGrupo(o ? o.grupo : 'Otros', T); }),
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
        '<span class="fb-txt"><b>' + esc(o.sinId ? 'Sin N° de OT' : o.id) + req + '</b><small>' + esc(o.desc || '–') + '</small><small class="faint">' + esc([o.equipo, o.sector, o.operario].filter(Boolean).join(' · ')) + '</small></span>' +
        '<span class="fb-chips">' + chipCrit(o.criticidad) + chipEstado(o.estado) + '</span></button>';
    }).join('') : vacio('No hay OT abiertas con estos filtros');
    $$('#backlog .fila-b').forEach(b => b.onclick = () => Drawer.ot(b.dataset.ot));
  }
};

const VEquipo = {
  montar() {
    $('#app').innerHTML =
      '<div class="grid g2">' +
        tarjeta(0, '', 'Horas-hombre por operario', 'Suma de tramos del registro diario · clic para filtrar', lienzo('cOper', 280)) +
        tarjeta(1, '', 'Horas por máquina-herramienta', 'Uso registrado en el registro diario', lienzo('cMaq', 280)) +
      '</div>' +
      '<div class="grid g2">' +
        tarjeta(2, '', 'Motivos de parada', 'Por qué terminó cada tramo · cantidad y % de tramos', lienzo('cMot', 300) + '<div class="ley-motivos" id="leyMot"></div>') +
        tarjeta(3, '', 'Lectura de paradas', '', '<div id="lecturaMot" class="lectura"></div>') +
      '</div>' +
      tarjeta(4, 'hud', 'Competencias vs uso real', 'Color = nivel de competencia (0–5, hoja Operarios) · número = horas de uso en el período', '<div id="heat" class="heat-wrap"></div>');
  },
  actualizar() {
    const M = App.M;
    const F = Filtros.estado;
    const r = rangoActual();
    const T = Graficos.T();
    const regs = Datos.filtrarRegistros(M, F, r);
    const tot = regs.reduce((s, x) => s + x.horas, 0);

    const op = Array.from(Datos.sumaPor(regs, 'operario', x => x.horas).entries()).sort((a, b) => b[1] - a[1]);
    Graficos.render('oper', $('#cOper'), 'barrasH', {
      etiquetas: op.map(x => x[0]), valores: op.map(x => x[1]), color: T.serie[0], serie: 'Horas-hombre',
      etiqueta: i => fmt0(op[i][1]) + ' h · ' + fmtPct(tot ? op[i][1] / tot : 0), formatoTip: dp => fmtH(dp.parsed.x),
      onClick: v => Filtros.alternar('operario', v)
    });

    const mq = Array.from(Datos.sumaPor(regs, 'maquina', x => x.horas).entries()).sort((a, b) => b[1] - a[1]);
    Graficos.render('maq', $('#cMaq'), 'barrasH', {
      etiquetas: mq.map(x => x[0]), valores: mq.map(x => x[1]), color: T.serie[2], serie: 'Horas',
      etiqueta: i => fmt0(mq[i][1]) + ' h', formatoTip: dp => fmtH(dp.parsed.x)
    });

    const mot = Array.from(Datos.sumaPor(regs, 'motivo').entries()).sort((a, b) => b[1] - a[1]);
    const tipoDe = new Map(regs.map(x => [x.motivo, x.tipoMotivo]));
    const n = regs.length;
    let acum = 0;
    const acumulado = mot.map(x => (acum += x[1]) / (n || 1));
    Graficos.render('mot', $('#cMot'), 'barrasH', {
      etiquetas: mot.map(x => x[0]), valores: mot.map(x => x[1]), colores: mot.map(x => T.motivo[tipoDe.get(x[0])] || T.motivo.Otro),
      serie: 'Tramos', etiqueta: i => fmt0(mot[i][1]) + ' · ' + fmtPct(n ? mot[i][1] / n : 0),
      formatoTip: dp => fmt0(dp.parsed.x) + ' tramos',
      extraTip: dp => 'Tipo: ' + esc(tipoDe.get(mot[dp.dataIndex][0]) || '–') + '<br>Acumulado: ' + fmtPct(acumulado[dp.dataIndex])
    });
    const tiposMot = Array.from(new Set(mot.map(x => tipoDe.get(x[0])))).filter(Boolean);
    $('#leyMot').innerHTML = tiposMot.map(tp => chip(tp, T.motivo[tp] || T.motivo.Otro)).join('');

    const inc = regs.filter(x => x.tipoMotivo === 'Incidencia');
    const porMotInc = Array.from(Datos.sumaPor(inc, 'motivo').entries()).sort((a, b) => b[1] - a[1]);
    const porOpInc = Array.from(Datos.sumaPor(inc, 'operario').entries()).sort((a, b) => b[1] - a[1]);
    $('#lecturaMot').innerHTML = n ? (
      '<div class="lect-num"><b class="num">' + fmtPct(inc.length / n) + '</b><span>de los tramos terminaron por una <b>incidencia</b> (' + inc.length + ' de ' + n + ')</span></div>' +
      (porMotInc.length ? '<p>Principal: <b>' + esc(porMotInc[0][0]) + '</b> con ' + porMotInc[0][1] + ' tramos (' + fmtPct(porMotInc[0][1] / inc.length) + ' de las incidencias).</p>' : '') +
      (porOpInc.length ? '<p>Operario más afectado: <b>' + esc(porOpInc[0][0]) + '</b> (' + porOpInc[0][1] + ' tramos).</p>' : '') +
      '<p class="nota">El motivo indica por qué terminó el tramo, no cuánto tiempo se perdió. Para medir horas perdidas habría que registrar la hora de reanudación.</p>'
    ) : vacio();

    const comp = M.competencias;
    if (!comp.operarios.length) { $('#heat').innerHTML = vacio(puede('ver.personal') ? 'No se encontró la matriz de competencias' : 'Disponible para usuarios con permiso para ver datos del personal'); return; }
    const uso = new Map();
    regs.forEach(x => { const kk = x.operario + '|' + x.maquina; uso.set(kk, (uso.get(kk) || 0) + x.horas); });
    const ops = comp.operarios.filter(o => o.nombre.toLowerCase() !== 'tercero' && (F.operario.length === 0 || F.operario.includes(o.nombre)));
    let html = '<div class="heat" style="--cols:' + comp.maquinas.length + '"><div class="hc h0"></div>' +
      comp.maquinas.map(m => '<div class="hc hm"><span>' + esc(m) + '</span></div>').join('');
    ops.forEach((o, ri) => {
      html += '<div class="hc ho">' + esc(o.nombre) + '</div>';
      comp.maquinas.forEach(m => {
        const nv = Math.max(0, Math.min(5, Math.round(o.niveles[m] || 0)));
        const h = uso.get(o.nombre + '|' + m) || 0;
        const riesgo = h > 0 && nv <= 2;
        html += '<div class="hc hv' + (riesgo ? ' riesgo' : '') + '" style="--i:' + ri + ';background:' + T.seq[nv] + ';color:' + T.seqTx[nv] + '" data-op="' + esc(o.nombre) + '" data-m="' + esc(m) + '" data-n="' + nv + '" data-h="' + h.toFixed(1) + '">' +
          (h > 0 ? '<b class="num">' + fmt0(h) + '</b>' : (nv ? '' : '<span class="faint">·</span>')) + '</div>';
      });
    });
    html += '</div><div class="heat-ley"><span>Competencia</span>' + [0, 1, 2, 3, 4, 5].map(i => '<i style="background:' + (i ? T.seq[i] : 'transparent') + '" class="' + (i ? '' : 'cero') + '">' + i + '</i>').join('') +
      '<span class="riesgo-ley"><i></i>Usa la máquina con competencia ≤ 2</span></div>';
    $('#heat').innerHTML = html;
    $$('#heat .hv').forEach(c => {
      c.onmouseenter = e => Tip.mostrar('<div class="tip-t">' + esc(c.dataset.op) + ' · ' + esc(c.dataset.m) + '</div><div class="tip-fila"><span>Competencia</span><b>' + c.dataset.n + ' / 5</b></div><div class="tip-fila"><span>Uso en el período</span><b>' + fmtH(Number(c.dataset.h)) + '</b></div>', e.clientX, e.clientY);
      c.onmousemove = e => Tip.mostrar($('#tip').innerHTML, e.clientX, e.clientY);
      c.onmouseleave = () => Tip.ocultar();
    });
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
    let html = '<header class="dr-h"><span class="dr-grupo" style="--c:' + Graficos.colorGrupo(o ? o.grupo : 'Otros', T) + '">' + esc(o ? (Datos.GRUPO_CORTO[o.grupo] || o.grupo) : 'Sin maestro') + '</span>' +
      '<h2 class="num">' + esc(o && o.sinId ? 'OT sin número' : id) + '</h2>' +
      (o ? '<p>' + esc(o.desc) + '</p><div class="dr-chips">' + chipEstado(o.estado) + chipCrit(o.criticidad) + chip(o.tipo || '–', Graficos.colorTipo(o.tipo, T)) + '</div>' : '<p class="txt-mal">Esta OT tiene registros pero no figura en la hoja «O.T. Taller de YB».</p>') + '</header>';
    if (o) {
      html += '<div class="campos">' + campo('Fecha programada', fmtFC(o.fecha)) + campo('Sector', o.sector) + campo('Máquina/Equipo', o.equipo) + campo('Pieza', o.pieza) +
        campo('Operario', o.operario) + campo('Puesto', o.puesto) + campo('Equipo de trabajo', o.equipoTrabajo !== 'Ninguno' ? o.equipoTrabajo : '') + campo('Lugar', o.lugar) + campo('OT mant. asociada', o.otMant) + campo('Fecha requerida', o.fechaReq ? fmtFC(o.fechaReq) : '') + '</div>';
      if (o.horasEst != null) {
        const pct = o.horasEst > 0 ? o.hh / o.horasEst : 0;
        html += '<div class="est"><div class="est-h"><span>Estimado vs real</span><b class="num">' + fmt1(o.hh) + ' / ' + fmt1(o.horasEst) + ' h</b></div><div class="est-barra"><i class="' + (pct > 1 ? 'mal' : pct > 0.85 ? 'warn' : '') + '" style="width:' + Math.min(100, pct * 100).toFixed(0) + '%"></i></div><small class="muted">' + (pct > 1 ? 'Excedido en ' + fmt1(o.hh - o.horasEst) + ' h (' + fmtPct(pct - 1) + ')' : 'Consumido ' + fmtPct(pct)) + '</small></div>';
      }
    }
    html += '<div class="dr-res"><div><b class="num">' + fmt1(hh) + '</b><span>horas-hombre</span></div><div><b class="num">' + regs.length + '</b><span>tramos</span></div><div><b class="num">' +
      (regs.length ? Math.max(1, Math.round(((regs[regs.length - 1].fecha || 0) - (regs[0].fecha || 0)) / DIA) + 1) : 0) + '</b><span>días con avance</span></div></div>';
    if (regs.length) {
      html += '<h4>Avance diario</h4><ol class="timeline">' + regs.map((r, i) => '<li style="--i:' + i + '"><i style="background:' + (T.motivo[r.tipoMotivo] || T.motivo.Otro) + '"></i><div><div class="tl-h"><b>' + fmtFC(r.fecha) + '</b><span class="num">' + fmtHora(r.ini) + '–' + fmtHora(r.fin) + ' · ' + fmt1(r.horas) + ' h</span></div>' +
        '<p>' + esc(r.avance || '–') + '</p><small>' + esc([r.operario, r.maquina, r.lugar].filter(Boolean).join(' · ')) + (r.asignado && r.operario && r.asignado !== r.operario ? ' · <b>asignado a ' + esc(r.asignado) + '</b>' : '') + ' · <em>' + esc(r.motivo) + '</em></small></div></li>').join('') + '</ol>';
    }
    if (cierres.length) {
      html += '<h4>Cierre</h4>' + cierres.map(k => '<div class="cierre"><p>' + esc(k.desc || '–') + '</p><div class="campos">' + campo('Operario', k.operario) + campo('Materiales', k.material) + campo('Cantidad', k.cant ? String(k.cant) : '') +
        campo('Inicio', k.ini ? fmtFC(k.ini) + ' ' + fmtHora(k.ini.getHours() * 60 + k.ini.getMinutes()) : '') + campo('Fin', k.fin ? fmtFC(k.fin) + ' ' + fmtHora(k.fin.getHours() * 60 + k.fin.getMinutes()) : '') + campo('Tiempo total', fmt1(k.horas) + ' h') + '</div></div>').join('');
    }
    this.abrir(html);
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
    $$('[data-cerrar]', m).forEach(b => b.onclick = () => this.cerrar());
    return p;
  },
  cerrar() {
    const m = $('#modal');
    m.classList.remove('on');
    m.setAttribute('aria-hidden', 'true');
  }
};

function mostrarCalidad() {
  const q = App.M.calidad;
  const porHoja = {};
  q.forEach(x => { (porHoja[x.hoja] = porHoja[x.hoja] || []).push(x); });
  Modal.abrir('<h2>Calidad de datos</h2><p class="muted">Detectado automáticamente al leer la planilla. El tablero corrige errores de tipeo (Derscarga, Talle Cevil, Mantenimietno, Paso termiando) sin modificar la planilla.</p>' +
    (q.length ? Object.keys(porHoja).map(h => '<h4>' + esc(h) + ' <small>(' + porHoja[h].length + ')</small></h4><ul class="calidad">' + porHoja[h].map(x => '<li><span class="num">Fila ' + x.fila + '</span>' + esc(x.problema) + '</li>').join('') + '</ul>').join('') : '<p>Sin observaciones.</p>'));
}
