import type { SupabaseClient } from "@supabase/supabase-js";

// Doble factor del super admin (S16). Supabase dice en qué nivel está la sesión (`aal1` con
// contraseña, `aal2` con el código) y a cuál podría subir: si el usuario tiene un factor
// verificado y la sesión es `aal1`, falta el código. La base exige lo mismo en `is_super_admin()`.

/** Ruta de la pantalla del código (fuera de /admin, dentro del matcher del middleware). */
export const VERIFICACION_PATH = "/verificacion";

export async function needsSecondFactor(supabase: SupabaseClient): Promise<boolean> {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !data) return false;
  return data.currentLevel === "aal1" && data.nextLevel === "aal2";
}

/** Código TOTP de 6 dígitos, sin espacios. */
export function cleanTotp(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.replace(/\s+/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}
