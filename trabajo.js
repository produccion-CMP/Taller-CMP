'use strict';

const FormBorrador = {
  k(n) { return 'tcmp-bf-' + ((Sesion.p && (Sesion.p.usuario || Sesion.p.nombre)) || 'x') + '-' + n; },
  leer(n) { const x = almacen.get(this.k(n), null); return x && Date.now() - x.t < 7 * 86400000 ? x.v : null; },
  borrar(n) { almacen.del(this.k(n)); },
  guardar(n, v, vacio) { if (vacio) this.borrar(n); else almacen.set(this.k(n), { t: Date.now(), v }); },
  capturar(f) {
    const v = { c: {}, ch: {} };
    $$('input[id], select[id], textarea[id]', f).forEach(el => { if (!el.closest('.nv-panel')) v.c[el.id] = el.type === 'checkbox' ? el.checked : el.value; });
    $$('.chips[data-campo]', f).forEach(c => { const on = $('button.on', c); v.ch[c.dataset.campo] = on ? on.dataset.v : ''; });
    return v;
  },
  aplicar(f, v, saltar) {
    Object.keys(v.c || {}).forEach(id => {
      if (saltar && saltar.includes(id)) return;
      const el = f.querySelector('#' + CSS.escape(id));
      if (!el) return;
      if (el.type === 'checkbox') el.checked = !!v.c[id];
      else if (el.tagName === 'SELECT' && ![...el.options].some(o => o.value === v.c[id])) return;
      else el.value = v.c[id];
    });
    Object.keys(v.ch || {}).forEach(k => {
      const c = $('.chips[data-campo="' + k + '"]', f);
      if (!c || !v.ch[k]) return;
      const b = [...c.querySelectorAll('button[data-v]')].find(x => x.dataset.v === v.ch[k]);
      if (b) [...c.querySelectorAll('button[data-v]')].forEach(x => x.classList.toggle('on', x === b));
    });
  },
  aviso(f, alDescartar) {
    const d = document.createElement('div');
    d.className = 'bf-aviso ancho';
    d.innerHTML = '<span>' + ICON.ok + 'Recuperamos lo que estabas cargando.</span><button type="button" class="btn ghost sm">Descartar y empezar de nuevo</button>';
    f.prepend(d);
    $('button', d).onclick = alDescartar;
  },
  vigilar(f, guardar) {
    let t = 0;
    const prog = () => { clearTimeout(t); t = setTimeout(guardar, 250); };
    f.addEventListener('input', prog);
    f.addEventListener('change', prog);
    f.addEventListener('click', e => { if (e.target.closest('.chips button, .pz-btn, #ciMas, .nv-ok')) prog(); });
  }
};

const VTrabajo = {
  cronoMontado: false,
  montar() {
    this.cronoMontado = false;
    this.regEnlazado = false;
    const p = Sesion.p;
    const avance = puede('avance.propio', 'avance.todos');
    $('#app').innerHTML =
      '<div class="mt-hola" style="--i:0"><div><h2>Hola, ' + esc((p.nombre || '').split(' ')[0]) + '</h2><p class="muted">' + esc(p.rolNombre) + (p.operario ? ' · operario vinculado: <b>' + esc(p.operario) + '</b>' : '') + '</p></div><div class="mt-stats" id="mtStats"></div></div>' +
      ((avance && p.operario) || puede('ot.cerrar') ? '<div class="grid ' + ((avance && p.operario) && puede('ot.cerrar') ? 'g2' : 'g1') + ' jz-grid">' + (avance && p.operario ? JornadaUI.tarjetaOperario() : '') + (puede('ot.cerrar') ? JornadaUI.tarjetaEncargado() : '') + '</div>' : '') +
      '<div class="grid g-trabajo">' +
        (avance ? '<div class="col">' + tarjeta(1, 'hud cr-card', 'Registrar trabajo', 'Elegí cómo: con el cronómetro el registro se arma solo; con la carga manual indicás el horario. Funciona sin conexión.', this.cabeceraRegistro() + '<div id="crono" data-panel="crono"></div><form id="fAvance" class="form" data-panel="manual" novalidate></form>') + '</div>' : '') +
        '<div class="col">' +
          (avance ? tarjeta(2, '', 'Mis pasos pendientes', 'Pasos de OT asignados a vos · tocá uno para registrar', '<div class="lista" id="misPasos"></div>') : '') +
          (avance ? tarjeta(2, '', 'Mis OT abiertas', 'Responsable de la OT o de alguno de sus pasos', '<div class="lista" id="misOT"></div>') : '') +
          (avance ? tarjeta(3, '', 'Mis últimos registros', '', '<div class="lista" id="misRegs"></div>') : '') +
        '</div>' +
      '</div>' +
      (puede('ot.cerrar') ? '<div class="grid g2">' + tarjeta(4, '', 'Cerrar OT', 'Carga el trabajo realizado y, si querés, la marca como entregada', '<form id="fCierre" class="form" novalidate></form>') + '</div>' : '');
  },

  metodo() { return almacen.get('tcmp-metodo', 'crono') === 'manual' ? 'manual' : 'crono'; },
  op() { const s = $('#rtOper'); return (s && s.value) || Sesion.p.operario || ''; },
  cabeceraRegistro() {
    const todos = puede('avance.todos');
    const ops = (App.M ? App.M.form.operarios : []).filter(o => !Datos.esTercero(o)).slice().sort((a, b) => a.localeCompare(b, 'es'));
    const m = this.metodo();
    return '<div class="rt-top">' +
      '<div class="seg rt-seg" id="rtMetodo" role="tablist"><button type="button" data-m="crono" class="' + (m === 'crono' ? 'on' : '') + '">' + Crono.ico('play') + 'Cronómetro</button><button type="button" data-m="manual" class="' + (m === 'manual' ? 'on' : '') + '">' + ICON.editar + 'Carga manual</button></div>' +
      (todos ? '<label class="campo-f rt-op"><span>Registrar para</span><select id="rtOper">' + ops.map(o => '<option' + (o === (this.opSel || Sesion.p.operario) ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + (!ops.includes(this.opSel || Sesion.p.operario || '') ? '<option value="" selected>Elegí el operario…</option>' : '') + '</select></label>' : '') +
      '</div>' + (todos ? '<div class="rt-turno" id="rtTurno"></div>' : '');
  },
  enlazarRegistro() {
    const aplicar = () => {
      const m = this.metodo();
      $$('#rtMetodo button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
      $$('[data-panel]').forEach(x => { x.hidden = x.dataset.panel !== m; });
    };
    $$('#rtMetodo button').forEach(b => b.onclick = () => { almacen.set('tcmp-metodo', b.dataset.m); aplicar(); });
    aplicar();
    const s = $('#rtOper');
    if (s) {
      Nuevo.select(s, 'operario');
      s.onchange = () => { this.opSel = s.value; this.pintarTurno(); if ($('#fAvance')) this.formAvance(); if (Crono.estado().estado === '' && $('#crOT')) $('#crOT').dispatchEvent(new Event('change')); };
    }
    this.pintarTurno();
  },
  pintarTurno() {
    const box = $('#rtTurno');
    if (!box) return;
    const op = this.op();
    if (!op) { box.innerHTML = ''; return; }
    const j = App.M.jornadas.get(hoy0().getTime() + '|' + op);
    box.innerHTML = '<span>' + ICON.reloj + 'Turno de hoy de <b>' + esc(op) + '</b>: ' + (j ? '<b class="num">' + JornadaUI.hm(j.ini) + ' → ' + JornadaUI.hm(j.fin) + '</b>' + (j.cierre != null ? ' · cerrado ' + JornadaUI.hm(j.cierre) : '') : 'sin cargar') + '</span><button type="button" class="btn ghost sm" id="rtTurnoBtn">' + (j ? 'Cambiar o cargar otro día' : 'Cargar turno') + '</button>';
    $('#rtTurnoBtn').onclick = () => JornadaUI.cargarPara(op);
  },

  actualizar() {
    this.listas();
    if ($('#rtMetodo') && !this.regEnlazado) { this.enlazarRegistro(); this.regEnlazado = true; } else this.pintarTurno();
    JornadaUI.refrescar();
    if ($('#crono') && !this.cronoMontado) { Crono.montar($('#crono')); this.cronoMontado = true; }
    if ($('#fAvance')) this.formAvance();
    if ($('#fCierre')) { this.formCierre(this.cerrarPend); if (this.cerrarPend) setTimeout(() => $('#fCierre') && $('#fCierre').scrollIntoView({ behavior: 'smooth' }), 300); this.cerrarPend = null; }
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
    const misAbiertas = M.ots.filter(o => o.abierta && !o.sinId && yo && (o.operario === yo || (o.pasos || []).some(x => x.responsable === yo)));
    if (!$('#mtStats')) return;
    $('#mtStats').innerHTML = yo ? [['Hoy', fmt1(hHoy) + ' h'], ['Este mes', fmt0(hMes) + ' h'], ['Mis OT abiertas', misAbiertas.length]].map(x => '<div><span>' + x[0] + '</span><b class="num">' + x[1] + '</b></div>').join('') : '';
    if ($('#misPasos')) {
      const mp = PasosUI.misPasos(yo);
      $('#misPasos').innerHTML = mp.length ? mp.map(({ x, o }, i) => {
        const av = Datos.avisoPaso(o, x);
        return '<button class="fila-b" data-ot="' + esc(o.id) + '" data-paso="' + esc(x.id) + '" style="--i:' + i + '"><span class="dias num" style="background:' + (x.estado === 'En curso' ? 'var(--accent-soft)' : '') + '">' + x.etapa + '</span><span class="fb-txt"><b>' + esc(x.tarea) + ' · ' + esc(o.id) + '</b><small>' + esc(o.desc) + '</small>' +
          '<small class="' + (av ? 'txt-warn' : 'faint') + '">' + (av ? '⚠ ' + esc(av) : esc([x.maquina && !Datos.sinMaq(x.maquina) ? x.maquina : '', x.estado, x.horas ? fmt1(x.horas) + ' h' : ''].filter(Boolean).join(' · '))) + '</small></span><span class="fb-chips">' + chipCrit(o.criticidad) + '</span></button>';
      }).join('') : vacio(yo ? 'No tenés pasos pendientes' : 'Tu usuario no tiene operario vinculado');
      $$('#misPasos .fila-b').forEach(b => b.onclick = () => VTrabajo.usarPaso(b.dataset.ot, b.dataset.paso));
    }
    if ($('#misOT')) {
      $('#misOT').innerHTML = misAbiertas.length ? misAbiertas.map((o, i) => '<button class="fila-b" data-ot="' + esc(o.id) + '" style="--i:' + i + '"><span class="dias num">' + fmt0(o.hh) + 'h</span><span class="fb-txt"><b>' + esc(o.id) + '</b><small>' + esc(o.desc) + '</small><small class="faint">' + esc([o.equipo, o.sector].filter(Boolean).join(' · ')) + '</small></span><span class="fb-chips">' + chipCrit(o.criticidad) + chipEstado(o.estado) + '</span></button>').join('')
        : vacio(yo ? 'No tenés OT abiertas asignadas' : 'Tu usuario no tiene operario vinculado');
      $$('#misOT .fila-b').forEach(b => b.onclick = () => VTrabajo.usarPaso(b.dataset.ot, ''));
    }
    if ($('#misRegs')) {
      const pend = Cola.mios().filter(x => x.accion === 'registrarAvance').reverse().map((x, i) => '<button class="fila-b pendiente" data-cola="1" style="--i:' + i + '"><span class="dias num ' + (x.estado === 'error' ? 'mal' : 'warn') + '">' + (x.estado === 'error' ? '!' : '⏳') + '</span><span class="fb-txt"><b>' + esc(x.resumen) + '</b><small>' + esc(x.datos.avance) + '</small><small class="' + (x.estado === 'error' ? 'txt-mal' : 'faint') + '">' + (x.estado === 'error' ? esc(x.error) : 'Pendiente de envío') + '</small></span></button>').join('');
      const enviados = mios.slice(0, 15).map((r, i) => '<button class="fila-b" data-ot="' + esc(r.ot) + '" style="--i:' + i + '"><span class="dias num">' + fmt1(r.horas) + 'h</span><span class="fb-txt"><b>' + esc(r.ot) + ' · ' + fmtFC(r.fecha) + '</b><small>' + esc(r.avance) + '</small><small class="faint">' + fmtHora(r.ini) + '–' + fmtHora(r.fin) + ' · ' + esc(r.maquina || Datos.SIN_MAQ) + ' · ' + esc(r.motivo) + '</small></span></button>').join('');
      $('#misRegs').innerHTML = pend + enviados || vacio('Todavía no hay registros tuyos');
      $$('#misRegs .fila-b[data-ot]').forEach(b => b.onclick = () => Drawer.ot(b.dataset.ot));
      $$('#misRegs .fila-b[data-cola]').forEach(b => b.onclick = () => Cola.modal());
    }
  },

  usarPaso(ot, paso) {
    const e = Crono.estado();
    const s = !e.estado && $('#crOT') ? $('#crOT') : $('#avOT');
    if (!s) return;
    if (s.id === 'avOT' && $('#detManual')) $('#detManual').open = true;
    s.value = ot;
    s.dispatchEvent(new Event('change'));
    const ps = $(s.id === 'crOT' ? '#crPaso' : '#avPaso');
    if (ps && paso) { ps.value = paso; ps.dispatchEvent(new Event('change')); }
    s.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (e.estado) toast('El cronómetro está en uso: cargué la OT en la carga manual', 'warn', 4000);
  },

  opcionesOT(soloAbiertas) {
    const yo = Sesion.p.operario;
    const ots = App.M.ots.filter(o => !o.sinId && (!soloAbiertas || o.abierta));
    const esMia = o => yo && (o.operario === yo || (o.pasos || []).some(x => x.responsable === yo && x.estado !== 'Terminado'));
    const mias = ots.filter(esMia);
    const otras = ots.filter(o => !esMia(o)).sort((a, b) => (b.fecha || 0) - (a.fecha || 0));
    const op = o => '<option value="' + esc(o.id) + '">' + esc(o.id + ' · ' + (o.desc || '').slice(0, 60)) + '</option>';
    return '<option value="">Elegí la OT…</option>' + (mias.length ? '<optgroup label="Mis OT">' + mias.map(op).join('') + '</optgroup>' : '') + '<optgroup label="' + (soloAbiertas ? 'Otras OT abiertas' : 'Todas las OT') + '">' + otras.map(op).join('') + '</optgroup>';
  },

  formAvance() {
    const f = $('#fAvance');
    const F = App.M.form;
    const ult = Object.assign({}, almacen.get('tcmp-ult-avance', {}));
    const opF = this.op();
    const jo = opF && opF !== Sesion.p.operario ? App.M.jornadas.get(hoy0().getTime() + '|' + opF) : Jornada.hoy();
    const hm = x => fmtHora(((x % 1440) + 1440) % 1440).padStart(5, '0');
    const atajos = ['06:00', '07:30', '10:00', '14:00', '15:30', '18:00'];
    if (jo) {
      const mios = App.M.registros.filter(r => r.operario === opF && r.fecha && r.fecha.getTime() === hoy0().getTime() && r.fin != null);
      const ahora = new Date().getHours() * 60 + new Date().getMinutes();
      ult.ini = hm(mios.length ? Math.max(...mios.map(r => r.fin)) : jo.ini);
      ult.fin = hm(Math.min(ahora, jo.fin));
      atajos.push(hm(jo.ini), hm(jo.fin));
    }
    const atajosU = Array.from(new Set(atajos)).sort();
    const todos = puede('avance.todos');
    const chips = (nombre, lista, actual) => '<div class="chips" data-campo="' + nombre + '">' + lista.map(x => '<button type="button" class="' + (x === actual ? 'on' : '') + '" data-v="' + esc(x) + '">' + esc(x) + '</button>').join('') + '</div>';
    const grupos = {};
    F.motivos.forEach(m => { (grupos[m.tipo] = grupos[m.tipo] || []).push(m.motivo); });
    f.innerHTML =
      '<label class="campo-f ancho"><span>Orden de trabajo</span><select id="avOT" required>' + this.opcionesOT(!todos) + '</select><small id="avOTinfo" class="muted"></small></label>' +
      '<div class="ancho" id="avPasoBox"></div>' +
      '<label class="campo-f"><span>Fecha</span><input type="date" id="avFecha" value="' + isoDia(hoy0()) + '" max="' + isoDia(hoy0()) + '" required></label>' +
      '<div class="campo-f"><span>Horario</span><div class="horas"><input type="time" id="avIni" value="' + esc(ult.ini || '06:00') + '" required><span>→</span><input type="time" id="avFin" value="' + esc(ult.fin || '14:00') + '" required><b class="num" id="avDur"></b></div>' +
        '<div class="chips mini" id="avAtajos">' + atajosU.map(h => '<button type="button" data-h="' + h + '"' + (jo && (h === hm(jo.ini) || h === hm(jo.fin)) ? ' class="jor-h" title="Tu jornada"' : '') + '>' + h + '</button>').join('') + '</div></div>' +
      '<div class="campo-f ancho"><span>Máquina usada</span>' + chips('maquina', [Datos.SIN_MAQ].concat(F.maquinas), Datos.sinMaq(ult.maquina) ? Datos.SIN_MAQ : ult.maquina) + '</div>' +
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
    Nuevo.chips($('.chips[data-campo="maquina"]', f), 'maquina');
    Nuevo.select($('#avMotivo', f), 'motivo', () => ({ tipo: 'Laboral', computo: 'Trabajo' }));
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
      const yo = this.op();
      $('#avPasoBox', f).innerHTML = o ? PasosUI.campo(o, 'avPaso', undefined, yo) : '';
      if (o) PasosUI.enlazar(f, 'avPaso', o);
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const elegido = n => { const b = $('.chips[data-campo="' + n + '"] button.on', f); return b ? b.dataset.v : ''; };
      const datos = {
        ot: $('#avOT', f).value, fecha: $('#avFecha', f).value, ini: $('#avIni', f).value, fin: $('#avFin', f).value,
        maquina: elegido('maquina'), lugar: elegido('lugar'), motivo: $('#avMotivo', f).value, avance: $('#avTxt', f).value.trim(),
        paso: $('#avPaso', f) ? $('#avPaso', f).value : ''
      };
      if (todos) { datos.operario = this.op(); if (!datos.operario) { toast('Elegí el operario', 'warn'); return; } }
      const falta = !datos.ot ? 'Elegí la OT' : !datos.maquina ? 'Elegí la máquina usada o «Sin máquina»' : !datos.motivo ? 'Elegí el motivo de parada' : datos.avance.length < 3 ? 'Describí lo que hiciste' : '';
      if (falta) { toast(falta, 'warn'); return; }
      FormBorrador.borrar(claveB);
      f.dataset.sucio = '';
      almacen.set('tcmp-ult-avance', { ini: datos.fin, fin: datos.fin === '14:00' ? '18:00' : '14:00', maquina: datos.maquina, lugar: datos.lugar });
      Cola.agregar('registrarAvance', datos, datos.ot + ' · ' + datos.fecha.split('-').reverse().join('/') + ' ' + datos.ini + '–' + datos.fin + ' · ' + datos.motivo);
      toast(navigator.onLine === false ? 'Guardado sin conexión: se envía al volver la señal' : 'Avance guardado, enviando…', 'ok', 3500);
      this.formAvance();
      this.listas();
      await Cola.procesar();
    };
    const claveB = 'avance-' + (opF || '');
    const guardarB = () => { const v = FormBorrador.capturar(f); const vacio = !v.c.avOT && !(v.c.avTxt || '').trim(); FormBorrador.guardar(claveB, v, vacio); f.dataset.sucio = vacio ? '' : '1'; };
    const prevB = FormBorrador.leer(claveB);
    if (prevB) {
      if (prevB.c.avOT && $('#avOT', f) && [...$('#avOT', f).options].some(o => o.value === prevB.c.avOT)) { $('#avOT', f).value = prevB.c.avOT; $('#avOT', f).dispatchEvent(new Event('change')); }
      FormBorrador.aplicar(f, prevB, ['avOT']);
      f.dataset.sucio = '1';
      FormBorrador.aviso(f, () => { FormBorrador.borrar(claveB); f.dataset.sucio = ''; this.formAvance(); });
    }
    FormBorrador.vigilar(f, guardarB);
  },

  formCierre(otInicial) {
    const f = $('#fCierre');
    const M = App.M;
    const ahora = new Date();
    const loc = d => isoDia(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const crea = puede('catalogo.editar');
    const pend = M.ots.filter(o => o.pendienteCierre && !o.sinId).sort((a, b) => a.finTrabajo - b.finTrabajo);
    const op = o => '<option value="' + esc(o.id) + '">' + esc(o.id + ' · ' + (o.desc || '').slice(0, 60)) + '</option>';
    const resto = M.ots.filter(o => o.abierta && !o.sinId && !o.pendienteCierre).sort((a, b) => (b.fecha || 0) - (a.fecha || 0));
    f.innerHTML =
      (pend.length ? '<div class="ci-pend ancho"><b>' + pend.length + ' OT con «Trabajo Finalizado» esperan tu cierre</b>' + pend.map(o => '<button type="button" class="chip-b" data-ot="' + esc(o.id) + '">' + esc(o.id) + ' <small>' + fmtFC(o.finTrabajo) + '</small></button>').join('') + '</div>' : '') +
      '<label class="campo-f ancho"><span>Orden de trabajo</span><select id="ciOT" required><option value="">Elegí la OT…</option>' + (pend.length ? '<optgroup label="Finalizadas, para cerrar">' + pend.map(op).join('') + '</optgroup>' : '') + '<optgroup label="Otras OT abiertas">' + resto.map(op).join('') + '</optgroup></select><small id="ciInfo" class="muted"></small></label>' +
      '<label class="campo-f ancho"><span>Trabajo realizado</span><textarea id="ciTxt" rows="2" maxlength="500" required></textarea></label>' +
      '<div class="campo-f ancho"><span>Materiales / insumos consumidos</span><div class="mat-lista" id="ciMats"></div><button type="button" class="btn ghost sm" id="ciMas">' + ICON.mas + 'Agregar material</button></div>' +
      '<label class="campo-f"><span>Inicio</span><input id="ciIni" type="datetime-local" required></label>' +
      '<label class="campo-f"><span>Fin</span><input id="ciFin" type="datetime-local" value="' + loc(ahora) + '" max="' + loc(ahora) + '" required><small id="ciFinInfo" class="muted"></small></label>' +
      '<label class="chk ancho"><input type="checkbox" id="ciEntregar" checked><span>Marcar la OT como «Entregado»</span></label>' +
      '<div class="acciones ancho"><button class="btn pri" id="ciEnviar">' + ICON.ok + 'Cerrar OT</button></div>';
    let mats = [];
    const unidadDe = m => { const x = M.materiales.find(z => Datos.clave(z.material) === Datos.clave(m)); return x ? x.unidad : ''; };
    const pintar = () => {
      $('#ciMats', f).innerHTML = mats.length ? mats.map((m, i) => '<div class="mat-f" data-i="' + i + '"><div class="mat-nc"><input class="mat-n" value="' + esc(m.material) + '" placeholder="Material o insumo"></div><input class="mat-c num" type="number" min="0" step="any" inputmode="decimal" value="' + esc(m.cantidad) + '" placeholder="Cant."><select class="mat-u"' + (unidadDe(m.material) ? ' disabled' : '') + '>' + M.unidades.map(u => '<option' + ((unidadDe(m.material) || m.unidad || 'u') === u ? ' selected' : '') + '>' + esc(u) + '</option>').join('') + '</select><button type="button" class="pz-btn mal" data-q aria-label="Quitar">✕</button></div>').join('') : '<p class="pz-vacio">Sin materiales: se registra «Ninguno».</p>';
      $$('.mat-f', f).forEach(row => {
        const i = Number(row.dataset.i);
        Combo.crear($('.mat-n', row), {
          nuevo: Nuevo.combo($('.mat-n', row), 'material', null, n => { const x = M.materiales.find(z => z.material === n); mats[i].material = n; mats[i].unidad = x ? x.unidad : 'u'; const u = $('.mat-u', row); u.value = mats[i].unidad; u.disabled = true; if (this.guardarCierre) this.guardarCierre(); }),
          opciones: () => M.materiales.map(x => ({ v: x.material, extra: x.unidad })),
          permitirNuevo: crea,
          textoNuevo: () => '(catálogo de materiales)',
          textoNoPermitido: () => 'No está en el catálogo de materiales. Elegí de la lista' + (crea ? '' : ' o pedile al encargado que lo agregue') + '.',
          alElegir: o2 => { mats[i].material = o2.v; mats[i].unidad = o2.extra || 'u'; const u = $('.mat-u', row); u.value = mats[i].unidad; u.disabled = true; $('.mat-c', row).focus(); }
        });
        $('.mat-n', row).addEventListener('change', () => { mats[i].material = Combo.prolijo($('.mat-n', row).value); const u = unidadDe(mats[i].material); $('.mat-u', row).disabled = !!u; if (u) $('.mat-u', row).value = u; });
        $('.mat-c', row).oninput = () => { mats[i].cantidad = $('.mat-c', row).value; };
        $('.mat-u', row).onchange = () => { mats[i].unidad = $('.mat-u', row).value; };
        $('[data-q]', row).onclick = () => { leer(); mats.splice(i, 1); pintar(); };
      });
    };
    const leer = () => { $$('.mat-f', f).forEach(row => { const m = mats[Number(row.dataset.i)]; m.material = Combo.prolijo($('.mat-n', row).value); m.cantidad = $('.mat-c', row).value; m.unidad = $('.mat-u', row).value; }); };
    $('#ciMas', f).onclick = () => { leer(); mats.push({ material: '', cantidad: '1', unidad: 'u' }); pintar(); const l = $$('.mat-n', f).pop(); if (l) l.focus(); };
    pintar();
    $('#ciOT', f).onchange = () => {
      const o = M.ots.find(x => x.id === $('#ciOT', f).value);
      $('#ciInfo', f).textContent = o ? [o.desc, o.equipo, fmt1(o.hh) + ' h registradas', o.pasos && o.pasos.length ? o.pasos.filter(x => x.estado === 'Terminado').length + '/' + o.pasos.length + ' pasos terminados' : ''].filter(Boolean).join(' · ') : '';
      if (o && o.primerTramo) $('#ciIni', f).value = isoDia(o.primerTramo) + 'T' + fmtHora(Math.min(...M.registros.filter(r => r.ot === o.id && r.fecha && r.fecha.getTime() === o.primerTramo.getTime()).map(r => r.ini))).padStart(5, '0');
      else if (o && o.fecha) $('#ciIni', f).value = isoDia(o.fecha) + 'T06:00';
      if (o && o.finTrabajo) { $('#ciFin', f).value = loc(o.finTrabajo); $('#ciFinInfo', f).textContent = 'Tomado del «Trabajo Finalizado» de ' + (o.finPor || 'el operario') + '.'; }
      else { $('#ciFin', f).value = loc(new Date()); $('#ciFinInfo', f).textContent = ''; }
    };
    $$('.ci-pend .chip-b', f).forEach(b => b.onclick = () => { $('#ciOT', f).value = b.dataset.ot; $('#ciOT', f).dispatchEvent(new Event('change')); });
    const guardarB = () => { leer(); const v = FormBorrador.capturar(f); v.mats = mats.map(m => Object.assign({}, m)); const vacio = !v.c.ciOT && !(v.c.ciTxt || '').trim() && !mats.some(m => m.material); FormBorrador.guardar('cierre', v, vacio); f.dataset.sucio = vacio ? '' : '1'; };
    this.guardarCierre = guardarB;
    const prevB = !otInicial && FormBorrador.leer('cierre');
    if (prevB) {
      if (prevB.c.ciOT && [...$('#ciOT', f).options].some(o => o.value === prevB.c.ciOT)) { $('#ciOT', f).value = prevB.c.ciOT; $('#ciOT', f).dispatchEvent(new Event('change')); }
      FormBorrador.aplicar(f, prevB, ['ciOT']);
      mats = (prevB.mats || []).map(m => Object.assign({ material: '', cantidad: '1', unidad: 'u' }, m));
      pintar();
      f.dataset.sucio = '1';
      FormBorrador.aviso(f, () => { FormBorrador.borrar('cierre'); f.dataset.sucio = ''; this.formCierre(); });
    } else if (otInicial) {
      FormBorrador.borrar('cierre');
    }
    FormBorrador.vigilar(f, guardarB);
    if (otInicial) { $('#ciOT', f).value = otInicial; $('#ciOT', f).dispatchEvent(new Event('change')); }
    f.onsubmit = async e => {
      e.preventDefault();
      leer();
      const lista = mats.filter(m => m.material || m.cantidad !== '1');
      const malo = lista.find(m => !m.material || !(Number(String(m.cantidad).replace(',', '.')) > 0));
      if (malo) { toast('Revisá los materiales: cada uno necesita nombre y cantidad mayor a cero', 'warn'); return; }
      if (!crea) { const nn = lista.find(m => !M.materiales.some(z => Datos.clave(z.material) === Datos.clave(m.material))); if (nn) { toast('«' + nn.material + '» no está en el catálogo de materiales', 'warn'); return; } }
      const d = { ot: $('#ciOT', f).value, desc: $('#ciTxt', f).value.trim(), materiales: lista.map(m => ({ material: m.material, cantidad: m.cantidad, unidad: m.unidad })), ini: $('#ciIni', f).value, fin: $('#ciFin', f).value, entregar: $('#ciEntregar', f).checked };
      const falta = !d.ot ? 'Elegí la OT' : d.desc.length < 3 ? 'Describí el trabajo realizado' : !d.ini || !d.fin ? 'Completá inicio y fin' : '';
      if (falta) { toast(falta, 'warn'); return; }
      FormBorrador.borrar('cierre');
      f.dataset.sucio = '';
      await enviarForm($('#ciEnviar', f), 'cerrarOT', d, () => 'OT ' + d.ot + ' cerrada' + (lista.length ? ' · ' + lista.length + ' materiales' : ''), 'Cierre de ' + d.ot, () => this.formCierre());
    };
  }
};

async function enviarForm(btn, accion, datos, mensaje, resumen, alEncolar) {
  Precarga.enviar(accion, datos, resumen || accion, { ok: r => r && r.duplicado ? '' : mensaje(r) });
  btn.classList.add('exito');
  setTimeout(() => btn.classList.remove('exito'), 1400);
  toast('En carga: se guarda en segundo plano', 'info', 2200);
  if (alEncolar) alEncolar();
}
