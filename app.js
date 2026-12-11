'use strict';

const VISTAS = {
  resumen: { v: VResumen, t: 'Resumen', ok: () => true },
  equipo: { v: VEquipo, t: 'Equipo y máquinas', ok: () => puede('ver.equipo') },
  registros: { v: VRegistros, t: 'Registros', ok: () => puede('ver.registros') },
  trabajo: { v: VTrabajo, t: 'Mi trabajo', ok: () => puede('avance.propio', 'avance.todos', 'ot.cerrar') },
  ordenes: { v: VOrdenes, t: 'Órdenes', ok: () => puede('ot.crear') },
  admin: { v: VAdmin, t: 'Admin', ok: () => puede('admin.usuarios', 'admin.auditoria', 'catalogo.editar') }
};

const Cargador = {
  t: 0,
  mostrar(txt) {
    const c = $('#cargador');
    c.classList.remove('fuera');
    c.classList.add('on');
    this.paso(txt || 'Iniciando…', 8);
  },
  paso(txt, pct) {
    const el = $('#cgTxt');
    if (el.textContent !== txt) {
      el.classList.remove('cambia');
      void el.offsetWidth;
      el.classList.add('cambia');
      el.textContent = txt;
    }
    $('#cgBarra').style.width = pct + '%';
  },
  ocultar() {
    const c = $('#cargador');
    if (!c.classList.contains('on')) return;
    this.paso('Listo', 100);
    clearTimeout(this.t);
    this.t = setTimeout(() => { c.classList.add('fuera'); setTimeout(() => c.classList.remove('on', 'fuera'), 650); }, 260);
  }
};

function rutaActual() {
  const v = (location.hash || '').replace(/^#\/?/, '');
  return VISTAS[v] && VISTAS[v].ok() ? v : 'resumen';
}

function construirNav() {
  const nav = $('#nav');
  nav.innerHTML = '<span class="pill" id="navPill"></span>' + Object.keys(VISTAS).filter(k => VISTAS[k].ok()).map(k => '<a href="#/' + k + '" data-v="' + k + '">' + VISTAS[k].t + '</a>').join('');
 const p = Sesion.p;
  $('#btnInforme').hidden = !puede('informe.generar');
  $('#btnCalidad').hidden = !puede('ver.calidad');
  $('#btnIngresar').hidden = !!p;
  $('#btnUsuario').hidden = !p;
  if (!p) { $('#btnUsuario').innerHTML = ''; return; }
  $('#btnUsuario').innerHTML = '<span class="avatar">' + esc((p.nombre || p.usuario).split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase()) + '</span><span class="usu-txt"><b>' + esc(p.nombre) + '</b><small>' + esc(p.rolNombre) + '</small></span>';
}

function moverPillNav() {
  const on = $('#nav a.on');
  const p = $('#navPill');
  if (!on || !p) return;
  p.style.left = on.offsetLeft + 'px';
  p.style.width = on.offsetWidth + 'px';
}

function irA(v) {
  if (App.vista === 'admin' && v !== 'admin' && Catalogos.pend && Catalogos.pend.size) {
    if (!window.confirm('Hay ' + Catalogos.pend.size + ' cambios de catálogo sin guardar. ¿Salir y descartarlos?')) { history.replaceState(null, '', '#/admin'); return; }
    Catalogos.pend.clear();
  }
  App.vista = v;
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
  moverPillNav();
  Tip.ocultar();
  document.body.classList.toggle('sin-filtros', v === 'admin' || v === 'trabajo' || v === 'ordenes');
  const main = $('#app');
  main.classList.remove('entrando');
  void main.offsetWidth;
  VISTAS[v].v.montar();
  Graficos.limpiar();
  VISTAS[v].v.actualizar();
  main.classList.add('entrando');
}

function refrescarTodo() {
  BarraFiltros.render();
  if (!['admin', 'trabajo', 'ordenes'].includes(App.vista)) VISTAS[App.vista].v.actualizar();
}

function modalLogin(msg) {
  const p = Modal.abrir('<div class="login"><div class="login-orbe">' + Graficos.anillo(0.72, Graficos.T(), { aria: '' }) + '<span class="logo-tile"><img src="logo-cmp.png" alt=""></span></div>' +
    '<h2>Ingresar</h2><p class="muted">Solo para quienes registran trabajos, gestionan OT o administran. Para consultar no hace falta.</p>' +
    (msg ? '<p class="txt-mal login-msg">' + esc(msg) + '</p>' : '') +
    '<form id="fLogin" class="form-login" autocomplete="on"><input id="lUsu" name="username" autocomplete="username" placeholder="Usuario" autocapitalize="none" spellcheck="false" required>' +
    '<div class="pass"><input id="lClave" name="password" type="password" autocomplete="current-password" placeholder="Clave" required><button type="button" class="btn ghost sm" id="lVer" aria-label="Mostrar clave">Ver</button></div>' +
    '<button class="btn pri grande" id="lEntrar">Ingresar</button></form><p class="faint login-pie">¿Olvidaste la clave? Pedile al administrador que la reinicie.</p></div>', 'login-modal');
  Graficos.animarAnillos(p);
  const u = almacen.get('tcmp-ult-usuario', '');
  if (u) $('#lUsu', p).value = u;
  setTimeout(() => (u ? $('#lClave', p) : $('#lUsu', p)).focus(), 60);
  $('#lVer', p).onclick = () => { const i = $('#lClave', p); i.type = i.type === 'password' ? 'text' : 'password'; $('#lVer', p).textContent = i.type === 'password' ? 'Ver' : 'Ocultar'; };
  $('#fLogin', p).onsubmit = async e => {
    e.preventDefault();
    const b = $('#lEntrar', p);
    b.disabled = true;
    b.classList.add('cargando');
    try {
      const r = await api('login', { usuario: $('#lUsu', p).value.trim(), clave: $('#lClave', p).value });
      almacen.set('tcmp-ult-usuario', $('#lUsu', p).value.trim().toLowerCase());
      Sesion.guardar(r);
      Modal.cerrar();
      history.replaceState(null, '', '#/resumen');
      App.M = null;
      await cargar(false);
      toast('Hola, ' + (r.perfil.nombre || '').split(' ')[0], 'ok', 2500);
    } catch (er) {
      b.disabled = false;
      b.classList.remove('cargando');
      const f = $('#fLogin', p);
      f.classList.remove('sacude');
      void f.offsetWidth;
      f.classList.add('sacude');
      toast(er.message, 'bad', 6000);
    }
  };
}

function salir(msg) {
  const pend = Sesion.p ? Cola.mios().length : 0;
  if (pend) msg = (msg ? msg + ' ' : '') + 'Quedan ' + pend + ' registro(s) sin enviar: se mandan cuando vuelvas a ingresar con este usuario.';
  Instantanea.borrar();
  Sesion.cerrar();
  App.M = null;
  Modal.cerrar();
  Drawer.cerrar();
  VAdmin.info = null;
  history.replaceState(null, '', '#/resumen');
  cargar(false).then(() => { if (msg) toast(msg, 'warn', 7000); });
}

const Reloj = {
  JORNADA: 8 * 60,
  dur(min) { const h = Math.floor(min / 60); const m = Math.round(min % 60); return (h ? h + ' h ' : '') + String(m).padStart(h ? 2 : 1, '0') + ' min'; },
  inicioEstimado() {
    if (this._est != null) return this._est;
    const M = App.M;
    const primero = new Map();
    const desde = Date.now() - 90 * 86400000;
    (M ? M.registros : []).forEach(r => { if (r.fecha && r.ini != null && r.fecha.getTime() > desde) { const k = r.fecha.getTime(); if (!primero.has(k) || r.ini < primero.get(k)) primero.set(k, r.ini); } });
    const cuenta = {};
    primero.forEach(v => { cuenta[v] = (cuenta[v] || 0) + 1; });
    const moda = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a])[0];
    this._est = moda != null ? Number(moda) : 360;
    return this._est;
  },
  inicioHoy() {
    const M = App.M;
    if (!M) return null;
    const h0 = hoy0().getTime();
    const yo = Sesion.p && Sesion.p.operario;
    const regs = M.registros.filter(r => r.fecha && r.fecha.getTime() === h0 && r.ini != null && (!yo || r.operario === yo));
    let ini = regs.length ? Math.min(...regs.map(r => r.ini)) : null;
    if (yo && typeof Crono !== 'undefined') {
      const e = Crono.estado();
      const t = e && e.inicio ? new Date(e.inicio) : null;
      if (t && t.getTime() >= h0) { const m = t.getHours() * 60 + t.getMinutes(); ini = ini == null ? m : Math.min(ini, m); }
    }
    if (ini == null && yo) {
      const todos = M.registros.filter(r => r.fecha && r.fecha.getTime() === h0 && r.ini != null);
      if (todos.length) ini = Math.min(...todos.map(r => r.ini));
    }
    return ini;
  },
  tic() {
    const ahora = new Date();
    const hh = String(ahora.getHours()).padStart(2, '0');
    const mm = String(ahora.getMinutes()).padStart(2, '0');
    const h = $('#relojHora');
    if (!h) return;
    h.innerHTML = hh + '<i class="' + (ahora.getSeconds() % 2 ? 'off' : '') + '">:</i>' + mm;
    const f = ahora.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    $('#relojFecha').textContent = f.charAt(0).toUpperCase() + f.slice(1);
    const min = ahora.getHours() * 60 + ahora.getMinutes() + ahora.getSeconds() / 60;
    const real = this.inicioHoy();
    const ini = real != null ? real : this.inicioEstimado();
    const fin = ini + this.JORNADA;
    const chip = $('#turnoChip');
    const prog = $('#turnoProg');
    const resta = $('#turnoResta');
    $('#turnoHorario').textContent = fmtHora(ini).padStart(5, '0') + ' – ' + fmtHora(fin % 1440).padStart(5, '0') + (real == null ? ' (estimada)' : '');
    chip.className = 'turno-chip';
    if (min < ini) {
      chip.textContent = real == null ? 'Antes de la jornada' : 'Jornada';
      prog.style.width = '0%';
      resta.textContent = 'empieza en ' + this.dur(ini - min);
    } else if (min <= fin) {
      chip.textContent = real == null ? 'Jornada estimada' : 'Jornada';
      prog.style.width = ((min - ini) / this.JORNADA * 100).toFixed(1) + '%';
      prog.className = '';
      resta.textContent = 'faltan ' + this.dur(fin - min);
    } else if (min - fin < 6 * 60 && real != null) {
      chip.textContent = 'Extendida';
      chip.classList.add('ext');
      prog.style.width = '100%';
      prog.className = 'ext';
      resta.textContent = '+' + this.dur(min - fin) + ' sobre las 8 h';
    } else {
      chip.textContent = 'Fuera de jornada';
      chip.classList.add('off');
      prog.style.width = '100%';
      prog.className = 'off';
      resta.textContent = real == null ? 'sin actividad registrada hoy' : 'jornada de hoy terminada';
    }
  },
  iniciar() {
    this.tic();
    clearInterval(this.t);
    this.t = setInterval(() => this.tic(), 1000);
  }
};

const Vivo = {
  t: 0,
  enCurso: false,
  ultimo: 0,
  async revisar() {
    if (this.enCurso || document.hidden || !App.M || navigator.onLine === false) return;
    if (Date.now() - this.ultimo < 15000) return;
    this.enCurso = true;
    this.ultimo = Date.now();
    try {
      const r = await api('version');
      if (r && r.v && App.M && r.v !== App.M.version) await cargar(false, true);
    } catch (e) {
      if (e.auth === false) salir(e.message);
    } finally {
      this.enCurso = false;
    }
  },
  iniciar() {
    clearInterval(this.t);
    this.t = setInterval(() => this.revisar(), 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.revisar(); });
    window.addEventListener('focus', () => this.revisar());
  }
};

function ocupado() {
  const a = document.activeElement;
  return $('#modal').classList.contains('on') || (App.vista === 'admin' && Catalogos.pend && Catalogos.pend.size > 0) || !!(a && $('#app').contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}

function aplicarDatos(crudo, o) {
  const habia = !!App.M;
  App.M = Datos.normalizar(crudo);
  Reloj._est = null;
  if (Sesion.datos) {
    if (crudo.perfil && crudo.perfil.publico) { Sesion.cerrar(); Perfil.publico = crudo.perfil; }
    else Sesion.perfil(crudo.perfil);
  } else {
    Perfil.publico = crudo.perfil;
  }
  const g = App.M.generado;
  $('#actualizado').textContent = (o.previo ? 'Actualizando…' : App.offline ? 'Sin conexión · ' + fmtF(g) : 'En vivo · ' + fmtHora(g.getHours() * 60 + g.getMinutes()));
  $('#actualizado').title = 'Datos leídos de la planilla el ' + fmtF(g) + ' ' + fmtHora(g.getHours() * 60 + g.getMinutes()) + '. Se actualizan solos cuando hay cambios.';
  $('#actualizado').classList.toggle('vivo', !o.previo && !App.offline);
  Reloj.tic();
  const nq = App.M.calidad.length;
  $('#btnCalidad').classList.toggle('alerta', nq > 0);
  $('#btnCalidad').dataset.n = nq || '';
  construirNav();
  if (habia && ocupado()) {
    if (App.vista === 'trabajo') VTrabajo.listas();
    else if (!['admin', 'ordenes'].includes(App.vista)) refrescarTodo();
    return;
  }
  BarraFiltros.render();
  irA(habia ? App.vista : rutaActual());
}

async function cargar(forzar, silencioso) {
  cargando(true);
  $('#btnRefrescar').classList.add('girando');
  let t1 = 0;
  let t2 = 0;
  if (!App.M && !forzar) {
    const snap = Instantanea.leer();
    if (snap && snap.crudo) {
      try {
        aplicarDatos(snap.crudo, { previo: true });
        Cargador.ocultar();
        silencioso = true;
      } catch (e) {
        App.M = null;
      }
    }
  }
  if (!silencioso && !App.M) {
    Cargador.mostrar(Sesion.datos ? 'Validando sesión…' : 'Conectando…');
    t1 = setTimeout(() => Cargador.paso('Leyendo la planilla Taller CMP…', 38), 450);
    t2 = setTimeout(() => Cargador.paso('Descargando órdenes y registros…', 58), 1600);
  }
  try {
    let crudo;
    let local = null;
    const fresco = window.DatosFrescos;
    window.DatosFrescos = null;
    if (forzar && fresco && Date.now() - fresco.t < 10000) {
      crudo = fresco.crudo;
      Instantanea.guardar(crudo);
    } else {
      try {
        crudo = await api('datos', { forzar: !!forzar });
        Instantanea.guardar(crudo);
      } catch (e) {
        local = e.auth !== false ? Instantanea.leer() : null;
        if (!local) throw e;
        crudo = local.crudo;
      }
    }
    App.offline = !!local;
    document.body.classList.toggle('datos-locales', !!local);
    clearTimeout(t1);
    clearTimeout(t2);
    if (!App.M) {
      Cargador.paso('Procesando órdenes de trabajo…', 76);
      await new Promise(r => setTimeout(r, 30));
    }
    aplicarDatos(crudo, {});
    Cargador.ocultar();
    if (App.offline && !silencioso) toast('Sin conexión: mostrando la última copia guardada. Lo que registres se envía al volver la señal.', 'warn', 6000);
    else if (forzar && !silencioso) toast('Datos actualizados', 'ok', 2000);
    if (Sesion.p && Sesion.p.cambiarClave && !App.offline) modalClave(true);
    Cola.indicador();
    if (!App.offline) Cola.procesar();
  } catch (e) {
    clearTimeout(t1);
    clearTimeout(t2);
    Cargador.ocultar();
    if (e.auth === false) { salir(e.message); return; }
    if (App.M) {
      toast(e.message, 'bad', 7000);
      const g = App.M.generado;
      $('#actualizado').textContent = 'Sin actualizar · ' + fmtHora(g.getHours() * 60 + g.getMinutes());
      $('#actualizado').classList.remove('vivo');
      return;
    }
    $('#app').innerHTML = '<section class="card error-c" style="--i:0"><h2>No se pudieron cargar los datos</h2><p>' + esc(e.message) + '</p><button class="btn pri" id="reintentar">' + ICON.refrescar + 'Reintentar</button></section>';
    $('#reintentar').onclick = () => cargar(true);
  } finally {
    cargando(false);
    $('#btnRefrescar').classList.remove('girando');
  }
}

function modalClave(obligatorio) {
  const p = Modal.abrir('<h2>' + (obligatorio ? 'Elegí tu clave' : 'Cambiar clave') + '</h2>' +
    '<p class="muted">' + (obligatorio ? 'Tu clave actual es temporal. Definí una propia para seguir.' : 'Al cambiarla se cierran tus otras sesiones.') + '</p>' +
    '<form id="fClave2" class="form" novalidate><label class="campo-f ancho"><span>Clave actual</span><input id="cActual" type="password" autocomplete="current-password" required></label>' +
    '<label class="campo-f ancho"><span>Clave nueva</span><input id="cNueva" type="password" autocomplete="new-password" required minlength="4"><small class="muted">' + (['admin', 'encargado'].includes(Sesion.p.rol) ? 'Mínimo 8 caracteres.' : 'Mínimo 4 caracteres.') + '</small></label>' +
    '<label class="campo-f ancho"><span>Repetir clave nueva</span><input id="cRep" type="password" autocomplete="new-password" required></label>' +
    '<div class="acciones ancho">' + (obligatorio ? '<button type="button" class="btn ghost" id="cSalir">Salir</button>' : '') + '<button class="btn pri" id="cGuardar">Guardar clave</button></div></form>', obligatorio ? 'bloqueado' : '');
  if (obligatorio) {
    $$('[data-cerrar]', $('#modal')).forEach(b => { b.onclick = null; });
    $('.cerrar', p).remove();
    $('#cSalir', p).onclick = () => salir();
  }
  $('#fClave2', p).onsubmit = async e => {
    e.preventDefault();
    if ($('#cNueva', p).value !== $('#cRep', p).value) { toast('Las claves nuevas no coinciden', 'warn'); return; }
    const b = $('#cGuardar', p);
    b.disabled = true;
    b.classList.add('cargando');
    try {
      const r = await api('cambiarClave', { actual: $('#cActual', p).value, nueva: $('#cNueva', p).value });
      Sesion.guardar(r);
      Modal.cerrar();
      toast('Clave actualizada', 'ok', 3000);
    } catch (er) {
      if (er.auth === false) return salir(er.message);
      toast(er.message, 'bad', 6000);
    } finally {
      b.disabled = false;
      b.classList.remove('cargando');
    }
  };
}

function menuUsuario() {
  const m = $('#menuUsu');
  if (m.classList.contains('on')) { m.classList.remove('on'); return; }
  const p = Sesion.p;
  m.innerHTML = '<div class="mu-h"><b>' + esc(p.nombre) + '</b><small>' + esc(p.usuario) + ' · ' + esc(p.rolNombre) + '</small>' + (p.operario ? '<small>Operario: ' + esc(p.operario) + '</small>' : '') + '</div>' +
    '<button id="muClave">' + ICON.llave + 'Cambiar clave</button><button id="muSalir">' + ICON.salir + 'Cerrar sesión</button>';
  m.classList.add('on');
  $('#muClave').onclick = () => { m.classList.remove('on'); modalClave(false); };
  $('#muSalir').onclick = () => { m.classList.remove('on'); salir(); };
}

document.addEventListener('DOMContentLoaded', () => {
  Tema.icono();
  $('#btnRefrescar').innerHTML = ICON.refrescar;
  $('#btnCalidad').innerHTML = ICON.calidad;
  $('#btnInforme').innerHTML = ICON.informe + '<span>Informe</span>';
  $('#btnTema').onclick = () => Tema.ciclar();
  $('#btnRefrescar').onclick = () => cargar(true);
  $('#btnCalidad').onclick = () => { if (App.M) mostrarCalidad(); };
  $('#btnInforme').onclick = () => { if (App.M && puede('informe.generar')) Informes.abrir(); };
  $('#btnUsuario').onclick = e => { e.stopPropagation(); menuUsuario(); };
  $('#btnIngresar').onclick = () => modalLogin();
  $('#btnCola').onclick = () => Cola.modal();
  Cola.iniciar();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(e => console.warn('Sin modo offline:', e.message));
  document.addEventListener('click', e => { const m = $('#menuUsu'); if (m.classList.contains('on') && !m.contains(e.target)) m.classList.remove('on'); });
  Filtros.cargar();

  window.addEventListener('beforeunload', e => { if (Catalogos.pend && Catalogos.pend.size) { e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('hashchange', () => { if (App.M) irA(rutaActual()); });
  document.addEventListener('filtros', () => { if (App.M) refrescarTodo(); });
  document.addEventListener('tema', () => { if (App.M) { BarraFiltros.render(); irA(App.vista); } });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (Tema.modo() === 'auto') document.dispatchEvent(new CustomEvent('tema')); });
  let rz = 0;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { moverPillNav(); BarraFiltros.pildoras(); if (App.vista === 'registros') VRegistros.pildora(); if (App.vista === 'resumen' && VResumen._cajas && $('#cajas')) { $('#cajas').innerHTML = Visual.cajas(VResumen._cajas, Graficos.T(), $('#cajas').clientWidth); Visual.enlazarCajas($('#cajas')); } }, 120); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('.modal-panel.bloqueado')) { Drawer.cerrar(); Modal.cerrar(); $('#menuUsu').classList.remove('on'); } });
  document.addEventListener('scroll', () => Tip.ocultar(), { passive: true });

  if (!window.Chart) toast('No se pudo cargar la librería de gráficos', 'bad', 8000);
  Sesion.cargar();
  history.replaceState(null, '', '#/resumen');
  Reloj.iniciar();
  cargar(false);
  Vivo.iniciar();
});
