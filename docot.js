'use strict';

const DocOT = (() => {
  const C = {
    pag: 'font-family:Arial,Helvetica,sans-serif;color:#1c1c1e;background:#fff;max-width:760px;margin:0 auto;padding:14px 16px;',
    cab: 'width:100%;border-collapse:collapse;margin-bottom:10px;',
    cod: 'font-family:Consolas,Menlo,monospace;font-size:24px;font-weight:700;margin:0;',
    tit: 'font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#6e6e73;margin:0 0 2px;font-weight:700;',
    h2: 'font-size:14px;margin:18px 0 8px;padding-bottom:5px;border-bottom:2px solid #d96b3a;',
    lbl: 'font-size:9.5px;color:#6e6e73;text-transform:uppercase;letter-spacing:.05em;font-weight:700;',
    val: 'font-size:12.5px;font-weight:600;margin-top:2px;',
    celda: 'padding:6px 8px;border:1px solid #e5e5ea;vertical-align:top;',
    caja: 'border:1px solid #d1d1d6;border-radius:8px;padding:10px 12px;font-size:13px;line-height:1.45;',
    p: 'font-size:11px;color:#6e6e73;margin:4px 0;',
    th: 'text-align:left;padding:6px 7px;background:#f2f2f7;border:1px solid #e5e5ea;font-size:10.5px;font-weight:700;',
    td: 'padding:7px;border:1px solid #e5e5ea;font-size:11px;vertical-align:top;',
    num: 'text-align:right;font-family:Consolas,Menlo,monospace;',
    kpi: 'padding:8px 10px;border:1px solid #e5e5ea;border-radius:10px;width:33%;',
    kpiV: 'font-size:20px;font-weight:700;font-family:Consolas,Menlo,monospace;margin-top:2px;'
  };
  const col = { Alta: '#d63c3c', Media: '#e0a100', Baja: '#1f9d55' };
  const badge = (t, c) => '<span style="display:inline-block;padding:2px 9px;border-radius:6px;font-size:11px;font-weight:700;color:#fff;background:' + c + ';">' + esc(t) + '</span>';
  const est = e => ({ Entregado: '#1f9d55', 'En curso': '#3478f6', Pendiente: '#e0a100', 'No entregado': '#d63c3c', Terminado: '#1f9d55' }[e] || '#8e8e93');
  const hora = m => m == null ? '' : fmtHora(m);
  const fh = d => d ? fmtFC(d) + ' ' + fmtHora(d.getHours() * 60 + d.getMinutes()) : '–';
  const dato = (l, v) => '<td style="' + C.celda + '"><div style="' + C.lbl + '">' + l + '</div><div style="' + C.val + '">' + (v ? esc(String(v)) : '–') + '</div></td>';
  const tabla = (enc, filas, nums) => '<table style="width:100%;border-collapse:collapse;"><thead><tr>' + enc.map((e, i) => '<th style="' + C.th + (nums && nums.includes(i) ? 'text-align:right;' : '') + '">' + esc(e) + '</th>').join('') + '</tr></thead><tbody>' +
    filas.map(f => '<tr>' + f.map((c, i) => '<td style="' + C.td + (nums && nums.includes(i) ? C.num : '') + '">' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  const obsHtml = obs => obs ? '<p style="font-size:12.5px;line-height:1.5;margin:10px 0;padding:9px 12px;background:#fbe6d9;border-radius:8px;">' + esc(obs).replace(/\n/g, '<br>') + '</p>' : '';
  const cabecera = (o, titulo, modo) => '<table style="' + C.cab + '"><tr>' +
    (modo === 'print' ? '<td style="width:64px;vertical-align:middle;"><img src="logo-cmp.png" alt="" style="width:56px;height:auto;border-radius:8px;"></td>' : '') +
    '<td style="vertical-align:middle;"><p style="' + C.tit + '">' + esc(titulo) + ' · Taller CMP · Planta CEVIL / YB</p><p style="' + C.cod + '">' + esc(o.id) + '</p></td>' +
    '<td style="text-align:right;vertical-align:middle;">' + (o.criticidad ? badge('Criticidad ' + o.criticidad, col[o.criticidad] || '#8e8e93') + ' ' : '') + badge(o.pendienteCierre ? 'Finalizada · cierre pendiente' : o.estado, o.pendienteCierre ? '#1f9d55' : est(o.estado)) + '</td></tr></table>';
  const datosOT = o => '<table style="width:100%;border-collapse:collapse;"><tr>' + dato('Solicitante', o.solicitante || o.grupo) + dato('Sector', o.sector) + dato('Máquina / equipo', o.equipo) + dato('Pieza', o.pieza) + '</tr><tr>' +
    dato('Tipo de trabajo', o.tipo) + dato('Lugar', o.lugar) + dato('Responsable', o.operario) + dato('Equipo de trabajo', o.equipoTrabajo && Datos.clave(o.equipoTrabajo) !== 'ninguno' ? o.equipoTrabajo : '') + '</tr><tr>' +
    dato('Fecha programada', o.fecha ? fmtFC(o.fecha) : '') + dato('Fecha requerida', o.fechaReq ? fmtFC(o.fechaReq) : '') + dato('Horas estimadas', o.horasEst != null ? fmt1(o.horasEst) + ' h' : '') + dato('OT mant. asociada', o.otMant) + '</tr></table>';

  function htmlOrden(o, obs, modo) {
    const ps = o.pasos || [];
    const filasP = ps.length ? ps.map(x => [String(x.etapa), '<b>' + esc(x.tarea) + '</b>' + (x.notas ? '<br><span style="color:#6e6e73;">' + esc(x.notas) + '</span>' : ''), esc(x.maquina && Datos.clave(x.maquina) !== 'ninguna' ? x.maquina : 'Manual'), esc(x.responsable || ''), x.horasEst != null ? fmt1(x.horasEst) : '', x.estado === 'Terminado' ? '✔' : '☐', '']) :
      Array.from({ length: 5 }, (z, i) => [String(i + 1), '&nbsp;', '', '', '', '☐', '']);
    const vacias = n => Array.from({ length: n }, () => ['&nbsp;', '', '']);
    return '<div style="' + C.pag + '">' + cabecera(o, 'Orden de trabajo', modo) + datosOT(o) +
      '<h2 style="' + C.h2 + '">Trabajo a realizar</h2><div style="' + C.caja + '">' + esc(o.desc || '–') + '</div>' + obsHtml(obs) +
      '<h2 style="' + C.h2 + '">Pasos' + (ps.length ? ' <span style="font-weight:400;color:#6e6e73;font-size:11px;">· los de la misma etapa se pueden hacer en paralelo</span>' : '') + '</h2>' +
      tabla(['Etapa', 'Tarea', 'Máquina', 'Responsable', 'H est.', 'Hecho', 'Firma'], filasP, [4]) +
      '<h2 style="' + C.h2 + '">Materiales utilizados</h2>' + tabla(['Material / insumo', 'Cantidad', 'Unidad'], vacias(5)) +
      '<h2 style="' + C.h2 + '">Observaciones del operario</h2><div style="' + C.caja + 'min-height:70px;"></div>' +
      '<table style="width:100%;border-collapse:separate;border-spacing:10px 0;margin-top:34px;"><tr>' + ['Emitió (encargado)', 'Responsable de la OT', 'Recibió conforme (solicitante)'].map(t => '<td style="border-top:1px solid #1c1c1e;padding-top:5px;font-size:10.5px;color:#6e6e73;text-align:center;width:33%;">' + t + '<br>Firma y aclaración · Fecha</td>').join('') + '</tr></table>' +
      '<p style="' + C.p + 'margin-top:18px;">Emitida el ' + fh(new Date()) + ' desde Taller CMP · Cerámica Marcos Paz</p></div>';
  }

  function htmlInforme(o, obs, modo) {
    const M = App.M;
    const regs = M.registros.filter(r => r.ot === o.id).sort((a, b) => (a.fecha || 0) - (b.fecha || 0) || (a.ini || 0) - (b.ini || 0));
    const perd = Datos.perdidasIncidencia(regs);
    const ev = (perd.eventos || []).filter(e => e.ot === o.id && e.tipo === 'parada');
    const evT = (perd.eventos || []).filter(e => e.ot === o.id && e.tipo === 'tercero');
    const hDem = evT.reduce((s, e) => s + e.horas, 0);
    const hh = regs.reduce((s, r) => s + r.hh, 0);
    const ef = regs.reduce((s, r) => s + r.efectivas, 0);
    const hp = ev.reduce((s, e) => s + e.horas, 0);
    const fin = o.fin || null;
    const hoy = new Date();
    const dur = o.fecha ? Math.max(0, Math.round(((fin || hoy) - o.fecha) / 86400000)) : null;
    let plazo = 'Sin fecha requerida';
    if (o.fechaReq) {
      const ref = fin || hoy;
      const d = Math.round((ref - o.fechaReq) / 86400000);
      plazo = d > 0 ? (fin ? 'Terminada ' + d + ' d tarde' : 'Vencida hace ' + d + ' d') : (fin ? 'A tiempo' : 'Faltan ' + Math.abs(d) + ' d');
    }
    const ps = o.pasos || [];
    const nT = ps.filter(x => x.estado === 'Terminado').length;
    const k = [['Horas-hombre', fmt1(hh) + ' h' + (o.horasEst != null ? ' / ' + fmt1(o.horasEst) : '')], ['Trabajo efectivo', fmt1(ef) + ' h'], ['En paradas', fmt1(hp) + ' h' + (hDem ? ' + ' + fmt1(hDem) + ' h terceros' : '')],
      ['Duración', dur == null ? '–' : dur + ' d' + (fin ? '' : ' (en curso)')], ['Plazo', plazo], ['Pasos', ps.length ? nT + ' de ' + ps.length : 'Sin pasos']];
    const kpis = '<table style="width:100%;border-collapse:separate;border-spacing:6px;"><tr>' + k.slice(0, 3).map(x => '<td style="' + C.kpi + '"><div style="' + C.lbl + '">' + x[0] + '</div><div style="' + C.kpiV + '">' + esc(x[1]) + '</div></td>').join('') + '</tr><tr>' + k.slice(3).map(x => '<td style="' + C.kpi + '"><div style="' + C.lbl + '">' + x[0] + '</div><div style="' + C.kpiV + 'font-size:16px;">' + esc(x[1]) + '</div></td>').join('') + '</tr></table>';
    let barra = '';
    if (o.horasEst) {
      const pct = hh / o.horasEst;
      barra = '<div style="margin:8px 6px 0;"><div style="' + C.lbl + '">Estimado vs real</div><div style="height:12px;border-radius:6px;background:#f2f2f7;overflow:hidden;margin-top:4px;"><div style="height:12px;width:' + Math.min(100, pct * 100).toFixed(0) + '%;background:' + (pct > 1 ? '#d63c3c' : pct > 0.85 ? '#e0a100' : '#3478f6') + ';"></div></div><p style="' + C.p + '">' + (pct > 1 ? 'Excedido ' + fmt1(hh - o.horasEst) + ' h (' + fmtPct(pct - 1) + ')' : 'Consumido ' + fmtPct(pct)) + '</p></div>';
    }
    const porDia = new Map();
    regs.forEach(r => { if (r.fecha) { const k2 = r.fecha.getTime(); const x = porDia.get(k2) || { ef: 0, pe: 0 }; x.ef += r.efectivas; x.pe += r.perdida ? r.horas : 0; porDia.set(k2, x); } });
    const dias = Array.from(porDia.entries()).sort((a, b) => a[0] - b[0]);
    const maxD = Math.max(1, ...dias.map(d => d[1].ef + d[1].pe));
    const grafDias = dias.length ? '<table style="width:100%;border-collapse:collapse;">' + dias.map(([t, x]) => '<tr><td style="font-size:10.5px;padding:2px 6px 2px 0;width:62px;color:#6e6e73;font-family:Consolas,Menlo,monospace;">' + fmtFC(new Date(t)).slice(0, 5) + '</td><td style="padding:2px 0;"><div style="display:flex;height:12px;"><div style="width:' + (x.ef / maxD * 100).toFixed(1) + '%;background:#3478f6;border-radius:3px 0 0 3px;"></div><div style="width:' + (x.pe / maxD * 100).toFixed(1) + '%;background:#d63c3c;border-radius:0 3px 3px 0;"></div></div></td><td style="font-size:10.5px;padding:2px 0 2px 6px;width:56px;text-align:right;font-family:Consolas,Menlo,monospace;">' + fmt1(x.ef + x.pe) + ' h</td></tr>').join('') + '</table><p style="' + C.p + '">Azul: trabajo efectivo · rojo: paradas.</p>' : '<p style="' + C.p + '">Sin avances registrados.</p>';
    const porOp = Array.from(new Set(regs.map(r => r.operario))).map(op => {
      const rs = regs.filter(r => r.operario === op);
      const e = ev.filter(x => x.operario === op).reduce((s, x) => s + x.horas, 0);
      return [esc(op), String(rs.length), fmt1(rs.reduce((s, r) => s + r.efectivas, 0)), fmt1(e)];
    });
    const filasP = ps.map(x => [String(x.etapa), esc(x.tarea), esc(x.responsable || '–'), '<span style="color:' + est(x.estado) + ';font-weight:700;">' + esc(x.estado) + '</span>', x.horasEst != null ? fmt1(x.horasEst) : '–', fmt1(x.horas), x.horasEst ? (x.horas - x.horasEst >= 0 ? '+' : '') + fmt1(x.horas - x.horasEst) : '–']);
    const cron = regs.map(r => [fmtFC(r.fecha), hora(r.ini) + '–' + hora(r.fin), esc(r.operario), esc(r.tarea || ''), fmt1(r.horas), '<span style="color:' + (r.perdida ? '#d63c3c' : r.tipoMotivo === 'Finalización' ? '#1f9d55' : '#6e6e73') + ';">' + esc(r.motivo) + '</span>', esc(r.avance || '')]);
    const cie = (o.cierre || []);
    const mats = o.materiales || [];
    return '<div style="' + C.pag + '">' + cabecera(o, 'Informe de OT', modo) +
      '<div style="' + C.caja + '">' + esc(o.desc || '–') + '</div>' + obsHtml(obs) +
      '<h2 style="' + C.h2 + '">Resumen</h2>' + kpis + barra +
      (o.finTrabajo ? '<p style="' + C.p + '">«Trabajo Finalizado» el ' + fh(o.finTrabajo) + (o.finPor ? ' por ' + esc(o.finPor) : '') + (o.abierta ? ' · pendiente de cierre por el encargado.' : '.') + '</p>' : '') +
      '<h2 style="' + C.h2 + '">Datos de la OT</h2>' + datosOT(o) +
      (ps.length ? '<h2 style="' + C.h2 + '">Avance por paso</h2>' + tabla(['Etapa', 'Tarea', 'Responsable', 'Estado', 'H est.', 'H real', 'Desvío'], filasP, [4, 5, 6]) : '') +
      '<h2 style="' + C.h2 + '">Horas por día</h2>' + grafDias +
      (porOp.length ? '<h2 style="' + C.h2 + '">Participación</h2>' + tabla(['Operario', 'Tramos', 'H trabajo', 'H en parada'], porOp, [1, 2, 3]) : '') +
      (ev.length ? '<h2 style="' + C.h2 + '">Paradas</h2>' + tabla(['Fecha', 'Desde', 'Operario', 'Motivo', 'Horas', 'Detalle'], ev.map(e => [fmtFC(e.fecha), hora(e.desde), esc(e.operario), esc(e.motivo), fmt1(e.horas), esc(e.avance || '')]), [4]) : '') +
      (regs.some(r => r.turno) ? '<h2 style="' + C.h2 + '">Trabajos del turno (rutina planificada, explica el no avance)</h2>' + tabla(['Fecha', 'Operario', 'Horas', 'Detalle'], regs.filter(r => r.turno).map(r => [fmtFC(r.fecha), esc(r.operario), fmt1(r.horas), esc(r.avance || '')]), [2]) : '') +
      (evT.length ? '<h2 style="' + C.h2 + '">Demora de terceros</h2>' + tabla(['Fecha', 'Registró', 'Horas', 'Detalle'], evT.map(e => [fmtFC(e.fecha), esc(e.operario), fmt1(e.horas), esc(e.avance || '')]), [2]) + '<p style="' + C.p + '">Total: ' + fmt1(hDem) + ' h. No suma a las horas-hombre del taller.</p>' : '') +
      (mats.length ? '<h2 style="' + C.h2 + '">Materiales consumidos</h2>' + tabla(['Material', 'Cantidad', 'Unidad'], mats.map(m => [esc(m.material), fmtNum(m.cantidad), esc(m.unidad)]), [1]) : '') +
      (cie.length ? '<h2 style="' + C.h2 + '">Cierre</h2>' + cie.map(c => '<div style="' + C.caja + 'margin-bottom:6px;">' + esc(c.desc || '–') + '<p style="' + C.p + '">' + fh(c.ini) + ' → ' + fh(c.fin) + ' · ' + esc(c.operario || '') + '</p></div>').join('') : '') +
      (cron.length ? '<h2 style="' + C.h2 + '">Cronología de avances</h2>' + tabla(['Fecha', 'Horario', 'Operario', 'Paso', 'H', 'Motivo', 'Avance'], cron, [4]) : '') +
      '<p style="' + C.p + 'margin-top:16px;">Generado el ' + fh(new Date()) + ' · datos leídos ' + fh(M.generado) + ' · Taller CMP · Cerámica Marcos Paz</p></div>';
  }

  function orden(o) {
    Informes.salida({ titulo: 'Orden para operarios · ' + o.id, archivo: 'Orden de trabajo ' + o.id, ayuda: 'Documento para entregar al responsable: datos de la OT, pasos con casillas, materiales y firmas.', correo: false, html: (obs, modo) => htmlOrden(o, obs, modo) });
  }

  function informe(o) {
    Informes.salida({ titulo: 'Informe de la OT ' + o.id, archivo: 'Informe OT ' + o.id, ayuda: 'Resumen para gerencia o dirección: avance, horas estimadas vs reales, tiempo perdido, materiales y cronología.', correo: true, html: (obs, modo) => htmlInforme(o, obs, modo) });
  }

  return { orden, informe, htmlOrden, htmlInforme };
})();
