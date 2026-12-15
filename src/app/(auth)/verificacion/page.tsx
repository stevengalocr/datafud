import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/env";
import { safeRedirect } from "@/lib/auth/redirect";
import { needsSecondFactor } from "@/lib/auth/mfa";
import { CodeForm } from "./code-form";

export const metadata: Metadata = {
  title: "Código de acceso",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// Segundo paso del acceso del super admin con doble factor (S16). Sin sesión vuelve al login; con
// la sesión ya en aal2 (o sin factor inscrito) sigue directo al panel.
export default async function VerificacionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!hasSupabaseEnv()) redirect("/login");
  const params = await searchParams;
  const raw = Array.isArray(params.redirect) ? params.redirect[0] : params.redirect;
  const destino = safeRedirect(raw, "/admin") ?? "/admin";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await needsSecondFactor(supabase))) redirect(destino);

  return <CodeForm redirectTo={destino} />;
}
