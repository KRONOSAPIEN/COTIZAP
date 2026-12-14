'use strict';
/**
 * Contexto que se lleva de una partida a la siguiente (web/esquemas.js · contextoDe): «Guardar y agregar otra» y el cambio de
 * familia en el diálogo. Lleva material, calibre, unión, diámetros…; nunca cantidad, longitudes, ángulos ni un campo que la
 * familia de destino no define.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = { COTIZAP: { web: { MM_IN: 25.4 }, validacion: require('../src/motor/validacion'), cotizador: require('../src/motor/cotizador') } };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'web', 'esquemas.js'), 'utf8'), { self: raiz });
const W = raiz.COTIZAP.web;
const plano = (x) => JSON.parse(JSON.stringify(x)); // el motor y el esquema viven en contextos distintos

const codo = {
  familia: 'CODO', cantidad: 4, descripcion: 'Codo 5″', D_mm: 127, theta_deg: 90, k_R: 1.5, material_id: 'GALVANIZADO', calibre: 22,
  ref_diametro: 'EXTERIOR', tipo_union: 'BRIDADO', bridas_aparte: true, clase_sellado: 'B', ubicacion: 'EXTERIOR', extremos_sin_brida: ['A'],
};

test('codo Ø5 galvanizado cal. 22 con bridas aparte: el tramo recto siguiente arranca con su diámetro, material y unión', () => {
  const ctx = plano(W.contextoDe(codo, 'RECTO'));
  assert.equal(ctx.D_mm, 127);
  assert.equal(ctx.material_id, 'GALVANIZADO');
  assert.equal(ctx.calibre, 22);
  assert.equal(ctx.tipo_union, 'BRIDADO');
  assert.equal(ctx.bridas_aparte, true);
  assert.equal(ctx.ref_diametro, 'EXTERIOR');
  assert.equal(ctx.clase_sellado, 'B');
  assert.equal(ctx.ubicacion, 'EXTERIOR');
  for (const k of ['cantidad', 'descripcion', 'L_mm', 'theta_deg', 'k_R', 'extremos_sin_brida', 'familia']) assert.ok(!(k in ctx), `no lleva ${k}`);
  const nueva = { ...W.partidaNueva('RECTO'), ...ctx };
  assert.equal(nueva.cantidad, 1);
  assert.equal(nueva.L_mm, 3000, 'la longitud queda en la de una partida nueva');
});

test('una familia sin diámetro D_mm no recibe ese campo', () => {
  const ctx = plano(W.contextoDe(codo, 'COMPRADO'));
  assert.deepEqual(ctx, {}, 'comprado: ni diámetro ni material (no es de lámina)');
  const soporte = plano(W.contextoDe(codo, 'SOPORTE'));
  assert.ok(!('D_mm' in soporte) && !('material_id' in soporte));
  const pers = plano(W.contextoDe(codo, 'PERSONALIZADO'));
  assert.ok(!('D_mm' in pers), 'la personalizada usa D_ref_mm: no se le pasa D_mm');
  assert.equal(pers.material_id, 'GALVANIZADO');
});

test('los diámetros pasan a su par: reducción ⇄ tramo', () => {
  const red = { familia: 'REDUCCION', D1_mm: 304.8, D2_mm: 203.2, L_mm: 400, material_id: 'ACERO_CARBON', calibre: 16 };
  assert.equal(W.contextoDe(red, 'RECTO').D_mm, 304.8, 'el tramo que sigue a una reducción arranca en su diámetro mayor (D1)');
  assert.equal(W.contextoDe(red, 'REDUCCION').D2_mm, 203.2);
  const ctx = plano(W.contextoDe({ familia: 'RECTO', D_mm: 254 }, 'REDUCCION'));
  assert.equal(ctx.D1_mm, 254);
  assert.ok(!('D2_mm' in ctx), 'D2 sólo pasa de una reducción a otra');
  assert.equal(W.contextoDe(W.contextoDe(ctx, 'RECTO') && { familia: 'REDUCCION', ...ctx }, 'RECTO').D_mm, 254, 'ida y vuelta: el diámetro no cambia');
  assert.ok(!('L_mm' in W.contextoDe(red, 'REDUCCION')));
});

test('sección rectangular y espesor propio pasan sólo donde existen', () => {
  const rect = { familia: 'RECTO', forma: 'RECTANGULAR', a_mm: 600, b_mm: 400, L_mm: 2000, material_id: 'ACERO_CARBON', espesor_mm: 1.9 };
  const ctx = plano(W.contextoDe(rect, 'CODO'));
  assert.deepEqual([ctx.forma, ctx.a_mm, ctx.b_mm, ctx.espesor_mm], ['RECTANGULAR', 600, 400, 1.9]);
  assert.ok(!('L_mm' in ctx));
  const tapa = plano(W.contextoDe(rect, 'TAPA'));
  assert.ok(!('forma' in tapa) && !('a_mm' in tapa));
});

test('unión y bridas sueltas: no se les pasa la unión ni «bridas aparte»', () => {
  const union = plano(W.contextoDe(codo, 'UNION'));
  assert.ok(!('tipo_union' in union) && !('bridas_aparte' in union));
  const brida = plano(W.contextoDe(codo, 'BRIDA'));
  assert.ok(!('tipo_union' in brida) && !('extremos_sin_brida' in brida));
  assert.equal(brida.D_mm, 127);
});

test('desde una familia que no es de lámina no se lleva material', () => {
  const ctx = plano(W.contextoDe({ familia: 'COMPRADO', articulo_id: 'X', precio_compra_unitario: 5 }, 'RECTO'));
  assert.deepEqual(ctx, {});
  assert.deepEqual(plano(W.contextoDe(null, 'RECTO')), {});
  assert.deepEqual(plano(W.contextoDe(codo, 'NO_EXISTE')), {});
});
