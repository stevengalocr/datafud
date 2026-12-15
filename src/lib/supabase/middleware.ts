import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { loginReturnPath } from "@/lib/auth/redirect";
import { passwordGateRedirect } from "@/lib/auth/temporary-password";
import { needsSecondFactor, VERIFICACION_PATH } from "@/lib/auth/mfa";

type CookieToSet = { name: string; value: string; options?: CookieOptions };

// Refresca la sesión de Supabase en cada request y protege rutas privadas.
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPrivate = path.startsWith("/admin") || path.startsWith("/dashboard");

  if (isPrivate && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    // Vuelve a la misma página (con sus filtros) después de entrar; el login la valida. La descarga
    // de un QR vuelve a Mesas y QR, no al archivo.
    url.search = "";
    url.searchParams.set("redirect", loginReturnPath(path, request.nextUrl.search));
    return NextResponse.redirect(url);
  }

  // Doble factor (S16): un usuario con factor verificado y sesión de solo contraseña pasa por el
  // código antes de ver /admin. La base exige lo mismo; esto evita mostrarle un panel vacío.
  if (user && path.startsWith("/admin") && (await needsSecondFactor(supabase))) {
    const url = request.nextUrl.clone();
    url.pathname = VERIFICACION_PATH;
    url.search = "";
    url.searchParams.set("redirect", `${path}${request.nextUrl.search}`);
    const redirect = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  // Un dueño que todavía entra con la contraseña temporal (la que viajó por WhatsApp) va primero a
  // cambiarla. La redirección lleva las cookies que `getUser` haya refrescado.
  const gate = user ? passwordGateRedirect(path, user) : null;
  if (gate) {
    const redirect = NextResponse.redirect(new URL(gate, request.url));
    supabaseResponse.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return supabaseResponse;
}
