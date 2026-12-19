import { requireRole } from "@/lib/auth/session";
import { PageHeader } from "@/components/shell/page-header";
import { PasswordForm } from "@/components/shell/password-form";
import { changeAdminPassword } from "../actions";
import { createClient } from "@/lib/supabase/server";
import { TwoFactorCard } from "./two-factor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tu cuenta" };

export default async function AdminAccountPage() {
  await requireRole("super_admin");
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const active = factors?.totp?.find((f) => f.status === "verified") ?? null;
  return (
    <div>
      <PageHeader
        eyebrow="Administración"
        title="Tu cuenta"
        description="Cambiá la contraseña con la que entrás al panel interno y activá el doble factor."
      />
      <PasswordForm
        action={changeAdminPassword}
        intro="Pide la contraseña actual. Al cambiarla se cierran las otras sesiones abiertas con tu usuario. Mínimo 10 caracteres."
      />
      <TwoFactorCard activeFactorId={active?.id ?? null} />
    </div>
  );
}
