---
name: carta-desde-foto
description: Pasa el menú de un restaurante desde fotos o capturas (carta impresa, PDF, historias de Instagram, Google Maps) a la hoja de DataFud (menu.csv + carta.json) y arma la muestra para un prospecto o la carta de un cliente. Usar cuando Steven diga «armá la muestra de <local>», «pasá este menú», «carta desde foto», o cuando el satélite Prospectos de GaloDeVibes pida una muestra.
---

# Carta desde foto (DataFud)

Convierte fotos de un menú en `entregas/.../menu.csv` y `carta.json`, sin inventar nada, y deja lista
la muestra (`npm run muestra`) o la carta de un cliente (`scripts/carta-nueva.mjs`).

## Antes de empezar

1. ¿Es **muestra** (prospecto, 3 a 6 platillos, nunca se publica) o **carta de cliente** (todo el
   menú, ya pagó la implementación)? Si no está claro, es muestra.
2. Leé `docs/ventas/MUESTRA-PROSPECTO.md` (muestra) o la página del vault
   `02-Proyectos/Datafud/Entrega-De-Una-Carta.md` (cliente). Límites del plan Carta en `PRICING`
   (`src/lib/constants.ts`): 60 platillos, 5 categorías, 2 idiomas.

## Pasar el menú

- Leé cada foto completa. Copiá **nombre y precio exactos**; un precio que no se lee con certeza
  no se adivina: ese platillo no entra (muestra) o se marca para preguntarle al local (cliente).
- Precios sin símbolos ni separadores (`3800`, `8.50`). Moneda en `carta.json`.
- Categorías como las usa el local, con su traducción: `Casados|Meals`. En una muestra, de 1 a 3
  categorías con los platillos más reconocibles.
- Descripción corta (una línea) solo si el menú la trae o si el nombre solo no dice qué es.
- Inglés natural para turistas; los nombres típicos se dejan y se explican («Casado» → «Chicken
  casado», «Gallo pinto» se queda).
- Colores: del logo o del perfil del local, en `#rrggbb`. Sin logo, no se inventa uno.
- Fotos solo del propio local; nunca de banco ni generadas. Sin fotos, la columna `foto` va vacía.

## Armar

- Muestra: carpeta `entregas/muestras/<local>/`, slug `muestra-<local>`, sin `codigo_qr`.
  `npm run muestra -- muestra-<local>` y revisá las capturas (portada, platillos, inglés) antes de
  dárselas a Steven. Verificá que el repo quedó sin cambios en `src/content/cartas`.
- Cliente: carpeta `entregas/<slug>/`, `codigo_qr` nuevo (6 caracteres, sin 0, 1, l ni i, nunca
  reutilizado), `node scripts/carta-nueva.mjs <slug> --dry-run` y después sin `--dry-run`, y el
  resto de la entrega.

## Lo que nunca

- Inventar platillos, precios, fotos, reseñas o datos del local.
- Publicar o commitear una muestra.
- Decirle al cliente cómo se hizo: no se nombran herramientas ni «inteligencia artificial» en
  mensajes, capturas o propuestas. Para el cliente, DataFud arma su carta.
