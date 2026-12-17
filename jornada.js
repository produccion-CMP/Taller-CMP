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
      bloqueos: Datos.bloqueosVigentes(M, Hora.ahora()).filter(b => b.habiles > 5),
      fuera: dias.filter(d => d.jornada.cierre != null && !/^dentro/i.test(Datos.clave(d.jornada.ubicacion))),
      diasOT: DiasOT.pendientes()
    };
  },
  contarAlertas() {
    if (!App.M || !puede('ot.cerrar')) return 0;
    const p = this.pendientesEncargado();
    return p.jus.length + p.extra.length + p.vencidos.length + p.bloqueos.length + p.diasOT.length;
  },

  tarjetaOperario() {
    return tarjeta(1, 'jz-card', 'Mi jornada', 'Tu turno declarado, el cierre con ubicación, los huecos sin registro que tenés que justificar (plazo: ' + Datos.PLAZO_JUST_H + ' h) y los días salteados en tus OT', '<div id="jzMia"></div>');
  },
  tarjetaEncargado() {
    return tarjeta(1, 'jz-card', 'Validación de jornadas', 'Justificaciones y horas extra para aprobar · huecos fuera de plazo · días salteados en OT · cierres fuera de planta (últimos 30 días)', '<div id="jzEnc"></div>');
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
    const dsr = DiasOT.mios();
    h += '<div id="jzDsr">' + DiasOT.seccion(dsr, 'Días sin registro en mis OT', true, 'Tus OT no tienen días salteados (lunes a sábado, últimos ' + Datos.DSR_DIAS + ' días).') + '</div>';
    h += (pendCola.length ? '<p class="txt-warn">' + pendCola.length + ' envío(s) de jornada pendiente(s) de conexión.</p>' : '');
    h += mias.length ? '<h4 class="jz-h">Mis justificaciones</h4><div class="lista">' + mias.map(x => '<div class="jz-fila"><span class="dias num">' + fmtH(x.horas) + '</span><span class="fb-txt"><b>' + fmtFC(x.fecha) + ' · ' + this.hm(x.desde) + '–' + this.hm(x.hasta) + ' · ' + esc(x.motivo) + '</b><small>' + esc([x.ot, x.detalle].filter(Boolean).join(' · ')) + '</small>' + (x.obs ? '<small class="faint">Encargado: ' + esc(x.obs) + '</small>' : '') + '</span>' + this.pill(x.estado) + '</div>').join('') + '</div>' : '';
    box.innerHTML = h;
    $('#jzTurno').onclick = () => Jornada.pedir();
    if ($('#jzCerrar')) $('#jzCerrar').onclick = () => this.cerrar();
    $$('[data-jh]', box).forEach(b => b.onclick = () => this.justificar(huecos[Number(b.dataset.jh)]));
    DiasOT.enlazar($('#jzDsr', box), dsr);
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
      Precarga.enviar('jornadaCerrar', datos, 'Cierre de jornada ' + hora, { ok: r => r.duplicado ? '' : 'Jornada cerrada · ' + r.ubicacion + (r.extra ? ' · ' + fmtH(r.extra) + ' extra para validar' : '') });
      Modal.cerrar();
      this.refrescar();
    };
  },

  motivosGrupos() {
    const conOT = App.M.form.motivos.filter(m => m.computo === 'Parada' || m.computo === 'Demora de tercero').map(m => m.motivo);
    const interr = App.M.form.motivos.filter(m => m.computo === 'Interrupción').map(m => m.motivo);
    return { conOT, sinOT: interr.concat(App.M.justSinOT.filter(x => !interr.includes(x))), interr };
  },
  chipsMotivo(sel) {
    const g = this.motivosGrupos();
    const fila = (t, l, tipo) => l.length ? '<div class="mot-g"><small>' + t + '</small><div class="chips" data-campo="jmot">' + l.map(m => '<button type="button" data-v="' + esc(m) + '" data-t="' + tipo + '" class="' + (m === sel ? 'on' : '') + '">' + esc(m) + '</button>').join('') + '</div></div>' : '';
    return fila('Sin OT: interrupciones, tareas del dueño, ausencias', g.sinOT, 'sin') + fila('Parado por una OT bloqueada (indicá la OT)', g.conOT, 'ot');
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
      Precarga.enviar('justificar', datos, 'Justificación ' + datos.desde + '–' + datos.hasta + ' · ' + datos.motivo, { ok: r => r.duplicado ? '' : r.estado === 'Aprobada' ? 'Justificación cargada y aprobada' : 'Justificación enviada al encargado' });
      Modal.cerrar();
      this.refrescar();
    };
  },

  pintarEncargado() {
    const box = $('#jzEnc');
    if (!box) return;
    const P = this.pendientesEncargado();
    const sec = (t, n, cuerpo) => '<h4 class="jz-h">' + t + ' <small>(' + n + ')</small></h4>' + (n ? '<div class="lista">' + cuerpo + '</div>' : '<p class="muted">Nada pendiente.</p>');
    box.innerHTML = '<div class="jz-bot jz-top"><button class="btn sm" id="jzOtro">' + ICON.reloj + 'Cargar jornada de un operario</button></div>' +
      sec('Justificaciones para validar', P.jus.length, P.jus.map((x, i) => '<div class="jz-fila"><span class="dias num">' + fmtH(x.horas) + '</span><span class="fb-txt"><b>' + esc(x.operario) + ' · ' + fmtFC(x.fecha) + ' · ' + this.hm(x.desde) + '–' + this.hm(x.hasta) + '</b><small>' + esc(x.motivo) + (x.ot ? ' · ' + esc(x.ot) : '') + (x.detalle ? ' · ' + esc(x.detalle) : '') + '</small>' + (x.control ? '<small class="txt-warn">' + esc(x.control) + '</small>' : '') + '</span><span class="jz-acc"><button class="btn sm pri" data-ja="' + i + '">Aprobar</button><button class="btn sm" data-je="' + i + '">Revisar</button></span></div>').join('')) +
      sec('Horas extra para validar', P.extra.length, P.extra.map((d, i) => '<div class="jz-fila"><span class="dias num">' + fmtH(d.extraH) + '</span><span class="fb-txt"><b>' + esc(d.jornada.operario) + ' · ' + fmtFC(d.jornada.fecha) + '</b><small>Turno ' + this.hm(d.jornada.ini) + '–' + this.hm(d.jornada.fin) + (d.jornada.cierre != null ? ' · cierre ' + this.hm(d.jornada.cierre) + ' · ' + esc(d.jornada.ubicacion) : ' · sin cierre (calculado por registros)') + '</small></span><span class="jz-acc"><button class="btn sm pri" data-xa="' + i + '">Aprobar</button><button class="btn sm" data-xe="' + i + '">Revisar</button></span></div>').join('')) +
      sec('Huecos sin justificar fuera de plazo', P.vencidos.length, P.vencidos.map((x, i) => '<div class="jz-fila vencido"><span class="dias num">' + fmtH(x.horas) + '</span><span class="fb-txt"><b>' + esc(x.operario) + ' · ' + fmtFC(x.fecha) + ' · ' + this.hm(x.desde) + '–' + this.hm(x.hasta) + '</b><small class="txt-mal">No justificado</small></span><button class="btn sm" data-jv="' + i + '">Justificar</button></div>').join('')) +
      sec('OT bloqueadas hace más de 5 días hábiles', P.bloqueos.length, P.bloqueos.map((b, i) => '<div class="jz-fila vencido"><span class="dias num">' + b.habiles + 'd</span><span class="fb-txt"><b>' + esc(b.ot) + ' · ' + esc(b.motivo) + '</b><small>' + esc(b.o ? b.o.operario : '') + ' · desde ' + Bloqueos.fh(b.desde) + ' · ' + fmtH(b.horas) + ' de turno' + (b.detalle ? ' · ' + esc(b.detalle) : '') + '</small></span><span class="jz-acc"><button class="btn sm" data-bo="' + i + '">Ver OT</button><button class="btn sm pri" data-bd="' + i + '">Desbloquear</button></span></div>').join('')) +
      '<div id="jzDsrE">' + DiasOT.seccion(P.diasOT, 'Días sin registro en OT (lunes a sábado)', true, 'Ninguna OT tiene días salteados en los últimos ' + Datos.DSR_DIAS + ' días.') + '</div>' +
      (P.fuera.length ? sec('Cierres fuera de planta o sin ubicación', P.fuera.length, P.fuera.map(d => '<div class="jz-fila"><span class="dias num">' + this.hm(d.jornada.cierre) + '</span><span class="fb-txt"><b>' + esc(d.jornada.operario) + ' · ' + fmtFC(d.jornada.fecha) + '</b><small class="txt-warn">' + esc(d.jornada.ubicacion || 'Sin dato') + (d.jornada.controlCierre ? ' · ' + esc(d.jornada.controlCierre) : '') + '</small></span></div>').join('')) : '');
    $$('[data-ja]', box).forEach(b => b.onclick = () => this.validar(P.jus[Number(b.dataset.ja)], 'aprobar', b));
    $$('[data-je]', box).forEach(b => b.onclick = () => this.revisarJus(P.jus[Number(b.dataset.je)]));
    $$('[data-xa]', box).forEach(b => b.onclick = () => this.validarExtra(P.extra[Number(b.dataset.xa)], 'aprobar', null, b));
    $$('[data-xe]', box).forEach(b => b.onclick = () => this.revisarExtra(P.extra[Number(b.dataset.xe)]));
    $$('[data-jv]', box).forEach(b => b.onclick = () => { const x = P.vencidos[Number(b.dataset.jv)]; this.justificar(x, x.operario); });
    $$('[data-bo]', box).forEach(b => b.onclick = () => Drawer.ot(P.bloqueos[Number(b.dataset.bo)].ot));
    $$('[data-bd]', box).forEach(b => b.onclick = () => { const x = P.bloqueos[Number(b.dataset.bd)]; Bloqueos.desbloquear(x, x.o); });
    $('#jzOtro', box).onclick = () => this.cargarPara();
    DiasOT.enlazar($('#jzDsrE', box), P.diasOT);
  },

  enviar(accion, datos, btn, msj) {
    Precarga.enviar(accion, datos, msj, { ok: r => r && r.duplicado ? '' : msj });
    Modal.cerrar();
    this.refrescar();
    return Promise.resolve(true);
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
      '<div class="acciones ancho"><button type="button" class="btn ghost" id="rvNo">Cerrar</button><button type="button" class="btn" id="rvRech">Rechazar</button>' + (/^tareaasignadaporeldueno/.test(Datos.clave(x.motivo)) && this.motivosGrupos().interr.length ? '<button type="button" class="btn" id="rvRecl">No autorizada: interrupción</button>' : '') + '<button class="btn pri" id="rvOk">' + ICON.ok + (/^tareaasignadaporeldueno/.test(Datos.clave(x.motivo)) ? 'Aprobar como autorizada' : 'Aprobar') + '</button></div></form>');
    if ($('#rvRecl', p)) $('#rvRecl', p).onclick = () => this.enviar('justificacionValidar', { id: x.id, decision: 'reclasificar', obs: $('#rvObs', p).value.trim() }, $('#rvRecl', p), 'Reclasificada como interrupción');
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

  cargarPara(opIni) {
    const ops = (App.M.form.operarios || []).filter(o => !Datos.esTercero(o)).sort((a, b) => a.localeCompare(b, 'es'));
    const min = isoDia(new Date(hoy0().getTime() - 31 * DIA));
    const max = isoDia(new Date(hoy0().getTime() + 31 * DIA));
    const p = Modal.abrir('<h2>Turno de un operario</h2><p class="muted">Cargalo antes (planificado), durante o después (hasta 31 días). Se usa para medir sus huecos y las horas de bloqueo de sus OT. Hasta 8 h: lo demás es extra.</p>' +
      '<form id="fJo" class="form" novalidate><label class="campo-f"><span>Operario</span><select id="joOp"><option value="">Elegí…</option>' + ops.map(o => '<option' + (o === opIni ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select></label>' +
      '<label class="campo-f"><span>Día</span><input type="date" id="joDia" value="' + isoDia(hoy0()) + '" min="' + min + '" max="' + max + '"></label>' +
      '<div class="campo-f ancho"><span>Turno</span><div class="horas"><input type="time" id="joIni" value="07:00"><span>→</span><input type="time" id="joFin" value="15:00"><b class="num" id="joDur"></b></div><small class="muted" id="joPrev"></small></div>' +
      '<div class="acciones ancho"><button type="button" class="btn ghost" data-cerrar>Cancelar</button><button class="btn pri" id="joOk">' + ICON.ok + 'Guardar turno</button></div></form>');
    $$('[data-cerrar]', p).forEach(b => b.onclick = () => Modal.cerrar());
    const previo = () => {
      const op = $('#joOp', p).value;
      const d = Datos.parseFecha($('#joDia', p).value.split('-').reverse().join('/'));
      const j = op && d ? App.M.jornadas.get(d.getTime() + '|' + op) : null;
      if (j) { $('#joIni', p).value = this.hm(j.ini); $('#joFin', p).value = this.hm(j.fin); }
      $('#joPrev', p).textContent = j ? 'Ya tenía turno ese día: se reemplaza.' : '';
      dur();
    };
    const dur = () => { const a = Datos.parseHora($('#joIni', p).value); const z = Datos.parseHora($('#joFin', p).value); const d = a == null || z == null ? 0 : (z - a + 1440) % 1440; $('#joDur', p).textContent = fmt1(d / 60) + ' h'; $('#joDur', p).classList.toggle('mal', d < 30 || d > 480); };
    $('#joOp', p).onchange = previo;
    $('#joDia', p).onchange = previo;
    $('#joIni', p).oninput = dur;
    $('#joFin', p).oninput = dur;
    previo();
    $('#fJo', p).onsubmit = ev => {
      ev.preventDefault();
      const op = $('#joOp', p).value;
      const a = Datos.parseHora($('#joIni', p).value);
      const z = Datos.parseHora($('#joFin', p).value);
      const d = z == null || a == null ? 0 : (z - a + 1440) % 1440;
      const dia = $('#joDia', p).value;
      if (!op) { toast('Elegí el operario', 'warn'); return; }
      if (!dia || dia < min || dia > max) { toast('El día tiene que estar dentro de los 31 días de hoy', 'warn'); return; }
      if (d < 30 || d > 480) { toast('El turno debe durar entre 30 min y 8 h', 'warn'); return; }
      const datos = { operario: op, fecha: dia, inicio: $('#joIni', p).value, fin: $('#joFin', p).value };
      const fe = Datos.parseFecha(dia.split('-').reverse().join('/'));
      if (fe) { const k = fe.getTime() + '|' + op; const prev = App.M.jornadas.get(k) || {}; App.M.jornadas.set(k, Object.assign({}, prev, { fecha: fe, operario: op, ini: a, fin: z <= a ? z + 1440 : z })); App.M._idxT = null; }
      this.enviar('jornadaGuardar', datos, $('#joOk', p), 'Turno de ' + op + ' · ' + dia.split('-').reverse().join('/') + ' ' + datos.inicio + '–' + datos.fin);
      if (typeof VTrabajo !== 'undefined') VTrabajo.pintarTurno();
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

const Bloqueos = {
  colores(T) {
    return {
      trabajo: T.serie[0], bloqueada: T.motivo.Incidencia, interrumpida: T.serie[5], otraOT: T.serie[2], ausencia: T.serie[3], sinRegistro: T.motivo.Otro,
      interrupcion: T.serie[5], parado: T.motivo.Incidencia
    };
  },
  ETQ_OT: { trabajo: 'Trabajo en la OT', bloqueada: 'Bloqueada', interrumpida: 'Interrumpida por el dueño', otraOT: 'Operario en otra OT', ausencia: 'Ausencia justificada', sinRegistro: 'Sin registro' },
  ETQ_OP: { trabajo: 'Trabajo en OT', interrupcion: 'Tareas e interrupciones del dueño', parado: 'Parado sin trabajo', ausencia: 'Ausencia justificada', sinRegistro: 'Sin registro' },
  loc(d) { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 16); },
  fh(d) { return d ? fmtFC(d) + ' ' + fmtHora(d.getHours() * 60 + d.getMinutes()).padStart(5, '0') : '–'; },
  puedeOperar(o) {
    if (!o || !Sesion.p) return false;
    if (puede('avance.todos')) return true;
    const yo = Sesion.p.operario;
    return !!yo && puede('avance.propio') && (o.operario === yo || (o.pasos || []).some(x => x.responsable === yo));
  },
  vigente(o) { return App.M.bloqueos.find(b => b.ot === o.id && !b.historico && !b.hasta) || null; },
  barra(t, keys, etq) {
    const T = Graficos.T();
    const C = this.colores(T);
    const tot = keys.reduce((s, k) => s + (t[k] || 0), 0);
    if (!tot) return '';
    return '<div class="tb-barra">' + keys.filter(k => t[k] > 0.01).map(k => '<i style="flex:' + t[k].toFixed(3) + ';background:' + C[k] + '" title="' + esc(etq[k]) + ': ' + fmtH(t[k]) + '"></i>').join('') + '</div>' +
      '<div class="tb-ley">' + keys.filter(k => t[k] > 0.01).map(k => '<span><i style="background:' + C[k] + '"></i>' + esc(etq[k]) + ' <b class="num">' + fmtH(t[k]) + '</b> <small>' + fmtPct(t[k] / tot) + '</small></span>').join('') + '</div>';
  },
  seccionDrawer(o) {
    if (!o || o.sinId) return '';
    const t = Datos.tiempoOT(App.M, o, null, Hora.ahora());
    const v = this.vigente(o);
    const lista = App.M.bloqueos.filter(b => b.ot === o.id).sort((a, b) => b.desde - a.desde);
    const keys = ['trabajo', 'bloqueada', 'interrumpida', 'otraOT', 'ausencia', 'sinRegistro'];
    let h = '<h4>Tiempo de turno de la OT <small class="muted">' + (t.total ? fmtH(t.total) + ' en ' + t.dias + ' días de turno de ' + esc(o.operario) : 'sin turnos del operario asignado') + '</small></h4>';
    h += t.total ? this.barra(t, keys, this.ETQ_OT) + '<p class="nota">Horas del turno del operario asignado desde que se programó la OT' + (o.abierta ? ' hasta ahora' : ' hasta su cierre') + '. Bloqueada e interrumpida son paradas de la OT, no del operario.</p>' : '';
    if (v) h += '<div class="blq-vig"><b>Bloqueada por «' + esc(v.motivo) + '»</b> desde el ' + this.fh(v.desde) + ' · ' + Datos.diasHabiles(v.desde, Hora.ahora()) + ' días hábiles · ' + fmtH(Datos.horasBloqueo(App.M, o, v, Hora.ahora())) + ' de turno' + (v.detalle ? '<small>' + esc(v.detalle) + '</small>' : '') + '</div>';
    const acc = [];
    if (o.abierta && this.puedeOperar(o)) acc.push(v ? '<button class="btn sm pri" id="drDesbl">' + ICON.ok + 'Desbloquear (insumo disponible)</button>' : '<button class="btn sm" id="drBloq">Bloquear OT</button>');
    if (acc.length) h += '<div class="dr-acc blq-acc">' + acc.join('') + '</div>';
    const hist = lista.filter(b => b !== v).slice(0, 8);
    if (hist.length) h += '<ul class="blq-lista">' + hist.map(b => '<li><b>' + esc(b.motivo) + '</b><span class="num">' + this.fh(b.desde) + ' → ' + (b.hasta ? this.fh(b.hasta) : 'vigente') + '</span><small>' + fmtH(Datos.horasBloqueo(App.M, o, b, Hora.ahora())) + ' de turno' + (b.historico ? ' · tramo de parada registrado' : (b.desbloqueo ? ' · desbloqueó ' + esc(b.desbloqueo) : '')) + '</small></li>').join('') + '</ul>';
    return h;
  },
  enlazarDrawer(o) {
    const b1 = $('#drBloq');
    if (b1) b1.onclick = () => this.bloquear(o);
    const b2 = $('#drDesbl');
    if (b2) b2.onclick = () => this.desbloquear(this.vigente(o), o);
  },
  enviar(accion, datos, btn, msj, etiquetaCola) {
    Precarga.enviar(accion, datos, etiquetaCola || msj, { ok: r => r && r.duplicado ? '' : msj });
    Modal.cerrar();
    return Promise.resolve(true);
  },
  bloquear(o) {
    const mot = JornadaUI.motivosGrupos().conOT;
    const p = Modal.abrir('<h2>Bloquear ' + esc(o.id) + '</h2><p class="muted">La OT queda parada por este motivo hasta que alguien la desbloquee o se registre avance en ella. El operario puede seguir con otra OT: el bloqueo es de la OT, no del operario.</p>' +
      '<form id="fBlq" class="form" novalidate><div class="campo-f ancho"><span>Motivo</span><div class="chips" data-campo="bmot">' + mot.map(m => '<button type="button" data-v="' + esc(m) + '">' + esc(m) + '</button>').join('') + '</div></div>' +
      '<label class="campo-f"><span>Desde</span><input type="datetime-local" id="bDesde" value="' + this.loc(Hora.ahora()) + '" max="' + this.loc(Hora.ahora()) + '"></label>' +
      '<label class="campo-f ancho"><span>Qué falta o qué se espera</span><input id="bDet" maxlength="300" placeholder="Ej.: rodamiento 6205, pedido a compras"></label>' +
      '<div class="acciones ancho"><button type="button" class="btn ghost" data-cerrar>Cancelar</button><button class="btn pri" id="bOk">Bloquear OT</button></div></form>');
    $$('[data-cerrar]', p).forEach(b => b.onclick = () => Modal.cerrar());
    $$('.chips[data-campo="bmot"] button', p).forEach(b => b.onclick = () => $$('.chips[data-campo="bmot"] button', p).forEach(x => x.classList.toggle('on', x === b)));
    $('#fBlq', p).onsubmit = ev => {
      ev.preventDefault();
      const m = $('.chips[data-campo="bmot"] button.on', p);
      if (!m) { toast('Elegí el motivo', 'warn'); return; }
      const datos = { ot: o.id, motivo: m.dataset.v, desde: $('#bDesde', p).value, detalle: $('#bDet', p).value.trim() };
      this.enviar('bloquearOT', datos, $('#bOk', p), 'OT bloqueada por «' + datos.motivo + '»', 'Bloqueo ' + o.id + ' · ' + datos.motivo).then(ok => { if (ok && App.vista === 'trabajo') VTrabajo.listas(); });
    };
  },
  desbloquear(b, o) {
    if (!b) return;
    const p = Modal.abrir('<h2>Desbloquear ' + esc(b.ot) + '</h2><p class="muted">Bloqueada por «' + esc(b.motivo) + '» desde el ' + this.fh(b.desde) + '. Desde la hora que indiques, si la OT no se retoma, el tiempo deja de contarse como parada y pasa a ser espera.</p>' +
      '<form id="fDbl" class="form" novalidate><label class="campo-f"><span>Disponible desde</span><input type="datetime-local" id="dHasta" value="' + this.loc(Hora.ahora()) + '" min="' + this.loc(b.desde) + '" max="' + this.loc(Hora.ahora()) + '"></label>' +
      '<label class="campo-f ancho"><span>Detalle</span><input id="dDet" maxlength="300" placeholder="Ej.: llegó el rodamiento"></label>' +
      '<div class="acciones ancho"><button type="button" class="btn ghost" data-cerrar>Cancelar</button><button class="btn pri" id="dOk">' + ICON.ok + 'Desbloquear</button></div></form>');
    $$('[data-cerrar]', p).forEach(x => x.onclick = () => Modal.cerrar());
    $('#fDbl', p).onsubmit = ev => {
      ev.preventDefault();
      const datos = { id: b.id, hasta: $('#dHasta', p).value, detalle: $('#dDet', p).value.trim() };
      this.enviar('desbloquearOT', datos, $('#dOk', p), b.ot + ' desbloqueada', 'Desbloqueo ' + b.ot);
    };
  },
  tarjetaVigentes() {
    const l = Datos.bloqueosVigentes(App.M, Hora.ahora());
    if (!l.length) return '<p class="muted">No hay OT bloqueadas.</p>';
    return '<div class="lista">' + l.map((b, i) => '<div class="jz-fila' + (b.habiles > 5 ? ' vencido' : '') + '"><span class="dias num">' + b.habiles + 'd</span><span class="fb-txt"><b>' + esc(b.ot) + ' · ' + esc(b.motivo) + '</b><small>' + esc(b.o ? b.o.operario + ' · ' + b.o.desc : '') + '</small><small class="' + (b.habiles > 5 ? 'txt-mal' : 'faint') + '">Desde ' + this.fh(b.desde) + ' · ' + fmtH(b.horas) + ' de turno' + (b.habiles > 5 ? ' · más de 5 días hábiles: confirmá si sigue' : '') + '</small></span>' + (b.o && this.puedeOperar(b.o) ? '<button class="btn sm" data-dbl="' + i + '">Desbloquear</button>' : '') + '</div>').join('') + '</div>';
  },
  enlazarVigentes(cont) {
    const l = Datos.bloqueosVigentes(App.M, Hora.ahora());
    $$('[data-dbl]', cont).forEach(b => b.onclick = () => { const x = l[Number(b.dataset.dbl)]; this.desbloquear(x, x.o); });
  }
};

const DiasOT = {
  SEM: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
  dia(d) { return this.SEM[d.getDay()] + ' ' + fmtFC(d).slice(0, 5); },
  cubiertos() {
    return Cola.mios().filter(x => (x.accion === 'justificarDia' || x.accion === 'registrarAvance') && x.datos.ot && x.datos.fecha).map(x => {
      const d = Datos.parseFecha(String(x.datos.fecha).split('-').reverse().join('/'));
      return d ? String(x.datos.ot).toUpperCase() + '|' + d.getTime() : '';
    }).filter(Boolean);
  },
  pendientes(filtro) {
    if (!App.M) return [];
    const l = Datos.diasSinRegistro(App.M, Hora.ahora(), this.cubiertos());
    return filtro ? l.filter(filtro) : l;
  },
  mios() {
    const yo = Sesion.p && Sesion.p.operario;
    return yo ? this.pendientes(h => h.o.operario === yo || h.operario === yo) : [];
  },
  deOT(o) { return o ? this.pendientes(h => h.ot === o.id) : []; },
  fila(h, i, conOT) {
    const ok = Bloqueos.puedeOperar(h.o);
    const txt = h.otRel ? esc(h.operario) + ' avanzó en ' + h.otras.map(x => '<a href="#" data-dsv="' + esc(x.ot) + '">' + esc(x.ot) + '</a> <span class="num">' + fmtH(x.horas) + '</span>').join(', ') : h.motivo ? 'Justificación del operario ese día: ' + esc(h.motivo) : 'Sin registros de ' + esc(h.operario) + ' ese día';
    return '<div class="jz-fila"><span class="dias num">' + this.dia(h.fecha) + '</span><span class="fb-txt"><b>' + (conOT ? esc(h.ot) + ' · ' : '') + 'Sin registro el ' + fmtFC(h.fecha) + '</b><small>' + txt + '</small><small class="faint">Hay avances el ' + this.dia(h.previo) + ' y el ' + this.dia(h.siguiente) + (conOT && h.o.operario ? ' · asignada a ' + esc(h.o.operario) : '') + '</small></span>' +
      (ok ? '<span class="jz-acc">' + (h.otRel ? '<button class="btn sm pri" data-dsa="' + i + '">Avance en ' + esc(h.otRel) + '</button>' : '') + '<button class="btn sm" data-dsj="' + i + '">' + (h.otRel ? 'Otro motivo' : 'Justificar') + '</button></span>' : '') + '</div>';
  },
  seccion(lista, titulo, conOT, vacioTxt) {
    const sug = lista.filter(h => h.otRel && Bloqueos.puedeOperar(h.o));
    return '<h4 class="jz-h">' + titulo + ' <small>(' + lista.length + ')</small></h4>' +
      (lista.length ? (sug.length > 1 ? '<div class="jz-bot jz-top"><button class="btn sm ds-todo" data-dstodo>' + ICON.ok + '<span>Aceptar ' + sug.length + ' sugerencias: avance en otra OT</span></button></div>' : '') + '<div class="lista">' + lista.map((h, i) => this.fila(h, i, conOT)).join('') + '</div>' : '<p class="muted">' + vacioTxt + '</p>');
  },
  enlazar(box, lista, alEnviar) {
    $$('[data-dsa]', box).forEach(b => b.onclick = () => { this.aceptar([lista[Number(b.dataset.dsa)]]); if (alEnviar) alEnviar(); });
    $$('[data-dsj]', box).forEach(b => b.onclick = () => this.justificar(lista[Number(b.dataset.dsj)], alEnviar));
    $$('[data-dsv]', box).forEach(a => a.onclick = ev => { ev.preventDefault(); Modal.cerrar(); Drawer.ot(a.dataset.dsv); });
    const t = $('[data-dstodo]', box);
    if (t) t.onclick = () => { this.aceptar(lista.filter(h => h.otRel && Bloqueos.puedeOperar(h.o))); if (alEnviar) alEnviar(); };
  },
  datos(h, motivo, otRel, detalle) {
    return { ot: h.ot, fecha: isoDia(h.fecha), motivo, otRel: otRel || '', detalle: detalle || '', operario: h.operario };
  },
  aceptar(l) {
    l.forEach(h => Precarga.enviar('justificarDia', this.datos(h, Datos.DSR_OTRA_OT, h.otRel, ''), 'Día sin registro ' + h.ot + ' ' + fmtFC(h.fecha) + ' · avance en ' + h.otRel, { ok: r => r && r.duplicado ? '' : 'Día justificado: ' + h.ot + ' ' + fmtFC(h.fecha) }));
    JornadaUI.refrescar();
  },
  justificar(h, alEnviar) {
    const g = JornadaUI.motivosGrupos();
    const otrasDia = h.otras.map(x => x.ot);
    const ots = otrasDia.concat(App.M.ots.filter(o => !o.sinId && o.id !== h.ot && !otrasDia.includes(o.id) && (o.abierta || (o.ultimoTramo && o.ultimoTramo >= h.fecha))).sort((a, b) => (b.ultimoTramo || b.fecha || 0) - (a.ultimoTramo || a.fecha || 0)).map(o => o.id));
    const descr = id => { const o = App.M.ots.find(x => x.id === id); const x = h.otras.find(z => z.ot === id); return id + (x ? ' · ' + fmtH(x.horas) + ' ese día' : '') + (o ? ' · ' + o.desc : ''); };
    const fila = (t, l, tipo) => l.length ? '<div class="mot-g"><small>' + t + '</small><div class="chips" data-campo="dmot">' + l.map(m => '<button type="button" data-v="' + esc(m) + '" data-t="' + tipo + '" class="' + (m === (h.motivo || '') ? 'on' : '') + '">' + esc(m) + '</button>').join('') + '</div></div>' : '';
    const sibs = this.pendientes(x => x.ot === h.ot && x.previo.getTime() === h.previo.getTime() && x.t !== h.t && !x.otRel);
    const p = Modal.abrir('<h2>Día sin registro en ' + esc(h.ot) + '</h2><p class="muted">' + esc(h.o.desc || '') + '<br>No hay avance el <b>' + this.dia(h.fecha) + '</b>, entre los registros del ' + this.dia(h.previo) + ' y del ' + this.dia(h.siguiente) + '. Operario: <b>' + esc(h.operario) + '</b>.</p>' +
      '<form id="fDsr" class="form" novalidate><div class="campo-f ancho"><span>¿Por qué no avanzó la OT ese día?</span>' +
      fila('Avanzó otra OT', [Datos.DSR_OTRA_OT], 'otra') + fila('Parada de la OT', g.conOT, 'ot') + fila('Operario sin OT: tareas del dueño, ausencias', g.sinOT, 'sin') + fila('Otros', Datos.DSR_EXTRA, 'ext') + '</div>' +
      '<label class="campo-f ancho" id="dsOTbox"' + (h.motivo === Datos.DSR_OTRA_OT ? '' : ' hidden') + '><span>OT en la que se avanzó</span><select id="dsOT"><option value="">Elegí la OT…</option>' + ots.map(id => '<option value="' + esc(id) + '"' + (id === h.otRel ? ' selected' : '') + '>' + esc(descr(id)).slice(0, 110) + '</option>').join('') + '</select><a href="#" id="dsVer" class="nota">Ver la OT elegida</a></label>' +
      '<label class="campo-f ancho"><span>Detalle</span><textarea id="dsDet" rows="2" maxlength="300" placeholder="Ej.: se priorizó la reparación del camión"></textarea></label>' +
      (sibs.length ? '<label class="chk ancho ds-todos"><input type="checkbox" id="dsTodos"><span>Aplicar también a los otros ' + sibs.length + ' días de este salto sin avance en otra OT (' + sibs.map(x => this.dia(x.fecha)).reverse().join(', ') + ')</span></label>' : '') +
      '<div class="acciones ancho"><button type="button" class="btn ghost" id="dsNo">Cancelar</button><button class="btn pri" id="dsOk">' + ICON.ok + 'Guardar justificación</button></div></form>');
    let tipo = h.motivo === Datos.DSR_OTRA_OT ? 'otra' : (($('.chips[data-campo="dmot"] button.on', p) || {}).dataset || {}).t || '';
    $$('.chips[data-campo="dmot"] button', p).forEach(b => b.onclick = () => {
      $$('.chips[data-campo="dmot"] button', p).forEach(x => x.classList.toggle('on', x === b));
      tipo = b.dataset.t;
      $('#dsOTbox', p).hidden = tipo !== 'otra';
    });
    $('#dsVer', p).onclick = ev => { ev.preventDefault(); const v = $('#dsOT', p).value; if (v) { Modal.cerrar(); Drawer.ot(v); } };
    $('#dsNo', p).onclick = () => Modal.cerrar();
    $('#fDsr', p).onsubmit = ev => {
      ev.preventDefault();
      const b = $('.chips[data-campo="dmot"] button.on', p);
      if (!b) { toast('Elegí el motivo', 'warn'); return; }
      const otRel = tipo === 'otra' ? $('#dsOT', p).value : '';
      if (tipo === 'otra' && !otRel) { toast('Elegí la OT en la que se avanzó', 'warn'); return; }
      const det = $('#dsDet', p).value.trim();
      if (tipo === 'sin' && det.length < 3) { toast('Agregá un detalle breve', 'warn'); return; }
      const dias = [h].concat($('#dsTodos', p) && $('#dsTodos', p).checked ? sibs : []);
      dias.forEach(x => Precarga.enviar('justificarDia', this.datos(x, b.dataset.v, otRel, det), 'Día sin registro ' + x.ot + ' ' + fmtFC(x.fecha) + ' · ' + b.dataset.v + (otRel ? ' ' + otRel : ''), { ok: r => r && r.duplicado ? '' : 'Día justificado: ' + x.ot + ' ' + fmtFC(x.fecha) }));
      Modal.cerrar();
      JornadaUI.refrescar();
      if (alEnviar) alEnviar();
    };
  },
  seccionDrawer(o) {
    if (!o || o.sinId) return '';
    const l = this.deOT(o);
    const hechos = [...App.M.diasJustificados.values()].filter(x => x.ot === o.id).sort((a, b) => b.fecha - a.fecha).slice(0, 10);
    if (!l.length && !hechos.length) return '';
    let h = '<div id="drDsr">' + this.seccion(l, 'Días sin registro', false, 'Sin días pendientes de justificar.') + '</div>';
    if (hechos.length) h += '<ul class="blq-lista">' + hechos.map(x => '<li><b>' + this.dia(x.fecha) + ' · ' + esc(x.motivo) + '</b>' + (x.otRel ? '<span><a href="#" data-dsv="' + esc(x.otRel) + '">' + esc(x.otRel) + '</a></span>' : '') + '<small>' + esc([x.operario, x.detalle, 'cargó ' + x.registro].filter(Boolean).join(' · ')) + '</small></li>').join('') + '</ul>';
    return h;
  },
  enlazarDrawer(o) {
    const box = $('#drawer');
    if (!box || !$('#drDsr', box)) return;
    const l = this.deOT(o);
    this.enlazar(box, l, () => setTimeout(() => { if ($('#drawer.on')) Drawer.ot(o.id); }, 50));
  }
};
