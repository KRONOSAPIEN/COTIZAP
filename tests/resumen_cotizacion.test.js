'use strict';
/**
 * Resumen de la cotización (src/motor/resumen_cotizacion.js): el texto para chat o correo y el CSV salen de las mismas filas que la
 * propuesta impresa y de los totales del motor; el texto cabe en ~40 renglones y el CSV se abre bien en Excel es-MX.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { crearMaestros } = require('../src/datos/maestros');
const E = require('../src/datos/ejemplos');
const C = require('../src/motor/cotizador');
const A = require('../src/motor/armados');
const R = require('../src/motor/resumen_cotizacion');

const M = crearMaestros();
const mxn = (x) => `$${x.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const opc = { titulo: (p) => p.descripcion || p.familia, mxn };

const casos = () => [['casoControlGastos', E.casoControlGastos()], ['pedidoDucteria', E.pedidoDucteria()]];

/** Lee el CSV de vuelta: [[celda…]…] (comillas dobladas, CRLF). */
function leerCsv(t) {
  assert.equal(t.charCodeAt(0), 0xFEFF, 'empieza con BOM');
  const filas = [];
  let fila = []; let cel = ''; let q = false;
  const s = t.slice(1);
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (q) { if (c === '"' && s[i + 1] === '"') { cel += '"'; i += 1; } else if (c === '"') q = false; else cel += c; } else if (c === '"') q = true;
    else if (c === ',') { fila.push(cel); cel = ''; } else if (c === '\r' && s[i + 1] === '\n') { fila.push(cel); filas.push(fila); fila = []; cel = ''; i += 1; } else cel += c;
  }
  assert.equal(cel, ''); assert.equal(fila.length, 0, 'termina en CRLF');
  return filas;
}

test('Resumen: las filas de la propuesta son las del motor menos las agotadas por armados, más las automáticas', () => {
  casos().forEach(([nombre, cot]) => {
    const res = C.cotizar(cot, M);
    const esperadas = [
      ...res.partidas.filter((f) => f.ok && !f.agotada_por_armados),
      ...(res.automaticas || []),
    ];
    const filas = R.filasPropuesta(cot, res);
    assert.equal(filas.length, esperadas.length, nombre);
    filas.forEach((x, i) => assert.equal(x.f, esperadas[i], nombre));
    assert.equal(filas.filter((x) => x.automatica).length, (res.automaticas || []).length);
    // el CSV trae exactamente esas filas, más cinco de totales y el encabezado
    assert.equal(leerCsv(R.resumenCsv(cot, res, opc)).length, esperadas.length + 6, nombre);
    // y suman el subtotal del motor
    const suma = filas.reduce((s, x) => s + x.f.precio.importe, 0);
    assert.ok(Math.abs(suma - res.totales.subtotal) < 0.01 * filas.length, `${nombre}: ${suma} vs ${res.totales.subtotal}`);
  });
});

test('Resumen: con armados las partidas agotadas no salen en la propuesta, ni en el texto ni en el CSV', () => {
  const cot = E.pedidoDucteria();
  cot.partidas.forEach((p, i) => { p.id = `p${i}`; });
  for (let ronda = 0; ronda < 6; ronda += 1) {
    const nuevas = A.sugerirArmados(cot, C.cotizar(cot, M), M);
    if (!nuevas.length) break;
    nuevas.forEach((s) => A.armar(cot, s.piezas, s.n, M));
  }
  const res = C.cotizar(cot, M);
  const agotadas = res.partidas.filter((f) => f.ok && f.agotada_por_armados).length;
  const filas = R.filasPropuesta(cot, res);
  assert.equal(filas.length, res.partidas.filter((f) => f.ok).length - agotadas + (res.automaticas || []).length);
  assert.ok(!filas.some((x) => x.f.agotada_por_armados));
  assert.match(R.resumenTexto(cot, res, opc), new RegExp(`Total: \\${mxn(res.totales.total)}`));
});

test('Resumen texto: encabezado, totales del motor y a lo más ~40 renglones aun con 38 partidas', () => {
  casos().forEach(([nombre, cot]) => {
    cot.cliente = 'Cliente de prueba'; cot.proyecto = 'Proyecto de prueba'; cot.fecha = '2026-10-07'; cot.vigencia_dias = 15;
    const res = C.cotizar(cot, M);
    const t = R.resumenTexto(cot, res, opc);
    const L = t.split('\n');
    assert.equal(L[0], 'Cotización — Proyecto de prueba');
    assert.equal(L[1], 'Cliente: Cliente de prueba');
    assert.match(L[2], /^Fecha: 7 de octubre de 2026$/);
    assert.equal(L[3], 'Vigencia: 15 días naturales');
    assert.ok(L.length <= 40, `${nombre}: ${L.length} renglones`);
    const T = res.totales;
    assert.ok(L.includes(`Subtotal: ${mxn(T.subtotal)}`));
    assert.ok(L.some((l) => l.startsWith('IVA (') && l.endsWith(mxn(T.iva))));
    assert.equal(L.filter((l) => l.startsWith('Total: '))[0], `Total: ${mxn(T.total)}`);
    assert.equal(L[L.length - 1].startsWith('Precios en MXN'), true);
    assert.ok(/^\d+ × .+ — \$/.test(L[5]), L[5]);
  });
});

test('Resumen texto: más de 12 partidas se agrupan por descripción y avisan cuántas faltan; el total no cambia', () => {
  const cot = E.pedidoDucteria();
  const res = C.cotizar(cot, M);
  const L = R.resumenTexto(cot, res, opc).split('\n');
  const masLinea = L.find((l) => l.startsWith('… y '));
  assert.ok(masLinea, 'hay renglón de resto');
  assert.match(masLinea, /^… y \d+ partidas más \(\$[\d,.]+\): ver propuesta$/);
  assert.equal(L.filter((l) => /^\d+ × /.test(l)).length, R.MAX_PARTIDAS_TEXTO);
  assert.ok(L.includes(`Total: ${mxn(res.totales.total)}`));
  // dos partidas iguales con el mismo precio se juntan
  const cot2 = E.casoControlGastos();
  const res2 = C.cotizar(cot2, M);
  const filas = R.filasPropuesta(cot2, res2);
  assert.ok(filas.length > 0 && filas.length <= 14);
});

test('Resumen texto: sin cliente ni proyecto se omiten; con descuento hay renglón de descuento', () => {
  const cot = E.casoControlGastos();
  cot.cliente = ''; cot.proyecto = ''; cot.fecha = ''; cot.vigencia_dias = 0;
  const res = C.cotizar(cot, M);
  const L = R.resumenTexto(cot, res, opc).split('\n');
  assert.equal(L[0], 'Cotización');
  assert.ok(!L.some((l) => /^(Cliente|Fecha|Vigencia):/.test(l)));
  assert.ok(!L.some((l) => l.startsWith('Descuento')));
  const res3 = { ...res, totales: { ...res.totales, descuento: 100, descuento_pct: 0.05 } };
  assert.ok(R.resumenTexto(cot, res3, opc).split('\n').includes(`Descuento (5 %): −${mxn(100)}`));
});

test('Resumen CSV: BOM, comas, CRLF, acentos, 2 decimales y los totales del motor', () => {
  casos().forEach(([nombre, cot]) => {
    const res = C.cotizar(cot, M);
    const csv = R.resumenCsv(cot, res, opc);
    assert.ok(csv.startsWith('﻿"Partida","Descripción","Cantidad","Precio unitario","Importe (sin IVA)"\r\n'));
    assert.ok(csv.endsWith('\r\n'));
    assert.ok(!/[^\r]\n/.test(csv), 'sólo CRLF');
    const filas = leerCsv(csv);
    const T = res.totales;
    const cola = filas.slice(-5);
    assert.deepEqual(cola.map((f) => f[1]), ['Subtotal', 'Descuento', 'Subtotal neto', 'IVA', 'Total']);
    assert.deepEqual(cola.map((f) => Number(f[4])), [T.subtotal, -T.descuento, T.subtotal_neto, T.iva, T.total].map((x) => Number(x.toFixed(2))));
    const cuerpo = filas.slice(1, -5);
    cuerpo.forEach((f) => {
      assert.equal(f.length, 5);
      assert.match(f[3], /^\d+\.\d{2}$/);
      assert.match(f[4], /^\d+\.\d{2}$/);
    });
    const suma = cuerpo.reduce((s, f) => s + Number(f[4]), 0);
    assert.ok(Math.abs(suma - T.subtotal) < 0.01, `${nombre}: ${suma} vs ${T.subtotal}`);
    assert.ok(Math.abs(Number(cola[4][4]) - T.total) < 0.01);
  });
});

test('Resumen CSV: comillas dobladas, comas dentro del texto y protección contra fórmulas', () => {
  const cot = E.casoControlGastos();
  const res = C.cotizar(cot, M);
  const nombres = ['=SUMA(A1)', '+52 ducto', '-x', '@cmd', 'Codo 90° de 11″, "grueso" ñandú'];
  const titulos = new Map();
  R.filasPropuesta(cot, res).forEach((x, i) => titulos.set(x.p, nombres[i % nombres.length]));
  const csv = R.resumenCsv(cot, res, { titulo: (p) => titulos.get(p) });
  const filas = leerCsv(csv);
  const cuerpo = filas.slice(1, -5).map((f) => f[1]);
  assert.ok(cuerpo.includes("'=SUMA(A1)"));
  assert.ok(cuerpo.includes("'+52 ducto"));
  assert.ok(cuerpo.includes("'-x"));
  assert.ok(cuerpo.includes("'@cmd"));
  assert.ok(cuerpo.includes('Codo 90° de 11″, "grueso" ñandú'));
  assert.ok(csv.includes('"Codo 90° de 11″, ""grueso"" ñandú"'));
  // ninguna celda de texto empieza con un carácter de fórmula
  filas.forEach((f) => { if (f[1]) assert.ok(!/^[=+\-@]/.test(f[1])); });
  // el descuento (un importe negativo) es número, no texto: no lleva comilla
  assert.match(csv, /"Descuento",,,-?\d+\.\d{2}\r\n/);
});
