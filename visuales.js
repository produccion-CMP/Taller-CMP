'use strict';

const Visual = {
  ICONOS: {
    torno: '<rect x="2" y="16" width="20" height="3" rx="1"/><circle cx="6" cy="11" r="3.2"/><path d="M9.2 11h7.3M16.5 9v4M19 9.5v3"/><path d="M4 19v2M20 19v2"/>',
    fresadora: '<path d="M7 3h7v4H7z"/><path d="M10.5 7v5"/><path d="M9 12h3l-.5 2.5h-2z"/><path d="M4 17h16M6 17v4M18 17v4"/><path d="M14 5h5v12"/>',
    soldadora: '<path d="M4 20l8-8"/><path d="M12 12l3-3 2 2-3 3z"/><path d="M17 7l2-2M19.5 9.5H22M14.5 4.5V2M18 3l1.2 1.2"/><path d="M3 21h4"/>',
    sierra: '<circle cx="7" cy="8" r="4"/><circle cx="17" cy="8" r="4"/><path d="M7 4h10M7 12h10"/><path d="M4 18h16M7 18v3M17 18v3"/><path d="M12 12v6"/>',
    prensa: '<path d="M4 3h16v4H4zM6 7v14M18 7v14"/><path d="M12 7v6"/><path d="M9 13h6v2H9z"/><path d="M8 19h8"/>',
    limadora: '<path d="M3 8h13v4H3z"/><path d="M16 10h5"/><path d="M19 12v3l-1.5 1"/><path d="M5 12v9M14 12v9M3 21h13"/>',
    mortajadora: '<path d="M6 3h12v5H6z"/><path d="M12 8v6"/><path d="M11 14h2v3h-2z"/><path d="M4 19h16M7 19v2M17 19v2"/>',
    perforadora: '<path d="M8 3h9v5H8z"/><path d="M16 8v13M12.5 8v4"/><path d="M12.5 12l-.8 2.5h1.6z"/><path d="M8 17h8M6 21h12"/>',
    amoladora: '<circle cx="8" cy="12" r="5"/><circle cx="8" cy="12" r="1.5"/><path d="M13 12h8M18 10v4"/>',
    generica: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>'
  },
  iconoDe(nombre, elegido) {
    if (elegido && this.ICONOS[elegido]) return elegido;
    const k = Datos.clave(nombre);
    if (/torno/.test(k)) return 'torno';
    if (/fresa/.test(k)) return 'fresadora';
    if (/sold/.test(k)) return 'soldadora';
    if (/sierra/.test(k)) return 'sierra';
    if (/prensa/.test(k)) return 'prensa';
    if (/limad/.test(k)) return 'limadora';
    if (/mortaj/.test(k)) return 'mortajadora';
    if (/perfor|taladr|agujer/.test(k)) return 'perforadora';
    if (/amol|esmeril/.test(k)) return 'amoladora';
    return 'generica';
  },
  icono(clave) {
    return '<svg class="ico-maq" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (this.ICONOS[clave] || this.ICONOS.generica) + '</svg>';
  },

  velocimetro(pct, color) {
    const v = pct == null ? 0 : Math.max(0, Math.min(1.1, pct));
    const R = 46;
    const L = Math.PI * R;
    const zona = (a, b, c) => '<path d="' + this.arco(a, b, R + 9) + '" stroke="' + c + '" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>';
    const ang = -90 + Math.min(1, v) * 180;
    return '<svg class="velo" viewBox="0 0 120 72" aria-hidden="true">' +
      zona(0, 0.7, '#1fae8c') + zona(0.7, 0.9, '#dd9c12') + zona(0.9, 1, '#dc3c3d') +
      '<path d="' + this.arco(0, 1, R) + '" class="velo-pista" stroke-width="10" fill="none" stroke-linecap="round"/>' +
      (pct == null ? '' : '<path d="' + this.arco(0, 1, R) + '" stroke="' + color + '" stroke-width="10" fill="none" stroke-linecap="round" class="velo-arco" stroke-dasharray="' + L.toFixed(1) + '" stroke-dashoffset="' + L.toFixed(1) + '" data-objetivo="' + (L * (1 - Math.min(1, v))).toFixed(1) + '"/>') +
      '<g class="velo-aguja" style="--ang:' + (pct == null ? -90 : ang) + 'deg"><path d="M60 64 L58.2 64 L60 24 L61.8 64 Z" fill="currentColor"/><circle cx="60" cy="64" r="4" fill="currentColor"/></g>' +
      '</svg>';
  },
  arco(a, b, r) {
    const p = t => { const ang = Math.PI * (1 - t); return [60 + r * Math.cos(ang), 64 - r * Math.sin(ang)]; };
    const [x1, y1] = p(a);
    const [x2, y2] = p(b);
    return 'M' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' A' + r + ' ' + r + ' 0 0 1 ' + x2.toFixed(2) + ' ' + y2.toFixed(2);
  },
  animar(raiz) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      $$('.velo-arco', raiz).forEach(a => a.setAttribute('stroke-dashoffset', a.dataset.objetivo));
      $$('.velo-aguja', raiz).forEach(g => g.classList.add('on'));
    }));
  },

  cajas(filas, T) {
    if (!filas.length) return vacio('No hay OT entregadas con fecha programada en el período');
    const W = 640;
    const izq = 112;
    const der = 190;
    const alto = 38;
    const H = filas.length * alto + 34;
    const maxD = Math.max(1, ...filas.map(f => f.st.max));
    const tope = [1, 3, 7, 15, 30, 60, 120, 240, 480].find(x => x >= maxD) || maxD;
    const lx = d => izq + (Math.log10(1 + d) / Math.log10(1 + tope)) * (W - izq - der);
    const ticks = [0, 1, 3, 7, 15, 30, 60, 120, 240, 480].filter(x => x <= tope);
    let s = '<svg class="cajas" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Días de entrega por tipo de trabajo">';
    ticks.forEach(tk => { const x = lx(tk); s += '<line x1="' + x + '" x2="' + x + '" y1="6" y2="' + (H - 24) + '" class="cj-grilla"/><text x="' + x + '" y="' + (H - 8) + '" class="cj-eje" text-anchor="middle">' + tk + '</text>'; });
    filas.forEach((f, i) => {
      const y = 10 + i * alto + alto / 2 - 4;
      const c = f.color;
      const st = f.st;
      const info = esc(f.nombre) + '|' + st.n + '|' + fmt1(st.min) + '|' + fmt1(st.q1) + '|' + fmt1(st.med) + '|' + fmt1(st.q3) + '|' + fmt1(st.max) + '|' + fmt1(st.media);
      s += '<g class="cj-fila" data-info="' + info + '" style="--i:' + i + '">' +
        '<rect x="0" y="' + (y - alto / 2 + 4) + '" width="' + W + '" height="' + (alto - 2) + '" class="cj-hit"/>' +
        '<text x="' + (izq - 10) + '" y="' + (y + 4) + '" text-anchor="end" class="cj-tipo">' + esc(f.nombre) + '</text>';
      if (st.n >= 2) {
        s += '<line x1="' + lx(st.bigoteMin) + '" x2="' + lx(st.bigoteMax) + '" y1="' + y + '" y2="' + y + '" stroke="' + c + '" stroke-width="1.5"/>' +
          '<line x1="' + lx(st.bigoteMin) + '" x2="' + lx(st.bigoteMin) + '" y1="' + (y - 6) + '" y2="' + (y + 6) + '" stroke="' + c + '" stroke-width="1.5"/>' +
          '<line x1="' + lx(st.bigoteMax) + '" x2="' + lx(st.bigoteMax) + '" y1="' + (y - 6) + '" y2="' + (y + 6) + '" stroke="' + c + '" stroke-width="1.5"/>' +
          '<rect class="cj-caja" x="' + lx(st.q1) + '" y="' + (y - 10) + '" width="' + Math.max(3, lx(st.q3) - lx(st.q1)) + '" height="20" rx="4" fill="' + c + '" fill-opacity=".22" stroke="' + c + '" stroke-width="1.5"/>' +
          '<line x1="' + lx(st.med) + '" x2="' + lx(st.med) + '" y1="' + (y - 10) + '" y2="' + (y + 10) + '" stroke="' + c + '" stroke-width="2.5"/>';
        st.atipicos.forEach(a => { s += '<circle cx="' + lx(a) + '" cy="' + y + '" r="3.2" fill="none" stroke="' + c + '" stroke-width="1.5"/>'; });
      } else {
        s += '<circle cx="' + lx(st.med) + '" cy="' + y + '" r="4" fill="' + c + '"/>';
      }
      s += '<path d="M' + lx(st.media) + ' ' + (y - 5) + ' l5 5 l-5 5 l-5 -5 z" class="cj-media"/>' +
        '<text x="' + (W - der + 8) + '" y="' + (y + 4) + '" class="cj-dato">x̄ ' + fmt1(st.media) + ' d · med ' + fmt1(st.med) + ' · n ' + st.n + '</text></g>';
    });
    s += '</svg><div class="cj-ley"><span><i class="cj-l-caja"></i>50 % central</span><span><i class="cj-l-med"></i>mediana</span><span><i class="cj-l-media"></i>media</span><span><i class="cj-l-out"></i>atípico</span></div>';
    return s;
  },
  enlazarCajas(raiz) {
    $$('.cj-fila', raiz).forEach(g => {
      const [n, cnt, mn, q1, med, q3, mx, me] = g.dataset.info.split('|');
      const html = '<div class="tip-t">' + n + ' · ' + cnt + ' OT</div>' + [['Mínimo', mn], ['Q1', q1], ['Mediana', med], ['Q3', q3], ['Máximo', mx], ['Media', me]].map(x => '<div class="tip-fila"><span>' + x[0] + '</span><b>' + x[1] + ' d</b></div>').join('');
      g.onmouseenter = e => Tip.mostrar(html, e.clientX, e.clientY);
      g.onmousemove = e => Tip.mostrar(html, e.clientX, e.clientY);
      g.onmouseleave = () => Tip.ocultar();
    });
  }
};
