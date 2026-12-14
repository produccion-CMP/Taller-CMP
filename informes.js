'use strict';

const Informes = (() => {
  const SECCIONES = [
    { k: 'kpis', t: 'Indicadores clave', def: true },
    { k: 'estado', t: 'Cumplimiento por estado', def: true },
    { k: 'tendencia', t: 'Tendencia de OT', def: true },
    { k: 'tipo', t: 'Tipo de trabajo por origen', def: true },
    { k: 'solicitante', t: 'OT por solicitante y sector', def: true },
    { k: 'criticidad', t: 'Criticidad y cumplimiento', def: true },
    { k: 'lugar', t: 'Lugar de trabajo', def: false },
    { k: 'entrega', t: 'Tiempo de entrega por tipo', def: true },
    { k: 'opEstado', t: 'OT por operario', def: true },
    { k: 'reasignaciones', t: 'No entregadas y reasignaciones', def: true },
    { k: 'top', t: 'Concentración de horas-hombre', def: true },
    { k: 'operarios', t: 'Horas efectivas vs perdidas por operario', def: true },
    { k: 'maquinas', t: 'Mantenimiento de máquinas', def: false },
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
    const colSec = ColoresSector.mapa(T);
    const secs = Array.from(new Set(ots.map(o => o.sector).filter(Boolean)));
    const ppal = secs.filter(x => colSec[x]);
    const tot = grupos.map(g => ots.filter(o => o.grupo === g).length);
    const seriesSol = ppal.map(sc => ({ nombre: sc, color: colSec[sc], valores: grupos.map(g => ots.filter(o => o.grupo === g && o.sector === sc).length) }));
    if (secs.length > ppal.length || ots.some(o => !o.sector)) seriesSol.push({ nombre: 'Otros sectores', color: T.motivo.Laboral, valores: grupos.map(g => ots.filter(o => o.grupo === g && (!o.sector || !colSec[o.sector])).length) });
    const crit = Datos.CRITICIDADES.filter(c => ots.some(o => o.criticidad === c));
    const lug = Array.from(Datos.sumaPor(ots, 'lugar').entries()).sort((a, b) => b[1] - a[1]);
    const opsE = Array.from(Datos.sumaPor(ots.filter(o => o.operario && !Datos.esTercero(o.operario)), 'operario').entries()).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const promE = opsE.map(o2 => { const d = ots.filter(o => o.operario === o2).map(Datos.diasEntrega).filter(x => x != null); return d.length ? d.reduce((s2, x) => s2 + x, 0) / d.length : null; });
    const perd = Datos.perdidasIncidencia(regs);
    const top = Array.from(Datos.sumaPor(regs, 'ot', x => x.horas).entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const op = Array.from(Datos.sumaPor(regs, 'operario', x => x.hh).entries()).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const paradas = regs.filter(Datos.esParada);
    const mot = Array.from(Datos.sumaPor(paradas, 'motivo', x => x.horas).entries()).sort((a, b) => b[1] - a[1]);
    const hMot = mot.reduce((a, x) => a + x[1], 0);
    const tipoMot = new Map(regs.map(x => [x.motivo, x.tipoMotivo]));
    return {
      ots, regs, totH,
      tendencia: ['tendencia', Datos.tendencia(M, F, r), 420],
      tipo: ['apiladoTipoGrupo', { tipos, grupos, matriz, totales: tipos.map(tp => ots.filter(o => o.tipo === tp).length) }, 300],
      solicitante: ['apilado', { etiquetas: grupos.map(g => Datos.GRUPO_CORTO[g]), series: seriesSol, etiquetaSeg: (i, j, v) => fmtPct(tot[j] ? v / tot[j] : 0), etiquetaFin: j => fmt0(tot[j]) + ' OT' }, 260],
      criticidad: ['dona', { etiquetas: crit.flatMap(c => [c + ' · entregadas', c + ' · sin entregar']), valores: crit.flatMap(c => { const d = ots.filter(o => o.criticidad === c); const k = d.filter(o => o.estado === 'Entregado').length; return [k, d.length - k]; }), colores: crit.flatMap(c => [T.criticidad[c], T.criticidad[c] + '4d']), sub: 'OT' }, 260, crit.map(c => [c, ots.filter(o => o.criticidad === c).length, ots.filter(o => o.criticidad === c && o.estado === 'Entregado').length])],
      lugar: ['dona', { etiquetas: lug.map(x => x[0]), valores: lug.map(x => x[1]), colores: lug.map((x, i) => [T.serie[0], T.serie[1], T.serie[4], T.serie[3]][i] || T.motivo.Otro) }, 260, lug],
      opEstado: ['apilado', { etiquetas: opsE, series: Datos.ESTADOS.filter(e => ots.some(o => o.estado === e)).map(e => ({ nombre: e, color: T.estado[e], valores: opsE.map(o2 => ots.filter(o => o.operario === o2 && o.estado === e).length) })), etiquetaFin: j => promE[j] == null ? '' : 'x̄ ' + fmt1(promE[j]) + ' d' }, 300],
      top: ['barrasH', { etiquetas: top.map(x => x[0]), valores: top.map(x => x[1]), colores: top.map(x => { const o = otMap.get(x[0]); return Graficos.colorGrupo(o ? o.grupo : 'Agro', T); }), etiqueta: i => fmt0(top[i][1]) + ' h · ' + fmtPct(totH ? top[i][1] / totH : 0) }, 320],
      operarios: ['apilado', { etiquetas: op.map(x => x[0]), series: [{ nombre: 'Trabajo en OT', color: T.serie[0], valores: op.map(x => regs.filter(r => r.operario === x[0]).reduce((t, r) => t + r.efectivas, 0)) }, { nombre: 'Trabajos del turno', color: T.serie[4], valores: op.map(x => regs.filter(r => r.operario === x[0] && r.turno).reduce((t, r) => t + r.horas, 0)) }, { nombre: 'En paradas', color: T.motivo.Incidencia, valores: op.map(x => (perd.get(x[0]) || { tramo: 0 }).tramo) }], etiquetaSeg: (i, j, v) => fmt0(v) + ' h', etiquetaFin: j => fmt0(regs.filter(r => r.operario === op[j][0]).reduce((t, r) => t + r.hh, 0)) + ' h' }, 300],
      motivos: ['barrasH', { etiquetas: mot.map(x => x[0]), valores: mot.map(x => x[1]), colores: mot.map(x => T.motivo[tipoMot.get(x[0])] || T.motivo.Otro), etiqueta: i => fmt1(mot[i][1]) + ' h · ' + fmtPct(hMot ? mot[i][1] / hMot : 0) }, 320],
      paradas,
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
      imagenes[k] = Graficos.imagen(tipo, d, tipo === 'dona' ? 420 : 900, alto);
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
            ['Antigüedad backlog', k.antiguedad == null ? '–' : fmt0(k.antiguedad) + ' d'], ['Horas-hombre', fmt0(k.hh) + ' h'], ['Tiempo en paradas', fmt0(k.hParada) + ' h · ' + fmtPct(k.pctParada || 0)]];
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
        case 'solicitante': h += secc('OT por solicitante y sector') + img('solicitante', 'OT por solicitante'); break;
        case 'criticidad':
        case 'lugar': {
          const tt = s === 'criticidad' ? 'Criticidad' : 'Lugar de trabajo';
          const filas = G[s][3];
          const tot = filas.reduce((a, x) => a + x[1], 0);
          const cc = s === 'criticidad';
          h += secc(cc ? 'Criticidad y cumplimiento' : tt) + '<table style="width:100%;border-collapse:collapse;"><tr><td style="width:45%;vertical-align:middle;">' + img(s, tt).replace('max-width:720px', 'max-width:300px') + '</td><td style="vertical-align:middle;">' +
            (cc ? tabla([tt, 'OT', '%', 'Entregadas', 'Cumplimiento'], filas.map(x => [esc(x[0]), fmt0(x[1]), fmtPct(tot ? x[1] / tot : 0), fmt0(x[2]), '<b>' + fmtPct(x[1] ? x[2] / x[1] : 0) + '</b>']), [1, 2, 3, 4]) + '<p style="' + S.p + 'margin-top:6px;">Color pleno: entregadas · translúcido: sin entregar.</p>'
              : tabla([tt, 'OT', '%'], filas.map(x => [esc(x[0]), fmt0(x[1]), fmtPct(tot ? x[1] / tot : 0)]), [1, 2])) + '</td></tr></table>';
          break;
        }
        case 'entrega': {
          const por = {};
          G.ots.forEach(o => { const d = Datos.diasEntrega(o); if (d != null) (por[o.tipo] = por[o.tipo] || []).push(d); });
          const filas = Object.keys(por).map(tp => [tp, Datos.cuartiles(por[tp])]).sort((a, b) => b[1].n - a[1].n);
          h += secc('Tiempo de entrega por tipo de trabajo (días)') + (filas.length ? tabla(['Tipo', 'n', 'Mín', 'Q1', 'Mediana', 'Q3', 'Máx', 'Media'], filas.map(([tp, st]) => [esc(tp), String(st.n), fmt1(st.min), fmt1(st.q1), '<b>' + fmt1(st.med) + '</b>', fmt1(st.q3), fmt1(st.max), fmt1(st.media)]), [1, 2, 3, 4, 5, 6, 7]) + '<p style="' + S.p + 'margin-top:6px;">Desde la fecha programada hasta el cierre. La mediana es más representativa que la media cuando hay OT muy largas.</p>' : '<p style="' + S.p + '">Sin OT entregadas en el período.</p>');
          break;
        }
        case 'opEstado': h += secc('OT por operario (estado y días promedio de entrega)') + img('opEstado', 'OT por operario'); break;
        case 'reasignaciones': {
          const links = Datos.reasignaciones(M);
          const ori = Array.from(new Set(M.ots.filter(o => o.estado === 'No entregado').map(o => o.id).concat(links.map(l => l.origen))));
          h += secc('No entregadas y reasignaciones') + (ori.length ? tabla(['OT no entregada', 'Operario', 'Reasignada a', 'Nuevo operario', 'Estado'], ori.map(id => {
            const o = G.otMap.get(id);
            const ds = links.filter(l => l.origen === id).map(l => G.otMap.get(l.destino)).filter(Boolean);
            return [esc(id) + '<br><small>' + esc(o ? o.desc : '') + '</small>', esc(o ? o.operario : ''), ds.length ? ds.map(d => esc(d.id)).join('<br>') : '<b style="color:#dc3c3d">Sin reasignar</b>', ds.map(d => esc(d.operario)).join('<br>'), ds.map(d => punto(d.estado, T.estado[d.estado] || '#8e8e93')).join('<br>')];
          })) : '<p style="' + S.p + '">No hay OT no entregadas.</p>');
          break;
        }
        case 'top':
          h += secc('Concentración de horas-hombre (top 8 OT)') + img('top', 'Top OT por horas') +
            tabla(['OT', 'Descripción', 'Equipo'], G.topIds.map(id => { const o = G.otMap.get(id); return [esc(id), esc(o ? o.desc : 'Sin maestro'), esc(o ? o.equipo : '')]; }));
          break;
        case 'operarios': h += secc('Horas-hombre: trabajo efectivo vs paradas') + img('operarios', 'Horas por operario') + '<p style="' + S.p + 'margin-top:6px;">Trabajos del turno: trabajo de rutina planificado, no es parada ni tiempo de OT. En paradas: horas de los tramos con un motivo de parada (avería, interrupción, sin insumos, sin repuesto, mantenimiento).</p>'; break;
        case 'maquinas': {
          const conf = new Map(M.mantenimiento.map(x => [x.maquina, x]));
          const maqs = (M.competencias.maquinas.length ? M.competencias.maquinas : M.form.maquinas).filter(m => Datos.clave(m) !== 'ninguna');
          h += secc('Mantenimiento de máquinas-herramienta') + tabla(['Máquina', 'Horas desde último mant.', 'Límite', 'Uso', 'Último mantenimiento'], maqs.map(m => {
            const c = conf.get(m) || { limite: 0, ultimo: null };
            const hs = M.registros.filter(x => x.maquina === m && (!c.ultimo || (x.fecha && x.fecha >= c.ultimo))).reduce((a, x) => a + x.maqH, 0);
            const pct = c.limite ? hs / c.limite : null;
            return [esc(m), fmt0(hs) + ' h', c.limite ? fmt0(c.limite) + ' h' : '–', pct == null ? '–' : '<b style="color:' + (pct >= 0.9 ? '#dc3c3d' : pct >= 0.7 ? '#b56a00' : '#1f8a4c') + '">' + fmtPct(pct) + '</b>', c.ultimo ? fmtFC(c.ultimo) : '–'];
          }), [1, 2, 3]);
          break;
        }
        case 'motivos': {
          const inc = G.paradas.filter(x => x.tipoMotivo === 'Incidencia').length;
          h += secc('Motivos de parada') + img('motivos', 'Motivos de parada') +
            '<p style="font-size:12px;margin:6px 0;">Horas registradas en parada: ' + fmt1(G.paradas.reduce((a, x) => a + x.horas, 0)) + ' h en ' + G.paradas.length + ' registros (' + inc + ' por incidencias). Trabajos del turno (rutina, no parada): ' + fmt1(G.regs.filter(x => x.turno).reduce((a, x) => a + x.horas, 0)) + ' h. Cambiar de OT no cuenta como parada; la demora de terceros se informa aparte (' + fmt1(G.regs.filter(x => x.demora).reduce((a, x) => a + x.horas, 0)) + ' h).</p>';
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
      html: modo => h.replace(/@@([A-Za-z]+)@@/g, (m, kk) => modo === 'correo' ? 'cid:' + kk : imagenes[kk]),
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

  function imprimir(html, titulo) {
    const root = $('#print-root');
    root.innerHTML = html;
    const imgs = $$('img', root);
    return Promise.all(imgs.map(i => i.complete ? Promise.resolve() : new Promise(res => { i.onload = res; i.onerror = res; }))).then(() => {
      const t = document.title;
      document.title = titulo;
      window.print();
      document.title = t;
    });
  }

  function salida(cfg) {
    const p = Modal.abrir('<h2>' + esc(cfg.titulo) + '</h2><p class="muted">' + esc(cfg.ayuda || '') + '</p>' +
      '<label class="campo-f"><span>Observaciones (opcional)</span><textarea id="soObs" rows="3" maxlength="1500" placeholder="Se agregan al documento"></textarea></label>' +
      '<div class="dest" id="soDest" hidden></div>' +
      '<div class="acciones"><button class="btn" id="soVer">' + ICON.doc + 'Vista previa</button><button class="btn' + (cfg.correo && puede('informe.correo') ? '' : ' pri') + '" id="soImp">' + ICON.imprimir + 'Imprimir / PDF</button>' + (cfg.correo && puede('informe.correo') ? '<button class="btn pri" id="soMail">' + ICON.correo + 'Enviar por correo</button>' : '') + '</div>' +
      '<div class="so-prev" id="soPrev" hidden></div>', 'ancho');
    const obs = () => $('#soObs', p).value.trim();
    $('#soVer', p).onclick = () => { const b = $('#soPrev', p); b.hidden = !b.hidden; if (!b.hidden) b.innerHTML = cfg.html(obs(), 'print'); };
    $('#soImp', p).onclick = () => imprimir(cfg.html(obs(), 'print'), cfg.archivo || cfg.titulo);
    const m = $('#soMail', p);
    if (m) m.onclick = async () => {
      const caja = $('#soDest', p);
      if (caja.hidden) {
        caja.hidden = false;
        caja.innerHTML = '<p class="muted">Cargando destinatarios…</p>';
        try {
          const lista = await api('destinatarios');
          caja.innerHTML = lista.length ? '<div class="sec-h"><span>Destinatarios autorizados</span></div><div class="secciones">' + lista.map(c => '<label class="chk"><input type="checkbox" name="dest" value="' + esc(c) + '"><span>' + esc(c) + '</span></label>').join('') + '</div><p class="muted">Marcá los destinatarios y volvé a tocar «Enviar por correo».</p>' : '<p class="muted">No hay destinatarios configurados (Propiedades del script › DESTINATARIOS).</p>';
        } catch (e) {
          if (e.auth === false) return salir(e.message);
          caja.innerHTML = '<p class="txt-mal">' + esc(e.message) + '</p>';
        }
        return;
      }
      const para = $$('input[name="dest"]:checked', p).map(i => i.value);
      if (!para.length) { toast('Marcá al menos un destinatario', 'warn'); return; }
      m.disabled = true;
      m.classList.add('cargando');
      try {
        const r = await api('enviarInforme', { para, asunto: cfg.archivo || cfg.titulo, html: cfg.html(obs(), 'correo'), imagenes: {} });
        toast('Enviado a ' + r.enviados + ' destinatario' + (r.enviados > 1 ? 's' : '') + (r.pdf ? ' con PDF adjunto' : ''), 'ok', 6000);
        Modal.cerrar();
      } catch (e) {
        if (e.auth === false) return salir(e.message);
        toast(e.message, 'bad', 8000);
      } finally {
        m.disabled = false;
        m.classList.remove('cargando');
      }
    };
  }

  return { abrir, construir, SECCIONES, imprimir, salida, util: { S, tabla, punto } };
})();
