import { getTenantContext } from "@/lib/auth/tenant-context";
import { AppShell, type NavItem } from "@/components/shell/sidebar";
import { ReadOnlyBanner } from "@/components/shell/read-only-banner";

export const dynamic = "force-dynamic";

// El panel es privado. Cada página pone su título: sin esto la pestaña mostraba el de la landing.
export const metadata = { robots: { index: false, follow: false } };

const nav: NavItem[] = [
  { href: "/dashboard", label: "Resumen", icon: "grid", tab: true },
  { href: "/dashboard/menu", label: "Menú", icon: "utensils", tab: true },
  { href: "/dashboard/orders", label: "Órdenes", icon: "receipt", tab: true },
  // Vista de cocina (1.16.0, D-074): las órdenes por preparar, en grande.
  { href: "/dashboard/cocina", label: "Cocina", icon: "chef", tab: true },
  { href: "/dashboard/tables", label: "Mesas y QR", icon: "qr" },
  { href: "/dashboard/reports", label: "Reportes", icon: "chart" },
  { href: "/dashboard/settings", label: "Configuración", icon: "settings" },
];

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { tenant, readOnly } = await getTenantContext();

  return (
    <AppShell brand={tenant.name} subtitle="Panel del restaurante" items={nav}>
      {readOnly && <ReadOnlyBanner status={tenant.status} name={tenant.name} />}
      {children}
    </AppShell>
  );
}
