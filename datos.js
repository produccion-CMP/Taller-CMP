'use strict';

const Datos = (() => {
  const GRUPOS = ['Mantenimiento Industrial', 'Mantenimiento Vehicular', 'Agro'];
  const GRUPO_CORTO = { 'Mantenimiento Industrial': 'Industrial', 'Mantenimiento Vehicular': 'Vehicular', 'Agro': 'Agro' };
  const PREFIJO_GRUPO = { OTTI: 'Mantenimiento Industrial', OTTR: 'Mantenimiento Vehicular', OTTO: 'Agro' };
  const SUFIJO_TIPO = { M: 'Mecanizado', F: 'Fabricación', R: 'Reparación', C: 'Modificación' };
  const ESTADOS = ['Entregado', 'En curso', 'Pendiente', 'No entregado'];
  const CRITICIDADES = ['Alta', 'Media', 'Baja'];
  const ESTADOS_PASO = ['Pendiente', 'En curso', 'Terminado'];
  const COMPUTOS = ['Sin pérdida', 'Fin de jornada', 'Pérdida hasta retomar', 'Tramo es pérdida'];
  function computoDefecto(motivo, tipo) {
    const k = clave(motivo);
    if (clave(tipo) === 'finalizacion' || /^trabajofinalizado|^pasoterm/.test(k)) return 'Sin pérdida';
    if (/^findejornada/.test(k)) return 'Fin de jornada';
    if (/^sininsumo|^sinrepuesto|^averia|^mantenimiento/.test(k)) return 'Tramo es pérdida';
    return 'Pérdida hasta retomar';
  }
  const esParada = r => !!r.motivo && r.tipoMotivo !== 'Finalización' && r.computo !== 'Fin de jornada' && r.computo !== 'Sin pérdida';

  const clave = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const limpio = s => String(s == null ? '' : s).replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();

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
        fin: ['horaparada'], motivo: ['motivoparada'], lugar: ['lugardetrabajo'], paso: ['paso']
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
          computo: motivoComp.get(clave(motivo)) || (motivo ? computoDefecto(motivo, '') : 'Sin pérdida'),
          lugar: corregir('lugar', val(f, c.lugar)),
          tipo: (o && o.tipo) || corregir('tipo', val(f, c.tipo)) || tipoDeSufijo(ot),
          criticidad: o ? o.criticidad : '', estado: o ? o.estado : '',
          paso: ((limpio(val(f, c.paso)).match(/^P\d+/i) || [''])[0]).toUpperCase()
        };
        r.externo = clave(r.operario) === 'tercero';
        r.perdida = r.computo === 'Tramo es pérdida';
        r.efectivas = r.perdida ? 0 : horas;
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
      if (fe && op && a != null && z != null) jornadas.set(fe.getTime() + '|' + op, { ini: a, fin: z < a ? z + 1440 : z });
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
      competencias.maquinas = enc.slice(1).filter(m => m && clave(m) !== 'ninguna');
      competencias.ninguna = enc.find(m => clave(m) === 'ninguna') || 'Ninguna';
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

    const maquinas = (H['Maquinas'] || []).slice(1).map(f => limpio(f[0])).filter(x => x && clave(x) !== 'ninguna');
    const motivos = tMot.slice(1).filter(f => limpio(f[0])).map(f => ({ motivo: limpio(f[0]), tipo: limpio(f[1]) || 'Otro', computo: motivoComp.get(clave(corregir('motivo', f[0]))) || 'Sin pérdida' }));
    const operariosForm = unicos(competencias.operarios.map(o => o.nombre).filter(n => clave(n) !== 'tercero').concat(registros.map(r => r.operario)).filter(n => !/^Operario [A-Z]\d*$/.test(n)));

    return {
      ots, registros, cierres, competencias, calidad, pasos,
      materialesOT, jornadas,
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

  function kpis(M, F, rango) {
    const ots = filtrarOTs(M, F, rango);
    const regs = filtrarRegistros(M, F, rango);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const abiertasActuales = filtrarOTs(M, F, null).filter(o => o.abierta);
    const edades = abiertasActuales.filter(o => o.fecha).map(o => Math.max(0, Math.round((hoy - o.fecha) / 86400000)));
    const entregadas = ots.filter(o => !o.abierta).length;
    const hh = regs.reduce((s, r) => s + r.horas, 0);
    const pa = regs.filter(esParada);
    const incid = pa.filter(r => r.tipoMotivo === 'Incidencia').length;
    const paradas = pa.length;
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

  function perdidasIncidencia(regs, todos, jornadas) {
    const base = (todos || regs).filter(r => r.fecha && r.ini != null && r.fin != null && r.operario && !r.externo);
    const finM = r => r.fin < r.ini ? r.fin + 1440 : r.fin;
    const porOp = new Map();
    base.forEach(r => { (porOp.get(r.operario) || porOp.set(r.operario, []).get(r.operario)).push(r); });
    const ventanas = new Map();
    porOp.forEach((l, op) => {
      l.sort((a, b) => a.fecha - b.fecha || a.ini - b.ini);
      const v = new Map();
      l.forEach(r => { const k = r.fecha.getTime(); const w = v.get(k) || [r.ini, finM(r)]; w[0] = Math.min(w[0], r.ini); w[1] = Math.max(w[1], finM(r)); v.set(k, w); });
      ventanas.set(op, v);
    });
    if (jornadas) jornadas.forEach((j, k) => {
      const [t, op] = k.split('|');
      if (!ventanas.has(op)) ventanas.set(op, new Map());
      const v = ventanas.get(op);
      const w = v.get(Number(t));
      v.set(Number(t), w ? [Math.min(w[0], j.ini), Math.max(w[1], j.fin)] : [j.ini, j.fin]);
    });
    const finOT = new Map();
    base.forEach(r => { if (r.tipoMotivo === 'Finalización') { const t = r.fecha.getTime() + finM(r) * 60000; if (!finOT.has(r.ot) || t < finOT.get(r.ot)) finOT.set(r.ot, t); } });
    const out = new Map();
    const eventos = [];
    const DIA = 86400000;
    regs.forEach(r => {
      if (!r.fecha || r.ini == null || r.fin == null || !r.operario || r.externo) return;
      const x = out.get(r.operario) || { horas: 0, tramo: 0, espera: 0, medidas: 0, sinReanudar: 0 };
      out.set(r.operario, x);
      if (r.computo === 'Tramo es pérdida') {
        x.tramo += r.horas; x.horas += r.horas; x.medidas++;
        eventos.push({ operario: r.operario, ot: r.ot, motivo: r.motivo, tipo: 'tramo', horas: r.horas, fecha: r.fecha, desde: r.ini, avance: r.avance });
        return;
      }
      if (r.computo !== 'Pérdida hasta retomar' && r.computo !== 'Fin de jornada') return;
      const l = porOp.get(r.operario) || [];
      const i = l.indexOf(r);
      const t0 = r.fecha.getTime() + finM(r) * 60000;
      let res = null;
      for (let j = i + 1; j < l.length; j++) {
        const y = l[j];
        if (y.fecha.getTime() - r.fecha.getTime() > 45 * DIA) break;
        if (y.ot === r.ot && y.fecha.getTime() + y.ini * 60000 >= t0 - 60000) { res = y; break; }
      }
      const tf = finOT.get(r.ot);
      if (!res || (tf && tf < res.fecha.getTime() + res.ini * 60000 && tf >= t0)) { if (r.computo !== 'Fin de jornada') x.sinReanudar++; return; }
      const v = ventanas.get(r.operario);
      let min = 0;
      for (let d = r.fecha.getTime(); d <= res.fecha.getTime(); d += DIA) {
        const dd = new Date(d); dd.setHours(0, 0, 0, 0);
        const w = v.get(dd.getTime());
        if (!w) continue;
        let a = w[0], b = w[1];
        if (dd.getTime() === r.fecha.getTime()) a = Math.max(a, finM(r));
        if (dd.getTime() === res.fecha.getTime()) b = Math.min(b, res.ini);
        if (r.computo === 'Fin de jornada' && dd.getTime() === r.fecha.getTime()) continue;
        if (b > a) min += b - a;
      }
      if (r.computo === 'Fin de jornada' && !min) return;
      x.espera += min / 60; x.horas += min / 60; x.medidas++;
      if (min >= 1) eventos.push({ operario: r.operario, ot: r.ot, motivo: r.motivo, tipo: r.computo === 'Fin de jornada' ? 'jornada' : 'espera', horas: min / 60, fecha: r.fecha, desde: finM(r), hasta: res.fecha, avance: r.avance });
    });
    out.eventos = eventos;
    return out;
  }

  function candidatos(M, maquina) {
    const C = M.competencias;
    const mq = !maquina || clave(maquina) === 'ninguna' ? C.ninguna : maquina;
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
    candidatos, esTercero, etapaPendiente, avisoPaso, pasoSugerido, ESTADOS_PASO, COMPUTOS, esParada,
    diasEntrega, cuartiles, reasignaciones, perdidasIncidencia,
    GRUPOS, GRUPO_CORTO, ESTADOS, CRITICIDADES, clave, limpio,
    parseFecha, parseHora, parseDuracion, normalizar,
    filtrarOTs, filtrarRegistros, filtrarCierres, sumaPor, kpis, tendencia, enRango
  };
})();

if (typeof module !== 'undefined') module.exports = Datos;
