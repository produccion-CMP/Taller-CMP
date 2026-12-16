'use strict';

const CAMPOS_CODIGO = [['fecha', 'fecha programada'], ['solicitante', 'solicitante'], ['tipo', 'tipo de trabajo'], ['lugar', 'lugar de trabajo']];
const LETRA_SOL = { 'Mantenimiento Industrial': 'I', 'Mantenimiento Vehicular': 'R', 'Agro': 'O' };
const LETRA_TIPO = { 'Fabricación': 'F', 'Reparación': 'R', 'Modificación': 'C', 'Mecanizado': 'M', 'Mantenimiento': 'P' };

function faltanParaCodigo(o) {
  return CAMPOS_CODIGO.filter(([k]) => !o[k]).map(x => x[1]);
}

const VOrdenes = {
  q: '',
  montar() {
    $('#app').innerHTML =
      '<div class="mt-hola" style="--i:0"><div><h2>Órdenes de trabajo</h2><p class="muted">Precargá una OT con lo que sepas: el código se genera cuando estén la fecha programada, el solicitante, el tipo y el lugar.</p></div>' +
      '<button class="btn pri grande" id="otNueva">' + ICON.mas + 'Nueva OT</button></div>' +
      '<div class="grid g2">' +
        tarjeta(1, 'hud', 'Pre-OT para completar', 'Sin código todavía', '<div class="lista" id="preOT"></div>') +
        tarjeta(2, '', 'Últimas OT', 'Tocá una para editarla', '<label class="buscar">' + ICON.buscar + '<input type="search" id="otBuscar" placeholder="Buscar OT, equipo, pieza…"></label><div class="lista" id="otRecientes"></div>') +
      '</div>';
    $('#otNueva').onclick = () => EditorOT.abrir(null);
    const bo = Borrador.leer();
    if (bo) { $('#otNueva').classList.add('con-borr'); $('#otNueva').title = 'Tenés un borrador guardado ' + haceTxt(new Date(bo.guardado)); $('#otNueva').lastChild.textContent = 'Continuar borrador'; }
    $('#otBuscar').value = this.q;
    $('#otBuscar').oninput = () => { this.q = $('#otBuscar').value; this.recientes(); };
  },
  actualizar() {
    const pre = App.M.ots.filter(o => o.sinId);
    $('#preOT').innerHTML = pre.length ? pre.map((o, i) => {
      const f = faltanParaCodigo(o);
      return '<button class="fila-b" data-f="' + o.fila + '" style="--i:' + i + '"><span class="dias num warn">' + f.length + '</span><span class="fb-txt"><b>' + esc(o.desc || '(sin descripción)') + '</b><small>' + esc([o.solicitante || o.equipo ? Datos.GRUPO_CORTO[o.grupo] : '', o.sector, o.equipo, o.pieza].filter(Boolean).join(' · ')) + '</small>' +
        '<small class="faltan">' + f.map(x => '<i>' + esc(x) + '</i>').join('') + '</small></span><span class="fb-chips">' + ICON.flecha + '</span></button>';
    }).join('') : vacio('No hay pre-OT pendientes');
    $$('#preOT .fila-b').forEach(b => b.onclick = () => EditorOT.abrir(App.M.ots.find(o => o.fila === Number(b.dataset.f))));
    this.recientes();
  },
  lista() { if ($('#otRecientes')) this.recientes(); },
  recientes() {
    const pend = Cola.mios().filter(x => x.accion === 'crearOT' || x.accion === 'editarOT').reverse();
    const q = Datos.clave(this.q);
    const lista = App.M.ots.filter(o => !o.sinId && (!q || Datos.clave([o.id, o.desc, o.equipo, o.pieza, o.sector, o.operario].join(' ')).includes(q)))
      .sort((a, b) => (b.fecha || 0) - (a.fecha || 0)).slice(0, 30);
    const htmlPend = pend.map((x, i) => '<button class="fila-b pendiente" data-cola="' + x.id + '" style="--i:' + i + '"><span class="dias num ' + (x.estado === 'error' ? 'mal' : 'warn') + '">' + (x.estado === 'error' ? '!' : '⏳') + '</span><span class="fb-txt"><b>' + esc(x.resumen) + '</b><small class="' + (x.estado === 'error' ? 'txt-mal' : 'faint') + '">' + (x.estado === 'error' ? esc(Precarga.texto(x.error)) + ' · tocá para corregir' : 'Guardando en la base…') + '</small></span></button>').join('');
    $('#otRecientes').innerHTML = htmlPend + (lista.length ? lista.map((o, i) => '<button class="fila-b" data-id="' + esc(o.id) + '" style="--i:' + i + '"><span class="dias num">' + (o.fecha ? fmtFC(o.fecha).slice(0, 5) : '–') + '</span><span class="fb-txt"><b>' + esc(o.id) + '</b><small>' + esc(o.desc) + '</small><small class="faint">' + esc([o.equipo, o.sector, o.operario].filter(Boolean).join(' · ')) + '</small></span><span class="fb-chips">' + chipEstado(o.estado) + '</span></button>').join('') : (htmlPend ? '' : vacio('Sin resultados')));
    $$('#otRecientes .fila-b[data-id]').forEach(b => b.onclick = () => EditorOT.abrir(App.M.ots.find(o => o.id === b.dataset.id)));
    $$('#otRecientes .fila-b[data-cola]').forEach(b => b.onclick = () => { const it = Cola.items().find(x => x.id === b.dataset.cola); if (it && it.estado === 'error') Precarga.corregir(it); else Cola.modal(); });
  }
};

const alfa = l => Array.from(new Set(l.filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es'));

const Borrador = {
  clave() { return 'tcmp-borrador-ot-' + (Sesion.p ? Sesion.p.usuario : 'x'); },
  leer() { return almacen.get(this.clave(), null); },
  guardar(d) { almacen.set(this.clave(), Object.assign({ guardado: new Date().toISOString() }, d)); },
  borrar() { almacen.del(this.clave()); }
};

const PASO_ROL = [[/torn/i, 'Torneria'], [/fres/i, 'Fresador'], [/sold/i, 'Soldador']];

const EditorOT = {
  abrir(o, extra) {
    const M = App.M;
    const F = M.form;
    const nueva = !o;
    const ra = extra && extra.reasignaDe;
    const conBorrador = nueva && !ra;
    const borr = conBorrador && !(extra && extra.limpio) ? Borrador.leer() : null;
    const base = o || (ra ? { desc: ra.desc.replace(/^Reasignación de OTT[IRO]-\d{4}-\d{2,3}-[A-Z]:\s*/, ''), solicitante: ra.solicitante, sector: ra.sector, equipo: ra.equipo, pieza: ra.pieza, tipo: ra.tipo, criticidad: ra.criticidad, lugar: ra.lugar, otMant: ra.otMant, equipoTrabajo: ra.equipoTrabajo } : {});
    const x = borr ? Object.assign({}, base, borr.campos) : base;
    const crea = puede('catalogo.editar');
    const cat = (k, alt) => (M.catalogos[k] && M.catalogos[k].length) ? M.catalogos[k] : alt;
    const todosSectores = alfa(cat('Sector', M.listas.sector));
    const equiposTrabajo = alfa(cat('Equipo de Trabajo', F.equiposTrabajo));
    const piezas = alfa(cat('Pieza', F.piezas));
    const maquinas = alfa(M.competencias.maquinas.length ? M.competencias.maquinas : F.maquinas).concat([M.competencias.ninguna]);
    const puestoDe = {};
    M.ots.forEach(ot => { if (ot.operario && ot.puesto) { const k = ot.operario; puestoDe[k] = puestoDe[k] || {}; puestoDe[k][ot.puesto] = (puestoDe[k][ot.puesto] || 0) + 1; } });
    let pasos = borr && Array.isArray(borr.pasos) ? borr.pasos.map(z => Object.assign({}, z)) :
      ((o && o.pasos) || []).map((z, i, arr) => ({ id: z.id, tarea: z.tarea, maquina: z.maquina, responsable: z.responsable, horasEst: z.horasEst == null ? '' : z.horasEst, notas: z.notas, paralelo: i > 0 && z.etapa === arr[i - 1].etapa, estado: z.estado, horas: z.horas }));
    const seg = (n, lista, v) => '<div class="chips" data-campo="' + n + '">' + lista.map(z => '<button type="button" class="' + (z === v ? 'on' : '') + '" data-v="' + esc(z) + '">' + esc(z) + '</button>').join('') + '</div>';
    const sel = (id, lista, v, vacioTxt) => '<select id="' + id + '"><option value="">' + (vacioTxt || '—') + '</option>' + lista.map(z => '<option' + (z === v ? ' selected' : '') + '>' + esc(z) + '</option>').join('') + (v && !lista.includes(v) ? '<option selected>' + esc(v) + '</option>' : '') + '</select>';
    const titulo = ra ? 'Reasignar ' + ra.id : nueva ? 'Nueva OT' : x.sinId ? 'Completar pre-OT' : 'Editar ' + x.id;
    const p = Modal.abrir('<h2>' + titulo + '</h2>' + (ra ? '<p class="muted">Se crea una OT nueva vinculada a <b class="num">' + esc(ra.id) + '</b>' + (ra.operario ? ' (antes asignada a ' + esc(ra.operario) + ')' : '') + '. Elegí el nuevo operario y la fecha.</p>' : '') +
      (borr ? '<div class="eo-borr" id="eoBorr">' + ICON.editar + '<span>Recuperé el borrador guardado ' + esc(haceTxt(new Date(borr.guardado))) + '.</span><button type="button" class="btn ghost sm" id="eoLimpiar2">Empezar de cero</button></div>' : '') +
      '<div class="ot-estado" id="eoEstado"></div>' +
      '<form id="fOT" class="form" novalidate>' +
      '<label class="campo-f ancho"><span>Descripción de la tarea *</span><textarea id="eoDesc" rows="2" maxlength="300" required>' + esc(x.desc || '') + '</textarea></label>' +
      '<div class="campo-f ancho"><span>Solicitante</span>' + seg('grupo', Datos.GRUPOS, x.solicitante || '') + '</div>' +
      '<label class="campo-f"><span>Sector</span><input id="eoSector" value="' + esc(x.sector || '') + '" placeholder="Elegí el solicitante y después el sector"></label>' +
      '<label class="campo-f"><span>Máquina / equipo</span><input id="eoEquipo" value="' + esc(x.equipo || '') + '" placeholder="Escribí o elegí"></label>' +
      '<label class="campo-f"><span>Pieza a intervenir</span><input id="eoPieza" value="' + esc(x.pieza || '') + '" placeholder="Escribí o elegí"></label>' +
      '<label class="campo-f"><span>OT Mant. asociada</span><input id="eoOtMant" value="' + esc(x.otMant || '') + '" placeholder="OTI-2612-001" maxlength="12"></label>' +
      '<label class="campo-f"><span>Responsable de la OT</span>' + sel('eoOper', alfa(F.operarios), x.operario, 'Sin asignar') + '</label>' +
      '<label class="campo-f"><span>Puesto</span>' + sel('eoPuesto', alfa(F.puestos), x.puesto) + '</label>' +
      '<label class="campo-f"><span>Equipo de trabajo</span><input id="eoEqT" value="' + esc(x.equipoTrabajo || '') + '" placeholder="Ninguno"></label>' +
      '<div class="campo-f"><span>Criticidad</span>' + seg('criticidad', ['Alta', 'Media', 'Baja'], x.criticidad) + '</div>' +
      '<div class="campo-f ancho"><span>Tipo de trabajo</span>' + seg('tipo', Object.keys(LETRA_TIPO), x.tipo) + '</div>' +
      '<div class="campo-f ancho"><span>Lugar de trabajo</span>' + seg('lugar', ['Taller Cevil', 'Taller Cevil / YB', 'Taller YB'], x.lugar) + '</div>' +
      '<label class="campo-f"><span>Fecha programada</span><input type="date" id="eoFecha" value="' + (x.fecha ? (typeof x.fecha === 'string' ? x.fecha : isoDia(x.fecha)) : '') + '"></label>' +
      '<label class="campo-f"><span>Fecha requerida</span><input type="date" id="eoReq" value="' + (x.fechaReq ? (typeof x.fechaReq === 'string' ? x.fechaReq : isoDia(x.fechaReq)) : '') + '"></label>' +
      '<label class="campo-f"><span>Horas estimadas</span><input type="number" id="eoHoras" min="0" step="0.5" inputmode="decimal" value="' + (x.horasEst != null ? x.horasEst : '') + '"></label>' +
      (!nueva && !x.sinId ? '<label class="campo-f"><span>Estado</span>' + sel('eoEstadoOT', Datos.ESTADOS, x.estado) + '</label>' : '') +
      '<div class="campo-f ancho pz-bloque"><span>Pasos de la OT <small class="muted pz-ayuda">opcional · los pasos con el mismo número se hacen en paralelo; cada número empieza cuando termina el anterior (solo avisa, no bloquea)</small></span><div class="pz-lista" id="eoPasos"></div>' +
        '<div class="pz-acc"><button type="button" class="btn ghost sm" id="pzMas">' + ICON.mas + 'Paso siguiente</button><button type="button" class="btn ghost sm" id="pzPar">' + ICON.mas + 'Paso en paralelo</button><span class="muted pz-tot" id="pzTot"></span></div></div>' +
      (ra && ra.estado !== 'No entregado' ? '<label class="chk ancho"><input type="checkbox" id="eoMarcar" checked><span>Marcar ' + esc(ra.id) + ' como «No entregado»</span></label>' : '') +
      '<div class="ancho eo-similar" id="eoSimilar" hidden></div>' +
      '<div class="acciones ancho">' + (conBorrador ? '<button type="button" class="btn ghost" id="eoLimpiar" title="Borra lo cargado y el borrador guardado">' + ICON.cerrar + 'Limpiar</button><span class="eo-guardado muted" id="eoGuardado"></span>' : '') +
        '<button type="button" class="btn ghost" data-cerrar>Cancelar</button><button class="btn pri grande" id="eoGuardar">' + ICON.ok + '<span>Guardar</span></button></div></form>', 'ancho ot-modal');
    $$('[data-cerrar]', p).forEach(b => b.onclick = () => Modal.cerrar());
    const elegido = n => { const b = $('.chips[data-campo="' + n + '"] button.on', p); return b ? b.dataset.v : ''; };
    const sectoresDe = sol => alfa(sol ? (M.sectoresDe[sol] || []) : todosSectores);
    const msgNo = q => () => 'No está en la base validada de ' + q + '. Elegí de la lista' + (crea ? '' : ' o pedile al encargado que lo agregue') + '.';
    const comboSector = Combo.crear($('#eoSector', p), {
      opciones: () => sectoresDe(elegido('grupo')).map(v => ({ v })),
      permitirNuevo: crea,
      textoNuevo: () => elegido('grupo') ? 'y se asociará a ' + elegido('grupo') : '',
      textoNoPermitido: msgNo('sectores' + (elegido('grupo') ? ' de ' + elegido('grupo') : '')),
      nuevo: Nuevo.combo($('#eoSector', p), 'sector', () => ({ solicitante: elegido('grupo') }), n => { todosSectores.push(n); }),
      vacio: () => elegido('grupo') ? 'No hay sectores asociados a ' + elegido('grupo') : 'Sin sectores',
      alElegir: () => { comboEquipo.revisar(); cambio(); }
    });
    const equiposDe = sec => M.equipos.filter(e => !sec || Datos.clave(e.sector) === Datos.clave(sec));
    const comboEquipo = Combo.crear($('#eoEquipo', p), {
      nuevo: Nuevo.combo($('#eoEquipo', p), 'equipo', () => ({ sector: Combo.prolijo($('#eoSector', p).value) }), () => { confirmarEquipo = true; }),
      opciones: () => equiposDe($('#eoSector', p).value).map(e => ({ v: e.equipo, extra: e.sector })),
      permitirNuevo: crea,
      textoNuevo: () => $('#eoSector', p).value ? 'en ' + $('#eoSector', p).value : '(elegí el sector)',
      textoNoPermitido: msgNo('equipos' + ($('#eoSector', p).value ? ' de ' + $('#eoSector', p).value : '')),
      vacio: () => $('#eoSector', p).value ? 'No hay equipos cargados en ' + $('#eoSector', p).value : 'Sin equipos',
      alElegir: op => { if (op.extra && !$('#eoSector', p).value) $('#eoSector', p).value = op.extra; estado(); cambio(); }
    });
    const comboPieza = Combo.crear($('#eoPieza', p), { nuevo: Nuevo.combo($('#eoPieza', p), 'pieza', null, n => { if (!piezas.includes(n)) piezas.push(n); }), opciones: () => piezas.map(v => ({ v })), permitirNuevo: crea, textoNuevo: () => '(lista de piezas)', textoNoPermitido: msgNo('piezas'), alElegir: () => cambio() });
    const comboEqT = Combo.crear($('#eoEqT', p), { nuevo: Nuevo.combo($('#eoEqT', p), 'equipoTrabajo', null, n => { if (!equiposTrabajo.includes(n)) equiposTrabajo.push(n); }), opciones: () => equiposTrabajo.map(v => ({ v })), permitirNuevo: crea, textoNuevo: () => '(lista de equipos de trabajo)', textoNoPermitido: msgNo('equipos de trabajo'), alElegir: () => cambio() });
    $$('.chips[data-campo] button', p).forEach(b => b.onclick = () => {
      const ya = b.classList.contains('on');
      $$('button', b.parentNode).forEach(z => z.classList.remove('on'));
      if (!ya) b.classList.add('on');
      if (b.parentNode.dataset.campo === 'grupo') {
        const sec = $('#eoSector', p).value;
        if (sec && elegido('grupo') && !sectoresDe(elegido('grupo')).some(z => Datos.clave(z) === Datos.clave(sec))) {
          $('#eoSector', p).value = '';
          $('#eoEquipo', p).value = '';
          toast('El sector ' + sec + ' no corresponde a ' + elegido('grupo') + ': lo saqué', 'warn', 4000);
        }
        comboSector.revisar();
        comboEquipo.revisar();
      }
      estado();
      cambio();
    });
    Nuevo.select($('#eoOper', p), 'operario');
    Nuevo.select($('#eoPuesto', p), 'puesto');
    $('#eoOper', p).onchange = () => {
      const m = puestoDe[$('#eoOper', p).value];
      if (m && !$('#eoPuesto', p).value) $('#eoPuesto', p).value = Object.keys(m).sort((a, b) => m[b] - m[a])[0];
    };
    $('#eoSector', p).addEventListener('change', () => comboEquipo.revisar());

    const etapas = () => { let e = 0; return pasos.map((z, i) => (e = i === 0 ? 1 : z.paralelo ? e : e + 1)); };
    const leerPasosDom = () => {
      $$('.pz', p).forEach(fila => {
        const z = pasos[Number(fila.dataset.i)];
        if (!z) return;
        z.tarea = Combo.prolijo($('.pz-tarea', fila).value);
        z.maquina = $('.pz-maq', fila).value;
        z.responsable = $('.pz-resp', fila).value;
        z.horasEst = $('.pz-h', fila).value;
      });
    };
    const opcResp = (maq, v) => {
      const cands = Datos.candidatos(M, maq);
      const ninguno = !cands.length;
      return '<option value="">' + (ninguno ? 'Nadie tiene competencia cargada' : 'Responsable…') + '</option>' + cands.map(c => '<option value="' + esc(c.nombre) + '"' + (c.nombre === v ? ' selected' : '') + '>' + esc(c.nombre) + (c.externo ? ' (externo, fuera del taller)' : c.nivel ? ' · ' + '★'.repeat(Math.round(c.nivel)) : '') + '</option>').join('') +
        (v && !cands.some(c => c.nombre === v) ? '<option value="' + esc(v) + '" selected>' + esc(v) + ' (sin competencia en esta máquina)</option>' : '');
    };
    const pintarPasos = () => {
      const et = etapas();
      const box = $('#eoPasos', p);
      if (!pasos.length) {
        box.innerHTML = '<p class="pz-vacio">Sin pasos: la OT se registra como hasta ahora. Agregá pasos para repartir el trabajo entre operarios.</p>';
      } else {
        box.innerHTML = pasos.map((z, i) => {
          const fijo = z.horas > 0;
          return '<div class="pz' + (z.paralelo && i ? ' par' : '') + '" data-i="' + i + '" style="--i:' + i + '">' +
            '<span class="pz-et num" title="Etapa ' + et[i] + '">' + et[i] + '</span>' +
            '<div class="pz-c"><div class="pz-f1"><input class="pz-tarea" value="' + esc(z.tarea || '') + '" placeholder="Tarea"' + (fijo ? ' readonly' : '') + '>' +
              '<select class="pz-maq" title="Máquina">' + maquinas.map(m => '<option' + (m === z.maquina ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</select></div>' +
            '<div class="pz-f2"><select class="pz-resp">' + opcResp(z.maquina, z.responsable) + '</select>' +
              '<label class="pz-hl"><input class="pz-h" type="number" min="0" step="0.5" inputmode="decimal" value="' + esc(z.horasEst == null ? '' : z.horasEst) + '" placeholder="h est."><small>h</small></label>' +
              (z.estado ? chip(z.estado, z.estado === 'Terminado' ? 'var(--ok)' : z.estado === 'En curso' ? 'var(--accent)' : 'var(--muted)') : '') + (z.horas ? '<small class="num muted">' + fmt1(z.horas) + ' h reales</small>' : '') + '</div></div>' +
            '<div class="pz-b">' + (i ? '<button type="button" class="pz-btn' + (z.paralelo ? ' on' : '') + '" data-a="par" title="' + (z.paralelo ? 'Hacer después del anterior' : 'Hacer en paralelo con el anterior') + '">∥</button>' : '') +
              '<button type="button" class="pz-btn" data-a="sub" title="Subir"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="pz-btn" data-a="baj" title="Bajar"' + (i < pasos.length - 1 ? '' : ' disabled') + '>↓</button>' +
              '<button type="button" class="pz-btn mal" data-a="del" title="' + (fijo ? 'Tiene avances: no se puede quitar' : 'Quitar paso') + '"' + (fijo ? ' disabled' : '') + '>✕</button></div></div>';
        }).join('');
      }
      const hs = pasos.reduce((s2, z) => s2 + (Number(String(z.horasEst).replace(',', '.')) || 0), 0);
      $('#pzTot', p).textContent = pasos.length ? pasos.length + (pasos.length === 1 ? ' paso · ' : ' pasos · ') + Math.max(0, ...et) + (Math.max(0, ...et) === 1 ? ' etapa' : ' etapas') + (hs ? ' · ' + fmt1(hs) + ' h estimadas' : '') : '';
      $$('.pz', p).forEach(fila => {
        const i = Number(fila.dataset.i);
        const z = pasos[i];
        Nuevo.select($('.pz-maq', fila), 'maquina', null, n => { if (!maquinas.includes(n)) maquinas.splice(maquinas.length - 1, 0, n); pasos[i].maquina = n; $('.pz-resp', fila).innerHTML = opcResp(n, pasos[i].responsable); Nuevo.select($('.pz-resp', fila), 'operario'); });
        Nuevo.select($('.pz-resp', fila), 'operario');
        if (!$('.pz-tarea', fila).readOnly) Combo.crear($('.pz-tarea', fila), {
          nuevo: Nuevo.combo($('.pz-tarea', fila), 'tarea', null, n => { pasos[i].tarea = n; }),
          opciones: () => M.tareas.map(t => ({ v: t.tarea, extra: t.maquina })),
          permitirNuevo: crea,
          textoNuevo: () => '(catálogo de tareas)',
          textoNoPermitido: msgNo('tareas'),
          alElegir: op => { z.tarea = op.v; if (op.extra && maquinas.includes(op.extra)) { $('.pz-maq', fila).value = op.extra; z.maquina = op.extra; $('.pz-resp', fila).innerHTML = opcResp(op.extra, z.responsable); } sugerirEqT(); cambio(); }
        });
        $('.pz-tarea', fila).addEventListener('blur', () => setTimeout(() => {
          const t = M.tareas.find(q => Datos.clave(q.tarea) === Datos.clave($('.pz-tarea', fila).value));
          if (!t || Datos.clave(z.tarea) === Datos.clave(t.tarea) && z.maquina && z.maquina !== M.competencias.ninguna) return;
          z.tarea = t.tarea;
          if (t.maquina && maquinas.includes(t.maquina) && t.maquina !== z.maquina) { $('.pz-maq', fila).value = t.maquina; z.maquina = t.maquina; $('.pz-resp', fila).innerHTML = opcResp(t.maquina, z.responsable); sugerirEqT(); cambio(); }
        }, 150));
        $('.pz-maq', fila).onchange = () => { z.maquina = $('.pz-maq', fila).value; $('.pz-resp', fila).innerHTML = opcResp(z.maquina, z.responsable); sugerirEqT(); cambio(); };
        $$('.pz-btn', fila).forEach(b => b.onclick = () => {
          leerPasosDom();
          const a = b.dataset.a;
          if (a === 'par') z.paralelo = !z.paralelo;
          if (a === 'sub' && i > 0) { pasos.splice(i - 1, 2, pasos[i], pasos[i - 1]); }
          if (a === 'baj' && i < pasos.length - 1) { pasos.splice(i, 2, pasos[i + 1], pasos[i]); }
          if (a === 'del') pasos.splice(i, 1);
          if (pasos[0]) pasos[0].paralelo = false;
          pintarPasos();
          sugerirEqT();
          cambio();
        });
      });
    };
    const nuevoPaso = par => { leerPasosDom(); pasos.push({ tarea: '', maquina: M.competencias.ninguna, responsable: '', horasEst: '', paralelo: !!par && pasos.length > 0 }); pintarPasos(); cambio(); const ult = $$('.pz-tarea', p).pop(); if (ult) ult.focus(); };
    $('#pzMas', p).onclick = () => nuevoPaso(false);
    $('#pzPar', p).onclick = () => nuevoPaso(true);
    const sugerirEqT = () => {
      const v = $('#eoEqT', p).value;
      if (v && Datos.clave(v) !== 'ninguno') return;
      const roles = PASO_ROL.filter(([re]) => pasos.some(z => re.test(z.maquina || '') || re.test(z.tarea || ''))).map(r => r[1]);
      const cand = roles.length === 2 && roles.includes('Soldador') && roles.includes('Fresador') ? 'Soldador/Fresador' : roles[0];
      const ok = cand && equiposTrabajo.find(z => Datos.clave(z) === Datos.clave(cand));
      if (ok) { $('#eoEqT', p).value = ok; comboEqT.revisar(); }
    };

    const leer = () => {
      leerPasosDom();
      const et = etapas();
      return {
        desc: $('#eoDesc', p).value.trim(), solicitante: elegido('grupo'), sector: Combo.prolijo($('#eoSector', p).value), equipo: Combo.prolijo($('#eoEquipo', p).value),
        pieza: Combo.prolijo($('#eoPieza', p).value), otMant: $('#eoOtMant', p).value.trim().toUpperCase(), operario: $('#eoOper', p).value, puesto: $('#eoPuesto', p).value,
        equipoTrabajo: Combo.prolijo($('#eoEqT', p).value), criticidad: elegido('criticidad'), tipo: elegido('tipo'), lugar: elegido('lugar'),
        fecha: $('#eoFecha', p).value, fechaRequerida: $('#eoReq', p).value, horasEstimadas: $('#eoHoras', p).value,
        pasos: pasos.map((z, i) => ({ id: z.id || '', tarea: z.tarea, maquina: z.maquina, responsable: z.responsable, horasEst: z.horasEst, notas: z.notas || '', etapa: et[i] }))
      };
    };
    let tGuardar = 0;
    const cambio = () => {
      if (!conBorrador) return;
      clearTimeout(tGuardar);
      tGuardar = setTimeout(() => {
        const d = leer();
        const vacio = !d.desc && !d.solicitante && !d.sector && !d.equipo && !d.pieza && !pasos.length && !d.fecha && !d.tipo;
        if (vacio) { Borrador.borrar(); $('#eoGuardado', p).textContent = ''; return; }
        Borrador.guardar({ campos: { desc: d.desc, solicitante: d.solicitante, sector: d.sector, equipo: d.equipo, pieza: d.pieza, otMant: d.otMant, operario: d.operario, puesto: d.puesto, equipoTrabajo: d.equipoTrabajo, criticidad: d.criticidad, tipo: d.tipo, lugar: d.lugar, fecha: d.fecha, fechaReq: d.fechaRequerida, horasEst: d.horasEstimadas }, pasos: pasos.map(z => Object.assign({}, z)) });
        const g = $('#eoGuardado', p);
        g.textContent = 'Borrador guardado ' + new Date().toTimeString().slice(0, 5);
        g.classList.remove('pulso'); void g.offsetWidth; g.classList.add('pulso');
      }, 450);
    };
    $('#fOT', p).addEventListener('input', cambio);
    $('#fOT', p).addEventListener('change', cambio);
    const limpiar = () => { Borrador.borrar(); EditorOT.abrir(null, { limpio: true }); toast('Formulario limpio', 'ok', 2000); };
    if ($('#eoLimpiar', p)) $('#eoLimpiar', p).onclick = limpiar;
    if ($('#eoLimpiar2', p)) $('#eoLimpiar2', p).onclick = limpiar;

    const estado = () => {
      const d = leer();
      const box = $('#eoEstado', p);
      if (!nueva && !x.sinId) { box.className = 'ot-estado ok'; box.innerHTML = '<b class="num">' + esc(x.id) + '</b> El código no cambia aunque edites fecha, solicitante o tipo.'; return; }
      const falta = faltanParaCodigo({ fecha: d.fecha, solicitante: d.solicitante, tipo: d.tipo, lugar: d.lugar });
      if (falta.length) {
        box.className = 'ot-estado pre';
        box.innerHTML = '<b>Pre-OT</b> Para generar el código falta: ' + falta.map(f => '<i>' + esc(f) + '</i>').join('');
      } else {
        const pref = 'OTT' + LETRA_SOL[d.solicitante] + '-' + d.fecha.slice(2, 4) + d.fecha.slice(5, 7);
        const max = M.ots.reduce((m, z) => { const r = z.id.match(/^(OTT[IRO]-\d{4})-(\d{2,3})-[A-Z]$/); return r && r[1] === pref ? Math.max(m, Number(r[2])) : m; }, 0);
        box.className = 'ot-estado ok';
        box.innerHTML = 'Se generará la OT <b class="num">' + pref + '-' + String(max + 1).padStart(2, '0') + '-' + LETRA_TIPO[d.tipo] + '</b>';
      }
      $('#eoGuardar span', p).textContent = falta.length ? 'Guardar pre-OT' : nueva || x.sinId ? 'Generar OT' : 'Guardar';
    };
    $('#eoFecha', p).oninput = estado;
    pintarPasos();
    estado();
    let confirmarEquipo = false;
    $('#fOT', p).onsubmit = async e => {
      e.preventDefault();
      const d = leer();
      if (d.desc.length < 3) { toast('Escribí la descripción de la tarea', 'warn'); return; }
      if (d.sector && !crea && !sectoresDe(d.solicitante).some(z => Datos.clave(z) === Datos.clave(d.sector))) { toast('Elegí un sector de la lista' + (d.solicitante ? ' de ' + d.solicitante : ''), 'warn'); return; }
      if (d.equipo && !comboEquipo.exacta(d.equipo) && !crea) { toast('Elegí un equipo de la lista del sector', 'warn'); return; }
      if (d.equipo && !comboEquipo.exacta(d.equipo) && !d.sector) { toast('Elegí el sector del equipo nuevo', 'warn'); return; }
      if (d.pieza && !crea && !comboPieza.exacta(d.pieza)) { toast('Elegí una pieza de la lista', 'warn'); return; }
      if (d.equipoTrabajo && !crea && !comboEqT.exacta(d.equipoTrabajo)) { toast('Elegí un equipo de trabajo de la lista', 'warn'); return; }
      const sinTarea = d.pasos.findIndex(z => !z.tarea);
      if (sinTarea >= 0) { toast('Paso ' + (sinTarea + 1) + ': elegí la tarea', 'warn'); return; }
      if (!crea) { const nt = d.pasos.find(z => !M.tareas.some(t => Datos.clave(t.tarea) === Datos.clave(z.tarea))); if (nt) { toast('La tarea «' + nt.tarea + '» no está en el catálogo', 'warn'); return; } }
      if (d.otMant && !/^OTI-\d{4}-\d{3}$/.test(d.otMant)) { toast('OT Mant. asociada: formato OTI-AAMM-NNN', 'warn'); return; }
      if (d.equipo && !comboEquipo.exacta(d.equipo) && !confirmarEquipo) {
        const todos = (M.equipos || []).map(z => z.equipo);
        const sim = Combo.parecido(d.equipo, todos);
        if (sim) {
          const box = $('#eoSimilar', p);
          box.hidden = false;
          box.innerHTML = '<p>«' + esc(d.equipo) + '» se parece a «' + esc(sim) + '», que ya está en la base.</p><div class="acciones"><button type="button" class="btn" id="eoUsar">Usar «' + esc(sim) + '»</button><button type="button" class="btn" id="eoNuevo">Es un equipo nuevo</button></div>';
          $('#eoUsar', p).onclick = () => { $('#eoEquipo', p).value = sim; box.hidden = true; comboEquipo.revisar(); };
          $('#eoNuevo', p).onclick = () => { confirmarEquipo = true; box.hidden = true; $('#fOT', p).requestSubmit(); };
          box.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        confirmarEquipo = true;
      }
      if (confirmarEquipo) d.confirmarEquipo = true;
      if (!nueva && !x.sinId && $('#eoEstadoOT', p)) d.estado = $('#eoEstadoOT', p).value;
      const accion = nueva ? 'crearOT' : 'editarOT';
      if (!nueva) { if (x.sinId) { d.fila = x.fila; d.descOriginal = x.desc; } else d.id = x.id; }
      if (ra) { d.reasignaDe = ra.id; d.marcarNoEntregada = !!($('#eoMarcar', p) && $('#eoMarcar', p).checked); }
      if (nueva && !d.pasos.length) delete d.pasos;
      const etiqueta = nueva ? (ra ? 'Reasignación de ' + ra.id : 'OT nueva: ' + d.desc.slice(0, 40)) : (x.id || 'Pre-OT') + ': ' + d.desc.slice(0, 40);
      const np = d.pasos && d.pasos.length ? ' · ' + d.pasos.length + ' pasos' : '';
      Precarga.enviar(accion, d, etiqueta, {
        ok: r => {
          if (r.duplicado) return '';
          if (ra) return 'Reasignada: ' + (r.codigo || 'pre-OT creada') + ' ← ' + ra.id;
          if (r.codigo && (nueva || r.generado)) return 'OT generada: ' + r.codigo + np;
          if (!r.codigo) return 'Pre-OT guardada' + np + '. Falta: ' + (r.faltan || []).join(', ');
          return 'OT ' + r.codigo + ' actualizada' + np;
        }
      });
      clearTimeout(tGuardar);
      if (conBorrador) Borrador.borrar();
      Modal.cerrar();
      toast((nueva ? 'OT en carga' : 'Cambios en carga') + ': se guarda en segundo plano. Podés seguir con la próxima.', 'info', 2600);
    };
  }
};

function haceTxt(d) {
  const m = Math.round((Date.now() - d) / 60000);
  if (!isFinite(m)) return '';
  if (m < 1) return 'recién';
  if (m < 60) return 'hace ' + m + ' min';
  const h = Math.round(m / 60);
  if (h < 48) return 'hace ' + h + ' h';
  return 'el ' + fmtFC(d);
}
