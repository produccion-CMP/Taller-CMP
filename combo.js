'use strict';

const Combo = {
  distancia(a, b) {
    if (a === b) return 0;
    if (!a.length || !b.length) return a.length || b.length;
    let prev = Array.from({ length: b.length + 1 }, (x, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  },
  parecido(valor, lista) {
    const k = Datos.clave(valor);
    if (k.length < 4) return '';
    let mejor = '';
    let d = 99;
    lista.forEach(x => {
      const kx = Datos.clave(x);
      if (kx === k) return;
      const dd = this.distancia(k, kx);
      if (dd < d) { d = dd; mejor = x; }
    });
    return d <= (k.length >= 10 ? 2 : 1) ? mejor : '';
  },
  prolijo(v) {
    const t = Datos.limpio(v);
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
  },

  crear(input, cfg) {
    const caja = document.createElement('div');
    caja.className = 'combo';
    input.parentNode.insertBefore(caja, input);
    caja.appendChild(input);
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-expanded', 'false');
    const flecha = document.createElement('button');
    flecha.type = 'button';
    flecha.className = 'combo-f';
    flecha.setAttribute('aria-label', 'Ver todas las opciones');
    flecha.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>';
    caja.appendChild(flecha);
    const lista = document.createElement('div');
    lista.className = 'combo-l';
    lista.setAttribute('role', 'listbox');
    caja.appendChild(lista);
    const aviso = document.createElement('div');
    aviso.className = 'combo-a';
    caja.after(aviso);
    let activo = -1;
    let visibles = [];

    const opciones = () => cfg.opciones();
    const valores = () => Array.from(new Set(opciones().map(o => o.v)));
    const exacta = v => opciones().find(o => Datos.clave(o.v) === Datos.clave(v));

    const pintar = todo => {
      const q = Datos.clave(input.value);
      const ops = opciones();
      const pref = cfg.prioridad ? cfg.prioridad() : '';
      visibles = (todo || !q ? ops : ops.filter(o => Datos.clave(o.v).includes(q) || (o.extra && Datos.clave(o.extra).includes(q))))
        .map(o => ({ o, r: (q && Datos.clave(o.v).startsWith(q) ? 0 : 1) + (pref && o.extra !== pref ? 2 : 0) }))
        .sort((a, b) => a.r - b.r || a.o.v.localeCompare(b.o.v, 'es'))
        .slice(0, todo ? 200 : 9).map(x => x.o);
      activo = -1;
      lista.innerHTML = visibles.length ? visibles.map((o, i) => '<div class="combo-o" role="option" data-i="' + i + '"><span>' + esc(o.v) + '</span>' + (o.extra ? '<small>' + esc(o.extra) + '</small>' : '') + '</div>').join('')
        : '<div class="combo-vacio">' + (cfg.vacio && !ops.length ? cfg.vacio() : 'Sin coincidencias') + '</div>';
      const conNuevo = cfg.nuevo && Nuevo.puede();
      const txt = this.prolijo(input.value);
      if (conNuevo) lista.innerHTML += '<div class="combo-o combo-nv" data-nv="1">' + ICON.mas + '<span>' + (txt && !exacta(txt) ? 'Agregar «' + esc(txt) + '» a la base' : 'Agregar nuevo…') + '</span></div>';
      lista.classList.add('on');
      input.setAttribute('aria-expanded', 'true');
      $$('.combo-o[data-i]', lista).forEach(el => el.onmousedown = e => { e.preventDefault(); elegir(visibles[Number(el.dataset.i)]); });
      const nv = $('.combo-nv', lista);
      if (nv) nv.onmousedown = e => { e.preventDefault(); cerrar(); cfg.nuevo.agregar(exacta(input.value) ? '' : this.prolijo(input.value)); };
    };
    const cerrar = () => { lista.classList.remove('on'); input.setAttribute('aria-expanded', 'false'); };
    const elegir = o => {
      input.value = o.v;
      cerrar();
      revisar();
      if (cfg.alElegir) cfg.alElegir(o);
    };
    const revisar = () => {
      const v = input.value.trim();
      aviso.innerHTML = '';
      aviso.className = 'combo-a';
      if (!v) return;
      const ex = exacta(v);
      if (ex) {
        if (ex.v !== v) input.value = ex.v;
        return;
      }
      const sim = this.parecido(v, valores());
      if (sim) {
        aviso.className = 'combo-a warn';
        aviso.innerHTML = '¿Quisiste decir <button type="button" class="combo-s">' + esc(sim) + '</button>?';
        $('.combo-s', aviso).onclick = () => { const o = opciones().find(x => x.v === sim); elegir(o || { v: sim }); };
      } else if (cfg.permitirNuevo) {
        aviso.className = 'combo-a nuevo';
        aviso.innerHTML = 'Nuevo: «' + esc(this.prolijo(v)) + '» se agregará a la base' + (cfg.textoNuevo ? ' ' + cfg.textoNuevo() : '');
      } else {
        aviso.className = 'combo-a warn';
        aviso.innerHTML = cfg.textoNoPermitido ? cfg.textoNoPermitido() : 'No está en la base validada. Elegí una opción de la lista o pedile al encargado que la agregue.';
      }
    };
    input.addEventListener('input', () => pintar(false));
    input.addEventListener('focus', () => pintar(false));
    input.addEventListener('blur', () => { setTimeout(cerrar, 120); input.value = this.prolijo(input.value); revisar(); });
    input.addEventListener('keydown', e => {
      const items = $$('.combo-o', lista);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!lista.classList.contains('on')) pintar(false);
        activo = Math.max(0, Math.min(items.length - 1, activo + (e.key === 'ArrowDown' ? 1 : -1)));
        items.forEach((el, i) => el.classList.toggle('act', i === activo));
        if (items[activo]) items[activo].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && lista.classList.contains('on') && activo >= 0) {
        e.preventDefault();
        if (items[activo] && items[activo].dataset.nv) { cerrar(); cfg.nuevo.agregar(exacta(input.value) ? '' : this.prolijo(input.value)); } else elegir(visibles[activo]);
      } else if (e.key === 'Escape') {
        cerrar();
      }
    });
    flecha.onmousedown = e => { e.preventDefault(); if (lista.classList.contains('on')) cerrar(); else { input.focus(); pintar(true); } };
    return { revisar, exacta, aviso, caja };
  }
};
