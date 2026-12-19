import { getTenantContext } from "@/lib/auth/tenant-context";
import { NoTableOrderingNotice } from "@/components/shell/plan-notice";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shell/page-header";
import { fetchAll } from "../_lib/queries";
import { withDetails, type OrderView } from "../_lib/orders";
import { AutoRefresh } from "../orders/auto-refresh";
import { KitchenBoard } from "./kitchen-board";
import type { Order } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cocina" };

// Vista de cocina (1.16.0, D-074): solo lo que la cocina tiene que hacer, en grande. Las nuevas
// (pendientes) y las que están en preparación, la más vieja primero. Lo demás (entregar, cobrar,
// cancelar) sigue en Órdenes.
export default async function KitchenPage() {
  const { tenant, plan, readOnly } = await getTenantContext();
  const supabase = await createClient();

  let orders: OrderView[] | null = null;
  let errorRef: string | null = null;
  try {
    // `tenant_id` en la consulta: defensa en profundidad (S1); la garantía es RLS.
    const rows = await fetchAll<Order>("órdenes de cocina", (from, to) =>
      supabase
        .from("orders")
        .select("*")
        .eq("tenant_id", tenant.id)
        .in("status", ["pending", "preparing"])
        .order("created_at", { ascending: true })
        .order("id")
        .range(from, to)
    );
    orders = await withDetails(supabase, tenant.id, rows);
  } catch (e) {
    errorRef = crypto.randomUUID().slice(0, 8);
    console.error(`[datafud] cocina ${errorRef}:`, e instanceof Error ? e.message : "-");
  }

  return (
    <div>
      <PageHeader
        title="Cocina"
        description="Lo que hay que preparar, la orden más vieja primero. Las nuevas aparecen solas."
        action={<AutoRefresh />}
      />
      {!plan.tableOrdering && <NoTableOrderingNotice where="kitchen" />}
      <KitchenBoard orders={orders} errorRef={errorRef} readOnly={readOnly} />
    </div>
  );
}
