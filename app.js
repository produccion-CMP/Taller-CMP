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

async function cargar(forzar, silencioso) {
  cargando(true);
  $('#btnRefrescar').classList.add('girando');
  let t1 = 0;
  let t2 = 0;
  if (!silencioso && !App.M) {
    Cargador.mostrar(Sesion.datos ? 'Validando sesión…' : 'Conectando…');
    t1 = setTimeout(() => Cargador.paso('Leyendo la planilla Taller CMP…', 38), 450);
    t2 = setTimeout(() => Cargador.paso('Descargando órdenes y registros…', 58), 1600);
  }
  try {
    let crudo;
    let local = null;
    try {
      crudo = await api('datos', { forzar: !!forzar });
      Instantanea.guardar(crudo);
    } catch (e) {
      local = e.auth !== false ? Instantanea.leer() : null;
      if (!local) throw e;
      crudo = local.crudo;
    }
    App.offline = !!local;
    document.body.classList.toggle('datos-locales', !!local);
    clearTimeout(t1);
    clearTimeout(t2);
    Cargador.paso('Procesando órdenes de trabajo…', 76);
    await new Promise(r => setTimeout(r, 30));
    App.M = Datos.normalizar(crudo);
    if (Sesion.datos) {
      if (crudo.perfil && crudo.perfil.publico) { Sesion.cerrar(); Perfil.publico = crudo.perfil; }
      else Sesion.perfil(crudo.perfil);
    } else {
      Perfil.publico = crudo.perfil;
    }
    Cargador.paso('Armando el tablero…', 92);
    const g = App.M.generado;
    $('#actualizado').textContent = (App.offline ? 'Sin conexión · datos del ' : 'Datos: ') + fmtF(g) + ' ' + fmtHora(g.getHours() * 60 + g.getMinutes());
    const nq = App.M.calidad.length;
    $('#btnCalidad').classList.toggle('alerta', nq > 0);
    $('#btnCalidad').dataset.n = nq || '';
    construirNav();
    BarraFiltros.render();
    irA(rutaActual());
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
    if (App.M) { toast(e.message, 'bad', 7000); return; }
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

  window.addEventListener('hashchange', () => { if (App.M) irA(rutaActual()); });
  document.addEventListener('filtros', () => { if (App.M) refrescarTodo(); });
  document.addEventListener('tema', () => { if (App.M) { BarraFiltros.render(); irA(App.vista); } });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (Tema.modo() === 'auto') document.dispatchEvent(new CustomEvent('tema')); });
  let rz = 0;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { moverPillNav(); BarraFiltros.pildoras(); if (App.vista === 'registros') VRegistros.pildora(); }, 120); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('.modal-panel.bloqueado')) { Drawer.cerrar(); Modal.cerrar(); $('#menuUsu').classList.remove('on'); } });
  document.addEventListener('scroll', () => Tip.ocultar(), { passive: true });

  if (!window.Chart) toast('No se pudo cargar la librería de gráficos', 'bad', 8000);
  Sesion.cargar();
  history.replaceState(null, '', '#/resumen');
  cargar(false);
});
