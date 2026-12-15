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
  async procesar() {
    if (this.procesando || !Sesion.datos || navigator.onLine === false) return { enviados: 0 };
    this.procesando = true;
    this.indicador();
    let enviados = 0;
    let errores = 0;
    try {
      const lista = this.mios().filter(x => x.estado === 'pendiente');
      for (const it of lista) {
        try {
          await api(it.accion, Object.assign({}, it.datos, { conDatos: it === lista[lista.length - 1] }));
          this.quitar(it.id);
          enviados++;
        } catch (e) {
          if (e.auth === false) { salir(e.message + ' Tus registros pendientes se enviarán al volver a ingresar.'); break; }
          if (/conexi|contactar|servidor \(5/i.test(e.message)) break;
          const a = this.items();
          const x = a.find(y => y.id === it.id);
          if (x) { x.estado = 'error'; x.error = e.message; }
          this.guardar(a);
          errores++;
        }
      }
    } finally {
      this.procesando = false;
      this.indicador();
    }
    if (enviados && this.mios().some(x => x.estado === 'pendiente')) setTimeout(() => this.procesar(), 600);
    if (enviados) {
      toast(enviados === 1 ? 'Registro sincronizado' : enviados + ' registros sincronizados', 'ok', 3500);
      if (App.M) await cargar(true, true);
    } else if (App.vista === 'trabajo' && typeof VTrabajo !== 'undefined') {
      VTrabajo.listas();
    }
    if (errores) toast(errores + ' registro(s) rechazado(s). Revisalos en pendientes.', 'bad', 7000);
    return { enviados, errores };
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
      (mios.length ? '<div class="lista cola-lista">' + mios.map(x => '<div class="fila-b" data-id="' + x.id + '"><span class="dias num ' + (x.estado === 'error' ? 'mal' : 'warn') + '">' + (x.estado === 'error' ? '!' : '…') + '</span><span class="fb-txt"><b>' + esc(x.resumen || x.accion) + '</b><small>' + fmtFC(new Date(x.creado)) + ' ' + new Date(x.creado).toTimeString().slice(0, 5) + '</small>' + (x.error ? '<small class="txt-mal">' + esc(x.error) + '</small>' : '') + '</span><span class="fb-chips"><button class="btn sm" data-r>Reintentar</button><button class="btn ghost sm" data-d>Descartar</button></span></div>').join('') + '</div>' : vacio('No hay registros pendientes')) +
      '<div class="acciones"><button class="btn pri" id="colaYa"' + (navigator.onLine === false || !mios.length ? ' disabled' : '') + '>' + ICON.refrescar + 'Enviar ahora</button></div>');
    $$('[data-r]', p).forEach(b => b.onclick = async () => { await this.reintentar(b.closest('[data-id]').dataset.id); this.modal(); });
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
