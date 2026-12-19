import { getTenantContext } from "@/lib/auth/tenant-context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shell/page-header";
import { PlanUsage } from "@/components/shell/plan-usage";
import { MenuManager } from "./menu-manager";
import type { Category, Product } from "@/lib/supabase/types";
import { fetchAll, must } from "../_lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Menú" };

export default async function MenuPage() {
  const { tenant, settings, plan, readOnly } = await getTenantContext();
  const supabase = await createClient();

  // Un error de la base no se pinta como «Empezá por las categorías»: entra error.tsx (AA-5).
  const [categories, products] = await Promise.all([
    supabase
      .from("categories")
      .select("*")
      // Defensa en profundidad (S1): la garantía es RLS.
      .eq("tenant_id", tenant.id)
      .order("sort_order", { ascending: true })
      .order("created_at")
      .then((r) => must<Category>(r, "categorías")),
    fetchAll<Product>("platillos", (from, to) =>
      supabase
        .from("products")
        .select("*")
        .eq("tenant_id", tenant.id)
        .order("sort_order", { ascending: true })
        .order("created_at")
        .order("id")
        .range(from, to)
    ),
  ]);

  return (
    <div>
      <PageHeader
        title="Menú"
        description="Tus categorías y platillos, en los idiomas de tu plan. Lo que cambiés acá se ve en la carta de tus mesas."
      />
      <PlanUsage
        planLabel={plan.label}
        items={[
          { label: "Platillos", used: products.length, max: plan.maxProducts, icon: "utensils" },
          { label: "Categorías", used: categories.length, max: plan.maxCategories, icon: "grid" },
        ]}
      />
      <MenuManager
        categories={categories}
        products={products}
        currency={settings?.currency_code ?? "USD"}
        readOnly={readOnly}
      />
    </div>
  );
}
