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

  cajas(filas, T, ancho) {
    if (!filas.length) return vacio('No hay OT entregadas con fecha programada en el período');
    const W = Math.max(560, Math.round(ancho || 900));
    const H = 360;
    const izq = 46, der = 16, arr = 18, abj = 62;
    const maxD = Math.max(1, ...filas.map(f => f.st.max));
    const tope = [1, 3, 7, 15, 30, 60, 120, 240, 480].find(x => x >= maxD) || maxD;
    const ly = d => arr + (1 - Math.log10(1 + Math.max(0, d)) / Math.log10(1 + tope)) * (H - arr - abj);
    const ticks = [0, 1, 3, 7, 15, 30, 60, 120, 240, 480].filter(x => x <= tope);
    const slot = (W - izq - der) / filas.length;
    const bw = Math.min(64, slot * 0.32);
    const dato = (x, y, txt, cls) => '<text x="' + x + '" y="' + (y + 3.5) + '" class="' + (cls || 'cj-dato') + '">' + txt + '</text>';
    let s = '<svg class="cajas" width="100%" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Días de entrega por tipo de trabajo">';
    ticks.forEach(tk => { const y = ly(tk); s += '<line x1="' + izq + '" x2="' + (W - der) + '" y1="' + y + '" y2="' + y + '" class="cj-grilla"/><text x="' + (izq - 8) + '" y="' + (y + 3.5) + '" class="cj-eje" text-anchor="end">' + tk + '</text>'; });
    s += '<text x="12" y="' + ((H - abj + arr) / 2) + '" class="cj-eje" text-anchor="middle" transform="rotate(-90 12 ' + ((H - abj + arr) / 2) + ')">días (escala log.)</text>';
    filas.forEach((f, i) => {
      const cx = izq + slot * i + slot / 2;
      const c = f.color;
      const st = f.st;
      const xd = cx + bw / 2 + 7;
      const info = esc(f.nombre) + '|' + st.n + '|' + fmt1(st.min) + '|' + fmt1(st.q1) + '|' + fmt1(st.med) + '|' + fmt1(st.q3) + '|' + fmt1(st.max) + '|' + fmt1(st.media);
      s += '<g class="cj-fila" data-info="' + info + '" style="--i:' + i + '">' +
        '<rect x="' + (izq + slot * i + 2) + '" y="' + (arr - 8) + '" width="' + (slot - 4) + '" height="' + (H - arr + 4) + '" rx="8" class="cj-hit"/>' +
        '<text x="' + cx + '" y="' + (H - abj + 22) + '" text-anchor="middle" class="cj-tipo">' + esc(f.nombre) + '</text>' +
        '<text x="' + cx + '" y="' + (H - abj + 38) + '" text-anchor="middle" class="cj-sub">' + st.n + ' OT · x̄ ' + fmt1(st.media) + ' d</text>';
      const etiq = [];
      if (st.n >= 2) {
        s += '<line x1="' + cx + '" x2="' + cx + '" y1="' + ly(st.bigoteMax) + '" y2="' + ly(st.q3) + '" stroke="' + c + '" stroke-width="1.5"/>' +
          '<line x1="' + cx + '" x2="' + cx + '" y1="' + ly(st.q1) + '" y2="' + ly(st.bigoteMin) + '" stroke="' + c + '" stroke-width="1.5"/>' +
          '<line x1="' + (cx - bw / 4) + '" x2="' + (cx + bw / 4) + '" y1="' + ly(st.bigoteMax) + '" y2="' + ly(st.bigoteMax) + '" stroke="' + c + '" stroke-width="1.5"/>' +
          '<line x1="' + (cx - bw / 4) + '" x2="' + (cx + bw / 4) + '" y1="' + ly(st.bigoteMin) + '" y2="' + ly(st.bigoteMin) + '" stroke="' + c + '" stroke-width="1.5"/>' +
          '<rect class="cj-caja" x="' + (cx - bw / 2) + '" y="' + ly(st.q3) + '" width="' + bw + '" height="' + Math.max(3, ly(st.q1) - ly(st.q3)) + '" rx="4" fill="' + c + '" fill-opacity=".22" stroke="' + c + '" stroke-width="1.5"/>' +
          '<line x1="' + (cx - bw / 2) + '" x2="' + (cx + bw / 2) + '" y1="' + ly(st.med) + '" y2="' + ly(st.med) + '" stroke="' + c + '" stroke-width="2.5"/>';
        st.atipicos.forEach(a => { s += '<circle cx="' + cx + '" cy="' + ly(a) + '" r="3.4" fill="' + T.superficie + '" stroke="' + c + '" stroke-width="1.5"/>'; });
        const outs = Array.from(new Set(st.atipicos.map(a => Math.round(a * 10) / 10)));
        outs.forEach(a => etiq.push([ly(a), fmt1(a), 'cj-dato cj-out']));
        etiq.push([ly(st.bigoteMax), 'máx ' + fmt1(st.bigoteMax)], [ly(st.q3), 'Q3 ' + fmt1(st.q3)], [ly(st.med), 'med ' + fmt1(st.med), 'cj-dato cj-med'], [ly(st.q1), 'Q1 ' + fmt1(st.q1)], [ly(st.bigoteMin), 'mín ' + fmt1(st.bigoteMin)]);
      } else {
        s += '<circle cx="' + cx + '" cy="' + ly(st.med) + '" r="5" fill="' + c + '"/>';
        etiq.push([ly(st.med), fmt1(st.med) + ' d', 'cj-dato cj-med']);
      }
      s += '<path d="M' + cx + ' ' + (ly(st.media) - 5) + ' l5 5 l-5 5 l-5 -5 z" class="cj-media"/>' + (st.n >= 2 ? '<text x="' + (cx - bw / 2 - 7) + '" y="' + (ly(st.media) + 3.5) + '" text-anchor="end" class="cj-dato cj-mm">x̄ ' + fmt1(st.media) + '</text>' : '');
      const yMed = ly(st.med);
      const fil = etiq.filter(e => /cj-med/.test(e[2] || '') || Math.abs(e[0] - yMed) > 2).filter((e, k, arr) => arr.findIndex(x => Math.abs(x[0] - e[0]) < 1 && x[1].replace(/^\D+/, '') === e[1].replace(/^\D+/, '')) === k).sort((x, y) => x[0] - y[0]);
      let ult = -99;
      fil.forEach(e => { const y = Math.max(e[0], ult + 11.5); s += dato(xd, y, e[1], e[2]); ult = y; });
      s += '</g>';
    });
    s += '</svg><div class="cj-ley"><span><i class="cj-l-caja"></i>50 % central (Q1–Q3)</span><span><i class="cj-l-med"></i>mediana</span><span><i class="cj-l-media"></i>media</span><span><i class="cj-l-out"></i>atípico</span><span class="cj-eje-t">bigotes hasta 1,5 × rango intercuartil</span></div>';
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
