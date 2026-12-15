# Muestra para un prospecto · DataFud

> La muestra es el gancho del primer contacto: «te armamos gratis cómo se vería tu carta con 3 o 4
> platillos de tu menú». Se arma en minutos y **nunca se publica**: el menú es de un local que
> todavía no es cliente. Precios, plazos y condiciones salen de `PRICING` y del
> [kit de prospección](KIT-PROSPECCION.md); este archivo es solo el cómo.

## Qué se le manda

Dos o tres capturas de su carta en un teléfono (`muestra-1-portada.png`, `muestra-2-platillos.png`
y, si tiene turistas, `muestra-3-ingles.png`), por el mismo canal donde contestó. Nunca un enlace:
la muestra no vive en datafud.com.

Mensaje que acompaña (voseo, plural, sin precio si no lo pidió):

> ¡Listo! Así se vería la carta de <local> en el celular de tus clientes. Es una muestra con 4
> platillos; la carta completa lleva todo tu menú, tus fotos y tu logo, y la montamos nosotros en
> 48 horas hábiles. ¿Te cuento cómo funciona?

## Cómo se arma (unos 10 minutos)

1. **Menú del local.** Una foto o captura de su carta (Instagram, Google Maps, la que manden por
   WhatsApp). Se eligen de 3 a 6 platillos que se lean bien y sean lo más pedido.
2. **La hoja.** En `entregas/muestras/<local>/` (carpeta fuera de git):
   - `menu.csv` con las columnas de siempre: `categoria,nombre_es,nombre_en,desc_es,desc_en,precio,foto`.
     La categoría admite `Español|English`. Si no hay fotos, la columna `foto` va vacía.
   - `carta.json`: `nombre`, `moneda` (CRC o USD), `idiomas` (`["es","en"]` si recibe turistas),
     `color_primario` y `color_acento` (tomados de su logo o de su perfil). **Sin `codigo_qr`.**
   - `fotos/` solo con fotos que el mismo local publicó, y solo si se ven bien. Nunca fotos de
     banco ni imágenes generadas (D-049 a D-051).
3. **Un comando:** `npm run muestra -- muestra-<local>`. Arma la carta en la copia local, la abre
   en un teléfono simulado, guarda las capturas en la misma carpeta y **la deshace**. Si al final
   avisa que quedaron cambios en `src/content/cartas`, se descartan antes de cualquier commit.

## Reglas

- **Nada inventado.** Cada nombre y cada precio se copian tal cual del menú del local. Lo que no
  se lee en la foto no entra (se elige otro platillo). La traducción al inglés es la única parte
  que agrega DataFud.
- **Sin publicar y sin guardar en git.** La muestra vive en `entregas/` y se borra cuando el local
  dice que no o pasa a cliente (entonces se arma su carta de verdad con `carta-nueva`).
- **Cómo se hace no se cuenta.** Para el cliente, DataFud arma la carta; no se nombran
  herramientas, procesos internos ni «inteligencia artificial» en mensajes, capturas o propuestas.
- **El primer mensaje no lleva precio.** El precio va cuando el local pregunta o responde a la
  muestra.
- **El primer mensaje siempre cierra con la página** (Steven, 2026-10-27), en su propia línea:
  «Si quieren más información o ver cómo funciona, nuestra página es datafud.com.»

## Desde una foto, con Claude Code

En el repo, la skill `carta-desde-foto` (`.claude/skills/carta-desde-foto/SKILL.md`) lee la foto
del menú, escribe `menu.csv` y `carta.json` con estas reglas y corre `npm run muestra`. Para la
carta completa de un cliente que ya pagó, la misma skill escribe la hoja y se sigue con
`carta-nueva.mjs` y el resto de
[la entrega de una Carta](../../../obsidian/Cerebro2.0/02-Proyectos/Datafud/Entrega-De-Una-Carta.md).
