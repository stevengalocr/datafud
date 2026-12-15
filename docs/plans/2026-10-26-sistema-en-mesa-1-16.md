# 1.16.0 · Sistema en mesa completo (plan)

Fecha: 2026-10-26 · Rama: `sistema-en-mesa-1-16` · Pedido de Steven (2026-10-26): dejar la base del
plan Estándar y Empresarial lista antes de salir a prospectar, sin tocar el núcleo de la venta
(landing, precios, condiciones, plan Carta).

## Por qué

La Carta (plan de entrada) está para cobrar. Lo que separa al sistema con pedidos de uno que un
restaurante de servicio completo pueda usar son cuatro faltas que ningún local real perdona:

1. **Opciones y extras por platillo** («sin cebolla» va en la nota, pero «tamaño grande +₡800» o
   «elegí el acompañamiento» no tenían dónde ir).
2. **Cargo por servicio** (10 % en Costa Rica) en el total que ve el comensal y el tablero.
3. **Vista de cocina** a pantalla completa, con aviso sonoro al entrar una orden.
4. **Llamar al salonero y pedir la cuenta** desde la mesa.

Y una pieza chica del «te lo montamos nosotros»: **hoja de QR imprimible** con todas las mesas.

## Decisiones (D-071 a D-075)

- **D-071 · Opciones en el platillo, no en tablas nuevas.** `products.modifiers jsonb` (grupos con
  `min`/`max` y opciones con precio extra y disponibilidad) validado por `modifiers_ok()` en un
  CHECK. Sin tablas nuevas no hay RLS, FK ni permisos nuevos que abrir: el aislamiento sigue siendo
  el del platillo. Tope: 6 grupos, 12 opciones por grupo. `place_order` valida la elección contra
  la base (regla 4: nunca un precio del navegador) y guarda la foto en `order_items.options`.
- **D-072 · Cargo por servicio configurable.** `tenant_settings.service_pct` (0 a 20, por defecto
  0) y `orders.service_amount`. `place_order` lo calcula sobre el subtotal, redondeado a la moneda
  (colones sin céntimos). Los precios del menú no cambian: el cargo se muestra aparte.
- **D-073 · Llamados desde la mesa en la fila de la mesa.** `tables.service_call` (`waiter` o
  `bill`) y `tables.service_call_at`, escritos solo por la RPC `call_service` (security definer,
  como `place_order`), que exige plan con pedidos y no se repite dentro de 30 s. El panel los
  atiende con un `update` normal (RLS de `tables`).
- **D-074 · Vista de cocina en el panel.** `/dashboard/cocina`: pendientes y en preparación en
  tarjetas grandes, minutos de espera, opciones y notas a la vista, dos botones (Empezar, Listo),
  pantalla completa y sonido opcional (lo activa una persona: los navegadores no suenan solos).
- **D-075 · Nada de la oferta cambia.** Landing, precios, plan Carta, términos y kit de venta se
  quedan como están. Lo nuevo vive en el panel, la carta del comensal y las demos de `/preview`.
  Ningún texto para el cliente dice cómo se construye el producto.

## Esquema (schema.sql 1.16)

Repartido en las secciones donde vive cada tabla (1 a 4: `add column if not exists`), la 5 (`modifiers_ok`), la 7b (RPC), la 11 (permisos) y la 14b (CHECK); idempotente y sobre una base con datos:

| Tabla | Columna | Regla (CHECK, sección 14b) |
|---|---|---|
| products | `modifiers jsonb not null default '[]'` | `modifiers_ok(modifiers)` |
| order_items | `options jsonb not null default '[]'` | arreglo de como mucho 40 elementos |
| tenant_settings | `service_pct numeric(4,2) not null default 0` | entre 0 y 20 |
| orders | `service_amount numeric(12,2) not null default 0` | `>= 0` |
| tables | `service_call text`, `service_call_at timestamptz` | `service_call in ('waiter','bill')` |

Funciones: `modifiers_ok(jsonb)` (immutable, solo para quien escribe), `call_service(text, uuid,
text)` (anon y authenticated). `get_menu` devuelve `modifiers`, `service_pct` y `service_calls`.
`place_order` acepta `options` por línea (ids de opción) y rechaza con `datafud:options_invalid`.
`verify.sql` sube de 51 a 58 filas.

## Código

- Comensal (`/m`): hoja de opciones al agregar un platillo con grupos, carrito por línea
  (platillo + opciones), servicio en el total, botones «Llamar al salonero» y «Pedir la cuenta».
- Panel: editor de opciones en el platillo (con «copiar de otro platillo»), opciones y servicio en
  el tablero, avisos de mesas que llaman, `/dashboard/cocina`, cargo por servicio en
  Configuración, `/dashboard/tables/imprimir`.
- Demos `/preview/cliente` y `/preview/dashboard` con opciones, servicio y un llamado de mesa.

## Cómo se verifica

- `npm run test:esquema`: schema.sql dos veces, verify 58/58, aislamiento y, nuevo: opciones
  válidas e inválidas, precio con extras, servicio redondeado, `call_service` (mesa ajena, plan
  Carta, repetición) y los CHECK.
- typecheck, lint, build, `test:carta`, `test:auth`, `qa:landing`.
- Navegador (Playwright) sobre `/preview/cliente` y `/preview/dashboard`: opciones, carrito, total
  con servicio, llamados, a 375 y 1280 px.

## Orden de salida (regla del repo: el esquema va antes que la app)

1. Steven aplica `supabase/schema.sql` en el SQL Editor de producción y corre `verify.sql`: 58 de
   58 en `true`.
2. Avisa en cualquier sesión («ya apliqué el esquema 1.16») y se hace el squash-merge de esta rama
   a `main` (Vercel despliega solo).
3. La oleada de pruebas suma: un platillo con opciones, un pedido con extras, el servicio en el
   total, un llamado de mesa y la vista de cocina con sonido.
