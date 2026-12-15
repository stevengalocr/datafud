// Prueba de la parte pura de opciones y extras (src/lib/modifiers.ts, 1.16.0): la forma que acepta
// el panel, el carrito por línea y el total con servicio, que tiene que dar lo mismo que place_order.
// npm run test:opciones · sin red ni base. Node 22.6+ (tipos quitados con --experimental-strip-types).
import assert from "node:assert/strict";
import {
  firstIncompleteGroup,
  lineKey,
  modifiersSchema,
  optionsExtra,
  orderTotals,
  parseLineKey,
  readModifiers,
  selectionIsValid,
} from "../src/lib/modifiers.ts";

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const op = (n: number, es: string, price = 0, available = true) => ({ id: U(n), name_i18n: { es }, price, available });
const grupos = [
  { id: U(1), name_i18n: { es: "Tamaño" }, min: 1, max: 1, options: [op(11, "Regular"), op(12, "Grande", 800)] },
  { id: U(2), name_i18n: { es: "Extras" }, min: 0, max: 2, options: [op(21, "Queso", 500), op(22, "Aguacate", 700, false)] },
];

// La forma: lo mismo que modifiers_ok de schema.sql.
assert.equal(modifiersSchema.safeParse(grupos).success, true, "grupos válidos");
assert.equal(modifiersSchema.safeParse([{ ...grupos[0], max: 3 }]).success, false, "el máximo no pasa las opciones");
assert.equal(modifiersSchema.safeParse([{ ...grupos[0], min: 2, max: 1 }]).success, false, "el mínimo no pasa el máximo");
assert.equal(modifiersSchema.safeParse([grupos[0], { ...grupos[1], id: U(1) }]).success, false, "ids sin repetir");
assert.equal(modifiersSchema.safeParse([{ ...grupos[0], extra: 1 }]).success, false, "sin claves de más");
assert.equal(modifiersSchema.safeParse([{ ...grupos[0], options: [] }]).success, false, "un grupo lleva opciones");
assert.equal(modifiersSchema.safeParse([{ ...grupos[0], id: "x" }]).success, false, "ids uuid");
assert.equal(modifiersSchema.safeParse(Array.from({ length: 7 }, (_, i) => ({ ...grupos[0], id: U(100 + i), options: [op(200 + i, "a")] }))).success, false, "hasta 6 grupos");
assert.deepEqual(readModifiers({ no: "es arreglo" }), [], "lo que no cuadra se ignora");
assert.deepEqual(
  readModifiers([{ ...grupos[0], name_i18n: { es: " Tamaño ", en: "" } }])[0].name_i18n,
  { es: "Tamaño" },
  "nombres sin espacios y sin idiomas vacíos"
);

// El carrito: una línea por platillo + opciones, en cualquier orden de elección.
assert.equal(lineKey("p"), "p");
assert.equal(lineKey("p", [U(21), U(12)]), lineKey("p", [U(12), U(21)]), "la clave no depende del orden");
assert.deepEqual(parseLineKey(lineKey("p", [U(21), U(12)])), { productId: "p", optionIds: [U(12), U(21)] });

// La elección: la misma regla que place_order.
assert.equal(selectionIsValid(grupos, [U(11)]), true, "solo el obligatorio");
assert.equal(selectionIsValid(grupos, [U(12), U(21)]), true, "obligatorio + extra");
assert.equal(selectionIsValid(grupos, []), false, "falta el obligatorio");
assert.equal(selectionIsValid(grupos, [U(11), U(12)]), false, "más del máximo");
assert.equal(selectionIsValid(grupos, [U(11), U(22)]), false, "una agotada");
assert.equal(selectionIsValid(grupos, [U(11), U(999)]), false, "una que no es del platillo");
assert.equal(selectionIsValid(grupos, [U(11), U(11)]), false, "repetida");
assert.equal(selectionIsValid([], []), true, "sin grupos, sin opciones");
assert.equal(firstIncompleteGroup(grupos, [U(21)])?.id, U(1), "dice qué grupo falta");
assert.equal(optionsExtra(grupos, [U(12), U(21)]), 1300, "suma de extras");

// Totales: iguales a place_order (colones enteros; dólares con céntimos; mitad hacia arriba).
assert.deepEqual(orderTotals(9600, 10, 0), { subtotal: 9600, service: 960, total: 10560 }, "el caso de test:esquema");
assert.deepEqual(orderTotals(3500, 7.5, 0), { subtotal: 3500, service: 263, total: 3763 }, "262,5 → 263 en colones");
assert.deepEqual(orderTotals(1.45, 10, 2), { subtotal: 1.45, service: 0.15, total: 1.6 }, "0,145 → 0,15 en dólares");
assert.deepEqual(orderTotals(4200, 0, 0), { subtotal: 4200, service: 0, total: 4200 }, "sin servicio");
// Barrido contra la cuenta exacta que hace Postgres (enteros de céntimos y medios puntos).
for (let cents = 1; cents <= 30_000; cents += 7) {
  for (let halves = 0; halves <= 40; halves++) {
    const exacta = Math.floor((cents * halves + 100) / 200); // round(x/200), x >= 0, mitad hacia arriba
    const r = orderTotals(cents / 100, halves / 2, 2);
    assert.equal(Math.round(r.service * 100), exacta, `servicio de ${cents / 100} al ${halves / 2} %`);
    assert.equal(Math.round(r.total * 100), cents + exacta, "total = subtotal + servicio");
  }
}

console.log("opciones: ok (forma, carrito por línea, elección y totales iguales a place_order)");
