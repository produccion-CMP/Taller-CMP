'use strict';

const VAdmin = {
  tab: 'usuarios',
  info: null,
  montar() {
    const tabs = [];
    if (puede('admin.usuarios')) tabs.push(['usuarios', 'Usuarios'], ['roles', 'Roles y permisos']);
    if (puede('admin.auditoria')) tabs.push(['auditoria', 'Auditoría']);
    if (!tabs.some(t => t[0] === this.tab)) this.tab = tabs[0][0];
    $('#app').innerHTML = '<section class="card" style="--i:0"><div class="adm-h"><div class="tabs" id="tabsAdm"><span class="seg-pill"></span>' +
      tabs.map(([k, t]) => '<button data-t="' + k + '" class="' + (this.tab === k ? 'on' : '') + '">' + t + '</button>').join('') +
      '</div><span id="admAcc"></span></div><div id="admCuerpo"><div class="esqueleto"><i></i><i></i><i></i><i></i></div></div></section>';
    $$('#tabsAdm button').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.montar(); this.actualizar(); });
    requestAnimationFrame(() => {
      const on = $('#tabsAdm button.on');
      const p = $('#tabsAdm .seg-pill');
      if (on) { p.style.left = on.offsetLeft + 'px'; p.style.width = on.offsetWidth + 'px'; }
    });
  },
  async actualizar() {
    try {
      if (this.tab === 'auditoria') return this.auditoria(await api('auditoria'));
      if (!this.info) this.info = await api('usuariosListar');
      this.tab === 'usuarios' ? this.usuarios() : this.roles();
    } catch (e) {
      if (e.auth === false) return salir(e.message);
      $('#admCuerpo').innerHTML = '<p class="txt-mal">' + esc(e.message) + '</p>';
    }
  },
  nombreRol(r) { const x = this.info && this.info.roles.find(y => y.rol === r); return x ? x.t : r; },
  usuarios() {
    const I = this.info;
    $('#admAcc').innerHTML = '<button class="btn pri sm" id="admNuevo">' + ICON.mas + 'Nuevo usuario</button>';
    $('#admNuevo').onclick = () => this.editar(null);
    const fh = s => { if (!s) return '—'; const d = new Date(s); return isNaN(d) ? '—' : fmtFC(d) + ' ' + fmtHora(d.getHours() * 60 + d.getMinutes()); };
    $('#admCuerpo').innerHTML = '<div class="tb-cuerpo"><table class="tabla"><thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Operario</th><th>Extras</th><th>Estado</th><th>Último acceso</th></tr></thead><tbody>' +
      I.usuarios.map((u, i) => '<tr data-u="' + esc(u.usuario) + '" style="--i:' + i + '"><td><b class="num">' + esc(u.usuario) + '</b></td><td>' + esc(u.nombre) + '</td><td><span class="rol-chip r-' + esc(u.rol) + '">' + esc(this.nombreRol(u.rol)) + '</span></td><td>' + esc(u.operario || '—') + '</td><td>' +
        (u.extras.mas.length ? '<span class="extra mas">+' + u.extras.mas.length + '</span>' : '') + (u.extras.menos.length ? '<span class="extra menos">−' + u.extras.menos.length + '</span>' : '') + '</td><td>' +
        (u.activo ? chip('Activo', Graficos.T().estado['Entregado']) : chip('Inactivo', '#8e8e93')) + (u.cambiarClave ? ' <small class="faint">clave temporal</small>' : '') + '</td><td class="nw">' + fh(u.ultimoAcceso) + '</td></tr>').join('') +
      '</tbody></table></div>';
    $$('#admCuerpo tbody tr').forEach(tr => tr.onclick = () => this.editar(I.usuarios.find(u => u.usuario === tr.dataset.u)));
  },
  editar(u) {
    const I = this.info;
    const nuevo = !u;
    const x = u || { usuario: '', nombre: '', rol: 'operario', operario: '', correo: '', activo: true, extras: { mas: [], menos: [] } };
    const grupos = {};
    I.permisos.forEach(p => { (grupos[p.g] = grupos[p.g] || []).push(p); });
    const p = Modal.abrir('<h2>' + (nuevo ? 'Nuevo usuario' : 'Editar ' + esc(x.usuario)) + '</h2>' +
      '<form id="fUsu" class="form" novalidate>' +
      '<label class="campo-f"><span>Usuario</span><input id="uUsu" value="' + esc(x.usuario) + '" ' + (nuevo ? '' : 'readonly') + ' autocomplete="off" placeholder="ej.: jgonzalez" maxlength="30"></label>' +
      '<label class="campo-f"><span>Nombre</span><input id="uNom" value="' + esc(x.nombre) + '" maxlength="80"></label>' +
      '<label class="campo-f"><span>Rol</span><select id="uRol">' + I.roles.map(r => '<option value="' + r.rol + '"' + (r.rol === x.rol ? ' selected' : '') + '>' + esc(r.t) + '</option>').join('') + '</select></label>' +
      '<label class="campo-f"><span>Operario vinculado</span><select id="uOper"><option value="">Ninguno</option>' + I.operarios.map(o => '<option' + (o === x.operario ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select></label>' +
      '<label class="campo-f"><span>Correo (opcional)</span><input id="uCor" type="email" value="' + esc(x.correo) + '" maxlength="120"></label>' +
      '<label class="campo-f"><span>' + (nuevo ? 'Clave temporal' : 'Reiniciar clave (opcional)') + '</span><div class="horas"><input id="uClave" autocomplete="new-password" maxlength="64" placeholder="' + (nuevo ? 'Obligatoria' : 'Dejar vacío para no cambiar') + '"><button type="button" class="btn sm" id="uGen">Generar</button></div><small class="muted">El usuario deberá cambiarla al ingresar.</small></label>' +
      '<label class="chk ancho"><input type="checkbox" id="uAct"' + (x.activo ? ' checked' : '') + '><span>Usuario activo</span></label>' +
      '<div class="ancho"><div class="sec-h"><span>Permisos extra o quitados para este usuario</span></div><div id="uPerm" class="perm-lista"></div></div>' +
      '<div class="acciones ancho"><button class="btn pri" id="uGuardar">Guardar</button></div></form>', 'ancho');
    const estado = {};
    x.extras.mas.forEach(k => { estado[k] = 'mas'; });
    x.extras.menos.forEach(k => { estado[k] = 'menos'; });
    const pintar = () => {
      const rol = $('#uRol', p).value;
      const base = (I.roles.find(r => r.rol === rol) || { p: [] }).p;
      $('#uPerm', p).innerHTML = rol === 'admin' ? '<p class="muted">El administrador tiene todos los permisos.</p>' : Object.keys(grupos).map(g => '<h4>' + esc(g) + '</h4>' + grupos[g].map(pm => {
        const bloq = pm.soloRoles && !pm.soloRoles.includes(rol);
        const hereda = base.includes(pm.k);
        const e = estado[pm.k] || '';
        const efectivo = !bloq && (e === 'mas' || (hereda && e !== 'menos'));
        return '<div class="perm' + (bloq ? ' bloq' : '') + '"><span class="perm-ico ' + (efectivo ? 'si' : 'no') + '">' + (efectivo ? ICON.ok : '') + '</span><span class="perm-t">' + esc(pm.t) + (bloq ? '<small>Solo ' + pm.soloRoles.map(r => this.nombreRol(r)).join(' / ') + '</small>' : '<small>' + (hereda ? 'Incluido en el rol' : 'No incluido en el rol') + '</small>') + '</span>' +
          (bloq ? '' : '<span class="tri" data-k="' + pm.k + '"><button type="button" data-e=""' + (e === '' ? ' class="on"' : '') + '>Rol</button><button type="button" data-e="mas"' + (e === 'mas' ? ' class="on"' : '') + '>+ Dar</button><button type="button" data-e="menos"' + (e === 'menos' ? ' class="on"' : '') + '>− Quitar</button></span>') + '</div>';
      }).join('')).join('');
      $$('.tri button', p).forEach(b => b.onclick = () => { const k = b.parentNode.dataset.k; if (b.dataset.e) estado[k] = b.dataset.e; else delete estado[k]; pintar(); });
    };
    pintar();
    $('#uRol', p).onchange = pintar;
    $('#uGen', p).onclick = () => {
      const a = new Uint32Array(2);
      crypto.getRandomValues(a);
      $('#uClave', p).value = (a[0].toString(36) + a[1].toString(36)).slice(0, 10);
    };
    $('#fUsu', p).onsubmit = async e => {
      e.preventDefault();
      const d = {
        usuario: $('#uUsu', p).value.trim().toLowerCase(), nombre: $('#uNom', p).value.trim(), rol: $('#uRol', p).value,
        operario: $('#uOper', p).value, correo: $('#uCor', p).value.trim(), activo: $('#uAct', p).checked,
        extras: { mas: Object.keys(estado).filter(k => estado[k] === 'mas'), menos: Object.keys(estado).filter(k => estado[k] === 'menos') }
      };
      const clave = $('#uClave', p).value;
      if (clave) d.clave = clave;
      const btn = $('#uGuardar', p);
      btn.disabled = true;
      btn.classList.add('cargando');
      try {
        this.info = await api('usuarioGuardar', d);
        Modal.cerrar();
        toast('Usuario guardado' + (clave ? '. Pasale la clave temporal por un medio privado.' : ''), 'ok', 6000);
        this.usuarios();
      } catch (er) {
        if (er.auth === false) return salir(er.message);
        toast(er.message, 'bad', 7000);
      } finally {
        btn.disabled = false;
        btn.classList.remove('cargando');
      }
    };
  },
  roles() {
    const I = this.info;
    $('#admAcc').innerHTML = '';
    const editables = I.roles.filter(r => r.rol !== 'admin');
    const grupos = {};
    I.permisos.forEach(p => { (grupos[p.g] = grupos[p.g] || []).push(p); });
    $('#admCuerpo').innerHTML = '<p class="muted">Lo que marques acá vale para todos los usuarios de ese rol. A cada usuario le podés sumar o quitar permisos desde «Usuarios». El administrador siempre tiene todo.</p>' +
      '<div class="tb-cuerpo"><table class="tabla matriz"><thead><tr><th>Permiso</th>' + editables.map(r => '<th class="c">' + esc(r.t) + '</th>').join('') + '</tr></thead><tbody>' +
      Object.keys(grupos).map(g => '<tr class="grupo"><td colspan="' + (editables.length + 1) + '">' + esc(g) + '</td></tr>' + grupos[g].map(pm => '<tr><td>' + esc(pm.t) + '</td>' + editables.map(r => {
        const bloq = pm.soloRoles && !pm.soloRoles.includes(r.rol);
        return '<td class="c">' + (bloq ? '<span class="faint" title="No disponible para este rol">—</span>' : '<label class="sw"><input type="checkbox" data-rol="' + r.rol + '" data-k="' + pm.k + '"' + (r.p.includes(pm.k) ? ' checked' : '') + '><i></i></label>') + '</td>';
      }).join('') + '</tr>').join('')).join('') + '</tbody></table></div>';
    $$('#admCuerpo input[data-rol]').forEach(inp => inp.onchange = async () => {
      const rol = inp.dataset.rol;
      const permisos = $$('#admCuerpo input[data-rol="' + rol + '"]:checked').map(x => x.dataset.k);
      inp.disabled = true;
      try {
        this.info = await api('rolGuardar', { rol, permisos });
        toast('Permisos de «' + this.nombreRol(rol) + '» actualizados', 'ok', 2500);
      } catch (e) {
        if (e.auth === false) return salir(e.message);
        inp.checked = !inp.checked;
        toast(e.message, 'bad', 6000);
      } finally {
        inp.disabled = false;
      }
    });
  },
  auditoria(lista) {
    $('#admAcc').innerHTML = '';
    const nombres = { login: 'Ingreso', avance: 'Registro de avance', cerrarOT: 'Cierre de OT', crearOT: 'Nueva OT', usuarioCrear: 'Usuario creado', usuarioEditar: 'Usuario editado', rolEditar: 'Rol editado', cambiarClave: 'Cambio de clave', informeCorreo: 'Informe enviado' };
    $('#admCuerpo').innerHTML = lista.length ? '<div class="tb-cuerpo"><table class="tabla"><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>' +
      lista.map((a, i) => { const d = new Date(a.fecha); return '<tr style="--i:' + Math.min(i, 30) + '"><td class="nw num">' + (isNaN(d) ? esc(a.fecha) : fmtFC(d) + ' ' + fmtHora(d.getHours() * 60 + d.getMinutes())) + '</td><td>' + esc(a.usuario) + '</td><td>' + esc(nombres[a.accion] || a.accion) + '</td><td class="desc">' + esc(a.detalle) + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="muted">Últimas 300 acciones.</p>' : vacio('Sin movimientos registrados');
  }
};
