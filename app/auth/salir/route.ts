import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";

// ============================================================================
// GET /auth/salir
//
// Cierra la sesión en el servidor y vuelve al login. Se usa cuando el layout
// detecta que un usuario fue deshabilitado: así se limpian las cookies aunque
// el access token todavía no haya expirado.
// ============================================================================

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = await createClient();
  await supabase.auth.signOut();

  // Refuerzo: si signOut no pudo hablar con Supabase, borramos igual las
  // cookies de sesión para no quedar en un loop de redirecciones.
  const cookieStore = await cookies();
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.startsWith("sb-") && cookie.name.includes("auth-token")) {
      cookieStore.delete(cookie.name);
    }
  }

  const url = new URL("/login", request.url);
  const deshabilitado = new URL(request.url).searchParams.get("deshabilitado");

  if (deshabilitado === "1") {
    url.searchParams.set("deshabilitado", "1");
  }

  return NextResponse.redirect(url);
}
