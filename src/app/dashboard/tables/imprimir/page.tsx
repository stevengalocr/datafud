import Link from "next/link";
import QRCode from "qrcode";
import { getTenantContext } from "@/lib/auth/tenant-context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/shell/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { must } from "../../_lib/queries";
import { QR_PRINT, tableMenuUrl } from "../qr";
import { PrintButton } from "./print-button";
import type { RestaurantTable } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hoja de QR" };

/**
 * Hoja de QR para imprimir (1.16.0): una tarjeta por mesa con el logo y el nombre del local, el
 * nombre de la mesa y su QR en SVG (nítido a cualquier tamaño). Seis por hoja carta o A4; al
 * imprimir solo sale la hoja, sin el panel. Es la misma URL que la descarga de cada mesa.
 */
export default async function PrintTablesPage() {
  const { tenant, settings, plan } = await getTenantContext();
  const supabase = await createClient();
  const tables = must<RestaurantTable>(
    await supabase
      .from("tables")
      .select("*")
      .eq("tenant_id", tenant.id)
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .order("id"),
    "mesas"
  );

  const cards = await Promise.all(
    tables.map(async (table) => ({
      table,
      svg: await QRCode.toString(tableMenuUrl(tenant.slug, table.qr_token), { type: "svg", ...QR_PRINT }),
    }))
  );
  const name = settings?.restaurant_name || tenant.name;
  const invite = plan.tableOrdering ? "Escaneá para ver la carta y pedir desde la mesa" : "Escaneá para ver la carta";

  return (
    <div>
      {/* Al imprimir sale solo la hoja: el panel (menú, encabezado, botones) queda oculto. */}
      <style>{`
        @page { margin: 12mm; }
        @media print {
          body * { visibility: hidden !important; }
          #hoja-qr, #hoja-qr * { visibility: visible !important; }
          #hoja-qr { position: absolute; inset: 0; }
          .qr-tarjeta { break-inside: avoid; }
        }
      `}</style>
      <PageHeader
        title="Hoja de QR para imprimir"
        description="Una tarjeta por mesa, seis por hoja. Recortalas y ponelas en cada mesa o en el stand."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/tables" className={buttonClasses("ghost", "sm")}>
              Volver a Mesas
            </Link>
            {cards.length > 0 && <PrintButton />}
          </div>
        }
      />
      {cards.length === 0 ? (
        <EmptyState icon="qr" title="Todavía no hay mesas activas">
          Agregalas en Mesas y QR: cada una aparece acá con su código listo para imprimir.
        </EmptyState>
      ) : (
        <div id="hoja-qr" className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-6">
          {cards.map(({ table, svg }) => (
            <article
              key={table.id}
              className="qr-tarjeta flex flex-col items-center rounded-2xl border-2 border-dashed border-stone-300 bg-white p-6 text-center"
            >
              <div className="flex items-center gap-3">
                {settings?.logo_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={settings.logo_url} alt="" width={44} height={44} className="h-11 w-11 rounded-lg object-contain" />
                )}
                <p className="font-display text-xl text-brand-950 [overflow-wrap:anywhere]">{name}</p>
              </div>
              <p className="mt-3 text-3xl font-bold text-brand-950 [overflow-wrap:anywhere]">
                {/* Un número pelado se lee «Mesa 3», como en la carta (AA-13). */}
                {/^\d+$/.test(table.label.trim()) ? `Mesa ${table.label.trim()}` : table.label}
              </p>
              <div
                className="mt-3 h-48 w-48 [&>svg]:h-full [&>svg]:w-full"
                role="img"
                aria-label={`Código QR de ${table.label}`}
                // El SVG lo genera la librería de QR en el servidor a partir de la URL de la mesa.
                dangerouslySetInnerHTML={{ __html: svg }}
              />
              <p className="mt-3 flex items-center gap-2 text-sm font-medium text-stone-700">
                <Icon name="qr" size={16} />
                {invite}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
