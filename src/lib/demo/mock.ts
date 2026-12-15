// Datos de ejemplo para el MODO DEMO (sin Supabase).
// Restaurante ficticio showcase: "Verde Limón" — soda tica moderna en San José.
// Solo se usan en las rutas /preview para mostrar la app como un cliente real.
import type {
  Category,
  Order,
  OrderItem,
  Plan,
  Product,
  ServiceCall,
  SubscriptionPayment,
  Tenant,
  TenantCharge,
  TenantSettings,
} from "@/lib/supabase/types";
import { PRICING } from "@/lib/constants";
import type { MenuPayload } from "@/app/m/[tenant]/[table]/menu-client";
import type { ModifierGroup } from "@/lib/modifiers";

const now = new Date();
const iso = (daysAgo = 0) =>
  new Date(now.getTime() - daysAgo * 86400000).toISOString();
const minsAgo = (m: number) => new Date(now.getTime() - m * 60000).toISOString();
// Fotos reales con licencia (Unsplash y Pexels), alojadas en el sitio (D-053): cada una muestra
// el platillo que nombra. Se optimizaron con scripts/carta-fotos.mjs, como las de una carta
// real, y los créditos están en docs/marca/creditos-demo.md.
const img = (id: string) => `/demo/platos/${id}.webp`;

export const RESTAURANT = {
  name: "Verde Limón",
  tagline: "Soda tica · cocina fresca de barrio",
  slug: "verde-limon",
  address: "Barrio Escalante, San José, Costa Rica",
  phone: "+506 0000 0000",
  cover: "/demo/portada.webp",
};

export const mockPlans: Plan[] = [
  {
    id: "plan-basico",
    code: "basico",
    name: "Básico",
    price_usd: 29,
    is_active: true,
    sort_order: 1,
    features: { max_languages: 2, max_products: 60, max_categories: 5, max_tables: 8, advanced_reports: false, full_branding: false, table_ordering: false },
  },
  {
    id: "plan-estandar",
    code: "estandar",
    name: "Estándar",
    price_usd: 49,
    is_active: true,
    sort_order: 2,
    features: { max_languages: 2, max_products: 150, max_categories: 20, max_tables: 30, advanced_reports: true, full_branding: true, table_ordering: true },
  },
  {
    id: "plan-empresarial",
    code: "empresarial",
    name: "Empresarial",
    price_usd: 99,
    is_active: true,
    sort_order: 3,
    features: { max_languages: 3, max_products: null, max_categories: null, max_tables: null, advanced_reports: true, full_branding: true, table_ordering: true },
  },
];

// Locales y dueños con nombres que no pueden ser de nadie («de prueba») (AA-21): la demo del super
// admin los muestra suspendidos o con pagos vencidos. Correos en el dominio reservado `.test`
// (/preview/admin no los muestra) y teléfonos 0000, que no existen en Costa Rica. Verde Limón es
// el restaurante ficticio de la demo (D-042) y sale activo.
export const mockTenants: Tenant[] = [
  {
    id: "t-demo",
    name: "Verde Limón",
    slug: "verde-limon",
    status: "active",
    plan_id: "plan-estandar",
    trial_ends_at: null,
    owner_email: "verde-limon@ejemplo.test",
    owner_name: "Dueña de ejemplo",
    phone: "+506 0000 0000",
    created_at: iso(120),
    updated_at: iso(0),
  },
  {
    id: "t-2",
    name: "Local de prueba Norte",
    slug: "prueba-norte",
    status: "active",
    plan_id: "plan-empresarial",
    trial_ends_at: null,
    owner_email: "prueba-norte@ejemplo.test",
    owner_name: "Dueña de prueba A",
    phone: "+506 0000 0001",
    created_at: iso(95),
    updated_at: iso(2),
  },
  {
    id: "t-3",
    name: "Café de prueba Centro",
    slug: "prueba-centro",
    status: "trial",
    plan_id: "plan-basico",
    trial_ends_at: iso(-18),
    owner_email: "prueba-centro@ejemplo.test",
    owner_name: "Dueño de prueba B",
    phone: null,
    created_at: iso(12),
    updated_at: iso(1),
  },
  {
    id: "t-4",
    name: "Local de prueba Sur",
    slug: "prueba-sur",
    status: "suspended",
    plan_id: "plan-estandar",
    trial_ends_at: null,
    owner_email: "prueba-sur@ejemplo.test",
    owner_name: "Dueño de prueba C",
    phone: null,
    created_at: iso(80),
    updated_at: iso(6),
  },
  {
    id: "t-5",
    name: "Local de prueba Oeste",
    slug: "prueba-oeste",
    status: "active",
    plan_id: "plan-estandar",
    trial_ends_at: null,
    owner_email: "prueba-oeste@ejemplo.test",
    owner_name: "Dueña de prueba D",
    phone: "+506 0000 0002",
    created_at: iso(45),
    updated_at: iso(3),
  },
  {
    id: "t-6",
    name: "Local de prueba Este",
    slug: "prueba-este",
    status: "cancelled",
    plan_id: "plan-basico",
    trial_ends_at: null,
    owner_email: "prueba-este@ejemplo.test",
    owner_name: "Dueño de prueba E",
    phone: null,
    created_at: iso(150),
    updated_at: iso(20),
  },
];

export const mockPayments: SubscriptionPayment[] = [
  { id: "pay-1", tenant_id: "t-demo", plan_id: "plan-estandar", amount_usd: 49, period_start: iso(30).slice(0, 10), period_end: iso(0).slice(0, 10), paid_at: iso(30), status: "paid", approved_by: null, notes: null, created_at: iso(30) },
  { id: "pay-0", tenant_id: "t-demo", plan_id: "plan-estandar", amount_usd: 49, period_start: iso(60).slice(0, 10), period_end: iso(30).slice(0, 10), paid_at: iso(60), status: "paid", approved_by: null, notes: null, created_at: iso(60) },
  { id: "pay-2", tenant_id: "t-2", plan_id: "plan-empresarial", amount_usd: 99, period_start: iso(25).slice(0, 10), period_end: iso(-5).slice(0, 10), paid_at: iso(25), status: "paid", approved_by: null, notes: null, created_at: iso(25) },
  { id: "pay-5", tenant_id: "t-5", plan_id: "plan-estandar", amount_usd: 49, period_start: iso(20).slice(0, 10), period_end: iso(10).slice(0, 10), paid_at: iso(20), status: "paid", approved_by: null, notes: null, created_at: iso(20) },
  { id: "pay-3", tenant_id: "t-4", plan_id: "plan-estandar", amount_usd: 49, period_start: iso(40).slice(0, 10), period_end: iso(10).slice(0, 10), paid_at: null, status: "overdue", approved_by: null, notes: "Pago vencido", created_at: iso(40) },
];

// Cargos únicos (implementación y tarjetas NFC) para /preview/admin. Los montos salen de PRICING.
export const mockCharges: TenantCharge[] = [
  { id: "ch-1", tenant_id: "t-demo", kind: "implementation", description: "Implementación del sistema completo", quantity: 1, unit_amount_usd: PRICING.setupFee.sistema.usd, amount_usd: PRICING.setupFee.sistema.usd, status: "paid", paid_at: iso(118), approved_by: null, notes: null, created_at: iso(118) },
  { id: "ch-2", tenant_id: "t-demo", kind: "nfc_cards", description: "Tarjetas NFC para las mesas", quantity: 6, unit_amount_usd: PRICING.nfcUnitUsd, amount_usd: 6 * PRICING.nfcUnitUsd, status: "paid", paid_at: iso(100), approved_by: null, notes: null, created_at: iso(100) },
  { id: "ch-3", tenant_id: "t-2", kind: "implementation", description: null, quantity: 1, unit_amount_usd: PRICING.setupFee.sistema.usd, amount_usd: PRICING.setupFee.sistema.usd, status: "pending", paid_at: null, approved_by: null, notes: null, created_at: iso(4) },
];

export const mockSettings: TenantSettings = {
  tenant_id: "t-demo",
  currency_code: "CRC",
  default_language: "es",
  enabled_languages: ["es", "en"],
  theme: { primary: "#22503a", accent: "#b8923f" },
  // Logo inventado para el restaurante ficticio de la demo (D-042): sin él, la demo
  // no enseña la promesa "carta a tu marca: colores, logo y fotos" del plan Carta.
  logo_url: "/demo/logo-verde-limon.webp",
  restaurant_name: RESTAURANT.name,
  address: RESTAURANT.address,
  phone: RESTAURANT.phone,
  created_at: iso(120),
  updated_at: iso(0),
};

export const mockCategories: Category[] = [
  { id: "c-desayunos", tenant_id: "t-demo", name_i18n: { es: "Desayunos", en: "Breakfast", pt: "Café da manhã" }, description_i18n: { es: "Para arrancar el día con energía tica" }, image_url: null, sort_order: 1, is_active: true, created_at: iso(120), updated_at: iso(120) },
  { id: "c-fuertes", tenant_id: "t-demo", name_i18n: { es: "Casados & Fuertes", en: "Mains", pt: "Pratos" }, description_i18n: { es: "Lo mejor de la cocina de barrio" }, image_url: null, sort_order: 2, is_active: true, created_at: iso(120), updated_at: iso(120) },
  { id: "c-bocas", tenant_id: "t-demo", name_i18n: { es: "Bocas", en: "Snacks", pt: "Petiscos" }, description_i18n: { es: "Para compartir en la mesa" }, image_url: null, sort_order: 3, is_active: true, created_at: iso(120), updated_at: iso(120) },
  { id: "c-bebidas", tenant_id: "t-demo", name_i18n: { es: "Frescos & Café", en: "Drinks & Coffee", pt: "Bebidas" }, description_i18n: { es: "Naturales, recién hechos" }, image_url: null, sort_order: 4, is_active: true, created_at: iso(120), updated_at: iso(120) },
  { id: "c-postres", tenant_id: "t-demo", name_i18n: { es: "Postres", en: "Desserts", pt: "Sobremesas" }, description_i18n: { es: "El cierre dulce de la casa" }, image_url: null, sort_order: 5, is_active: true, created_at: iso(120), updated_at: iso(120) },
];

const P = (
  id: string,
  category_id: string,
  es: string,
  en: string,
  descEs: string,
  descEn: string,
  price: number,
  imgId: string | null,
  sort: number,
  available = true
): Product => ({
  id,
  tenant_id: "t-demo",
  category_id,
  name_i18n: { es, en },
  // La carta demo vende el cambio ES/EN: la descripción también va en los dos idiomas.
  description_i18n: { es: descEs, en: descEn },
  price,
  image_url: imgId ? img(imgId) : null,
  is_available: available,
  is_active: true,
  sort_order: sort,
  created_at: iso(120),
  updated_at: iso(3),
});

export const mockProducts: Product[] = [
  // Desayunos
  P("p-gallo", "c-desayunos", "Gallo Pinto con maduro", "Gallo Pinto & sweet plantain", "Con plátano maduro, aguacate, pico de gallo y tortilla.", "Costa Rican rice and beans with sweet plantain, avocado and a tortilla.", 2800, "p-gallo", 1),
  P("p-panqueques", "c-desayunos", "Panqueques con miel", "Honey pancakes", "Torre de panqueques con miel, banano y fresas.", "A stack of pancakes with honey, banana and strawberries.", 3200, "p-panqueques", 2),
  P("p-frutas", "c-desayunos", "Plato de Frutas", "Fruit plate", "Frutas frescas de temporada, picadas al momento.", "Fresh seasonal fruit, cut to order.", 2500, "p-frutas", 3),
  // Casados & Fuertes
  P("p-casado", "c-fuertes", "Casado con carne mechada", "Shredded beef casado", "Arroz, frijoles negros, carne mechada y plátano maduro.", "Rice, black beans, shredded beef and sweet plantain.", 4200, "p-casado", 1),
  P("p-lomito", "c-fuertes", "Lomito en salsa", "Tenderloin in sauce", "Lomito a la parrilla en salsa de la casa con vegetales.", "Grilled tenderloin in house sauce with vegetables.", 6500, "p-lomito", 2),
  P("p-bowl", "c-fuertes", "Bowl Tropical", "Tropical bowl", "Pollo a la plancha, vegetales frescos, maíz dulce y huevo.", "Grilled chicken, fresh vegetables, sweet corn and egg.", 3900, "p-bowl", 3),
  // Bocas
  P("p-hamburguesa", "c-bocas", "Hamburguesa de pollo", "Crispy chicken burger", "Pollo empanizado, lechuga fresca y papas crocantes.", "Breaded chicken, fresh lettuce and crispy fries.", 4500, "p-hamburguesa", 1),
  P("p-pizza", "c-bocas", "Pizza Artesanal", "Artisan pizza", "Pollo, piña, cebolla morada, mozzarella y culantro.", "Chicken, pineapple, red onion, mozzarella and cilantro.", 5200, "p-pizza", 2),
  // Frescos & Café
  P("p-fresco", "c-bebidas", "Fresco Natural de Naranja", "Fresh orange juice", "Jugo de naranja recién exprimido, sin azúcar añadida.", "Freshly squeezed orange juice, no added sugar.", 1400, "p-fresco", 1),
  P("p-limonada", "c-bebidas", "Limonada de la casa", "House lemonade", "Limonada con hierbabuena, la favorita de Verde Limón.", "Lemonade with spearmint, the Verde Limón favourite.", 1300, "p-limonada", 2),
  P("p-cafehelado", "c-bebidas", "Café Helado", "Iced coffee", "Café costarricense frío con hielo y un toque de leche.", "Cold Costa Rican coffee over ice with a splash of milk.", 1800, "p-cafehelado", 3),
  P("p-cafe", "c-bebidas", "Café Chorreado", "Brewed coffee", "Café de altura colado a la tica, recién hecho.", "Highland coffee, filtered the Costa Rican way, freshly made.", 1000, "p-cafe", 4),
  // Postres
  P("p-brownie", "c-postres", "Brownie con helado", "Brownie à la mode", "Brownie tibio con helado de vainilla y salsa de caramelo.", "Warm brownie with vanilla ice cream and caramel sauce.", 2900, "p-brownie", 1),
  P("p-queque", "c-postres", "Queque de frutos rojos", "Berry cake", "Bizcocho suave con crema y frutos rojos frescos.", "Soft sponge cake with cream and fresh red berries.", 2600, "p-queque", 2),
];

// Nombre de cada mesa, como lo guarda el panel real (`tables.label`).
export const mockTableLabels: Record<string, string> = {
  "tab-1": "Mesa 1",
  "tab-2": "Mesa 2",
  "tab-3": "Mesa 3",
  "tab-4": "Mesa 4",
  "tab-5": "Terraza 1",
  "tab-6": "Barra",
};

// Órdenes de ejemplo con variedad de estados para el tablero (la última es de ayer).
export const mockOrders: Order[] = [
  { id: "o-1", tenant_id: "t-demo", table_id: "tab-3", status: "pending", currency_code: "CRC", subtotal: 8400, total: 8400, customer_note: "Sin cebolla en el casado, por favor", created_at: minsAgo(3), updated_at: minsAgo(3) },
  { id: "o-2", tenant_id: "t-demo", table_id: "tab-1", status: "pending", currency_code: "CRC", subtotal: 4500, total: 4500, customer_note: null, created_at: minsAgo(7), updated_at: minsAgo(7) },
  { id: "o-3", tenant_id: "t-demo", table_id: "tab-5", status: "preparing", currency_code: "CRC", subtotal: 11700, total: 11700, customer_note: "Mesa con niños", created_at: minsAgo(14), updated_at: minsAgo(10) },
  // o-4 y o-5 enseñan lo de 1.16.0 en /preview/dashboard (opciones y servicio). La landing no las usa.
  { id: "o-4", tenant_id: "t-demo", table_id: "tab-2", status: "preparing", currency_code: "CRC", subtotal: 4700, service_amount: 470, total: 5170, customer_note: null, created_at: minsAgo(18), updated_at: minsAgo(12) },
  { id: "o-5", tenant_id: "t-demo", table_id: "tab-4", status: "ready", currency_code: "CRC", subtotal: 6500, service_amount: 650, total: 7150, customer_note: null, created_at: minsAgo(26), updated_at: minsAgo(4) },
  { id: "o-6", tenant_id: "t-demo", table_id: "tab-6", status: "delivered", currency_code: "CRC", subtotal: 5200, total: 5200, customer_note: null, created_at: minsAgo(48), updated_at: minsAgo(30) },
  { id: "o-7", tenant_id: "t-demo", table_id: "tab-1", status: "paid", currency_code: "CRC", subtotal: 9100, total: 9100, customer_note: null, created_at: minsAgo(75), updated_at: minsAgo(60) },
  { id: "o-9", tenant_id: "t-demo", table_id: "tab-4", status: "cancelled", currency_code: "CRC", subtotal: 2800, total: 2800, customer_note: null, created_at: minsAgo(40), updated_at: minsAgo(35) },
  { id: "o-8", tenant_id: "t-demo", table_id: "tab-2", status: "paid", currency_code: "CRC", subtotal: 7000, total: 7000, customer_note: null, created_at: iso(1), updated_at: iso(1) },
];

const oi = (id: string, order_id: string, product_id: string, name: string, price: number, qty: number, note: string | null = null): OrderItem => ({
  id, order_id, tenant_id: "t-demo", product_id, product_name_snapshot: name, unit_price_snapshot: price, quantity: qty, line_total: price * qty, note,
});

export const mockOrderItems: Record<string, OrderItem[]> = {
  "o-1": [oi("oi-1", "o-1", "p-casado", "Casado con carne mechada", 4200, 2, "Sin cebolla")],
  "o-2": [oi("oi-3", "o-2", "p-hamburguesa", "Hamburguesa de pollo", 4500, 1)],
  "o-3": [oi("oi-4", "o-3", "p-lomito", "Lomito en salsa", 6500, 1), oi("oi-5", "o-3", "p-bowl", "Bowl Tropical", 3900, 1), oi("oi-6", "o-3", "p-limonada", "Limonada de la casa", 1300, 1)],
  "o-4": [
    {
      ...oi("oi-7", "o-4", "p-casado", "Casado con carne mechada", 4700, 1),
      options: [
        { group: "Acompañamiento", option: "Papas", price: 0 },
        { group: "Extras", option: "Huevo frito", price: 500 },
      ],
    },
  ],
  "o-5": [oi("oi-8", "o-5", "p-lomito", "Lomito en salsa", 6500, 1)],
  "o-6": [oi("oi-9", "o-6", "p-pizza", "Pizza Artesanal", 5200, 1)],
  "o-7": [oi("oi-10", "o-7", "p-casado", "Casado con carne mechada", 4200, 2), oi("oi-11", "o-7", "p-fresco", "Fresco Natural de Naranja", 1400, 1)],
  "o-9": [oi("oi-14", "o-9", "p-gallo", "Gallo Pinto con maduro", 2800, 1)],
  "o-8": [oi("oi-12", "o-8", "p-casado", "Casado con carne mechada", 4200, 1), oi("oi-13", "o-8", "p-brownie", "Brownie con helado", 2900, 1)],
};

export const mockDailySales = [
  { day: iso(13).slice(0, 10), orders_count: 31, revenue: 158700, currency_code: "CRC" },
  { day: iso(12).slice(0, 10), orders_count: 36, revenue: 187300, currency_code: "CRC" },
  { day: iso(11).slice(0, 10), orders_count: 40, revenue: 209600, currency_code: "CRC" },
  { day: iso(10).slice(0, 10), orders_count: 29, revenue: 149800, currency_code: "CRC" },
  { day: iso(9).slice(0, 10), orders_count: 44, revenue: 231400, currency_code: "CRC" },
  { day: iso(8).slice(0, 10), orders_count: 52, revenue: 274100, currency_code: "CRC" },
  { day: iso(7).slice(0, 10), orders_count: 46, revenue: 240500, currency_code: "CRC" },
  { day: iso(6).slice(0, 10), orders_count: 38, revenue: 196500, currency_code: "CRC" },
  { day: iso(5).slice(0, 10), orders_count: 42, revenue: 221800, currency_code: "CRC" },
  { day: iso(4).slice(0, 10), orders_count: 35, revenue: 178400, currency_code: "CRC" },
  { day: iso(3).slice(0, 10), orders_count: 51, revenue: 268900, currency_code: "CRC" },
  { day: iso(2).slice(0, 10), orders_count: 47, revenue: 243100, currency_code: "CRC" },
  { day: iso(1).slice(0, 10), orders_count: 58, revenue: 312600, currency_code: "CRC" },
  { day: iso(0).slice(0, 10), orders_count: 33, revenue: 174200, currency_code: "CRC" },
];

// Ordenados por unidades vendidas, de mayor a menor.
export const mockTopProducts = [
  { name: "Casado con carne mechada", units: 86, revenue: 361200 },
  { name: "Hamburguesa de pollo", units: 64, revenue: 288000 },
  { name: "Gallo Pinto con maduro", units: 58, revenue: 162400 },
  { name: "Fresco Natural de Naranja", units: 71, revenue: 99400 },
  { name: "Lomito en salsa", units: 29, revenue: 188500 },
].sort((a, b) => b.units - a.units);

export const mockMenuPayload: MenuPayload = {
  tenant: { id: "t-demo", name: RESTAURANT.name, slug: RESTAURANT.slug },
  table: { id: "tab-1", label: "1" }, // la UI antepone "Mesa"
  settings: {
    currency_code: "CRC",
    default_language: "es",
    enabled_languages: ["es", "en"],
    theme: { primary: "#22503a", accent: "#b8923f" },
    logo_url: "/demo/logo-verde-limon.webp",
    restaurant_name: RESTAURANT.name,
  },
  categories: mockCategories.map((c) => ({ id: c.id, name_i18n: c.name_i18n, sort_order: c.sort_order })),
  products: mockProducts
    .filter((p) => p.is_available)
    .map((p) => ({ id: p.id, category_id: p.category_id, name_i18n: p.name_i18n, description_i18n: p.description_i18n, price: p.price, image_url: p.image_url, sort_order: p.sort_order })),
};

// ── 1.16.0: el sistema en mesa completo, solo para /preview/cliente y /preview/dashboard ──────
// La carta de ejemplo (`/c/ejemplo`, la que abre el stand de muestra) y la escena del sistema de
// la landing usan los datos de arriba sin tocar (D-075): lo nuevo vive aparte.

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const opt = (n: number, es: string, en: string, price = 0, available = true) => ({
  id: uid(n),
  name_i18n: { es, en },
  price,
  available,
});

/** Opciones y extras de ejemplo (D-071), por platillo. */
export const mockModifiers: Record<string, ModifierGroup[]> = {
  "p-casado": [
    {
      id: uid(1),
      name_i18n: { es: "Acompañamiento", en: "Side" },
      min: 1,
      max: 1,
      options: [opt(11, "Ensalada", "Salad"), opt(12, "Papas", "Fries"), opt(13, "Picadillo del día", "Daily picadillo")],
    },
    {
      id: uid(2),
      name_i18n: { es: "Extras", en: "Extras" },
      min: 0,
      max: 2,
      options: [opt(21, "Huevo frito", "Fried egg", 500), opt(22, "Aguacate", "Avocado", 600), opt(23, "Queso frito", "Fried cheese", 700, false)],
    },
  ],
  "p-hamburguesa": [
    {
      id: uid(3),
      name_i18n: { es: "Extras", en: "Extras" },
      min: 0,
      max: 2,
      options: [opt(31, "Queso amarillo", "Cheddar", 500), opt(32, "Tocineta", "Bacon", 700)],
    },
  ],
  "p-fresco": [
    {
      id: uid(4),
      name_i18n: { es: "Tamaño", en: "Size" },
      min: 1,
      max: 1,
      options: [opt(41, "Regular", "Regular"), opt(42, "Grande", "Large", 400)],
    },
  ],
};

/** Carta de la mesa con pedidos, opciones, 10 % de servicio y llamados (la de /preview/cliente). */
export const mockMenuPayloadSistema: MenuPayload = {
  ...mockMenuPayload,
  service_calls: true,
  settings: { ...mockMenuPayload.settings, service_pct: 10 },
  products: mockMenuPayload.products.map((p) => ({ ...p, modifiers: mockModifiers[p.id] ?? [] })),
};

/** Llamados de mesa sin atender (D-073), para el tablero de /preview/dashboard. */
export const mockTableCalls: { tableId: string; kind: ServiceCall; at: string }[] = [
  { tableId: "tab-2", kind: "bill", at: minsAgo(2) },
  { tableId: "tab-5", kind: "waiter", at: minsAgo(1) },
];
