import { z } from "zod";
import type { I18nText, Lang } from "@/lib/supabase/types";

// Opciones y extras de un platillo (D-071, 1.16.0). La forma y los topes son los de
// `modifiers_ok` en `supabase/schema.sql` (sección 5): se cambian juntos (regla 8).

export const MAX_GROUPS = 6;
export const MAX_OPTIONS = 12;
export const MAX_OPTION_PRICE = 1_000_000;
export const NAME_MAX = 60;

export interface ModifierOption {
  id: string;
  name_i18n: I18nText;
  /** Precio extra (0 = sin costo), con los decimales de la moneda del local. */
  price: number;
  /** false = agotada: se ve en la carta, pero no se puede elegir. */
  available: boolean;
}

export interface ModifierGroup {
  id: string;
  name_i18n: I18nText;
  /** Cuántas opciones hay que elegir como mínimo (0 = opcional). */
  min: number;
  /** Cuántas como máximo (1 = se elige una). */
  max: number;
  options: ModifierOption[];
}

/** Foto de una opción elegida en una línea de la orden (`order_items.options`, la escribe place_order). */
export interface OrderItemOption {
  group: string;
  option: string;
  price: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const i18nName = z
  .object({
    es: z.string().trim().min(1, "Cada grupo y cada opción llevan nombre en español.").max(NAME_MAX, `Máximo ${NAME_MAX} caracteres por nombre.`),
    en: z.string().trim().max(NAME_MAX, `Máximo ${NAME_MAX} caracteres por nombre.`).optional(),
    pt: z.string().trim().max(NAME_MAX, `Máximo ${NAME_MAX} caracteres por nombre.`).optional(),
  })
  .strict()
  // Los idiomas vacíos no se guardan: la carta cae al español.
  .transform((n) => {
    const out: I18nText = { es: n.es };
    if (n.en) out.en = n.en;
    if (n.pt) out.pt = n.pt;
    return out;
  });

const optionSchema = z
  .object({
    id: z.string().regex(UUID, "Opción inválida."),
    name_i18n: i18nName,
    price: z.coerce
      .number({ message: "Precio extra inválido." })
      .min(0, "El precio extra no puede ser negativo.")
      .max(MAX_OPTION_PRICE, "Precio extra demasiado alto."),
    available: z.boolean(),
  })
  .strict();

const groupSchema = z
  .object({
    id: z.string().regex(UUID, "Grupo inválido."),
    name_i18n: i18nName,
    min: z.coerce.number().int("El mínimo es un número entero.").min(0, "El mínimo no puede ser negativo."),
    max: z.coerce.number().int("El máximo es un número entero.").min(1, "El máximo es al menos 1."),
    options: z
      .array(optionSchema)
      .min(1, "Cada grupo lleva al menos una opción.")
      .max(MAX_OPTIONS, `Un grupo lleva como mucho ${MAX_OPTIONS} opciones.`),
  })
  .strict()
  .superRefine((g, ctx) => {
    if (g.min > g.max) ctx.addIssue({ code: "custom", message: `En «${g.name_i18n.es}», el mínimo no puede pasar el máximo.` });
    if (g.max > g.options.length) {
      ctx.addIssue({ code: "custom", message: `En «${g.name_i18n.es}», el máximo no puede pasar la cantidad de opciones (${g.options.length}).` });
    }
  });

export const modifiersSchema = z
  .array(groupSchema)
  .max(MAX_GROUPS, `Un platillo lleva como mucho ${MAX_GROUPS} grupos de opciones.`)
  .superRefine((groups, ctx) => {
    const ids = groups.flatMap((g) => [g.id, ...g.options.map((o) => o.id)]);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "Hay opciones repetidas. Recargá la página y probá de nuevo." });
  });

/** Lee lo que viene de la base (o de la demo) sin confiar en la forma: lo que no cuadra se ignora. */
export function readModifiers(raw: unknown): ModifierGroup[] {
  const parsed = modifiersSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

/** Lee la foto de opciones de una línea de orden. */
export function readItemOptions(raw: unknown): OrderItemOption[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((o) => {
    if (!o || typeof o !== "object") return [];
    const { group, option, price } = o as Record<string, unknown>;
    if (typeof option !== "string") return [];
    return [{ group: typeof group === "string" ? group : "", option, price: Number(price) || 0 }];
  });
}

// ── Carrito de la carta ────────────────────────────────────────────────────
// Una línea del carrito es un platillo con una elección de opciones. La clave junta las dos cosas
// para que «casado grande» y «casado regular» sean líneas distintas: `<platillo>` o
// `<platillo>|<opción>,<opción>` (ids ordenados).

export function lineKey(productId: string, optionIds: readonly string[] = []): string {
  return optionIds.length ? `${productId}|${[...optionIds].sort().join(",")}` : productId;
}

export function parseLineKey(key: string): { productId: string; optionIds: string[] } {
  const [productId, opts = ""] = key.split("|");
  return { productId, optionIds: opts ? opts.split(",") : [] };
}

/** Opciones elegidas, en el orden de la carta (grupo y opción), con su grupo. */
export function selectedOptions(groups: ModifierGroup[], optionIds: readonly string[]) {
  const chosen = new Set(optionIds);
  return groups.flatMap((g) => g.options.filter((o) => chosen.has(o.id)).map((o) => ({ group: g, option: o })));
}

/** Suma de los precios extra elegidos. */
export function optionsExtra(groups: ModifierGroup[], optionIds: readonly string[]): number {
  return selectedOptions(groups, optionIds).reduce((s, x) => s + Number(x.option.price), 0);
}

/**
 * ¿La elección cumple cada grupo, solo con opciones disponibles del platillo? Es la misma regla
 * que hace cumplir place_order; acá sirve para no dejar enviar algo que la base va a rechazar.
 */
export function selectionIsValid(groups: ModifierGroup[], optionIds: readonly string[]): boolean {
  const chosen = new Set(optionIds);
  if (chosen.size !== optionIds.length) return false;
  let found = 0;
  for (const g of groups) {
    const n = g.options.filter((o) => chosen.has(o.id)).length;
    if (g.options.some((o) => chosen.has(o.id) && !o.available)) return false;
    if (n < g.min || n > g.max) return false;
    found += n;
  }
  return found === chosen.size;
}

/** Grupo que todavía no está completo (para decirle al comensal qué le falta). */
export function firstIncompleteGroup(groups: ModifierGroup[], optionIds: readonly string[]): ModifierGroup | null {
  const chosen = new Set(optionIds);
  return groups.find((g) => g.options.filter((o) => chosen.has(o.id)).length < g.min) ?? null;
}

/** Cómo se lee la regla de un grupo, en el idioma de la carta. */
export function groupRule(g: ModifierGroup, lang: Lang): string {
  const es = g.min === 0 ? (g.max === 1 ? "Opcional · elegí una" : `Opcional · hasta ${g.max}`) : g.min === g.max ? (g.min === 1 ? "Elegí una" : `Elegí ${g.min}`) : `Elegí de ${g.min} a ${g.max}`;
  const en = g.min === 0 ? (g.max === 1 ? "Optional · choose one" : `Optional · up to ${g.max}`) : g.min === g.max ? (g.min === 1 ? "Choose one" : `Choose ${g.min}`) : `Choose ${g.min} to ${g.max}`;
  const pt = g.min === 0 ? (g.max === 1 ? "Opcional · escolha uma" : `Opcional · até ${g.max}`) : g.min === g.max ? (g.min === 1 ? "Escolha uma" : `Escolha ${g.min}`) : `Escolha de ${g.min} a ${g.max}`;
  return lang === "en" ? en : lang === "pt" ? pt : es;
}

/** ¿El grupo es obligatorio? */
export const isRequired = (g: ModifierGroup) => g.min > 0;

// ── Totales de la cuenta ───────────────────────────────────────────────────

/**
 * Subtotal, cargo por servicio y total como los calcula place_order (D-072): en unidades menores
 * de la moneda (céntimos, o colones enteros) y con enteros, para que el total que ve el comensal
 * sea exactamente el que llega al tablero. El porcentaje va en medios puntos (0, 0,5 … 20), como
 * lo deja guardar el panel; el redondeo es el de `round()` de Postgres (la mitad hacia arriba).
 */
export function orderTotals(subtotal: number, servicePct: number, decimals: number) {
  const f = 10 ** decimals;
  const sub = Math.round(subtotal * f);
  const halves = Math.round(Math.min(20, Math.max(0, servicePct)) * 2);
  // sub × halves / 200 es exacto cuando cae en una mitad: el redondeo no depende del binario.
  const service = Math.round((sub * halves) / 200);
  return { subtotal: sub / f, service: service / f, total: (sub + service) / f };
}
