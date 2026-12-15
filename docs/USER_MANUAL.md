# DataFud — Manual de usuario

> Guía paso a paso para usar DataFud. Está escrita para que **cualquier persona** la
> entienda, sin conocimientos técnicos. Cubre los tres roles del sistema.

---

## 1. ¿Qué es DataFud?

DataFud es un **menú digital** para restaurantes, sodas y cafeterías. El comensal escanea
un **código QR** (o toca una **tarjeta NFC**) en su mesa, ve la carta en su teléfono y envía
su pedido a la cocina — **sin instalar apps ni crear cuenta**. El restaurante gestiona su
menú y sus pedidos desde un panel, y el dueño del servicio administra a todos los clientes.

**Tres tipos de usuario:**
1. 🧑‍🍳 **Comensal** — el cliente en la mesa. No necesita cuenta.
2. 🏪 **Restaurante** — dueño o encargado. Gestiona su negocio en `/dashboard`.
3. 🛡️ **Super admin** — dueño del SaaS (DataFud/GaloDev). Administra todo en `/admin`.

> ¿Quieres verlo sin instalar nada? Entra a **`/preview`**: es un recorrido por un
> restaurante de ejemplo ("Verde Limón") con todo funcionando.

---

## 2. 🧑‍🍳 Para el comensal — pedir desde la mesa

1. **Escanea el QR** de la mesa con la cámara del teléfono (o **acerca el teléfono** a la
   tarjeta NFC). Se abre la carta al instante, sin descargar nada.
2. **Explora el menú.** Usa las pestañas de categoría (Desayunos, Bebidas, etc.) para saltar
   entre secciones. Cada platillo muestra foto, descripción y precio.
3. **Cambia de idioma** (si el restaurante lo ofrece) con el selector arriba a la derecha.
4. **Agrega platillos** con el botón **Agregar**. Ajusta cantidades con **−** y **+**. Si el
   platillo tiene **opciones** (acompañamiento, tamaño, extras), se abre una hoja para elegirlas;
   las obligatorias vienen marcadas y el precio se actualiza con cada extra.
5. **Revisa tu orden**: toca la barra **"Tu orden"** abajo para abrir el carrito. Ahí puedes
   cambiar cantidades y escribir una **nota para la cocina** (ej. "sin cebolla").
6. **Envía la orden** con **Enviar orden**. Verás la confirmación *"¡Orden enviada!"* y la
   comanda llega de inmediato al panel de la cocina. Si el local cobra servicio, la cuenta lo
   muestra aparte (subtotal, servicio y total).
7. **¿Necesitás algo?** Arriba de la carta están **Llamar al salonero** y **Pedir la cuenta**: el
   aviso le llega al panel del local.
8. **Pagas en el local** — DataFud no cobra al comensal; solo toma el pedido.

---

## 3. 🏪 Para el restaurante — el panel (`/dashboard`)

### Ingresar
- Entra a **`/login`** con el correo y contraseña de tu negocio. Te lleva a tu panel.
- La primera vez entrás con la **contraseña temporal** que te mandamos por WhatsApp: el panel te
  lleva a Configuración y te pide cambiarla por una tuya antes de usar lo demás.

### Resumen
Al entrar ves el **resumen del día**: órdenes de hoy, vendido hoy y las órdenes **por atender**.

### Comandas en vivo (Órdenes)
- Cada pedido aparece con su mesa, platillos, nota y **estado**.
- Avanza el estado conforme cocinas: **Pendiente → En preparación → Lista → Entregada → Pagada**. Solo se aceptan los pasos del servicio, en ese orden.
- Si te equivocás de paso, **Deshacer** te devuelve al estado anterior durante un minuto.
- Un restaurante suspendido o cancelado ve su panel en solo lectura.
- Las notas del comensal se resaltan para no pasarlas por alto, y las **opciones** elegidas
  («Papas · Huevo frito») salen debajo de cada platillo.
- Arriba, **Mesas que llaman**: la mesa que llamó al salonero o pidió la cuenta, hace cuánto, y
  **Atendido** para quitarla.
- **Activar sonido** hace sonar el panel cuando entra una orden o llama una mesa (el navegador lo
  pide la primera vez; queda guardado en ese aparato).

### Cocina
- La **vista de cocina** muestra solo lo que hay que preparar: **Nuevas** y **En preparación**, la
  más vieja primero, en letra grande, con opciones, notas y los minutos de espera (en ámbar desde
  los 10 y en rojo desde los 20).
- Un botón por orden (**Empezar a preparar**, **Marcar lista**), **pantalla completa** para una
  tableta en la cocina y el mismo **sonido** de Órdenes.

### Menú (categorías y platillos)
- Crea **categorías** (ej. Desayunos, Bebidas) y dentro de ellas tus **platillos**.
- Cada platillo lleva nombre, descripción, **precio**, foto y disponibilidad.
- Marca un platillo como **agotado** para ocultarlo temporalmente sin borrarlo.
- **Opciones y extras:** en cada platillo podés agregar grupos (por ejemplo «Acompañamiento»,
  obligatorio, elegí una; o «Extras», opcional, hasta 2) con su precio extra y su disponibilidad.
  **Copiar opciones de otro platillo** evita cargarlas dos veces.
- Los límites (cantidad de platillos/categorías) dependen de tu **plan**.

### Mesas y QR
- Crea tus **mesas**; cada una genera un **código QR** único. Imprímelo y colócalo en la mesa
  (o grábalo en una tarjeta NFC).
- **Hoja para imprimir todas las mesas:** una tarjeta por mesa con tu logo, el nombre de la mesa y
  su QR, seis por hoja, lista para recortar.

### Reportes
- **Ventas por día**, **ticket promedio** y **platillos más vendidos**. Te dicen qué funciona.

### Configuración
- **Moneda** (todas las de Latam + USD), **idiomas** activos, **nombre, dirección y branding**
  (colores y logo de tu marca, según tu plan) y el **cambio de tu contraseña**.
- **Cobro en la mesa:** el cargo por servicio en porcentaje (en Costa Rica, 10 %). Se suma aparte
  del precio de los platillos. Con 0 no se cobra.
- El plan **Carta** no recibe pedidos desde la mesa: el comensal ve la carta, sin carrito ni
  llamados.

---

## 4. 🛡️ Para el super admin — administración (`/admin`)

> Acceso por una **ruta privada y no listada** (no aparece en menús públicos).

### Restaurantes (tenants)
- Ve todos los negocios con su **estado**: Prueba, Activo, Suspendido o Cancelado.
- **Aprueba, suspende o reactiva** un restaurante.

### Pagos
- Registra las **mensualidades** de cada restaurante (monto, periodo, estado). Al registrar
  un pago, el restaurante se mantiene **Activo**.

### Cargos (`/admin/charges`)
- Registra los **cargos puntuales** que no son mensualidad:
  - **Implementación única** (US$249 el sistema completo; US$49 la Carta).
  - **Tarjetas NFC** (₡7 500 por unidad).
  - Otros cargos.
- El total se calcula solo (precio × cantidad) y puedes marcarlo Pagado o Pendiente.

### Planes
- Consulta los planes (Básico US$29 / Estándar US$49 / Empresarial US$99; en la landing se muestran en colones) y sus límites.

---

## 5. 💳 Planes y cómo empezar

| | Básico (Carta) | Estándar ⭐ | Empresarial |
|---|---|---|---|
| Mensualidad | ₡14 900 (≈ US$29) | ₡24 900 (≈ US$49) | ₡49 900 (≈ US$99) |
| Implementación (pago único) | ₡24 900 | ₡125 000 | ₡125 000 |
| Idiomas | 2 | 2 | 3 |
| Platillos | 60 | 150 | Ilimitados |

- **Hardware de mesa:** stand QR 3D desde ₡6 000, tarjeta NFC ₡7 500, stand QR 3D + NFC y stand
  de reseñas desde ₡10 000.
- Precios vigentes y oferta completa: `docs/MARKETING.md` §6 (fuente: `PRICING`).
- En la etapa "landing primero" no hay registro de autoservicio: `/register` redirige a `/#contacto`.

**Para tener tu restaurante en DataFud:** escribinos por WhatsApp o con el formulario de la
landing. Nosotros creamos tu cuenta y te entregamos el acceso a tu panel.

---

## 6. ❓ Preguntas frecuentes

- **¿El comensal necesita una app o cuenta?** No. Solo escanea o toca y pide.
- **¿Cómo se paga el pedido?** En el local. DataFud registra el monto, no cobra al comensal.
- **¿Puedo cambiar precios o platillos cuando quiera?** Sí, al instante y se ve en todas las mesas.
- **¿Sirve para clientes extranjeros?** Sí: carta en español, inglés y portugués.
- **¿En qué monedas funciona?** En todas las de Latinoamérica + USD.
- **¿Mis datos están separados de otros negocios?** Sí, totalmente: el aislamiento se
  garantiza a nivel de base de datos (un negocio nunca ve datos de otro).

---

## 7. 🔐 Cuentas de demostración (entorno de pruebas)

`supabase/schema.sql` no crea cuentas. En un entorno de desarrollo, `supabase/seed.dev.sql`
crea un super admin y un restaurante demo con la contraseña que vos le pasás por variable de
psql (`-v seed_password='<definida-por-vos>'`); los correos por defecto son
`admin@datafud.test` y `demo@datafud.test`.

> El seed es solo para desarrollo: nunca lo corras en producción. Para una vista sin backend,
> usa **`/preview`**.
