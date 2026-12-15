import type { createClient } from "@/lib/supabase/server";
import type { ServiceCall } from "@/lib/supabase/types";

type Db = Awaited<ReturnType<typeof createClient>>;

/** Una mesa que llamó y nadie atendió todavía (D-073). */
export type TableCall = { tableId: string; label: string; kind: ServiceCall; at: string };

export const CALL_LABEL: Record<ServiceCall, string> = {
  waiter: "Llama al salonero",
  bill: "Pide la cuenta",
};

/**
 * Llamados sin atender, el más viejo primero. Con una base anterior a 1.16.0 (sin la columna) no
 * hay llamados: lista vacía. Cualquier otro error devuelve `null`, para que el tablero diga que
 * no pudo cargarlos en vez de mostrar «Ninguna mesa está llamando».
 */
export async function loadTableCalls(supabase: Db, tenantId: string): Promise<TableCall[] | null> {
  const { data, error } = await supabase
    .from("tables")
    .select("id, label, service_call, service_call_at")
    .eq("tenant_id", tenantId)
    .not("service_call", "is", null)
    .order("service_call_at", { ascending: true });
  if (error) {
    if (error.code === "42703") return [];
    console.error("[datafud] llamados de mesa:", error.code ?? "-", error.message ?? "");
    return null;
  }
  return (data ?? []).flatMap((r) =>
    (r.service_call === "waiter" || r.service_call === "bill") && r.service_call_at
      ? [{ tableId: r.id as string, label: r.label as string, kind: r.service_call as ServiceCall, at: r.service_call_at as string }]
      : []
  );
}
