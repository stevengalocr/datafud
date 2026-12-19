"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { callService, placeOrder, type CartLine } from "./actions";
import { getDict, orderErrors, t, type Dict, type OrderErrorKey } from "@/lib/i18n/dictionaries";
import { currencyDecimals, formatMoney } from "@/lib/currency/format";
import { Icon } from "@/components/ui/icon";
import {
  firstIncompleteGroup,
  groupRule,
  isRequired,
  lineKey,
  optionsExtra,
  orderTotals,
  parseLineKey,
  readModifiers,
  selectedOptions,
  selectionIsValid,
  type ModifierGroup,
} from "@/lib/modifiers";
import type { I18nText, Lang, ServiceCall } from "@/lib/supabase/types";

export interface MenuPayload {
  tenant: { id: string; name: string; slug: string };
  table: { id: string; label: string };
  /** El plan del local incluye pedidos desde la mesa (get_menu, AA-9). Sin la clave: sí. */
  ordering?: boolean;
  /** La mesa puede llamar al salonero y pedir la cuenta (1.16.0, D-073). Sin la clave: no. */
  service_calls?: boolean;
  settings: {
    currency_code: string;
    /** Cargo por servicio en porcentaje (1.16.0, D-072). Sin la clave: 0. */
    service_pct?: number;
    default_language: Lang;
    enabled_languages: Lang[];
    theme: Record<string, string>;
    logo_url: string | null;
    restaurant_name: string;
  };
  categories: { id: string; name_i18n: I18nText; sort_order: number }[];
  products: {
    id: string;
    category_id: string | null;
    name_i18n: I18nText;
    description_i18n: I18nText;
    price: number;
    image_url: string | null;
    sort_order: number;
    /** Opciones y extras (1.16.0, D-071), tal como vienen de get_menu: se leen con readModifiers. */
    modifiers?: unknown;
  }[];
}

type MenuProduct = MenuPayload["products"][number] & { groups: ModifierGroup[] };

// Nombre del idioma para los lectores de pantalla, en su propio idioma.
const LANG_NAMES: Partial<Record<Lang, string>> = { es: "Español", en: "English", pt: "Português" };

// Grupo de los platillos sin categoría (AA-18): la categoría se borró en el panel y el platillo
// sigue disponible. Va al final para no mover el orden que armó el local.
const OTROS = "__otros";

// Topes del carrito: los mismos que valida place_order (S4).
const MAX_QTY = 20;
const MAX_LINES = 30;
const NOTE_MAX = 300;

// Clave = platillo + opciones elegidas (lineKey en src/lib/modifiers.ts); valor = cantidad.
type Cart = Record<string, number>;

// Si el envío no responde en este tiempo, el botón se libera y el comensal puede reintentar: el
// reintento lleva la misma referencia y place_order no duplica la orden.
const SEND_TIMEOUT_MS = 20_000;
// Cuánto vale la referencia de un envío sin confirmar. Pasado ese tiempo, el mismo carrito es un
// pedido nuevo (otra ronda de lo mismo), no un reintento del anterior.
const CLIENT_REF_TTL_MS = 10 * 60_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Colores del local: solo #rrggbb (la base lo exige desde 1.7.0; acá por si llega otra cosa).
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

type Envio = { sig: string; ref: string; createdAt: number };

const CLOCK_LOCALE: Record<Lang, string> = { es: "es-CR", en: "en-US", pt: "pt-BR" };
/** La hora del teléfono del comensal: «12:43 p. m.». */
const clock = (at: Date, lang: Lang) => at.toLocaleTimeString(CLOCK_LOCALE[lang], { hour: "numeric", minute: "2-digit" });

/** Porcentaje legible: «10 %», «7,5 %». */
const formatPct = (n: number) => `${Number.isInteger(n) ? n : String(n).replace(".", ",")} %`;

/** Referencia guardada que todavía sirve para reintentar ese mismo carrito. */
function envioVigente(e: unknown, sig: string, now: number): e is Envio {
  if (!e || typeof e !== "object") return false;
  const { sig: s, ref, createdAt } = e as Partial<Envio>;
  return (
    s === sig &&
    typeof ref === "string" &&
    UUID_RE.test(ref) &&
    typeof createdAt === "number" &&
    now - createdAt >= 0 &&
    now - createdAt < CLIENT_REF_TTL_MS
  );
}

/** Referencia nueva para un envío (uuid v4). */
function newClientRef(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// La etiqueta de la mesa la escribe el local tal como la usa («Mesa 3», «Barra»). Solo a un
// número pelado se le antepone la palabra, para no decir «Mesa Mesa 3» (AA-13).
function tableName(label: string, d: Dict): string {
  const clean = label.trim();
  return /^\d+$/.test(clean) ? `${d.table} ${clean}` : clean;
}

// Deja en el carrito solo cantidades válidas de líneas que la carta todavía ofrece.
function cleanCart(raw: unknown, valid: (key: string) => boolean): Cart {
  const out: Cart = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [key, q] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof q === "number" && Number.isInteger(q) && q > 0 && valid(key)) out[key] = Math.min(MAX_QTY, q);
  }
  return out;
}

export function MenuClient({
  data,
  slug,
  token,
  demo = false,
  ordering = true,
  tagline,
}: {
  data: MenuPayload;
  slug: string;
  token: string;
  demo?: boolean;
  // Modo Carta (D-040): `false` deja la carta de solo lectura — sin botones de agregar,
  // sin barra de orden y sin hoja del carrito. Lo usan /c/<slug> y /preview/carta.
  ordering?: boolean;
  // Subtítulo propio del local (D-045). Sin él se usa el del diccionario, que no supone cómo
  // se ordena. Solo lo pasan las cartas estáticas: no viaja en el payload de `get_menu`.
  tagline?: Partial<Record<Lang, string>>;
}) {
  const router = useRouter();
  const langs = data.settings.enabled_languages?.length
    ? data.settings.enabled_languages
    : (["es"] as Lang[]);
  const [lang, setLang] = useState<Lang>((data.settings.default_language as Lang) ?? "es");
  const [cart, setCart] = useState<Cart>({});
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  // Lo que se envió, para mostrarlo en la confirmación (AA-15). `null`: todavía no se envió.
  const [sent, setSent] = useState<{
    lines: { key: string; quantity: number }[];
    subtotal: number;
    service: number;
    total: number;
    at: Date;
  } | null>(null);
  // Hora de la última orden enviada: la carta la recuerda para que nadie mande lo mismo dos veces
  // por no estar seguro de si salió.
  const [lastSentAt, setLastSentAt] = useState<Date | null>(null);
  // Lo último que se agregó, para el lector de pantalla (a la vista, salta el contador).
  const [added, setAdded] = useState("");
  // Platillo con opciones que se está eligiendo (hoja de opciones, D-071).
  const [choosing, setChoosing] = useState<string | null>(null);
  // Aviso del último llamado de la mesa (D-073): qué se pidió y si salió bien.
  const [call, setCall] = useState<{ kind: ServiceCall; status: "sending" | "sent" | "failed" } | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [error, setError] = useState<OrderErrorKey | null>(null);
  const [itemsRemoved, setItemsRemoved] = useState(false);
  // Candado contra el doble toque: el estado de React llega un render tarde.
  const sendingRef = useRef(false);
  // Referencia del envío en curso y el carrito al que corresponde (ver `clientRefFor`).
  const envioRef = useRef<Envio | null>(null);

  const d = getDict(lang);
  const errors = orderErrors[lang] ?? orderErrors.es;
  const currency = data.settings.currency_code;
  const themePrimary = data.settings.theme?.primary;
  const themeAccent = data.settings.theme?.accent;
  const primary = themePrimary && HEX_RE.test(themePrimary) ? themePrimary : "#22503a";
  const accent = themeAccent && HEX_RE.test(themeAccent) ? themeAccent : "#b8923f";

  // Las opciones llegan crudas de get_menu: se leen una vez y lo que no cuadra se ignora.
  const products = useMemo<MenuProduct[]>(
    () => data.products.map((p) => ({ ...p, groups: readModifiers(p.modifiers) })),
    [data.products]
  );
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const cover = useMemo(() => products.find((p) => p.image_url)?.image_url ?? null, [products]);
  // Una línea del carrito vale si su platillo sigue en la carta y la elección sigue cumpliendo.
  const validKey = useMemo(
    () => (key: string) => {
      const { productId, optionIds } = parseLineKey(key);
      const p = productById.get(productId);
      return !!p && selectionIsValid(p.groups, optionIds);
    },
    [productById]
  );

  // Secciones con sus platillos ya ordenados. Los que no tienen categoría van en «Otros».
  const sections = useMemo(() => {
    const sorted = [...products].sort((a, b) => a.sort_order - b.sort_order);
    const list: { id: string; name: I18nText | null; prods: MenuProduct[] }[] = [...data.categories]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((c) => ({ id: c.id, name: c.name_i18n, prods: sorted.filter((p) => p.category_id === c.id) }));
    const otros = sorted.filter((p) => !p.category_id);
    if (otros.length) list.push({ id: OTROS, name: null, prods: otros });
    return list.filter((s) => s.prods.length > 0);
  }, [data.categories, products]);
  const sectionName = (s: { name: I18nText | null }) => (s.name ? t(s.name, lang) : d.otherCategory);

  const [activeCat, setActiveCat] = useState<string>(sections[0]?.id ?? "");
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  // Scroll-spy: resalta la categoría activa según lo que se ve.
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setActiveCat((visible[0].target as HTMLElement).dataset.cat || "");
      },
      { rootMargin: "-140px 0px -55% 0px", threshold: [0, 0.25, 0.6] }
    );
    Object.values(sectionRefs.current).forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, [sections.length]);

  // Carrito guardado por mesa en la pestaña: si la red falla y la persona recarga, no lo
  // pierde (AA-2). Solo en /m/ con pedidos; la demo y las Cartas no guardan nada.
  const storageKey = ordering && !demo && token ? `datafud:carrito:${slug}:${token}` : null;
  // Estado y no ref: el guardado espera al render que ya trae el carrito restaurado, así no
  // borra lo guardado en el primer commit.
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    if (!storageKey || restored) return;
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (raw) {
        const saved = cleanCart(JSON.parse(raw), validKey);
        if (Object.keys(saved).length) setCart(saved);
      }
      // La nota para la cocina se guarda junto al carrito, con la misma vida.
      const savedNote = window.sessionStorage.getItem(`${storageKey}:nota`);
      if (savedNote) setNote(savedNote.slice(0, NOTE_MAX));
    } catch {
      // Sin almacenamiento (modo privado o bloqueado): la carta funciona igual.
    }
    setRestored(true);
  }, [storageKey, restored, validKey]);
  useEffect(() => {
    if (!storageKey || !restored) return;
    try {
      if (Object.keys(cart).length) window.sessionStorage.setItem(storageKey, JSON.stringify(cart));
      else window.sessionStorage.removeItem(storageKey);
      if (note) window.sessionStorage.setItem(`${storageKey}:nota`, note);
      else window.sessionStorage.removeItem(`${storageKey}:nota`);
    } catch {
      // Igual que arriba.
    }
  }, [storageKey, restored, cart, note]);

  // Cuando la carta se vuelve a cargar (algo se agotó), sale del carrito lo que ya no está y se
  // le avisa al comensal (AA-15).
  // El carrito solo recibe ids de la carta (agregar o restaurar filtrado), así que esto solo
  // se dispara después de un `router.refresh()` que trajo menos platillos.
  // Lo mismo si cambiaron las opciones de un platillo (una se agotó o el local las editó).
  useEffect(() => {
    if (Object.keys(cart).every(validKey)) return;
    setCart(cleanCart(cart, validKey));
    setItemsRemoved(true);
  }, [cart, validKey]);

  // El idioma de la página sigue al de la carta: el lector de pantalla lee el inglés con voz
  // inglesa (AA-24). El layout raíz sale con "es"; al desmontar se devuelve lo que había.
  useEffect(() => {
    const html = document.documentElement;
    const previous = html.lang;
    html.lang = lang;
    return () => {
      html.lang = previous;
    };
  }, [lang]);

  const closeCart = () => {
    setCartOpen(false);
    setError(null);
    setItemsRemoved(false);
  };

  // Hoja del carrito como diálogo modal: bloquea el scroll de atrás, se cierra con Escape, el
  // Tab no sale de la hoja y al cerrar el foco vuelve a donde estaba («Tu orden»).
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeCartRef = useRef(closeCart);
  closeCartRef.current = closeCart;
  // El origen se toma al abrir, antes de que el autoFocus de Cerrar mueva el foco. La barra
  // «Tu orden» se desmonta mientras la hoja está abierta y vuelve como otro nodo: por eso, si el
  // origen ya no está en el documento, el foco va a la barra nueva por su ref.
  const openerRef = useRef<HTMLElement | null>(null);
  const cartBarRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const openCart = () => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setCartOpen(true);
  };
  useEffect(() => {
    if (cartOpen) {
      wasOpen.current = true;
      return;
    }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    // Tras enviar no hay a dónde volver: la confirmación toma el foco sola.
    const opener = openerRef.current;
    openerRef.current = null;
    if (opener?.isConnected) opener.focus();
    else cartBarRef.current?.focus();
  }, [cartOpen]);
  useEffect(() => {
    if (!cartOpen) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeCartRef.current();
        return;
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const focusables = Array.from(
        sheetRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex='-1'])")
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const inside = sheetRef.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [cartOpen]);

  // La confirmación reemplaza toda la carta: el foco va a su título para que se anuncie.
  const sentTitleRef = useRef<HTMLHeadingElement>(null);
  const hasSent = sent !== null;
  useEffect(() => {
    if (!hasSent) return;
    window.scrollTo(0, 0);
    sentTitleRef.current?.focus();
  }, [hasSent]);

  const announce = (productId: string, quantity: number) => {
    const p = productById.get(productId);
    if (p) setAdded(`${d.added}: ${t(p.name_i18n, lang)} (${quantity})`);
  };
  const add = (id: string) => {
    announce(parseLineKey(id).productId, Math.min(MAX_QTY, (cart[id] ?? 0) + 1));
    setCart((c) => {
      if (!(id in c) && Object.keys(c).length >= MAX_LINES) return c;
      return { ...c, [id]: Math.min(MAX_QTY, (c[id] ?? 0) + 1) };
    });
  };
  const remove = (id: string) =>
    setCart((c) => {
      const n = (c[id] ?? 0) - 1;
      const next = { ...c };
      if (n <= 0) delete next[id];
      else next[id] = n;
      return next;
    });

  const lines = Object.entries(cart).map(([key, quantity]) => {
    const { productId, optionIds } = parseLineKey(key);
    return { key, product_id: productId, options: optionIds, quantity };
  });
  // Precio de una unidad de la línea: el del platillo más sus extras (place_order calcula igual).
  const unitPrice = (key: string) => {
    const { productId, optionIds } = parseLineKey(key);
    const p = productById.get(productId);
    return p ? Number(p.price) + optionsExtra(p.groups, optionIds) : 0;
  };
  // Cargo por servicio (D-072): el mismo cálculo y redondeo que place_order (orderTotals).
  const servicePct = Math.min(20, Math.max(0, Number(data.settings.service_pct) || 0));
  const { subtotal, service, total } = orderTotals(
    lines.reduce((s, l) => s + unitPrice(l.key) * l.quantity, 0),
    servicePct,
    currencyDecimals(currency)
  );
  const count = lines.reduce((s, l) => s + l.quantity, 0);
  // Unidades de un platillo en el carrito, sumando todas sus combinaciones de opciones.
  const countOf = (productId: string) =>
    lines.reduce((s, l) => s + (l.product_id === productId ? l.quantity : 0), 0);
  // Texto de las opciones de una línea («Grande, Queso»), en el idioma de la carta.
  const optionsLabel = (key: string) => {
    const { productId, optionIds } = parseLineKey(key);
    const p = productById.get(productId);
    return p ? selectedOptions(p.groups, optionIds).map((x) => t(x.option.name_i18n, lang)).join(", ") : "";
  };
  const label = data.table.label ? tableName(data.table.label, d) : "";

  const scrollToCat = (id: string) => {
    setActiveCat(id);
    sectionRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Un envío = una referencia: la misma mientras los platillos y las cantidades no cambien,
  // también si la red falla o la persona recarga la página (se guarda junto al carrito y la nota).
  // Así un reintento de una orden que sí llegó devuelve esa orden. La nota no cuenta: retocarla
  // antes de reintentar no debe crear otra orden. Es otro envío si cambian los platillos, si
  // pasaron CLIENT_REF_TTL_MS desde el primer intento, si el carrito se vació o si la orden entró.
  const envioKey = storageKey ? `${storageKey}:envio` : null;
  const clientRefFor = (sig: string): string => {
    const now = Date.now();
    let saved: unknown = envioRef.current;
    if (!saved && envioKey) {
      try {
        const raw = window.sessionStorage.getItem(envioKey);
        if (raw) saved = JSON.parse(raw);
      } catch {
        // Sin almacenamiento: la referencia vive solo en memoria.
      }
    }
    if (envioVigente(saved, sig, now)) {
      envioRef.current = saved;
      return saved.ref;
    }
    const next: Envio = { sig, ref: newClientRef(), createdAt: now };
    envioRef.current = next;
    try {
      if (envioKey) window.sessionStorage.setItem(envioKey, JSON.stringify(next));
    } catch {
      // Igual que arriba.
    }
    return next.ref;
  };
  const clearClientRef = () => {
    envioRef.current = null;
    try {
      if (envioKey) window.sessionStorage.removeItem(envioKey);
    } catch {
      // Igual que arriba.
    }
  };

  // Carrito vacío (lo vaciaron o la orden entró): la referencia guardada ya no corresponde a nada.
  const cartEmpty = Object.keys(cart).length === 0;
  useEffect(() => {
    if (!restored || !cartEmpty) return;
    envioRef.current = null;
    try {
      if (envioKey) window.sessionStorage.removeItem(envioKey);
    } catch {
      // Igual que arriba.
    }
  }, [restored, cartEmpty, envioKey]);

  const finish = () => {
    const at = new Date();
    setLastSentAt(at);
    setAdded("");
    setSent({ lines: lines.map((l) => ({ key: l.key, quantity: l.quantity })), subtotal, service, total, at });
    setCartOpen(false);
    setCart({});
    setNote("");
    setError(null);
    setItemsRemoved(false);
  };

  async function submit() {
    if (lines.length === 0 || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setError(null);
    setItemsRemoved(false);
    try {
      if (demo) {
        await new Promise((r) => setTimeout(r, 700));
        finish();
        return;
      }
      const sorted = [...lines].sort((a, b) => a.key.localeCompare(b.key)).map((l) => [l.key, l.quantity]);
      const clientRef = clientRefFor(JSON.stringify(sorted));
      const payload: CartLine[] = lines.map((l) =>
        l.options.length
          ? { product_id: l.product_id, quantity: l.quantity, options: l.options }
          : { product_id: l.product_id, quantity: l.quantity }
      );
      let timer: ReturnType<typeof setTimeout> | undefined;
      const res = await Promise.race([
        placeOrder(slug, token, payload, note, clientRef),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), SEND_TIMEOUT_MS);
        }),
      ]).finally(() => clearTimeout(timer));
      if ("orderId" in res) {
        clearClientRef();
        finish();
      } else {
        setError(res.error);
        // Algo se agotó o cambiaron opciones: se vuelve a pedir la carta y el efecto de arriba
        // limpia el carrito.
        if (res.error === "items_unavailable" || res.error === "options_invalid") router.refresh();
      }
    } catch {
      // Sin red, sin respuesta a tiempo, o la carta quedó abierta desde antes de un deploy. El
      // carrito y la referencia se quedan: reintentar no duplica la orden.
      setError("send_failed");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  // Llamar al salonero o pedir la cuenta (D-073). En la demo no se avisa a nadie.
  const canCall = !demo ? ordering && data.service_calls === true : ordering;
  async function requestService(kind: ServiceCall) {
    if (call?.status === "sending") return;
    setCall({ kind, status: "sending" });
    if (demo) {
      await new Promise((r) => setTimeout(r, 500));
      setCall({ kind, status: "sent" });
      return;
    }
    try {
      // Con la red colgada, los botones no quedan bloqueados: a los 15 s se avisa y se puede reintentar.
      let timer: ReturnType<typeof setTimeout> | undefined;
      const res = await Promise.race([
        callService(slug, token, kind),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), 15_000);
        }),
      ]).finally(() => clearTimeout(timer));
      setCall({ kind, status: "ok" in res ? "sent" : "failed" });
    } catch {
      setCall({ kind, status: "failed" });
    }
  }
  // El aviso de «listo» se va solo; el de error se queda hasta que la persona reintente.
  useEffect(() => {
    if (call?.status !== "sent") return;
    const id = window.setTimeout(() => setCall(null), 8000);
    return () => window.clearTimeout(id);
  }, [call]);

  const choosingProduct = choosing ? productById.get(choosing) ?? null : null;

  // ── Pantalla de confirmación ──────────────────────────────
  if (sent) {
    return (
      <div lang={lang} className="flex min-h-screen flex-col items-center bg-cream-50 pb-10 text-center">
        {/* Franja grande del color del local: de un vistazo se ve que la orden salió, con la mesa y
            la hora para mostrársela al personal. */}
        <div className="flex w-full flex-col items-center px-6 pb-10 pt-14 text-white" style={{ backgroundColor: primary }}>
          <div className="sent-mark flex h-24 w-24 items-center justify-center rounded-full bg-white" style={{ color: primary }}>
            <Icon name="check" size={52} strokeWidth={2.5} />
          </div>
          <h1 ref={sentTitleRef} tabIndex={-1} className="mt-6 max-w-md font-display text-3xl leading-tight text-white focus:outline-none">
            {demo ? d.orderSentDemo : d.orderSent}
          </h1>
          <p className="mt-3 text-base font-semibold [overflow-wrap:anywhere]">
            {label ? `${label} · ` : ""}
            {clock(sent.at, lang)}
          </p>
          <p className="mt-1 text-sm [overflow-wrap:anywhere]">{data.settings.restaurant_name}</p>
        </div>
        <div className="flex w-full flex-col items-center px-6">
        <section aria-labelledby="carta-resumen" className="mt-7 w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-4 text-left">
          <h2 id="carta-resumen" className="text-xs font-bold uppercase tracking-widest text-stone-600">{d.orderSummary}</h2>
          <ul className="mt-3 space-y-2">
            {sent.lines.map((l) => {
              const p = productById.get(parseLineKey(l.key).productId);
              if (!p) return null;
              const opts = optionsLabel(l.key);
              return (
                <li key={l.key} className="flex items-baseline justify-between gap-3 text-sm text-brand-900">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="font-bold tabular-nums">{l.quantity} ×</span> {t(p.name_i18n, lang)}
                    {opts && <span className="block text-xs text-stone-600">{opts}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums">{formatMoney(unitPrice(l.key) * l.quantity, currency, undefined, lang)}</span>
                </li>
              );
            })}
          </ul>
          {sent.service > 0 && (
            <dl className="mt-3 space-y-1 border-t border-stone-200 pt-3 text-sm text-stone-700">
              <div className="flex justify-between gap-3">
                <dt>{d.subtotal}</dt>
                <dd className="tabular-nums">{formatMoney(sent.subtotal, currency, undefined, lang)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>{d.service} ({formatPct(servicePct)})</dt>
                <dd className="tabular-nums">{formatMoney(sent.service, currency, undefined, lang)}</dd>
              </div>
            </dl>
          )}
          <div className="mt-3 flex items-baseline justify-between border-t border-stone-200 pt-3 font-bold text-brand-900">
            <span>{d.total}</span>
            <span className="font-display text-lg" style={{ color: primary }}>{formatMoney(sent.total, currency, undefined, lang)}</span>
          </div>
        </section>
        {!demo && <p className="mt-4 max-w-sm text-sm text-stone-600">{d.orderChangeHint}</p>}
        <button
          onClick={() => setSent(null)}
          className="mt-8 inline-flex h-12 items-center justify-center rounded-xl px-7 text-sm font-bold uppercase tracking-widest text-white shadow-sm transition-transform duration-200 active:scale-[0.98]"
          style={{ backgroundColor: primary }}
        >
          {d.orderMore}
        </button>
        </div>
      </div>
    );
  }

  return (
    <div lang={lang} className="min-h-screen bg-cream-50 pb-28">
      {/* ── Header inmersivo ────────────────────────────────
          El color del local viaja también como variable CSS: la hoja de impresión la necesita
          para pintar la cabecera opaca, y desde CSS no se puede leer el color de un degradado. */}
      <header
        data-carta-cabecera
        style={{ "--carta-primary": primary } as CSSProperties}
        className="relative isolate overflow-hidden"
      >
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover blur-[2px]" />
        )}
        <div data-carta-fondo className="absolute inset-0" style={{ background: `linear-gradient(160deg, ${primary}f2, ${primary}cc 55%, ${primary}f7)` }} />
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{ backgroundImage: "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)", backgroundSize: "22px 22px" }}
        />
        <div className="relative mx-auto flex max-w-2xl flex-col px-5 pb-7 pt-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              {/* Logo del local (D-042). La tarjeta del plan Carta promete "carta a tu marca:
                  colores, logo y fotos": sin esto, el logo viajaba en el payload y no se pintaba.
                  Va sobre fondo blanco porque la mayoría son PNG con transparencia hechos para
                  fondo claro, y sobre la cabecera oscura desaparecerían. */}
              {data.settings.logo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={data.settings.logo_url}
                  alt={data.settings.restaurant_name}
                  width={52}
                  height={52}
                  className="h-[52px] w-[52px] flex-shrink-0 rounded-xl bg-white object-contain p-1.5 shadow-sm"
                />
              )}
              <span className="inline-flex min-w-0 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/90">
                <Icon name="qr" size={12} />
                <span className="min-w-0 truncate">{label ? `${d.menu} · ${label}` : d.menu}</span>
              </span>
            </div>
            {langs.length > 1 && (
              <div data-carta-idiomas className="flex gap-1 rounded-full bg-white/15 p-1">
                {langs.map((l) => (
                  <button
                    key={l}
                    lang={l}
                    onClick={() => setLang(l)}
                    // El texto visible es "es"/"en": sin esto un lector de pantalla no dice qué
                    // idioma es ni cuál está activo.
                    aria-label={`${l.toUpperCase()}, ${LANG_NAMES[l] ?? l}`}
                    aria-pressed={lang === l}
                    className={`flex min-h-11 min-w-11 items-center justify-center rounded-full px-2.5 text-[11px] font-bold uppercase transition-colors duration-200 ${lang === l ? "bg-white text-brand-900" : "text-white/80"}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            )}
          </div>
          <h1 className="mt-8 font-display text-4xl leading-tight text-white [overflow-wrap:anywhere] sm:text-5xl">
            {data.settings.restaurant_name}
          </h1>
          <p className="mt-2 max-w-md text-sm font-medium leading-relaxed text-white/75">
            {ordering ? d.orderingTagline : t(tagline, lang) || d.cartaTagline}
          </p>
          {/* Llamados de la mesa (D-073): solo donde el local recibe pedidos desde la mesa. */}
          {canCall && (
            <div className="mt-5" data-carta-llamados>
              {/* En el teléfono, uno debajo del otro siempre: si dependiera del ancho de la letra, al
                  cargar la fuente cambiarían de fila y la carta entera saltaría. */}
              <div className="flex flex-col items-start gap-2 sm:flex-row">
                {(["waiter", "bill"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => requestService(kind)}
                    disabled={call?.status === "sending"}
                    aria-busy={call?.status === "sending" && call.kind === kind}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 text-xs font-bold uppercase tracking-wider text-white transition-[transform,background-color] duration-200 active:scale-[0.97] disabled:opacity-70 hov:bg-white/20"
                  >
                    <Icon name={kind === "bill" ? "receipt" : "bell"} size={15} />
                    {kind === "bill" ? d.askBill : d.callWaiter}
                  </button>
                ))}
              </div>
              <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm font-medium text-white/90">
                {call?.status === "sent"
                  ? demo
                    ? d.callSentDemo
                    : call.kind === "bill"
                      ? d.billSent
                      : d.callSent
                  : call?.status === "failed"
                    ? d.callFailed
                    : ""}
              </p>
            </div>
          )}
        </div>
      </header>

      <p role="status" aria-live="polite" className="sr-only">{added}</p>
      {lastSentAt && (
        <p className="flex items-center justify-center gap-2 bg-brand-50 px-5 py-3 text-center text-sm font-semibold text-brand-900">
          <Icon name="check-circle" size={18} className="shrink-0" />
          {demo ? d.lastOrderDemo : d.lastOrder} {clock(lastSentAt, lang)}
        </p>
      )}

      {/* ── Chips de categoría (sticky scroll-spy) ────────── */}
      <nav
        data-carta-nav
        className="sticky z-30 border-b border-stone-200/70 bg-cream-50"
        style={{ top: demo ? 41 : 0 }}
      >
        <div className="mx-auto flex max-w-2xl gap-2 overflow-x-auto px-5 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {sections.map((cat) => {
            const on = activeCat === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => scrollToCat(cat.id)}
                className="flex min-h-11 shrink-0 items-center rounded-full border px-4 text-xs font-bold uppercase tracking-wider transition-colors duration-200"
                style={on
                  ? { backgroundColor: primary, borderColor: primary, color: "#fff" }
                  : { backgroundColor: "transparent", borderColor: "#dedbd9", color: "#1b4030" }}
              >
                {sectionName(cat)}
              </button>
            );
          })}
        </div>
      </nav>

      {/* ── Secciones del menú ────────────────────────────── */}
      <main className="mx-auto max-w-2xl px-5 py-7">
        {sections.length === 0 && (
          <p className="py-16 text-center text-sm text-stone-600">{d.emptyMenu}</p>
        )}
        {sections.map((cat, catIndex) => (
          <section
            key={cat.id}
            data-cat={cat.id}
            data-carta-seccion={catIndex}
            ref={(el) => { sectionRefs.current[cat.id] = el; }}
            className="mb-10 scroll-mt-20"
          >
            <div className="mb-4 flex items-baseline gap-3">
              <h2 className="min-w-0 font-display text-2xl text-brand-900 [overflow-wrap:anywhere]">{sectionName(cat)}</h2>
              <span className="h-px flex-1 bg-stone-200" />
              <span className="text-xs font-bold uppercase tracking-widest text-stone-600">{cat.prods.length}</span>
            </div>
            <div className="grid gap-3">
              {cat.prods.map((p) => {
                // Con opciones, cada «Agregar» abre la hoja para elegir; sin opciones, suma directo.
                const hasGroups = p.groups.length > 0;
                // Un grupo obligatorio sin opciones disponibles deja el platillo sin forma de pedirse.
                const orderable = p.groups.every((g) => g.options.filter((o) => o.available).length >= g.min);
                const qty = hasGroups ? countOf(p.id) : cart[p.id] ?? 0;
                const name = t(p.name_i18n, lang);
                const desc = t(p.description_i18n, lang);
                return (
                  <article
                    key={p.id}
                    className="group flex gap-4 overflow-hidden rounded-2xl border border-stone-200/80 bg-white p-3 transition-shadow duration-300 hover:shadow-[0_12px_32px_-16px_rgba(34,80,58,0.35)]"
                  >
                    <div className="relative h-24 w-24 flex-shrink-0 overflow-hidden rounded-xl bg-cream-100">
                      {p.image_url ? (
                        // Solo la primera categoría carga de una: es lo que se ve al abrir.
                        // El resto espera a que el comensal baje, que es como se lee una carta.
                        // width/height son los del contenedor (h-24 w-24): reservan el hueco y
                        // la tarjeta no salta cuando entra la foto.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.image_url}
                          alt={name}
                          width={96}
                          height={96}
                          loading={catIndex === 0 ? "eager" : "lazy"}
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center" style={{ color: primary }}>
                          <Icon name="utensils" size={26} />
                        </div>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <p className="font-bold leading-tight text-brand-900 [overflow-wrap:anywhere]">{name}</p>
                      {desc && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-600 [overflow-wrap:anywhere]">{desc}</p>}
                      {hasGroups && !ordering && <OptionsInfo groups={p.groups} lang={lang} currency={currency} />}
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                        <span className="font-display text-lg" style={{ color: primary }}>{formatMoney(Number(p.price), currency, undefined, lang)}</span>
                        {!ordering ? null : !orderable ? (
                          <span className="text-xs font-bold uppercase tracking-wider text-stone-600">{d.unavailable}</span>
                        ) : hasGroups ? (
                          <span className="flex items-center gap-2">
                            {qty > 0 && (
                              <span className="text-xs font-bold tabular-nums text-stone-600">
                                {qty} <span className="sr-only">{d.inOrder}</span>
                                <span aria-hidden="true">×</span>
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setChoosing(p.id)}
                              aria-label={`${d.addToOrder}: ${name} · ${d.hasOptions}`}
                              aria-haspopup="dialog"
                              className="inline-flex h-11 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition-transform duration-200 active:scale-95"
                              style={{ backgroundColor: primary }}
                            >
                              <Icon name="plus" size={14} /> {d.addToOrder}
                            </button>
                          </span>
                        ) : qty === 0 ? (
                          <button
                            onClick={() => add(p.id)}
                            aria-label={`${d.addToOrder}: ${name}`}
                            className="inline-flex h-11 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition-transform duration-200 active:scale-95"
                            style={{ backgroundColor: primary }}
                          >
                            <Icon name="plus" size={14} /> {d.addToOrder}
                          </button>
                        ) : (
                          <QtyStepper
                            qty={qty}
                            name={name}
                            d={d}
                            accent={accent}
                            onAdd={() => add(p.id)}
                            onRemove={() => remove(p.id)}
                            className="bg-cream-50"
                          />
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        <footer className="pt-6 text-center text-[11px] font-semibold uppercase tracking-widest text-stone-600">
          {d.poweredBy} DataFud
        </footer>
      </main>

      {/* ── Barra flotante "ver pedido" ───────────────────── */}
      {ordering && count > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 p-4">
          <button
            ref={cartBarRef}
            onClick={openCart}
            className="mx-auto flex w-full max-w-2xl items-center justify-between rounded-2xl px-5 py-4 font-bold text-white shadow-[0_16px_40px_-12px_rgba(17,42,32,0.6)] transition-transform duration-200 active:scale-[0.99]"
            style={{ backgroundColor: primary }}
          >
            <span className="flex items-center gap-3">
              <span key={count} className="cart-bump flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-sm tabular-nums" style={{ backgroundColor: accent }}>{count}</span>
              <span className="text-sm uppercase tracking-widest">{d.yourOrder}</span>
            </span>
            <span className="font-display text-lg">{formatMoney(total, currency, undefined, lang)}</span>
          </button>
        </div>
      )}

      {/* ── Hoja del carrito (bottom sheet) ───────────────── */}
      {ordering && cartOpen && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 scrim-in bg-brand-950/60" onClick={closeCart} />
          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="carta-hoja-titulo"
            className="absolute inset-x-0 bottom-0 mx-auto max-w-2xl rounded-t-3xl bg-cream-50 shadow-2xl sheet-in"
          >
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3">
              <h2 id="carta-hoja-titulo" className="font-display text-xl text-brand-900">{d.yourOrder}</h2>
              <button
                onClick={closeCart}
                aria-label={d.close}
                autoFocus
                className="flex h-11 w-11 items-center justify-center rounded-lg text-brand-700 transition-colors hover:bg-stone-100"
              >
                <Icon name="x" size={20} />
              </button>
            </div>

            <div className="max-h-[42vh] overflow-y-auto px-5 py-4">
              {lines.length === 0 ? (
                <p className="py-8 text-center text-sm text-stone-600">{d.emptyOrder}</p>
              ) : (
                <ul className="space-y-3">
                  {lines.map((l) => {
                    const p = productById.get(l.product_id);
                    if (!p) return null;
                    const name = t(p.name_i18n, lang);
                    const opts = optionsLabel(l.key);
                    return (
                      <li key={l.key} className="flex items-center gap-3">
                        <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-lg bg-cream-100">
                          {p.image_url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.image_url} alt="" width={56} height={56} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-brand-900">{name}</p>
                          {opts && <p className="text-xs text-stone-700 [overflow-wrap:anywhere]">{opts}</p>}
                          <p className="text-xs text-stone-600">{formatMoney(unitPrice(l.key), currency, undefined, lang)}</p>
                        </div>
                        <QtyStepper
                          qty={l.quantity}
                          name={opts ? `${name} (${opts})` : name}
                          d={d}
                          accent={accent}
                          onAdd={() => add(l.key)}
                          onRemove={() => remove(l.key)}
                          className="bg-white"
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="border-t border-stone-200 px-5 pb-6 pt-4">
              {/* Errores en la hoja y en el idioma del comensal, sin alert() (AA-14). */}
              {(error || itemsRemoved) && (
                <div role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm leading-relaxed text-rose-800">
                  {error && <p>{errors[error]}</p>}
                  {itemsRemoved && <p className={error ? "mt-1" : undefined}>{d.itemsRemoved}</p>}
                </div>
              )}
              <label htmlFor="carta-nota" className="sr-only">{d.note}</label>
              <input
                id="carta-nota"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={d.note}
                maxLength={NOTE_MAX}
                aria-describedby={note.length > NOTE_MAX - 40 ? "carta-nota-limite" : undefined}
                className="mb-3 h-11 w-full rounded-xl border border-stone-200 bg-white px-3.5 text-sm text-brand-900 placeholder:text-stone-500 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
              {note.length > NOTE_MAX - 40 && (
                <p id="carta-nota-limite" className="-mt-2 mb-3 text-xs text-stone-600">
                  {d.noteLimit} <span className="tabular-nums">{note.length}/{NOTE_MAX}</span>
                </p>
              )}
              {service > 0 && (
                <dl className="mb-3 space-y-1 text-sm text-stone-700">
                  <div className="flex justify-between gap-3">
                    <dt>{d.subtotal}</dt>
                    <dd className="tabular-nums">{formatMoney(subtotal, currency, undefined, lang)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>{d.service} ({formatPct(servicePct)})</dt>
                    <dd className="tabular-nums">{formatMoney(service, currency, undefined, lang)}</dd>
                  </div>
                </dl>
              )}
              <button
                onClick={submit}
                disabled={sending || lines.length === 0}
                aria-busy={sending}
                className="flex w-full items-center justify-between rounded-2xl px-5 py-4 font-bold text-white shadow-sm transition-transform duration-200 active:scale-[0.99] disabled:opacity-60"
                style={{ backgroundColor: primary }}
              >
                <span className="text-sm uppercase tracking-widest">{sending ? d.sending : d.sendOrder}</span>
                <span className="font-display text-lg">{formatMoney(total, currency, undefined, lang)}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Hoja de opciones de un platillo (D-071) ───────── */}
      {ordering && choosingProduct && (
        <OptionsSheet
          key={choosingProduct.id}
          product={choosingProduct}
          lang={lang}
          d={d}
          currency={currency}
          primary={primary}
          accent={accent}
          onClose={() => setChoosing(null)}
          onAdd={(optionIds, quantity) => {
            const key = lineKey(choosingProduct.id, optionIds);
            // Con 30 líneas distintas no entra otra (tope de place_order): la hoja se queda abierta y lo dice.
            if (!(key in cart) && Object.keys(cart).length >= MAX_LINES) return false;
            setCart((c) => ({ ...c, [key]: Math.min(MAX_QTY, (c[key] ?? 0) + quantity) }));
            announce(choosingProduct.id, Math.min(MAX_QTY, (cart[key] ?? 0) + quantity));
            setChoosing(null);
            return true;
          }}
        />
      )}
    </div>
  );
}

// Opciones de un platillo en la carta de solo lectura (plan Carta): una línea por grupo.
function OptionsInfo({ groups, lang, currency }: { groups: ModifierGroup[]; lang: Lang; currency: string }) {
  return (
    <ul className="mt-1.5 space-y-0.5 text-xs leading-relaxed text-stone-600">
      {groups.map((g) => (
        <li key={g.id} className="[overflow-wrap:anywhere]">
          <span className="font-semibold text-stone-700">{t(g.name_i18n, lang)}:</span>{" "}
          {g.options
            .filter((o) => o.available)
            .map((o) =>
              o.price > 0 ? `${t(o.name_i18n, lang)} +${formatMoney(o.price, currency, undefined, lang)}` : t(o.name_i18n, lang)
            )
            .join(", ")}
        </li>
      ))}
    </ul>
  );
}

// Hoja para elegir las opciones de un platillo antes de agregarlo. Un grupo de una sola opción
// se elige con botones de radio; uno de varias, con casillas que se bloquean al llegar al máximo.
// Como la hoja del carrito: modal, Escape la cierra, el Tab no sale de ella y al cerrar el foco
// vuelve al botón que la abrió.
function OptionsSheet({
  product,
  lang,
  d,
  currency,
  primary,
  accent,
  onClose,
  onAdd,
}: {
  product: MenuProduct;
  lang: Lang;
  d: Dict;
  currency: string;
  primary: string;
  accent: string;
  onClose: () => void;
  /** Devuelve false si la línea no entra en la orden (tope de líneas). */
  onAdd: (optionIds: string[], quantity: number) => boolean;
}) {
  // Arranca con la primera opción disponible de cada grupo obligatorio de una sola opción: es lo
  // que la mayoría pide y ahorra un toque.
  const [chosen, setChosen] = useState<string[]>(() =>
    product.groups.flatMap((g) => {
      if (g.min !== 1 || g.max !== 1) return [];
      const first = g.options.find((o) => o.available);
      return first ? [first.id] : [];
    })
  );
  const [qty, setQty] = useState(1);
  const [tried, setTried] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // El botón que abrió la hoja se toma en el primer render, antes de que el autoFocus de Cerrar
  // mueva el foco: al cerrar, el foco vuelve ahí.
  const [opener] = useState(() =>
    typeof document !== "undefined" && document.activeElement instanceof HTMLElement ? document.activeElement : null
  );

  useEffect(() => {
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const focusables = Array.from(
        sheetRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled])")
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      if (opener?.isConnected) opener.focus();
    };
  }, [opener]);

  const toggle = (g: ModifierGroup, optionId: string) =>
    setChosen((c) => {
      const inGroup = new Set(g.options.map((o) => o.id));
      if (g.max === 1) return [...c.filter((id) => !inGroup.has(id)), optionId];
      if (c.includes(optionId)) return c.filter((id) => id !== optionId);
      if (c.filter((id) => inGroup.has(id)).length >= g.max) return c;
      return [...c, optionId];
    });

  const valid = selectionIsValid(product.groups, chosen);
  const missing = firstIncompleteGroup(product.groups, chosen);
  const unit = Number(product.price) + optionsExtra(product.groups, chosen);
  const name = t(product.name_i18n, lang);
  const titleId = `opciones-${product.id}`;

  const [full, setFull] = useState(false);
  const confirm = () => {
    if (!valid) {
      setTried(true);
      return;
    }
    setFull(!onAdd(chosen, qty));
  };

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 scrim-in bg-brand-950/60" onClick={onClose} />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88vh] max-w-2xl flex-col rounded-t-3xl bg-cream-50 shadow-2xl sheet-in"
      >
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-3">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-xl text-brand-900 [overflow-wrap:anywhere]">{name}</h2>
            <p className="text-xs font-semibold uppercase tracking-widest text-stone-600">{d.chooseOptions}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={d.close}
            autoFocus
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-brand-700 transition-colors hover:bg-stone-100"
          >
            <Icon name="x" size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {product.groups.map((g) => {
            const count = g.options.filter((o) => chosen.includes(o.id)).length;
            const full = g.max > 1 && count >= g.max;
            const lacking = tried && count < g.min;
            return (
              <fieldset key={g.id} aria-describedby={`${g.id}-regla`}>
                <legend className="flex w-full flex-wrap items-baseline justify-between gap-2">
                  <span className="font-bold text-brand-900 [overflow-wrap:anywhere]">{t(g.name_i18n, lang)}</span>
                  {isRequired(g) && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${lacking ? "bg-rose-100 text-rose-800" : "bg-stone-200 text-stone-700"}`}
                    >
                      {d.required}
                    </span>
                  )}
                </legend>
                <p id={`${g.id}-regla`} className={`mt-0.5 text-xs ${lacking ? "font-semibold text-rose-700" : "text-stone-600"}`}>
                  {groupRule(g, lang)}
                </p>
                <div className="mt-2 divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white">
                  {g.options.map((o) => {
                    const on = chosen.includes(o.id);
                    const off = !o.available || (!on && full);
                    return (
                      <label
                        key={o.id}
                        className={`flex min-h-12 items-center gap-3 px-3.5 py-2 ${off ? "opacity-55" : "cursor-pointer"}`}
                      >
                        <input
                          type={g.max === 1 ? "radio" : "checkbox"}
                          name={g.id}
                          checked={on}
                          disabled={off}
                          onChange={() => toggle(g, o.id)}
                          className="h-5 w-5 shrink-0"
                          style={{ accentColor: primary }}
                        />
                        <span className="min-w-0 flex-1 text-sm text-brand-900 [overflow-wrap:anywhere]">{t(o.name_i18n, lang)}</span>
                        <span className="shrink-0 text-xs font-semibold tabular-nums text-stone-600">
                          {!o.available ? d.soldOut : o.price > 0 ? `+${formatMoney(o.price, currency, undefined, lang)}` : ""}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>

        <div className="border-t border-stone-200 px-5 pb-6 pt-4">
          {full && (
            <p role="alert" className="mb-3 text-sm font-medium text-rose-800">
              {orderErrors[lang]?.too_many_lines ?? orderErrors.es.too_many_lines}
            </p>
          )}
          {tried && missing && (
            <p role="alert" className="mb-3 text-sm font-medium text-rose-800">
              {d.missingChoice}: {t(missing.name_i18n, lang)}
            </p>
          )}
          <div className="flex items-center gap-3">
            <QtyStepper
              qty={qty}
              name={name}
              d={d}
              accent={accent}
              onAdd={() => setQty((q) => Math.min(MAX_QTY, q + 1))}
              onRemove={() => setQty((q) => Math.max(1, q - 1))}
              className="bg-white"
            />
            <button
              type="button"
              onClick={confirm}
              aria-disabled={!valid}
              className={`flex min-h-12 flex-1 items-center justify-between gap-3 rounded-2xl px-4 py-3 font-bold text-white shadow-sm transition-transform duration-200 active:scale-[0.99] ${valid ? "" : "opacity-70"}`}
              style={{ backgroundColor: primary }}
            >
              <span className="text-xs uppercase tracking-widest">{d.addToOrderPrice}</span>
              <span className="font-display text-lg tabular-nums">{formatMoney(unit * qty, currency, undefined, lang)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Botones de cantidad: 44 px para el pulgar en la mesa y con el nombre del platillo para el
// lector de pantalla («Quitar uno: Casado», no «menos») (AA-16).
function QtyStepper({
  qty,
  name,
  d,
  accent,
  onAdd,
  onRemove,
  className,
}: {
  qty: number;
  name: string;
  d: Dict;
  accent: string;
  onAdd: () => void;
  onRemove: () => void;
  className: string;
}) {
  return (
    <div className={`flex shrink-0 items-center gap-1 rounded-xl border border-stone-200 p-0.5 ${className}`}>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${d.removeOne}: ${name}`}
        className="flex h-11 w-11 items-center justify-center rounded-lg text-brand-800 transition-colors hover:bg-stone-100"
      >
        <Icon name="minus" size={18} strokeWidth={2} />
      </button>
      <span className="min-w-6 text-center text-sm font-bold tabular-nums text-brand-900">
        {qty}
        <span className="sr-only"> {d.inOrder}</span>
      </span>
      <button
        type="button"
        onClick={onAdd}
        disabled={qty >= MAX_QTY}
        aria-label={`${d.addOne}: ${name}`}
        className="flex h-11 w-11 items-center justify-center rounded-lg text-white disabled:opacity-50"
        style={{ backgroundColor: accent }}
      >
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}
