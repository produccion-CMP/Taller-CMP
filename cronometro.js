'use strict';

const Crono = {
  tic: 0,
  cont: null,
  clave() { return 'tcmp-crono-' + (Sesion.p ? Sesion.p.usuario : ''); },
  estado() { const e = almacen.get(this.clave(), null); return e && typeof e === 'object' ? e : { estado: '' }; },
  guardar(e) {
    const prev = this.estado();
    if (e && e.estado && e.operario === undefined && prev.operario) e.operario = prev.operario;
    almacen.set(this.clave(), e);
  },
  op(e) { return (e && e.operario) || Sesion.p.operario; },
  hhmm(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); },
  dur(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  },
  ot(id) { return App.M.ots.find(o => o.id === id); },
  motivosPor(tipos) {
    const todos = App.M.form.motivos;
    return tipos ? todos.filter(m => tipos.includes(m.tipo)) : todos;
  },
  motivoPausa() {
    const m = App.M.form.motivos.find(x => Datos.clave(x.motivo) === 'pausa');
    return m ? m.motivo : '';
  },
  ventanaDia(d) {
    const j = App.M.jornadas.get(d.getTime() + '|' + this.op(this.estado()));
    if (j) return [j.ini, j.fin];
    const ini = Reloj.inicioEstimado();
    return [ini, ini + 480];
  },
  ventanaReal(d, primero) {
    const j = App.M.jornadas.get(d.getTime() + '|' + this.op(this.estado()));
    if (j) return [j.ini, Math.min(j.fin, 1440)];
    if (!primero) return null;
    const ini = Reloj.inicioEstimado();
    return [ini, Math.min(ini + 480, 1440)];
  },
  registrarParada(e, hasta) {
    if (!e.pausaDesde || !e.motivoPausa) return 0;
    const desde = new Date(e.pausaDesde);
    if (hasta - desde < 60000) return 0;
    const conOT = JornadaUI.motivosGrupos().conOT.includes(e.motivoPausa);
    const detalle = e.detallePausa || 'Pausa del cronómetro';
    let n = 0;
    const d0 = new Date(desde); d0.setHours(0, 0, 0, 0);
    const dz = new Date(hasta); dz.setHours(0, 0, 0, 0);
    for (let d = new Date(d0); d <= dz && n < 31; d.setDate(d.getDate() + 1)) {
      const dia = new Date(d);
      const w = this.ventanaReal(dia, dia.getTime() === d0.getTime());
      if (!w) continue;
      const a = Math.max(w[0], dia.getTime() === d0.getTime() ? desde.getHours() * 60 + desde.getMinutes() : 0);
      const z = Math.min(w[1], dia.getTime() === dz.getTime() ? hasta.getHours() * 60 + hasta.getMinutes() : 1440);
      if (z - a < 1) continue;
      const hm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      const datos = { fecha: isoDia(dia), desde: hm(a), hasta: hm(Math.min(z, 1439)), motivo: e.motivoPausa, ot: conOT ? e.ot : '', detalle, origen: 'pausa' };
      if (e.operario) datos.operario = e.operario;
      Cola.agregar('justificar', datos, 'Justificación ' + datos.desde + '–' + datos.hasta + ' · ' + e.motivoPausa);
      n++;
    }
    if (n) Cola.procesar();
    return n;
  },
  ultimoAvance(ot) {
    const q = Cola.mios().filter(x => x.datos.ot === ot).pop();
    if (q) return q.datos.avance;
    const r = App.M.registros.filter(x => x.ot === ot).sort((a, b) => (b.fecha || 0) - (a.fecha || 0) || (b.ini || 0) - (a.ini || 0))[0];
    return r ? r.avance : '';
  },

  montar(cont) {
    this.cont = cont;
    clearInterval(this.tic);
    const e = this.estado();
    if (!Sesion.p.operario && !puede('avance.todos')) { cont.innerHTML = vacio('Tu usuario no tiene un operario vinculado. Pedile al administrador que lo vincule para usar el cronómetro.'); return; }
    if (e.estado === 'corriendo' && this.olvidado(e)) { this.vistaActiva(e); this.confirmarOlvido(e); return; }
    if (e.estado === 'corriendo' || e.estado === 'pausado') this.vistaActiva(e);
    else this.vistaInicio();
  },

  corte(e) {
    const ini = new Date(e.inicio);
    const d = new Date(ini); d.setHours(0, 0, 0, 0);
    const j = App.M.jornadas.get(d.getTime() + '|' + this.op(this.estado()));
    return j ? new Date(d.getTime() + (j.fin + 60) * 60000) : new Date(ini.getTime() + 10 * 3600000);
  },
  olvidado(e) { return Hora.ahora() > this.corte(e); },
  confirmarOlvido(e) {
    const ini = new Date(e.inicio);
    const corte = this.corte(e);
    const d = new Date(ini); d.setHours(0, 0, 0, 0);
    const j = App.M.jornadas.get(d.getTime() + '|' + this.op(this.estado()));
    const sug = j ? new Date(d.getTime() + Math.min(j.fin, 1439) * 60000) : new Date(Math.min(corte - 3600000, ini.getTime() + 8 * 3600000));
    const motivos = App.M.form.motivos.filter(m => m.computo === 'Trabajo' && Datos.clave(m.motivo) !== 'pausa');
    const pre = motivos.find(m => /^findejornada/.test(Datos.clave(m.motivo))) || motivos[0];
    const p = Modal.abrir('<h2>El cronómetro quedó corriendo</h2><p class="muted">Empezaste <b>' + esc(e.ot) + '</b> el ' + fmtFC(ini) + ' a las ' + this.hhmm(ini) + ' y no se finalizó. El tramo se corta' + (j ? ' una hora después del fin de tu turno' : ' a las 10 horas') + '. Confirmá a qué hora terminaste realmente.</p>' +
      '<form id="fOlv" class="form" novalidate><label class="campo-f"><span>Hora real de fin (' + fmtFC(ini) + ')</span><input type="time" id="olHora" value="' + this.hhmm(sug) + '" required></label>' +
      '<div class="campo-f ancho"><span>Motivo</span><div class="chips" data-campo="motivo">' + motivos.map(m => '<button type="button" data-v="' + esc(m.motivo) + '" class="' + (pre && pre.motivo === m.motivo ? 'on' : '') + '">' + esc(m.motivo) + '</button>').join('') + '</div></div>' +
      '<label class="campo-f ancho"><span>¿Qué hiciste en este tramo?</span><textarea id="olTxt" rows="2" maxlength="500" required>' + esc(this.ultimoAvance(e.ot) || '') + '</textarea></label>' +
      '<p class="pz-tip ancho">El registro queda marcado como «cronómetro olvidado» para que lo revise el encargado.</p>' +
      '<div class="acciones ancho"><button class="btn pri grande" id="olOk">' + ICON.ok + 'Confirmar y registrar</button></div></form>', 'bloqueado');
    $$('.chips[data-campo="motivo"] button', p).forEach(b => b.onclick = () => $$('.chips[data-campo="motivo"] button', p).forEach(x => x.classList.toggle('on', x === b)));
    $('#fOlv', p).onsubmit = ev => {
      ev.preventDefault();
      const h = $('#olHora', p).value;
      const m = $('.chips[data-campo="motivo"] button.on', p);
      const txt = $('#olTxt', p).value.trim();
      if (!m) { toast('Elegí el motivo', 'warn'); return; }
      if (txt.length < 3) { toast('Contá brevemente qué hiciste', 'warn'); return; }
      let fin = new Date(ini);
      fin.setHours(Number(h.slice(0, 2)), Number(h.slice(3)), 0, 0);
      if (fin <= ini) { toast('La hora de fin tiene que ser posterior al inicio (' + this.hhmm(ini) + ')', 'warn'); return; }
      if (fin > corte) { toast('No puede ser posterior a las ' + this.hhmm(corte) + '. Si trabajaste más, cargalo en «Carga manual».', 'warn', 5000); return; }
      this.registrarTramo(e, ini, fin, m.dataset.v, txt, e.maquina, false, 'corte');
      this.guardar({ estado: '' });
      Modal.cerrar();
      toast('Tramo registrado hasta las ' + h, 'ok', 3000);
      VTrabajo.listas();
      this.montar(this.cont);
    };
  },

  vistaInicio() {
    const F = App.M.form;
    const ult = almacen.get('tcmp-ult-avance', {});
    this.cont.innerHTML =
      '<div class="cr-inicio">' +
        '<label class="campo-f ancho"><span>¿En qué OT vas a trabajar?</span><select id="crOT">' + VTrabajo.opcionesOT(true) + '</select><small id="crOTinfo" class="muted"></small></label>' +
        '<div class="ancho" id="crPasoBox"></div>' +
        '<div class="campo-f ancho"><span>Máquina</span>' + this.chips('crMaq', this.maqs(), this.maqAct(ult.maquina)) + '</div>' +
        '<div class="campo-f ancho"><span>Lugar</span>' + this.chips('crLug', ['Taller Cevil', 'Taller YB'], ult.lugar || 'Taller Cevil') + '</div>' +
        '<button class="cr-play" id="crIniciar" aria-label="Iniciar"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg><span>Iniciar</span></button>' +
      '</div>';
    this.enlazarChips();
    Nuevo.chips($('.chips[data-campo="crMaq"]', this.cont), 'maquina');
    $('#crOT').onchange = () => {
      const o = this.ot($('#crOT').value);
      $('#crOTinfo').textContent = o ? [o.desc, o.equipo, fmt1(o.hh) + ' h acumuladas'].filter(Boolean).join(' · ') : '';
      $('#crPasoBox').innerHTML = o ? PasosUI.campo(o, 'crPaso', undefined, VTrabajo.op()) : '';
      if (o) { PasosUI.enlazar(this.cont, 'crPaso', o); this.maqDePaso('crPaso', 'crMaq', o); }
    };
    $('#crIniciar').onclick = () => {
      const ot = $('#crOT').value;
      const maq = this.elegido('crMaq');
      const lug = this.elegido('crLug');
      if (!ot) { toast('Elegí la OT', 'warn'); return; }
      if (!maq) { toast('Elegí la máquina o «Sin máquina»', 'warn'); return; }
      const opSel = VTrabajo.op();
      if (!opSel) { toast('Elegí el operario', 'warn'); return; }
      const paso = $('#crPaso') ? $('#crPaso').value : '';
      this.guardar({ estado: 'corriendo', ot, paso, maquina: maq, lugar: lug, inicio: Hora.ahora().toISOString(), operario: opSel !== Sesion.p.operario ? opSel : '' });
      almacen.set('tcmp-ult-avance', Object.assign(almacen.get('tcmp-ult-avance', {}), { maquina: maq, lugar: lug }));
      toast('Cronómetro iniciado en ' + ot + (opSel !== Sesion.p.operario ? ' para ' + opSel : ''), 'ok', 2500);
      this.montar(this.cont);
    };
  },

  vistaActiva(e) {
    const o = this.ot(e.ot);
    const px = o && e.paso ? (o.pasos || []).find(z => z.id === e.paso) : null;
    const corriendo = e.estado === 'corriendo';
    const desde = new Date(corriendo ? e.inicio : e.pausaDesde);
    this.cont.innerHTML =
      '<div class="cr-activo ' + (corriendo ? 'corre' : 'pausa') + '">' +
        '<div class="cr-reloj"><svg viewBox="0 0 220 220" aria-hidden="true"><circle class="cr-pista" cx="110" cy="110" r="96"/><circle class="cr-seg" cx="110" cy="110" r="96" id="crArco"/><circle class="cr-orbita" cx="110" cy="110" r="106"/></svg>' +
          '<div class="cr-centro"><small>' + (corriendo ? 'Trabajando' : 'En pausa') + '</small><b class="num" id="crTiempo">' + this.dur(Hora.ahora() - desde) + '</b><span>' + (corriendo ? 'desde las ' : 'parado desde las ') + this.hhmm(desde) + '</span></div></div>' +
        '<div class="cr-info">' + (e.operario ? '<small class="cr-de">Cronómetro de <b>' + esc(e.operario) + '</b></small>' : '') + '<b class="num">' + esc(e.ot) + '</b><p>' + esc(o ? o.desc : '') + '</p><div class="cr-tags">' + (px ? chip('Paso ' + px.etapa + ': ' + px.tarea, 'var(--accent)') : '') + chip(this.maqAct(e.maquina), Graficos.T().serie[2]) + chip(e.lugar, Graficos.T().serie[0]) + (corriendo ? '' : chip('Motivo: ' + e.motivoPausa, Graficos.T().motivo.Incidencia)) + '</div></div>' +
        '<div class="cr-botones">' +
          (corriendo
            ? '<button class="btn grande warn-b" id="crPausa">' + this.ico('pausa') + 'Pausa / parada</button><button class="btn grande" id="crCambiar">' + this.ico('cambiar') + 'Cambiar de OT</button><button class="btn pri grande" id="crFin">' + this.ico('fin') + 'Finalizar</button>'
            : '<button class="btn pri grande" id="crReanudar">' + this.ico('play') + 'Reanudar</button><button class="btn grande" id="crCambiar">' + this.ico('cambiar') + 'Otra OT</button><button class="btn grande" id="crSalir">' + this.ico('fin') + 'Terminar jornada</button>') +
        '</div>' +
      '</div>';
    const arco = $('#crArco');
    const L = 2 * Math.PI * 96;
    arco.style.strokeDasharray = L;
    const paso = () => {
      const ms = Hora.ahora().getTime() - desde.getTime();
      const t = $('#crTiempo');
      if (!t) { clearInterval(this.tic); return; }
      t.textContent = this.dur(ms);
      arco.style.strokeDashoffset = L * (1 - ((ms / 1000) % 60) / 60);
    };
    paso();
    this.tic = setInterval(paso, 1000);
    if (corriendo) {
      $('#crPausa').onclick = () => this.modalParada('pausa');
      $('#crCambiar').onclick = () => this.modalParada('cambiar');
      $('#crFin').onclick = () => this.modalParada('fin');
    } else {
      $('#crReanudar').onclick = () => {
        const ahora = Hora.ahora();
        const n = this.registrarParada(e, ahora);
        this.guardar({ estado: 'corriendo', ot: e.ot, paso: e.paso || '', maquina: e.maquina, lugar: e.lugar, inicio: ahora.toISOString() });
        toast('Trabajo reanudado' + (n ? ' · la parada (' + e.motivoPausa + ') quedó para validar del encargado' : ''), 'ok', 3500);
        VTrabajo.listas();
        this.montar(this.cont);
      };
      $('#crCambiar').onclick = () => this.modalOtraOT(e);
      $('#crSalir').onclick = () => { const n = this.registrarParada(e, Hora.ahora()); this.guardar({ estado: '' }); if (n) toast('La parada quedó para validar del encargado', 'ok', 2500); this.montar(this.cont); JornadaUI.cerrar(); };
    }
  },

  modalParada(modo) {
    const e = this.estado();
    const ini = new Date(e.inicio);
    const ahora = Hora.ahora();
    const largo = ahora - ini > 16 * 3600000;
    const finDef = largo ? new Date(ini.getTime() + 8 * 3600000) : ahora;
    const conPausa = !!this.motivoPausa();
    const todos = App.M.form.motivos;
    const esPausa = m => Datos.clave(m.motivo) === 'pausa';
    const motivos = !conPausa ? this.motivosPor(modo === 'pausa' ? ['Incidencia', 'Laboral', 'Reinicio'] : modo === 'fin' ? ['Finalización', 'Laboral'] : null)
      : modo === 'pausa' ? todos.filter(m => m.computo === 'Parada' || m.computo === 'Demora de tercero')
      : modo === 'fin' ? todos.filter(m => m.computo === 'Trabajo' && !esPausa(m))
      : todos.filter(m => m.computo === 'Trabajo');
    const oAct = this.ot(e.ot);
    const quedanOtros = e.paso && oAct && (oAct.pasos || []).some(z => z.id !== e.paso && z.estado !== 'Terminado');
    const mPaso = motivos.find(m => /^pasoterm/.test(Datos.clave(m.motivo)));
    const pre = modo === 'fin' ? ((quedanOtros && mPaso) || motivos.find(m => m.tipo === 'Finalización') || motivos[0]) : modo === 'cambiar' ? (motivos.find(esPausa) || mPaso || motivos[0]) : null;
    const pxAct = oAct && e.paso ? (oAct.pasos || []).find(z => z.id === e.paso) : null;
    let grupos = {};
    motivos.forEach(m => { (grupos[m.tipo] = grupos[m.tipo] || []).push(m.motivo); });
    const bloqueantes = JornadaUI.motivosGrupos().conOT;
    if (modo === 'pausa' && conPausa) {
      const interr = todos.filter(m => m.computo === 'Interrupción').map(m => m.motivo);
      grupos = { 'Bloquea la OT (seguís con otra)': bloqueantes.slice(), 'Interrupción o ausencia (pausa)': interr.concat(App.M.justSinOT.filter(x => !interr.includes(x))) };
    }
    const titulo = { pausa: 'Pausa / parada', fin: 'Finalizar tramo', cambiar: 'Cambiar de OT' }[modo];
    const p = Modal.abrir('<h2>' + titulo + '</h2><p class="muted">Tramo de <b>' + esc(e.ot) + '</b>' + (pxAct ? ' · paso ' + pxAct.etapa + ': <b>' + esc(pxAct.tarea) + '</b>' : '') + ' desde las ' + this.hhmm(ini) + ' (' + this.dur(ahora - ini) + ')</p>' +
      (largo ? '<p class="txt-mal">El cronómetro quedó corriendo más de 16 horas. Corregí la hora real de fin.</p>' : '') +
      (pxAct ? '<p class="pz-tip">«Paso terminado» cierra tu paso; «Trabajo Finalizado» indica que terminaste lo que pide la OT. La OT la cierra el encargado.</p>' : '') +
      '<form id="fParada" class="form" novalidate>' +
      (modo === 'pausa' && conPausa ? '<p class="pz-tip">Lo trabajado hasta ahora se guarda como trabajo. <b>Si falta algo para esta OT</b> (insumo, repuesto, máquina, tercero), la OT queda bloqueada y podés empezar otra: el bloqueo es de la OT, no tuyo. <b>Si te interrumpen o te ausentás</b>, el cronómetro queda en pausa y ese tiempo lo valida el encargado.</p>' : '') +
      (modo === 'cambiar' && conPausa ? '<p class="pz-tip">Cambiar de OT no cuenta como parada: lo trabajado se guarda con «Pausa» salvo que hayas terminado el paso o el trabajo.</p>' : '') +
      '<div class="campo-f ancho"><span>' + (modo === 'pausa' && conPausa ? 'Motivo de la parada' : 'Motivo') + '</span>' + Object.keys(grupos).map(g => '<div class="mot-g"><small>' + esc(g) + '</small><div class="chips" data-campo="motivo">' + grupos[g].map(m => '<button type="button" data-v="' + esc(m) + '" class="' + (pre && pre.motivo === m ? 'on' : '') + '">' + esc(m) + '</button>').join('') + '</div></div>').join('') + '</div>' +
      '<label class="campo-f ancho"><span>¿Qué hiciste en este tramo?</span><textarea id="pTxt" rows="3" maxlength="500" required></textarea>' +
        (this.ultimoAvance(e.ot) ? '<button type="button" class="btn ghost sm" id="pRep">Usar el último avance: «' + esc(this.ultimoAvance(e.ot).slice(0, 40)) + '…»</button>' : '') + '</label>' +
      (modo === 'pausa' && conPausa ? '<label class="campo-f ancho"><span>Qué falta o qué pasó</span><input id="pDet" maxlength="200" placeholder="Ej.: falta rodamiento 6205 · me pidieron cargar el camión"></label>' : '') +
      '<div class="campo-f ancho"><span>Máquina usada</span>' + this.chips('pMaq', this.maqs(), this.maqAct(e.maquina)) + '</div>' +
      '<label class="campo-f"><span>Hora de fin</span><input type="time" id="pFin" value="' + this.hhmm(finDef) + '" required></label>' +
      (modo === 'cambiar' ? '<label class="campo-f ancho"><span>Nueva OT</span><select id="pOT">' + VTrabajo.opcionesOT(true) + '</select></label>' : '') +
      '<div class="acciones ancho"><button class="btn pri grande" id="pOk">' + ICON.ok + (modo === 'cambiar' ? 'Guardar y cambiar' : 'Guardar tramo') + '</button></div></form>', 'ancho');
    $$('.chips[data-campo="motivo"] button', p).forEach(b => b.onclick = () => { $$('.chips[data-campo="motivo"] button', p).forEach(x => x.classList.toggle('on', x === b)); });
    this.enlazarChips(p);
    const rep = $('#pRep', p);
    if (rep) rep.onclick = () => { $('#pTxt', p).value = this.ultimoAvance(e.ot); };
    $('#fParada', p).onsubmit = ev => {
      ev.preventDefault();
      const motivo = ($('.chips[data-campo="motivo"] button.on', p) || {}).dataset;
      const txt = $('#pTxt', p).value.trim();
      const finStr = $('#pFin', p).value;
      const nueva = modo === 'cambiar' ? $('#pOT', p).value : '';
      if (!motivo || !motivo.v) { toast('Elegí el motivo', 'warn'); return; }
      if (txt.length < 3) { toast('Contá brevemente qué hiciste', 'warn'); return; }
      if (modo === 'cambiar' && !nueva) { toast('Elegí la nueva OT', 'warn'); return; }
      if (modo === 'cambiar' && nueva === e.ot) { toast('Elegí una OT distinta', 'warn'); return; }
      let fin = new Date(ini);
      fin.setHours(Number(finStr.slice(0, 2)), Number(finStr.slice(3)), 0, 0);
      if (fin < ini) fin = new Date(fin.getTime() + 86400000);
      if (fin > new Date(Hora.ahora().getTime() + 60000)) { toast('La hora de fin no puede ser futura', 'warn'); return; }
      if (fin - ini > 16 * 3600000) { toast('El tramo no puede superar 16 horas', 'warn'); return; }
      const maq = this.elegido('pMaq', p) || e.maquina;
      const ok = this.registrarTramo(e, ini, fin, modo === 'pausa' && conPausa ? this.motivoPausa() : motivo.v, txt, maq);
      Modal.cerrar();
      const det = $('#pDet', p) ? $('#pDet', p).value.trim() : '';
      if (modo === 'pausa' && conPausa && bloqueantes.includes(motivo.v)) {
        const hm = d => isoDia(d) + 'T' + this.hhmm(d);
        Cola.agregar('bloquearOT', { ot: e.ot, motivo: motivo.v, desde: hm(fin), detalle: det }, 'Bloqueo ' + e.ot + ' · ' + motivo.v);
        Cola.procesar();
        this.guardar({ estado: '' });
        toast(e.ot + ' quedó bloqueada por «' + motivo.v + '». Podés empezar otra OT.', 'ok', 4500);
        VTrabajo.listas();
        this.montar(this.cont);
        return;
      }
      if (modo === 'pausa') this.guardar({ estado: 'pausado', ot: e.ot, paso: e.paso || '', maquina: maq, lugar: e.lugar, pausaDesde: fin.toISOString(), motivoPausa: motivo.v, detallePausa: det });
      else if (modo === 'cambiar') this.guardar({ estado: 'corriendo', ot: nueva, paso: (Datos.pasoSugerido(this.ot(nueva), this.op(e)) || {}).id || '', maquina: maq, lugar: e.lugar, inicio: fin.toISOString() });
      else this.guardar({ estado: '' });
      if (ok) toast(modo === 'cambiar' ? 'Tramo guardado. Ahora en ' + nueva : 'Tramo guardado', 'ok', 3000);
      VTrabajo.listas();
      this.montar(this.cont);
      if (modo === 'fin' && /^findejornada/.test(Datos.clave(motivo.v))) setTimeout(() => JornadaUI.cerrar({ hora: fin.getHours() * 60 + fin.getMinutes() }), 350);
    };
  },

  modalOtraOT(e) {
    const p = Modal.abrir('<h2>Empezar otra OT</h2><form id="fOtra" class="form" novalidate><label class="campo-f ancho"><span>OT</span><select id="oOT">' + VTrabajo.opcionesOT(true) + '</select></label><div class="ancho" id="oPasoBox"></div>' +
      '<div class="campo-f ancho"><span>Máquina</span>' + this.chips('oMaq', this.maqs(), this.maqAct(e.maquina)) + '</div>' +
      '<div class="acciones ancho"><button class="btn pri grande">' + this.ico('play') + 'Iniciar</button></div></form>');
    this.enlazarChips(p);
    $('#oOT', p).onchange = () => {
      const o = this.ot($('#oOT', p).value);
      $('#oPasoBox', p).innerHTML = o ? PasosUI.campo(o, 'oPaso', undefined, this.op(e)) : '';
      if (o) { PasosUI.enlazar(p, 'oPaso', o); this.maqDePaso('oPaso', 'oMaq', o, p); }
    };
    $('#fOtra', p).onsubmit = ev => {
      ev.preventDefault();
      const ot = $('#oOT', p).value;
      if (!ot) { toast('Elegí la OT', 'warn'); return; }
      const ahora = Hora.ahora();
      if (e.estado === 'pausado') this.registrarParada(e, ahora);
      this.guardar({ estado: 'corriendo', ot, paso: $('#oPaso', p) ? $('#oPaso', p).value : '', maquina: this.elegido('oMaq', p) || e.maquina, lugar: e.lugar, inicio: ahora.toISOString() });
      Modal.cerrar();
      this.montar(this.cont);
    };
  },

  registrarTramo(e, ini, fin, motivo, avance, maquina, silencioso, marca) {
    if (fin - ini < 60000) { if (!silencioso) toast('El tramo duró menos de un minuto: no se registra', 'warn', 4000); return false; }
    const datos = { ot: e.ot, paso: e.paso || '', fecha: isoDia(ini), ini: this.hhmm(ini), fin: this.hhmm(fin), maquina: maquina, lugar: e.lugar, motivo: motivo, avance: avance, origen: 'cronometro' };
    if (marca) datos.marca = marca;
    if (e.operario) datos.operario = e.operario;
    Cola.agregar('registrarAvance', datos, e.ot + ' · ' + fmtFC(ini) + ' ' + datos.ini + '–' + datos.fin + ' · ' + motivo);
    almacen.set('tcmp-ult-avance', Object.assign(almacen.get('tcmp-ult-avance', {}), { maquina: maquina, lugar: e.lugar }));
    Cola.procesar();
    return true;
  },

  maqDePaso(idPaso, idChips, o, raiz) {
    const s = $('#' + idPaso, raiz || this.cont);
    if (!s) return;
    const fijar = () => {
      const x = (o.pasos || []).find(z => z.id === s.value);
      if (!x || !x.maquina) return;
      const v = Datos.sinMaq(x.maquina) ? Datos.SIN_MAQ : x.maquina;
      const b = $$('.chips[data-campo="' + idChips + '"] button', raiz || this.cont).find(z => z.dataset.v === v);
      if (b) $$('button', b.parentNode).forEach(z => z.classList.toggle('on', z === b));
    };
    s.addEventListener('change', fijar);
    fijar();
  },

  maqs() { return [Datos.SIN_MAQ].concat(App.M.form.maquinas); },
  maqAct(m) { return Datos.sinMaq(m) ? Datos.SIN_MAQ : m; },
  chips(id, lista, actual) {
    return '<div class="chips" data-campo="' + id + '">' + lista.map(x => '<button type="button" class="' + (x === actual ? 'on' : '') + '" data-v="' + esc(x) + '">' + esc(x) + '</button>').join('') + '</div>';
  },
  enlazarChips(raiz) {
    $$('.chips[data-campo]:not([data-campo="motivo"]) button', raiz || this.cont).forEach(b => b.onclick = () => { $$('button', b.parentNode).forEach(x => x.classList.toggle('on', x === b)); });
  },
  elegido(id, raiz) { const b = $('.chips[data-campo="' + id + '"] button.on', raiz || this.cont); return b ? b.dataset.v : ''; },
  ico(k) {
    return {
      play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>',
      pausa: '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>',
      fin: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>',
      cambiar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h13l-3-3M20 17H7l3 3"/></svg>'
    }[k];
  }
};
