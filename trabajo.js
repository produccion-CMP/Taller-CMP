'use strict';

const VTrabajo = {
  cronoMontado: false,
  montar() {
    this.cronoMontado = false;
    const p = Sesion.p;
    const avance = puede('avance.propio', 'avance.todos');
    $('#app').innerHTML =
      '<div class="mt-hola" style="--i:0"><div><h2>Hola, ' + esc((p.nombre || '').split(' ')[0]) + '</h2><p class="muted">' + esc(p.rolNombre) + (p.operario ? ' · operario vinculado: <b>' + esc(p.operario) + '</b>' : '') + '</p></div><div class="mt-stats" id="mtStats"></div></div>' +
      '<div class="grid g-trabajo">' +
        (avance ? '<div class="col">' + tarjeta(1, 'hud cr-card', 'Cronómetro de tarea', 'Iniciá al empezar, pausá con el motivo y finalizá: el registro se arma solo. Funciona sin conexión.', '<div id="crono"></div>') +
          tarjeta(2, 'plegable', 'Carga manual', 'Para corregir u olvidos del cronómetro', '<details id="detManual"><summary>Mostrar formulario</summary><form id="fAvance" class="form" novalidate></form></details>') + '</div>' : '') +
        '<div class="col">' +
          (avance ? tarjeta(2, '', 'Mis OT abiertas', 'Asignadas a vos en la planilla', '<div class="lista" id="misOT"></div>') : '') +
          (avance ? tarjeta(3, '', 'Mis últimos registros', '', '<div class="lista" id="misRegs"></div>') : '') +
        '</div>' +
      '</div>' +
      (puede('ot.cerrar') ? '<div class="grid g2">' + tarjeta(4, '', 'Cerrar OT', 'Carga el trabajo realizado y, si querés, la marca como entregada', '<form id="fCierre" class="form" novalidate></form>') + '</div>' : '');
  },

  actualizar() {
    this.listas();
    if ($('#crono') && !this.cronoMontado) { Crono.montar($('#crono')); this.cronoMontado = true; }
    if ($('#fAvance')) this.formAvance();
    if ($('#fCierre')) this.formCierre();
  },

  listas() {
    const M = App.M;
    const p = Sesion.p;
    const yo = p.operario;
    const mios = M.registros.filter(r => yo && r.operario === yo).sort((a, b) => (b.fecha || 0) - (a.fecha || 0) || (b.ini || 0) - (a.ini || 0));
    const h0 = hoy0();
    const mes0 = new Date(h0.getFullYear(), h0.getMonth(), 1);
    const hMes = mios.filter(r => r.fecha && r.fecha >= mes0).reduce((s, r) => s + r.horas, 0);
    const hHoy = mios.filter(r => r.fecha && r.fecha.getTime() === h0.getTime()).reduce((s, r) => s + r.horas, 0);
    const misAbiertas = M.ots.filter(o => o.abierta && !o.sinId && yo && o.operario === yo);
    if (!$('#mtStats')) return;
    $('#mtStats').innerHTML = yo ? [['Hoy', fmt1(hHoy) + ' h'], ['Este mes', fmt0(hMes) + ' h'], ['Mis OT abiertas', misAbiertas.length]].map(x => '<div><span>' + x[0] + '</span><b class="num">' + x[1] + '</b></div>').join('') : '';
    if ($('#misOT')) {
      $('#misOT').innerHTML = misAbiertas.length ? misAbiertas.map((o, i) => '<button class="fila-b" data-ot="' + esc(o.id) + '" style="--i:' + i + '"><span class="dias num">' + fmt0(o.hh) + 'h</span><span class="fb-txt"><b>' + esc(o.id) + '</b><small>' + esc(o.desc) + '</small><small class="faint">' + esc([o.equipo, o.sector].filter(Boolean).join(' · ')) + '</small></span><span class="fb-chips">' + chipCrit(o.criticidad) + chipEstado(o.estado) + '</span></button>').join('')
        : vacio(yo ? 'No tenés OT abiertas asignadas' : 'Tu usuario no tiene operario vinculado');
      $$('#misOT .fila-b').forEach(b => b.onclick = () => { const s = $('#avOT'); if (s) { s.value = b.dataset.ot; s.dispatchEvent(new Event('change')); s.scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
    }
    if ($('#misRegs')) {
      const pend = Cola.mios().filter(x => x.accion === 'registrarAvance').reverse().map((x, i) => '<button class="fila-b pendiente" data-cola="1" style="--i:' + i + '"><span class="dias num ' + (x.estado === 'error' ? 'mal' : 'warn') + '">' + (x.estado === 'error' ? '!' : '⏳') + '</span><span class="fb-txt"><b>' + esc(x.resumen) + '</b><small>' + esc(x.datos.avance) + '</small><small class="' + (x.estado === 'error' ? 'txt-mal' : 'faint') + '">' + (x.estado === 'error' ? esc(x.error) : 'Pendiente de envío') + '</small></span></button>').join('');
      const enviados = mios.slice(0, 15).map((r, i) => '<button class="fila-b" data-ot="' + esc(r.ot) + '" style="--i:' + i + '"><span class="dias num">' + fmt1(r.horas) + 'h</span><span class="fb-txt"><b>' + esc(r.ot) + ' · ' + fmtFC(r.fecha) + '</b><small>' + esc(r.avance) + '</small><small class="faint">' + fmtHora(r.ini) + '–' + fmtHora(r.fin) + ' · ' + esc(r.maquina) + ' · ' + esc(r.motivo) + '</small></span></button>').join('');
      $('#misRegs').innerHTML = pend + enviados || vacio('Todavía no hay registros tuyos');
      $$('#misRegs .fila-b[data-ot]').forEach(b => b.onclick = () => Drawer.ot(b.dataset.ot));
      $$('#misRegs .fila-b[data-cola]').forEach(b => b.onclick = () => Cola.modal());
    }
  },

  opcionesOT(soloAbiertas) {
    const yo = Sesion.p.operario;
    const ots = App.M.ots.filter(o => !o.sinId && (!soloAbiertas || o.abierta));
    const mias = ots.filter(o => yo && o.operario === yo);
    const otras = ots.filter(o => !(yo && o.operario === yo)).sort((a, b) => (b.fecha || 0) - (a.fecha || 0));
    const op = o => '<option value="' + esc(o.id) + '">' + esc(o.id + ' · ' + (o.desc || '').slice(0, 60)) + '</option>';
    return '<option value="">Elegí la OT…</option>' + (mias.length ? '<optgroup label="Mis OT">' + mias.map(op).join('') + '</optgroup>' : '') + '<optgroup label="' + (soloAbiertas ? 'Otras OT abiertas' : 'Todas las OT') + '">' + otras.map(op).join('') + '</optgroup>';
  },

  formAvance() {
    const f = $('#fAvance');
    const F = App.M.form;
    const ult = almacen.get('tcmp-ult-avance', {});
    const todos = puede('avance.todos');
    const chips = (nombre, lista, actual) => '<div class="chips" data-campo="' + nombre + '">' + lista.map(x => '<button type="button" class="' + (x === actual ? 'on' : '') + '" data-v="' + esc(x) + '">' + esc(x) + '</button>').join('') + '</div>';
    const grupos = {};
    F.motivos.forEach(m => { (grupos[m.tipo] = grupos[m.tipo] || []).push(m.motivo); });
    f.innerHTML =
      '<label class="campo-f ancho"><span>Orden de trabajo</span><select id="avOT" required>' + this.opcionesOT(!todos) + '</select><small id="avOTinfo" class="muted"></small></label>' +
      (todos ? '<label class="campo-f"><span>Operario</span><select id="avOper">' + F.operarios.map(o => '<option' + (o === Sesion.p.operario ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select></label>' : '') +
      '<label class="campo-f"><span>Fecha</span><input type="date" id="avFecha" value="' + isoDia(hoy0()) + '" max="' + isoDia(hoy0()) + '" required></label>' +
      '<div class="campo-f"><span>Horario</span><div class="horas"><input type="time" id="avIni" value="' + esc(ult.ini || '06:00') + '" required><span>→</span><input type="time" id="avFin" value="' + esc(ult.fin || '14:00') + '" required><b class="num" id="avDur"></b></div>' +
        '<div class="chips mini" id="avAtajos">' + ['06:00', '07:30', '10:00', '14:00', '15:30', '18:00'].map(h => '<button type="button" data-h="' + h + '">' + h + '</button>').join('') + '</div></div>' +
      '<div class="campo-f ancho"><span>Máquina usada</span>' + chips('maquina', F.maquinas, ult.maquina) + '</div>' +
      '<div class="campo-f"><span>Lugar</span>' + chips('lugar', ['Taller Cevil', 'Taller YB'], ult.lugar || 'Taller Cevil') + '</div>' +
      '<label class="campo-f"><span>Motivo de parada</span><select id="avMotivo" required><option value="">¿Por qué paraste?</option>' + Object.keys(grupos).map(g => '<optgroup label="' + esc(g) + '">' + grupos[g].map(m => '<option value="' + esc(m) + '">' + esc(Datos.limpio(m) === 'Paso termiando' ? 'Paso terminado' : m) + '</option>').join('') + '</optgroup>').join('') + '</select></label>' +
      '<label class="campo-f ancho"><span>¿Qué hiciste?</span><textarea id="avTxt" rows="3" maxlength="500" placeholder="Ej.: Se mecaniza chavetero del eje" required></textarea><button type="button" class="btn ghost sm" id="avRepetir" hidden>Repetir el último avance de esta OT</button></label>' +
      '<div class="acciones ancho"><button class="btn pri grande" id="avEnviar">' + ICON.ok + 'Registrar avance</button></div>';
    let foco = $('#avFin', f);
    $('#avIni', f).onfocus = () => { foco = $('#avIni', f); };
    $('#avFin', f).onfocus = () => { foco = $('#avFin', f); };
    $$('#avAtajos button', f).forEach(b => b.onclick = () => { foco.value = b.dataset.h; dur(); foco = foco.id === 'avIni' ? $('#avFin', f) : $('#avIni', f); });
    $$('.chips[data-campo] button', f).forEach(b => b.onclick = () => { $$('button', b.parentNode).forEach(x => x.classList.toggle('on', x === b)); });
    const dur = () => {
      const a = $('#avIni', f).value;
      const z = $('#avFin', f).value;
      if (!a || !z) { $('#avDur', f).textContent = ''; return; }
      let m = (Number(z.slice(0, 2)) * 60 + Number(z.slice(3))) - (Number(a.slice(0, 2)) * 60 + Number(a.slice(3)));
      if (m < 0) m += 1440;
      $('#avDur', f).textContent = fmt1(m / 60) + ' h';
      $('#avDur', f).classList.toggle('mal', m === 0 || m > 960);
    };
    $('#avIni', f).oninput = dur;
    $('#avFin', f).oninput = dur;
    dur();
    $('#avOT', f).onchange = () => {
      const o = App.M.ots.find(x => x.id === $('#avOT', f).value);
      $('#avOTinfo', f).textContent = o ? [o.equipo, o.sector, o.estado, fmt1(o.hh) + ' h acumuladas'].filter(Boolean).join(' · ') : '';
      const prev = App.M.registros.filter(r => o && r.ot === o.id).sort((a, b) => (b.fecha || 0) - (a.fecha || 0))[0];
      const rep = $('#avRepetir', f);
      rep.hidden = !prev;
      rep.onclick = () => { if (prev) { $('#avTxt', f).value = prev.avance; } };
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const elegido = n => { const b = $('.chips[data-campo="' + n + '"] button.on', f); return b ? b.dataset.v : ''; };
      const datos = {
        ot: $('#avOT', f).value, fecha: $('#avFecha', f).value, ini: $('#avIni', f).value, fin: $('#avFin', f).value,
        maquina: elegido('maquina'), lugar: elegido('lugar'), motivo: $('#avMotivo', f).value, avance: $('#avTxt', f).value.trim()
      };
      if (todos && $('#avOper', f)) datos.operario = $('#avOper', f).value;
      const falta = !datos.ot ? 'Elegí la OT' : !datos.maquina ? 'Elegí la máquina usada' : !datos.motivo ? 'Elegí el motivo de parada' : datos.avance.length < 3 ? 'Describí lo que hiciste' : '';
      if (falta) { toast(falta, 'warn'); return; }
      almacen.set('tcmp-ult-avance', { ini: datos.fin, fin: datos.fin === '14:00' ? '18:00' : '14:00', maquina: datos.maquina, lugar: datos.lugar });
      Cola.agregar('registrarAvance', datos, datos.ot + ' · ' + datos.fecha.split('-').reverse().join('/') + ' ' + datos.ini + '–' + datos.fin + ' · ' + datos.motivo);
      toast(navigator.onLine === false ? 'Guardado sin conexión: se envía al volver la señal' : 'Avance guardado, enviando…', 'ok', 3500);
      this.formAvance();
      this.listas();
      await Cola.procesar();
    };
  },

  formCierre() {
    const f = $('#fCierre');
    const ahora = new Date();
    const loc = d => isoDia(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    f.innerHTML =
      '<label class="campo-f ancho"><span>Orden de trabajo</span><select id="ciOT" required>' + this.opcionesOT(true) + '</select></label>' +
      '<label class="campo-f ancho"><span>Trabajo realizado</span><textarea id="ciTxt" rows="2" maxlength="500" required></textarea></label>' +
      '<label class="campo-f"><span>Materiales / insumos</span><input id="ciMat" maxlength="200" placeholder="Ej.: Electrodo 7018"></label>' +
      '<label class="campo-f"><span>Cantidad</span><input id="ciCant" type="number" min="0" step="any" value="1"></label>' +
      '<label class="campo-f"><span>Inicio</span><input id="ciIni" type="datetime-local" required></label>' +
      '<label class="campo-f"><span>Fin</span><input id="ciFin" type="datetime-local" value="' + loc(ahora) + '" max="' + loc(ahora) + '" required></label>' +
      '<label class="chk ancho"><input type="checkbox" id="ciEntregar" checked><span>Marcar la OT como «Entregado»</span></label>' +
      '<div class="acciones ancho"><button class="btn pri" id="ciEnviar">' + ICON.ok + 'Cerrar OT</button></div>';
    $('#ciOT', f).onchange = () => {
      const o = App.M.ots.find(x => x.id === $('#ciOT', f).value);
      if (o && o.primerTramo) $('#ciIni', f).value = isoDia(o.primerTramo) + 'T06:00';
      else if (o && o.fecha) $('#ciIni', f).value = isoDia(o.fecha) + 'T06:00';
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const d = { ot: $('#ciOT', f).value, desc: $('#ciTxt', f).value.trim(), material: $('#ciMat', f).value.trim(), cant: $('#ciCant', f).value, ini: $('#ciIni', f).value, fin: $('#ciFin', f).value, entregar: $('#ciEntregar', f).checked };
      const falta = !d.ot ? 'Elegí la OT' : d.desc.length < 3 ? 'Describí el trabajo realizado' : !d.ini || !d.fin ? 'Completá inicio y fin' : '';
      if (falta) { toast(falta, 'warn'); return; }
      await enviarForm($('#ciEnviar', f), 'cerrarOT', d, () => 'OT ' + d.ot + ' cerrada');
    };
  }
};

async function enviarForm(btn, accion, datos, mensaje) {
  btn.disabled = true;
  btn.classList.add('cargando');
  try {
    const r = await api(accion, datos);
    toast(mensaje(r), 'ok', 4500);
    btn.classList.remove('cargando');
    btn.classList.add('exito');
    setTimeout(() => btn.classList.remove('exito'), 1400);
    await cargar(true, true);
  } catch (e) {
    if (e.auth === false) { salir(e.message); return; }
    toast(e.message, 'bad', 7000);
  } finally {
    btn.disabled = false;
    btn.classList.remove('cargando');
  }
}
