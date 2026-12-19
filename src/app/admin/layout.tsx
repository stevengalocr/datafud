import { requireRole } from "@/lib/auth/session";
import { AppShell, type NavItem } from "@/components/shell/sidebar";

export const dynamic = "force-dynamic";

// El panel es privado. Cada página pone su título: sin esto la pestaña mostraba el de la landing.
export const metadata = { robots: { index: false, follow: false } };

const nav: NavItem[] = [
  { href: "/admin", label: "Resumen", icon: "grid", tab: true },
  { href: "/admin/tenants", label: "Restaurantes", icon: "store", tab: true },
  { href: "/admin/payments", label: "Pagos", icon: "card", tab: true },
  { href: "/admin/charges", label: "Cargos", icon: "receipt", tab: true },
  { href: "/admin/plans", label: "Planes", icon: "sparkles" },
  { href: "/admin/cuenta", label: "Tu cuenta", icon: "shield" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole("super_admin");

  return (
    <AppShell brand="DataFud" subtitle="Panel interno" items={nav}>
      {children}
    </AppShell>
  );
}
