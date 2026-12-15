'use strict';

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIA = 86400000;
const REDUCIR = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const NF0 = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
const NF1 = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1, minimumFractionDigits: 0 });
const fmt0 = n => NF0.format(n || 0);
const fmt1 = n => NF1.format(n || 0);
const fmtNum = n => Number.isInteger(n) ? fmt0(n) : NF1.format(n || 0);
const fmtPct = n => (n == null || !isFinite(n)) ? '–' : NF0.format(n * 100) + ' %';
const fmtH = n => NF1.format(n || 0) + ' h';
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fmtF = d => d ? d.getDate() + ' ' + MESES[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2) : '–';
const fmtFC = d => d ? String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear() : '';
const fmtHora = m => m == null ? '–' : String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const isoDia = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hoy0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

const ICON = {
  informe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>',
  refrescar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/></svg>',
  sol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  hud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></svg>',
  auto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/></svg>',
  calidad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17.5v.01"/></svg>',
  cerrar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  filtro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>',
  buscar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  correo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
  imprimir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 9V3h12v6M6 18H4v-7h16v7h-2"/><rect x="6" y="14" width="12" height="7"/></svg>',
  salir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
  llave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/></svg>',
  reloj: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>',
  ojo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
  editar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
  alerta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.01"/></svg>',
  flecha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>'
};

const almacen = {
  get(k, def) { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('Almacenamiento no disponible'); } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { console.warn('Almacenamiento no disponible'); } }
};

function cargando(on) { $('#toploader').classList.toggle('on', !!on); }

function toast(msg, tipo, ms) {
  const el = document.createElement('div');
  el.className = 'toast ' + (tipo || 'info');
  el.innerHTML = (tipo === 'ok' ? ICON.ok : ICON.alerta) + '<span>' + esc(msg) + '</span>';
  $('#toasts').appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); }, ms || 4500);
}

class ErrorApi extends Error {
  constructor(msg, auth) { super(msg); this.auth = auth; }
}

const Sesion = {
  datos: null,
  cargar() {
    const s = almacen.get('tcmp-sesion', null);
    this.datos = s && s.token && s.exp > Date.now() ? s : null;
    if (!this.datos) almacen.del('tcmp-sesion');
    return this.datos;
  },
  guardar(r) {
    this.datos = { token: r.token, exp: r.exp, perfil: r.perfil };
    almacen.set('tcmp-sesion', this.datos);
  },
  perfil(p) {
    if (!this.datos) return;
    this.datos.perfil = p;
    almacen.set('tcmp-sesion', this.datos);
  },
  cerrar() {
    this.datos = null;
    almacen.del('tcmp-sesion');
  },
  get p() { return this.datos ? this.datos.perfil : null; }
};

const Perfil = { publico: null, get actual() { return Sesion.p || this.publico; } };
const puede = (...ks) => !!(Perfil.actual && ks.some(k => Perfil.actual.permisos.includes(k)));

const ESCRITURAS = ['registrarAvance', 'cerrarOT', 'crearOT', 'editarOT', 'equipoGuardar', 'equipoEliminar', 'mantGuardar', 'sectorGuardar', 'tareaGuardar', 'tareaEliminar', 'maquinaGuardar', 'maquinaEliminar', 'operarioGuardar', 'competenciaGuardar', 'motivoGuardar', 'motivoEliminar', 'listaGuardar', 'materialGuardar', 'materialEliminar', 'catalogoLote', 'textosGuardar', 'filaCorregir', 'calidadOmitir', 'jornadaCerrar', 'justificar', 'justificacionValidar', 'extraValidar', 'bloquearOT', 'desbloquearOT'];

const Hora = {
  desfase: 0,
  sync(srv, local) { if (Number(srv) > 0) this.desfase = Number(srv) - local; },
  ahora() { return new Date(Date.now() + this.desfase); }
};

async function api(accion, params) {
  if (!window.CONFIG || !CONFIG.API_URL) throw new ErrorApi('Falta configurar API_URL en config.js', true);
  const cuerpo = Object.assign({ accion: accion }, params || {});
  if (ESCRITURAS.includes(accion)) cuerpo._ahora = Date.now();
  if (ESCRITURAS.includes(accion) && cuerpo.conDatos !== false) cuerpo.conDatos = true;
  else delete cuerpo.conDatos;
  if (accion !== 'login') {
    if (Sesion.datos) cuerpo.token = Sesion.datos.token;
    else if (accion !== 'datos' && accion !== 'version') throw new ErrorApi('Ingresá con tu usuario', false);
  }
  let r;
  try {
    r = await fetch(CONFIG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(cuerpo), redirect: 'follow' });
  } catch (e) {
    throw new ErrorApi(navigator.onLine === false ? 'Sin conexión a internet' : 'No se pudo contactar al servidor. Si recién se publicó, revisá que la implementación tenga acceso «Cualquier usuario».', true);
  }
  if (!r.ok) throw new ErrorApi('Error del servidor (' + r.status + ')', true);
  let j;
  try { j = await r.json(); } catch (e) { throw new ErrorApi('Respuesta inválida del servidor', true); }
  if (!j.ok) throw new ErrorApi(j.error || 'Error desconocido', j.auth !== false);
  if (cuerpo.conDatos && j.data && typeof j.data === 'object' && Object.prototype.hasOwnProperty.call(j.data, '__r')) {
    if (j.data.__datos) window.DatosFrescos = { crudo: j.data.__datos, t: Date.now() };
    return j.data.__r;
  }
  return j.data;
}

const Tema = {
  modo() { return almacen.get('tcmp-tema', 'auto'); },
  oscuro() {
    const m = this.modo();
    return m === 'dark' || (m === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  },
  aplicar(m) {
    almacen.set('tcmp-tema', m);
    if (m === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = m;
    this.icono();
    document.dispatchEvent(new CustomEvent('tema'));
  },
  ciclar() {
    const orden = ['auto', 'light', 'dark'];
    const m = orden[(orden.indexOf(this.modo()) + 1) % orden.length];
    this.aplicar(m);
    toast(m === 'dark' ? 'Modo JARVIS' : m === 'light' ? 'Modo claro' : 'Tema automático (según el sistema)', 'info', 1800);
  },
  icono() {
    const m = this.modo();
    const b = $('#btnTema');
    b.innerHTML = m === 'dark' ? ICON.hud : m === 'light' ? ICON.sol : ICON.auto;
    b.title = 'Tema: ' + (m === 'dark' ? 'JARVIS' : m === 'light' ? 'claro' : 'automático');
  }
};

const Tip = {
  mostrar(html, x, y) {
    const t = $('#tip');
    t.innerHTML = html;
    t.classList.add('on');
    const r = t.getBoundingClientRect();
    let left = x + 14;
    let top = y + 14;
    if (left + r.width > innerWidth - 8) left = x - r.width - 14;
    if (top + r.height > innerHeight - 8) top = y - r.height - 14;
    t.style.transform = 'translate(' + Math.max(8, left) + 'px,' + Math.max(8, top) + 'px)';
  },
  ocultar() { $('#tip').classList.remove('on'); }
};

function contar(el, hasta, formato) {
  const f = formato || fmt0;
  if (REDUCIR || !isFinite(hasta)) { el.textContent = f(hasta); return; }
  const desde = Number(el.dataset.v || 0);
  el.dataset.v = hasta;
  const t0 = performance.now();
  const dur = 700;
  const paso = t => {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 4);
    el.textContent = f(desde + (hasta - desde) * e);
    if (k < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

const Filtros = {
  DIMS: [
    { k: 'sector', t: 'Sector' },
    { k: 'operario', t: 'Operario' },
    { k: 'tipo', t: 'Tipo de trabajo' },
    { k: 'criticidad', t: 'Criticidad' },
    { k: 'estado', t: 'Estado' },
    { k: 'lugar', t: 'Lugar' }
  ],
  PRESETS: [
    { k: '7d', t: '7 d' }, { k: '30d', t: '30 d' }, { k: 'mes', t: 'Mes' },
    { k: 'trim', t: 'Trimestre' }, { k: 'anio', t: 'Año' }, { k: 'todo', t: 'Todo' }, { k: 'rango', t: 'Rango' }
  ],
  estado: null,
  inicial() {
    return { preset: 'todo', desde: '', hasta: '', grupo: '*', sector: [], operario: [], tipo: [], criticidad: [], estado: [], lugar: [] };
  },
  cargar() {
    const g = almacen.get('tcmp-filtros', null);
    this.estado = Object.assign(this.inicial(), g && typeof g === 'object' ? g : {});
    this.DIMS.forEach(d => { if (!Array.isArray(this.estado[d.k])) this.estado[d.k] = []; });
  },
  guardar() { almacen.set('tcmp-filtros', this.estado); },
  rango(F) {
    const f = F || this.estado;
    const h = hoy0();
    const fin = new Date(h.getTime() + DIA - 1);
    switch (f.preset) {
      case '7d': return { desde: new Date(h.getTime() - 6 * DIA), hasta: fin };
      case '30d': return { desde: new Date(h.getTime() - 29 * DIA), hasta: fin };
      case 'mes': return { desde: new Date(h.getFullYear(), h.getMonth(), 1), hasta: fin };
      case 'trim': return { desde: new Date(h.getTime() - 89 * DIA), hasta: fin };
      case 'anio': return { desde: new Date(h.getFullYear(), 0, 1), hasta: fin };
      case 'rango': {
        const d = f.desde ? new Date(f.desde + 'T00:00:00') : null;
        const hh = f.hasta ? new Date(f.hasta + 'T23:59:59') : null;
        return { desde: d, hasta: hh };
      }
      default: return { desde: null, hasta: null };
    }
  },
  anterior() {
    const r = this.rango();
    if (!r.desde || !r.hasta) return null;
    const largo = r.hasta.getTime() - r.desde.getTime();
    return { desde: new Date(r.desde.getTime() - largo - 1), hasta: new Date(r.desde.getTime() - 1) };
  },
  etiquetaPeriodo() {
    const r = this.rango();
    if (!r.desde && !r.hasta) return 'Todo el período';
    return (r.desde ? fmtF(r.desde) : 'inicio') + ' – ' + (r.hasta ? fmtF(r.hasta) : 'hoy');
  },
  activos() {
    const f = this.estado;
    return this.DIMS.reduce((n, d) => n + f[d.k].length, 0) + (f.grupo !== '*' ? 1 : 0) + (f.preset !== 'todo' ? 1 : 0);
  },
  alternar(dim, valor) {
    if (dim === 'grupo') {
      this.estado.grupo = this.estado.grupo === valor ? '*' : valor;
    } else {
      const a = this.estado[dim];
      const i = a.indexOf(valor);
      if (i >= 0) a.splice(i, 1); else a.push(valor);
    }
    this.cambio();
  },
  limpiar() {
    const p = { preset: this.estado.preset, desde: this.estado.desde, hasta: this.estado.hasta };
    this.estado = Object.assign(this.inicial(), p);
    this.cambio();
  },
  cambio() {
    this.guardar();
    document.dispatchEvent(new CustomEvent('filtros'));
  }
};
