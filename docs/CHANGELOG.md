# Changelog — DataFud

Todas las versiones notables del proyecto. Formato basado en
[Keep a Changelog](https://keepachangelog.com/) · versionado [SemVer](https://semver.org/).

---

## [Unreleased]

### Corregido
- **«Vendido hoy» del Resumen** ya no suma el cargo por servicio: da lo mismo que Reportes (salió en
  la prueba con sesión en producción del 2026-12-19).
- La pestaña del navegador dice en qué parte del panel está («Órdenes · DataFud»), no el título de la
  landing. Los paneles llevan `noindex`.

### En espera
- S22 (tope de llamados por mesa y por local) espera en la rama `s22-tope-llamados`: cambia
  `schema.sql` (60 filas en `verify.sql`) y sale como 1.17.1 cuando Steven lo aplique en producción.

---

## [1.17.0] — 2026-12-19 · Lista para vender

El panel y la carta a la altura de la landing, sin tocar el núcleo (pedidos, opciones, servicio,
llamados y aislamiento quedan igual). **Sin cambios de esquema.**

### Agregado
- **Guía de arranque** en el Resumen de un local nuevo: carta, logo y colores, mesas, e imprimir los
  QR con una orden de prueba. Avanza sola con los datos y desaparece cuando el local ya opera.
- **Avisos** al guardar, agregar, eliminar o cambiar algo, en el panel y en el super admin, con
  **«Deshacer»** al marcar un platillo agotado y al mover una orden en Cocina (también en pantalla completa).
- **Barra de abajo en el teléfono**: Resumen, Menú, Órdenes y Cocina al alcance del pulgar, y el
  resto en la hoja «Más».
- **Orden nueva inconfundible** en Órdenes y Cocina: entra con movimiento, el borde late y dice
  «Recién llegó»; la pestaña del navegador cuenta lo pendiente («(3) …»).
- **Carta:** el contador salta al agregar, la confirmación ocupa la pantalla con la mesa y la hora, y
  la carta recuerda «Orden enviada a las…» para que nadie pida dos veces.
- `npm run test:panel`: los paneles **con sesión**, en navegador real, contra una base local con el
  esquema y la RLS de verdad (`scripts/supabase-local.mjs`). Incluye axe (WCAG 2.2 AA) en cada página.

### Cambiado
- «Agotado» se ve al instante y vuelve solo si el servidor lo rechaza.
- Esqueletos de carga con la forma de cada página.
- La carta y la portada ya no saltan al cargar (la carta de mesa pasó de 91 a 97–100 en Lighthouse móvil).

### Seguridad
- zod 4, postcss 8.5 y Next 15.5.31: `npm audit --omit=dev` da **0 vulnerabilidades** (S23).
- Revisión completa de acciones, sesiones, subidas, RLS y encabezados: sin hallazgos nuevos.

### Verificado
- typecheck, lint, build, `test:esquema` 59/59, `test:carta`, `test:auth`, `test:opciones`,
  `test:e2e` 27/27 y `test:panel` 125/125.

---

## [1.16.1] — 2026-12-15 · Seguridad de dependencias

- Next 15.5.29 y sharp 0.35.6: cierran la vulnerabilidad crítica y las altas de `npm audit` que tenían arreglo sin cambios de uso (`cd8b1bb`).
- Quedan dos altas, anotadas en el tramo Lanzamiento: postcss dentro de Next (solo actúa al compilar nuestro propio CSS) y zod 3 (el arreglo pide pasar a zod 4).
- Verificado: typecheck, lint, build, test:esquema 59/59 y test:e2e 27/27.

## [1.16.0] — 2026-12-15 · El sistema en mesa, completo (rama abierta el 2026-10-26)

### Sumado antes de publicar (2026-12-15)

El esquema 1.16 incluye estos cambios; `verify.sql` pasa a 59 filas. Steven lo aplicó en producción el 2026-12-15 (59 de 59).

#### Agregado
- **Doble factor del super admin (S16 / AS-1).** `/admin/cuenta` activa un factor TOTP (QR y
  clave para copiar); desde ahí el acceso pide el código en `/verificacion` (seis casillas
  animadas, se envía solo al completar). La base lo exige: `is_super_admin()` solo vale con sesión
  `aal2` si hay un factor verificado; sin factor, todo sigue igual.
- **Uso del plan a la vista.** Menú y Mesas muestran cuántos platillos, categorías y mesas usa el
  local frente al tope de su plan, con aviso al llegar al tope (los topes ya los hacía cumplir la base).
- **MRR real** en el resumen del super admin: la mensualidad de los locales activos en colones.
- `npm run test:e2e`: pruebas de punta a punta en Chromium; verifican también las versiones de los términos (1.4) y la privacidad (1.1) y que el formulario de contacto enlace a `/privacidad` (se omite si el build no trae `RESEND_API_KEY`).

#### Cambiado
- **Reportes separa el cargo por servicio** (es del personal, D-072): «Vendido» y el ticket
  promedio van sin él y «Servicio para el personal» tiene su propia cifra (`v_daily_sales.service_total`).
- **Forma de pago:** FAQ, términos, guía de Costa Rica y JSON-LD suman el link de pago con tarjeta.
- #confianza: «DataFud es un servicio costarricense» (no hay sociedad que nombrar).
- **Legales:** términos 1.4 (link de pago, derecho de retracto, tope de responsabilidad sin dolo ni culpa grave) y privacidad 1.1 (Supabase y la transferencia internacional); aviso de privacidad en el formulario. Informe en `docs/legal/REVISION-2026-12-15.md`.
- **Hardware:** escenas realistas de los 4 productos en mesas, con el QR real de la demo y la etiqueta «Imagen ilustrativa».


Pedido de Steven: antes de salir a prospectar, dejar sólida la base del plan Estándar y
Empresarial sin tocar el núcleo de la venta (landing, precios, plan Carta, términos). Plan en
`docs/plans/2026-10-26-sistema-en-mesa-1-16.md`. **Trae esquema nuevo: `schema.sql` y `verify.sql`
(58 de 58) van antes que la app.**

### Agregado
- **Opciones y extras por platillo (D-071).** En el panel, cada platillo puede tener grupos
  («Acompañamiento», obligatorio, elegí una; «Extras», opcional, hasta 2) con precio extra y
  disponibilidad, y se pueden copiar de otro platillo. En la carta, «Agregar» abre una hoja para
  elegir; el carrito separa «casado con papas» de «casado con ensalada». `place_order` valida la
  elección contra la base y toma el precio extra de ahí; la orden guarda la foto de las opciones.
- **Cargo por servicio (D-072).** Porcentaje en Configuración («Cobro en la mesa»); la carta y la
  confirmación muestran subtotal, servicio y total, y el tablero «Incluye servicio de…». Se calcula
  igual en el navegador y en la base (colones enteros, dólares con céntimos).
- **Llamar al salonero y pedir la cuenta (D-073).** Dos botones en la carta de la mesa; el tablero
  de Órdenes los muestra arriba («Mesas que llaman») con «Atendido». La base no repite el mismo
  llamado en 30 segundos y la cuenta tiene prioridad.
- **Vista de cocina (D-074)** en `/dashboard/cocina`: Nuevas y En preparación en letra grande,
  minutos de espera con color, opciones y notas, pantalla completa y sonido opcional.
- **Aviso sonoro** en Órdenes y Cocina al entrar una orden o un llamado (se activa con un botón).
- **Hoja de QR para imprimir** (`/dashboard/tables/imprimir`): una tarjeta por mesa con logo y
  nombre del local, seis por hoja.
- **Muestra para un prospecto:** `npm run muestra -- muestra-<local>` arma la carta de un local
  con unos platillos, la fotografía en un teléfono y la deshace sin publicar nada
  (`docs/ventas/MUESTRA-PROSPECTO.md`, skill del repo `carta-desde-foto`).
- Demos `/preview/cliente` y `/preview/dashboard` con opciones, servicio, llamados y cocina.
- `npm run test:opciones` (en la CI): forma de las opciones, carrito por línea y totales iguales a
  `place_order`. `test:esquema` suma opciones, servicio con redondeo, llamados y sus permisos.

### Corregido
- **Un slug con guion rompía el build** (`soda-maria` se escribía como nombre de variable en
  `src/content/cartas/index.ts`). `carta-nueva` y `carta-borrar` usan ahora el slug en camelCase.

### Sin cambios (D-075)
- Landing, precios, plan Carta, términos, kit de venta, la carta de ejemplo `/c/ejemplo` y la
  escena del sistema de la landing.

### Seguridad
- Revisión de Ciro: seguro para aplicar. `call_service` bloquea la fila con `for no key update`
  (no frena un pedido de la misma mesa). Queda para después un tope por local para los llamados
  (baja; hoy se corta rotando el QR de la mesa).

---

## [1.15.3] — 2026-10-25 · La portada de antes, más pulida

Pedido de Steven, probando 1.15.2 en su iPhone: «se ve todo cortado, todo disparejo», «se ve como
con fotograma, los degradados se ven cortados»; antes de 1.15.1 «se veía muchísimo mejor, más
fluido». Que se valide cuál fue la etapa buena y se perfeccione esa. El diseño no cambia.

### Corregido
- **Vuelve el movimiento de 1.15.0.** El video avanza con inercia sobre un tiempo continuo, así que
  pasa de un cuadro a otro sin escalones. 1.15.1 lo había cambiado por saltos a cuadros enteros y
  1.15.2 por cuadros sueltos en un canvas, sin inercia y con versiones livianas durante el scroll;
  medido en Chrome no se atrasaban, pero en el teléfono se veían a saltos y más blandos. Se quitan
  `portada/cuadros/` y vuelven los videos de 1.15.1, con cada cuadro completo (`escaneo-vertical-1080.mp4`
  1080×1440 a 8 Mb/s; `escaneo-1920.mp4` y `escaneo-2560.mp4` en escritorio).
- Se conserva de 1.15.1 lo que no cambia el movimiento: el video ya no se queda en un cuadro viejo si
  baja su `readyState` mientras busca, la escena no lee medidas en cada cuadro de scroll y el video
  se pide antes.
- **La imagen ya no se corta en teléfono.** El borde de abajo se fundía con una máscara, y Safari
  (y a veces Chrome) recorta mal una máscara sobre un elemento grande dentro de una capa que se
  escala: la imagen se veía cortada a un costado y el degradado partido. Ahora es una capa con el
  mismo degradado encima del video (`.he-fundido`). Comprobado en WebKit y Chrome a cuatro alturas.

## [1.15.2] — 2026-10-25 · Portada que sigue al dedo

Pedido de Steven: en el teléfono la portada todavía se sentía «muy pegada», «como que se congelan
los fotogramas»; quiere que «si baja rapidísimo, todo se haga rapidísimo, y si baja lento, vaya
lentico». El diseño no cambia: mismos cuadros, misma cámara, mismo visor y mismo teléfono.

### Rendimiento
- **Cuadros sueltos en un canvas en lugar del video.** La causa era de fondo: un video solo acepta
  una búsqueda a la vez y cada una es asíncrona, así que con scroll rápido el cuadro quedaba atrás y
  saltaba; además la escena seguía al scroll con inercia. Ahora los 121 cuadros del video están en
  WebP (`public/portada/cuadros/v/` 1080×1440, 7,5 MB; `cuadros/d/` 1920×1282, 12 MB) y se pintan
  en el mismo cuadro de pantalla que el scroll, sin inercia: un cuadro decodificado se dibuja en
  0,2 ms.
- **Memoria acotada.** Los nítidos se guardan comprimidos y solo 28 quedan decodificados alrededor
  del actual (más hacia donde va el scroll, salteados si va rápido), fuera del hilo principal.
- **Scroll muy rápido sin saltos.** Una versión previa liviana de los 121 cuadros
  (`cuadros/v-previa/` 2 MB, `cuadros/d-previa/` 2,9 MB) llega primero y queda decodificada: en un
  movimiento muy rápido siempre hay un cuadro en el lugar exacto y el nítido lo reemplaza apenas llega.
- Medido en Chrome con teléfono emulado, contra producción (1.15.1): cuadros de pantalla con el
  cuadro atrasado, de 16 de 18 (rápido), 44 de 55 (medio) y 114 de 181 (lento) a **0 en los tres**;
  atraso máximo de 29 cuadros a 1. Con el procesador 4 veces más lento, también 0. A velocidad normal,
  60 cuadros por segundo parejos. Capturas a cinco alturas, en teléfono y escritorio: mismo diseño.
- Se quitan `portada/escaneo-1920.mp4`, `escaneo-2560.mp4` y `escaneo-vertical-1080.mp4`.

## [1.15.1] — 2026-10-25 · Portada fluida con scroll rápido

Pedido de Steven: «si hago el scroll muy rápido… se ve como con lag, como si estuviera pegado»; el
diseño, los colores y la animación no cambian.

### Rendimiento
- **Video con todos los cuadros completos.** Los videos de la portada traían un cuadro completo
  cada 10 y cuadros en desorden (B-frames): cada búsqueda decodificaba hasta 10. Ahora cada cuadro
  es completo: una búsqueda en Chrome baja de 28 a 9,7 ms en escritorio y de 11 a 6 ms en teléfono
  (el presupuesto de un cuadro de pantalla es 16,7 ms). Escritorio usa `portada/escaneo-1920.mp4`
  (7,7 MB) y, en pantallas de más de 2200 px reales, `portada/escaneo-2560.mp4` (10,7 MB); teléfono
  y tableta vertical, `portada/escaneo-vertical-1080.mp4` (5,2 MB). Misma imagen: PSNR de 38–40 dB
  contra los anteriores.
- **El video ya no se queda atrás.** Con scroll rápido el video va a la mitad de distancia del
  scroll (18 cuadros contra 35) y llega a su lugar unos 0,2 s después de soltar; antes podía
  quedarse en un cuadro viejo hasta el siguiente scroll (el ciclo se apagaba si el video bajaba su
  `readyState` mientras buscaba). Con scroll lento, la inercia es la misma de siempre.
- **El visor y la cámara siguen al cuadro que se ve** (`requestVideoFrameCallback`), y la escena
  ya no lee medidas en cada cuadro de scroll: el visor se mueve con `translate` y las medidas se
  toman solo al cambiar el tamaño de la ventana.
- **El video se pide antes:** con la primera interacción o, si no hay ninguna, cuando la página ya
  cargó y el navegador está libre, para que un scroll rápido apenas entrando no lo alcance a medio bajar.

## [1.15.0] — 2026-10-22 · Sin costuras entre secciones

Pedido de Steven: «cambia de un color a otro y se ve la línea»; una banda en algunos cambios y,
en otros, sombras para que el paso no se note.

### Diseño
- **Sin costuras:** las secciones claras van todas sobre el mismo crema de la página, sin bordes,
  y sus luces y su trama se desvanecen arriba y abajo. Medido en el teléfono: el salto de color en
  cada borde entre secciones claras es 0.
- **Banda de valor** (`banda-valor.tsx`) entre la portada y «Cómo funciona»: franja verde oscuro
  con un carril de lo que ya promete la landing (plazo, idiomas, QR y NFC, sin app, cambios por
  WhatsApp, stands en Costa Rica y el precio desde). En escritorio el final de la portada se funde
  con ella.
- **Banda de llamada** (`banda-cta.tsx`) entre «Sistema» y «Planes»: «Quiero mi carta» por
  WhatsApp (origen nuevo `banda`) y «Ver la demo», con sombra hacia el crema.
- **Sombras de paso:** la soda de noche se funde con el crema hacia «Por qué DataFud» y el cierre
  oscuro entra desde el crema de «Contacto».

---

## [1.14.0] — 2026-10-22 · Portada a pantalla completa y fondos con vida

Pedido de Steven: sin imágenes cortadas ni ese marco raro; que la portada arranque de una vez en
100 vh y que el fondo no sea tan plano al bajar.

### Diseño
- **Portada a pantalla completa desde el primer cuadro (escritorio).** Antes arrancaba como una
  tarjeta encogida con esquinas redondeadas que crecía al bajar; ahora la escena llena la ventana
  (100 vh, sin marco ni bordes crema) y el acercamiento lo hace la cámara del video. El texto va a
  la izquierda, claro sobre un velo verde oscuro que se va con él; el botón principal pasa a
  dorado, como en el teléfono. El visor sigue al QR igual que antes.
- **Menú transparente sobre la portada** (`nav-sobre-hero.tsx`): logo y enlaces claros sobre una
  sombra fija arriba de la escena; vuelve al fondo crema cuando la portada termina de pasar. Solo
  en la landing y solo con la escena viva; las demás páginas no cambian.
- «Render ilustrativo» queda fijo debajo del menú (a la derecha en escritorio, a la izquierda en
  teléfono).
- **Fondos con vida** (`.fondo-vivo` en `globals.css`): cada sección clara lleva luces de la marca
  (verde y dorado) y la trama de módulos de QR que se desvanece hacia un borde; Sistema y
  Preguntas suman una marca de agua grande de un QR en el espacio vacío (no en teléfono). Las
  luces se desplazan un poco con el scroll (solo `transform`, con `animation-timeline`; sin
  soporte o con movimiento reducido quedan quietas).

---

## [1.13.0] — 2026-10-21 · Precios iguales para todos

Pedido de Steven: quitar la oferta de fundadores. Los precios son los mismos para todos y la web
no habla de cuántos clientes hay (D-070).

### Oferta
- Fuera la oferta de fundadores: la pastilla bajo los botones de la portada, la tarjeta de
  «Planes y tarifas», las tres menciones del FAQ y el mensaje de WhatsApp «fundadores».
  `PRICING.founderOffer`, `founderOfferActive()` y `founderSpotsLabel()` se eliminan del código.
- **Términos 1.3:** sin la sección «Oferta de fundadores» ni la excepción del stand incluido; el
  hardware se paga siempre por adelantado y el descuento de Carta a sistema es igual para todos.
- Documentos de venta al día: `PRODUCT.md`, `MARKETING.md`, `ventas/OFERTA.md`,
  `KIT-PROSPECCION.md` (mensaje del día 7) y `CONTENIDO-30-DIAS.md` (c12 pasa a la garantía de 48
  horas hábiles). Regla nueva en `CLAUDE.md` (regla 10): sin fundadores, cupos ni «primeros
  locales», y nada que diga si hay muchos o pocos clientes.

---

## [1.12.0] — 2026-10-21 · Alta calidad y última revisión

Pedido de Steven: imágenes de alta calidad sin pixelado, nada de scroll innecesario y responsive
perfecto. Medido en 375×667, 390×844, 430×932, 844×390 (teléfono acostado), 768×1024, 1024×768,
1180×820, 1366×650, 1440×900 y 1920×1080, con la densidad de pantalla real de cada equipo.

### Imágenes
- **Portada en 4K.** El video del escaneo se volvió a generar en 4K (master 3524×2352): escritorio
  usa `portada/escaneo-4k.mp4` (2560×1708, 3,0 MB) y teléfono y tableta vertical
  `portada/escaneo-vertical-hd.mp4` (1080×1440, 1,3 MB). Los pósters vienen en dos tamaños por
  formato (`escaneo-inicio-1920/2560.webp`, `escaneo-inicio-vertical-1080/1620.webp`) y el navegador
  elige según la pantalla. El visor sigue al QR con las cajas medidas en los 21 cuadros del video
  nuevo; los 21 decodifican a `/q/demo26`. El video se sigue pidiendo con la primera interacción.
- **Fotos de producto en 4K.** Las seis fotos (`familia-stands`, `noche-soda` y los cuatro renders
  sobre travertino) se rehicieron a 5456×3072 con la misma composición y se exportan a 3200 o
  2560 px. Todos los QR siguen decodificando a `/q/demo26` (los tres de la foto de familia, por
  recortes).
- **Tamaños que pide cada imagen (`sizes`) corregidos a lo que se ve de verdad:** el recorte de
  `object-cover`, el zoom de la foto de familia y las tarjetas altas del hardware pedían hasta 8
  veces menos píxeles de los que se pintaban. Ahora ninguna foto de producto se estira en ninguno
  de los diez tamaños (queda solo el fondo decorativo del pie, bajo una capa oscura del 80-90 %).

### Diseño
- **Menos scroll:** la portada pasa de 215 a 185 svh en teléfono y de 270 a 230 vh en escritorio, y
  la vitrina del sistema de 330 a 270 vh.
- **Teléfono acostado y pantallas de menos de 520 px de alto:** portada quieta y completa en lugar
  de la escena con scroll, que no cabía.
- La etiqueta «Render ilustrativo» de la portada pasa a la izquierda en teléfono: tapaba la
  esquina del visor.

---

## [1.11.0] — 2026-10-21 · La primera pantalla, en todos los tamaños

Pedido de Steven: «los primeros 100 vh son los más importantes»; en teléfono la portada no estaba
optimizada (texto arriba y apenas un borde de la imagen abajo). Medido en 375, 390, 430, 768,
1024, 1180, 1440 y 1920 px antes y después.

### Diseño
- **Teléfono y tableta vertical: portada inmersiva.** La escena llena la pantalla desde el primer
  cuadro, con el stand en el tercio de arriba y el texto abajo, claro sobre un degradado del verde
  más oscuro; el botón principal pasa a dorado. Al bajar, el texto se va enseguida (no se cruza con
  la imagen), el degradado se aclara y empieza el escaneo. La cámara se desliza para tener siempre
  el QR centrado.
- **El visor late sobre el QR desde que abre la página** y lo sigue cuadro por cuadro mientras la
  cámara se acerca (la caja del QR medida con un lector en 21 cuadros del video); al escanear se
  aclara y sube el teléfono con la carta.
- **Escritorio:** la tarjeta arranca en el espacio libre a la derecha del texto (nunca lo tapa,
  también en 1024 y 1920 px) y el visor conserva su grosor aunque la tarjeta esté chica.
- **Teléfonos bajos (≤ 760 px de alto, como el iPhone SE):** los botones suben justo debajo del
  título para quedar en la primera pantalla; la bajada y el precio siguen debajo.
- **Vitrina del sistema en teléfono y tableta:** el título, después el panel y abajo los pasos
  compactos (solo el activo muestra su texto).
- Video vertical nuevo, más ancho (600×800, 0,76 MB), para que el stand quepa entero en todos los
  cuadros: `portada/escaneo-vertical.mp4` y su póster reemplazan a los de 1.10.

---

## [1.10.1] — 2026-10-21 · Pie del teléfono de la portada

- En teléfono, el pie «Así se abre tu carta · Soda ficticia · datos de ejemplo» quedaba debajo de
  la etiqueta «Render ilustrativo»; ahora sube por encima de ella. Revisado en producción.

---

## [1.10.0] — 2026-10-21 · Landing de impacto: la página que escanea

Pedido de Steven: «el diseño actual me gusta, nada más que es muy plano». Imagen nueva, con
movimiento y profundidad, sin tocar el core: colores, tipografía, textos de venta, precios,
condiciones y funciones quedan igual (D-069). Plan: `docs/plans/2026-10-21-landing-impacto.md`.

### Diseño
- **Portada que escanea.** Al bajar, la tarjeta crece a toda la pantalla, la cámara se acerca al
  stand de la mesa (video que sigue al scroll), un visor dorado encuadra el QR y sube el teléfono
  con la carta de la demo. El video se pide con la primera interacción (1,7 MB en escritorio,
  0,7 MB vertical en teléfono); su primer cuadro es el render de siempre, con su etiqueta.
- **Visor de escaneo.** Cuatro esquinas que siguen al mouse y enmarcan botones y enlaces. Solo
  con mouse; el cursor del sistema sigue visible.
- **Cómo funciona** con una línea dorada que se llena con el scroll; **demo** con el teléfono que
  gira en 3D; **planes** y **hardware** con inclinación 3D y una luz que sigue al mouse.
- **Nueva sección «El sistema completo, en acción» (`#sistema`).** Vitrina del panel con los
  componentes reales (tarjetas de orden, estados, acciones y cifras) y los datos de la soda de
  ejemplo: la orden sale de la mesa, entra en «Por atender», avanza hasta pagada y la semana se
  dibuja en los reportes. En escritorio la cuenta el scroll; en teléfono se reproduce sola.
  Rotulada «Panel de demostración · datos de ejemplo».
- **Stand en 3D** hecho con CSS, con el QR real de la demo: gira con el scroll y se arrastra
  (también con las flechas del teclado).
- **Corte de escena nocturno** entre Hardware y Por qué DataFud, con parallax y una fila de
  píxeles que se ensambla.
- **Imágenes nuevas** (D-049 a D-051): foto de familia del hardware, la soda de noche y fotos de
  producto sobre travertino para los cuatro productos. Todas rotuladas y con QR que decodifica a
  `/q/demo26`.
- **Guías de SEO** con el render de la portada inclinable y el visor; sus textos no cambian.
- Sin JavaScript o con movimiento reducido, todo queda quieto y completo (la portada vuelve a la
  tarjeta con el render y la vitrina muestra su estado final).

### Calidad
- Áreas táctiles de 44 px en el menú, el pie y los enlaces «Ver hardware de mesa» y «Ver los
  planes completos».
- `qa:landing` ignora el aviso de consola del script de Vercel Analytics que `next start` no sirve
  (igual que ya ignoraba el pedido) y busca «MESA MESA» dentro de una línea: «Agregar mesa»
  seguido de la tarjeta «Mesa 1» no es una repetición.

---

## [1.9.0] — 2026-10-19 · Base sólida: contraseña temporal obligada y el SQL probado en la CI

### Seguridad
- **La contraseña temporal del dueño se cambia en el primer ingreso.** El local que crea el super
  admin queda con su usuario marcado (`must_change_password` en `user_metadata`); mientras la
  marca esté, todo `/dashboard` lleva a Configuración, que pide cambiarla primero. Al cambiarla, la
  marca se quita en la misma llamada y se cierran las otras sesiones. Los locales creados antes no
  quedan marcados. Prueba nueva: `npm run test:auth` (también en la CI).

### Calidad
- **El SQL tiene prueba automática.** `npm run test:esquema` corre `schema.sql` dos veces (la segunda
  sobre datos), exige las 51 filas de `verify.sql` en true y prueba el aislamiento entre dos locales
  por RLS (lectura, cambios, altas y traspasos a otro local), el acceso del comensal solo por
  `get_menu` y `place_order`, el precio tomado de la base y el solo lectura de un local suspendido.
  Corre en una Postgres en memoria (PGlite), sin red; también en la CI. No reemplaza la prueba con
  dos locales reales en producción (`scripts/prueba-aislamiento.mjs`).

### SEO
- El sitemap pone la fecha real en que cambió cada página (`PAGE_UPDATED_ISO` en `src/lib/seo.ts`)
  en vez de la del build, que le decía a Google que todo cambiaba en cada despliegue.

---

## [1.8.0] — 2026-10-13 · Panel listo: la Carta pasa al sistema, el logo sin placa y la política aplicada

### Super admin
- **Pasar una Carta al sistema** (en Restaurantes): elige una Carta publicada en `/c/<slug>` y un
  local activo o en prueba con el menú vacío, y copia su menú (categorías, platillos y precios en
  sus idiomas), sus fotos y su logo a Storage, sus colores, moneda e idiomas (sin pasar los del
  plan), y crea la mesa del stand. Corre con la sesión del super admin, sin la llave de servicio. Si
  algo falla, deshace todo y el local queda como estaba. Al terminar muestra la carta nueva de la
  mesa y el comando para mover el código impreso. Es el día 11 de la puesta en marcha
  (`docs/ventas/OFERTA.md` §4).
- `scripts/qr-mover.mjs <código> </m/<local>/<token>>` mueve un código impreso a su destino nuevo
  y deja comentado a dónde apuntaba. No reactiva códigos reservados (D-014).

### Marca
- El logo de las pantallas de acceso, de la carta no disponible y de la barra de la landing ya no
  se ve sobre una placa blanca: `public/logo-main-transparente.png` es el mismo logo sin el fondo,
  del mismo tamaño.

### Seguridad
- La política de contenido completa se **aplica** en las rutas públicas (landing, guías, legales,
  `/preview`, `/c` y `/q`). Antes, en producción, se revisaron las 17 rutas en escritorio y
  teléfono: cero avisos. Los paneles, el acceso y la carta de cada mesa la siguen teniendo en
  observación hasta la oleada con sesión y un pedido real (D-068).

### Calidad
- CI en GitHub Actions: typecheck, lint, `npm run test:carta` y build en cada push y pull request,
  sin secretos y sin desplegar nada.
- `npm run test:carta`: prueba de la parte pura del paso de una Carta (filas, topes de la base,
  fotos que se pueden copiar).

---

## [1.7.0] — 2026-10-08 · Base sólida: lo que encontraron las auditorías de la app y de seguridad

### Panel del restaurante
- **Órdenes:** cada tarjeta dice de qué mesa viene, bien grande arriba del total (o «Mesa
  eliminada» si se borró la mesa). El Resumen también la muestra en las órdenes recientes.
- **Órdenes:** el tablero se divide en «Por atender» (todas las activas, la más vieja primero) y
  «Cerradas hoy». Una orden lista de la mañana ya no desaparece porque entraron muchas después.
- **Órdenes:** después de cambiar el estado de una orden aparece «Deshacer» durante un minuto, para
  corregir un toque de más (también al cancelar).
- **Órdenes:** solo se aceptan los pasos del servicio (de pendiente a pagada, cancelar una activa o
  deshacer el último cambio). Si otra persona ya movió la orden, el tablero lo avisa en vez de pisarla.
- **Órdenes:** el texto al cancelar dice lo que pasa de verdad («Pasa a Cerradas hoy… avisale al
  cliente»).
- **Resumen:** «Órdenes hoy» y «Vendido hoy» cuentan todas las órdenes del día de Costa Rica, no solo
  las últimas 50.
- **Resumen:** la tarjeta «Por atender» cuenta lo mismo que el bloque «Por atender» del tablero
  (antes «Órdenes activas» dejaba fuera las entregadas sin pagar).
- **Órdenes:** si un refresco automático del tablero falla, se queda a la vista lo último que cargó,
  con un aviso, y se vuelve a intentar solo; antes el tablero se cambiaba por la página de error.
- **Menú:** los platillos se ven agrupados por categoría, en el orden de la carta, con un buscador
  por nombre. Los que quedaron sin categoría (porque se borró la suya) salen al final en
  «Sin categoría», con un aviso arriba y un selector para asignarles una sin abrir el formulario.
- **Menú:** al borrar una categoría, la confirmación dice qué pasa con sus platillos en la carta.
- **Menú:** en colones (y en las demás monedas sin decimales, como el peso chileno y el guaraní) el
  precio se pide y se guarda sin céntimos, para que lo mostrado y el total cuadren.
- **Menú:** eliminar, agotar o volver a ofrecer un platillo (o borrar una categoría) que ya no existe
  avisa «Recargá la página» en vez de decir que salió bien.
- **Menú:** los nombres largos o sin espacios ya no desbordan la lista en pantallas chicas.
- **Panel del restaurante:** si la base no responde al cargar una página (Resumen, Órdenes, Menú o
  Reportes), el panel muestra «Esta página no cargó» con reintento, en vez de un vacío falso como
  «Todavía no hay órdenes».
- **Reportes:** «Últimos 14 días» son los 14 días de calendario (hoy incluido), no los últimos 14 con
  ventas; «Platillos más vendidos» cuenta solo ese período y suma todas las ventas, sin cortarse con
  muchos platillos.
- Un error inesperado fuera de las páginas muestra una pantalla propia de DataFud, en español, con
  reintento y código, en lugar de la página genérica en inglés. Usa las fuentes de la marca.

### Carta del comensal
- **Enviar la orden ya no se cuelga:** si la red falla o la carta quedó abierta desde antes de una
  actualización, el botón vuelve a estar disponible, el carrito se conserva (también al recargar la
  página) y se puede reintentar sin duplicar el pedido (ver «Base de datos»).
- **Errores dentro de la hoja del pedido y en el idioma elegido** (español, inglés o portugués), sin
  ventanas del navegador. La nota para la cocina avisa del tope de 300 caracteres.
- **Platillos agotados:** si algo se agotó mientras se armaba el pedido, no entra a medias: se quita
  del pedido y se le avisa al comensal. La confirmación muestra lo que se envió, con cantidades y total.
- **Platillos sin categoría** (la categoría se borró en el panel) se ven al final, en «Otros».
- **La mesa ya no sale duplicada** («Mesa Mesa 3»): se muestra la etiqueta tal como la escribió el
  local; solo a un número se le antepone «Mesa».
- **Accesibilidad:** botones de cantidad de 44 px que dicen qué platillo suman o quitan, nota con
  etiqueta, botón de cerrar traducido, hoja del pedido como diálogo (se cierra con Escape), la
  página cambia de idioma junto con la carta y los textos tenues pasan a un gris legible.
- **Carta vacía** dice «Esta carta todavía no tiene platillos.» y los textos del carrito van en voseo.
- **Nombres largos** se cortan dentro de la tarjeta en vez de desbordarla.
- Sin desenfoque de fondo en la carta (regla de marca), más liviana al hacer scroll en teléfonos.
- **La carta de cada mesa tiene el nombre del local como título y no se indexa en buscadores.**
  Al compartir el enlace, la vista previa muestra el nombre del local con una imagen neutra de la
  marca, sin la oferta ni precios de DataFud.
- **Página 404 propia**, con la marca, en español y en inglés. La carta de una mesa que ya no está
  activa lo dice y pide la carta al personal; si la carta no carga, ofrece reintentar sin mostrar
  detalles técnicos.
- **Código QR o NFC dado de baja o inexistente:** abre un aviso de «Este código ya no está activo o
  no existe» en vez de la página de venta.
- La hoja del pedido mantiene el foco adentro mientras está abierta y lo devuelve al cerrarla; la
  confirmación se anuncia al aparecer. Si el envío falla, el aviso también sugiere recargar la página.

### Cuenta y super admin
- **Cambiar la contraseña desde el panel:** Configuración tiene la tarjeta «Cambiar contraseña», que
  pide la actual y la nueva dos veces (mínimo 10 caracteres). La contraseña inicial que se manda por
  WhatsApp ya no queda para siempre; el mensaje del alta le dice al dueño dónde cambiarla. Al
  cambiarla se cierran las otras sesiones abiertas con ese usuario. El panel interno tiene la misma
  opción en «Tu cuenta».
- **Local suspendido o cancelado:** el panel muestra un aviso arriba («Tu local está suspendido…»)
  con el enlace a WhatsApp y queda en solo lectura: se ven los datos, pero ningún cambio se guarda, y
  los botones de Menú, Órdenes, Mesas y Configuración aparecen deshabilitados.
  La confirmación de suspender o cancelar en el panel interno dice exactamente eso.
- **Configuración muestra el plan del local:** cuántos idiomas incluye y si recibe pedidos desde la
  mesa (el plan Carta no: el panel lo dice ahí, en Órdenes y en Mesas y QR). Las casillas de idioma no dejan activar más de los que
  incluye el plan, y al guardar se vuelve a revisar.
- **Configuración:** al cambiar la moneda avisa que los precios no se convierten. Si el local no
  tiene su fila de configuración, dice que no se guardó en vez de «Cambios guardados».
- **Login:** después de entrar vuelve a la página del panel que se había pedido. Un usuario sin local
  asignado ve «Tu usuario no tiene un local asignado. Escribinos por WhatsApp» en vez de volver al
  login sin explicación, una y otra vez. Si la base no responde al entrar, pide probar de nuevo.
- **Panel interno:** cada página verifica el rol por su cuenta, y si la base no responde muestra
  «Esta página no cargó» con reintento en vez de listas vacías. Configuración del restaurante, igual.
- **Pagos:** «Desde» y «Hasta» se proponen en el día de Costa Rica (antes, después de las 6 p. m.
  salía mañana) y el mes siguiente no se pasa de mes (31 de enero → 28 de febrero). El monto
  propuesto es la mensualidad del plan del local elegido.
- **Pagos:** registrar un pago reactiva solo a un local suspendido o en prueba, y el resultado dice
  si el local quedó activo; uno cancelado se reactiva a mano. Si la reactivación falla, lo avisa.
  El mismo pago (mismo local y mismo periodo) no se registra dos veces.
- **Mesas y QR:** si la base no responde, muestra «Esta página no cargó» en vez de «Todavía no hay mesas».
- **Restaurantes:** cambiar el estado de un local que ya no existe avisa «Recargá la página».
- **Mesas y QR:** si la sesión venció al descargar un QR, después de ingresar se vuelve a Mesas y QR
  en vez de quedarse en la pantalla de ingreso.


### Web y seguridad
- **Encabezados de seguridad en todo el sitio:** ninguna página se puede mostrar dentro de otro
  sitio, el navegador no adivina tipos de archivo, se manda menos información de origen al salir y
  se apagan cámara, micrófono y ubicación. La política de contenido completa va primero en modo de
  observación (avisa en la consola sin bloquear) para revisarla en producción.
- **Cartas de mesa y códigos dados de baja fuera de los buscadores:** `/m/…` y `/q/no-disponible`
  piden no indexarse.
- **Formulario de contacto endurecido:** el tiempo de llenado lo mide el servidor con un sello
  firmado, hay un tope de envíos seguidos por conexión y, con Turnstile activo, la verificación
  exige que se haya resuelto en datafud.com. Cada envío usa su propio sello. Si algo falla, el
  formulario dice qué hacer (esperar, reenviar, recargar o escribir por WhatsApp) y conserva lo que
  se escribió; antes React lo borraba y algunos casos daban un éxito falso.
- **Higiene:** el cliente de Supabase del servidor no se puede importar desde el navegador (el build
  falla si pasa) y `.env.example` queda sin valores de ejemplo para las claves, con las variables de
  los scripts locales documentadas.
- **Demo del panel** (`/preview/dashboard`): muestra las mismas seis secciones del panel real
  (Resumen, Menú, Órdenes, Mesas y QR, Reportes y Configuración) con sus cabeceras y textos: la
  mesa de cada orden, «Por atender» (la más vieja primero), «Cerradas hoy», «Deshacer», los
  platillos agrupados por categoría con buscador, los QR de las mesas, los reportes de 14 días, el
  plan y el cambio de contraseña. Al final enseña los avisos del panel: plan Carta sin pedidos y
  local suspendido o cancelado en solo lectura. Ya no dice «Comandas en vivo» ni tiene el punto que
  parpadea.
- **Demo del super admin** (`/preview/admin`): muestra las seis secciones del panel interno
  (Resumen, Restaurantes, Pagos, Cargos, Planes y Tu cuenta) con sus textos, estados en español y
  el aviso de reactivación al registrar un pago. No muestra correos, y los locales y dueños de
  ejemplo tienen nombres «de prueba» que no pueden ser de un negocio real (algunos salen
  suspendidos, cancelados o con pagos vencidos). Los teléfonos de ejemplo son números que no existen.

### Base de datos
Requiere aplicar `supabase/schema.sql` en producción (y después `supabase/verify.sql`, 51 filas en
true), mejor antes de desplegar esta versión de la app y en un horario sin pedidos. Si la app sale
primero, pedidos y «Deshacer» siguen funcionando como en 1.6 hasta que se aplique.
- **Pedidos sin duplicar:** cada envío de la carta lleva una referencia; si la red falla después de
  guardar, el reintento devuelve la misma orden, también si se recarga la página (la nota para la
  cocina se guarda junto al carrito). Si el envío no responde en 20 segundos, el botón se libera
  para reintentar.
- **Las órdenes entran solo desde la carta:** nadie con sesión puede crear órdenes a mano por la
  Data API.
- **Platillos agotados al enviar:** la orden entera se rechaza con un aviso claro, en vez de entrar
  sin el platillo.
- **Plan Carta sin pedidos desde la mesa:** la carta de un local en ese plan se muestra sin carrito y
  la base rechaza los pedidos con «Este local no recibe pedidos por la carta».
- **Topes de pedidos más firmes:** los límites por mesa y por local valen también cuando llegan
  varios pedidos a la vez.
- **Estados de las órdenes en la base:** solo los pasos del servicio, y «Deshacer» revierte solo el
  último cambio, una vez y dentro de su tiempo.
- **Mensajes claros** cuando la base rechaza un dato viejo que ya no cumple las reglas, cuando un
  pago de ese período ya estaba registrado y cuando el local llegó al tope de fotos.
- **Local suspendido o cancelado en solo lectura también en la base:** menú, mesas, configuración,
  estados de órdenes y fotos.
- **Reportes por día de Costa Rica:** lo vendido después de las 6 p. m. cuenta para ese día, igual
  que en el Resumen.
- **Mesas y QR:** «Cambiar QR» genera un código nuevo para una mesa, con una confirmación que avisa
  que el QR impreso y la tarjeta NFC dejan de servir. La descarga es para imprimir: PNG de 1024 px y
  SVG, con el margen que piden los lectores, generados al descargarlos (la página carga más liviana). La lista de mesas avisa si no cargó y «Eliminar» dice si la mesa ya no
  existía.
- **Fotos:** al reemplazar la foto de un platillo o el logo, o al borrar un platillo, la foto vieja se
  quita del almacenamiento. Cada local tiene un tope de fotos guardadas según su plan.
- **Pagos:** un solo pago por local y periodo, también con dos clics a la vez.
- **Reglas de datos en la base** con los mismos límites que los formularios (nombres, precios,
  colores, direcciones de fotos, idiomas, cantidades). Si hay filas viejas que no cumplen, no se
  tocan: `schema.sql` avisa cuáles y `verify.sql` lo marca.
- **Permisos y comprobaciones más estrictos:** políticas solo para usuarios con sesión, sin permisos
  de más para los roles de la API, funciones con ruta de búsqueda fija, y `verify.sql` compara la
  lista exacta de políticas y de funciones que puede ejecutar cada rol. Índices nuevos para el
  tablero y los reportes.
- `seed.dev.sql` termina con código de error si falta la contraseña o algo falla.

---

## [1.6.1] — 2026-10-07 · Pulido del panel de menú, la subida de fotos y la prueba de aislamiento

### Fixed
- **Editar un platillo:** el formulario entra a la vista (sin saltos si el sistema pide menos
  movimiento) y el foco va al primer campo; mientras guarda, los botones Editar y Eliminar de todas
  las filas (y el de crear un platillo) quedan deshabilitados.
- **Subir foto:** si la dirección se cambia a mano, la vista previa la sigue (o se oculta si no es una
  https válida o la imagen no carga); el botón queda ligado al campo de dirección para lectores de pantalla; la imagen en
  memoria se libera también cuando falla el redimensionado.
- **«La subida todavía no está activa»** solo sale cuando el bucket no existe; cualquier otro error de
  Storage (un archivo no encontrado, una falla inesperada) muestra el mensaje genérico de reintentar.
- `scripts/prueba-aislamiento.mjs`: un 403 o «Unauthorized» genérico ya no cuenta como rechazo de RLS
  (un JWT vencido queda «inconcluso»), y una falla durante la limpieza no impide el resumen ni cambia
  el código de salida.

### Changed
- Crear y editar un platillo comparten el armado de campos desde el formulario (mismos mensajes y
  validaciones) y el panel de menú ya no usa una función autoejecutada dentro del JSX.
- `docs/plans/2026-10-04-oleada-de-pruebas.md` describe las cuatro salidas del script (0, 1, 2 y 3) y
  cómo borrar un archivo de prueba que haya quedado en Storage.

---

## [1.6.0] — 2026-10-07 · Panel listo antes de la oleada: editar platillos, fotos y logo, aislamiento reforzado

### Added
- **Editar platillos desde el panel.** Cada platillo tiene un botón «Editar» con nombre, descripción
  (ES/EN/PT), categoría, precio, foto y orden; antes había que borrarlo y crearlo de nuevo.
- **Subir fotos de platillos y el logo** (`schema.sql` sección 12, bucket
  `media`: aplicado en producción el 2026-10-07). Botón «Subir foto» / «Subir logo» junto al campo de dirección; la imagen se reduce en el
  navegador (1600 px, WebP) y se guarda en la carpeta del negocio. Sin el bucket, la subida avisa y el
  campo de dirección sigue funcionando. Las fotos viejas no se borran al reemplazarlas.
- `scripts/prueba-aislamiento.mjs`: con la sesión de un negocio B intenta leer, insertar, modificar y
  borrar datos de un negocio A (tablas, vistas de reportes y bucket `media` si existe) y prueba al rol
  anónimo; sale 0 si todo pasa, 1 si algo falla y 3 si la prueba quedó incompleta. Es el paso 4 de la oleada de pruebas (D-018).

### Fixed — paneles en Vercel (P0, 2026-10-03)
- **«Esta página no cargó» al navegar por `/admin`, `/dashboard` y `/m/` en producción.** Causa:
  `src/lib/og.tsx` leía las fuentes de la imagen OG con `readFileSync` al importarse; Next importa
  los `opengraph-image` para armar los metadatos de toda ruta dinámica y en Vercel esos archivos no
  viajan con la función. Ahora se leen al dibujar la imagen (en el build). No era Supabase.
  Detalle y reproducción en `docs/plans/2026-10-04-paneles-en-vercel.md`.

### Changed — dependencias de Supabase (2026-10-03)
- **`@supabase/ssr` 0.5.2 → 0.12.7 y `supabase-js` 2.107 → 2.117**, la combinación compatible (la
  0.12 pide 2.114 o más). **No resolvió** el error abierto de los paneles en Vercel: toda página de
  `/admin` que crea el cliente de Supabase muestra «Esta página no cargó» sin error registrado en el
  servidor. Diagnóstico y siguientes pruebas en `docs/plans/2026-10-04-paneles-en-vercel.md`.
- `createAdminClient` con import normal en lugar de `require()` dinámico: el build ya no avisa de
  «Critical dependency» ni de `process.version` en el Edge Runtime, y Supabase no se empaqueta dos veces.
- Fuera el código muerto: `registerAction` (nadie lo importaba; era el otro uso de la `service_role`)
  y `src/lib/supabase/client.ts` (sin uso).
- `schema.sql`: los helpers de RLS y las funciones de trigger ya no se pueden ejecutar como `anon`
  (Supabase da EXECUTE a `anon` por privilegios por defecto en `public`).

### Added — S10 y P1 (2026-10-03)
- **Alta de local desde el super admin** (`/admin/tenants` → «Crear restaurante»): crea el local
  activo, el usuario del dueño, su perfil y su configuración (colones por defecto); si algo falla
  deshace todo. La contraseña temporal se muestra una sola vez, con un mensaje listo para WhatsApp.
- **Editar categorías** (`updateCategory`): nombre en tres idiomas y orden en la carta.
- **Órdenes que se actualizan solas**: el tablero se refresca cada 15 s con la pestaña a la vista
  (no es tiempo real) e indica hace cuánto se actualizó.

### Security
- **Seguridad: las referencias entre tablas no pueden cruzar de un negocio a otro (S15; aplicado en
  producción el 2026-10-07, `verify.sql` en true).** Un platillo solo puede tener una categoría de su negocio, una orden una
  mesa de su negocio y una línea una orden y un platillo de su negocio (FK compuestas `(tenant_id, id)`,
  sección 13). El tope de pedidos por mesa de `place_order` cuenta solo órdenes del mismo negocio, así que
  otro negocio ya no puede bloquear las mesas de uno. Si alguna fila existente apuntara a otro negocio,
  `schema.sql` no la toca y avisa cuáles son. Lo comprueban `verify.sql` (filas 22 a 26) y
  `scripts/prueba-aislamiento.mjs` (sección 2b).
- **S10 cerrado:** todas las Server Actions de `/admin` y `/dashboard` validan con Zod, verifican la
  sesión y el rol en el servidor y devuelven el motivo del fallo (`ActionResult`). Los formularios lo
  muestran y bloquean el doble envío.
- **S4 cerrado:** `place_order` acepta hasta 30 platillos distintos y 20 unidades por platillo, como
  máximo 10 pedidos por mesa cada 10 minutos y 60 por local por minuto; recorta notas largas. La
  carta solo muestra los mensajes conocidos de la base. Índice nuevo `idx_orders_table_created`.
  Aplicado en producción el 2026-10-07.

### Design — Movimiento, sombras y blindaje de los paneles (2026-10-03)
Informe: `docs/plans/2026-10-03-movimiento-y-blindaje.md`.
- **Profundidad con la marca:** escala de elevación `panel-xs/sm/md/lg` y `btn-primary` con
  sombras tintadas del verde más oscuro (nada de gris). Tarjetas y cifras apenas separadas del
  papel; cajón móvil, diálogo y tarjeta de acceso, encima de la página. El botón primario tiene
  brillo arriba y apoyo abajo.
- **Respuesta al toque:** botones a `scale(0.97)` en 160 ms, enlaces del menú y botones de la
  barra móvil también; hover solo con mouse (`hov:`), así un toque en el teléfono no deja el
  fondo pegado. Botones de 44 px en el teléfono.
- **Entradas sin opacidad:** cambiar de sección sube el contenido 6 px (220 ms), las cifras
  entran en cascada de 40 ms, el cajón se desliza 24 px con un velo que oscurece de a poco y los
  avisos de error bajan 4 px. Nada parte de `opacity: 0` ni deja una transformación puesta;
  con movimiento reducido no se desplaza nada.
- **Acceso blindado:** con un error, el correo se queda, la contraseña se borra y recibe el foco,
  el error se anuncia y los campos lo referencian; no se puede enviar dos veces.
- **Primitivas para los formularios:** `SubmitButton` (estado de envío sola), `useFormSubmit`
  (no vacía los campos cuando la acción falla, ignora el doble envío) y `useConfirm` (diálogo de
  confirmación con la marca en lugar de `window.confirm`).
- **Textos y cifras extremos:** una nota o un nombre sin espacios ya no ensanchan la página en
  375 px (Órdenes desbordaba 351 px); cifras grandes parten línea; conteos con separador de miles.
- **Error de panel:** «Intentar de nuevo» vuelve a pedir los datos al servidor y muestra que
  está cargando (antes solo repintaba lo mismo).
- Cerrar sesión muestra «Cerrando sesión…» y no se manda dos veces.

## [1.5.0] — 2026-10-03 · Backend encendido: Supabase en producción, S1 y S3 cerrados, paneles con la marca

Informes: `docs/plans/2026-10-03-supabase-produccion-informe.md` y
`docs/plans/2026-10-03-auditoria-paneles.md`. Decisión: D-063 (base lista, sin clientes).

### Added
- `src/instrumentation.ts`: los errores del servidor quedan en los logs de Vercel con su mensaje
  real (en producción Next solo muestra un digest).

### Design — Paneles con sesión y pantallas de acceso (2026-10-03)
- **La entrada privada se podía usar a ciegas:** lo que se escribía en correo y contraseña era
  blanco sobre blanco y las etiquetas tenían contraste 1.6:1 (`cn` no resuelve conflictos de
  Tailwind y el `bg-white` del Input ganaba). Ahora comparte el marco de `/login`.
- **`/login` con la marca:** crema, serif, retícula QR, voseo ("Ingresá a tu panel"),
  autocompletado y error anunciado; la ayuda va por WhatsApp (D-039). Sale el pendiente
  «re-brandear /login».
- **Paneles en la paleta de DataFud** (crema/verde/stone en vez de slate; estados de orden, local
  y pago sin azul, violeta ni esmeralda). Nav activa sólida con `aria-current`, panel lateral
  móvil accesible (Escape, foco, sin `opacity: 0` inicial), enlace "Saltar al contenido",
  contenido a `max-w-6xl`. Cifras en la sans tabular: en Young Serif el "0" se leía "O".
- **Estados vacíos que enseñan qué hacer** en Resumen, Restaurantes, Pagos, Cargos, Planes,
  Menú, Órdenes, Mesas y Reportes; `error.tsx` (con el código del error) y `loading.tsx` en
  `/admin` y `/dashboard`.
- **Acciones seguras:** confirmación antes de suspender o cancelar un local, eliminar una
  categoría, un platillo, una mesa (su QR impreso deja de servir) o cancelar una orden; los
  formularios avisan si la acción falla en vez de quedarse en "Registrando..." para siempre.
- **Teléfono:** fichas en vez de tablas anchas, botones de 40-44 px, campos de 16 px (sin zoom
  en iOS) y sin desborde horizontal en Mesas.
- **Copy honesto y en voseo:** Órdenes ya no dice "en tiempo real" (las nuevas aparecen al
  recargar); estados de pago en español ("Pagado", no "paid"); las cifras de Cargos salen de
  `PRICING`; los botones de orden dicen la acción ("Empezar a preparar", "Marcar lista").
- **Fechas en la hora de Costa Rica** (`src/lib/dates.ts`): en Vercel el servidor está en UTC y
  una orden de las 8 p. m. se mostraba del día siguiente; "Órdenes hoy" usa el día local.
- Informe: `docs/plans/2026-10-03-auditoria-paneles.md`.

### Security — Backend listo para encender (2026-10-03)
- **S1 cerrado en el esquema.** Las tres vistas de reportes llevan `security_invoker = true` dentro
  del `create`, así que el RLS de `orders` y `order_items` filtra por negocio. Reportes además
  filtra por `tenant_id` (defensa en profundidad).
- **S3 cerrado en el esquema.** `currencies` con RLS de solo lectura para usuarios con sesión.
- **Permisos de la Data API explícitos** (sección 11 de `schema.sql`): desde el 2026-05-30 un
  proyecto nuevo de Supabase no los da solo. `anon` no tiene ningún permiso sobre tablas ni
  vistas (solo ejecuta `get_menu` y `place_order`); `authenticated` y `service_role` leen y
  escriben las tablas y solo leen las vistas; los helpers de RLS solo para quien tiene sesión.
- **El middleware corre.** `middleware.ts` pasó a `src/middleware.ts` (la línea "Middleware"
  aparece en el build). Sin variables de Supabase no hace nada, y solo pasa por los paneles,
  `/login` y la ruta privada: la landing, las cartas y los QR no lo tocan.

### Changed
- `verify.sql` es SQL puro: una sola tabla con `ok` por fila (enums, tablas, RLS, vistas con
  `security_invoker`, monedas, planes, permisos de `anon` y `authenticated`, super admin). Corre
  en el SQL Editor de Supabase y con `psql`.
- `supabase/super-admin.sql`: el perfil del super admin, con `<correo>` a completar.
- Encabezados de los `.sql` con el nombre DataFud; comentario de Resend en `.env.example` al día
  con D-039.
- Informe y runbook del encendido: `docs/plans/2026-10-03-supabase-produccion-informe.md`.

## [1.4.1] — 2026-09-25 · Ajustes finales: fundadores en cualquier plan, plazos con material + pago, a quién le pagás

Informe: `docs/plans/ajustes-loop-report.md`.

### Changed — Loop "ajustes finales" (2026-09-25)
- **Fundadores en cualquier plan (D-057).** En la Carta, implementación sin costo; en Estándar o
  Empresarial, ₡24 900 menos en la implementación del sistema; en los dos casos 1 stand QR 3D. En
  la pastilla del hero, la tarjeta de fundadores, el FAQ y los términos.
- **Detalle del descuento de Carta a sistema (D-058):** ₡24 900 también con el pago anual; un
  fundador no tiene descuento; los 6 meses cuentan desde que la carta quedó publicada.
- **Hardware pedido después (D-059):** también por adelantado, al aprobar el diseño.
- **El plazo corre desde el material y el pago de la implementación, lo que llegue último
  (D-060):** en la garantía, el FAQ de "hábiles" y los términos.
- **"48 horas hábiles" en `<title>`/meta, OG, JSON-LD y guías (D-061).** El H1 se queda ("lista
  en 48 horas") y la línea de precio del hero dice "Garantía: carta en 48 horas hábiles".
- **Términos 1.2** (25 de setiembre de 2026). Ningún monto cambió.
- **El botón flotante de WhatsApp aparece recién al pasar el hero** (en el teléfono tapaba la
  esquina del render; el hero ya tiene su propio botón). Sin JavaScript se muestra siempre.
- **"≈ US$" en su propia línea** en todas las tarjetas de planes y de hardware.
- **El teléfono de `#demo` dice "Nuestra carta."** bajo "Verde Limón", igual que `/c/ejemplo`
  (decía "SODA TICA").
- **A quién le pagás (D-062).** `#confianza` y los términos dicen "DataFud es el nombre comercial
  con el que opera Steven Galo, responsable legal del servicio". En los términos reemplaza la
  frase anterior, que nombraba otro nombre comercial y confundía.

## [1.4.0] — 2026-09-25 · Lista para prospectar: demo con fotos reales, colón legible, condiciones comerciales cerradas

Informe: `docs/plans/pulido-loop-report.md`.

### Changed — Loop "pulido" (2026-09-25)
- **Las fuentes de marca pintan por primera vez desde el rediseño editorial.** `globals.css`
  redeclaraba `--font-sans` y `--font-display` en `:root` con Georgia y la fuente del sistema, y
  en el CSS compilado esa regla quedaba después de la de `next/font`: la web se veía en Georgia y
  Segoe UI/SF/Roboto mientras bajaba los `woff2` de Hanken Grotesk y Young Serif sin usarlos.
  Ahora pintan las de `docs/BRAND.md` (medido con CDP: Young Serif ×40 en el h1, Hanken Grotesk
  ×212 en el texto). El título del hero pasa a tres líneas a 375 px.
- **"₡" se ve igual en todos los teléfonos (D-052).** Ni Hanken Grotesk ni Young Serif tienen
  U+20A1 (verificado con fontTools): cada sistema lo dibujaba con su fuente (Times New Roman,
  Arial, Roboto…) y a 13 px podía leerse como "€". Se agrega "DataFudColon": subfuentes de Inter
  (OFL) con solo ese glifo, en 400/600/700, < 1 KB cada una, servidas desde `public/fonts/` con
  `unicode-range: U+20A1` y primeras en los stacks `sans` y `display`. Ningún otro carácter
  cambia de fuente (medido glifo por glifo con CDP en `/` y `/c/ejemplo`).
- **La imagen OG dibuja "₡14 900" en lugar de "14 900 colones"** con la misma subfuente en TTF.
- **Íconos y logo livianos.** El favicon era `icono-main.png` de 782 KB. Ahora Next sirve
  `src/app/favicon.ico` (16/32/48, 6,5 KB), `icon.png` (512 px, 15,8 KB) y `apple-icon.png`
  (180 px, 2 KB) por convención, y `layout.tsx` ya no declara `icons`. `logo-main.png` baja de
  840 KB a 42,9 KB e `icono-main.png` (el que referencia el JSON-LD) de 782 KB a 28,3 KB, con el
  mismo nombre y las mismas dimensiones (PNG con paleta).
- **Condiciones comerciales publicadas (D-034 a D-038, D-047, D-048).** Bajo los planes: "Precios
  finales en colones, IVA incluido. La mensualidad arranca el día que tu carta queda publicada".
  La FAQ pasa de 15 a 18 preguntas (IVA, cuándo empieza la mensualidad, qué son "hábiles", cómo se
  paga el hardware; envíos se une a pedido mínimo) y la de "empezar con la Carta" suma el
  descuento de la implementación dentro de los primeros 6 meses. JSON-LD `FAQPage` idéntico a lo
  visible (18 = 18). Las etiquetas de plazo de los planes dicen "hábiles". **Términos 1.1** (25 de
  setiembre de 2026): IVA incluido, plazos hábiles, inicio de la mensualidad, pago del hardware,
  paso de la Carta a un plan con pedidos, oferta de fundadores y garantía de plazo solo para la
  Carta. La web ya no promete factura electrónica. Ningún monto cambió.
- **El cierre ya no tiene un QR detrás del botón de WhatsApp (D-056).** El fondo usa
  `public/renders/ambiente-piedra-cierre.webp`, un recorte del render de piedra sin el panel del
  stand (la piedra, la tarjeta NFC y la base del stand). El QR del hero se queda. Contraste AA a
  375, 768, 1024 y 1440 px.
- **Enlace "Saltar al contenido"** en la landing, las guías y los legales: invisible hasta que
  recibe foco con el teclado y lleva a `<main id="contenido">`.
- **`/preview/dashboard`** tiene `<main>` y sus textos chicos pasan AA (el rótulo "Panel del
  restaurante" estaba en 4,18:1).

### Fixed — Loop "pulido"
- `sharp` declarado en `dependencies` (0.35.4, la versión que ya resolvía el lockfile): los
  scripts de cartas lo usan directo y antes llegaba solo como dependencia de `next`.
- `scripts/carta-kit.mjs` elige Chromium en este orden: `KIT_CHROMIUM`, `/opt/pw-browsers/chromium`
  y el de Playwright; sin ninguno (o con uno inválido) falla con un mensaje que dice
  `npx playwright install chromium`, antes de escribir nada.
- El paquete se llama `datafud` (quedaba el nombre viejo en `package.json`, el lockfile y
  `.env.example`). Los `.sql` de `supabase/` no se tocan: quedan para el loop del backend.
- `qa:landing` no cuenta como área táctil chica un enlace `sr-only` mientras está oculto.
- Revisión final de un dueño de soda sin contexto: el gallo pinto de la demo pasa a la foto tica
  (los frijoles no se leían a 96 px) y la anterior queda de portada; la hamburguesa es "de pollo",
  la pizza y el bowl dicen lo que muestran sus fotos. "Día 15" pasa a "Día hábil 15", "¿Cómo
  pago?" separa implementación y mensualidad, y el "QR provisional" se explica como la hoja de QR
  con el mismo código de los stands.
- **Las fotos de la demo muestran el platillo que nombran y se sirven desde el sitio (D-053).**
  El "gallo pinto" era un guiso de pollo, el "casado" una ensalada y la "limonada" tres cócteles;
  los panqueques llevaban una mano. Las 14 fotos (el café chorreado ya tiene la suya) son reales,
  de Unsplash o Pexels, optimizadas con `carta-fotos.mjs` y alojadas en
  `public/demo/platos/<id>.webp`; la portada de la demo pasa de una terraza frente al mar a un
  desayuno tico (`public/demo/portada.webp`). Créditos en `docs/marca/creditos-demo.md`. Donde la
  foto no calzaba con la descripción, se ajustó la descripción: el casado queda "con carne
  mechada". `/c/ejemplo` hace 0 requests a otros hosts (antes 13 a `images.unsplash.com`).
- **`/_next/image` solo acepta imágenes de Supabase Storage (D-054).**
  `/_next/image?url=https://example.com/x.jpg` responde 400.
- **`qa:landing` falla si una página pide una imagen a otro host** (antes era un aviso).

## [1.3.1] — 2026-09-25 · Imágenes de la web sin texto ni marcas inventadas; QR reales

Informe: `docs/plans/imagenes-loop-report.md`.

### Changed — Loop "imágenes" (2026-09-25)
- **El hero muestra un render del producto con su etiqueta (D-049, D-050).** `banner.png` (precios
  en euros, un carrito que la Carta no tiene, "ESCANEA" en tuteo y comida generada) se reemplaza
  por `public/renders/ambiente-mesa.webp`: un stand y una tarjeta NFC en una mesa, con el chip
  "Render ilustrativo". Su QR es real y abre `https://datafud.com/q/demo26` (D-051).
  `banner.png` se borró del repo.
- **La tarjeta NFC de `#hardware` muestra la tarjeta que se vende (D-049).** `nfc.png` (personas,
  una mano, comida generada y un disco metálico que no es el producto) se reemplaza por
  `public/renders/tarjeta-nfc.webp`, encuadrado para que la tarjeta se vea entera en 5/2 y 16/9.
  La etiqueta "Render ilustrativo" de esa pieza pasa arriba a la derecha para no tapar la tarjeta.
  `nfc.png` se borró del repo.
- **El fondo del cierre ya no muestra un restaurante inventado (D-049).** `cta-bg.png` ("THE
  WOODEN OAK", "SCAN FOR MENU", personas y comida) se reemplaza por
  `public/renders/ambiente-piedra.webp`, decorativo y bajo las mismas capas oscuras. La capa se
  estira a la derecha para que el stand caiga fuera de la columna de texto. Contraste medido
  contra el píxel más claro detrás de cada texto: todo AA a 375, 768, 1024 y 1440 px.
  `cta-bg.png` se borró del repo.

### Fixed — Loop "imágenes" (2026-09-25)
- **Los QR de los renders de estudio escanean (D-051).** `stand-qr-3d.webp`,
  `stand-qr-3d-nfc.webp` y `stand-resenas.webp` tenían un QR dibujado por la IA, con módulos
  borrosos, que no decodificaba. Se les pegó el QR real de `https://datafud.com/q/demo26` (ECC H,
  el mismo que genera el kit de entrega) con perspectiva sobre el panel blanco, negro puro y 1
  módulo de margen. Mismo nombre; pesan 35–38 KB. Decodifican el original y las variantes de
  640, 750 y 1080 px que sirve `next/image`.

### Removed — Loop "imágenes" (2026-09-25)
- `public/hardware-familia.webp`: sin uso desde que se agregó y con tres QR inventados por la IA
  que no decodifican; se servía igual en `datafud.com/hardware-familia.webp`.
- `public/libro-marca.png` pasa a `docs/marca/libro-marca.png`: sin uso en la web, con errores de
  texto ("GR Menus", "Analvtics") y una promesa ("Orders. Analytics.") que la Carta no cumple.

## [1.3.0] — 2026-09-25 · Entrega de la Carta lista

Informe: `docs/plans/entrega-loop-report.md`.

### Added — Loop "cierre de la entrega" (2026-09-25)
- **Alta de una carta desde CSV (D-046).** `scripts/carta-nueva.mjs <slug>` lee
  `entregas/<slug>/menu.csv` y `carta.json`, valida (precios, categorías, fotos que falten, límites
  del plan leídos de `PRICING`), optimiza las fotos y escribe el `.ts`, su entrada en `CARTAS` y la
  línea del código en `qr.ts`. `scripts/carta-borrar.mjs` da de baja un local dejando su código
  impreso **reservado**, nunca reutilizable.
- **Kit de entrega por carta (D-044).** `scripts/carta-kit.mjs <slug>` genera el QR en PNG a
  2000 px, una hoja tamaño carta con 4 QR para recortar y el PDF de la carta en español y en
  inglés. Sin código impreso el script se niega, y `--base` solo acepta una dirección pública:
  lo que se graba en un QR queda impreso para siempre.
- **El logo del local se pinta en la carta (D-042)**, a 52 px sobre fondo blanco. Ya viajaba en el
  payload y nadie lo mostraba, mientras la web prometía "carta a tu marca: colores, logo y fotos".
- **Subtítulo propio por local (D-045)**, con `CartaEstatica.tagline`.
- `npm run check:cartas`, que corre antes de cada `next build`.

### Changed — Loop "cierre de la entrega" (2026-09-25)
- **Las fotos se optimizan (D-043).** Una carta de 6 fotos de teléfono pasaba de 15,07 MB a
  **1,20 MB**; una de 60 platillos, de 3,65 MB a **1,69 MB al abrir**. El presupuesto por foto se
  reparte según cuántas tenga la carta: 150 KB es el techo de D-043, no el objetivo.
- El subtítulo por defecto deja de suponer cómo se ordena: "Nuestra carta." en vez de "Consultá a
  tu salonero para ordenar", que no sirve para una soda que cobra en caja.
- **El plan de 15 días de `OFERTA.md` nombra los dos desarrollos que faltan** — alta de local
  desde el super admin y editar un platillo — en vez de darlos por hechos.
- `founderOffer.remaining`: con `null` no se dice cuántos cupos quedan, con un número se dice
  "Quedan N de 10", y con 0 la oferta se apaga sola.
- `/menu-digital-costa-rica` dice de dónde salen los rangos de precio de la competencia.
- La demo estrena logo: era la única carta que no enseñaba la promesa que vende.

### Fixed — Loop "cierre de la entrega" (2026-09-25)
- **Los precios en inglés salían con coma decimal** (`$8,50`): un turista lee esa coma como
  separador de miles. El precio se escribe según el idioma en que se está leyendo la carta.
- El chequeo de códigos de QR repetidos **no veía los reservados**, así que se podía reutilizar el
  código de un local que se fue, justo lo que D-014 prohíbe.
- La regla de los códigos prohibía la letra `o` cuando el propio `demo26` la usa: sin el dígito `0`
  en el alfabeto, la `o` no se confunde con nada.
- El banner de la demo desbordaba su barra de 41 px a 375 px y se montaba sobre la carta.
- En el PDF, la cabecera podía salir de otro color (transparencia mezclada por el visor) y pesaba
  5,88 MB por las fotos reencodificadas sin pérdida: ahora color plano y **212 KB**.

## [1.2.0] — 2026-09-25 · Oferta sólida y Carta entregable

Informe: `docs/plans/oferta-loop-report.md`.

### Added — Loop "oferta sólida" (2026-09-25)
- **Carta entregable sin backend (D-040).** `/c/<slug>` publica la carta de un local desde
  `src/content/cartas/`, con el mismo formato que devuelve `get_menu`. `MenuClient` acepta
  `ordering`: en `false` no hay botones de agregar, barra de orden ni carrito, y la cabecera
  muestra solo "Menú". Nuevos `orderingTagline` y `cartaTagline` en los tres idiomas.
- **QR y NFC impresos permanentes (D-014).** `/q/<código>` redirige (307) al destino declarado en
  `src/content/qr.ts`; un código desconocido cae en `/?qr=desconocido`. Si la carta se mueve, se
  cambia una línea y el material impreso sigue sirviendo.
- **Demo del plan Carta** en `/preview/carta`: lo primero que ve un prospecto.
- `docs/ventas/OFERTA.md`: qué se vende, qué no incluye, cómo se entrega una Carta en 48 h, el
  plan de 15 días hábiles para encender el backend y las decisiones propuestas D-032 a D-038.

### Changed — Loop "oferta sólida" (2026-09-25)
- **Canal único: WhatsApp (D-039).** El correo desaparece de la web: sin tarjeta en `#contacto`,
  sin línea en el footer, sin `mailto:`, sin `email` en el JSON-LD y sin menciones en términos,
  privacidad ni FAQ. `SITE.email` pasa a `SITE.leadsEmail`, destino interno del formulario que no
  se renderiza nunca; fuera `hasEmail()` y `mailLink()`.
- **Voz de empresa (D-041).** "DataFud es una empresa costarricense dedicada a sodas, cafeterías y
  restaurantes" reemplaza a "somos un proyecto chico"; la firma del fundador pasa a la tarjeta
  "Atención DataFud"; el footer dice "DATAFUD · COSTA RICA"; los términos nombran al titular como
  "DataFud"; `authors`/`creator` y el JSON-LD dejan de decir GaloDev. Los legales siguen nombrando
  al responsable legal real.
- El hero, las tres guías, el QR de escritorio y el `sitemap` apuntan a `/preview/carta`; la
  maqueta del teléfono de `#demo` pierde el carrito y la mesa.
- Los platillos de la demo suman descripción en inglés: la carta vende el cambio ES/EN y en inglés
  mostraba las descripciones en español.
- `qa:landing` recorre además `/preview/carta` y `/c/ejemplo`.

### Fixed — Loop "oferta sólida" (2026-09-25)
- La demo decía "¡Orden enviada! La cocina ya la recibió." cuando no hay cocina ni base de datos:
  nuevo `orderSentDemo` en los tres idiomas.
- El conmutador ES/EN (32×25 px) y los chips de categoría (30 px de alto) pasan a 44 px, y los
  botones de idioma suman `aria-label`, `aria-pressed` y `lang`.
- El `sitemap` no incluía ninguna carta: una carta con `indexable: true` quedaba permitida en
  Google pero nunca anunciada.
- "Verde Limon" sin tilde en la descripción en inglés de la limonada.
- La pantalla de confirmación ya no escribe "Mesa" cuando la carta no tiene mesa.

## [1.1.0] — 2026-09-22 · Landing lista para vender

Informe: `docs/plans/venta-loop-report.md`.

### Changed — Loop "lista para vender" (2026-09-22)
- Oferta en colones primero (D-023): Carta ₡14 900/mes, Estándar ₡24 900, Empresarial ₡49 900, con
  US$ de referencia. Implementación por tipo (Carta ₡24 900; sistema ₡125 000), primer pago visible
  por plan, pago anual de la Carta (₡149 000), oferta de fundadores y garantía de 48 h.
  Carta con 2 idiomas y 60 platillos; Estándar con 150. Hardware en colones (desde ₡6 000).
  Nuevo `formatCrc()`; JSON-LD con ofertas en CRC y USD.
- Hero: "Tu carta digital con QR, lista en 48 horas", etiqueta en español, CTA "Quiero mi carta",
  línea "Desde ₡14 900/mes" y pastilla de fundadores. Title, description y OG locales. Sale
  "cierra ventas" de todo el sitio.
- `/terminos` y `/privacidad` versión 1.0: sin borrador ni `[REVISAR]`; responsable, jurisdicción,
  reembolsos, garantía del hardware, permanencia y Ley 8968.
- "Por qué DataFud" reemplaza a "Confianza": cuatro puntos verificables y firma de Steven Galo
  (avatar "SG" hasta que haya foto). Testimonios solo si hay reales; renders con "Render
  ilustrativo"; redes en el footer solo con URL.
- Preguntas frecuentes: 15, con las de Costa Rica (SINPE, factura, contrato, garantía de 48 h,
  pedido mínimo, envíos fuera de la GAM, Uber Eats/PedidosYa, qué pasa si algo falla).
- Demo: colones sin decimales ("₡2 800") en toda la app, "Mesa 1" sin duplicar, platillos más
  vendidos ordenados, voseo, /preview/admin fuera del recorrido (noindex). QR real a la carta demo
  en la landing desde tablet. `qa:landing` cubre /preview y verifica el QR.
- Landing más corta (−30 % de alto en móvil): 8 secciones en orden hero → cómo funciona → demo →
  planes → hardware → por qué DataFud → preguntas → contacto. Fuera la tira de monedas, las cifras,
  "El sistema", el bloque de ambiente y el paso a paso con fotos. Textos mínimos de 12 px.
  "Hecho en Costa Rica" en el footer.
- Medición: UTMs en los eventos de Vercel y Meta Pixel opcional (`NEXT_PUBLIC_META_PIXEL_ID`) con
  PageView, Lead (WhatsApp y formulario) y ViewContent (demo). Sin la variable no se carga nada.

### Added — Loop "lista para vender"
- Guías de SEO local: `/menu-digital-costa-rica`, `/menu-digital-para-sodas` y
  `/menu-qr-restaurantes-turisticos`, con precios desde `PRICING`, FAQ propia, OG y sitemap.
- JSON-LD `LocalBusiness` (sin dirección postal) junto a `Organization`.
- `docs/ventas/`: kit de prospección (enlaces con UTM, mensajes, guion, objeciones) y plan de
  contenido de 30 días.

### Fixed — Verificación final (V12)
- Topes de la Carta visibles (60 platillos · 5 categorías · 8 mesas con QR) y hardware "aparte" en
  planes; la landing se ve completa sin JavaScript; garantía con alcance y devolución claros;
  cancelación y aviso tardío sin contradicciones; FAQ "¿Por qué cuesta más que una carta QR que armo
  yo?"; Open Graph y Twitter completos por página; bloque en inglés en la guía de turísticos.

Fachada de venta ("landing primero", decisiones D-010 a D-013). Sin backend en producción;
cada unidad se publica en `main` desde el loop autónomo (`docs/plans/landing-loop-state.md`).

### Added
- `src/lib/site.ts`: datos de contacto centralizados (WhatsApp, correo, nombre comercial) y
  helpers `waLink` / `waProps` / `mailLink` que degradan a `#contacto` si falta el dato.
- `PRICING`: plazos por plan (`deliveryLabel`), nombre comercial del plan Básico como
  "Carta", `delivery` (48 h / 15 días) y `hardware` (stand QR 3D, tarjeta NFC, stand QR 3D +
  NFC, stand de reseñas) con precios base.
- Sección `#contacto` con WhatsApp, correo y formulario (Server Action + Zod + honeypot +
  Resend). El formulario solo se renderiza si el servidor tiene `RESEND_API_KEY`.
- Botón flotante de WhatsApp en móvil. Iconos `whatsapp`, `mail`, `menu`, `x`, `chevron-down`.
- Secciones nuevas de la landing: `#hardware` (cuatro productos desde `PRICING.hardware`,
  ilustraciones SVG de marca mientras llegan las fotos), `#demo` (teaser de "Verde Limón" en
  marco de teléfono), `#implementacion` (línea de tiempo 0 → 48 h → días 2-5 → día 15),
  `#confianza` (cuatro compromisos), `#preguntas` (acordeón accesible con 11 preguntas en
  `src/lib/faq.ts`). Nav final Producto · Hardware · Planes · Demo · Preguntas con menú móvil.
- Páginas `/terminos` y `/privacidad` (borrador con `[REVISAR]` y aviso visible).
- SEO: `sitemap.ts`, `robots.ts`, metadatos con plantilla, Open Graph y Twitter, imagen OG
  generada por página, canonical por página y JSON-LD (Organization, Product ×3, FAQPage).
- Analítica: `@vercel/analytics` con eventos `whatsapp_click {origen}`, `demo_open {vista}` y
  `contact_submit {resultado}`.
- Accesibilidad: contraste AA, áreas táctiles ≥ 44 px, foco visible global, `<main>`, orden de
  encabezados. Lighthouse móvil 96 / 100 / 96 / 100.
- Dependencias: `resend`, `@vercel/analytics`; dev: `@playwright/test`, `lighthouse`.

### Changed
- Todos los CTA de la landing abren WhatsApp con mensaje prellenado según el origen; ya no
  hay enlaces a `/register`. `/register` redirige a `/#contacto`.
- Promesas alineadas a la realidad: "Carta lista en 48 horas" y "Sistema completo en 15
  días" en highlights, stats, planes e implementación. Plan Básico se vende como "Carta"
  (sin pedidos en mesa) y cada plan muestra su plazo.
- Copy en voseo; se quitaron "tiempo real", "24/7", "exportación", "trial", "crea tu
  cuenta", "dominio propio" y las frases que insinuaban clientes existentes.
- Footer con los datos de contacto reales. `docs/MARKETING.md` y `docs/PRODUCT.md` alineados.

### Security (correcciones post-revisión 2026-09-20)
- Las semillas de usuarios salen de `supabase/schema.sql`: viven en `supabase/seed.dev.sql`
  (solo desarrollo), con la contraseña por variable de psql y guardas que abortan si falta.
  Ningún archivo vigente contiene la contraseña antigua; README avisa que está en el historial
  público y no debe reutilizarse. `verify.sql` separa las comprobaciones que dependen del seed.
- La ruta privada del super admin deja de anunciarse en `robots.txt`; `/login`, `/register` y
  la ruta privada llevan `noindex, nofollow` por metadata y por cabecera `X-Robots-Tag`.
- Formulario de contacto resistente a abuso sin infraestructura nueva: trampa de tiempo medida
  en el cliente, tope de dos enlaces por mensaje y Cloudflare Turnstile opcional
  (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`).
- `next` y `eslint-config-next` a 15.5.25 (cierra las advisories críticas de Next 15.5.19).
  `npm audit --omit=dev` queda solo con el `postcss` que Next 15 empaqueta internamente, cuyo
  arreglo exige Next 16 (salto mayor, fuera de esta etapa).

### Changed (correcciones post-revisión 2026-09-20)
- Sin "Ingresar" en nav, menú móvil ni footer. `/login` decide en el servidor: sin variables de
  Supabase muestra un aviso de marca con CTA a WhatsApp; con variables, el formulario de siempre.
- Copy sin promesas de resultado: stand de reseñas, act-break y planes Estándar/Empresarial
  (funciones reales de reportes; soporte sin adjetivos de tiempo de respuesta).
- QA de la landing como script versionado (`npm run qa:landing`, `scripts/qa-landing.mjs`);
  `lighthouse` fuera de las dependencias.
- `CLAUDE.md` en la raíz con reglas, mapa, trampas y el protocolo de alineación con el vault
  (`docs/vault-sync/`).

### Removed
- Credenciales de la cuenta demo visibles en `/login`.
- `PRICING.trialDays` (sin uso) y `lighthouse` de `devDependencies`.
- Bloque de tarjetas NFC dentro de planes (la oferta de hardware vive en `#hardware`).

---

## [1.0.1] — 2026-06-24

Primera versión documentada y verificada de punta a punta. Auditoría profesional,
landing rediseñada, demo showcase completa y documentación integral del proyecto.

### Added — Documentación
- **`docs/PRODUCT.md`** — contexto completo: qué es, para qué sirve, para quién, arquitectura, modelo de datos, seguridad, planes y estado.
- **`docs/MARKETING.md`** — línea de venta y marketing: propuesta de valor, público, mensajes, oferta/precios, objeciones, tono de marca.
- **`docs/BRAND.md`** — guía de marca: logo, paleta, tipografía, motion, voz y reglas anti-slop.
- **`docs/USER_MANUAL.md`** — manual de usuario detallado para los 3 roles (comensal, restaurante, super admin).
- **`docs/README.md`** — índice de toda la documentación.

### Added — Demo showcase "Verde Limón"
Restaurante ficticio montado de punta a punta como demostración profesional y funcional (`/preview`).
- **Datos demo ricos** (`src/lib/demo/mock.ts`): menú de 14 platillos con fotografía en 5 categorías, comandas en vivo en todos los estados, ventas de 7 días, top vendidos, 5 tenants y pagos.
- **Carta del comensal inmersiva e interactiva** (`menu-client.tsx`): header con cover dinámico, chips de categoría sticky con scroll-spy, tarjetas con foto, carrito en bottom-sheet y confirmación. Flujo de pedido funcional (agregar → carrito → enviar → confirmación) sin backend.
- **Tour de demo** rediseñado y **banner de demo** de marca con acceso a las 3 vistas.
- **Panel del restaurante** de la demo re-brandeado a la identidad DataFud con datos ricos.

### Added — Landing rediseñada (dirección audaz)
- Nuevas secciones: hero con motivo QR animado, tira de monedas (marquee) + stats con count-up, **"cómo funciona" pinneada con scroll**, "el sistema" con parallax, act-break atmosférico, cierre oscuro.
- Componentes de interacción: `scroll-progress`, `count-up`, `parallax`, `magnetic-cta`, `pinned-steps`.
- Set fotográfico de stock (licencia libre) art-dirigido a la paleta de marca.
- Motion 60fps (solo transform/opacity), con `prefers-reduced-motion` respetado.

### Added — Modelo de cargos puntuales
- Tabla **`tenant_charges`** + enum `charge_kind` (`implementation` | `nfc_cards` | `other`) con RLS (super admin gestiona; tenant lee los suyos) en `supabase/schema.sql`.
- Panel **`/admin/charges`** + acción `registerCharge` para registrar la implementación única ($249) y las tarjetas NFC ($15/u).
- Tipos `ChargeKind` / `TenantCharge` y constantes `PRICING` como única fuente de verdad de precios.

### Changed — Alineación a la línea de venta
- Límites de plan alineados a la landing: **Básico 20 / Estándar 70 platillos** (antes 30/100), en `schema.sql`, `constants.ts` y el spec.
- `pricing-v2.tsx` lee precios desde `PRICING` (landing = fuente de verdad).
- Spec de diseño actualizado (setup, NFC, límites y nota de fuente de verdad).

### Fixed
- **Rollback transaccional en el registro** (`registerAction`): si falla la creación del negocio/perfil ya no quedan usuarios huérfanos.
- Validación numérica en `registerPayment` y `registerCharge`.
- Enlace roto del logo en el nav (`/v2` → `/`).

### Removed
- Código muerto: `page.v1.bak.tsx` y los componentes v1 `marketing/landing-nav.tsx` y `marketing/pricing.tsx`.

### Tooling
- **ESLint** configurado (`eslint-config-next`); `next lint` sin errores.
- `.claude/` añadido a `.gitignore`.

### Verificación
- `tsc --noEmit`, `next lint` y `next build` (21 rutas) en verde.
- Flujos de la demo probados funcionalmente: pedido del comensal end-to-end, dashboard y admin con datos reales, formularios, sin errores de consola ni requests fallidos.
- Único warning: `@supabase/supabase-js` *Critical dependency* (benigno, upstream).

---

## [0.1.0] — 2026-06-03 → 2026-06-04

Construcción inicial del SaaS de menú digital multi-tenant.

### Added
- Esquema Postgres idempotente (`supabase/schema.sql`): tablas, RLS por `tenant_id`, funciones `SECURITY DEFINER` (`get_menu`, `place_order`), vistas de reportes y semillas (monedas Latam, planes, super admin + tenant demo).
- Las 4 vistas: landing, menú del comensal por QR (`/m/[tenant]/[table]`), panel del restaurante (`/dashboard`), panel super admin (`/admin`).
- Auth con Supabase, i18n (es/en/pt), formateo de monedas, sistema de iconos SVG y modo preview sin backend.
- Ruta privada ofuscada para el super admin.
- Sistema de diseño Editorial Culinary (`.impeccable.md`).

[1.0.1]: https://github.com/stevengalocr/datafud
[0.1.0]: https://github.com/stevengalocr/datafud
