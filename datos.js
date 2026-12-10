'use strict';

const Datos = (() => {
  const GRUPOS = ['Mantenimiento Industrial', 'Mantenimiento Vehicular', 'Otros'];
  const GRUPO_CORTO = { 'Mantenimiento Industrial': 'Industrial', 'Mantenimiento Vehicular': 'Vehicular', 'Otros': 'Otros' };
  const PREFIJO_GRUPO = { OTTI: 'Mantenimiento Industrial', OTTR: 'Mantenimiento Vehicular', OTTO: 'Otros' };
  const SUFIJO_TIPO = { M: 'Mecanizado', F: 'Fabricación', R: 'Reparación', C: 'Modificación' };
  const ESTADOS = ['Entregado', 'En curso', 'Pendiente', 'No entregado'];
  const CRITICIDADES = ['Alta', 'Media', 'Baja'];

  const clave = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const limpio = s => String(s == null ? '' : s).replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();

  const CORRECCIONES = {
    sector: { derscarga: 'Descarga', descarga: 'Descarga', produccion: 'Producción', matriceria: 'Matricería', secadero: 'Secadero', secaderomp: 'Secadero MP', rodados: 'Rodados', carga: 'Carga', silo: 'Silo', taller: 'Taller', insumo: 'Insumo' },
    tipo: { mantenimietno: 'Mantenimiento', mantenimiento: 'Mantenimiento', fabricacion: 'Fabricación', reparacion: 'Reparación', modificaciones: 'Modificación', modificacion: 'Modificación', mecanizado: 'Mecanizado' },
    lugar: { tallecevil: 'Taller Cevil', tallercevil: 'Taller Cevil', talleryb: 'Taller YB', tallercevilyb: 'Taller Cevil / YB' },
    motivo: { pasotermiando: 'Paso terminado', pasoterminado: 'Paso terminado' },
    grupo: { mantenimientoindustrial: 'Mantenimiento Industrial', mantenimientovehicular: 'Mantenimiento Vehicular', otros: 'Otros' },
    estado: { entregado: 'Entregado', encurso: 'En curso', pendiente: 'Pendiente', noentregado: 'No entregado' },
    criticidad: { alta: 'Alta', media: 'Media', baja: 'Baja' },
    pieza: { ejetrasmicion: 'Eje transmisión', poleatrasmicion: 'Polea transmisión' }
  };

  function corregir(dim, v) {
    const s = limpio(v);
    if (!s) return '';
    const m = CORRECCIONES[dim];
    return (m && m[clave(s)]) || s;
  }

  function parseFecha(s) {
    const t = limpio(s);
    const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])?\.?\s*m?\.?)?/i);
    if (!m) return null;
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    let h = m[4] != null ? Number(m[4]) : 0;
    if (m[7]) {
      const pm = m[7].toLowerCase() === 'p';
      if (pm && h < 12) h += 12;
      if (!pm && h === 12) h = 0;
    }
    const d = new Date(y, Number(m[2]) - 1, Number(m[1]), h, m[5] != null ? Number(m[5]) : 0, m[6] != null ? Number(m[6]) : 0);
    return isNaN(d) || d.getMonth() !== Number(m[2]) - 1 ? null : d;
  }

  function parseHora(s) {
    const t = limpio(s).toLowerCase();
    const m = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])?\.?\s*m?\.?/);
    if (!m) return null;
    let h = Number(m[1]);
    if (m[4]) {
      if (m[4] === 'p' && h < 12) h += 12;
      if (m[4] === 'a' && h === 12) h = 0;
    }
    if (h > 23 || Number(m[2]) > 59) return null;
    return h * 60 + Number(m[2]);
  }

  function parseDuracion(s) {
    const t = limpio(s);
    const m = t.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
    if (!m) return null;
    return Number(m[1]) + Number(m[2]) / 60 + (m[3] ? Number(m[3]) / 3600 : 0);
  }

  function columnas(enc, mapa) {
    const k = enc.map(clave);
    const out = {};
    Object.keys(mapa).forEach(campo => {
      const alts = mapa[campo];
      let i = -1;
      for (const a of alts) { i = k.indexOf(a); if (i >= 0) break; }
      if (i < 0) for (const a of alts) { i = k.findIndex(x => x.startsWith(a)); if (i >= 0) break; }
      out[campo] = i;
    });
    return out;
  }

  const val = (fila, i) => i >= 0 && i < fila.length ? fila[i] : '';
  const vacia = fila => fila.every(c => !limpio(c));
  const idOT = s => limpio(s).toUpperCase();

  function grupoDe(id, solicitante) {
    const g = corregir('grupo', solicitante);
    if (GRUPOS.includes(g)) return g;
    const p = PREFIJO_GRUPO[(id || '').slice(0, 4)];
    return p || (g || 'Otros');
  }

  function tipoDeSufijo(id) {
    const m = (id || '').match(/-([A-Z])$/);
    return m ? (SUFIJO_TIPO[m[1]] || '') : '';
  }

  function normalizar(crudo) {
    const H = crudo.hojas || {};
    const calidad = [];
    const nota = (hoja, fila, problema) => calidad.push({ hoja, fila, problema });

    const ots = [];
    const otPorId = new Map();
    const tOT = H['O.T. Taller de YB'] || [];
    if (tOT.length) {
      const c = columnas(tOT[0], {
        fecha: ['fechaprogramada', 'fecha'], id: ['not', 'nroot', 'numeroot'], desc: ['descripciondetarea', 'descripcion'],
        solicitante: ['solicitante'], puesto: ['puesto', 'maquina'], operario: ['operario'], equipoTrabajo: ['equipodetrabajo'],
        sector: ['sector'], equipo: ['maquinaequipo'], pieza: ['piezas', 'pieza'], tipo: ['tipodetrabajo'],
        criticidad: ['criticidad'], lugar: ['lugardetrabajo'], otMant: ['otmantasoc'], estado: ['estado'],
        horasEst: ['horasestimadas'], fechaReq: ['fecharequerida']
      });
      tOT.slice(1).forEach((f, i) => {
        if (vacia(f)) return;
        const id = idOT(val(f, c.id));
        const fecha = parseFecha(val(f, c.fecha));
        const tipoCrudo = limpio(val(f, c.tipo));
        const o = {
          id: id || 'PRE-' + (i + 2), sinId: !id, fila: i + 2, fecha,
          desc: limpio(val(f, c.desc)), grupo: grupoDe(id, val(f, c.solicitante)), solicitante: GRUPOS.includes(corregir('grupo', val(f, c.solicitante))) ? corregir('grupo', val(f, c.solicitante)) : '',
          puesto: limpio(val(f, c.puesto)), operario: limpio(val(f, c.operario)),
          equipoTrabajo: limpio(val(f, c.equipoTrabajo)), sector: corregir('sector', val(f, c.sector)),
          equipo: limpio(val(f, c.equipo)), pieza: corregir('pieza', val(f, c.pieza)),
          tipo: corregir('tipo', tipoCrudo) || tipoDeSufijo(id), criticidad: corregir('criticidad', val(f, c.criticidad)),
          lugar: corregir('lugar', val(f, c.lugar)), otMant: limpio(val(f, c.otMant)),
          estado: corregir('estado', val(f, c.estado)) || 'Pendiente',
          hh: 0, tramos: 0, cierre: null, fin: null, primerTramo: null, ultimoTramo: null,
          horasEst: (() => { const n = Number(limpio(val(f, c.horasEst)).replace(/\./g, '').replace(',', '.')); return limpio(val(f, c.horasEst)) && isFinite(n) ? n : null; })(),
          fechaReq: parseFecha(val(f, c.fechaReq))
        };
        o.abierta = o.estado !== 'Entregado';
        if (!id && fecha && limpio(val(f, c.lugar))) nota('O.T. Taller de YB', i + 2, 'Fila completa pero sin N° de OT');
        if (clave(tipoCrudo) === 'mantenimietno') nota('O.T. Taller de YB', i + 2, 'Tipo de trabajo mal escrito («Mantenimietno»)');
        if (id && otPorId.has(id)) nota('O.T. Taller de YB', i + 2, 'N° de OT repetido: ' + id);
        if (o.otMant && !/^OTI-\d{4}-\d{3}$/.test(o.otMant)) nota('O.T. Taller de YB', i + 2, 'OT de mantenimiento asociada con formato distinto: ' + o.otMant);
        ots.push(o);
        if (id) otPorId.set(id, o);
      });
    }

    const motivoTipo = new Map();
    const tMot = H['MotivosParadas'] || [];
    tMot.slice(1).forEach(f => { if (limpio(f[0])) motivoTipo.set(clave(corregir('motivo', f[0])), limpio(f[1]) || 'Otro'); });

    const registros = [];
    const tReg = H['RegistroProgresoDiario'] || [];
    if (tReg.length) {
      const c = columnas(tReg[0], {
        ot: ['not'], asignado: ['operarioasignado'], sector: ['sector'], tipo: ['tipodetrabajo'], maquina: ['maquinausada'],
        operario: ['operario'], fecha: ['fecha'], ini: ['horainicio', 'horaincio'], avance: ['descripciondeavance'],
        fin: ['horaparada'], motivo: ['motivoparada'], lugar: ['lugardetrabajo']
      });
      tReg.slice(1).forEach((f, i) => {
        if (vacia(f)) return;
        const ot = idOT(val(f, c.ot));
        const ini = parseHora(val(f, c.ini));
        const fin = parseHora(val(f, c.fin));
        let horas = 0;
        if (ini != null && fin != null) {
          let m = fin - ini;
          if (m < 0) m += 1440;
          horas = m / 60;
        } else nota('RegistroProgresoDiario', i + 2, 'Hora de inicio o parada inválida');
        const fecha = parseFecha(val(f, c.fecha));
        if (!fecha) nota('RegistroProgresoDiario', i + 2, 'Fecha inválida');
        if (horas > 12) nota('RegistroProgresoDiario', i + 2, 'Tramo de ' + horas.toFixed(1) + ' h (revisar)');
        const motivo = corregir('motivo', val(f, c.motivo));
        const o = otPorId.get(ot);
        if (ot && !o) nota('RegistroProgresoDiario', i + 2, 'OT ' + ot + ' no existe en el maestro de OT');
        const r = {
          ot, fecha, ini, fin, horas,
          grupo: o ? o.grupo : grupoDe(ot, ''),
          asignado: limpio(val(f, c.asignado)) || (o ? o.operario : ''),
          sector: corregir('sector', val(f, c.sector)) || (o ? o.sector : ''),
          equipo: o ? o.equipo : '',
          maquina: limpio(val(f, c.maquina)), operario: limpio(val(f, c.operario)),
          avance: limpio(val(f, c.avance)), motivo,
          tipoMotivo: motivoTipo.get(clave(motivo)) || (motivo ? 'Otro' : ''),
          lugar: corregir('lugar', val(f, c.lugar)),
          tipo: (o && o.tipo) || corregir('tipo', val(f, c.tipo)) || tipoDeSufijo(ot),
          criticidad: o ? o.criticidad : '', estado: o ? o.estado : ''
        };
        registros.push(r);
        if (o) {
          o.hh += horas;
          o.tramos++;
          if (fecha && (!o.primerTramo || fecha < o.primerTramo)) o.primerTramo = fecha;
          if (fecha && (!o.ultimoTramo || fecha > o.ultimoTramo)) o.ultimoTramo = fecha;
        }
      });
    }

    const cierres = [];
    const tCie = H['TrabajosRealizados'] || [];
    if (tCie.length) {
      const c = columnas(tCie[0], {
        ot: ['not'], puesto: ['puesto', 'maquina'], operario: ['operario'], desc: ['descripciondeltrabajorealizado', 'descripcion'],
        material: ['repuestosmaterialeseinsumosconsumidos', 'repuestos'], cant: ['cantidad'],
        ini: ['fechahorainicio'], fin: ['fechahorafin'], total: ['tiempototal']
      });
      tCie.slice(1).forEach((f, i) => {
        if (vacia(f)) return;
        const ot = idOT(val(f, c.ot));
        const ini = parseFecha(val(f, c.ini));
        const fin = parseFecha(val(f, c.fin));
        let horas = parseDuracion(val(f, c.total));
        if (horas == null && ini && fin) horas = (fin - ini) / 3600000;
        const k = {
          ot, puesto: limpio(val(f, c.puesto)), operario: limpio(val(f, c.operario)), desc: limpio(val(f, c.desc)),
          material: limpio(val(f, c.material)), cant: Number(String(val(f, c.cant)).replace(',', '.')) || 0,
          ini, fin, horas: horas || 0
        };
        const o = otPorId.get(ot);
        if (ot && !o) nota('TrabajosRealizados', i + 2, 'OT ' + ot + ' no existe en el maestro de OT');
        if (o) {
          if (!o.cierre) o.cierre = [];
          o.cierre.push(k);
          if (fin && (!o.fin || fin > o.fin)) o.fin = fin;
        }
        k.grupo = o ? o.grupo : grupoDe(ot, '');
        cierres.push(k);
      });
    }

    ots.forEach(o => {
      if (!o.abierta && !o.fin) o.fin = o.ultimoTramo || o.fecha;
    });

    const competencias = { maquinas: [], operarios: [] };
    const tOp = H['Operarios'] || [];
    const iEnc = tOp.findIndex(f => clave(f[0]) === 'operario');
    if (iEnc >= 0) {
      const enc = tOp[iEnc].map(limpio);
      competencias.maquinas = enc.slice(1).filter(m => m && clave(m) !== 'ninguna');
      tOp.slice(iEnc + 1).forEach(f => {
        const nombre = limpio(f[0]);
        if (!nombre) return;
        const niveles = {};
        competencias.maquinas.forEach(m => {
          const j = enc.indexOf(m);
          niveles[m] = Number(String(f[j] || '0').replace(',', '.')) || 0;
        });
        competencias.operarios.push({ nombre, niveles });
      });
    }

    const maquinas = (H['Maquinas'] || []).slice(1).map(f => limpio(f[0])).filter(x => x && clave(x) !== 'ninguna');
    const motivos = tMot.slice(1).filter(f => limpio(f[0])).map(f => ({ motivo: limpio(f[0]), tipo: limpio(f[1]) || 'Otro' }));
    const operariosForm = unicos(competencias.operarios.map(o => o.nombre).filter(n => clave(n) !== 'tercero').concat(registros.map(r => r.operario)).filter(n => !/^Operario [A-Z]\d*$/.test(n)));

    return {
      ots, registros, cierres, competencias, calidad,
      catalogos: crudo.listas || {},
      equipos: (crudo.equipos || []).map(x => ({ equipo: x[0], sector: x[1] })),
      mantenimiento: (crudo.mantenimiento || []).map(x => ({ maquina: x[0], limite: Number(x[1]) || 0, ultimo: x[2] ? new Date(x[2] + 'T00:00:00') : null, icono: x[3] || '' })),
      tiposMotivo: crudo.tiposMotivo || ['Incidencia', 'Laboral', 'Finalización', 'Reinicio'],
      form: {
        maquinas, motivos, operarios: operariosForm,
        puestos: unicos(ots.map(o => o.puesto)),
        equiposTrabajo: unicos(ots.map(o => o.equipoTrabajo)),
        equipos: unicos(ots.map(o => o.equipo)),
        piezas: unicos(ots.map(o => o.pieza))
      },
      generado: crudo.generado ? new Date(crudo.generado) : new Date(),
      listas: {
        sector: unicos(ots.map(o => o.sector).concat(registros.map(r => r.sector))),
        operario: unicos(ots.map(o => o.operario).concat(registros.map(r => r.operario))),
        tipo: unicos(ots.map(o => o.tipo)),
        criticidad: CRITICIDADES.filter(x => ots.some(o => o.criticidad === x)),
        estado: ESTADOS.filter(x => ots.some(o => o.estado === x)),
        lugar: unicos(ots.map(o => o.lugar).concat(registros.map(r => r.lugar)))
      }
    };
  }

  function unicos(a) {
    return Array.from(new Set(a.filter(Boolean))).sort((x, y) => x.localeCompare(y, 'es'));
  }

  function enRango(d, r) {
    if (!r || (!r.desde && !r.hasta)) return true;
    if (!d) return false;
    return (!r.desde || d >= r.desde) && (!r.hasta || d <= r.hasta);
  }

  function pasaDims(x, F, dims) {
    if (F.grupo !== '*' && x.grupo !== F.grupo) return false;
    for (const d of dims) if (F[d].length && !F[d].includes(x[d])) return false;
    return true;
  }

  function filtrarOTs(M, F, rango) {
    return M.ots.filter(o => pasaDims(o, F, ['sector', 'operario', 'tipo', 'criticidad', 'estado', 'lugar']) && enRango(o.fecha, rango));
  }

  function filtrarRegistros(M, F, rango) {
    return M.registros.filter(r => pasaDims(r, F, ['sector', 'operario', 'tipo', 'criticidad', 'estado', 'lugar']) && enRango(r.fecha, rango));
  }

  function filtrarCierres(M, F, rango, otsVisibles) {
    const ids = new Set(otsVisibles.map(o => o.id));
    return M.cierres.filter(k => ids.has(k.ot) && enRango(k.fin || k.ini, rango));
  }

  function sumaPor(arr, clv, valor) {
    const m = new Map();
    arr.forEach(x => {
      const k = typeof clv === 'function' ? clv(x) : x[clv];
      if (!k) return;
      m.set(k, (m.get(k) || 0) + (valor ? valor(x) : 1));
    });
    return m;
  }

  function kpis(M, F, rango) {
    const ots = filtrarOTs(M, F, rango);
    const regs = filtrarRegistros(M, F, rango);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const abiertasActuales = filtrarOTs(M, F, null).filter(o => o.abierta);
    const edades = abiertasActuales.filter(o => o.fecha).map(o => Math.max(0, Math.round((hoy - o.fecha) / 86400000)));
    const entregadas = ots.filter(o => !o.abierta).length;
    const hh = regs.reduce((s, r) => s + r.horas, 0);
    const incid = regs.filter(r => r.tipoMotivo === 'Incidencia').length;
    const paradas = regs.filter(r => r.tipoMotivo !== 'Finalización').length;
    return {
      total: ots.length,
      entregadas,
      cumplimiento: ots.length ? entregadas / ots.length : null,
      criticasAbiertas: abiertasActuales.filter(o => o.criticidad === 'Alta').length,
      abiertas: abiertasActuales.length,
      antiguedad: edades.length ? edades.reduce((a, b) => a + b, 0) / edades.length : null,
      antiguedadMax: edades.length ? Math.max.apply(null, edades) : null,
      hh,
      tramos: regs.length,
      incidencias: incid,
      paradas,
      pctIncidencias: paradas ? incid / paradas : null
    };
  }

  function semanaDe(d) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const dia = (x.getDay() + 6) % 7;
    x.setDate(x.getDate() - dia);
    return x;
  }

  function tendencia(M, F, rango) {
    const ots = filtrarOTs(M, F, null);
    const fechas = ots.map(o => o.fecha).filter(Boolean).concat(ots.map(o => o.fin).filter(Boolean));
    if (!fechas.length) return { etiquetas: [], creadas: [], entregadas: [], escala: 'mes' };
    const desde = rango && rango.desde ? rango.desde : new Date(Math.min.apply(null, fechas));
    const hasta = rango && rango.hasta ? rango.hasta : new Date(Math.max.apply(null, fechas));
    const dias = (hasta - desde) / 86400000;
    const escala = dias <= 75 ? 'semana' : 'mes';
    const cubeta = d => escala === 'semana' ? semanaDe(d).getTime() : new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    const claves = [];
    let cur = new Date(cubeta(desde));
    while (cur <= hasta) {
      claves.push(cur.getTime());
      cur = escala === 'semana' ? new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 7) : new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
    }
    const idx = new Map(claves.map((k, i) => [k, i]));
    const creadas = claves.map(() => 0);
    const entregadas = claves.map(() => 0);
    ots.forEach(o => {
      if (o.fecha && enRango(o.fecha, { desde, hasta })) { const i = idx.get(cubeta(o.fecha)); if (i != null) creadas[i]++; }
      if (!o.abierta && o.fin && enRango(o.fin, { desde, hasta })) { const i = idx.get(cubeta(o.fin)); if (i != null) entregadas[i]++; }
    });
    const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const etiquetas = claves.map(k => { const d = new Date(k); return escala === 'semana' ? d.getDate() + ' ' + MES[d.getMonth()] : MES[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2); });
    return { etiquetas, creadas, entregadas, escala };
  }

  function diasEntrega(o) {
    if (o.abierta || !o.fecha || !o.fin) return null;
    return Math.max(0, Math.round((o.fin - o.fecha) / 86400000));
  }

  function cuartiles(v) {
    const a = v.slice().sort((x, y) => x - y);
    const q = p => {
      const i = (a.length - 1) * p;
      const lo = Math.floor(i);
      return a[lo] + (a[Math.min(a.length - 1, lo + 1)] - a[lo]) * (i - lo);
    };
    const q1 = q(0.25);
    const q3 = q(0.75);
    const iqr = q3 - q1;
    const dentro = a.filter(x => x >= q1 - 1.5 * iqr && x <= q3 + 1.5 * iqr);
    return { n: a.length, min: a[0], max: a[a.length - 1], q1, med: q(0.5), q3, media: a.reduce((s, x) => s + x, 0) / a.length, bigoteMin: dentro[0], bigoteMax: dentro[dentro.length - 1], atipicos: a.filter(x => x < q1 - 1.5 * iqr || x > q3 + 1.5 * iqr) };
  }

  function reasignaciones(M) {
    const ids = new Set(M.ots.filter(o => !o.sinId).map(o => o.id));
    const links = [];
    M.ots.forEach(o => {
      const refs = ((o.desc || '') + ' ').toUpperCase().match(/OTT[IRO]-\d{4}-\d{2,3}-[A-Z]/g) || [];
      refs.forEach(r => { if (r !== o.id && ids.has(r)) links.push({ origen: r, destino: o.id }); });
    });
    return links;
  }

  function perdidasIncidencia(regs) {
    const orden = regs.filter(r => r.fecha && r.ini != null && r.fin != null).slice().sort((a, b) => a.operario.localeCompare(b.operario) || (a.fecha - b.fecha) || (a.ini - b.ini));
    const out = new Map();
    orden.forEach((r, i) => {
      if (r.tipoMotivo !== 'Incidencia') return;
      const x = out.get(r.operario) || { horas: 0, medidas: 0, sinReanudar: 0 };
      let sig = null;
      for (let j = i + 1; j < orden.length; j++) {
        const y = orden[j];
        if (y.operario !== r.operario || y.fecha.getTime() !== r.fecha.getTime()) break;
        if (y.ini >= r.fin) { sig = y; break; }
      }
      if (sig) { x.horas += (sig.ini - r.fin) / 60; x.medidas++; } else x.sinReanudar++;
      out.set(r.operario, x);
    });
    return out;
  }

  return {
    diasEntrega, cuartiles, reasignaciones, perdidasIncidencia,
    GRUPOS, GRUPO_CORTO, ESTADOS, CRITICIDADES, clave, limpio,
    parseFecha, parseHora, parseDuracion, normalizar,
    filtrarOTs, filtrarRegistros, filtrarCierres, sumaPor, kpis, tendencia, enRango
  };
})();

if (typeof module !== 'undefined') module.exports = Datos;
