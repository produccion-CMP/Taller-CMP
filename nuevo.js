'use strict';

const Nuevo = {
  VAL: '__nuevo__',
  puede() { return !!Sesion.p && puede('catalogo.editar'); },
  existe(lista, v) { return (lista || []).find(x => Datos.clave(x) === Datos.clave(v)) || ''; },
  sumar(arr, v) { if (Array.isArray(arr) && !this.existe(arr, v)) { arr.push(v); arr.sort((a, b) => String(a).localeCompare(String(b), 'es')); } },
  cat(nombre) { const M = App.M; M.catalogos[nombre] = M.catalogos[nombre] || []; return M.catalogos[nombre]; },
  def() {
    const M = App.M;
    const maqs = () => (M.competencias.maquinas.length ? M.competencias.maquinas : M.form.maquinas).slice();
    return {
      pieza: { t: 'pieza', lista: () => this.cat('Pieza'), guardar: v => ['listaAgregar', { lista: 'Pieza', valor: v.nombre }], local: v => this.sumar(this.cat('Pieza'), v.nombre) },
      equipoTrabajo: { t: 'equipo de trabajo', lista: () => this.cat('Equipo de Trabajo'), guardar: v => ['listaAgregar', { lista: 'Equipo de Trabajo', valor: v.nombre }], local: v => this.sumar(this.cat('Equipo de Trabajo'), v.nombre) },
      sector: {
        t: 'sector', lista: () => this.cat('Sector'),
        campos: ctx => [{ k: 'solicitante', t: 'Solicitante', op: Datos.GRUPOS, v: ctx.solicitante || '' }],
        guardar: v => ['sectorGuardar', { sector: v.nombre, solicitantes: v.solicitante ? [v.solicitante] : [] }],
        local: v => { this.sumar(this.cat('Sector'), v.nombre); if (v.solicitante) { M.sectoresDe[v.solicitante] = M.sectoresDe[v.solicitante] || []; this.sumar(M.sectoresDe[v.solicitante], v.nombre); } }
      },
      equipo: {
        t: 'máquina o equipo', lista: () => M.equipos.map(e => e.equipo),
        campos: ctx => [{ k: 'sector', t: 'Sector', op: this.cat('Sector').slice().sort((a, b) => a.localeCompare(b, 'es')), v: ctx.sector || '', req: true }],
        guardar: v => ['equipoGuardar', { equipo: v.nombre, sector: v.sector, confirmado: true }],
        local: v => { if (!M.equipos.some(e => Datos.clave(e.equipo) === Datos.clave(v.nombre) && e.sector === v.sector)) M.equipos.push({ equipo: v.nombre, sector: v.sector }); }
      },
      maquina: { t: 'máquina-herramienta', lista: maqs, guardar: v => ['maquinaGuardar', { nombre: v.nombre }], local: v => { this.sumar(M.competencias.maquinas, v.nombre); this.sumar(M.form.maquinas, v.nombre); } },
      operario: { t: 'operario', lista: () => M.form.operarios, guardar: v => ['operarioGuardar', { nombre: v.nombre }], local: v => this.sumar(M.form.operarios, v.nombre) },
      tarea: {
        t: 'tarea', lista: () => M.tareas.map(x => x.tarea),
        campos: () => [{ k: 'maquina', t: 'Máquina', op: maqs().concat([M.competencias.ninguna]), v: M.competencias.ninguna }],
        guardar: v => ['tareaGuardar', { tarea: v.nombre, maquina: v.maquina }],
        local: v => { if (!M.tareas.some(x => Datos.clave(x.tarea) === Datos.clave(v.nombre))) M.tareas.push({ tarea: v.nombre, maquina: v.maquina }); }
      },
      material: {
        t: 'material', lista: () => M.materiales.map(x => x.material),
        campos: () => [{ k: 'unidad', t: 'Unidad', op: M.unidades, v: 'u' }],
        guardar: v => ['materialGuardar', { material: v.nombre, unidad: v.unidad }],
        local: v => { if (!M.materiales.some(x => Datos.clave(x.material) === Datos.clave(v.nombre))) { M.materiales.push({ material: v.nombre, unidad: v.unidad }); M.materiales.sort((a, b) => a.material.localeCompare(b.material, 'es')); } }
      },
      motivo: {
        t: 'motivo', lista: () => M.form.motivos.map(x => x.motivo),
        campos: ctx => [{ k: 'tipo', t: 'Tipo', op: M.tiposMotivo, v: ctx.tipo || 'Incidencia' }, { k: 'computo', t: 'Cómputo', op: Datos.COMPUTOS, v: ctx.computo || 'Parada' }],
        guardar: v => ['motivoGuardar', { motivo: v.nombre, tipo: v.tipo, computo: v.computo }],
        local: v => { if (!M.form.motivos.some(x => Datos.clave(x.motivo) === Datos.clave(v.nombre))) M.form.motivos.push({ motivo: v.nombre, tipo: v.tipo, computo: v.computo }); }
      },
      puesto: { t: 'puesto', lista: () => M.form.puestos, local: v => this.sumar(M.form.puestos, v.nombre) }
    };
  },

  panel(ancla, tipo, ctx, alAgregar, alCancelar) {
    const D = this.def()[tipo];
    if (!D) return;
    const campo = ancla.closest('.campo-f') || ancla.parentNode;
    const ya = campo.querySelector(':scope > .nv-panel');
    if (ya) ya.remove();
    const extras = D.campos ? D.campos(ctx || {}) : [];
    const box = document.createElement('div');
    box.className = 'nv-panel';
    box.innerHTML = '<div class="nv-fila"><input class="nv-nom" maxlength="80" placeholder="Nombre de ' + esc(D.t) + '" value="' + esc((ctx && ctx.texto) || '') + '">' +
      extras.map(c => '<select class="nv-x" data-k="' + c.k + '" title="' + esc(c.t) + '">' + (c.req ? '<option value="">' + esc(c.t) + '…</option>' : c.k === 'solicitante' ? '<option value="">Sin solicitante</option>' : '') + c.op.map(o => '<option' + (o === c.v ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>').join('') +
      '</div><div class="nv-acc"><small class="muted">Se agrega a la base para todos</small><button type="button" class="btn ghost sm nv-no">Cancelar</button><button type="button" class="btn pri sm nv-ok">' + ICON.mas + 'Agregar</button></div>';
    campo.appendChild(box);
    const nom = $('.nv-nom', box);
    nom.focus();
    const cerrar = () => { box.remove(); if (alCancelar) alCancelar(); };
    $('.nv-no', box).onclick = cerrar;
    const ok = () => {
      const v = { nombre: Combo.prolijo(nom.value) };
      $$('.nv-x', box).forEach(s => { v[s.dataset.k] = s.value; });
      if (v.nombre.length < 2) { toast('Escribí el nombre', 'warn'); nom.focus(); return; }
      const falta = extras.find(c => c.req && !v[c.k]);
      if (falta) { toast('Elegí ' + falta.t.toLowerCase(), 'warn'); return; }
      const dup = this.existe(D.lista(), v.nombre);
      if (dup && tipo !== 'equipo') { box.remove(); toast('«' + dup + '» ya existe: quedó elegido', 'info', 2500); alAgregar(dup, v); return; }
      D.local(v);
      if (D.guardar) { const g = D.guardar(v); Precarga.enviar(g[0], g[1], 'Nuevo ' + D.t + ': ' + v.nombre, { ok: r => r && r.duplicado ? '' : 'Agregado a la base: ' + v.nombre }); }
      box.remove();
      alAgregar(v.nombre, v);
    };
    $('.nv-ok', box).onclick = ok;
    nom.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } if (e.key === 'Escape') { e.preventDefault(); cerrar(); } };
    return box;
  },

  select(sel, tipo, ctxFn, alAgregar) {
    if (!sel || !this.puede() || sel.dataset.nv) return;
    sel.dataset.nv = '1';
    const op = document.createElement('option');
    op.value = this.VAL;
    op.textContent = '+ Agregar nuevo…';
    op.className = 'nv-op';
    sel.appendChild(op);
    let previo = sel.value;
    sel.addEventListener('focus', () => { if (sel.value !== this.VAL) previo = sel.value; });
    sel.addEventListener('change', () => {
      if (sel.value !== this.VAL) { previo = sel.value; return; }
      sel.value = previo;
      this.panel(sel, tipo, ctxFn ? ctxFn() : {}, nombre => {
        if (![...sel.options].some(o => o.value === nombre || o.textContent === nombre)) {
          const n = document.createElement('option');
          n.value = nombre;
          n.textContent = nombre;
          sel.insertBefore(n, op);
        }
        sel.value = nombre;
        previo = nombre;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        if (alAgregar) alAgregar(nombre);
      });
    });
  },

  chips(cont, tipo, ctxFn, alAgregar) {
    if (!cont || !this.puede() || cont.querySelector('.chip-nv')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-nv';
    b.innerHTML = ICON.mas + 'Nueva';
    b.title = 'Agregar ' + (this.def()[tipo] || {}).t + ' a la base';
    cont.appendChild(b);
    b.onclick = () => this.panel(cont, tipo, ctxFn ? ctxFn() : {}, nombre => {
      let ch = [...cont.querySelectorAll('button[data-v]')].find(x => x.dataset.v === nombre);
      if (!ch) {
        ch = document.createElement('button');
        ch.type = 'button';
        ch.dataset.v = nombre;
        ch.textContent = nombre;
        cont.insertBefore(ch, b);
        ch.onclick = () => [...cont.querySelectorAll('button[data-v]')].forEach(x => x.classList.toggle('on', x === ch));
      }
      [...cont.querySelectorAll('button[data-v]')].forEach(x => x.classList.toggle('on', x === ch));
      if (alAgregar) alAgregar(nombre);
    });
  },

  combo(input, tipo, ctxFn, alAgregar) {
    return { tipo, agregar: texto => this.panel(input, tipo, Object.assign({}, ctxFn ? ctxFn() : {}, { texto }), nombre => { input.value = nombre; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); if (alAgregar) alAgregar(nombre); }) };
  }
};
