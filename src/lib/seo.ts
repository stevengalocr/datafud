import { PRICING, PLAN_CODES, setupFeeFor } from "@/lib/constants";
import { FAQ_ITEMS } from "@/lib/faq";
import { SITE } from "@/lib/site";
import { formatCrc } from "@/lib/currency/format";

// Metadatos y datos estructurados de la landing. Fuente única para layout, páginas y JSON-LD.

export const SITE_TITLE = "Menú digital con QR para restaurantes en Costa Rica · DataFud";
export const SITE_DESCRIPTION = `Menú digital con QR y NFC para sodas, cafeterías y restaurantes de Costa Rica. Te lo montamos nosotros en ${PRICING.delivery.menuHours} horas hábiles, en español e inglés, desde ${formatCrc(PRICING.plans.basico.priceCrc)} al mes. Stands QR impresos en 3D y cambios por WhatsApp.`;

/** Base de Open Graph y Twitter por página: Next reemplaza (no fusiona) `openGraph` del layout. */
export function pageSocial(path: string, title: string, description: string) {
  return {
    openGraph: { type: "website" as const, locale: "es_CR", siteName: SITE.name, url: path, title, description },
    twitter: { card: "summary_large_image" as const, title, description },
  };
}

export const LEGAL_UPDATED_ISO = "2026-09-22";
/** Términos 1.2 (D-034 a D-038, D-047, D-048, D-057 a D-060). La privacidad sigue en 1.0. */
export const TERMS_UPDATED_ISO = "2026-09-25";

// Solo datos reales: sin dirección postal (no se publica), sin reseñas ni cifras de clientes.
export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE.url}/#organization`,
    name: SITE.name,
    url: SITE.url,
    logo: `${SITE.url}/icono-main.png`,
    telephone: `+${SITE.whatsapp}`,
    areaServed: { "@type": "Country", name: SITE.country },
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "sales",
        telephone: `+${SITE.whatsapp}`,
        areaServed: "CR",
        availableLanguage: ["es", "en"],
      },
    ],
  };
}

export function localBusinessJsonLd() {
  const monthly = PLAN_CODES.map((c) => PRICING.plans[c].priceCrc);
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${SITE.url}/#localbusiness`,
    name: SITE.name,
    description: SITE_DESCRIPTION,
    url: SITE.url,
    image: `${SITE.url}/icono-main.png`,
    telephone: `+${SITE.whatsapp}`,
    areaServed: { "@type": "Country", name: SITE.country },
    currenciesAccepted: "CRC",
    paymentAccepted: "SINPE Móvil, transferencia bancaria, tarjeta (link de pago)",
    priceRange: `${formatCrc(Math.min(...monthly))} – ${formatCrc(Math.max(...monthly))} al mes`,
    parentOrganization: { "@id": `${SITE.url}/#organization` },
  };
}

export function productsJsonLd() {
  return PLAN_CODES.map((code) => {
    const plan = PRICING.plans[code];
    const setup = setupFeeFor(code);
    const offer = (price: number, priceCurrency: "CRC" | "USD") => ({
      "@type": "Offer",
      price,
      priceCurrency,
      availability: "https://schema.org/InStock",
      url: `${SITE.url}/#planes`,
      priceSpecification: [
        { "@type": "UnitPriceSpecification", price, priceCurrency, unitText: "mes" },
        {
          "@type": "UnitPriceSpecification",
          price: priceCurrency === "CRC" ? setup.crc : setup.usd,
          priceCurrency,
          name: "Implementación (pago único)",
        },
      ],
    });
    return {
      "@context": "https://schema.org",
      "@type": "Product",
      name: `DataFud ${plan.marketingName}`,
      description: `${plan.deliveryLabel}. ${plan.tableOrdering ? "Carta digital, pedidos desde la mesa, panel de comandas y reportes" : "Carta digital por QR y NFC con tu marca, sin pedidos en mesa"}. ${plan.languagesLabel}, ${plan.maxProducts ? `hasta ${plan.maxProducts} platillos` : "platillos ilimitados"}.`,
      brand: { "@type": "Brand", name: SITE.name },
      category: "Software de menú digital para restaurantes",
      offers: [offer(plan.priceCrc, "CRC"), offer(plan.priceUsd, "USD")],
    };
  });
}

export function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_ITEMS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

/**
 * Última vez que cambió el contenido visible de cada página pública del sitemap (de `git log`,
 * contando los componentes que comparte). Se actualiza a mano al cambiar una de esas páginas: el
 * sitemap no pone la fecha del build, que le diría a Google que todo cambió en cada despliegue.
 */
export const PAGE_UPDATED_ISO = {
  "/": "2026-10-13",
  "/preview": "2026-09-24",
  "/preview/carta": "2026-10-08",
  "/preview/cliente": "2026-10-08",
  "/menu-digital-costa-rica": "2026-09-25",
  "/menu-digital-para-sodas": "2026-09-25",
  "/menu-qr-restaurantes-turisticos": "2026-09-25",
  /** Cartas publicadas en /c/<slug> (src/content/cartas). */
  cartas: "2026-10-08",
} as const;
