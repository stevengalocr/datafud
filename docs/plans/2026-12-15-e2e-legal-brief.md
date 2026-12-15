# Task única · `test:e2e` verifica los legales del 15 de diciembre
Origen: pedido de Steven del 2026-12-15, vía controlador: «ampliar `scripts/e2e.mjs` para que verifique lo legal que entró hoy en el commit 83c7184» (términos 1.4 con derecho de retracto, privacidad 1.1 que nombra a Supabase, enlace a `/privacidad` en el formulario de contacto).
Proyecto: Datafud · repo `datafud` · rama `sistema-en-mesa-1-16` @ `83c7184` (no se cambia de rama)

## Qué

Sumar a `scripts/e2e.mjs` tres comprobaciones públicas (sin sesión, sin variables nuevas):

1. `/terminos` muestra `Versión 1.4` y la cláusula `Derecho de retracto`.
2. `/privacidad` muestra `Versión 1.1` y nombra a `Supabase`.
3. El formulario de contacto de la landing (`#contacto form`) tiene un enlace `a[href="/privacidad"]`.

## Por qué

- Hoy el script solo mira la landing (FAQ y #confianza), la carta de `/preview/cliente`, las rutas con sesión y el panel opcional (`scripts/e2e.mjs:48-125`). No toca `/terminos` ni `/privacidad`.
- La versión la fija cada página: `TERMS_VERSION = "1.4"` (`src/app/(legal)/terminos/page.tsx:29`) y `version="1.1"` (`src/app/(legal)/privacidad/page.tsx:116`). El retracto está en `terminos/page.tsx:93` («Derecho de retracto: como contratás a distancia…»); Supabase en `privacidad/page.tsx:71` («Supabase, Inc. (servidores en Estados Unidos…»).
- El enlace del formulario está en `src/components/marketing/v2/contact-form.tsx:140`.

## Archivos

- Dueño: `scripts/e2e.mjs` (único archivo de código que se toca). Se actualiza también su comentario de cabecera (líneas 6-8) para nombrar los legales.
- No se toca: nada de `src/`, ni `package.json`, ni la CI, ni `CLAUDE.md` (ver Conflictos 2).

## Interfaces que no se rompen

- Formato de salida: `  ok   <qué>`, `  FALLA <qué>` y la línea final `e2e: ok (N comprobaciones)` / `e2e: N fallas`; exit 1 si hay fallas (`e2e.mjs:135-138`). Todo pasa por `check(cond, que)`.
- Los bloques 2 a 4 no cambian. Sin dependencias nuevas (solo `@playwright/test`, ya está).

## Cómo escribirlo (indicaciones concretas)

- **No usar `page.content()` para las versiones.** `legal-page.tsx:43` es `Versión {version} · vigente desde el {updated}`: React mete comentarios `<!-- -->` entre los nodos de texto en el HTML del servidor, así que `/Versión 1\.4/` sobre el HTML falla aunque la página esté bien. Usar `await page.locator("main").textContent()` (ignora comentarios y también el `text-transform` del CSS, a diferencia de `innerText`) y normalizar espacios: `.replace(/\s+/g, " ")`.
- Regex de versión con borde: `/Versión 1\.4(?!\d)/` y `/Versión 1\.1(?!\d)/` (que `1.41` o `1.10` no pasen).
- Retracto: `/Derecho de retracto/`. Supabase: `/Supabase/`. Ambos sobre el `textContent` de `main` (no sobre toda la página: el pie y el nav no cuentan).
- Formulario: **acotar a `#contacto form`**. El pie de la landing ya enlaza `/privacidad` (`site-footer.tsx:118`), así que buscar el enlace en toda la página da un falso «ok». Contar con `page.locator('#contacto form a[href="/privacidad"]').count()`, no `isVisible()` (la sección entra con animación de `RevealOnView`).
- El chequeo 3 va dentro del bloque 1 (ya carga `/`); los chequeos 1 y 2, en un bloque nuevo «1b) Legales» con un `for` sobre las dos rutas, `waitUntil: "domcontentloaded"`, y verificar que `goto` devolvió status 200 (`check(res?.ok(), "/terminos responde 200")`).

Etiquetas exactas de las líneas de salida:

- `` `/terminos: Versión 1.4` `` · `` `/terminos: cláusula «Derecho de retracto»` ``
- `` `/privacidad: Versión 1.1` `` · `` `/privacidad: nombra a Supabase` ``
- `` `#contacto: el formulario enlaza /privacidad` ``

## Criterios de aceptación

1. Con un build actual de la rama, `npm run test:e2e` imprime las cinco etiquetas de arriba como `ok` y termina con `e2e: ok (…)` y exit 0 (con el formulario montado; ver Conflicto 1 si no).
2. Si se cambia a mano en un build de prueba `TERMS_VERSION` a `"1.5"`, la línea `/terminos: Versión 1.4` sale como `FALLA` y el exit es 1 (prueba negativa; no se commitea).
3. Las versiones se leen del `textContent` de `main`, no de `page.content()`.
4. El chequeo del formulario usa el selector `#contacto form a[href="/privacidad"]`.
5. `git diff --stat --ignore-cr-at-eol` muestra solo `scripts/e2e.mjs`; LF.
6. `npm run typecheck` y `npm run lint` en verde.

## Cómo se verifica

- Bruno (sin servidores): `node --check scripts/e2e.mjs` (sin salida, exit 0), `npm run typecheck`, `npm run lint`, `git diff --stat --ignore-cr-at-eol`.
- **Bruno no corre `npm run test:e2e`:** si no hay nada en `:3217`, el script levanta `next start` (`e2e.mjs:34-41`), y eso está prohibido para el equipo (ficha, «Comandos de verificación»). Lo corre el controlador o Steven: `npm run build && npm run test:e2e`. Salida esperada: las cinco líneas `ok` nuevas más las existentes.
- Inés revisa contra los criterios 3 y 4 leyendo el diff.

## Trampas que aplican

- Ficha, «Comandos de verificación»: nunca `next start` → el e2e lo corre el controlador.
- Ficha trampa 12 / `CLAUDE.md` «La landing es estática»: el formulario existe solo si `RESEND_API_KEY` estaba al hacer el build (`contact-section.tsx:14,64`; `src/lib/contact.ts:77-78`). Ver Conflicto 1.
- `CLAUDE.md`, «next start sirve el build viejo»: correr el e2e contra un `next start` viejo en `:3217` da falsos `FALLA` en las versiones (sirve 1.3/1.0). Si falla la versión, primero confirmar que el servidor es del build nuevo.
- Repo público (ficha trampa 13): nada en comentarios ni commit sobre por qué existen las cláusulas más allá de «verifica los legales 1.4 y 1.1».
- Commit sugerido: `test(e2e): verifica términos 1.4, privacidad 1.1 y el enlace del formulario`.

## Conflictos para el controlador

1. **El formulario no siempre se renderiza.** Sin `RESEND_API_KEY` en el build (lo normal en local y en la CI), `#contacto` no tiene `<form>` y el chequeo 3 fallaría siempre. Recomiendo: si `#contacto form` cuenta 0, no fallar; imprimir `  omitida #contacto: el formulario no se montó (build sin RESEND_API_KEY)` (lista nueva `omitidas`, que no cambia el exit) y, si cuenta ≥ 1, exigir el enlace. Costo si es equivocada: en builds sin la llave el enlace podría desaparecer sin que el e2e lo note; contra `E2E_BASE=https://datafud.com` (que sí tiene el formulario si la llave está en Vercel) se comprueba de verdad. Alternativa: fallar siempre sin formulario (obliga a buildear con una llave de prueba).
2. **Documentación desactualizada fuera del alcance:** `CLAUDE.md:54` dice «términos (versión 1.1…) y privacidad (1.0)» y `CLAUDE.md:37-39` describe `test:e2e` sin los legales; `src/lib/seo.ts:20` comenta «Términos 1.2… privacidad sigue en 1.0». Recomiendo: que Alma corrija `CLAUDE.md` en esta misma unidad y que `seo.ts` quede para otra (es código de la app). Costo si es equivocada: solo docs desfasadas.
3. **Ruta del brief:** el despacho lo pidió en `docs/plans/` (versionado), no en `.superpowers/sdd/`. Sin problema de contenido (no describe nada de seguridad), pero decidí si se commitea o se borra.

## Fuera de alcance

- Cambiar textos legales, `legal-page.tsx`, `contact-form.tsx` o `seo.ts`.
- Sumar el e2e a la CI.
- Verificar el resto de las cláusulas nuevas de 1.4 (link de pago con tarjeta en los términos, tope de responsabilidad).
