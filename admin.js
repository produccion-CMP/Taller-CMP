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
    $$('#tabsAdm button').forEach(b => b.onclick = () => {
      if (this.tab === 'catalogos' && b.dataset.t !== 'catalogos' && Catalogos.pend && Catalogos.pend.size) {
        if (!window.confirm('Hay ' + Catalogos.pend.size + ' cambios sin guardar. ¿Descartarlos?')) return;
        Catalogos.pend.clear();
      }
      this.tab = b.dataset.t; this.montar(); this.actualizar();
    });
    requestAnimationFrame(() => {
      const on = $('#tabsAdm button.on');
      const p = $('#tabsAdm .seg-pill');
      if (on) { p.style.left = on.offsetLeft + 'px'; p.style.width = on.offsetWidth + 'px'; p.style.top = on.offsetTop + 'px'; p.style.height = on.offsetHeight + 'px'; p.style.bottom = 'auto'; }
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
        (u.activo ? chip('Activo', Graficos.T().estado['Entregado']) : chip('Inactivo', '#8e8e93')) + (u.cambiarClave ? ' <small class="faint">clave temporal</small>' : '') + '</td><td class="nw" data-v="' + esc(u.ultimoAcceso ? String(new Date(u.ultimoAcceso).getTime() || '') : '') + '">' + fh(u.ultimoAcceso) + '</td></tr>').join('') +
      '</tbody></table></div>';
    $$('#admCuerpo tbody tr').forEach(tr => tr.onclick = () => this.editar(I.usuarios.find(u => u.usuario === tr.dataset.u)));
    OrdenUI.tablas($('#admCuerpo'));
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
    $('#admCuerpo').insertAdjacentHTML('beforeend', '<div class="cat-barra" id="rolBarra" hidden><span id="rolN"></span><button class="btn ghost sm" id="rolDesc">Descartar</button><button class="btn pri" id="rolGuardar">' + ICON.ok + 'Guardar todo</button></div>');
    const cambiados = new Set();
    const barra = () => { $('#rolBarra').hidden = !cambiados.size; $('#rolN').textContent = cambiados.size + (cambiados.size === 1 ? ' rol modificado' : ' roles modificados'); };
    $$('#admCuerpo input[data-rol]').forEach(inp => inp.onchange = () => { cambiados.add(inp.dataset.rol); inp.closest('td').classList.add('cambiado'); barra(); });
    $('#rolDesc').onclick = () => this.roles();
    $('#rolGuardar').onclick = async () => {
      const b = $('#rolGuardar');
      b.disabled = true;
      b.classList.add('cargando');
      try {
        for (const rol of cambiados) this.info = await api('rolGuardar', { rol, permisos: $$('#admCuerpo input[data-rol="' + rol + '"]:checked').map(x => x.dataset.k) });
        toast('Permisos guardados: ' + Array.from(cambiados).map(r => this.nombreRol(r)).join(', '), 'ok', 3000);
        this.roles();
      } catch (e) {
        if (e.auth === false) return salir(e.message);
        toast(e.message, 'bad', 6000);
        b.disabled = false;
        b.classList.remove('cargando');
      }
    };
  },
  auditoria(lista) {
    $('#admAcc').innerHTML = '';
    const nombres = { preOT: 'Pre-OT cargada', generarOT: 'OT generada', editarOT: 'OT editada', equipoCrear: 'Equipo agregado', equipoEditar: 'Equipo editado', equipoEliminar: 'Equipo eliminado', maquinaCrear: 'Máquina agregada', maquinaRenombrar: 'Máquina renombrada', maquinaEliminar: 'Máquina eliminada', operarioCrear: 'Operario agregado', operarioRenombrar: 'Operario renombrado', competencia: 'Competencia', motivoCrear: 'Motivo agregado', motivoEditar: 'Motivo editado', motivoEliminar: 'Motivo eliminado', listaEditar: 'Lista editada', repararReferencia: 'Reparación de OT', login: 'Ingreso', avance: 'Registro de avance', cerrarOT: 'Cierre de OT', crearOT: 'Nueva OT', usuarioCrear: 'Usuario creado', usuarioEditar: 'Usuario editado', rolEditar: 'Rol editado', cambiarClave: 'Cambio de clave', informeCorreo: 'Informe enviado', reasignarOT: 'OT reasignada', mantRealizado: 'Mantenimiento hecho', mantEditar: 'Mantenimiento editado', listaAgregar: 'Valor agregado a lista', sectorAsociar: 'Sector asociado', tareaCrear: 'Tarea agregada', tareaEditar: 'Tarea editada', tareaEliminar: 'Tarea eliminada', pasosOT: 'Pasos de OT' };
    $('#admCuerpo').innerHTML = lista.length ? '<div class="tb-cuerpo"><table class="tabla" data-orden-ini="0" data-orden-dir="-1"><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>' +
      lista.map((a, i) => { const d = new Date(a.fecha); return '<tr style="--i:' + Math.min(i, 30) + '"><td class="nw num" data-v="' + (isNaN(d) ? '' : d.toISOString()) + '">' + (isNaN(d) ? esc(a.fecha) : fmtFC(d) + ' ' + fmtHora(d.getHours() * 60 + d.getMinutes())) + '</td><td>' + esc(a.usuario) + '</td><td>' + esc(nombres[a.accion] || a.accion) + '</td><td class="desc">' + esc(a.detalle) + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="muted">Últimas 300 acciones.</p>' : vacio('Sin movimientos registrados');
    OrdenUI.tablas($('#admCuerpo'));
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
    const compSel = (v, attr) => '<select ' + (attr || '') + ' title="Cómo se computa el tiempo perdido">' + Datos.COMPUTOS.map(t => '<option' + (t === v ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>';
    this.pend = new Map();
    $('#admCuerpo').innerHTML =
      '<p class="muted">Los cambios de valores (competencias, tipos, cómputos, mantenimiento, sectores, tareas, materiales y listas) se acumulan y se guardan juntos con «Guardar todo». Altas, renombres y eliminaciones se aplican al momento.</p>' +
      '<section class="cat-bloque"><h4>Competencias por operario y máquina</h4><p class="muted">0 = no la usa · 5 = experto.</p><div class="heat-wrap"><table class="tabla matriz comp"><thead><tr><th>Operario</th>' + comp.maquinas.map(m => '<th class="c">' + esc(m) + '</th>').join('') + '</tr></thead><tbody>' +
        comp.operarios.map(o => '<tr><td><b>' + esc(o.nombre) + '</b></td>' + comp.maquinas.map(m => { const n = Math.round(o.niveles[m] || 0); return '<td class="c"><select class="nivel" data-op="' + esc(o.nombre) + '" data-m="' + esc(m) + '" style="background:' + (n ? T.seq[n] : 'transparent') + ';color:' + T.seqTx[n] + '">' + [0, 1, 2, 3, 4, 5].map(k => '<option' + (k === n ? ' selected' : '') + '>' + k + '</option>').join('') + '</select></td>'; }).join('') + '</tr>').join('') +
      '</tbody></table></div></section>' +
      '<div class="grid g2 cat-grid">' +
        '<section class="cat-bloque"><h4>Máquinas del taller</h4>' + alta('fMaq', 'Nueva máquina') + '<div class="cat-lista">' + comp.maquinas.map(m => fila(m, usoMaq.get(m), '', 'maquina')).join('') + '</div></section>' +
        '<section class="cat-bloque"><h4>Operarios</h4>' + alta('fOp', 'Apellido del operario') + '<div class="cat-lista">' + comp.operarios.map(o => fila(o.nombre, usoOp.get(o.nombre), '', 'operario')).join('') + '</div></section>' +
        '<section class="cat-bloque"><h4>Motivos de parada</h4><p class="muted">Cómputo: <b>Trabajo</b>: el tramo es tiempo trabajado hasta la hora de parada (Trabajo Finalizado, Paso terminado, Fin de jornada, Pausa) · <b>Parada</b>: el tramo es la duración de la parada (avería, interrupción, sin insumos, sin repuesto, mantenimiento) · <b>Demora de tercero</b>: tiempo que tardó un proveedor externo · <b>Interrupción</b>: tareas o interrupciones del dueño; el operario está ocupado, pero sus OT abiertas cuentan como detenidas. Parada y Demora de tercero <b>bloquean la OT</b> al pausar el cronómetro.</p>' + alta('fMot', 'Nuevo motivo', tipoSel('Incidencia', 'id="fMotTipo"') + compSel('Parada', 'id="fMotComp"')) + '<div class="cat-lista">' + M.form.motivos.map(m => fila(m.motivo, usoMot.get(m.motivo), tipoSel(m.tipo, 'class="mot-tipo"') + compSel(m.computo, 'class="mot-comp"'), 'motivo')).join('') + '</div></section>' +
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
        }).join('') + '</div></section>' +
      this.htmlSectores() + this.htmlTareas() + this.htmlMateriales() +
      '<div class="cat-barra" id="catBarra" hidden><span id="catN"></span><button class="btn ghost sm" id="catDescartar">Descartar</button><button class="btn pri" id="catGuardar">' + ICON.ok + 'Guardar todo</button></div>';
    this.enlazar();
    this.enlazarSectores();
    this.enlazarTareas();
    this.enlazarMateriales();
    OrdenUI.todo($('#admCuerpo'));
    $('#catDescartar').onclick = () => { this.pend.clear(); this.render(); toast('Cambios descartados', 'ok', 2000); };
    $('#catGuardar').onclick = () => this.guardarTodo();
  },
  marcar(clave, accion, datos, etiqueta, el) {
    this.pend.set(clave, { accion, datos, etiqueta });
    if (el) el.classList.add('cambiado');
    const n = this.pend.size;
    const b = $('#catBarra');
    if (!b) return;
    b.hidden = !n;
    $('#catN').textContent = n + (n === 1 ? ' cambio sin guardar' : ' cambios sin guardar');
  },
  async guardarTodo() {
    if (!this.pend.size) return;
    const btn = $('#catGuardar');
    btn.disabled = true;
    btn.classList.add('cargando');
    try {
      const cambios = Array.from(this.pend.values());
      const r = await api('catalogoLote', { cambios });
      this.pend.clear();
      if (r.errores && r.errores.length) {
        Modal.abrir('<h2>Guardado con observaciones</h2><p>Se guardaron ' + r.guardados + ' cambios. Estos no se pudieron guardar:</p><ul class="calidad">' + r.errores.map(e => '<li>' + esc(e) + '</li>').join('') + '</ul>');
      } else toast(r.guardados + (r.guardados === 1 ? ' cambio guardado' : ' cambios guardados'), 'ok', 3500);
      await cargar(true, true);
    } catch (e) {
      if (e.auth === false) { salir(e.message); return; }
      toast(e.message, 'bad', 7000);
    } finally {
      btn.disabled = false;
      btn.classList.remove('cargando');
    }
  },
  htmlMateriales() {
    const M = App.M;
    const uSel = (v, attr) => '<select ' + attr + '>' + M.unidades.map(u => '<option' + (u === v ? ' selected' : '') + '>' + esc(u) + '</option>').join('') + '</select>';
    const usos = Datos.sumaPor(M.materialesOT, 'material');
    return '<section class="cat-bloque"><h4>Catálogo de materiales e insumos</h4><p class="muted">Lista validada para «Cerrar OT». También alimenta el desplegable de TrabajosRealizados.</p>' +
      '<form class="cat-alta" id="fMat"><input id="fMatN" placeholder="Nuevo material o insumo" maxlength="80" required>' + uSel('u', 'id="fMatU"') + '<button class="btn pri sm">' + ICON.mas + 'Agregar</button></form>' +
      '<div class="cat-lista">' + M.materiales.map(m => '<div class="cat-fila" data-mat="' + esc(m.material) + '"><span class="cat-n">' + esc(m.material) + '</span>' + uSel(m.unidad, 'class="mat-uc"') + '<small class="faint num">' + (usos.get(m.material) || 0) + ' consumos</small><button class="btn ghost sm" data-mren>Renombrar</button><button class="btn ghost sm peligro-t" data-mdel' + (usos.get(m.material) ? ' disabled title="Tiene consumos: solo se puede renombrar"' : '') + '>Eliminar</button></div>').join('') + '</div></section>';
  },
  enlazarMateriales() {
    const f = $('#fMat');
    if (!f) return;
    Combo.crear($('#fMatN'), { opciones: () => App.M.materiales.map(m => ({ v: m.material, extra: m.unidad })), permitirNuevo: true, textoNuevo: () => '(catálogo de materiales)' });
    f.onsubmit = e => { e.preventDefault(); const n = Combo.prolijo($('#fMatN').value); if (n) this.enviar('materialGuardar', { material: n, unidad: $('#fMatU').value }, 'Material «' + n + '» agregado', $('button.pri', f)); };
    $$('.cat-fila[data-mat]').forEach(r => {
      const m = r.dataset.mat;
      $('.mat-uc', r).onchange = () => this.marcar('mat|' + m, 'materialGuardar', { material: m, anterior: m, unidad: $('.mat-uc', r).value }, m + ': unidad', $('.mat-uc', r));
      const del = $('[data-mdel]', r);
      del.onclick = () => {
        if (!del.dataset.ok) { del.dataset.ok = '1'; del.textContent = '¿Seguro?'; del.classList.add('peligro'); return; }
        this.enviar('materialEliminar', { material: m }, '«' + m + '» eliminado', del);
      };
      $('[data-mren]', r).onclick = () => {
        const p = Modal.abrir('<h2>Renombrar material</h2><p class="muted">Se actualiza también en los consumos registrados.</p><form id="fMR" class="form"><label class="campo-f ancho"><span>Nombre</span><input id="mrN" value="' + esc(m) + '" maxlength="80" required></label><div class="acciones ancho"><button class="btn pri" id="mrOk">Guardar</button></div></form>');
        $('#fMR', p).onsubmit = async e => { e.preventDefault(); const n = Combo.prolijo($('#mrN', p).value); if (!n || n === m) { Modal.cerrar(); return; } if (await this.enviar('materialGuardar', { material: n, anterior: m, unidad: $('.mat-uc', r).value }, 'Renombrado a «' + n + '»', $('#mrOk', p))) Modal.cerrar(); };
      };
    });
  },
  htmlSectores() {
    const M = App.M;
    const secs = Array.from(new Set((M.catalogos.Sector || []).concat(Object.values(M.sectoresDe).flat()))).sort((a, b) => a.localeCompare(b, 'es'));
    return '<section class="cat-bloque"><h4>Sectores por solicitante</h4><p class="muted">Define qué sectores aparecen al elegir el solicitante en una OT (filtro estricto).</p>' +
      '<div class="heat-wrap"><table class="tabla sec-sol"><thead><tr><th>Sector</th>' + Datos.GRUPOS.map(g => '<th class="c">' + esc(Datos.GRUPO_CORTO[g] || g) + '</th>').join('') + '<th class="c">OT</th></tr></thead><tbody>' +
      secs.map(sc => '<tr data-sec="' + esc(sc) + '"><td>' + esc(sc) + '</td>' + Datos.GRUPOS.map(g => '<td class="c"><input type="checkbox" value="' + esc(g) + '"' + ((M.sectoresDe[g] || []).includes(sc) ? ' checked' : '') + ' aria-label="' + esc(sc + ' · ' + g) + '"></td>').join('') + '<td class="c num faint">' + M.ots.filter(o => Datos.clave(o.sector) === Datos.clave(sc)).length + '</td></tr>').join('') +
      '</tbody></table></div></section>';
  },
  enlazarSectores() {
    $$('.sec-sol tr[data-sec]').forEach(tr => $$('input', tr).forEach(i => i.onchange = () => {
      const sols = $$('input:checked', tr).map(x => x.value);
      this.marcar('sec|' + tr.dataset.sec, 'sectorGuardar', { sector: tr.dataset.sec, solicitantes: sols }, tr.dataset.sec, tr);
    }));
  },
  htmlTareas() {
    const M = App.M;
    const maqs = (M.competencias.maquinas || []).slice().sort((a, b) => a.localeCompare(b, 'es')).concat([M.competencias.ninguna]);
    const selM = (v, attr) => '<select ' + attr + '>' + maqs.map(m => '<option' + (m === v ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</select>';
    return '<section class="cat-bloque"><h4>Catálogo de tareas</h4><p class="muted">Tareas para armar los pasos de una OT. La máquina define qué operarios se sugieren (según su competencia). «' + esc(M.competencias.ninguna) + '» = trabajo manual.</p>' +
      '<form class="cat-alta" id="fTar"><input id="fTarN" placeholder="Nueva tarea" maxlength="80" required>' + selM(M.competencias.ninguna, 'id="fTarM"') + '<button class="btn pri sm">' + ICON.mas + 'Agregar</button></form>' +
      '<div class="cat-lista">' + M.tareas.map(t => {
        const usos = M.pasos.filter(x => Datos.clave(x.tarea) === Datos.clave(t.tarea)).length;
        return '<div class="cat-fila" data-tar="' + esc(t.tarea) + '"><span class="cat-n">' + esc(t.tarea) + '</span>' + selM(t.maquina, 'class="tar-m"') + '<small class="faint num">' + usos + ' pasos</small><button class="btn ghost sm" data-tren>Renombrar</button><button class="btn ghost sm peligro-t" data-trdel' + (usos ? ' disabled title="Figura en pasos: solo se puede renombrar"' : '') + '>Eliminar</button></div>';
      }).join('') + '</div></section>';
  },
  enlazarTareas() {
    const f = $('#fTar');
    if (!f) return;
    Combo.crear($('#fTarN'), { opciones: () => App.M.tareas.map(t => ({ v: t.tarea, extra: t.maquina })), permitirNuevo: true, textoNuevo: () => '(catálogo de tareas)' });
    f.onsubmit = e => { e.preventDefault(); const n = Combo.prolijo($('#fTarN').value); if (n) this.enviar('tareaGuardar', { tarea: n, maquina: $('#fTarM').value }, 'Tarea «' + n + '» guardada', $('button.pri', f)); };
    $$('.cat-fila[data-tar]').forEach(r => {
      const t = r.dataset.tar;
      $('.tar-m', r).onchange = () => this.marcar('tar|' + t, 'tareaGuardar', { tarea: t, anterior: t, maquina: $('.tar-m', r).value }, t, $('.tar-m', r));
      $('[data-trdel]', r).onclick = () => this.enviar('tareaEliminar', { tarea: t }, 'Tarea «' + t + '» eliminada', $('[data-trdel]', r));
      $('[data-tren]', r).onclick = () => {
        const p = Modal.abrir('<h2>Renombrar tarea</h2><p class="muted">Se actualiza también en los pasos que la usan.</p><form id="fTR" class="form"><label class="campo-f ancho"><span>Nombre</span><input id="trN" value="' + esc(t) + '" maxlength="80" required></label><div class="acciones ancho"><button class="btn pri" id="trOk">Guardar</button></div></form>');
        $('#fTR', p).onsubmit = async e => { e.preventDefault(); const n = Combo.prolijo($('#trN', p).value); if (!n || n === t) { Modal.cerrar(); return; } if (await this.enviar('tareaGuardar', { tarea: n, anterior: t, maquina: $('.tar-m', r).value }, 'Renombrada a «' + n + '»', $('#trOk', p))) Modal.cerrar(); };
      };
    });
  },
  async enviar(accion, datos, msg, btn) {
    if (this.pend && this.pend.size) { toast('Primero guardá o descartá los ' + this.pend.size + ' cambios pendientes', 'warn', 4500); $('#catBarra').scrollIntoView({ behavior: 'smooth', block: 'center' }); return false; }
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
      const marcar = () => this.marcar('mant|' + m, 'mantGuardar', { maquina: m, horasLimite: f.elements.limite.value, ultimoMant: f.elements.ultimo.value, icono: f.elements.icono.value }, 'Mantenimiento ' + m, f);
      f.elements.icono.onchange = () => { $('.mant-ico', f).innerHTML = Visual.icono(f.elements.icono.value); marcar(); };
      f.elements.limite.oninput = marcar;
      f.elements.ultimo.onchange = marcar;
      f.onsubmit = e => { e.preventDefault(); marcar(); };
      $('[data-hoy]', f).onclick = () => { f.elements.ultimo.value = isoDia(hoy0()); marcar(); toast('«' + m + '»: mantenimiento de hoy marcado. Guardalo con «Guardar todo».', 'ok', 3000); };
      const g = $('button.pri', f);
      if (g) g.remove();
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
    const T = Graficos.T();
    $$('.nivel').forEach(s => s.onchange = () => {
      const n = Number(s.value);
      s.style.background = n ? T.seq[n] : 'transparent';
      s.style.color = T.seqTx[n];
      this.marcar('comp|' + s.dataset.op + '|' + s.dataset.m, 'competenciaGuardar', { operario: s.dataset.op, maquina: s.dataset.m, nivel: n }, s.dataset.op + ' · ' + s.dataset.m, s);
    });
    $('#fMaq').onsubmit = e => { e.preventDefault(); this.enviar('maquinaGuardar', { nombre: $('input', e.target).value.trim() }, 'Máquina agregada', $('button', e.target)); };
    $('#fOp').onsubmit = e => { e.preventDefault(); this.enviar('operarioGuardar', { nombre: $('input', e.target).value.trim() }, 'Operario agregado. Cargá sus competencias en la matriz.', $('button', e.target)); };
    $('#fMot').onsubmit = e => { e.preventDefault(); this.enviar('motivoGuardar', { motivo: $('input', e.target).value.trim(), tipo: $('#fMotTipo').value, computo: $('#fMotComp').value }, 'Motivo agregado', $('button', e.target)); };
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
      const comp = $('.mot-comp', f);
      const mm = () => this.marcar('mot|' + n, 'motivoGuardar', { motivo: n, anterior: n, tipo: sel.value, computo: comp ? comp.value : '' }, n, f);
      if (sel) sel.onchange = mm;
      if (comp) comp.onchange = mm;
    });
    $$('.lst').forEach(box => {
      const marcar = () => this.marcar('lst|' + box.dataset.l, 'listaGuardar', { lista: box.dataset.l, valores: $$('.lst-c', box).map(c => c.dataset.v) }, 'Lista ' + box.dataset.l, box);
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
      $('.lst-g', box).remove();
    });
  }
};

const OrdenUI = {
  estado: {},
  ETQ: { 'mot-tipo': 'Tipo', 'mot-comp': 'Cómputo', 'mat-uc': 'Unidad', 'tar-m': 'Máquina' },
  comparar(a, b) {
    const na = /^-?\d/.test(a) ? Number(String(a).replace(/\./g, '').replace(',', '.').replace(/[^\d.-].*$/, '')) : NaN;
    const nb = /^-?\d/.test(b) ? Number(String(b).replace(/\./g, '').replace(',', '.').replace(/[^\d.-].*$/, '')) : NaN;
    if (!isNaN(na) && !isNaN(nb)) return na - nb;
    return String(a).localeCompare(String(b), 'es', { numeric: true, sensitivity: 'base' });
  },
  valor(el) {
    if (!el) return '';
    if (el.dataset && el.dataset.v != null && el.matches('td,th')) return el.dataset.v;
    const s = el.matches('select') ? el : el.querySelector('select');
    if (s) return s.value;
    const c = el.querySelector('input[type=checkbox]');
    if (c) return c.checked ? '1' : '0';
    return el.textContent.trim();
  },
  boton(t, k, est) { return '<button type="button" class="ord-b' + (est.k === k ? ' on' : '') + '" data-k="' + k + '">' + esc(t) + '<i>' + (est.k === k ? (est.d < 0 ? '▼' : '▲') : '↕') + '</i></button>'; },
  listas(raiz) {
    $$('.cat-lista, .eq-g', raiz).forEach((lst, n) => {
      const filas = $$(':scope > .cat-fila', lst);
      if (filas.length < 2) { if (filas.length && !lst.previousElementSibling?.classList?.contains('ord-cab')) {} return; }
      const blq = lst.closest('.cat-bloque');
      const id = (blq ? $('h4', blq).textContent : '') + '|' + (lst.querySelector('h5') ? lst.querySelector('h5').textContent : n);
      const est = this.estado[id] || (this.estado[id] = { k: 'n', d: 1 });
      const ej = filas[0];
      const cols = [{ k: 'n', t: 'Nombre', get: r => this.valor($('.cat-n', r)) }];
      $$('select', ej).forEach((s, i) => { const c = Object.keys(this.ETQ).find(x => s.classList.contains(x)); cols.push({ k: 's' + i, t: c ? this.ETQ[c] : 'Valor', get: r => this.valor($$('select', r)[i]) }); });
      if ($('small.num', ej)) cols.push({ k: 'u', t: 'Uso', get: r => this.valor($('small.num', r)) });
      let cab = lst.querySelector(':scope > .ord-cab');
      if (!cab) { cab = document.createElement('div'); cab.className = 'ord-cab'; const h = lst.querySelector(':scope > h5'); if (h) h.after(cab); else lst.prepend(cab); }
      const aplicar = () => {
        const c = cols.find(x => x.k === est.k) || cols[0];
        const tmp = $$(':scope > .cat-fila', lst).sort((a, b) => est.d * this.comparar(c.get(a), c.get(b)) || this.comparar(cols[0].get(a), cols[0].get(b)));
        tmp.forEach(r => lst.appendChild(r));
        cab.innerHTML = '<small class="faint">Ordenar por</small>' + cols.map(x => this.boton(x.t, x.k, est)).join('');
        $$('.ord-b', cab).forEach(b => b.onclick = () => { if (est.k === b.dataset.k) est.d = -est.d; else { est.k = b.dataset.k; est.d = b.dataset.k === 'u' ? -1 : 1; } aplicar(); });
      };
      aplicar();
    });
    $$('.lst-chips', raiz).forEach(l => $$(':scope > .lst-c', l).sort((a, b) => this.comparar(a.dataset.v || a.textContent, b.dataset.v || b.textContent)).forEach(c => l.appendChild(c)));
  },
  tablas(raiz) {
    $$('table.tabla', raiz).forEach((tb, n) => {
      const body = tb.tBodies[0];
      if (!body || body.rows.length < 2 || !tb.tHead) return;
      const blq = tb.closest('.cat-bloque');
      const id = 'tb|' + (blq ? $('h4', blq).textContent : (tb.closest('#admCuerpo') ? (App.admTab || 'adm') : '')) + '|' + n;
      const est = this.estado[id] || (this.estado[id] = { k: tb.dataset.ordenIni || '0', d: tb.dataset.ordenDir ? Number(tb.dataset.ordenDir) : 1 });
      const ths = Array.from(tb.tHead.rows[0].cells);
      const aplicar = () => {
        const j = Number(est.k);
        Array.from(body.rows).sort((a, b) => est.d * this.comparar(this.valor(a.cells[j]), this.valor(b.cells[j])) || this.comparar(this.valor(a.cells[0]), this.valor(b.cells[0]))).forEach(r => body.appendChild(r));
        ths.forEach((th, i) => { th.classList.add('ord-th'); th.classList.toggle('on', i === j); th.dataset.dir = i === j ? (est.d < 0 ? '▼' : '▲') : '↕'; th.setAttribute('aria-sort', i === j ? (est.d < 0 ? 'descending' : 'ascending') : 'none'); });
      };
      ths.forEach((th, i) => { th.tabIndex = 0; th.title = 'Ordenar por ' + th.textContent.trim(); th.onclick = () => { if (Number(est.k) === i) est.d = -est.d; else { est.k = String(i); est.d = 1; } aplicar(); }; th.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); th.onclick(); } }; });
      aplicar();
    });
  },
  todo(raiz) { this.listas(raiz || document); this.tablas(raiz || document); }
};
