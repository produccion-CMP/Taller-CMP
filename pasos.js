'use strict';

const PasosUI = {
  color(e) {
    return e === 'Terminado' ? 'var(--ok)' : e === 'En curso' ? 'var(--accent)' : 'var(--faint)';
  },

  campo(o, id, valor, yo) {
    const ps = (o && o.pasos) || [];
    if (!ps.length) return '';
    const sug = valor !== undefined ? valor : ((Datos.pasoSugerido(o, yo) || {}).id || '');
    return '<label class="campo-f ancho pz-campo"><span>Paso de la OT</span><select id="' + id + '"><option value="">Sin paso específico</option>' +
      ps.map(x => '<option value="' + esc(x.id) + '"' + (x.id === sug ? ' selected' : '') + '>' + x.etapa + '. ' + esc(x.tarea) + ' · ' + esc(x.responsable || 'sin responsable') + (x.estado === 'Terminado' ? ' ✓' : x.estado === 'En curso' ? ' (en curso)' : '') + '</option>').join('') +
      '</select><small class="pz-aviso" id="' + id + 'Av" hidden></small></label>' + this.panel(o, sug, yo, id + 'Ver');
  },

  panel(o, destacado, yo, idCont) {
    const ps = (o && o.pasos) || [];
    if (!ps.length) return '';
    const et = Datos.etapaPendiente(o);
    const etapas = Array.from(new Set(ps.map(x => x.etapa))).sort((a, b) => a - b);
    const verTxt = puede('ver.registros');
    return '<div class="pz-ver"' + (idCont ? ' id="' + idCont + '"' : '') + '>' + etapas.map(n => {
      const grupo = ps.filter(x => x.etapa === n);
      const hecho = grupo.every(x => x.estado === 'Terminado');
      return '<div class="pzv-et' + (hecho ? ' hecho' : n === et ? ' actual' : '') + '"><span class="pzv-n num">' + n + '</span><div class="pzv-l">' + grupo.map(x => {
        const ult = x.ultimo;
        const txt = ult && ult.avance && (verTxt || ult.avance) ? ult.avance : '';
        const est = x.horasEst ? ' / ' + fmt1(x.horasEst) : '';
        return '<div class="pzv' + (x.id === destacado ? ' dest' : '') + (yo && x.responsable === yo ? ' mio' : '') + '" data-paso="' + esc(x.id) + '">' +
          '<i style="background:' + this.color(x.estado) + '"></i><div><div class="pzv-h"><b>' + esc(x.tarea) + '</b><span class="num">' + fmt1(x.horas) + est + ' h</span></div>' +
          '<small>' + esc([x.responsable || 'sin responsable', x.maquina && Datos.clave(x.maquina) !== 'ninguna' ? x.maquina : '', x.estado].filter(Boolean).join(' · ')) + (ult ? ' · último ' + fmtFC(ult.fecha) : '') + '</small>' +
          (txt ? '<p>«' + esc(txt.length > 140 ? txt.slice(0, 139) + '…' : txt) + '»</p>' : '') + '</div></div>';
      }).join('') + '</div></div>';
    }).join('') + '</div>';
  },

  enlazar(raiz, id, o) {
    const s = $('#' + id, raiz);
    if (!s) return;
    const act = () => {
      const x = (o.pasos || []).find(z => z.id === s.value);
      const av = $('#' + id + 'Av', raiz);
      const msg = Datos.avisoPaso(o, x);
      av.hidden = !msg && !(x && x.estado === 'Terminado');
      av.textContent = msg ? '⚠ ' + msg + '. Podés registrar igual.' : x && x.estado === 'Terminado' ? 'Este paso figura terminado: si registrás, vuelve a «En curso» (salvo que elijas «Paso terminado»).' : '';
      $$('#' + id + 'Ver .pzv', raiz).forEach(el => el.classList.toggle('dest', el.dataset.paso === s.value));
    };
    s.addEventListener('change', act);
    act();
  },

  misPasos(yo) {
    if (!yo) return [];
    return App.M.pasos.filter(x => x.responsable === yo && x.estado !== 'Terminado').map(x => ({ x, o: App.M.ots.find(z => z.id === x.ot) }))
      .filter(z => z.o && z.o.abierta && !z.o.sinId)
      .sort((a, b) => (a.o.fecha || 0) - (b.o.fecha || 0) || a.x.etapa - b.x.etapa);
  }
};
