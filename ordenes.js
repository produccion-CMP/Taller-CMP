'use strict';

const CAMPOS_CODIGO = [['fecha', 'fecha programada'], ['solicitante', 'solicitante'], ['tipo', 'tipo de trabajo'], ['lugar', 'lugar de trabajo']];
const LETRA_SOL = { 'Mantenimiento Industrial': 'I', 'Mantenimiento Vehicular': 'R', 'Otros': 'O' };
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
    $('#otBuscar').value = this.q;
    $('#otBuscar').oninput = () => { this.q = $('#otBuscar').value; this.recientes(); };
  },
  actualizar() {
    const pre = App.M.ots.filter(o => o.sinId);
    $('#preOT').innerHTML = pre.length ? pre.map((o, i) => {
      const f = faltanParaCodigo(o);
      return '<button class="fila-b" data-f="' + o.fila + '" style="--i:' + i + '"><span class="dias num warn">' + f.length + '</span><span class="fb-txt"><b>' + esc(o.desc || '(sin descripción)') + '</b><small>' + esc([o.grupo !== 'Otros' || o.equipo ? Datos.GRUPO_CORTO[o.grupo] : '', o.sector, o.equipo, o.pieza].filter(Boolean).join(' · ')) + '</small>' +
        '<small class="faltan">' + f.map(x => '<i>' + esc(x) + '</i>').join('') + '</small></span><span class="fb-chips">' + ICON.flecha + '</span></button>';
    }).join('') : vacio('No hay pre-OT pendientes');
    $$('#preOT .fila-b').forEach(b => b.onclick = () => EditorOT.abrir(App.M.ots.find(o => o.fila === Number(b.dataset.f))));
    this.recientes();
  },
  recientes() {
    const q = Datos.clave(this.q);
    const lista = App.M.ots.filter(o => !o.sinId && (!q || Datos.clave([o.id, o.desc, o.equipo, o.pieza, o.sector, o.operario].join(' ')).includes(q)))
      .sort((a, b) => (b.fecha || 0) - (a.fecha || 0)).slice(0, 30);
    $('#otRecientes').innerHTML = lista.length ? lista.map((o, i) => '<button class="fila-b" data-id="' + esc(o.id) + '" style="--i:' + i + '"><span class="dias num">' + (o.fecha ? fmtFC(o.fecha).slice(0, 5) : '–') + '</span><span class="fb-txt"><b>' + esc(o.id) + '</b><small>' + esc(o.desc) + '</small><small class="faint">' + esc([o.equipo, o.sector, o.operario].filter(Boolean).join(' · ')) + '</small></span><span class="fb-chips">' + chipEstado(o.estado) + '</span></button>').join('') : vacio('Sin resultados');
    $$('#otRecientes .fila-b').forEach(b => b.onclick = () => EditorOT.abrir(App.M.ots.find(o => o.id === b.dataset.id)));
  }
};

const EditorOT = {
  abrir(o, extra) {
    const M = App.M;
    const F = M.form;
    const nueva = !o;
    const ra = extra && extra.reasignaDe;
    const x = o || (ra ? { desc: ra.desc.replace(/^Reasignación de OTT[IRO]-\d{4}-\d{2,3}-[A-Z]:\s*/, ''), solicitante: ra.solicitante, sector: ra.sector, equipo: ra.equipo, pieza: ra.pieza, tipo: ra.tipo, criticidad: ra.criticidad, lugar: ra.lugar, otMant: ra.otMant, equipoTrabajo: ra.equipoTrabajo } : {});
    const cat = (k, alt) => (M.catalogos[k] && M.catalogos[k].length) ? M.catalogos[k] : alt;
    const sectores = cat('Sector', M.listas.sector);
    const equiposTrabajo = cat('Equipo de Trabajo', F.equiposTrabajo);
    const piezas = cat('Pieza', F.piezas);
    const puestoDe = {};
    M.ots.forEach(ot => { if (ot.operario && ot.puesto) { const k = ot.operario; puestoDe[k] = puestoDe[k] || {}; puestoDe[k][ot.puesto] = (puestoDe[k][ot.puesto] || 0) + 1; } });
    const seg = (n, lista, v) => '<div class="chips" data-campo="' + n + '">' + lista.map(z => '<button type="button" class="' + (z === v ? 'on' : '') + '" data-v="' + esc(z) + '">' + esc(z) + '</button>').join('') + '</div>';
    const sel = (id, lista, v, vacioTxt) => '<select id="' + id + '"><option value="">' + (vacioTxt || '—') + '</option>' + lista.map(z => '<option' + (z === v ? ' selected' : '') + '>' + esc(z) + '</option>').join('') + (v && !lista.includes(v) ? '<option selected>' + esc(v) + '</option>' : '') + '</select>';
    const titulo = ra ? 'Reasignar ' + ra.id : nueva ? 'Nueva OT' : x.sinId ? 'Completar pre-OT' : 'Editar ' + x.id;
    const p = Modal.abrir('<h2>' + titulo + '</h2>' + (ra ? '<p class="muted">Se crea una OT nueva vinculada a <b class="num">' + esc(ra.id) + '</b>' + (ra.operario ? ' (antes asignada a ' + esc(ra.operario) + ')' : '') + '. Elegí el nuevo operario y la fecha.</p>' : '') + '<div class="ot-estado" id="eoEstado"></div>' +
      '<form id="fOT" class="form" novalidate>' +
      '<label class="campo-f ancho"><span>Descripción de la tarea *</span><textarea id="eoDesc" rows="2" maxlength="300" required>' + esc(x.desc || '') + '</textarea></label>' +
      '<div class="campo-f ancho"><span>Solicitante</span>' + seg('grupo', Datos.GRUPOS, x.solicitante || '') + '</div>' +
      '<label class="campo-f"><span>Sector</span>' + sel('eoSector', sectores, x.sector, 'Elegí el sector') + '</label>' +
      '<label class="campo-f"><span>Máquina / equipo</span><input id="eoEquipo" value="' + esc(x.equipo || '') + '" placeholder="Escribí o elegí"></label>' +
      '<label class="campo-f"><span>Pieza a intervenir</span><input id="eoPieza" value="' + esc(x.pieza || '') + '" placeholder="Escribí o elegí"></label>' +
      '<label class="campo-f"><span>OT Mant. asociada</span><input id="eoOtMant" value="' + esc(x.otMant || '') + '" placeholder="OTI-2612-001" maxlength="12"></label>' +
      '<label class="campo-f"><span>Operario</span>' + sel('eoOper', F.operarios, x.operario, 'Sin asignar') + '</label>' +
      '<label class="campo-f"><span>Puesto</span>' + sel('eoPuesto', F.puestos, x.puesto) + '</label>' +
      '<label class="campo-f"><span>Equipo de trabajo</span>' + sel('eoEqT', equiposTrabajo, x.equipoTrabajo) + '</label>' +
      '<div class="campo-f"><span>Criticidad</span>' + seg('criticidad', ['Alta', 'Media', 'Baja'], x.criticidad) + '</div>' +
      '<div class="campo-f ancho"><span>Tipo de trabajo</span>' + seg('tipo', Object.keys(LETRA_TIPO), x.tipo) + '</div>' +
      '<div class="campo-f ancho"><span>Lugar de trabajo</span>' + seg('lugar', ['Taller Cevil', 'Taller YB', 'Taller Cevil / YB'], x.lugar) + '</div>' +
      '<label class="campo-f"><span>Fecha programada</span><input type="date" id="eoFecha" value="' + (x.fecha ? isoDia(x.fecha) : '') + '"></label>' +
      '<label class="campo-f"><span>Fecha requerida</span><input type="date" id="eoReq" value="' + (x.fechaReq ? isoDia(x.fechaReq) : '') + '"></label>' +
      '<label class="campo-f"><span>Horas estimadas</span><input type="number" id="eoHoras" min="0" step="0.5" inputmode="decimal" value="' + (x.horasEst != null ? x.horasEst : '') + '"></label>' +
      (!nueva && !x.sinId ? '<label class="campo-f"><span>Estado</span>' + sel('eoEstadoOT', Datos.ESTADOS, x.estado) + '</label>' : '') +
      (ra && ra.estado !== 'No entregado' ? '<label class="chk ancho"><input type="checkbox" id="eoMarcar" checked><span>Marcar ' + esc(ra.id) + ' como «No entregado»</span></label>' : '') +
      '<div class="ancho eo-similar" id="eoSimilar" hidden></div>' +
      '<div class="acciones ancho"><button type="button" class="btn ghost" data-cerrar>Cancelar</button><button class="btn pri grande" id="eoGuardar">' + ICON.ok + '<span>Guardar</span></button></div></form>', 'ancho ot-modal');
    $$('[data-cerrar]', p).forEach(b => b.onclick = () => Modal.cerrar());
    $$('.chips[data-campo] button', p).forEach(b => b.onclick = () => {
      const ya = b.classList.contains('on');
      $$('button', b.parentNode).forEach(z => z.classList.remove('on'));
      if (!ya) b.classList.add('on');
      estado();
    });
    const elegido = n => { const b = $('.chips[data-campo="' + n + '"] button.on', p); return b ? b.dataset.v : ''; };
    const combo = Combo.crear($('#eoEquipo', p), {
      opciones: () => M.equipos.map(e => ({ v: e.equipo, extra: e.sector })),
      prioridad: () => $('#eoSector', p).value,
      permitirNuevo: true,
      textoNuevo: () => $('#eoSector', p).value ? 'en ' + $('#eoSector', p).value : '(elegí el sector)',
      alElegir: op => { if (op.extra && !$('#eoSector', p).value) $('#eoSector', p).value = op.extra; estado(); }
    });
    Combo.crear($('#eoPieza', p), { opciones: () => piezas.map(v => ({ v })), permitirNuevo: true, textoNuevo: () => '(lista de piezas)' });
    $('#eoOper', p).onchange = () => {
      const m = puestoDe[$('#eoOper', p).value];
      if (m && !$('#eoPuesto', p).value) $('#eoPuesto', p).value = Object.keys(m).sort((a, b) => m[b] - m[a])[0];
    };
    $('#eoSector', p).onchange = () => combo.revisar();
    const leer = () => ({
      desc: $('#eoDesc', p).value.trim(), solicitante: elegido('grupo'), sector: $('#eoSector', p).value, equipo: Combo.prolijo($('#eoEquipo', p).value),
      pieza: Combo.prolijo($('#eoPieza', p).value), otMant: $('#eoOtMant', p).value.trim().toUpperCase(), operario: $('#eoOper', p).value, puesto: $('#eoPuesto', p).value,
      equipoTrabajo: $('#eoEqT', p).value, criticidad: elegido('criticidad'), tipo: elegido('tipo'), lugar: elegido('lugar'),
      fecha: $('#eoFecha', p).value, fechaRequerida: $('#eoReq', p).value, horasEstimadas: $('#eoHoras', p).value
    });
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
    ['#eoFecha'].forEach(s => { $(s, p).oninput = estado; });
    estado();
    let confirmarEquipo = false;
    $('#fOT', p).onsubmit = async e => {
      e.preventDefault();
      const d = leer();
      if (d.desc.length < 3) { toast('Escribí la descripción de la tarea', 'warn'); return; }
      if (d.equipo && !combo.exacta(d.equipo) && !d.sector) { toast('Elegí el sector del equipo nuevo', 'warn'); return; }
      if (d.otMant && !/^OTI-\d{4}-\d{3}$/.test(d.otMant)) { toast('OT Mant. asociada: formato OTI-AAMM-NNN', 'warn'); return; }
      if (confirmarEquipo) d.confirmarEquipo = true;
      if (!nueva && !x.sinId && $('#eoEstadoOT', p)) d.estado = $('#eoEstadoOT', p).value;
      const accion = nueva ? 'crearOT' : 'editarOT';
      if (!nueva) { if (x.sinId) { d.fila = x.fila; d.descOriginal = x.desc; } else d.id = x.id; }
      if (ra) { d.reasignaDe = ra.id; d.marcarNoEntregada = !!($('#eoMarcar', p) && $('#eoMarcar', p).checked); }
      const b = $('#eoGuardar', p);
      b.disabled = true;
      b.classList.add('cargando');
      try {
        const r = await api(accion, d);
        Modal.cerrar();
        if (ra) toast('Reasignada: ' + (r.codigo || 'pre-OT creada') + ' ← ' + ra.id, 'ok', 6000);
        else if (r.codigo && (nueva || r.generado)) toast('OT generada: ' + r.codigo, 'ok', 6000);
        else if (!r.codigo) toast('Pre-OT guardada. Falta: ' + r.faltan.join(', '), 'ok', 6000);
        else toast('OT ' + r.codigo + ' actualizada', 'ok', 3500);
        await cargar(true, true);
      } catch (er) {
        if (er.auth === false) return salir(er.message);
        const m = String(er.message).match(/^PARECIDO::(.+?)::(.*)$/);
        if (m) {
          const box = $('#eoSimilar', p);
          box.hidden = false;
          box.innerHTML = '<p>' + esc(m[2]) + '</p><div class="acciones"><button type="button" class="btn" id="eoUsar">Usar «' + esc(m[1]) + '»</button><button type="button" class="btn" id="eoNuevo">Es un equipo nuevo</button></div>';
          $('#eoUsar', p).onclick = () => { $('#eoEquipo', p).value = m[1]; box.hidden = true; combo.revisar(); };
          $('#eoNuevo', p).onclick = () => { confirmarEquipo = true; box.hidden = true; $('#fOT', p).requestSubmit(); };
          box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          toast(er.message, 'bad', 7000);
        }
      } finally {
        b.disabled = false;
        b.classList.remove('cargando');
      }
    };
  }
};
