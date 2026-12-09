'use strict';

const Informes = (() => {
  const SECCIONES = [
    { k: 'kpis', t: 'Indicadores clave', def: true },
    { k: 'estado', t: 'Cumplimiento por estado', def: true },
    { k: 'tendencia', t: 'Tendencia de OT', def: true },
    { k: 'tipo', t: 'Tipo de trabajo por origen', def: true },
    { k: 'sector', t: 'OT por sector', def: true },
    { k: 'top', t: 'Concentración de horas-hombre', def: true },
    { k: 'operarios', t: 'Horas-hombre por operario', def: true },
    { k: 'maquinas', t: 'Horas por máquina-herramienta', def: false },
    { k: 'motivos', t: 'Motivos de parada', def: true },
    { k: 'competencias', t: 'Competencias vs uso real', def: false },
    { k: 'backlog', t: 'Backlog abierto', def: true },
    { k: 'ots', t: 'Listado de OT del período', def: false },
    { k: 'calidad', t: 'Observaciones de calidad de datos', def: false }
  ];
  const L = () => Graficos.TEMAS.light;
  const S = {
    cuerpo: 'font-family:Arial,Helvetica,sans-serif;color:#1c1c1e;background:#ffffff;max-width:760px;margin:0 auto;padding:16px;',
    h1: 'font-size:22px;margin:0 0 4px;',
    h2: 'font-size:15px;margin:22px 0 8px;padding-bottom:6px;border-bottom:2px solid #d96b3a;',
    p: 'font-size:12px;color:#6e6e73;margin:0 0 4px;',
    tabla: 'width:100%;border-collapse:collapse;font-size:11px;',
    th: 'text-align:left;padding:6px 8px;background:#f2f2f7;border-bottom:1px solid #e5e5ea;font-weight:700;',
    td: 'padding:6px 8px;border-bottom:1px solid #e5e5ea;vertical-align:top;',
    kpi: 'padding:10px 12px;border:1px solid #e5e5ea;border-radius:10px;',
    kpiT: 'font-size:10px;color:#6e6e73;text-transform:uppercase;letter-spacing:.04em;',
    kpiV: 'font-size:22px;font-weight:700;margin:2px 0;font-family:Consolas,Menlo,monospace;',
    img: 'width:100%;max-width:720px;height:auto;display:block;'
  };

  const tabla = (enc, filas, num) => '<table style="' + S.tabla + '"><thead><tr>' + enc.map((e, i) => '<th style="' + S.th + (num && num.includes(i) ? 'text-align:right;' : '') + '">' + esc(e) + '</th>').join('') + '</tr></thead><tbody>' +
    filas.map(f => '<tr>' + f.map((c, i) => '<td style="' + S.td + (num && num.includes(i) ? 'text-align:right;font-family:Consolas,Menlo,monospace;' : '') + '">' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  const punto = (txt, col) => '<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:' + col + ';margin-right:5px;"></span>' + esc(txt);

  function datosGraficos(M, F, r) {
    const T = L();
    const ots = Datos.filtrarOTs(M, F, r);
    const regs = Datos.filtrarRegistros(M, F, r);
    const totH = regs.reduce((s, x) => s + x.horas, 0);
    const otMap = new Map(M.ots.map(o => [o.id, o]));
    const grupos = Datos.GRUPOS.filter(g => ots.some(o => o.grupo === g));
    const tipos = Array.from(Datos.sumaPor(ots, 'tipo').entries()).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const matriz = {};
    grupos.forEach(g => { matriz[g] = tipos.map(tp => ots.filter(o => o.grupo === g && o.tipo === tp).length); });
    const sec = Array.from(Datos.sumaPor(ots, 'sector').entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const top = Array.from(Datos.sumaPor(regs, 'ot', x => x.horas).entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const op = Array.from(Datos.sumaPor(regs, 'operario', x => x.horas).entries()).sort((a, b) => b[1] - a[1]);
    const mq = Array.from(Datos.sumaPor(regs, 'maquina', x => x.horas).entries()).sort((a, b) => b[1] - a[1]);
    const mot = Array.from(Datos.sumaPor(regs, 'motivo').entries()).sort((a, b) => b[1] - a[1]);
    const tipoMot = new Map(regs.map(x => [x.motivo, x.tipoMotivo]));
    return {
      ots, regs, totH,
      tendencia: ['tendencia', Datos.tendencia(M, F, r), 420],
      tipo: ['apiladoTipoGrupo', { tipos, grupos, matriz, totales: tipos.map(tp => ots.filter(o => o.tipo === tp).length) }, 300],
      sector: ['barrasH', { etiquetas: sec.map(x => x[0]), valores: sec.map(x => x[1]), color: F.grupo !== '*' ? Graficos.colorGrupo(F.grupo, T) : T.serie[0], etiqueta: i => fmt0(sec[i][1]) }, 300],
      top: ['barrasH', { etiquetas: top.map(x => x[0]), valores: top.map(x => x[1]), colores: top.map(x => { const o = otMap.get(x[0]); return Graficos.colorGrupo(o ? o.grupo : 'Otros', T); }), etiqueta: i => fmt0(top[i][1]) + ' h · ' + fmtPct(totH ? top[i][1] / totH : 0) }, 320],
      operarios: ['barrasH', { etiquetas: op.map(x => x[0]), valores: op.map(x => x[1]), color: T.serie[0], etiqueta: i => fmt0(op[i][1]) + ' h · ' + fmtPct(totH ? op[i][1] / totH : 0) }, 300],
      maquinas: ['barrasH', { etiquetas: mq.map(x => x[0]), valores: mq.map(x => x[1]), color: T.serie[2], etiqueta: i => fmt0(mq[i][1]) + ' h' }, 300],
      motivos: ['barrasH', { etiquetas: mot.map(x => x[0]), valores: mot.map(x => x[1]), colores: mot.map(x => T.motivo[tipoMot.get(x[0])] || T.motivo.Otro), etiqueta: i => fmt0(mot[i][1]) + ' · ' + fmtPct(regs.length ? mot[i][1] / regs.length : 0) }, 320],
      tipoMot, topIds: top.map(x => x[0]), otMap
    };
  }

  function construir(sel, titulo, obs) {
    const M = App.M;
    const F = Filtros.estado;
    const r = Filtros.rango();
    const T = L();
    const G = datosGraficos(M, F, r);
    const imagenes = {};
    const img = (k, alt) => {
      const [tipo, d, alto] = G[k];
      imagenes[k] = Graficos.imagen(tipo, d, 900, alto);
      return '<img alt="' + esc(alt) + '" style="' + S.img + '" src="@@' + k + '@@">';
    };
    const filtrosTxt = [Filtros.etiquetaPeriodo(), F.grupo === '*' ? 'Todos los orígenes' : F.grupo]
      .concat(Filtros.DIMS.filter(d => F[d.k].length).map(d => d.t + ': ' + F[d.k].join(', '))).join(' · ');
    let h = '<div style="' + S.cuerpo + '"><table style="width:100%;border-collapse:collapse;"><tr><td><h1 style="' + S.h1 + '">' + esc(titulo) + '</h1><p style="' + S.p + '">' + esc(filtrosTxt) + '</p>' +
      '<p style="' + S.p + '">Generado el ' + fmtFC(new Date()) + ' · datos leídos ' + fmtFC(M.generado) + ' ' + fmtHora(M.generado.getHours() * 60 + M.generado.getMinutes()) + '</p></td></tr></table>';
    if (obs) h += '<p style="font-size:13px;line-height:1.5;margin:14px 0;padding:10px 12px;background:#fbe6d9;border-radius:10px;">' + esc(obs).replace(/\n/g, '<br>') + '</p>';
    const k = Datos.kpis(M, F, r);
    const secc = t => '<h2 style="' + S.h2 + '">' + esc(t) + '</h2>';

    sel.forEach(s => {
      switch (s) {
        case 'kpis': {
          const c = [['OT del período', fmt0(k.total)], ['Cumplimiento', fmtPct(k.cumplimiento)], ['OT abiertas', fmt0(k.abiertas) + (k.criticasAbiertas ? ' (' + k.criticasAbiertas + ' alta)' : '')],
            ['Antigüedad backlog', k.antiguedad == null ? '–' : fmt0(k.antiguedad) + ' d'], ['Horas-hombre', fmt0(k.hh) + ' h'], ['Tramos por incidencia', fmtPct(k.pctIncidencias)]];
          h += secc('Indicadores clave') + '<table style="width:100%;border-collapse:separate;border-spacing:6px;"><tr>' + c.slice(0, 3).map(x => '<td style="' + S.kpi + '"><div style="' + S.kpiT + '">' + x[0] + '</div><div style="' + S.kpiV + '">' + x[1] + '</div></td>').join('') + '</tr><tr>' +
            c.slice(3).map(x => '<td style="' + S.kpi + '"><div style="' + S.kpiT + '">' + x[0] + '</div><div style="' + S.kpiV + '">' + x[1] + '</div></td>').join('') + '</tr></table>';
          break;
        }
        case 'estado': {
          const filas = Datos.ESTADOS.map(e => [e, G.ots.filter(o => o.estado === e).length]).filter(x => x[1]).map(x => [punto(x[0], T.estado[x[0]]), fmt0(x[1]), fmtPct(G.ots.length ? x[1] / G.ots.length : 0)]);
          h += secc('Cumplimiento por estado') + tabla(['Estado', 'OT', '%'], filas, [1, 2]);
          break;
        }
        case 'tendencia': h += secc('Tendencia de OT (creadas vs entregadas)') + img('tendencia', 'Tendencia de OT'); break;
        case 'tipo': h += secc('Tipo de trabajo por origen') + img('tipo', 'Tipo de trabajo por origen'); break;
        case 'sector': h += secc('OT por sector') + img('sector', 'OT por sector'); break;
        case 'top':
          h += secc('Concentración de horas-hombre (top 8 OT)') + img('top', 'Top OT por horas') +
            tabla(['OT', 'Descripción', 'Equipo'], G.topIds.map(id => { const o = G.otMap.get(id); return [esc(id), esc(o ? o.desc : 'Sin maestro'), esc(o ? o.equipo : '')]; }));
          break;
        case 'operarios': h += secc('Horas-hombre por operario') + img('operarios', 'Horas por operario'); break;
        case 'maquinas': h += secc('Horas por máquina-herramienta') + img('maquinas', 'Horas por máquina'); break;
        case 'motivos': {
          const inc = G.regs.filter(x => x.tipoMotivo === 'Incidencia').length;
          h += secc('Motivos de parada') + img('motivos', 'Motivos de parada') +
            '<p style="font-size:12px;margin:6px 0;">' + fmtPct(G.regs.length ? inc / G.regs.length : 0) + ' de los tramos terminaron por una incidencia (' + inc + ' de ' + G.regs.length + '). El motivo indica por qué terminó el tramo, no el tiempo perdido.</p>';
          break;
        }
        case 'competencias': {
          const comp = M.competencias;
          const uso = new Map();
          G.regs.forEach(x => { const kk = x.operario + '|' + x.maquina; uso.set(kk, (uso.get(kk) || 0) + x.horas); });
          const filas = comp.operarios.filter(o => o.nombre.toLowerCase() !== 'tercero').map(o => ['<b>' + esc(o.nombre) + '</b>'].concat(comp.maquinas.map(m => {
            const nv = Math.max(0, Math.min(5, Math.round(o.niveles[m] || 0)));
            const hh = uso.get(o.nombre + '|' + m) || 0;
            return '<div style="background:' + (nv ? T.seq[nv] : '#fafafa') + ';color:' + T.seqTx[nv] + ';text-align:center;border-radius:4px;padding:4px 0;' + (hh > 0 && nv <= 2 ? 'outline:2px solid #dc3c3d;' : '') + '">' + nv + (hh > 0 ? '<br><small>' + fmt0(hh) + ' h</small>' : '') + '</div>';
          })));
          h += secc('Competencias vs uso real') + '<p style="' + S.p + '">Número grande = nivel de competencia (0–5); debajo, horas de uso en el período. Borde rojo: usa la máquina con competencia ≤ 2.</p>' + tabla(['Operario'].concat(comp.maquinas), filas);
          break;
        }
        case 'backlog': {
          const hoy = hoy0();
          const ab = Datos.filtrarOTs(M, F, null).filter(o => o.abierta).sort((a, b) => (a.fecha || hoy) - (b.fecha || hoy));
          h += secc('Backlog abierto (estado actual)') + (ab.length ? tabla(['Días', 'OT', 'Descripción', 'Equipo', 'Criticidad', 'Estado'], ab.map(o => [
            o.fecha ? String(Math.round((hoy - o.fecha) / DIA)) : 's/f', esc(o.sinId ? 'Sin N°' : o.id), esc(o.desc), esc(o.equipo), punto(o.criticidad || '–', T.criticidad[o.criticidad] || '#8e8e93'), punto(o.estado, T.estado[o.estado] || '#8e8e93')]), [0]) : '<p style="' + S.p + '">Sin OT abiertas.</p>');
          break;
        }
        case 'ots':
          h += secc('Listado de OT del período') + tabla(['Fecha', 'OT', 'Descripción', 'Sector', 'Tipo', 'Operario', 'Estado', 'H-h'], G.ots.slice().sort((a, b) => (a.fecha || 0) - (b.fecha || 0)).map(o => [
            fmtFC(o.fecha), esc(o.sinId ? 'Sin N°' : o.id), esc(o.desc), esc(o.sector), esc(o.tipo), esc(o.operario), punto(o.estado, T.estado[o.estado] || '#8e8e93'), o.hh ? fmt1(o.hh) : '–']), [7]);
          break;
        case 'calidad':
          h += secc('Observaciones de calidad de datos') + (M.calidad.length ? tabla(['Hoja', 'Fila', 'Observación'], M.calidad.map(x => [esc(x.hoja), String(x.fila), esc(x.problema)]), [1]) : '<p style="' + S.p + '">Sin observaciones.</p>');
          break;
      }
    });
    h += '<p style="' + S.p + 'margin-top:24px;">Taller CMP · Cerámica Marcos Paz · Planta CEVIL / YB</p></div>';
    return {
      html: modo => h.replace(/@@([a-z]+)@@/g, (m, kk) => modo === 'correo' ? 'cid:' + kk : imagenes[kk]),
      imagenes
    };
  }

  function seleccion(p) { return $$('input[name="sec"]:checked', p).map(i => i.value); }

  function abrir() {
    const guardadas = almacen.get('tcmp-secciones', null);
    const marcadas = Array.isArray(guardadas) ? guardadas : SECCIONES.filter(s => s.def).map(s => s.k);
    const tituloDef = 'Informe Taller CMP · ' + Filtros.etiquetaPeriodo();
    const p = Modal.abrir(
      '<h2>Generar informe</h2><p class="muted">Usa los filtros activos: <b>' + esc(Filtros.etiquetaPeriodo()) + '</b>' + (Filtros.estado.grupo !== '*' ? ' · <b>' + esc(Filtros.estado.grupo) + '</b>' : '') + (Filtros.activos() > 1 ? ' y ' + (Filtros.activos() - 1) + ' filtro(s) más' : '') + '.</p>' +
      '<label class="campo-f"><span>Título</span><input id="infTitulo" maxlength="140" value="' + esc(tituloDef) + '"></label>' +
      '<label class="campo-f"><span>Observaciones (opcional)</span><textarea id="infObs" rows="3" maxlength="1500" placeholder="Comentarios que aparecerán al inicio del informe"></textarea></label>' +
      '<div class="sec-h"><span>Secciones</span><span><button class="btn ghost sm" id="secTodas">Todas</button><button class="btn ghost sm" id="secNinguna">Ninguna</button></span></div>' +
      '<div class="secciones">' + SECCIONES.map(s => '<label class="chk"><input type="checkbox" name="sec" value="' + s.k + '"' + (marcadas.includes(s.k) ? ' checked' : '') + '><span>' + esc(s.t) + '</span></label>').join('') + '</div>' +
      '<div class="dest" id="infDest" hidden></div>' +
      '<div class="acciones"><button class="btn" id="infImprimir">' + ICON.imprimir + 'Imprimir / PDF</button>' + (puede('informe.correo') ? '<button class="btn pri" id="infCorreo">' + ICON.correo + 'Enviar por correo</button>' : '') + '</div>', 'ancho');
    $('#secTodas', p).onclick = () => $$('input[name="sec"]', p).forEach(i => { i.checked = true; });
    $('#secNinguna', p).onclick = () => $$('input[name="sec"]', p).forEach(i => { i.checked = false; });
    const leer = () => {
      const sel = seleccion(p);
      almacen.set('tcmp-secciones', sel);
      if (!sel.length) { toast('Elegí al menos una sección', 'warn'); return null; }
      return { sel, titulo: $('#infTitulo', p).value.trim() || tituloDef, obs: $('#infObs', p).value.trim() };
    };
    $('#infImprimir', p).onclick = () => {
      const x = leer();
      if (!x) return;
      const inf = construir(x.sel, x.titulo, x.obs);
      const root = $('#print-root');
      root.innerHTML = inf.html('print');
      const imgs = $$('img', root);
      Promise.all(imgs.map(i => i.complete ? Promise.resolve() : new Promise(res => { i.onload = res; i.onerror = res; }))).then(() => {
        const t = document.title;
        document.title = x.titulo;
        window.print();
        document.title = t;
      });
    };
    if ($('#infCorreo', p)) $('#infCorreo', p).onclick = async () => {
      const x = leer();
      if (!x) return;
      const caja = $('#infDest', p);
      if (caja.hidden) {
        caja.hidden = false;
        caja.innerHTML = '<p class="muted">Cargando destinatarios…</p>';
        try {
          const lista = await api('destinatarios');
          caja.innerHTML = lista.length ? '<div class="sec-h"><span>Destinatarios autorizados</span></div><div class="secciones">' + lista.map(c => '<label class="chk"><input type="checkbox" name="dest" value="' + esc(c) + '"><span>' + esc(c) + '</span></label>').join('') + '</div><p class="muted">Marcá los destinatarios y volvé a tocar «Enviar por correo».</p>'
            : '<p class="muted">No hay destinatarios configurados. Agregalos en Apps Script › Propiedades del script › DESTINATARIOS.</p>';
        } catch (e) {
          if (e.auth === false) return salir(e.message);
          caja.innerHTML = '<p class="txt-mal">' + esc(e.message) + '</p>';
        }
        return;
      }
      const para = $$('input[name="dest"]:checked', p).map(i => i.value);
      if (!para.length) { toast('Marcá al menos un destinatario', 'warn'); return; }
      const btn = $('#infCorreo', p);
      btn.disabled = true;
      btn.classList.add('cargando');
      try {
        const inf = construir(x.sel, x.titulo, x.obs);
        const imgs = {};
        Object.keys(inf.imagenes).forEach(k => { imgs[k] = inf.imagenes[k].replace(/^data:image\/png;base64,/, ''); });
        const r = await api('enviarInforme', { para, asunto: x.titulo, html: inf.html('correo'), imagenes: imgs });
        toast('Informe enviado a ' + r.enviados + ' destinatario' + (r.enviados > 1 ? 's' : '') + (r.pdf ? ' con PDF adjunto' : ''), 'ok', 6000);
        Modal.cerrar();
      } catch (e) {
        if (e.auth === false) return salir(e.message);
        toast(e.message, 'bad', 8000);
      } finally {
        btn.disabled = false;
        btn.classList.remove('cargando');
      }
    };
  }

  return { abrir, construir, SECCIONES };
})();
