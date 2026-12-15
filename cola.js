'use strict';

const Cola = {
  clave: 'tcmp-cola',
  procesando: false,
  items() { const a = almacen.get(this.clave, []); return Array.isArray(a) ? a : []; },
  guardar(a) { almacen.set(this.clave, a); this.indicador(); },
  uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.from(b, x => x.toString(16).padStart(2, '0')).join('').replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');
  },
  mios() { const u = Sesion.p && Sesion.p.usuario; return u ? this.items().filter(x => x.usuario === u) : []; },
  agregar(accion, datos, resumen) {
    const id = this.uuid();
    const it = { id, usuario: Sesion.p.usuario, accion, datos: Object.assign({}, datos, { idCliente: id, _creado: Date.now() }), resumen: resumen || '', creado: new Date().toISOString(), estado: 'pendiente', error: '' };
    const a = this.items();
    a.push(it);
    this.guardar(a);
    return it;
  },
  quitar(id) { this.guardar(this.items().filter(x => x.id !== id)); },
  reintentar(id) {
    const a = this.items();
    const it = a.find(x => x.id === id);
    if (it) { it.estado = 'pendiente'; it.error = ''; }
    this.guardar(a);
    return this.procesar();
  },
  marcar(id, estado, error) {
    const a = this.items();
    const x = a.find(y => y.id === id);
    if (x) { x.estado = estado; x.error = error || ''; }
    this.guardar(a);
  },
  async procesar() {
    if (this.procesando || !Sesion.datos || navigator.onLine === false) return { enviados: 0 };
    this.procesando = true;
    this.indicador();
    let enviados = 0;
    let errores = 0;
    let frescos = null;
    try {
      for (let vuelta = 0; vuelta < 20; vuelta++) {
        const lista = this.mios().filter(x => x.estado === 'pendiente').slice(0, 20);
        if (!lista.length) break;
        if (this.sinLote) {
          const r = await this.procesarUno(lista[0], lista.length === 1);
          if (r === 'corte') break;
          if (r === 'ok') enviados++; else errores++;
          continue;
        }
        let r;
        try {
          r = await api('lote', { items: lista.map(x => ({ accion: x.accion, datos: x.datos })), frescos: true });
        } catch (e) {
          if (e.auth === false) { salir(e.message + ' Lo pendiente se enviará al volver a ingresar.'); break; }
          if (/acci[oó]n desconocida/i.test(e.message)) { this.sinLote = true; continue; }
          break;
        }
        (r.resultados || []).forEach((res, i) => {
          const it = lista[i];
          if (!it) return;
          if (res.ok) { this.quitar(it.id); enviados++; Precarga.ok(it, res.data || {}); }
          else { this.marcar(it.id, 'error', res.error); errores++; Precarga.error(it, res.error); }
        });
        if (r.datos) frescos = r.datos;
      }
    } finally {
      this.procesando = false;
      this.indicador();
    }
    if (frescos) window.DatosFrescos = { crudo: frescos, t: Date.now() };
    if (enviados && App.M) await cargar(true, true);
    else if (App.vista === 'trabajo' && typeof VTrabajo !== 'undefined') VTrabajo.listas();
    if (this.mios().some(x => x.estado === 'pendiente') && navigator.onLine !== false) setTimeout(() => this.procesar(), 400);
    Precarga.resumen(enviados, errores);
    return { enviados, errores };
  },
  async procesarUno(it, ultimo) {
    try {
      const r = await api(it.accion, Object.assign({}, it.datos, { conDatos: ultimo }));
      this.quitar(it.id);
      Precarga.ok(it, r || {});
      return 'ok';
    } catch (e) {
      if (e.auth === false) { salir(e.message + ' Lo pendiente se enviará al volver a ingresar.'); return 'corte'; }
      if (/conexi|contactar|servidor \(5/i.test(e.message)) return 'corte';
      this.marcar(it.id, 'error', e.message);
      Precarga.error(it, e.message);
      return 'error';
    }
  },
  indicador() {
    const b = $('#btnCola');
    if (!b) return;
    const mios = Sesion.p ? this.mios() : [];
    const err = mios.filter(x => x.estado === 'error').length;
    const off = navigator.onLine === false;
    b.hidden = !mios.length && !off;
    b.className = 'btn ghost sm cola-b' + (off ? ' off' : '') + (err ? ' err' : '') + (this.procesando ? ' sync' : '');
    b.innerHTML = '<i></i>' + (off ? 'Sin conexión' : this.procesando ? 'Sincronizando' : 'Pendientes') + (mios.length ? '<b>' + mios.length + '</b>' : '');
    b.title = off ? 'Sin conexión: lo que registres se guarda y se envía al volver la señal' : mios.length + ' registro(s) por enviar';
  },
  modal() {
    const mios = this.mios();
    const p = Modal.abrir('<h2>Registros pendientes</h2><p class="muted">' + (navigator.onLine === false ? 'Estás sin conexión. Se envían solos cuando vuelva la señal.' : 'Se envían automáticamente. Si alguno fue rechazado, podés reintentar o descartarlo.') + '</p>' +
      (mios.length ? '<div class="lista cola-lista">' + mios.map(x => '<div class="fila-b" data-id="' + x.id + '"><span class="dias num ' + (x.estado === 'error' ? 'mal' : 'warn') + '">' + (x.estado === 'error' ? '!' : '…') + '</span><span class="fb-txt"><b>' + esc(x.resumen || x.accion) + '</b><small>' + fmtFC(new Date(x.creado)) + ' ' + new Date(x.creado).toTimeString().slice(0, 5) + '</small>' + (x.error ? '<small class="txt-mal">' + esc(Precarga.texto(x.error)) + '</small>' : '') + '</span><span class="fb-chips"><button class="btn sm" data-r>Reintentar</button><button class="btn ghost sm" data-d>Descartar</button></span></div>').join('') + '</div>' : vacio('No hay registros pendientes')) +
      '<div class="acciones"><button class="btn pri" id="colaYa"' + (navigator.onLine === false || !mios.length ? ' disabled' : '') + '>' + ICON.refrescar + 'Enviar ahora</button></div>');
    $$('[data-r]', p).forEach(b => b.onclick = async () => { await this.reintentar(b.closest('[data-id]').dataset.id); this.modal(); });
    $$('[data-e]', p).forEach(b => b.onclick = () => Precarga.corregir(this.items().find(x => x.id === b.closest('[data-id]').dataset.id)));
    $$('[data-d]', p).forEach(b => b.onclick = () => {
      const fila = b.closest('[data-id]');
      if (fila.dataset.confirmar) { this.quitar(fila.dataset.id); this.modal(); return; }
      fila.dataset.confirmar = '1';
      b.textContent = '¿Seguro? Tocá de nuevo';
      b.classList.add('peligro');
    });
    const ya = $('#colaYa', p);
    if (ya) ya.onclick = async () => { await this.procesar(); this.modal(); };
  },
  iniciar() {
    window.addEventListener('online', () => { document.body.classList.remove('offline'); this.indicador(); toast('Conexión recuperada', 'ok', 2000); this.procesar(); });
    window.addEventListener('offline', () => { document.body.classList.add('offline'); this.indicador(); toast('Sin conexión. Podés seguir registrando: se envía al volver la señal.', 'warn', 5000); });
    document.body.classList.toggle('offline', navigator.onLine === false);
    setInterval(() => { if (this.mios().some(x => x.estado === 'pendiente')) this.procesar(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.procesar(); });
  }
};

const Instantanea = {
  clave: 'tcmp-datos',
  guardar(crudo) {
    try {
      localStorage.setItem(this.clave, JSON.stringify({ usuario: Sesion.p ? Sesion.p.usuario : '', guardado: new Date().toISOString(), crudo }));
    } catch (e) {
      console.warn('No se pudo guardar la copia local de los datos');
    }
  },
  leer() {
    const x = almacen.get(this.clave, null);
    return x && x.usuario === (Sesion.p ? Sesion.p.usuario : '') ? x : null;
  },
  borrar() { almacen.del(this.clave); }
};

const Precarga = {
  cb: new Map(),
  avisos: [],
  texto(msg) { const m = String(msg || '').match(/^PARECIDO::(.+?)::(.*)$/); return m ? m[2] : String(msg || ''); },
  enviar(accion, datos, resumen, cbs) {
    const it = Cola.agregar(accion, datos, resumen);
    if (cbs) this.cb.set(it.id, cbs);
    if (navigator.onLine === false) toast('Sin conexión: quedó guardado y se envía al volver la señal', 'warn', 3500);
    setTimeout(() => Cola.procesar(), 0);
    if (App.vista === 'ordenes' && typeof VOrdenes !== 'undefined' && VOrdenes.lista) VOrdenes.lista();
    return it;
  },
  ok(it, r) {
    const c = this.cb.get(it.id);
    this.cb.delete(it.id);
    let m = c && c.ok ? c.ok(r) : '';
    if (r && Array.isArray(r.nuevos) && r.nuevos.length) m = (m ? m + ' · ' : '') + 'Nuevo en catálogo: ' + r.nuevos.join(', ');
    if (m) this.avisos.push(m);
    if (r && Array.isArray(r.noGuardado) && r.noGuardado.length) toast('Atención: la planilla no guardó ' + r.noGuardado.join('; ') + '. Revisá la hoja (validaciones o fórmulas).', 'bad', 12000);
  },
  error(it, msg) {
    const c = this.cb.get(it.id);
    if (c && c.error) c.error(msg);
    toast('No se guardó «' + (it.resumen || it.accion) + '»: ' + this.texto(msg) + '. Revisalo en Pendientes.', 'bad', 9000);
  },
  resumen(n, err) {
    const l = this.avisos.splice(0);
    if (l.length === 1) toast(l[0], 'ok', 5000);
    else if (l.length > 1) toast(l.length + ' cargas guardadas · ' + l.slice(-2).join(' · '), 'ok', 6000);
    else if (n) toast(n === 1 ? 'Guardado en la base' : n + ' cargas guardadas en la base', 'ok', 3000);
  },
  corregir(it) {
    if (!it) return;
    Cola.quitar(it.id);
    Modal.cerrar();
    const d = it.datos;
    if (it.accion === 'crearOT') {
      Borrador.guardar({ campos: { desc: d.desc, solicitante: d.solicitante, sector: d.sector, equipo: d.equipo, pieza: d.pieza, otMant: d.otMant, operario: d.operario, puesto: d.puesto, equipoTrabajo: d.equipoTrabajo, criticidad: d.criticidad, tipo: d.tipo, lugar: d.lugar, fecha: d.fecha, fechaReq: d.fechaRequerida, horasEst: d.horasEstimadas }, pasos: d.pasos || [] });
      EditorOT.abrir(null);
    } else {
      const o = App.M.ots.find(x => (d.id && x.id === d.id) || (!d.id && x.fila === d.fila));
      EditorOT.abrir(o || null);
    }
    toast(this.texto(it.error), 'warn', 8000);
  }
};
