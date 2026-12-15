'use strict';

const PLANTA_GPS = { lat: -26.787945008128244, lon: -65.25518225517277 };

const Ubicacion = {
  obtener() {
    return new Promise(res => {
      if (!navigator.geolocation) { res({ error: 'Este dispositivo no permite ubicación' }); return; }
      navigator.geolocation.getCurrentPosition(
        p => res({ lat: p.coords.latitude, lon: p.coords.longitude, precision: Math.round(p.coords.accuracy || 0) }),
        e => res({ error: e.code === 1 ? 'Permiso de ubicación denegado' : e.code === 3 ? 'No se obtuvo la ubicación a tiempo' : 'Ubicación no disponible' }),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
      );
    });
  },
  distancia(lat, lon) {
    const R = 6371000;
    const r = x => x * Math.PI / 180;
    const h = Math.sin(r(lat - PLANTA_GPS.lat) / 2) ** 2 + Math.cos(r(lat)) * Math.cos(r(PLANTA_GPS.lat)) * Math.sin(r(lon - PLANTA_GPS.lon) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  },
  estado(u) {
    if (!u || u.error) return 'Sin ubicación';
    if (u.precision > 5000) return 'Sin ubicación (imprecisa)';
    return this.distancia(u.lat, u.lon) <= ((App.M && App.M.plantaRadio) || 1500) ? 'Dentro de planta' : 'Fuera de planta';
  }
};

const JornadaUI = {
  hm(m) { return fmtHora(((Math.round(m) % 1440) + 1440) % 1440).padStart(5, '0'); },
  colorEstado(e) { return { Aprobada: 'var(--ok)', Rechazada: 'var(--bad)', Pendiente: 'var(--warn)' }[e] || 'var(--muted)'; },
  pill(e) { return '<span class="jz-est" style="--c:' + this.colorEstado(e) + '">' + esc(e) + '</span>'; },
  extrasCubre() {
    const yo = Sesion.p && Sesion.p.operario;
    if (!yo) return [];
    const out = [];
    Cola.mios().forEach(x => {
      const d = x.datos;
      if (!d.fecha) return;
      const t = Datos.parseFecha(d.fecha.split('-').reverse().join('/'));
      if (!t) return;
      if (x.accion === 'registrarAvance') out.push({ operario: d.operario || yo, fecha: t.getTime(), desde: Datos.parseHora(d.ini), hasta: Datos.parseHora(d.fin) });
      if (x.accion === 'justificar') out.push({ operario: d.operario || yo, fecha: t.getTime(), desde: Datos.parseHora(d.desde), hasta: Datos.parseHora(d.hasta) });
    });
    const e = typeof Crono !== 'undefined' ? Crono.estado() : {};
    const ahora = Hora.ahora();
    const desde = e.estado === 'corriendo' ? new Date(e.inicio) : e.estado === 'pausado' ? new Date(e.pausaDesde) : null;
    if (desde && !isNaN(desde)) {
      const d0 = new Date(desde); d0.setHours(0, 0, 0, 0);
      out.push({ operario: yo, fecha: d0.getTime(), desde: desde.getHours() * 60 + desde.getMinutes(), hasta: d0.getTime() === hoy0().getTime() ? ahora.getHours() * 60 + ahora.getMinutes() + 1 : 1440 });
    }
    return out.filter(x => x.desde != null && x.hasta != null);
  },
  misDias(dias) {
    const yo = Sesion.p.operario;
    const lim = hoy0().getTime() - dias * 86400000;
    return Datos.jornadasDe(App.M, j => j.operario === yo && j.fecha.getTime() >= lim, this.extrasCubre(), Hora.ahora());
  },
  pendientesEncargado() {
    const M = App.M;
    const lim = hoy0().getTime() - 30 * 86400000;
    const dias = Datos.jornadasDe(M, j => j.fecha.getTime() >= lim, [], Hora.ahora());
    return {
      dias,
      jus: M.justificaciones.filter(x => x.estado === 'Pendiente').sort((a, b) => a.fecha - b.fecha || a.desde - b.desde),
      extra: dias.filter(d => d.extraH > 0 && d.estadoExtra === 'Pendiente'),
      vencidos: dias.flatMap(d => d.huecos.filter(h => h.vencido)),
      fuera: dias.filter(d => d.jornada.cierre != null && !/^dentro/i.test(Datos.clave(d.jornada.ubicacion)))
    };
  },
  contarAlertas() {
    if (!App.M || !puede('ot.cerrar')) return 0;
    const p = this.pendientesEncargado();
    return p.jus.length + p.extra.length + p.vencidos.length;
  },

  tarjetaOperario() {
    return tarjeta(1, 'jz-card', 'Mi jornada', 'Tu turno declarado, el cierre con ubicación y los huecos sin registro que tenés que justificar (plazo: ' + Datos.PLAZO_JUST_H + ' h)', '<div id="jzMia"></div>');
  },
  tarjetaEncargado() {
    return tarjeta(1, 'jz-card', 'Validación de jornadas', 'Justificaciones y horas extra para aprobar · huecos fuera de plazo · cierres fuera de planta (últimos 30 días)', '<div id="jzEnc"></div>');
  },

  pintarOperario() {
    const box = $('#jzMia');
    if (!box) return;
    const yo = Sesion.p.operario;
    if (!yo) { box.innerHTML = vacio('Tu usuario no tiene operario vinculado'); return; }
    const dias = this.misDias(7);
    const hoyT = hoy0().getTime();
    const d = dias.find(x => x.jornada.fecha.getTime() === hoyT);
    const huecos = dias.flatMap(x => x.huecos);
    const mias = App.M.justificaciones.filter(x => x.operario === yo).sort((a, b) => b.fecha - a.fecha || b.desde - a.desde).slice(0, 8);
    const pendCola = Cola.mios().filter(x => x.accion === 'justificar' || x.accion === 'jornadaCerrar');
    let h = '<div class="jz-hoy">';
    if (d) {
      const j = d.jornada;
      h += '<div class="jz-kv"><span>Turno de hoy</span><b class="num">' + this.hm(j.ini) + ' → ' + this.hm(j.fin) + '</b></div>' +
        '<div class="jz-kv"><span>Registrado</span><b class="num">' + fmtH(d.hRegistrada) + '</b></div>' +
        '<div class="jz-kv"><span>Cierre</span><b>' + (j.cierre != null ? '<span class="num">' + this.hm(j.cierre) + '</span> · ' + esc(j.ubicacion || '') : 'Sin cerrar') + '</b></div>' +
        (d.extraH ? '<div class="jz-kv"><span>Tiempo extra</span><b class="num">' + fmtH(d.extraH) + '</b> ' + this.pill(d.estadoExtra) + '</div>' : '') +
        '<div class="jz-bot"><button class="btn sm" id="jzTurno">' + ICON.reloj + 'Cambiar turno</button><button class="btn sm pri" id="jzCerrar">' + ICON.ok + (j.cierre != null ? 'Corregir cierre' : 'Cerrar jornada') + '</button></div>';
    } else {
      h += '<p class="muted">Todavía no declaraste el turno de hoy.</p><div class="jz-bot"><button class="btn sm pri" id="jzTurno">' + ICON.reloj + 'Declarar turno</button></div>';
    }
    h += '</div>';
    h += '<h4 class="jz-h">Por justificar <small>(' + huecos.length + ')</small></h4>' + (huecos.length ? '<div class="lista">' + huecos.map((x, i) =>
      '<div class="jz-fila' + (x.vencido ? ' vencido' : '') + '"><span class="dias num">' + fmtH(x.horas) + '</span><span class="fb-txt"><b>' + fmtFC(x.fecha) + ' · ' + this.hm(x.desde) + '–' + this.hm(x.hasta) + '</b><small class="' + (x.vencido ? 'txt-mal' : 'faint') + '">' + (x.vencido ? 'Fuera de plazo: figura como no justificado' : 'Justificá antes del ' + fmtFC(x.limite) + ' ' + this.hm(x.limite.getHours() * 60 + x.limite.getMinutes())) + '</small></span><button class="btn sm" data-jh="' + i + '">Justificar</button></div>').join('') + '</div>' : '<p class="muted">No tenés huecos sin registro en los últimos 7 días.</p>');
    h += (pendCola.length ? '<p class="txt-warn">' + pendCola.length + ' envío(s) de jornada pendiente(s) de conexión.</p>' : '');
    h += mias.length ? '<h4 class="jz-h">Mis justificaciones</h4><div class="lista">' + mias.map(x => '<div class="jz-fila"><span class="dias num">' + fmtH(x.horas) + '</span><span class="fb-txt"><b>' + fmtFC(x.fecha) + ' · ' + this.hm(x.desde) + '–' + this.hm(x.hasta) + ' · ' + esc(x.motivo) + '</b><small>' + esc([x.ot, x.detalle].filter(Boolean).join(' · ')) + '</small>' + (x.obs ? '<small class="faint">Encargado: ' + esc(x.obs) + '</small>' : '') + '</span>' + this.pill(x.estado) + '</div>').join('') + '</div>' : '';
    box.innerHTML = h;
    $('#jzTurno').onclick = () => Jornada.pedir();
    if ($('#jzCerrar')) $('#jzCerrar').onclick = () => this.cerrar();
    $$('[data-jh]', box).forEach(b => b.onclick = () => this.justificar(huecos[Number(b.dataset.jh)]));
  },

  async cerrar(opts) {
    const o = opts || {};
    const e = Crono.estado();
    if (e.estado === 'corriendo') { toast('Primero finalizá el tramo del cronómetro', 'warn', 4000); return; }
    const hoyT = hoy0().getTime();
    const j = App.M.jornadas.get(hoyT + '|' + Sesion.p.operario) || (Jornada.hoy() ? Object.assign({ fecha: hoy0(), operario: Sesion.p.operario }, Jornada.hoy()) : null);
    if (!j) { toast('Declará primero el turno de hoy', 'warn', 3500); Jornada.pedir(); return; }
    const ahora = Hora.ahora();
    const mAhora = ahora.getHours() * 60 + ahora.getMinutes();
    const p = Modal.abrir('<h2>Cerrar jornada</h2><p class="muted">Turno declarado: <b class="num">' + this.hm(j.ini) + ' → ' + this.hm(j.fin) + '</b>. Si cerrás después, la diferencia se computa como tiempo extra y la valida el encargado. Si cerrás antes, el tiempo sin registro queda para justificar.</p>' +
      '<form id="fCie" class="form" novalidate><label class="campo-f"><span>Hora de cierre</span><input type="time" id="ciHora" value="' + this.hm(o.hora != null ? o.hora : mAhora) + '" required></label>' +
      '<div class="campo-f"><span>Diferencia con el turno</span><b class="num" id="ciDif">–</b></div>' +
      '<div class="campo-f ancho"><span>Ubicación</span><div class="jz-gps" id="ciGps"><i class="spin"></i>Verificando si estás en la planta…</div><small class="muted">Solo se guarda si estabas dentro o fuera de la planta, no tu ubicación exacta.</small></div>' +
      '<div class="acciones ancho"><button type="button" class="btn ghost" id="ciNo">Cancelar</button><button class="btn pri grande" id="ciOk" disabled>' + ICON.ok + 'Cerrar jornada</button></div></form>');
    const dif = () => {
      let m = Datos.parseHora($('#ciHora', p).value);
      if (m == null) { $('#ciDif', p).textContent = '–'; return; }
      if (m < j.ini - 60) m += 1440;
      const d = m - j.fin;
      $('#ciDif', p).innerHTML = d > 0 ? '<span class="txt-warn">+' + fmtH(d / 60) + ' extra</span>' : d < 0 ? '<span class="muted">' + fmtH(-d / 60) + ' antes del fin</span>' : 'Justo a horario';
    };
    $('#ciHora', p).oninput = dif;
    dif();
    $('#ciNo', p).onclick = () => Modal.cerrar();
    let ubic = null;
    Ubicacion.obtener().then(u => {
      ubic = u;
      const est = Ubicacion.estado(u);
      const g = $('#ciGps', p);
      if (!g) return;
      g.className = 'jz-gps ' + (/^dentro/i.test(Datos.clave(est)) ? 'ok' : 'mal');
      g.innerHTML = esc(est) + (u.error ? ' · ' + esc(u.error) + '. Podés cerrar igual; el encargado lo verá marcado.' : '');
      $('#ciOk', p).disabled = false;
    });
    $('#fCie', p).onsubmit = async ev => {
      ev.preventDefault();
      const hora = $('#ciHora', p).value;
      const m = Datos.parseHora(hora);
      if (m == null) { toast('Hora inválida', 'warn'); return; }
      const ah = Hora.ahora();
      if (m > ah.getHours() * 60 + ah.getMinutes() + 5 && m >= j.ini) { toast('La hora de cierre no puede ser futura', 'warn'); return; }
      const datos = { fecha: isoDia(hoy0()), fin: hora };
      if (ubic && !ubic.error) Object.assign(datos, { lat: ubic.lat, lon: ubic.lon, precision: ubic.precision });
      const btn = $('#ciOk', p);
      btn.disabled = true;
      btn.classList.add('cargando');
      try {
        const r = await api('jornadaCerrar', datos);
        Modal.cerrar();
        toast('Jornada cerrada · ' + r.ubicacion + (r.extra ? ' · ' + fmtH(r.extra) + ' extra para validar' : ''), 'ok', 4500);
        await cargar(true, true);
      } catch (er) {
        if (er.auth === false) return salir(er.message);
        if (/conexi|contactar|servidor \(5/i.test(er.message)) {
          Cola.agregar('jornadaCerrar', datos, 'Cierre de jornada ' + hora);
          Modal.cerrar();
          toast('Sin conexión: el cierre se envía al volver la señal', 'warn', 4500);
        } else toast(er.message, 'bad', 6000);
      } finally {
        btn.classList.remove('cargando');
        btn.disabled = false;
      }
      this.refrescar();
    };
  },

  motivosGrupos() {
    const conOT = App.M.form.motivos.filter(m => m.computo === 'Parada' || m.computo === 'Demora de tercero').map(m => m.motivo);
    return { conOT, sinOT: App.M.justSinOT };
  },
  chipsMotivo(sel) {
    const g = this.motivosGrupos();
    const fila = (t, l, tipo) => l.length ? '<div class="mot-g"><small>' + t + '</small><div class="chips" data-campo="jmot">' + l.map(m => '<button type="button" data-v="' + esc(m) + '" data-t="' + tipo + '" class="' + (m === sel ? 'on' : '') + '">' + esc(m) + '</button>').join('') + '</div></div>' : '';
    return fila('Parada en una OT (indicá la OT)', g.conOT, 'ot') + fila('Sin OT', g.sinOT, 'sin');
  },

  justificar(hueco, operario) {
    const op = operario || hueco.operario || Sesion.p.operario;
    const p = Modal.abrir('<h2>Justificar tiempo sin registro</h2><p class="muted">' + (op !== Sesion.p.operario ? 'Operario <b>' + esc(op) + '</b> · ' : '') + fmtFC(hueco.fecha) + ' · hueco de <b class="num">' + this.hm(hueco.desde) + ' a ' + this.hm(hueco.hasta) + '</b>. Podés justificar una parte y dejar el resto para otro motivo.</p>' +
      '<form id="fJus" class="form" novalidate><div class="campo-f ancho"><span>Intervalo</span><div class="horas"><input type="time" id="jsDe" value="' + this.hm(hueco.desde) + '" required><span>→</span><input type="time" id="jsA" value="' + this.hm(hueco.hasta) + '" required></div></div>' +
      '<div class="campo-f ancho"><span>Motivo</span>' + this.chipsMotivo('') + '</div>' +
      '<label class="campo-f ancho" id="jsOTbox" hidden><span>OT afectada</span><select id="jsOT"><option value="">Elegí la OT…</option>' + App.M.ots.filter(o => !o.sinId).sort((a, b) => (b.fecha || 0) - (a.fecha || 0)).map(o => '<option value="' + esc(o.id) + '">' + esc(o.id + ' · ' + o.desc).slice(0, 90) + '</option>').join('') + '</select></label>' +
      '<label class="campo-f ancho"><span>Detalle</span><textarea id="jsDet" rows="2" maxlength="300" placeholder="Ej.: turno médico, reunión de seguridad, esperando repuesto"></textarea></label>' +
      '<div class="acciones ancho"><button type="button" class="btn ghost" id="jsNo">Cancelar</button><button class="btn pri" id="jsOk">' + ICON.ok + (puede('ot.cerrar') && op !== Sesion.p.operario ? 'Justificar y aprobar' : 'Enviar al encargado') + '</button></div></form>');
    let tipo = '';
    $$('.chips[data-campo="jmot"] button', p).forEach(b => b.onclick = () => {
      $$('.chips[data-campo="jmot"] button', p).forEach(x => x.classList.toggle('on', x === b));
      tipo = b.dataset.t;
      $('#jsOTbox', p).hidden = tipo !== 'ot';
    });
    $('#jsNo', p).onclick = () => Modal.cerrar();
    $('#fJus', p).onsubmit = async ev => {
      ev.preventDefault();
      const b = $('.chips[data-campo="jmot"] button.on', p);
      const de = Datos.parseHora($('#jsDe', p).value);
      const a = Datos.parseHora($('#jsA', p).value);
      if (!b) { toast('Elegí el motivo', 'warn'); return; }
      if (de == null || a == null || a <= de) { toast('El intervalo no es válido', 'warn'); return; }
      if (de < hueco.desde || a > hueco.hasta) { toast('El intervalo tiene que estar dentro del hueco', 'warn'); return; }
      const ot = tipo === 'ot' ? $('#jsOT', p).value : '';
      if (tipo === 'ot' && !ot) { toast('Elegí la OT afectada', 'warn'); return; }
      const det = $('#jsDet', p).value.trim();
      if (tipo === 'sin' && det.length < 3) { toast('Agregá un detalle breve', 'warn'); return; }
      const datos = { fecha: isoDia(hueco.fecha), desde: $('#jsDe', p).value, hasta: $('#jsA', p).value, motivo: b.dataset.v, ot, detalle: det };
      if (op !== Sesion.p.operario) datos.operario = op;
      const btn = $('#jsOk', p);
      btn.disabled = true;
      btn.classList.add('cargando');
      try {
        const r = await api('justificar', datos);
        Modal.cerrar();
        toast(r.estado === 'Aprobada' ? 'Justificación cargada y aprobada' : 'Justificación enviada al encargado', 'ok', 3500);
        await cargar(true, true);
      } catch (er) {
        if (er.auth === false) return salir(er.message);
        if (/conexi|contactar|servidor \(5/i.test(er.message)) {
          Cola.agregar('justificar', datos, 'Justificación ' + datos.desde + '–' + datos.hasta + ' · ' + datos.motivo);
          Modal.cerrar();
          toast('Sin conexión: se envía al volver la señal', 'warn', 4000);
        } else toast(er.message, 'bad', 6000);
      } finally {
        btn.disabled = false;
        btn.classList.remove('cargando');
      }
      this.refrescar();
    };
  },

  pintarEncargado() {
    const box = $('#jzEnc');
    if (!box) return;
    const P = this.pendientesEncargado();
    const sec = (t, n, cuerpo) => '<h4 class="jz-h">' + t + ' <small>(' + n + ')</small></h4>' + (n ? '<div class="lista">' + cuerpo + '</div>' : '<p class="muted">Nada pendiente.</p>');
    box.innerHTML =
      sec('Justificaciones para validar', P.jus.length, P.jus.map((x, i) => '<div class="jz-fila"><span class="dias num">' + fmtH(x.horas) + '</span><span class="fb-txt"><b>' + esc(x.operario) + ' · ' + fmtFC(x.fecha) + ' · ' + this.hm(x.desde) + '–' + this.hm(x.hasta) + '</b><small>' + esc(x.motivo) + (x.ot ? ' · ' + esc(x.ot) : '') + (x.detalle ? ' · ' + esc(x.detalle) : '') + '</small>' + (x.control ? '<small class="txt-warn">' + esc(x.control) + '</small>' : '') + '</span><span class="jz-acc"><button class="btn sm pri" data-ja="' + i + '">Aprobar</button><button class="btn sm" data-je="' + i + '">Revisar</button></span></div>').join('')) +
      sec('Horas extra para validar', P.extra.length, P.extra.map((d, i) => '<div class="jz-fila"><span class="dias num">' + fmtH(d.extraH) + '</span><span class="fb-txt"><b>' + esc(d.jornada.operario) + ' · ' + fmtFC(d.jornada.fecha) + '</b><small>Turno ' + this.hm(d.jornada.ini) + '–' + this.hm(d.jornada.fin) + (d.jornada.cierre != null ? ' · cierre ' + this.hm(d.jornada.cierre) + ' · ' + esc(d.jornada.ubicacion) : ' · sin cierre (calculado por registros)') + '</small></span><span class="jz-acc"><button class="btn sm pri" data-xa="' + i + '">Aprobar</button><button class="btn sm" data-xe="' + i + '">Revisar</button></span></div>').join('')) +
      sec('Huecos sin justificar fuera de plazo', P.vencidos.length, P.vencidos.map((x, i) => '<div class="jz-fila vencido"><span class="dias num">' + fmtH(x.horas) + '</span><span class="fb-txt"><b>' + esc(x.operario) + ' · ' + fmtFC(x.fecha) + ' · ' + this.hm(x.desde) + '–' + this.hm(x.hasta) + '</b><small class="txt-mal">No justificado</small></span><button class="btn sm" data-jv="' + i + '">Justificar</button></div>').join('')) +
      (P.fuera.length ? sec('Cierres fuera de planta o sin ubicación', P.fuera.length, P.fuera.map(d => '<div class="jz-fila"><span class="dias num">' + this.hm(d.jornada.cierre) + '</span><span class="fb-txt"><b>' + esc(d.jornada.operario) + ' · ' + fmtFC(d.jornada.fecha) + '</b><small class="txt-warn">' + esc(d.jornada.ubicacion || 'Sin dato') + (d.jornada.controlCierre ? ' · ' + esc(d.jornada.controlCierre) : '') + '</small></span></div>').join('')) : '');
    $$('[data-ja]', box).forEach(b => b.onclick = () => this.validar(P.jus[Number(b.dataset.ja)], 'aprobar', b));
    $$('[data-je]', box).forEach(b => b.onclick = () => this.revisarJus(P.jus[Number(b.dataset.je)]));
    $$('[data-xa]', box).forEach(b => b.onclick = () => this.validarExtra(P.extra[Number(b.dataset.xa)], 'aprobar', null, b));
    $$('[data-xe]', box).forEach(b => b.onclick = () => this.revisarExtra(P.extra[Number(b.dataset.xe)]));
    $$('[data-jv]', box).forEach(b => b.onclick = () => { const x = P.vencidos[Number(b.dataset.jv)]; this.justificar(x, x.operario); });
  },

  async enviar(accion, datos, btn, msj) {
    if (btn) { btn.disabled = true; btn.classList.add('cargando'); }
    try {
      await api(accion, datos);
      Modal.cerrar();
      toast(msj, 'ok', 3000);
      await cargar(true, true);
      this.refrescar();
    } catch (er) {
      if (er.auth === false) return salir(er.message);
      toast(er.message, 'bad', 6000);
    } finally {
      if (btn) { btn.disabled = false; btn.classList.remove('cargando'); }
    }
  },
  validar(x, decision, btn, extra) {
    if (decision === 'aprobar' && this.motivosGrupos().conOT.includes(x.motivo) && !x.ot && !(extra && extra.cambios && extra.cambios.ot)) { this.revisarJus(x); toast('Indicá la OT afectada antes de aprobar', 'warn', 3500); return; }
    return this.enviar('justificacionValidar', Object.assign({ id: x.id, decision }, extra || {}), btn, decision === 'aprobar' ? 'Justificación aprobada' : 'Justificación rechazada');
  },
  revisarJus(x) {
    const p = Modal.abrir('<h2>Revisar justificación</h2><p class="muted"><b>' + esc(x.operario) + '</b> · ' + fmtFC(x.fecha) + ' · cargada por ' + esc(x.registro) + (x.control ? ' · <span class="txt-warn">' + esc(x.control) + '</span>' : '') + '</p>' +
      '<form id="fRev" class="form" novalidate><div class="campo-f ancho"><span>Intervalo</span><div class="horas"><input type="time" id="rvDe" value="' + this.hm(x.desde) + '"><span>→</span><input type="time" id="rvA" value="' + this.hm(x.hasta) + '"></div></div>' +
      '<div class="campo-f ancho"><span>Motivo</span>' + this.chipsMotivo(x.motivo) + '</div>' +
      '<label class="campo-f ancho"><span>OT afectada (obligatoria para paradas; al aprobar se genera el registro de parada)</span><select id="rvOT"><option value="">Sin OT</option>' + App.M.ots.filter(o => !o.sinId).sort((a, b) => (b.fecha || 0) - (a.fecha || 0)).map(o => '<option value="' + esc(o.id) + '"' + (o.id === x.ot ? ' selected' : '') + '>' + esc(o.id + ' · ' + o.desc).slice(0, 90) + '</option>').join('') + '</select></label>' +
      '<p class="ancho"><b>Detalle del operario:</b> ' + (esc(x.detalle) || '–') + '</p>' +
      '<label class="campo-f ancho"><span>Observación del encargado (obligatoria para rechazar)</span><textarea id="rvObs" rows="2" maxlength="300"></textarea></label>' +
      '<div class="acciones ancho"><button type="button" class="btn ghost" id="rvNo">Cerrar</button><button type="button" class="btn" id="rvRech">Rechazar</button><button class="btn pri" id="rvOk">' + ICON.ok + 'Aprobar</button></div></form>');
    $$('.chips[data-campo="jmot"] button', p).forEach(b => b.onclick = () => $$('.chips[data-campo="jmot"] button', p).forEach(z => z.classList.toggle('on', z === b)));
    const cambios = () => {
      const c = {};
      const m = $('.chips[data-campo="jmot"] button.on', p);
      if (m && m.dataset.v !== x.motivo) c.motivo = m.dataset.v;
      if ($('#rvOT', p).value !== x.ot) c.ot = $('#rvOT', p).value;
      const de = $('#rvDe', p).value;
      const a = $('#rvA', p).value;
      if (de !== this.hm(x.desde) || a !== this.hm(x.hasta)) { c.desde = de; c.hasta = a; }
      return c;
    };
    $('#rvNo', p).onclick = () => Modal.cerrar();
    $('#rvRech', p).onclick = () => {
      const obs = $('#rvObs', p).value.trim();
      if (obs.length < 3) { toast('Indicá por qué se rechaza', 'warn'); return; }
      this.validar(x, 'rechazar', $('#rvRech', p), { obs });
    };
    $('#fRev', p).onsubmit = ev => {
      ev.preventDefault();
      const c = cambios();
      const motivo = c.motivo || x.motivo;
      const ot = c.ot !== undefined ? c.ot : x.ot;
      if (this.motivosGrupos().conOT.includes(motivo) && !ot) { toast('Para aprobar una parada elegí la OT', 'warn'); return; }
      this.enviar('justificacionValidar', { id: x.id, decision: 'aprobar', cambios: c, obs: $('#rvObs', p).value.trim() }, $('#rvOk', p), 'Justificación aprobada');
    };
  },
  validarExtra(d, decision, horas, btn) {
    const datos = { fecha: isoDia(d.jornada.fecha), operario: d.jornada.operario, decision, horas: horas != null ? horas : Math.round(d.extraH * 100) / 100 };
    return this.enviar('extraValidar', datos, btn, decision === 'aprobar' ? 'Horas extra aprobadas' : 'Horas extra rechazadas');
  },
  revisarExtra(d) {
    const j = d.jornada;
    const regs = App.M.registros.filter(r => r.operario === j.operario && r.fecha && r.fecha.getTime() === j.fecha.getTime()).sort((a, b) => a.ini - b.ini);
    const p = Modal.abrir('<h2>Horas extra</h2><p class="muted"><b>' + esc(j.operario) + '</b> · ' + fmtFC(j.fecha) + ' · turno ' + this.hm(j.ini) + '–' + this.hm(j.fin) + (j.cierre != null ? ' · cierre ' + this.hm(j.cierre) + ' · ' + esc(j.ubicacion) : '') + '</p>' +
      (regs.length ? '<ul class="calidad">' + regs.map(r => '<li><span class="num">' + fmtHora(r.ini) + '–' + fmtHora(r.fin) + '</span>' + esc(r.ot + ' · ' + r.motivo + ' · ' + r.avance).slice(0, 120) + '</li>').join('') + '</ul>' : '') +
      '<form id="fExt" class="form" novalidate><label class="campo-f"><span>Horas extra a reconocer</span><input id="exH" inputmode="decimal" value="' + String(Math.round(d.extraH * 100) / 100).replace('.', ',') + '"></label>' +
      '<div class="acciones ancho"><button type="button" class="btn ghost" id="exNo">Cerrar</button><button type="button" class="btn" id="exRech">Rechazar</button><button class="btn pri" id="exOk">' + ICON.ok + 'Aprobar</button></div></form>');
    $('#exNo', p).onclick = () => Modal.cerrar();
    $('#exRech', p).onclick = () => this.validarExtra(d, 'rechazar', null, $('#exRech', p));
    $('#fExt', p).onsubmit = ev => {
      ev.preventDefault();
      const h = Number($('#exH', p).value.replace(',', '.'));
      if (!isFinite(h) || h < 0 || h > 12) { toast('Horas inválidas', 'warn'); return; }
      this.validarExtra(d, 'aprobar', h, $('#exOk', p));
    };
  },

  refrescar() {
    this.pintarOperario();
    this.pintarEncargado();
    const n = this.contarAlertas();
    const a = $('#nav a[data-v="trabajo"]');
    if (a) { a.classList.toggle('con-alerta', n > 0); a.dataset.n = n || ''; }
  },

  resumenOperarios(M, F, rango) {
    const ops = F && Array.isArray(F.operario) ? F.operario : [];
    const dias = Datos.jornadasDe(M, j => Datos.enRango(j.fecha, rango) && (!ops.length || ops.includes(j.operario)), [], Hora.ahora());
    const por = new Map();
    dias.forEach(d => {
      const k = d.jornada.operario;
      const x = por.get(k) || { operario: k, dias: 0, decl: 0, reg: 0, just: 0, pend: 0, sin: 0, rech: 0, extraA: 0, extraP: 0 };
      x.dias++;
      x.decl += d.hJornada;
      x.reg += d.hRegistrada;
      x.just += d.hJustAprob;
      x.pend += d.hJustPend;
      x.rech += d.hRechazada;
      x.sin += d.hHuecos;
      if (d.estadoExtra === 'Aprobada') x.extraA += d.extraH;
      else if (d.estadoExtra === 'Pendiente') x.extraP += d.extraH;
      por.set(k, x);
    });
    return Array.from(por.values()).sort((a, b) => b.decl - a.decl);
  }
};
