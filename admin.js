'use strict';

const VAdmin = {
  tab: 'usuarios',
  info: null,
  montar() {
    const tabs = [];
    if (puede('admin.usuarios')) tabs.push(['usuarios', 'Usuarios'], ['roles', 'Roles y permisos']);
    if (puede('catalogo.editar')) tabs.push(['catalogos', 'Catálogos']);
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
      if (this.tab === 'catalogos') return Catalogos.render();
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
    const nombres = { preOT: 'Pre-OT cargada', generarOT: 'OT generada', editarOT: 'OT editada', equipoCrear: 'Equipo agregado', equipoEditar: 'Equipo editado', equipoEliminar: 'Equipo eliminado', maquinaCrear: 'Máquina agregada', maquinaRenombrar: 'Máquina renombrada', maquinaEliminar: 'Máquina eliminada', operarioCrear: 'Operario agregado', operarioRenombrar: 'Operario renombrado', competencia: 'Competencia', motivoCrear: 'Motivo agregado', motivoEditar: 'Motivo editado', motivoEliminar: 'Motivo eliminado', listaEditar: 'Lista editada', repararReferencia: 'Reparación de OT', login: 'Ingreso', avance: 'Registro de avance', cerrarOT: 'Cierre de OT', crearOT: 'Nueva OT', usuarioCrear: 'Usuario creado', usuarioEditar: 'Usuario editado', rolEditar: 'Rol editado', cambiarClave: 'Cambio de clave', informeCorreo: 'Informe enviado' };
    $('#admCuerpo').innerHTML = lista.length ? '<div class="tb-cuerpo"><table class="tabla"><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>' +
      lista.map((a, i) => { const d = new Date(a.fecha); return '<tr style="--i:' + Math.min(i, 30) + '"><td class="nw num">' + (isNaN(d) ? esc(a.fecha) : fmtFC(d) + ' ' + fmtHora(d.getHours() * 60 + d.getMinutes())) + '</td><td>' + esc(a.usuario) + '</td><td>' + esc(nombres[a.accion] || a.accion) + '</td><td class="desc">' + esc(a.detalle) + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="muted">Últimas 300 acciones.</p>' : vacio('Sin movimientos registrados');
  }
};

const Catalogos = {
  render() {
    const M = App.M;
    const T = Graficos.T();
    const comp = M.competencias;
    const usoMaq = Datos.sumaPor(M.registros, 'maquina');
    const usoOp = Datos.sumaPor(M.registros, 'operario');
    const usoMot = Datos.sumaPor(M.registros, r => r.motivo);
    $('#admAcc').innerHTML = '';
    const fila = (nombre, uso, extra, tipo) => '<div class="cat-fila" data-n="' + esc(nombre) + '" data-t="' + tipo + '"><span class="cat-n">' + esc(nombre) + '</span>' + (extra || '') + '<small class="faint num">' + fmt0(uso || 0) + ' reg.</small><button class="btn ghost sm" data-ren>Renombrar</button>' + (tipo !== 'operario' ? '<button class="btn ghost sm peligro-t" data-del' + (uso ? ' disabled title="Tiene registros: solo se puede renombrar"' : '') + '>Eliminar</button>' : '') + '</div>';
    const alta = (id, ph, extra) => '<form class="cat-alta" id="' + id + '"><input placeholder="' + ph + '" maxlength="60" required>' + (extra || '') + '<button class="btn pri sm">' + ICON.mas + 'Agregar</button></form>';
    const tipoSel = (v, attr) => '<select ' + (attr || '') + '>' + M.tiposMotivo.map(t => '<option' + (t === v ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>';
    $('#admCuerpo').innerHTML =
      '<p class="muted">Los cambios se guardan en la planilla. Si renombrás algo, también se actualiza todo el historial (registros, OT y usuarios vinculados).</p>' +
      '<section class="cat-bloque"><h4>Competencias por operario y máquina</h4><p class="muted">0 = no la usa · 5 = experto. Cambiá un valor y se guarda solo.</p><div class="heat-wrap"><table class="tabla matriz comp"><thead><tr><th>Operario</th>' + comp.maquinas.map(m => '<th class="c">' + esc(m) + '</th>').join('') + '</tr></thead><tbody>' +
        comp.operarios.map(o => '<tr><td><b>' + esc(o.nombre) + '</b></td>' + comp.maquinas.map(m => { const n = Math.round(o.niveles[m] || 0); return '<td class="c"><select class="nivel" data-op="' + esc(o.nombre) + '" data-m="' + esc(m) + '" style="background:' + (n ? T.seq[n] : 'transparent') + ';color:' + T.seqTx[n] + '">' + [0, 1, 2, 3, 4, 5].map(k => '<option' + (k === n ? ' selected' : '') + '>' + k + '</option>').join('') + '</select></td>'; }).join('') + '</tr>').join('') +
      '</tbody></table></div></section>' +
      '<div class="grid g2 cat-grid">' +
        '<section class="cat-bloque"><h4>Máquinas del taller</h4>' + alta('fMaq', 'Nueva máquina') + '<div class="cat-lista">' + comp.maquinas.map(m => fila(m, usoMaq.get(m), '', 'maquina')).join('') + '</div></section>' +
        '<section class="cat-bloque"><h4>Operarios</h4>' + alta('fOp', 'Apellido del operario') + '<div class="cat-lista">' + comp.operarios.map(o => fila(o.nombre, usoOp.get(o.nombre), '', 'operario')).join('') + '</div></section>' +
        '<section class="cat-bloque"><h4>Motivos de parada</h4>' + alta('fMot', 'Nuevo motivo', tipoSel('Incidencia', 'id="fMotTipo"')) + '<div class="cat-lista">' + M.form.motivos.map(m => fila(m.motivo, usoMot.get(m.motivo), tipoSel(m.tipo, 'class="mot-tipo"'), 'motivo')).join('') + '</div></section>' +
        '<section class="cat-bloque"><h4>Listas desplegables</h4>' + ['Sector', 'Lugar', 'Equipo de Trabajo', 'Pieza'].map(l => '<div class="lst" data-l="' + l + '"><h5>' + l + '</h5><div class="lst-chips">' + (M.catalogos[l] || []).map(v => '<span class="lst-c" data-v="' + esc(v) + '">' + esc(v) + '<button type="button" aria-label="Quitar">' + ICON.cerrar + '</button></span>').join('') + '</div><form class="cat-alta"><input placeholder="Agregar a ' + l.toLowerCase() + '" maxlength="60" required><button class="btn sm">' + ICON.mas + '</button></form><button class="btn pri sm lst-g" hidden>Guardar ' + l.toLowerCase() + '</button></div>').join('') + '</section>' +
      '</div>' +
      '<section class="cat-bloque"><h4>Mantenimiento de máquinas-herramienta</h4><p class="muted">Horas de uso entre mantenimientos y fecha del último. El velocímetro de «Equipo y máquinas» cuenta las horas registradas desde esa fecha.</p><div class="mt-conf">' +
        comp.maquinas.filter(m => Datos.clave(m) !== 'ninguna').map(m => {
          const c = M.mantenimiento.find(x => x.maquina === m) || {};
          const ico = Visual.iconoDe(m, c.icono);
          return '<form class="mtc" data-m="' + esc(m) + '"><span class="mant-ico">' + Visual.icono(ico) + '</span><b>' + esc(m) + '</b>' +
            '<label><span>Ícono</span><select name="icono">' + Object.keys(Visual.ICONOS).map(k => '<option value="' + k + '"' + (k === ico ? ' selected' : '') + '>' + k + '</option>').join('') + '</select></label>' +
            '<label><span>Horas límite</span><input name="limite" type="number" min="1" step="1" value="' + (c.limite || '') + '" placeholder="ej. 500"></label>' +
            '<label><span>Último mant.</span><input name="ultimo" type="date" value="' + (c.ultimo ? isoDia(c.ultimo) : '') + '" max="' + isoDia(hoy0()) + '"></label>' +
            '<button type="button" class="btn sm" data-hoy title="Registrar que se hizo el mantenimiento hoy">Hecho hoy</button><button class="btn pri sm">Guardar</button></form>';
        }).join('') + '</div></section>' +
      '<section class="cat-bloque cat-equipos"><h4>Máquinas / equipos de planta por sector</h4><p class="muted">Base validada que alimenta el autocompletado de las OT. Se revisa la ortografía antes de agregar.</p>' +
        '<form class="cat-alta" id="fEqu"><input id="fEquN" placeholder="Nombre del equipo" maxlength="80" required><select id="fEquS"><option value="">Sector…</option>' + (M.catalogos.Sector || []).map(x => '<option>' + esc(x) + '</option>').join('') + '</select><button class="btn pri sm">' + ICON.mas + 'Agregar</button></form><div class="combo-a" id="fEquA"></div>' +
        '<div class="eq-grupos">' + Array.from(new Set(M.equipos.map(e => e.sector))).sort((a, b) => a.localeCompare(b, 'es')).map(sec => {
          const eqs = M.equipos.filter(e => e.sector === sec);
          return '<div class="eq-g"><h5>' + esc(sec || 'Sin sector') + ' <small class="faint">' + eqs.length + '</small></h5>' + eqs.map(e => {
            const usos = M.ots.filter(o => o.equipo === e.equipo).length;
            return '<div class="cat-fila" data-eq="' + esc(e.equipo) + '" data-sec="' + esc(e.sector) + '"><span class="cat-n">' + esc(e.equipo) + '</span><small class="faint num">' + usos + ' OT</small><button class="btn ghost sm" data-eren>Editar</button><button class="btn ghost sm peligro-t" data-edel' + (usos && M.equipos.filter(z => z.equipo === e.equipo).length < 2 ? ' disabled title="Figura en OT: solo se puede renombrar"' : '') + '>Eliminar</button></div>';
          }).join('') + '</div>';
        }).join('') + '</div></section>';
    this.enlazar();
  },
  async enviar(accion, datos, msg, btn) {
    if (btn) { btn.disabled = true; btn.classList.add('cargando'); }
    try {
      await api(accion, datos);
      toast(msg, 'ok', 3000);
      await cargar(true, true);
      return true;
    } catch (e) {
      if (e.auth === false) { salir(e.message); return false; }
      toast(e.message, 'bad', 7000);
      return false;
    } finally {
      if (btn) { btn.disabled = false; btn.classList.remove('cargando'); }
    }
  },
  renombrar(tipo, nombre, extra) {
    const t = { maquina: 'máquina', operario: 'operario', motivo: 'motivo' }[tipo];
    const p = Modal.abrir('<h2>Renombrar ' + t + '</h2><p class="muted">«' + esc(nombre) + '» se va a reemplazar también en todo el historial.</p><form id="fRen" class="form"><label class="campo-f ancho"><span>Nuevo nombre</span><input id="rNom" value="' + esc(nombre) + '" maxlength="80" required></label><div class="acciones ancho"><button class="btn pri" id="rOk">Renombrar</button></div></form>');
    $('#rNom', p).select();
    $('#fRen', p).onsubmit = async e => {
      e.preventDefault();
      const nuevo = $('#rNom', p).value.trim();
      if (!nuevo || nuevo === nombre) { Modal.cerrar(); return; }
      const acc = { maquina: 'maquinaGuardar', operario: 'operarioGuardar', motivo: 'motivoGuardar' }[tipo];
      const d = tipo === 'motivo' ? { motivo: nuevo, anterior: nombre, tipo: extra } : { nombre: nuevo, anterior: nombre };
      if (await this.enviar(acc, d, 'Renombrado a «' + nuevo + '»', $('#rOk', p))) Modal.cerrar();
    };
  },
  editarEquipo(eq, sec) {
    const M = App.M;
    const p = Modal.abrir('<h2>Editar equipo</h2><p class="muted">Si cambiás el nombre, se actualiza en todas las OT.</p><form id="fEqE" class="form"><label class="campo-f ancho"><span>Nombre</span><input id="eqN" value="' + esc(eq) + '" maxlength="80" required></label><label class="campo-f ancho"><span>Sector</span><select id="eqS">' + (M.catalogos.Sector || []).map(x => '<option' + (x === sec ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></label><div class="acciones ancho"><button class="btn pri" id="eqOk">Guardar</button></div></form>');
    $('#fEqE', p).onsubmit = async e => {
      e.preventDefault();
      if (await this.enviar('equipoGuardar', { equipo: Combo.prolijo($('#eqN', p).value), sector: $('#eqS', p).value, anterior: eq, sectorAnterior: sec }, 'Equipo actualizado', $('#eqOk', p))) Modal.cerrar();
    };
  },
  enlazar() {
    const M = App.M;
    $$('.mtc').forEach(f => {
      const m = f.dataset.m;
      f.elements.icono.onchange = () => { $('.mant-ico', f).innerHTML = Visual.icono(f.elements.icono.value); };
      f.onsubmit = e => { e.preventDefault(); this.enviar('mantGuardar', { maquina: m, horasLimite: f.elements.limite.value, ultimoMant: f.elements.ultimo.value, icono: f.elements.icono.value }, 'Mantenimiento de «' + m + '» guardado', $('button.pri', f)); };
      $('[data-hoy]', f).onclick = () => this.enviar('mantGuardar', { maquina: m, registrarHoy: true }, '«' + m + '»: mantenimiento registrado hoy, el contador vuelve a cero', $('[data-hoy]', f));
    });
    const fe = $('#fEqu');
    if (fe) {
      const avisar = () => {
        const v = Combo.prolijo($('#fEquN').value);
        const sim = v ? Combo.parecido(v, M.equipos.map(x => x.equipo)) : '';
        const ex = M.equipos.find(x => Datos.clave(x.equipo) === Datos.clave(v));
        $('#fEquA').className = 'combo-a' + (sim ? ' warn' : ex ? ' nuevo' : '');
        $('#fEquA').innerHTML = sim ? '¿Quisiste decir «' + esc(sim) + '»? Revisá antes de agregar.' : ex ? '«' + esc(ex.equipo) + '» ya existe en ' + esc(ex.sector) + (ex.sector !== $('#fEquS').value ? '; se agregará también en este sector.' : '.') : '';
      };
      $('#fEquN').oninput = avisar;
      $('#fEquS').onchange = avisar;
      fe.onsubmit = async e => {
        e.preventDefault();
        const v = Combo.prolijo($('#fEquN').value);
        if (!$('#fEquS').value) { toast('Elegí el sector', 'warn'); return; }
        const sim = Combo.parecido(v, M.equipos.map(x => x.equipo));
        const confirmado = !!(sim && fe.dataset.ok === v);
        if (sim && !confirmado) { fe.dataset.ok = v; toast('Parecido a «' + sim + '». Si es otro equipo, tocá Agregar de nuevo.', 'warn', 6000); return; }
        await this.enviar('equipoGuardar', { equipo: v, sector: $('#fEquS').value, confirmado: confirmado }, 'Equipo agregado', $('button', fe));
      };
    }
    $$('.cat-fila[data-eq]').forEach(f => {
      $('[data-eren]', f).onclick = () => this.editarEquipo(f.dataset.eq, f.dataset.sec);
      const del = $('[data-edel]', f);
      del.onclick = () => {
        if (!del.dataset.ok) { del.dataset.ok = '1'; del.textContent = '¿Seguro?'; del.classList.add('peligro'); return; }
        this.enviar('equipoEliminar', { equipo: f.dataset.eq, sector: f.dataset.sec }, '«' + f.dataset.eq + '» eliminado', del);
      };
    });
    $$('.nivel').forEach(s => s.onchange = async () => {
      s.disabled = true;
      const ok = await this.enviar('competenciaGuardar', { operario: s.dataset.op, maquina: s.dataset.m, nivel: Number(s.value) }, s.dataset.op + ' · ' + s.dataset.m + ' = ' + s.value);
      if (!ok) s.disabled = false;
    });
    $('#fMaq').onsubmit = e => { e.preventDefault(); this.enviar('maquinaGuardar', { nombre: $('input', e.target).value.trim() }, 'Máquina agregada', $('button', e.target)); };
    $('#fOp').onsubmit = e => { e.preventDefault(); this.enviar('operarioGuardar', { nombre: $('input', e.target).value.trim() }, 'Operario agregado. Cargá sus competencias en la matriz.', $('button', e.target)); };
    $('#fMot').onsubmit = e => { e.preventDefault(); this.enviar('motivoGuardar', { motivo: $('input', e.target).value.trim(), tipo: $('#fMotTipo').value }, 'Motivo agregado', $('button', e.target)); };
    $$('.cat-fila[data-n]').forEach(f => {
      const n = f.dataset.n;
      const t = f.dataset.t;
      const sel = $('.mot-tipo', f);
      $('[data-ren]', f).onclick = () => this.renombrar(t, n, sel ? sel.value : '');
      const del = $('[data-del]', f);
      if (del) del.onclick = () => {
        if (!del.dataset.ok) { del.dataset.ok = '1'; del.textContent = '¿Seguro?'; del.classList.add('peligro'); return; }
        this.enviar(t === 'maquina' ? 'maquinaEliminar' : 'motivoEliminar', t === 'maquina' ? { nombre: n } : { motivo: n }, '«' + n + '» eliminado', del);
      };
      if (sel) sel.onchange = () => this.enviar('motivoGuardar', { motivo: n, anterior: n, tipo: sel.value }, 'Tipo actualizado');
    });
    $$('.lst').forEach(box => {
      const marcar = () => { $('.lst-g', box).hidden = false; };
      $$('.lst-c button', box).forEach(b => b.onclick = () => { b.parentNode.remove(); marcar(); });
      $('form', box).onsubmit = e => {
        e.preventDefault();
        const inp = $('input', e.target);
        const v = inp.value.trim();
        if (!v || $$('.lst-c', box).some(c => Datos.clave(c.dataset.v) === Datos.clave(v))) { inp.value = ''; return; }
        const c = document.createElement('span');
        c.className = 'lst-c nuevo';
        c.dataset.v = v;
        c.innerHTML = esc(v) + '<button type="button" aria-label="Quitar">' + ICON.cerrar + '</button>';
        $('button', c).onclick = () => { c.remove(); marcar(); };
        $('.lst-chips', box).appendChild(c);
        inp.value = '';
        marcar();
      };
      $('.lst-g', box).onclick = () => this.enviar('listaGuardar', { lista: box.dataset.l, valores: $$('.lst-c', box).map(c => c.dataset.v) }, 'Lista «' + box.dataset.l + '» guardada', $('.lst-g', box));
    });
  }
};
