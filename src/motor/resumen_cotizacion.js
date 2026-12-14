/**
 * COTIZAP · resumen_cotizacion.js — La cotización en dos formas cortas: un texto para mandar por chat o correo y un CSV para Excel.
 *
 * Ambos salen de las MISMAS filas que la propuesta impresa (filasPropuesta: las partidas calculadas que no quedaron agotadas por
 * armados, más las automáticas como el sobrante) y de los mismos totales del motor (res.totales): ninguna cifra se vuelve a calcular.
 * Sin DOM: lo que depende de la pantalla (título de la partida, formato de dinero y de fecha) llega en `opc`.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.COTIZAP = root.COTIZAP || {};
    root.COTIZAP.resumenCotizacion = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_PARTIDAS_TEXTO = 12;
  const BOM = '﻿';

  /** La cantidad con que se cotizó una partida (en soportería automática la calcula el motor, no la captura el usuario). */
  function cantidadDe(p, f) {
    return f && f.ok && f.entrada ? f.entrada.cantidad : p.cantidad;
  }

  /**
   * Las filas de la propuesta: [{ f, p, automatica }]. Las del usuario que se calcularon y no se agotaron en un armado, y al final
   * las automáticas (sobrante de comprar piezas enteras; su `p` es la propia fila).
   */
  function filasPropuesta(cot, res) {
    const propias = res.partidas
      .map((f, i) => ({ f, p: cot.partidas[i] || f.entrada, automatica: false }))
      .filter((x) => x.f.ok && !x.f.agotada_por_armados);
    const auto = (res.automaticas || []).map((f) => ({ f, p: f, automatica: true }));
    return [...propias, ...auto];
  }

  const dinero = (opc) => (opc && opc.mxn) || ((x) => `$${Number(x).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  const tituloDe = (opc) => (opc && opc.titulo) || ((p) => p.descripcion || p.familia || '');
  const nombreFila = (x, titulo) => (x.automatica ? x.f.descripcion : titulo(x.p));
  const pctTxt = (x) => `${Number((x * 100).toFixed(2)).toLocaleString('es-MX', { maximumFractionDigits: 2 })} %`;

  function fechaTexto(iso, opc) {
    if (!iso) return '';
    if (opc && opc.fechaLarga) return opc.fechaLarga(iso);
    const d = new Date(`${iso}T12:00:00`);
    return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  /** Texto plano para chat o correo. opc: { titulo(p), mxn(x), fechaLarga(iso) }. */
  function resumenTexto(cot, res, opc) {
    const mxn = dinero(opc);
    const titulo = tituloDe(opc);
    const T = res.totales;
    const L = [];
    const proyecto = String(cot.proyecto || '').replace(/\s+/g, ' ').trim();
    L.push(proyecto ? `Cotización — ${proyecto}` : 'Cotización');
    if (cot.cliente) L.push(`Cliente: ${String(cot.cliente).replace(/\s+/g, ' ').trim()}`);
    const fecha = fechaTexto(cot.fecha, opc);
    if (fecha) L.push(`Fecha: ${fecha}`);
    const vig = Number.isFinite(cot.vigencia_dias) && cot.vigencia_dias > 0 ? Math.min(3650, Math.round(cot.vigencia_dias)) : 0;
    if (vig) L.push(`Vigencia: ${vig} días naturales`);
    L.push('');

    let filas = filasPropuesta(cot, res).map((x) => ({ desc: nombreFila(x, titulo).replace(/\s+/g, ' ').trim(), cant: Number(cantidadDe(x.p, x.f)) || 0, unit: x.f.precio.unitario, importe: x.f.precio.importe, n: 1 }));
    const total = filas.length;
    if (total > MAX_PARTIDAS_TEXTO) {
      // las partidas iguales (misma descripción y mismo precio unitario) se juntan en un renglón
      const grupos = new Map();
      filas.forEach((r) => {
        const k = `${r.desc}\u0000${r.unit}`;
        const g = grupos.get(k);
        if (g) { g.cant += r.cant; g.importe += r.importe; g.n += 1; } else grupos.set(k, { ...r });
      });
      filas = [...grupos.values()];
    }
    const mostradas = filas.slice(0, MAX_PARTIDAS_TEXTO);
    const resto = filas.slice(MAX_PARTIDAS_TEXTO);
    mostradas.forEach((r) => L.push(`${r.cant} × ${r.desc} — ${mxn(r.importe)}`));
    if (resto.length) {
      const nResto = resto.reduce((s, r) => s + r.n, 0);
      L.push(`… y ${nResto} ${nResto === 1 ? 'partida más' : 'partidas más'} (${mxn(resto.reduce((s, r) => s + r.importe, 0))}): ver propuesta`);
    }
    L.push('');
    L.push(`Subtotal: ${mxn(T.subtotal)}`);
    if (T.descuento > 0) L.push(`Descuento (${pctTxt(T.descuento_pct)}): −${mxn(T.descuento)}`);
    L.push(`IVA (${pctTxt(T.iva_pct)}): ${mxn(T.iva)}`);
    L.push(`Total: ${mxn(T.total)}`);
    // cierto porque el total suma sólo las filas de esta lista
    const errores = T.n_partidas_error || 0;
    L.push('');
    L.push(errores ? `Precios en MXN, sin incluir lo que no esté en esta lista (${errores} ${errores === 1 ? 'partida con error no se cotizó' : 'partidas con error no se cotizaron'}).` : 'Precios en MXN, sin incluir lo que no esté en esta lista.');
    return L.join('\n');
  }

  /** Una celda de texto: comillas dobladas y, si empieza con = + - @ (o tabulador o retorno), una comilla antes para que Excel no la lea como fórmula. */
  function celdaTexto(s) {
    const t = s === undefined || s === null ? '' : String(s);
    const seguro = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
    return `"${seguro.replace(/"/g, '""')}"`;
  }
  const num2 = (x) => (Number.isFinite(x) ? Number(x).toFixed(2) : '');
  const cantidadCsv = (x) => (Number.isInteger(x) ? String(x) : num2(x));

  /** CSV de la cotización (con BOM, comas, CRLF). opc: { titulo(p) }. */
  function resumenCsv(cot, res, opc) {
    const titulo = tituloDe(opc);
    const T = res.totales;
    const filas = [['Partida', 'Descripción', 'Cantidad', 'Precio unitario', 'Importe (sin IVA)'].map(celdaTexto).join(',')];
    filasPropuesta(cot, res).forEach((x, i) => {
      filas.push([String(i + 1), celdaTexto(nombreFila(x, titulo)), cantidadCsv(Number(cantidadDe(x.p, x.f)) || 0), num2(x.f.precio.unitario), num2(x.f.precio.importe)].join(','));
    });
    const resumen = (nombre, valor) => ['', celdaTexto(nombre), '', '', num2(valor)].join(',');
    filas.push(resumen('Subtotal', T.subtotal));
    filas.push(resumen('Descuento', -T.descuento));
    filas.push(resumen('Subtotal neto', T.subtotal_neto));
    filas.push(resumen('IVA', T.iva));
    filas.push(resumen('Total', T.total));
    return `${BOM}${filas.join('\r\n')}\r\n`;
  }

  return { filasPropuesta, cantidadDe, resumenTexto, resumenCsv, MAX_PARTIDAS_TEXTO };
}));
