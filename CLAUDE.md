# DataFud

SaaS multi-tenant de menú digital por QR/NFC para restaurantes, sodas y cafeterías de Latam.
Next.js 15 (App Router) + React 19 + TypeScript + Supabase (Postgres, Auth, RLS) + Tailwind 3.
Producción en Vercel (`datafud.com`, proyecto `datafud`). Versión en `package.json`.

**Etapa actual: backend encendido como base, sin clientes (D-063, 2026-10-03; antes "landing
primero", D-010).** Producción tiene Supabase (`us-east-1`) con `schema.sql` (1.7.0) aplicado y cuatro
variables en Vercel, solo en Production: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`NEXT_PUBLIC_SITE_URL` y `SUPABASE_SERVICE_ROLE_KEY` (Sensitive; solo la usa `createTenant`). `/login` y la ruta
privada muestran el formulario; `/admin` y `/dashboard` piden sesión. El P0 de los paneles
en Vercel («Esta página no cargó») quedó resuelto el 2026-10-03 (`6382835`): no era Supabase sino
la imagen OG (ver Trampas y `docs/plans/2026-10-04-paneles-en-vercel.md`). El registro público de Auth
está cerrado: los usuarios se crean a mano. La landing sigue siendo la fachada de venta (WhatsApp +
formulario); `/register` redirige a `/#contacto` y el nav no ofrece "Ingresar" hasta la prueba de
aislamiento con dos negocios (D-018). No prometas en la landing nada que no exista: ver `docs/MARKETING.md` §9.
Desde el loop "lista para vender" (2026-09-22, D-023 a D-031) la oferta se muestra en colones
primero, la landing tiene 8 secciones, hay tres guías de SEO local y el material de venta vive en
`docs/ventas/`. Desde el loop "oferta sólida" (2026-09-25, D-014 y D-039 a D-041) **una Carta se
entrega sin backend**: se publica desde `src/content/cartas/` en `/c/<slug>`, los QR impresos
entran por `/q/<código>`, el único canal público es WhatsApp y la web habla como empresa.
Desde el loop "imágenes" (1.3.1, D-049 a D-051) ninguna imagen muestra texto, precios, marcas
inventadas, personas ni comida generada; los renders de IA van en `public/renders/` con la
etiqueta "Render ilustrativo" (desde 2026-12-15 los de hardware dicen "Imagen ilustrativa": escenas realistas con el QR real compuesto) y todo QR dibujado decodifica a `https://datafud.com/q/demo26`.

## Comandos

- `npm run dev` — local en :3000 (sin `.env.local` cargan `/`, `/preview`, `/login` con aviso, legal).
- `npm run typecheck` · `npm run lint` · `npm run build` — los tres en verde antes de cada commit.
- `npm run qa:landing` — QA de la landing en navegador real (Playwright); ver `scripts/qa-landing.mjs`.
- `npm run test:carta` — prueba de la parte pura de «Pasar una Carta al sistema» (sin red ni base).
  `npm run test:auth` — la contraseña temporal del dueño. `npm run test:esquema` — `schema.sql` dos
  veces, `verify.sql` 59/59, el doble factor y el aislamiento por RLS sobre una Postgres en memoria (PGlite, con una
  réplica mínima de lo que trae Supabase). Un cambio en `schema.sql` o `verify.sql` la tiene que dejar
  en verde. `npm run test:opciones` — opciones y extras, carrito por línea y totales con servicio
  iguales a `place_order` (1.16.0). La CI (`.github/workflows/ci.yml`) corre typecheck, lint, las
  cuatro pruebas y el build en cada push. `npm run test:e2e` — punta a punta en Chromium (landing,
  carta con opciones y servicio, llamados, paneles sin sesión, y los legales: términos 1.4,
  privacidad 1.1 y el enlace del formulario de contacto a `/privacidad`, que se omite si el build
  no trae `RESEND_API_KEY`); con `E2E_EMAIL`/`E2E_PASSWORD` y
  `E2E_BASE` prueba también el panel de un local de prueba.
- `npm run test:panel` — los paneles con sesión (restaurante y super admin), la carta de una mesa y
  axe AA, contra `scripts/supabase-local.mjs`: un Supabase en memoria con `schema.sql` y RLS reales.
  Compila aparte en `.next-panel` (no pisa `.next`) y nunca toca producción. Un cambio en el panel o
  en la carta la tiene que dejar en verde. `PANEL_CAPTURAS=<carpeta>` guarda una captura de cada página.
- `npm run muestra -- muestra-<local>` — capturas de cómo se vería la carta de un prospecto, sin
  publicar nada (`docs/ventas/MUESTRA-PROSPECTO.md`). Arma la carta, la fotografía y la deshace.
- BD: `supabase/schema.sql` (idempotente, sin usuarios) → `supabase/verify.sql` (SQL Editor o psql). Solo en desarrollo:
  `psql "$DBURL" -v seed_password='<tu-contraseña>' -f supabase/seed.dev.sql`.

## Mapa

- `src/app/page.tsx` landing (hero → cómo funciona → demo → planes → hardware → por qué DataFud →
  preguntas → contacto) · `src/components/marketing/v2/` secciones, `guide-page.tsx` (plantilla de
  guías), `tracking.ts` (eventos + UTMs) y `meta-pixel.tsx` (solo con `NEXT_PUBLIC_META_PIXEL_ID`).
- `src/app/(marketing)/` guías de SEO local: `/menu-digital-costa-rica`, `/menu-digital-para-sodas`,
  `/menu-qr-restaurantes-turisticos`.
- `src/app/(auth)/` login (Server Component + `login-form.tsx`), register (redirige), `actions.ts`
  (login y logout), ruta privada del super admin (no enlazada, noindex).
- `src/app/(legal)/` términos (versión 1.4, con D-034 a D-038, D-047 y D-048) y privacidad (1.1);
  cifras y condiciones desde `PRICING` (`terms`).
- `src/app/dashboard/` panel del restaurante (desde 1.16.0 también `cocina/`, la vista de cocina, y
  `tables/imprimir/`, la hoja de QR) · `src/app/admin/` super admin · `src/app/m/[tenant]/[table]/`
  menú del comensal (RPC `get_menu` / `place_order` / `call_service`, `MenuClient` con `ordering`) ·
  `src/lib/modifiers.ts` opciones y extras (Zod igual a `modifiers_ok`, carrito, totales) ·
  `src/app/preview/` demo sin backend (`/preview/carta` es la que se enseña primero).
- `src/app/c/[slug]/` **Carta publicada sin backend** (D-040), estática desde `src/content/cartas/`
  (`CARTAS`, `cartaBySlug`, los 4 pasos de alta en `index.ts`); usa `MenuClient` con
  `ordering={false}`. `src/app/q/[code]/` **redirección de los QR y NFC impresos** (D-014), con los
  destinos en `src/content/qr.ts`: el código impreso es permanente y nunca se reutiliza.
  Cuando el local pasa a un plan con pedidos, «Pasar una Carta al sistema» (`/admin/tenants`,
  `importCarta` y `src/lib/carta-a-sistema.ts`) copia la carta a su local y `scripts/qr-mover.mjs`
  mueve el código impreso a `/m/<local>/<token>` (1.8.0).
- `src/lib/site.ts` contacto, `waProps`, redes, `leadsEmail` (destino interno del formulario, que
  nunca se renderiza) y `metaPixelId()` · `constants.ts` `PRICING`
  (CRC y USD, implementación por tipo, textos de garantía) y `TESTIMONIALS` ·
  `currency/format.ts` `formatCrc()` · `faq.ts` · `seo.ts` · `contact.ts` +
  `src/app/actions.ts` formulario · `turnstile.ts` · `env.ts` · `supabase/` clientes · `auth/` guardas.
- `supabase/schema.sql` tablas, RLS, RPC, vistas, monedas y planes · `seed.dev.sql` semillas de desarrollo.
- `docs/` PRODUCT (leer primero), USER_MANUAL, MARKETING, BRAND, CHANGELOG, `ventas/` (kit de
  prospección y contenido), `specs/`, `plans/`
  (estados e informes de los loops), `vault-sync/` (puente al vault, ver abajo).

## Reglas que no se rompen

1. El aislamiento entre negocios es RLS. Tabla nueva de negocio = `tenant_id` + índice + RLS + política
   `tenant_id = current_tenant_id() or is_super_admin()` + entrada en `verify.sql`.
2. Toda vista nueva lleva `with (security_invoker = true)` dentro del `create` y entra en la
   sección 11 de `schema.sql` (solo `select` para `authenticated` y `service_role`). Las tres de
   reportes ya lo cumplen (S1, 2026-10-03).
3. El rol `anon` nunca recibe políticas ni permisos sobre tablas. Solo RPC `security definer` con
   `search_path` fijo, `revoke all … from public` y `grant execute` explícito (hoy: `get_menu`,
   `place_order` y `call_service`). Los permisos de la Data API son explícitos (sección 11 de `schema.sql`): un
   proyecto nuevo de Supabase no los da solo. Tabla nueva = agregarla al `grant` de esa sección.
4. Nunca usar un `tenant_id` ni un precio que venga del navegador: `place_order` lee precios de
   `products` y guarda snapshots.
5. `createAdminClient()` (`service_role`) solo en `createTenant` (alta de local del super admin, autorizada
   por Steven el 2026-10-03), siempre después de verificar el rol en el servidor.
   `SUPABASE_SERVICE_ROLE_KEY` vive solo en el servidor (Vercel: Sensitive, sin `NEXT_PUBLIC_`).
   Para usarlo en otro lado, preguntar.
6. Precios y límites viven en `PRICING` (`src/lib/constants.ts`) y de ahí los leen planes, hero, FAQ,
   términos, JSON-LD y guías; deben coincidir con las semillas de planes de `schema.sql` (USD y
   límites). Colones con `formatCrc()` ("₡14 900", sin decimales). Actualizar también
   `docs/MARKETING.md`, `docs/PRODUCT.md` y `docs/ventas/`.
7. `schema.sql` sigue idempotente y **sin usuarios, correos ni contraseñas**. Las semillas de personas
   solo en `seed.dev.sql`, con contraseña por variable. La contraseña que hubo en el historial está
   quemada: no se reutiliza. Nunca reescribir el historial de git.
8. Los límites de Zod son los mismos que los CHECK de la sección 14b de `schema.sql`: se cambian
   juntos. Toda Server Action valida con Zod y devuelve un estado que la UI muestra: `ActionResult` de
   `src/lib/action-result.ts` (`ok` / `fail` / `zodFail` / `dbFail`). Nunca lanza hacia la interfaz
   ni devuelve el mensaje crudo de la base (S10, cerrado el 2026-10-03).
9. Marca: `docs/BRAND.md` y `.impeccable.md`. Iconos solo SVG (`src/components/ui/icon.tsx`). Sin
   emojis en UI, sin texto con degradado, sin `backdrop-blur`, voseo tico natural.
10. Honestidad comercial: en la landing no van "tiempo real", "24/7", "exportación", "trial",
    "crea tu cuenta", promesas de resultado ("más ventas", "más estrellas", "llená tus mesas") ni
    testimonios, logos o cifras inventados. **Precios iguales para todos (D-070):** sin oferta de
    fundadores, cupos ni "primeros locales", y nada que diga si hay muchos o pocos clientes. **Canal único (D-039):** el único contacto público es
    WhatsApp; ningún correo se muestra en la web, en los legales ni en JSON-LD, y no se agregan
    enlaces `mailto:`. **Voz de empresa (D-041):** se habla como DataFud y en plural, sin "proyecto
    chico", sin firma personal y sin "un producto de GaloDev"; eso no autoriza a inventar sociedad,
    cédula jurídica, equipo ni dirección, y los legales siguen nombrando a `SITE.legalResponsible`.
11. Cero secretos en código, docs o commits. Variables nuevas solo en `.env.example`, vacías. Toda
    función que dependa de una variable ausente degrada sin romper la página.

## Convenciones

- Server Components por defecto; `"use client"` solo con estado o eventos.
- Mutaciones en `actions.ts` junto a la ruta, con `revalidatePath` al final (los paneles) o estado
  devuelto por `useActionState` (landing).
- Contenido traducible en columnas `*_i18n` (jsonb); campos de formulario `name_es`, `name_en`, `name_pt`.
- Commits convencionales: `feat(scope):`, `fix:`, `docs:`, `design:`, `security:`, `release:`.
- Cada cambio visible entra en `docs/CHANGELOG.md` ("Unreleased"); cada release sube la versión.
- Cambios grandes: plan en `docs/plans/AAAA-MM-DD-tema.md` antes de codificar.
- Texto de UI y documentación en español de Latam.

## Trampas conocidas

- `test:e2e` usa lo que ya esté escuchando en el puerto 3217. Un `next start` viejo ahí sirve otro
  build y la carta «no responde»: correr con `E2E_BASE=http://localhost:<puerto libre>`.
- Los avisos (`useToast`) confirman; los errores de un formulario van junto al formulario.
- El middleware vive en `src/middleware.ts` (en la raíz Next lo ignoraba). Sin variables de Supabase
  no hace nada y solo cubre paneles, `/login` y la ruta privada. El build avisa que `supabase-js`
  usa `process.version` en el Edge Runtime: es conocido y no rompe.
- `verify.sql` es SQL puro (una tabla con `ok`); el super admin se crea con `supabase/super-admin.sql`.
- `NEXT_PUBLIC_SITE_URL` define la URL grabada en los QR (`dashboard/tables`); en producción debe
  ser `https://datafud.com`.
- `/preview` no toca la BD: que se vea bien ahí no prueba el flujo real.
- `next start` sirve el build que había cuando arrancó: una carta nueva en `/c/<slug>` da **404**
  hasta que se reinicia el proceso, aunque el `build` ya la haya generado. El síntoma parece un
  error del alta y no lo es.
- El alta y la baja de cartas se hacen con los scripts (`carta-nueva`, `carta-borrar`), no
  editando `src/content/cartas/index.ts` a mano. La baja deja el código de QR comentado en
  `src/content/qr.ts` **a propósito** y ese cambio se commitea (D-014).
- La landing es estática: lo que dependa de variables de entorno (formulario con `RESEND_API_KEY`,
  aviso de `/login`, Turnstile) se decide en el build. Cambiar una variable en Vercel exige redeploy.
- Las fotos reales del hardware (`public/hardware/<código>.webp`) se detectan en el build:
  subirlas exige redeploy.
- El caché local de `next/image` (`.next/cache/images`) se indexa por URL, no por contenido, y
  `next build` no lo limpia: al reemplazar una imagen con el **mismo nombre**, local sigue
  sirviendo la vieja. Borrar esa carpeta antes de verificar. Producción (Vercel) no tiene el
  problema.
- **Ningún módulo que importen los metadatos hace E/S al importarse** (`opengraph-image`, `icon`,
  layouts, `src/lib/og.tsx`). Next los importa en cada ruta dinámica y en Vercel esas funciones no
  llevan los archivos leídos con `process.cwd()`: los metadatos fallan y el panel cae en
  «Esta página no cargó» al navegar, sin log. Para reproducirlo: `next start <repo>` desde otra carpeta.
- La imagen OG dibuja "₡" con la subfuente `src/lib/og-fonts/datafud-colon-400.ttf` (D-052). Pasar
  `fonts` a `ImageResponse` reemplaza la fuente por defecto: `src/lib/og.tsx` la vuelve a pasar.
- "₡" sale de `public/fonts/datafud-colon-*.woff2` (D-052), primera en los stacks de Tailwind.
  No redeclarar `--font-sans` ni `--font-display` en `globals.css`: pisa a `next/font`.
- Los triggers de límite de plan lanzan excepción: la UI tiene que mostrarla.
- **El esquema va antes que la app, en cada release.** `main` despliega solo en Vercel: se aplica
  `supabase/schema.sql` en producción y `supabase/verify.sql` tiene que dar 59 de 59 en `true`
  antes del squash-merge a `main`. Un release es un squash-merge a `main`; las ramas de trabajo
  no se empujan.
- Los mensajes y las pistas (`hint`) de `place_order` están atados a `CODIGOS` y
  `MENSAJES_CONOCIDOS` en `src/app/m/[tenant]/[table]/actions.ts`. Un `raise` nuevo o cambiado en la
  función obliga a tocar esos dos y su texto para el comensal.
- El plan `basico` (Carta) no tiene pedidos desde la mesa: `place_order` los rechaza en la base,
  no solo la interfaz.
- Un negocio suspendido o cancelado queda de solo lectura en la base (RLS), no solo en la UI.
- Los `/preview/*` son estáticos y no tocan la base: un cambio en el panel real no se ve ahí.
- La política de contenido completa se **aplica** en las rutas públicas y va en **Report-Only** en
  `PANEL_PATHS` (`next.config.mjs`: paneles, acceso y `/m`), D-068. Una ruta pública nueva que cargue
  algo de otro origen tiene que sumarlo a `cspDirectives` o el navegador lo bloquea. Next aplica
  todas las entradas de `headers()` que coinciden y, con la misma clave, gana la última.
- `scripts/qr-mover.mjs` desde Git Bash: MSYS convierte `/m/...` en una ruta de Windows y el script
  la rechaza. Correrlo desde PowerShell o con `MSYS_NO_PATHCONV=1`.

## Vault de Obsidian (memoria del proyecto) — protocolo de alineación

El estado, las decisiones y las prioridades viven fuera del repo, en el **vault local de Obsidian**
(`..\obsidian\Cerebro2.0\02-Proyectos\Datafud\`, es decir
`C:\Users\steve\OneDrive\Desktop\claude-proyectos\obsidian\Cerebro2.0\02-Proyectos\Datafud\`):
`Datafud.md` (hub), `Pendientes.md`, `Decisiones.md`, `Seguridad.md`, `Cuentas-y-Accesos.md`,
`Paneles-Y-Vistas.md`, `Arquitectura-Y-Base-De-Datos.md`, `Guia-De-Desarrollo.md`,
`Marca-Y-Marketing.md`, `Plan-Landing-First.md`, `Loop-De-Calidad.md`, `index.md`, `log.md`.
La copia que vivía en Google Drive (`Cerebro2.0/02-Proyectos/Datafud/`) **quedó congelada el
2026-09-29** como respaldo: no se escribe más ahí. La constitución del vault es
`..\obsidian\Cerebro2.0\CLAUDE.md` y el protocolo completo,
`..\obsidian\Cerebro2.0\00-Sistema\Protocolo-Repo-Vault.md`.

**Toda sesión que cambie código, oferta, seguridad o decisiones deja el vault al día.** Las
sesiones **locales** (Claude Code en esta máquina) aplican los cambios directo a las páginas del
nodo en el mismo commit. Las sesiones **en la nube** no ven el vault, así que el repo lleva un
archivo puente que una sesión local aplica después («sincronizá el vault»):

- Archivo: `docs/vault-sync/AAAA-MM-DD-<tema>.md` (uno por sesión o loop; se versiona).
- Un bloque por unidad de trabajo, con este formato exacto:
  ```
  ### <ID> · <título> · commit <hash> · despliegue <estado>
  **Pendientes.md** — ítems a cerrar (texto literal o descripción) e ítems nuevos.
  **Decisiones.md** — decisiones nuevas en ADR corto (contexto, decisión, consecuencias), o "ninguna".
  **Seguridad.md** — hallazgos S# que cambian de estado y cómo quedaron, o "sin cambios".
  **Otras páginas** — qué frase queda desactualizada en qué página y el texto nuevo propuesto.
  **log.md** — `## [AAAA-MM-DD] ingest | <título>` + 3-6 viñetas de qué se hizo y cómo se verificó.
  ```
- Sesión local: aplica el bloque a las páginas del nodo respetando el `CLAUDE.md` del vault
  (frontmatter YAML, enlaces con ruta completa, formato de log), corre
  `node ..\obsidian\Cerebro2.0\00-Sistema\scripts\lint-vault.mjs 02-Proyectos/Datafud` y anota
  en el puente "Aplicado en vault: sí". Sesión en la nube: deja "Aplicado en vault: no".
- Una unidad sin su bloque no está terminada. El vault no se toca por iniciativa propia fuera de
  este protocolo ni se escribe en `_raw/` u otros nodos. Nunca se copian credenciales al repo ni
  al puente: se nombran, no se escriben.
- Fin de línea: `.gitattributes` fuerza LF y `core.autocrlf=false` (desde el 2026-09-29). Antes de
  `git add`, `git diff --stat --ignore-cr-at-eol` tiene que mostrar solo cambios reales.
