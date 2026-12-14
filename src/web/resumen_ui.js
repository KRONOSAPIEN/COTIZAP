/**
 * COTIZAP · web/resumen_ui.js — Los botones «Copiar resumen» y «Exportar CSV» de la cotización detallada.
 *
 * «Copiar resumen» pone en el portapapeles el texto corto para WhatsApp o correo; si el visor no deja copiar (el artefacto), abre un
 * diálogo con el texto ya seleccionado. «Exportar CSV» baja el archivo igual que la lista de fabricación: con un enlace de descarga
 * en el navegador y, en el artefacto (COTIZAP_ENTORNO_ARTIFACT), con la capacidad `downloads`, que pide confirmación al usuario.
 * Depende de app.js (W.estadoApp, W.toast, W.tituloPartida, W.fechaLarga) y de motor/resumen_cotizacion.js.
 */
(function (root) {
  'use strict';

  const C = root.COTIZAP;
  const W = C.web;
  const $ = (s, r) => (r || document).querySelector(s);
  const ARTEFACTO = !!root.COTIZAP_ENTORNO_ARTIFACT;

  const MENSAJES = {
    vacio: 'No hay partidas calculadas que resumir: agregue una partida o corrija las que tienen error.',
    copiado: 'Resumen copiado',
    guardado: (nombre) => `CSV guardado: ${nombre}.`,
    cancelado: 'Descarga cancelada: no se guardó el CSV.',
    noDisponible: 'En este visor no se puede descargar el CSV. Abra COTIZAP en su navegador (el archivo cotizap.html) y descárguelo desde ahí, o use «Copiar resumen».',
    muchas: 'Demasiadas descargas seguidas: espere unos segundos y vuelva a intentarlo.',
    fallo: 'No se pudo guardar el CSV. Vuelva a intentarlo.',
    seleccionado: 'Texto seleccionado: cópielo con Ctrl+C',
  };

  const opciones = () => ({ titulo: W.tituloPartida, mxn: W.mxn, fechaLarga: W.fechaLarga });
  const hayPartidas = () => {
    const est = W.estadoApp;
    return !!(est && est.res && C.resumenCotizacion.filasPropuesta(est.cot, est.res).length);
  };

  function texto() { const est = W.estadoApp; return C.resumenCotizacion.resumenTexto(est.cot, est.res, opciones()); }
  function csv() { const est = W.estadoApp; return C.resumenCotizacion.resumenCsv(est.cot, est.res, opciones()); }

  /** Habilita o deshabilita los botones según haya algo que resumir (con la razón en el título). */
  function render() {
    const hay = hayPartidas();
    ['#btn-copiar-resumen', '#btn-csv-resumen'].forEach((s) => {
      const b = $(s);
      if (!b) return;
      b.disabled = !hay;
      if (!hay) b.title = 'Agregue al menos una partida calculada para usar este botón';
      else b.title = s === '#btn-copiar-resumen' ? 'Un texto corto con las partidas y el total, listo para WhatsApp o correo' : 'Las partidas y los totales de la propuesta en un archivo para Excel';
    });
  }

  function abrirDialogo(t) {
    const dlg = $('#dlg-resumen');
    const area = $('#resumen-texto');
    area.value = t;
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    area.focus(); area.select();
    area.scrollTop = 0; // al seleccionar todo el área baja al final: se vuelve al inicio
  }

  async function copiarResumen() {
    if (!hayPartidas()) { W.toast(MENSAJES.vacio); return; }
    const t = texto();
    try {
      await root.navigator.clipboard.writeText(t);
      W.toast(MENSAJES.copiado);
    } catch (e) { abrirDialogo(t); }
  }

  /** La capacidad `downloads` del artefacto (se pide al pulsar, no al abrir); null si no existe o no se concede. */
  async function capacidadDescargas() {
    try {
      if (!root.claude || typeof root.claude.use !== 'function') return null;
      return (await root.claude.use('downloads')) || null;
    } catch (e) { return null; }
  }

  let ocupado = false;
  async function exportarCsv() {
    if (ocupado) return;
    if (!hayPartidas()) { W.toast(MENSAJES.vacio); return; }
    ocupado = true;
    try {
      const est = W.estadoApp;
      const datos = csv();
      const nombre = `cotizap-${est.cot.fecha || new Date().toISOString().slice(0, 10)}.csv`;
      if (!ARTEFACTO) {
        W.bajarArchivo(datos, nombre, 'text/csv;charset=utf-8');
        W.toast(MENSAJES.guardado(nombre));
        return;
      }
      const d = await capacidadDescargas();
      if (!d || typeof d.save !== 'function') { W.toast(MENSAJES.noDisponible); return; }
      try {
        await d.save({ filename: nombre, data: new root.TextEncoder().encode(datos) });
        W.toast(MENSAJES.guardado(nombre));
      } catch (err) {
        const codigo = err && err.code;
        if (codigo === 'declined') W.toast(MENSAJES.cancelado);
        else if (codigo === 'rate_limited') W.toast(MENSAJES.muchas);
        else if (codigo === 'unavailable' || codigo === 'not_granted') W.toast(MENSAJES.noDisponible);
        else W.toast(MENSAJES.fallo);
      }
    } finally { ocupado = false; }
  }

  function iniciar() {
    const a = $('#btn-copiar-resumen');
    const b = $('#btn-csv-resumen');
    if (a) a.addEventListener('click', copiarResumen);
    if (b) b.addEventListener('click', exportarCsv);
    const dlg = $('#dlg-resumen');
    if (!dlg) return;
    const cerrar = () => dlg.close();
    $('#resumen-x').addEventListener('click', cerrar);
    $('#resumen-cerrar').addEventListener('click', cerrar);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) cerrar(); });
    $('#resumen-copiar').addEventListener('click', async () => {
      const area = $('#resumen-texto');
      try { await root.navigator.clipboard.writeText(area.value); W.toast(MENSAJES.copiado); dlg.close(); } catch (e) {
        area.focus(); area.select();
        try { if (document.execCommand('copy')) { W.toast(MENSAJES.copiado); dlg.close(); return; } } catch (e2) { /* sin permiso: queda seleccionado */ }
        W.toast(MENSAJES.seleccionado);
      }
    });
    render();
  }

  W.resumenUI = { render, copiarResumen, exportarCsv, MENSAJES };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
}(typeof self !== 'undefined' ? self : this));
