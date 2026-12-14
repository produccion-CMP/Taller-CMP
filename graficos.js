'use strict';

const Graficos = (() => {
  let lienzoMedir = null;
  function anchoTexto(txt, fuente) {
    if (!lienzoMedir) lienzoMedir = document.createElement('canvas').getContext('2d');
    lienzoMedir.font = fuente || '600 11px "JetBrains Mono", ui-monospace, monospace';
    return lienzoMedir.measureText(String(txt || '')).width;
  }
  function margenEtiquetas(n, fmt, dentro) {
    let m = 0;
    for (let i = 0; i < n; i++) {
      const a = fmt ? String(fmt(i) || '') : '';
      const b = dentro ? String(dentro(i) || '') : '';
      m = Math.max(m, anchoTexto(b && a ? b + ' · ' + a : a || b));
    }
    return Math.ceil(m + 14);
  }
  function partirEtiqueta(s, max) {
    s = String(s || '');
    if (s.length <= max) return s;
    const pal = s.split(' ');
    const lineas = [];
    let act = '';
    pal.forEach(w => { if ((act + ' ' + w).trim().length > max && act) { lineas.push(act); act = w; } else act = (act + ' ' + w).trim(); });
    if (act) lineas.push(act);
    return lineas.slice(0, 3);
  }

  const TEMAS = {
    light: {
      serie: ['#4a8be6', '#ee7f45', '#1fae8c', '#dd9c12', '#7f6aea', '#de5f95'],
      texto: '#1c1c1e', muted: '#6e6e73', grilla: 'rgba(60,60,67,.08)', eje: '#d6d6dc', superficie: '#ffffff',
      tipBg: '#1c1c1e', tipTx: '#f5f5f7',
      seq: ['transparent', '#dbe8fb', '#b5d0f6', '#86b2ef', '#5592e6', '#2f6fcf'], seqTx: ['#6e6e73', '#1c1c1e', '#1c1c1e', '#1c1c1e', '#ffffff', '#ffffff'],
      estado: { 'Entregado': '#0aac23', 'En curso': '#4a8be6', 'Pendiente': '#fbb315', 'No entregado': '#dc3c3d' },
      criticidad: { 'Alta': '#dc3c3d', 'Media': '#fbb315', 'Baja': '#0aac23' },
      motivo: { 'Incidencia': '#dc3c3d', 'Laboral': '#8e8e93', 'Finalización': '#0aac23', 'Reinicio': '#4a8be6', 'Otro': '#c7c7cc' },
      relleno: 0.16
    },
    dark: {
      serie: ['#5a98ee', '#e0743c', '#25b490', '#c99419', '#9483f0', '#e270a2'],
      texto: '#e8f1ff', muted: '#8aa0bf', grilla: 'rgba(127,214,255,.07)', eje: 'rgba(127,214,255,.18)', superficie: '#111a2b',
      tipBg: '#0b1220', tipTx: '#e8f1ff',
      seq: ['transparent', '#1a2a44', '#1f3d66', '#2a5590', '#3a72bf', '#5a98ee'], seqTx: ['#8aa0bf', '#cfe0f7', '#e8f1ff', '#ffffff', '#ffffff', '#0b1220'],
      estado: { 'Entregado': '#0aac23', 'En curso': '#5a98ee', 'Pendiente': '#fbb315', 'No entregado': '#ff5a52' },
      criticidad: { 'Alta': '#ff5a52', 'Media': '#fbb315', 'Baja': '#0aac23' },
      motivo: { 'Incidencia': '#ff5a52', 'Laboral': '#6b7d99', 'Finalización': '#0aac23', 'Reinicio': '#5a98ee', 'Otro': '#3b4a63' },
      relleno: 0.22
    }
  };

  const COLOR_GRUPO = { 'Mantenimiento Industrial': 0, 'Mantenimiento Vehicular': 1, 'Agro': 4 };
  const COLOR_TIPO = { 'Fabricación': 0, 'Reparación': 1, 'Modificación': 2, 'Mecanizado': 3, 'Mantenimiento': 4 };

  const T = () => TEMAS[Tema.oscuro() ? 'dark' : 'light'];
  const alfa = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  };
  const colorGrupo = (g, t) => t.serie[COLOR_GRUPO[g] != null ? COLOR_GRUPO[g] : 5];
  const colorTipo = (k, t) => t.serie[COLOR_TIPO[k] != null ? COLOR_TIPO[k] : 5];

  const etiquetasPlugin = {
    id: 'etiquetas',
    afterDatasetsDraw(chart, args, opts) {
      if (!opts || !opts.fmt) return;
      const { ctx } = chart;
      const horizontal = chart.options.indexAxis === 'y';
      const ultimo = chart.data.datasets.length - 1;
      const metaUlt = chart.getDatasetMeta(ultimo);
      if (metaUlt.hidden) return;
      ctx.save();
      ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = opts.color;
      ctx.textBaseline = 'middle';
      metaUlt.data.forEach((el, i) => {
        let txt = opts.fmt(i, chart);
        if (horizontal && opts.dentro) {
          const d = String(opts.dentro(i) || '');
          const ancho = Math.abs(el.x - el.base);
          const w = ctx.measureText(d).width;
          if (d && w + 14 <= ancho) {
            ctx.save();
            ctx.fillStyle = opts.colorDentro || '#fff';
            ctx.textAlign = 'right';
            ctx.fillText(d, el.x - 7, el.y);
            ctx.restore();
          } else if (d) txt = txt ? d + ' · ' + txt : d;
        }
        if (!txt) return;
        if (horizontal) {
          ctx.textAlign = 'left';
          ctx.fillText(txt, el.x + 6, el.y);
        } else {
          ctx.textAlign = 'center';
          ctx.fillText(txt, el.x, el.y - 9);
        }
      });
      ctx.restore();
    }
  };

  const segmentosPlugin = {
    id: 'segmentos',
    afterDatasetsDraw(chart, args, opts) {
      if (!opts || !opts.color) return;
      const { ctx } = chart;
      ctx.save();
      ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = opts.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      chart.data.datasets.forEach((ds, i) => {
        const meta = chart.getDatasetMeta(i);
        if (meta.hidden) return;
        meta.data.forEach((el, j) => {
          const v = ds.data[j];
          if (!v) return;
          const ancho = Math.abs(el.x - el.base);
          const txt = opts.fmt ? opts.fmt(i, j, v, chart) : String(v);
          if (!txt) return;
          ctx.save();
          ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
          if (ancho < ctx.measureText(txt).width + 8) { ctx.restore(); return; }
          ctx.fillText(txt, el.base + (el.x - el.base) / 2, el.y);
          ctx.restore();
        });
      });
      ctx.restore();
    }
  };

  const todasPlugin = {
    id: 'etiquetasTodas',
    afterDatasetsDraw(chart, args, opts) {
      if (!opts || !opts.color) return;
      const { ctx } = chart;
      ctx.save();
      ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = opts.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      chart.data.datasets.forEach((ds, i) => {
        const meta = chart.getDatasetMeta(i);
        if (meta.hidden) return;
        meta.data.forEach((el, j) => {
          const v = ds.data[j];
          if (v == null || v < (opts.min || 0) || el.width < 10) return;
          ctx.fillText(String(v), el.x, el.y - 3);
        });
      });
      ctx.restore();
    }
  };

  const centroPlugin = {
    id: 'centro',
    afterDraw(chart, args, opts) {
      if (!opts || !opts.texto || chart.config.type !== 'doughnut') return;
      const a = chart.chartArea;
      const x = (a.left + a.right) / 2;
      const y = (a.top + a.bottom) / 2;
      const { ctx } = chart;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = opts.color;
      ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(opts.texto, x, y + 4);
      ctx.fillStyle = opts.muted;
      ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(opts.sub, x, y + 8);
      ctx.restore();
    }
  };

  let registrado = false;
  function registrar() {
    if (registrado || !window.Chart) return;
    Chart.register(etiquetasPlugin, segmentosPlugin, todasPlugin, centroPlugin);
    Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.locale = 'es-AR';
    Chart.defaults.maintainAspectRatio = false;
    Chart.defaults.animation.duration = REDUCIR ? 0 : 650;
    Chart.defaults.animation.easing = 'easeOutQuart';
    registrado = true;
  }

  function tooltipExterno(context) {
    const tt = context.tooltip;
    if (!tt || tt.opacity === 0) { Tip.ocultar(); return; }
    const rect = context.chart.canvas.getBoundingClientRect();
    const titulo = context.chart.config.type === 'doughnut' ? '' : (tt.title || []).map(esc).join(' ');
    const filas = (tt.dataPoints || []).map(dp => {
      const ds = dp.dataset;
      const col = Array.isArray(ds.backgroundColor) ? ds.backgroundColor[dp.dataIndex] : (ds.borderColor && ds.type === 'line' ? ds.borderColor : ds.backgroundColor);
      const etiqueta = context.chart.config.type === 'doughnut' ? dp.label : ds.label;
      const f = context.chart.options.plugins.formatoTip;
      const valor = f ? f(dp) : fmt1(typeof dp.parsed === 'number' ? dp.parsed : dp.parsed[context.chart.options.indexAxis === 'y' ? 'x' : 'y']);
      return '<div class="tip-fila"><i style="background:' + col + '"></i><span>' + esc(etiqueta || '') + '</span><b>' + esc(valor) + '</b></div>';
    }).join('');
    const extra = context.chart.options.plugins.extraTip ? context.chart.options.plugins.extraTip(tt.dataPoints[0]) : '';
    Tip.mostrar('<div class="tip-t">' + titulo + '</div>' + filas + (extra ? '<div class="tip-x">' + extra + '</div>' : ''), rect.left + tt.caretX, rect.top + tt.caretY);
  }

  function base(t, o) {
    const horizontal = o && o.horizontal;
    const ejeValor = {
      beginAtZero: true, grid: { color: t.grilla, drawTicks: false }, border: { display: false },
      ticks: { color: t.muted, padding: 6, precision: 0, maxTicksLimit: 6 }
    };
    const ejeCat = {
      grid: { display: false }, border: { color: t.eje },
      ticks: { color: t.muted, padding: 6, autoSkip: true, maxRotation: 0 }
    };
    return {
      locale: 'es-AR',
      indexAxis: horizontal ? 'y' : 'x',
      interaction: { mode: 'index', intersect: false, axis: horizontal ? 'y' : 'x' },
      layout: { padding: { top: 14, right: 8 } },
      scales: { x: horizontal ? Object.assign({ grace: '22%' }, ejeValor) : ejeCat, y: horizontal ? Object.assign({}, ejeCat, { ticks: Object.assign({}, ejeCat.ticks, { color: t.texto }) }) : ejeValor },
      plugins: {
        legend: { display: !!(o && o.leyenda), position: 'top', align: 'end', labels: { color: t.texto, usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 8, boxHeight: 8, padding: 14, font: { weight: 600 } } },
        tooltip: { enabled: false, external: tooltipExterno }
      }
    };
  }

  function barrasDS(etiqueta, datos, color, t, extra) {
    return Object.assign({
      label: etiqueta, data: datos, backgroundColor: color, hoverBackgroundColor: color,
      borderColor: t.superficie, borderWidth: { top: 0, bottom: 0, left: 0, right: 0 },
      borderRadius: 4, borderSkipped: 'start', maxBarThickness: 26, categoryPercentage: 0.78, barPercentage: 0.9
    }, extra || {});
  }

  const C = {
    tendencia(d, t) {
      const o = base(t, { leyenda: true });
      o.plugins.formatoTip = dp => fmt0(dp.parsed.y) + ' OT';
      o.plugins.etiquetasTodas = { color: t.muted, min: 1 };
      o.layout.padding.top = 18;
      return {
        type: 'bar',
        data: {
          labels: d.etiquetas,
          datasets: [
            barrasDS('Creadas', d.creadas, t.serie[0], t, { maxBarThickness: 26, categoryPercentage: 0.5, barPercentage: 0.96, borderRadius: { topLeft: 4, topRight: 4 } }),
            barrasDS('Entregadas', d.entregadas, t.serie[2], t, { maxBarThickness: 26, categoryPercentage: 0.5, barPercentage: 0.96, borderRadius: { topLeft: 4, topRight: 4 } })
          ]
        },
        options: o
      };
    },
    apiladoTipoGrupo(d, t) {
      const o = base(t, { horizontal: true, leyenda: d.grupos.length > 1 });
      o.scales.x.stacked = true;
      o.scales.y.stacked = true;
      o.plugins.formatoTip = dp => fmt0(dp.parsed.x) + ' OT';
      o.plugins.etiquetas = { color: t.muted, fmt: i => fmt0(d.totales[i]) };
      o.plugins.segmentos = { color: 'rgba(255,255,255,.92)' };
      return {
        type: 'bar',
        data: {
          labels: d.tipos,
          datasets: d.grupos.map(g => barrasDS(Datos.GRUPO_CORTO[g] || g, d.matriz[g], colorGrupo(g, t), t, { borderWidth: { right: 2 }, borderSkipped: false, borderRadius: 4 }))
        },
        options: o
      };
    },
    apilado(d, t) {
      const o = base(t, { horizontal: true, leyenda: d.series.length > 1 });
      o.scales.x.stacked = true;
      o.scales.y.stacked = true;
      if (d.max) o.scales.x.max = d.max;
      o.plugins.formatoTip = d.formatoTip || (dp => fmt0(dp.parsed.x));
      if (d.extraTip) o.plugins.extraTip = d.extraTip;
      o.plugins.etiquetas = { color: t.muted, fmt: d.etiquetaFin || (i => fmt0(d.series.reduce((s, x) => s + (x.valores[i] || 0), 0))) };
      o.layout = Object.assign({}, o.layout, { padding: Object.assign({}, (o.layout || {}).padding, { right: margenEtiquetas(d.etiquetas.length, o.plugins.etiquetas.fmt) }) });
      o.plugins.segmentos = { color: 'rgba(255,255,255,.95)', fmt: d.etiquetaSeg || null };
      o.plugins.legend.labels.filter = it => !d.ocultarLeyenda || !d.ocultarLeyenda.includes(it.text);
      if (d.onClick) {
        o.onClick = (e, els) => { if (els.length) d.onClick(d.etiquetas[els[0].index], d.series[els[0].datasetIndex]); };
        o.onHover = (e, els) => { e.native.target.style.cursor = els.length ? 'pointer' : 'default'; };
      }
      o.scales.y.ticks.callback = function (v) { return partirEtiqueta(this.getLabelForValue(v), 20); };
      return {
        type: 'bar',
        data: { labels: d.etiquetas, datasets: d.series.map(x => barrasDS(x.nombre, x.valores, x.color, t, { borderWidth: { right: 2 }, borderSkipped: false, borderRadius: 4 })) },
        options: o
      };
    },
    dona(d, t) {
      const total = d.valores.reduce((s, x) => s + x, 0);
      return {
        type: 'doughnut',
        data: { labels: d.etiquetas, datasets: [{ data: d.valores, backgroundColor: d.colores, hoverBackgroundColor: d.colores, borderColor: t.superficie, borderWidth: 2, hoverOffset: 6, borderRadius: 4 }] },
        options: {
          cutout: '64%',
          layout: { padding: 8 },
          plugins: {
            legend: { display: false },
            tooltip: { enabled: false, external: tooltipExterno },
            formatoTip: d.formatoTip || (dp => fmt0(dp.parsed) + ' · ' + fmtPct(total ? dp.parsed / total : 0)),
            centro: { texto: fmt0(total), sub: d.sub || 'OT', color: t.texto, muted: t.muted }
          }
        }
      };
    },
    barrasH(d, t) {
      const o = base(t, { horizontal: true });
      o.interaction.mode = 'nearest';
      o.interaction.intersect = true;
      o.plugins.formatoTip = d.formatoTip || (dp => fmt1(dp.parsed.x));
      if (d.extraTip) o.plugins.extraTip = d.extraTip;
      o.plugins.etiquetas = { color: t.muted, fmt: d.etiqueta || (i => fmt1(d.valores[i])), dentro: d.etiquetaDentro || null };
      o.layout = Object.assign({}, o.layout, { padding: Object.assign({}, (o.layout || {}).padding, { right: margenEtiquetas(d.etiquetas.length, o.plugins.etiquetas.fmt, d.etiquetaDentro) }) });
      if (d.onClick) {
        o.onClick = (e, els) => { if (els.length) d.onClick(d.claves ? d.claves[els[0].index] : d.etiquetas[els[0].index]); };
        o.onHover = (e, els) => { e.native.target.style.cursor = els.length ? 'pointer' : 'default'; };
      }
      o.scales.y.ticks.callback = function (v) { return partirEtiqueta(this.getLabelForValue(v), 20); };
      const colores = d.colores || d.valores.map(() => d.color || t.serie[0]);
      return { type: 'bar', data: { labels: d.etiquetas, datasets: [barrasDS(d.serie || '', d.valores, colores, t)] }, options: o };
    }
  };

  const vivos = new Map();

  function render(id, canvas, tipo, datos) {
    registrar();
    const cfg = C[tipo](datos, T());
    const ex = vivos.get(id);
    if (ex && ex.canvas === canvas && ex.config.type === cfg.type && ex.data.datasets.length === cfg.data.datasets.length) {
      ex.data.labels = cfg.data.labels;
      cfg.data.datasets.forEach((ds, i) => {
        const dst = ex.data.datasets[i];
        Object.keys(ds).forEach(k => { if (k !== 'data') dst[k] = ds[k]; });
        dst.data = ds.data;
      });
      ex.options = cfg.options;
      ex.update();
      return ex;
    }
    if (ex) ex.destroy();
    const ch = new Chart(canvas, cfg);
    vivos.set(id, ch);
    return ch;
  }

  function limpiar() {
    vivos.forEach((ch, id) => { if (!document.body.contains(ch.canvas)) { ch.destroy(); vivos.delete(id); } });
  }

  function imagen(tipo, datos, ancho, alto) {
    registrar();
    const caja = $('#offscreen');
    const div = document.createElement('div');
    div.style.width = ancho + 'px';
    div.style.height = alto + 'px';
    const cv = document.createElement('canvas');
    div.appendChild(cv);
    caja.appendChild(div);
    const cfg = C[tipo](datos, TEMAS.light);
    cfg.options.animation = false;
    cfg.options.responsive = false;
    cfg.options.devicePixelRatio = 1.6;
    cv.width = ancho;
    cv.height = alto;
    cfg.plugins = [{ id: 'fondo', beforeDraw: c => { c.ctx.save(); c.ctx.fillStyle = '#ffffff'; c.ctx.fillRect(0, 0, c.width, c.height); c.ctx.restore(); } }];
    const ch = new Chart(cv, cfg);
    const url = ch.toBase64Image('image/png');
    ch.destroy();
    div.remove();
    return url;
  }

  function anillo(valor, t, opciones) {
    const o = opciones || {};
    const r = 70;
    const L = 2 * Math.PI * r;
    const v = valor == null ? 0 : Math.max(0, Math.min(1, valor));
    let ticks = '';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * 2 * Math.PI - Math.PI / 2;
      const largo = i % 5 === 0 ? 7 : 3;
      const x1 = 100 + Math.cos(a) * 88;
      const y1 = 100 + Math.sin(a) * 88;
      const x2 = 100 + Math.cos(a) * (88 - largo);
      const y2 = 100 + Math.sin(a) * (88 - largo);
      ticks += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"/>';
    }
    const col = o.color || t.serie[2];
    return '<svg class="anillo" viewBox="0 0 200 200" role="img" aria-label="' + esc(o.aria || '') + '">' +
      '<g class="anillo-ticks" stroke="' + t.eje + '" stroke-width="1.2">' + ticks + '</g>' +
      '<circle class="anillo-orbita" cx="100" cy="100" r="94" fill="none" stroke="' + col + '" stroke-opacity=".35" stroke-width="1" stroke-dasharray="2 10"/>' +
      '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="' + t.grilla + '" stroke-width="12"/>' +
      '<circle class="anillo-arco" cx="100" cy="100" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="12" stroke-linecap="round" ' +
      'stroke-dasharray="' + L.toFixed(1) + '" stroke-dashoffset="' + L.toFixed(1) + '" data-objetivo="' + (L * (1 - v)).toFixed(1) + '" transform="rotate(-90 100 100)"/>' +
      '</svg>';
  }

  function animarAnillos(raiz) {
    $$('.anillo-arco', raiz).forEach(a => {
      requestAnimationFrame(() => requestAnimationFrame(() => a.setAttribute('stroke-dashoffset', a.dataset.objetivo)));
    });
  }

  return { TEMAS, T, alfa, colorGrupo, colorTipo, render, limpiar, imagen, anillo, animarAnillos, vivos };
})();
