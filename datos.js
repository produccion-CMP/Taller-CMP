'use strict';

const Datos = (() => {
  const GRUPOS = ['Mantenimiento Industrial', 'Mantenimiento Vehicular', 'Agro'];
  const GRUPO_CORTO = { 'Mantenimiento Industrial': 'Industrial', 'Mantenimiento Vehicular': 'Vehicular', 'Agro': 'Agro' };
  const PREFIJO_GRUPO = { OTTI: 'Mantenimiento Industrial', OTTR: 'Mantenimiento Vehicular', OTTO: 'Agro' };
  const SUFIJO_TIPO = { M: 'Mecanizado', F: 'Fabricación', R: 'Reparación', C: 'Modificación' };
  const ESTADOS = ['Entregado', 'En curso', 'Pendiente', 'No entregado'];
  const CRITICIDADES = ['Alta', 'Media', 'Baja'];
  const ESTADOS_PASO = ['Pendiente', 'En curso', 'Terminado'];
  const COMPUTOS = ['Trabajo', 'Parada', 'Demora de tercero', 'Interrupción'];
  function computoDefecto(motivo, tipo) {
    const k = clave(motivo);
    if (clave(tipo) === 'finalizacion' || /^trabajofinalizado|^pasoterm|^findejornada|^pausa$/.test(k)) return 'Trabajo';
    if (/^trabajodetercero/.test(k)) return 'Demora de tercero';
    if (/^interrupcion|^tareaasignadaporeldueno/.test(k)) return 'Interrupción';
    return 'Parada';
  }
  const esParada = r => r.computo === 'Parada';

  const clave = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const limpio = s => String(s == null ? '' : s).replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
  const SIN_MAQ = 'Sin máquina';
  const sinMaq = m => /^(ninguno|ninguna|sinmaquina|nousa|na)?$/.test(clave(m));

  const CORRECCIONES = {
    sector: { derscarga: 'Descarga', descarga: 'Descarga', produccion: 'Producción', matriceria: 'Matricería', secadero: 'Secadero', secaderomp: 'Secadero MP', rodados: 'Rodados', carga: 'Carga', silo: 'Silo', taller: 'Taller', insumo: 'Insumo' },
    tipo: { mantenimietno: 'Mantenimiento', mantenimiento: 'Mantenimiento', fabricacion: 'Fabricación', reparacion: 'Reparación', modificaciones: 'Modificación', modificacion: 'Modificación', mecanizado: 'Mecanizado' },
    lugar: { tallecevil: 'Taller Cevil', tallercevil: 'Taller Cevil', talleryb: 'Taller YB', tallercevilyb: 'Taller Cevil / YB' },
    motivo: { pasotermiando: 'Paso terminado', pasoterminado: 'Paso terminado' },
    grupo: { mantenimientoindustrial: 'Mantenimiento Industrial', mantenimientovehicular: 'Mantenimiento Vehicular', agro: 'Agro', otros: 'Agro' },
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
    return p || (g || 'Agro');
  }

  function tipoDeSufijo(id) {
    const m = (id || '').match(/-([A-Z])$/);
    return m ? (SUFIJO_TIPO[m[1]] || '') : '';
  }

  function firmaFila(fila) {
    const v = (fila || []).map(x => String(x == null ? '' : x).trim());
    while (v.length && !v[v.length - 1]) v.pop();
    const t = v.join('\u0001');
    let h = 5381;
    for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36) + '-' + t.length.toString(36);
  }

  function claveCalidad(x) { return x.hoja + '|' + x.firma + '|' + clave(x.problema); }

  function normalizar(crudo) {
    const H = crudo.hojas || {};
    const calidad = [];
    const nota = (hoja, fila, problema) => {
      const t = H[hoja] || [];
      const f = t[fila - 1] || [];
      calidad.push({ hoja, fila, problema, cab: (t[0] || []).slice(), valores: f.slice(), firma: firmaFila(f) });
    };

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
        o.entregada = o.estado === 'Entregado';
        o.abierta = o.estado !== 'Entregado' && o.estado !== 'No entregado';
        if (!id && fecha && limpio(val(f, c.lugar))) nota('O.T. Taller de YB', i + 2, 'Fila completa pero sin N° de OT');
        if (clave(tipoCrudo) === 'mantenimietno') nota('O.T. Taller de YB', i + 2, 'Tipo de trabajo mal escrito («Mantenimietno»)');
        if (id && otPorId.has(id)) nota('O.T. Taller de YB', i + 2, 'N° de OT repetido: ' + id);
        if (o.otMant && !/^OTI-\d{4}-\d{3}$/.test(o.otMant)) nota('O.T. Taller de YB', i + 2, 'OT de mantenimiento asociada con formato distinto: ' + o.otMant);
        ots.push(o);
        if (id) otPorId.set(id, o);
      });
    }

    const motivoTipo = new Map();
    const motivoComp = new Map();
    const tMot = H['MotivosParadas'] || [];
    const jComp = tMot.length ? tMot[0].findIndex(h => clave(h) === 'computo') : -1;
    tMot.slice(1).forEach(f => {
      if (!limpio(f[0])) return;
      const k = clave(corregir('motivo', f[0]));
      motivoTipo.set(k, limpio(f[1]) || 'Otro');
      motivoComp.set(k, (jComp >= 0 && COMPUTOS.includes(limpio(f[jComp]))) ? limpio(f[jComp]) : computoDefecto(f[0], f[1]));
    });

    const registros = [];
    const tReg = H['RegistroProgresoDiario'] || [];
    if (tReg.length) {
      const c = columnas(tReg[0], {
        ot: ['not'], asignado: ['operarioasignado'], sector: ['sector'], tipo: ['tipodetrabajo'], maquina: ['maquinausada'],
        operario: ['operario'], fecha: ['fecha'], ini: ['horainicio', 'horaincio'], avance: ['descripciondeavance'],
        fin: ['horaparada'], motivo: ['motivoparada'], lugar: ['lugardetrabajo'], paso: ['paso'], control: ['control']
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
        const control = limpio(val(f, c.control));
        if (control && !/^justificacion/i.test(clave(control))) nota('RegistroProgresoDiario', i + 2, 'Control de hora: ' + control);
        const r = {
          control,
          ot, fecha, ini, fin, horas,
          grupo: o ? o.grupo : grupoDe(ot, ''),
          asignado: limpio(val(f, c.asignado)) || (o ? o.operario : ''),
          sector: corregir('sector', val(f, c.sector)) || (o ? o.sector : ''),
          equipo: o ? o.equipo : '',
          maquina: sinMaq(val(f, c.maquina)) ? '' : limpio(val(f, c.maquina)), operario: limpio(val(f, c.operario)),
          avance: limpio(val(f, c.avance)), motivo,
          tipoMotivo: motivoTipo.get(clave(motivo)) || (motivo ? 'Otro' : ''),
          computo: motivoComp.get(clave(motivo)) || (motivo ? computoDefecto(motivo, '') : 'Trabajo'),
          lugar: corregir('lugar', val(f, c.lugar)),
          tipo: (o && o.tipo) || corregir('tipo', val(f, c.tipo)) || tipoDeSufijo(ot),
          criticidad: o ? o.criticidad : '', estado: o ? o.estado : '',
          paso: ((limpio(val(f, c.paso)).match(/^P\d+/i) || [''])[0]).toUpperCase()
        };
        r.externo = clave(r.operario) === 'tercero';
        r.perdida = r.computo === 'Parada';
        r.demora = r.computo === 'Demora de tercero';
        r.interrupcion = r.computo === 'Interrupción';
        r.efectivas = r.computo === 'Trabajo' ? horas : 0;
        r.maqH = r.computo === 'Trabajo' && r.maquina ? horas : 0;
        r.hh = r.demora ? 0 : horas;
        registros.push(r);
        if (o) {
          o.hh += r.hh;
          o.demora = (o.demora || 0) + (r.demora ? horas : 0);
          o.parada = (o.parada || 0) + (r.perdida ? horas : 0);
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

    registros.forEach(r => {
      if (r.tipoMotivo !== 'Finalización' || !r.fecha) return;
      const o = otPorId.get(r.ot);
      if (!o) return;
      const t = new Date(r.fecha.getTime() + ((r.fin != null ? r.fin : r.ini || 0) * 60000));
      if (!o.finTrabajo || t > o.finTrabajo) { o.finTrabajo = t; o.finPor = r.operario; }
    });
    const jornadas = new Map();
    (H['Jornadas'] || []).slice(1).forEach(f => {
      const fe = parseFecha(val(f, 0));
      const op = limpio(f[1]);
      const a = parseHora(val(f, 2));
      const z = parseHora(val(f, 3));
      if (!(fe && op && a != null && z != null)) return;
      const fin = z <= a ? z + 1440 : z;
      let cierre = parseHora(val(f, 6));
      if (cierre != null && cierre < a - 60) cierre += 1440;
      const extraH = Number(String(val(f, 8)).replace(',', '.')) || 0;
      jornadas.set(fe.getTime() + '|' + op, { fecha: fe, operario: op, ini: a, fin, cierre, ubicacion: limpio(val(f, 7)), extraH, estadoExtra: limpio(val(f, 9)), validoExtra: limpio(val(f, 10)), controlCierre: limpio(val(f, 11)) });
    });
    const justificaciones = [];
    (H['Justificaciones'] || []).slice(1).forEach(f => {
      const fe = parseFecha(val(f, 1));
      const a = parseHora(val(f, 3));
      const z = parseHora(val(f, 4));
      const id = limpio(f[0]);
      if (!id || !fe || a == null || z == null) return;
      justificaciones.push({ id, fecha: fe, operario: limpio(f[2]), desde: a, hasta: z, horas: (z - a) / 60, motivo: limpio(val(f, 6)), detalle: limpio(val(f, 7)), ot: idOT(val(f, 8)), estado: limpio(val(f, 9)) || 'Pendiente', registro: limpio(val(f, 10)), registrado: limpio(val(f, 11)), valido: limpio(val(f, 12)), validado: limpio(val(f, 13)), obs: limpio(val(f, 14)), control: limpio(val(f, 15)), filaReg: limpio(val(f, 16)) });
    });
    const diasJustificados = new Map();
    (H['Días sin registro OT'] || []).slice(1).forEach(f => {
      const id = limpio(f[0]);
      const ot = idOT(f[1]);
      const fe = parseFecha(f[2]);
      if (!id || !ot || !fe) return;
      diasJustificados.set(ot + '|' + fe.getTime(), { id, ot, fecha: fe, operario: limpio(f[3]), motivo: limpio(f[4]), otRel: idOT(f[5]), detalle: limpio(f[6]), registro: limpio(f[7]) });
    });
    const materialesOT = [];
    const tMat = H['Materiales OT'] || [];
    tMat.slice(1).forEach(f => {
      const ot = idOT(val(f, 0));
      if (!ot || !limpio(f[2])) return;
      const m = { ot, filaCierre: Number(limpio(f[1])) || 0, material: limpio(f[2]), cantidad: Number(limpio(f[3]).replace(/\./g, '').replace(',', '.')) || 0, unidad: limpio(f[4]), fecha: parseFecha(val(f, 5)) };
      materialesOT.push(m);
      const o = otPorId.get(ot);
      if (o) (o.materiales = o.materiales || []).push(m);
    });
    ots.forEach(o => {
      if (o.finTrabajo) o.fin = o.finTrabajo;
      if (!o.abierta && !o.fin) o.fin = o.ultimoTramo || o.fecha;
      o.pendienteCierre = o.abierta && !!o.finTrabajo;
    });

    const competencias = { maquinas: [], operarios: [], ninguna: 'Ninguna' };
    const tOp = H['Operarios'] || [];
    const iEnc = tOp.findIndex(f => clave(f[0]) === 'operario');
    if (iEnc >= 0) {
      const enc = tOp[iEnc].map(limpio);
      competencias.maquinas = enc.slice(1).filter(m => m && !sinMaq(m));
      competencias.ninguna = enc.find(m => clave(m) === 'ninguna') || enc.slice(1).find(m => m && sinMaq(m)) || 'Ninguna';
      tOp.slice(iEnc + 1).forEach(f => {
        const nombre = limpio(f[0]);
        if (!nombre) return;
        const niveles = {};
        competencias.maquinas.concat([competencias.ninguna]).forEach(m => {
          const j = enc.indexOf(m);
          niveles[m] = j >= 0 ? Number(String(f[j] || '0').replace(',', '.')) || 0 : 0;
        });
        competencias.operarios.push({ nombre, niveles });
      });
    }

    const terminal = r => /^pasoterm/.test(clave(r.motivo)) || r.tipoMotivo === 'Finalización';
    const pasos = [];
    const otPorFila = new Map(ots.map(o => [o.fila, o]));
    (H['Pasos OT'] || []).slice(1).forEach(f => {
      const id = limpio(f[0]).toUpperCase();
      if (!/^P\d+$/.test(id)) return;
      const clv = limpio(f[1]).toUpperCase();
      const mPre = clv.match(/^PRE:(\d+)$/);
      const o = mPre ? otPorFila.get(Number(mPre[1])) : otPorId.get(clv);
      const hEst = Number(limpio(f[6]).replace(/\./g, '').replace(',', '.'));
      const x = {
        id, n: Number(id.slice(1)), clave: clv, ot: o ? o.id : clv, etapa: Math.max(1, Number(limpio(f[2])) || 1), tarea: limpio(f[3]), maquina: limpio(f[4]),
        responsable: limpio(f[5]), horasEst: limpio(f[6]) && isFinite(hEst) ? hEst : null, estadoHoja: limpio(f[7]), notas: limpio(f[8]),
        horas: 0, tramos: 0, regs: [], estado: 'Pendiente'
      };
      pasos.push(x);
      if (o) (o.pasos = o.pasos || []).push(x);
    });
    const pasoPorId = new Map(pasos.map(x => [x.id, x]));
    registros.forEach(r => {
      const x = r.paso && pasoPorId.get(r.paso);
      if (!x) return;
      x.horas += r.horas;
      x.tramos++;
      x.regs.push(r);
      r.tarea = x.tarea;
    });
    pasos.forEach(x => {
      x.regs.sort((a, b) => (a.fecha || 0) - (b.fecha || 0) || (a.ini || 0) - (b.ini || 0));
      const ult = x.regs[x.regs.length - 1];
      x.ultimo = ult || null;
      x.estado = ult ? (terminal(ult) ? 'Terminado' : 'En curso') : (ESTADOS_PASO.includes(x.estadoHoja) ? x.estadoHoja : 'Pendiente');
    });
    ots.forEach(o => { if (o.pasos) o.pasos.sort((a, b) => a.etapa - b.etapa || a.n - b.n); });

    const maquinas = unicos((H['Maquinas'] || []).slice(1).map(f => limpio(f[0])).filter(x => x && !sinMaq(x)));
    const motivos = tMot.slice(1).filter(f => limpio(f[0])).map(f => ({ motivo: limpio(f[0]), tipo: limpio(f[1]) || 'Otro', computo: motivoComp.get(clave(corregir('motivo', f[0]))) || 'Trabajo' }));
    const operariosForm = unicos(competencias.operarios.map(o => o.nombre).filter(n => clave(n) !== 'tercero').concat(registros.map(r => r.operario)).filter(n => !/^Operario [A-Z]\d*$/.test(n)));

    return {
      ots, registros, cierres, competencias, calidad, omitidos: new Map((crudo.omitidos || []).map(x => [x[0], { motivo: x[1], usuario: x[2], fecha: x[3] }])), pasos,
      materialesOT, jornadas, justificaciones, diasJustificados, bloqueos: leerBloqueos(H['Bloqueos OT'], registros), textos: crudo.textos || [],
      justSinOT: crudo.justSinOT || ['Tarea asignada por el dueño', 'Sin trabajo disponible', 'Permiso', 'Médico', 'Capacitación', 'Reunión', 'Llegada tarde', 'Retiro anticipado'],
      materiales: (crudo.materiales || []).filter(x => !/^(ninguno|varios)$/.test(clave(x[0]))).map(x => ({ material: x[0], unidad: x[1] || 'u' })).sort((a, b) => a.material.localeCompare(b.material, 'es')),
      unidades: crudo.unidades || ['u'],
      version: crudo.version || '',
      tareas: (crudo.tareas || []).map(x => ({ tarea: x[0], maquina: x[1] })).sort((a, b) => a.tarea.localeCompare(b.tarea, 'es')),
      sectoresDe: (crudo.sectores || []).reduce((m, x) => { (m[x[1]] = m[x[1]] || []).push(x[0]); return m; }, {}),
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

  function filtrarRegistros(M, F, rango, conExternos) {
    return M.registros.filter(r => (conExternos || !r.externo) && pasaDims(r, F, ['sector', 'operario', 'tipo', 'criticidad', 'estado', 'lugar']) && enRango(r.fecha, rango));
  }
  const esTercero = nombre => clave(nombre) === 'tercero';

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

  function fechaHora(txt) {
    const t = limpio(txt);
    if (!t) return null;
    const f = parseFecha(t.split(/\s+/)[0]);
    if (!f) return null;
    const h = parseHora(t.split(/\s+/).slice(1).join(' '));
    return new Date(f.getTime() + (h || 0) * 60000);
  }

  function leerBloqueos(tabla, registros) {
    const out = [];
    (tabla || []).slice(1).forEach(f => {
      const id = limpio(f[0]);
      const desde = fechaHora(f[3]);
      if (!id || !desde) return;
      out.push({ id, ot: idOT(f[1]), motivo: limpio(f[2]), desde, hasta: fechaHora(f[4]), detalle: limpio(f[5]), registro: limpio(f[6]), desbloqueo: limpio(f[8]), detalleDes: limpio(f[10]), historico: false });
    });
    registros.forEach((r, i) => {
      if (!(r.perdida || r.demora) || !r.fecha || r.ini == null || r.fin == null || !r.ot) return;
      const fin = r.fin < r.ini ? r.fin + 1440 : r.fin;
      out.push({ id: 'H' + i, ot: r.ot, motivo: r.motivo, desde: new Date(r.fecha.getTime() + r.ini * 60000), hasta: new Date(r.fecha.getTime() + fin * 60000), detalle: r.avance, registro: r.operario, historico: true });
    });
    return out;
  }

  const DIA_MS = 86400000;
  const CAT_OT = ['', 'trabajo', 'bloqueada', 'interrumpida', 'otraOT', 'ausencia', 'sinRegistro'];
  const CAT_OP = ['', 'trabajo', 'interrupcion', 'parado', 'ausencia', 'sinRegistro'];

  function indiceTiempo(M) {
    if (M._idxT) return M._idxT;
    const porOpDia = new Map();
    const porOTDia = new Map();
    const add = (m, k, x) => { const l = m.get(k); if (l) l.push(x); else m.set(k, [x]); };
    M.registros.forEach(r => {
      if (!r.fecha || r.ini == null || r.fin == null) return;
      const iv = { r, a: r.ini, z: r.fin <= r.ini ? r.fin + 1440 : r.fin };
      add(porOpDia, r.operario + '|' + r.fecha.getTime(), iv);
      if (r.ot) add(porOTDia, r.ot + '|' + r.fecha.getTime(), iv);
    });
    const interr = new Set(M.form.motivos.filter(m => m.computo === 'Interrupción').map(m => m.motivo).concat(['Tarea asignada por el dueño']));
    const jusOpDia = new Map();
    M.justificaciones.forEach(j => { if (j.estado !== 'Rechazada') add(jusOpDia, j.operario + '|' + j.fecha.getTime(), j); });
    const blqOT = new Map();
    M.bloqueos.forEach(b => add(blqOT, b.ot, b));
    M._idxT = { porOpDia, porOTDia, jusOpDia, blqOT, interr, ventanas: new Map() };
    return M._idxT;
  }

  function ventanaOp(M, op, t) {
    const I = indiceTiempo(M);
    const k = op + '|' + t;
    if (I.ventanas.has(k)) return I.ventanas.get(k);
    let w = null;
    const j = M.jornadas.get(k);
    if (j) w = [j.ini, Math.min(j.fin, 1440)];
    else {
      const l = (I.porOpDia.get(k) || []).filter(x => !x.r.externo);
      if (l.length) {
        const a = Math.min(...l.map(x => x.a));
        w = [a, Math.min(1440, Math.max(a + 480, ...l.map(x => Math.min(x.z, 1440))))];
      }
    }
    I.ventanas.set(k, w);
    return w;
  }

  function pintar(arr, a, z, v, w) {
    const i0 = Math.max(Math.floor(a), w[0]);
    const i1 = Math.min(Math.ceil(z), w[1]);
    for (let i = i0; i < i1; i++) arr[i] = v;
  }

  function diaInicio(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); }

  function limitesOT(o, rango, ahora) {
    let ini = o.fecha || o.primerTramo;
    if (o.primerTramo && (!ini || o.primerTramo < ini)) ini = o.primerTramo;
    if (!ini) return null;
    let fin = o.abierta ? ahora : (o.fin || o.ultimoTramo || ahora);
    if (o.ultimoTramo && o.ultimoTramo > fin) fin = o.ultimoTramo;
    let d0 = diaInicio(ini);
    let d1 = diaInicio(fin);
    if (rango && rango.desde) d0 = Math.max(d0, rango.desde.getTime());
    if (rango && rango.hasta) d1 = Math.min(d1, diaInicio(rango.hasta));
    return d1 < d0 ? null : [d0, d1];
  }

  function tiempoOT(M, o, rango, ahora) {
    ahora = ahora || new Date();
    const op = o.operario;
    const res = { ot: o.id, operario: op, trabajo: 0, bloqueada: 0, interrumpida: 0, otraOT: 0, ausencia: 0, sinRegistro: 0, total: 0, porMotivo: new Map(), dias: 0 };
    if (!op || clave(op) === 'tercero') return res;
    const lim = limitesOT(o, rango, ahora);
    if (!lim) return res;
    const I = indiceTiempo(M);
    const blq = I.blqOT.get(o.id) || [];
    const hoyT = diaInicio(ahora);
    const minAhora = ahora.getHours() * 60 + ahora.getMinutes();
    const cat = new Uint8Array(1440);
    const mot = new Array(1440);
    for (let t = lim[0]; t <= lim[1]; t = diaInicio(t + DIA_MS + 3600000)) {
      let w = ventanaOp(M, op, t);
      if (!w) continue;
      if (t === hoyT) w = [w[0], Math.min(w[1], minAhora)];
      if (w[1] <= w[0]) continue;
      res.dias++;
      cat.fill(0);
      for (let i = w[0]; i < w[1]; i++) cat[i] = 6;
      const k = op + '|' + t;
      (I.jusOpDia.get(k) || []).forEach(j => { if (!I.interr.has(j.motivo)) pintar(cat, j.desde, j.hasta, 5, w); });
      (I.porOpDia.get(k) || []).forEach(x => { if (x.r.ot !== o.id && x.r.computo === 'Trabajo') pintar(cat, x.a, x.z, 4, w); });
      (I.porOpDia.get(k) || []).forEach(x => { if (x.r.interrupcion) pintar(cat, x.a, x.z, 3, w); });
      (I.jusOpDia.get(k) || []).forEach(j => { if (I.interr.has(j.motivo)) pintar(cat, j.desde, j.hasta, 3, w); });
      blq.forEach(b => {
        const fin = b.hasta || ahora;
        if (b.desde.getTime() >= t + DIA_MS || fin.getTime() <= t) return;
        const a = Math.max(0, (b.desde.getTime() - t) / 60000);
        const z = Math.min(1440, (fin.getTime() - t) / 60000);
        const i0 = Math.max(Math.floor(a), w[0]);
        const i1 = Math.min(Math.ceil(z), w[1]);
        for (let i = i0; i < i1; i++) { if (cat[i] !== 1) { cat[i] = 2; mot[i] = b.motivo; } }
      });
      (I.porOTDia.get(o.id + '|' + t) || []).forEach(x => { if (x.r.computo === 'Trabajo') pintar(cat, x.a, x.z, 1, w); });
      for (let i = w[0]; i < w[1]; i++) {
        const c = cat[i];
        if (!c) continue;
        res[CAT_OT[c]] += 1;
        if (c === 2) res.porMotivo.set(mot[i], (res.porMotivo.get(mot[i]) || 0) + 1);
      }
    }
    CAT_OT.slice(1).forEach(c => { res[c] /= 60; res.total += res[c]; });
    res.porMotivo.forEach((v, kk) => res.porMotivo.set(kk, v / 60));
    res.detenida = res.bloqueada + res.interrumpida;
    return res;
  }

  function tiemposOTs(M, ots, rango, ahora) {
    const key = ots.map(o => o.id).join(',') + '|' + (rango && rango.desde ? rango.desde.getTime() : '') + '|' + (rango && rango.hasta ? rango.hasta.getTime() : '');
    if (M._tOT && M._tOT.key === key && Date.now() - M._tOT.t < 60000) return M._tOT.v;
    const v = ots.map(o => tiempoOT(M, o, rango, ahora)).filter(x => x.total > 0);
    M._tOT = { key, v, t: Date.now() };
    return v;
  }

  function tiempoOperario(M, op, rango, ahora) {
    ahora = ahora || new Date();
    const I = indiceTiempo(M);
    const res = { operario: op, trabajo: 0, interrupcion: 0, parado: 0, ausencia: 0, sinRegistro: 0, total: 0, dias: 0, fueraTurno: 0, paradoPorMotivo: new Map() };
    const dias = new Set();
    I.porOpDia.forEach((l, k) => { if (k.split('|')[0] === op) dias.add(Number(k.split('|')[1])); });
    M.jornadas.forEach((j, k) => { if (j.operario === op) dias.add(j.fecha.getTime()); });
    const hoyT = diaInicio(ahora);
    const minAhora = ahora.getHours() * 60 + ahora.getMinutes();
    const cat = new Uint8Array(1440);
    const mot = new Array(1440);
    dias.forEach(t => {
      if (rango && ((rango.desde && t < rango.desde.getTime()) || (rango.hasta && t > rango.hasta.getTime()))) return;
      let w = ventanaOp(M, op, t);
      if (!w) return;
      if (t === hoyT) w = [w[0], Math.min(w[1], minAhora)];
      if (w[1] <= w[0]) return;
      res.dias++;
      cat.fill(0);
      for (let i = w[0]; i < w[1]; i++) cat[i] = 5;
      const k = op + '|' + t;
      const js = I.jusOpDia.get(k) || [];
      const rs = I.porOpDia.get(k) || [];
      js.forEach(j => { if (!I.interr.has(j.motivo) && clave(j.motivo) !== 'sintrabajodisponible') pintar(cat, j.desde, j.hasta, 4, w); });
      rs.forEach(x => { if (x.r.perdida || x.r.demora) { const i0 = Math.max(Math.floor(x.a), w[0]); const i1 = Math.min(Math.ceil(x.z), w[1]); for (let i = i0; i < i1; i++) { cat[i] = 3; mot[i] = x.r.motivo; } } });
      js.forEach(j => { if (clave(j.motivo) === 'sintrabajodisponible' || (!I.interr.has(j.motivo) && j.ot)) { const i0 = Math.max(Math.floor(j.desde), w[0]); const i1 = Math.min(Math.ceil(j.hasta), w[1]); for (let i = i0; i < i1; i++) { cat[i] = 3; mot[i] = j.motivo; } } });
      rs.forEach(x => { if (x.r.interrupcion) pintar(cat, x.a, x.z, 2, w); });
      js.forEach(j => { if (I.interr.has(j.motivo)) pintar(cat, j.desde, j.hasta, 2, w); });
      rs.forEach(x => { if (x.r.computo === 'Trabajo') pintar(cat, x.a, x.z, 1, w); });
      for (let i = w[0]; i < w[1]; i++) {
        const c = cat[i];
        if (!c) continue;
        res[CAT_OP[c]] += 1;
        if (c === 3) res.paradoPorMotivo.set(mot[i], (res.paradoPorMotivo.get(mot[i]) || 0) + 1);
      }
      rs.forEach(x => { if (x.r.computo === 'Trabajo') res.fueraTurno += Math.max(0, Math.min(x.z, w[0]) - x.a) + Math.max(0, x.z - Math.max(x.a, w[1])); });
    });
    CAT_OP.slice(1).forEach(c => { res[c] /= 60; res.total += res[c]; });
    res.fueraTurno /= 60;
    res.paradoPorMotivo.forEach((v, kk) => res.paradoPorMotivo.set(kk, v / 60));
    return res;
  }

  function diasHabiles(a, b) {
    let n = 0;
    for (let t = diaInicio(a); t < diaInicio(b); t = diaInicio(t + DIA_MS + 3600000)) { const d = new Date(t).getDay(); if (d !== 0 && d !== 6) n++; }
    return n;
  }

  const DSR_OTRA_OT = 'Avance en otra OT';
  const DSR_EXTRA = ['Feriado o día no laborable', 'Ausencia del operario'];
  const DSR_DIAS = 31;

  function diasSinRegistro(M, ahora, cubiertos) {
    ahora = ahora || new Date();
    const hoyT = diaInicio(ahora);
    const lim = hoyT - DSR_DIAS * DIA_MS;
    const I = indiceTiempo(M);
    const cubre = new Set(cubiertos || []);
    const porOT = new Map();
    M.registros.forEach(r => {
      if (!r.ot || !r.fecha) return;
      const t = r.fecha.getTime();
      let m = porOT.get(r.ot);
      if (!m) porOT.set(r.ot, m = new Map());
      const l = m.get(t);
      if (l) l.push(r); else m.set(t, [r]);
    });
    const out = [];
    M.ots.forEach(o => {
      if (o.sinId || !o.operario || esTercero(o.operario)) return;
      const dias = porOT.get(o.id);
      if (!dias || dias.size < 2) return;
      const ts = [...dias.keys()].sort((a, b) => a - b);
      const blq = (I.blqOT.get(o.id) || []).filter(b => !b.historico);
      for (let i = 0; i < ts.length - 1; i++) {
        if (ts[i + 1] <= lim) continue;
        const cand = unicos([o.operario].concat(dias.get(ts[i]).map(r => r.operario), dias.get(ts[i + 1]).map(r => r.operario)).filter(x => x && !esTercero(x)));
        for (let t = diaInicio(ts[i] + DIA_MS + 3600000); t < ts[i + 1]; t = diaInicio(t + DIA_MS + 3600000)) {
          if (t < lim || t >= hoyT || new Date(t).getDay() === 0) continue;
          const k = o.id + '|' + t;
          if (cubre.has(k) || M.diasJustificados.has(k)) continue;
          if (blq.some(b => b.desde.getTime() < t + DIA_MS && (b.hasta || ahora).getTime() > t)) continue;
          let sug = null;
          for (const op of cand) {
            const hs = new Map();
            (I.porOpDia.get(op + '|' + t) || []).forEach(x => { if (x.r.ot && x.r.ot !== o.id && x.r.computo === 'Trabajo') hs.set(x.r.ot, (hs.get(x.r.ot) || 0) + (x.z - x.a) / 60); });
            if (hs.size) { sug = { operario: op, otras: [...hs].map(([ot, horas]) => ({ ot, horas })).sort((a, b) => b.horas - a.horas) }; break; }
          }
          const jus = sug ? null : (I.jusOpDia.get(o.operario + '|' + t) || []).slice().sort((a, b) => (b.hasta - b.desde) - (a.hasta - a.desde))[0];
          out.push({
            ot: o.id, o, t, fecha: new Date(t), operario: sug ? sug.operario : o.operario,
            otras: sug ? sug.otras : [], otRel: sug ? sug.otras[0].ot : '', motivo: sug ? DSR_OTRA_OT : (jus ? jus.motivo : ''),
            previo: new Date(ts[i]), siguiente: new Date(ts[i + 1])
          });
        }
      }
    });
    return out.sort((a, b) => b.t - a.t || a.ot.localeCompare(b.ot));
  }

  function bloqueosVigentes(M, ahora) {
    ahora = ahora || new Date();
    const otMap = new Map(M.ots.map(o => [o.id, o]));
    return M.bloqueos.filter(b => !b.historico && !b.hasta).map(b => {
      const o = otMap.get(b.ot);
      const h = o ? horasBloqueo(M, o, b, ahora) : 0;
      return Object.assign({}, b, { o, habiles: diasHabiles(b.desde, ahora), horas: h });
    }).sort((x, y) => x.desde - y.desde);
  }

  function horasBloqueo(M, o, b, ahora) {
    ahora = ahora || new Date();
    if (!o.operario) return 0;
    const fin = b.hasta || ahora;
    let m = 0;
    for (let t = diaInicio(b.desde); t <= diaInicio(fin); t = diaInicio(t + DIA_MS + 3600000)) {
      const w = ventanaOp(M, o.operario, t);
      if (!w) continue;
      const a = Math.max(w[0], (b.desde.getTime() - t) / 60000);
      const z = Math.min(w[1], (fin.getTime() - t) / 60000);
      if (z > a) m += z - a;
    }
    return m / 60;
  }

  const HUECO_MIN = 10;
  const PLAZO_JUST_H = 48;

  function unir(iv) {
    const a = iv.filter(x => x[1] > x[0]).sort((x, y) => x[0] - y[0]);
    const out = [];
    a.forEach(x => { const u = out[out.length - 1]; if (u && x[0] <= u[1]) u[1] = Math.max(u[1], x[1]); else out.push([x[0], x[1]]); });
    return out;
  }

  function diaJornada(M, j, extras, ahora) {
    const t = j.fecha.getTime();
    const regs = M.registros.filter(r => r.operario === j.operario && r.fecha && r.fecha.getTime() === t && r.ini != null && r.fin != null);
    const ivReg = regs.map(r => [r.ini, r.fin < r.ini ? r.fin + 1440 : r.fin]);
    const jus = M.justificaciones.filter(x => x.operario === j.operario && x.fecha.getTime() === t);
    const cubre = jus.filter(x => x.estado !== 'Rechazada').map(x => [x.desde, x.hasta]);
    const ext = (extras || []).filter(x => x.operario === j.operario && x.fecha === t).map(x => [x.desde, x.hasta]);
    const hoyT = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime();
    const minAhora = ahora.getHours() * 60 + ahora.getMinutes();
    const tope = t === hoyT ? (j.cierre != null ? j.fin : Math.min(j.fin, minAhora)) : t > hoyT ? j.ini : j.fin;
    const cub = unir(ivReg.concat(cubre, ext).map(x => [Math.max(x[0], j.ini), Math.min(x[1], tope)]));
    const huecos = [];
    let cur = j.ini;
    cub.forEach(x => { if (x[0] - cur >= HUECO_MIN) huecos.push([cur, x[0]]); cur = Math.max(cur, x[1]); });
    if (tope - cur >= HUECO_MIN) huecos.push([cur, tope]);
    const extraCalc = unir(ivReg.map(x => [Math.max(x[0], j.fin), x[1]])).reduce((s, x) => s + Math.max(0, x[1] - x[0]), 0) / 60;
    const extraH = Math.max(j.extraH || 0, j.cierre != null ? Math.max(0, j.cierre - j.fin) / 60 : 0, extraCalc);
    const lista = huecos.filter(x => x[1] <= 1440).map(x => {
      const fin = new Date(t + x[1] * 60000);
      return { operario: j.operario, fecha: j.fecha, desde: x[0], hasta: x[1], horas: (x[1] - x[0]) / 60, vencido: ahora - fin > PLAZO_JUST_H * 3600000, limite: new Date(fin.getTime() + PLAZO_JUST_H * 3600000) };
    });
    const hReg = unir(ivReg.map(x => [Math.max(x[0], j.ini), Math.min(x[1], j.fin)])).reduce((s, x) => s + x[1] - x[0], 0) / 60;
    return {
      jornada: j, huecos: lista, extraH: extraH >= 1 / 60 ? extraH : 0,
      estadoExtra: extraH >= 1 / 60 ? (j.estadoExtra || 'Pendiente') : '',
      hJornada: (j.fin - j.ini) / 60, hRegistrada: hReg,
      hJustAprob: jus.filter(x => x.estado === 'Aprobada').reduce((s, x) => s + x.horas, 0),
      hJustPend: jus.filter(x => x.estado === 'Pendiente').reduce((s, x) => s + x.horas, 0),
      hRechazada: jus.filter(x => x.estado === 'Rechazada').reduce((s, x) => s + x.horas, 0),
      hHuecos: lista.reduce((s, x) => s + x.horas, 0)
    };
  }

  function jornadasDe(M, filtro, extras, ahora) {
    const out = [];
    M.jornadas.forEach(j => { if (filtro(j)) out.push(diaJornada(M, j, extras, ahora || new Date())); });
    return out.sort((a, b) => b.jornada.fecha - a.jornada.fecha || a.jornada.operario.localeCompare(b.jornada.operario));
  }

  function kpis(M, F, rango) {
    const ots = filtrarOTs(M, F, rango);
    const regs = filtrarRegistros(M, F, rango);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const abiertasActuales = filtrarOTs(M, F, null).filter(o => o.abierta);
    const edades = abiertasActuales.filter(o => o.fecha).map(o => Math.max(0, Math.round((hoy - o.fecha) / 86400000)));
    const entregadas = ots.filter(o => o.entregada).length;
    const noEntregadas = ots.filter(o => o.estado === 'No entregado').length;
    const abiertasPer = ots.filter(o => o.abierta);
    const hh = regs.reduce((s, r) => s + r.hh, 0);
    const pa = regs.filter(esParada);
    const incid = pa.filter(r => r.tipoMotivo === 'Incidencia').length;
    const paradas = pa.length;
    const hParada = pa.reduce((s, r) => s + r.horas, 0);
    const hDemora = regs.filter(r => r.demora).reduce((s, r) => s + r.horas, 0);
    return {
      total: ots.length,
      entregadas, noEntregadas,
      abiertasPeriodo: abiertasPer.length,
      criticasPeriodo: abiertasPer.filter(o => o.criticidad === 'Alta').length,
      cumplimiento: ots.length ? entregadas / ots.length : null,
      criticasAbiertas: abiertasActuales.filter(o => o.criticidad === 'Alta').length,
      abiertas: abiertasActuales.length,
      antiguedad: edades.length ? edades.reduce((a, b) => a + b, 0) / edades.length : null,
      antiguedadMax: edades.length ? Math.max.apply(null, edades) : null,
      hh,
      tramos: regs.length,
      incidencias: incid,
      paradas,
      pctIncidencias: paradas ? incid / paradas : null,
      hParada, hDemora,
      pctParada: hh ? hParada / hh : null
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
      if (o.entregada && o.fin && enRango(o.fin, { desde, hasta })) { const i = idx.get(cubeta(o.fin)); if (i != null) entregadas[i]++; }
    });
    const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const etiquetas = claves.map(k => { const d = new Date(k); return escala === 'semana' ? d.getDate() + ' ' + MES[d.getMonth()] : MES[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2); });
    return { etiquetas, creadas, entregadas, escala };
  }

  function diasEntrega(o) {
    if (!o.entregada || !o.fecha || !o.fin) return null;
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
    const out = new Map();
    const eventos = [];
    regs.forEach(r => {
      if (!r.operario || r.externo || !(r.perdida || r.demora)) return;
      if (r.demora) {
        eventos.push({ operario: r.operario, ot: r.ot, motivo: r.motivo, tipo: 'tercero', horas: r.horas, fecha: r.fecha, desde: r.ini, avance: r.avance });
        return;
      }
      const x = out.get(r.operario) || { horas: 0, tramo: 0, espera: 0, medidas: 0, sinReanudar: 0 };
      out.set(r.operario, x);
      x.tramo += r.horas; x.horas += r.horas; x.medidas++;
      eventos.push({ operario: r.operario, ot: r.ot, motivo: r.motivo, tipo: 'parada', horas: r.horas, fecha: r.fecha, desde: r.ini, avance: r.avance });
    });
    out.eventos = eventos;
    return out;
  }

  function candidatos(M, maquina) {
    const C = M.competencias;
    const mq = sinMaq(maquina) ? C.ninguna : maquina;
    const lista = C.operarios.filter(o => !esTercero(o.nombre)).map(o => ({ nombre: o.nombre, nivel: o.niveles[mq] || 0 }))
      .filter(o => o.nivel > 0 || (mq === C.ninguna && !C.operarios.some(z => !esTercero(z.nombre) && (z.niveles[mq] || 0) > 0))).sort((a, b) => b.nivel - a.nivel || a.nombre.localeCompare(b.nombre, 'es'));
    const ter = C.operarios.find(o => esTercero(o.nombre)) || ((M.form.operarios || []).find(esTercero) ? { nombre: M.form.operarios.find(esTercero) } : null);
    if (ter) lista.push({ nombre: ter.nombre, nivel: 0, externo: true });
    return lista;
  }

  function etapaPendiente(o) {
    const ps = (o && o.pasos) || [];
    const ab = ps.filter(x => x.estado !== 'Terminado');
    return ab.length ? Math.min(...ab.map(x => x.etapa)) : null;
  }

  function avisoPaso(o, x) {
    const et = etapaPendiente(o);
    if (!x || et == null || x.etapa <= et) return '';
    const faltan = o.pasos.filter(y => y.etapa < x.etapa && y.estado !== 'Terminado');
    return faltan.length ? 'Antes de este paso faltan: ' + faltan.map(y => y.tarea + (y.responsable ? ' (' + y.responsable + ')' : '')).join(', ') : '';
  }

  function pasoSugerido(o, operario) {
    const ps = ((o && o.pasos) || []).filter(x => x.estado !== 'Terminado');
    return ps.find(x => x.responsable === operario) || null;
  }

  return {
    candidatos, esTercero, sinMaq, SIN_MAQ, diasSinRegistro, DSR_OTRA_OT, DSR_EXTRA, DSR_DIAS, tiempoOT, tiemposOTs, tiempoOperario, bloqueosVigentes, horasBloqueo, diasHabiles, jornadasDe, diaJornada, PLAZO_JUST_H, etapaPendiente, avisoPaso, pasoSugerido, ESTADOS_PASO, COMPUTOS, esParada,
    diasEntrega, cuartiles, reasignaciones, perdidasIncidencia,
    GRUPOS, GRUPO_CORTO, ESTADOS, CRITICIDADES, clave, limpio, claveCalidad,
    parseFecha, parseHora, parseDuracion, normalizar,
    filtrarOTs, filtrarRegistros, filtrarCierres, sumaPor, kpis, tendencia, enRango
  };
})();

if (typeof module !== 'undefined') module.exports = Datos;
