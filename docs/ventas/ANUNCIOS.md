# Anuncios de DataFud · listos para pautar (2026-12-15)

Pedido de Steven (2026-10-03, retomado el 2026-12-15): anuncios listos con piezas, textos y segmentación. **El pago y el píxel quedan para después**: nada se pauta hasta que Steven fije el monto (`[!todo]` en la Estrategia) y se active el píxel. Las reglas de la prueba son las de Nova en `Equipo/Metricas.md`: objetivo **conversaciones de WhatsApp**, métrica **costo por conversación iniciada**, 7 días sin tocar el anuncio y, si no hubo conversaciones, se corta sin más gasto.

## Piezas

En `contenido-reels/datafud/anuncios-2026-12/` (se arman con `python armar.py`), en dos formatos: `-916` para historias y reels y `-45` para el feed.

| Id | Ángulo | Título en la pieza | Fondo | Cuándo |
|---|---|---|---|---|
| a1 | La carta en el teléfono | «Tu carta, en el teléfono de cada cliente.» | Salón de soda con stands | Ya (la Carta está en producción) |
| a2 | Precios que cambian | «Cambiá un precio sin reimprimir nada.» | Stand QR en una soda | Ya |
| a3 | Pedidos desde la mesa | «Que pidan desde la mesa.» | Stand QR + NFC en un café | Después de la 1.16 en producción |

Reglas que cumplen: no traen precios ni cifras inventadas, ni personas o comida generada, ni emojis. Usan voseo, la marca en píldora y la etiqueta «Imagen ilustrativa», y el QR dibujado lleva a `datafud.com/q/demo26`. Los carruseles «Cómo funciona» (p1 y p2) sirven como anuncio de carrusel con los mismos textos.

## Textos (texto principal · título · descripción)

**a1**
- Texto principal: ¿Tu carta sigue en una foto, un PDF o una pizarra? Con DataFud tus clientes la abren en el teléfono escaneando el QR de la mesa. Nosotros la armamos con tu logo y tus colores, y queda publicada en 48 horas hábiles.
- Título: Tu carta digital, lista en 48 horas hábiles
- Descripción: Para sodas, cafés y restaurantes de Costa Rica

**a2**
- Texto principal: Subió el casado y hay que reimprimir todo… Con una carta digital, el precio se cambia y listo: tus clientes ven siempre la carta al día, en español o en inglés.
- Título: Cambiá precios sin reimprimir
- Descripción: Carta digital por QR y NFC

**a3** (después de la 1.16)
- Texto principal: Tus clientes piden desde la mesa, eligen acompañamiento y extras, y la orden llega directo a la cocina. También pueden llamar al salonero o pedir la cuenta con un toque.
- Título: Pedidos desde la mesa, directo a la cocina
- Descripción: Planes Estándar y Empresarial

**Botón:** Enviar mensaje (WhatsApp) · **Destino:** el WhatsApp de GaloDev (D-039: el único canal). El mensaje de bienvenida ya está en WhatsApp Business.
**Enlace, si la ubicación pide web:** `https://datafud.com/?utm_source=instagram&utm_medium=paid&utm_campaign=<id>` (a1, a2, a3), como fijó Nova.

## Segmentación

- **Ubicación:** Costa Rica. Primero la GAM (San José, Heredia, Alajuela y Cartago), donde la entrega del hardware es gratis. En una segunda prueba, las zonas turísticas (Guanacaste, Puntarenas y La Fortuna), con a2 y el ángulo del inglés.
- **Edad:** 25 a 60.
- **Intereses o comportamientos:** administradores de páginas de negocios; dueños de pequeñas empresas; restaurantes, sodas, cafeterías y servicio de comida; emprendimiento. No hace falta audiencia similar hasta tener conversaciones.
- **Ubicaciones:** historias e Instagram Reels con las piezas `-916`, y feed con las `-45`. Facebook queda apagado en la primera prueba, para leer un solo canal.
- **Idioma:** español.

## Prueba sugerida (decide Steven)

Un solo conjunto: a1 y a2 en rotación durante 7 días con el monto que fije Steven, sin tocarlos. Se mide el costo por conversación iniciada (Administrador de anuncios) y se anota cada conversación con `origen = anuncio` en la hoja de prospección. a3 entra recién con la 1.16 en producción.
