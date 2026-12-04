import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import {
  cambiarEstadoEquipo,
  crearClienteAdmin,
  listarEquipo,
} from "@/lib/equipo";

// ============================================================================
// /api/equipo
//
// GET  -> lista el equipo (perfiles + correo/último acceso de Auth).
// POST -> habilita o deshabilita el acceso de un usuario del staff.
//
// Solo el admin puede llamar estas rutas. La service role key se usa únicamente
// en el servidor; el navegador nunca la recibe.
// ============================================================================

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function respuestaError(codigo: string, mensaje: string, status: number) {
  return NextResponse.json({ ok: false, codigo, mensaje }, { status });
}

async function autorizarAdmin(): Promise<
  { ok: true; userId: string } | { ok: false; respuesta: NextResponse }
> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      respuesta: respuestaError(
        "no_autorizado",
        "Tenés que iniciar sesión.",
        401
      ),
    };
  }

  const { data: perfil } = await supabase
    .from("profiles")
    .select("role, activo")
    .eq("id", user.id)
    .single();

  let rol = perfil?.role;
  const activo = perfil?.activo;

  // Antes de correr el SQL de Equipo, profiles.activo puede no existir.
  if (!perfil) {
    const { data: perfilBase } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    rol = perfilBase?.role;
  }

  if (rol !== "admin" || activo === false) {
    return {
      ok: false,
      respuesta: respuestaError(
        "sin_permiso",
        "Solo el administrador puede administrar el equipo.",
        403
      ),
    };
  }

  return { ok: true, userId: user.id };
}

export async function GET() {
  const autorizacion = await autorizarAdmin();
  if (!autorizacion.ok) return autorizacion.respuesta;

  const admin = crearClienteAdmin();
  if (!admin.ok) {
    return respuestaError(admin.codigo, admin.mensaje, admin.status);
  }

  const datos = await listarEquipo(admin.cliente);
  if (!datos.ok) {
    return respuestaError(datos.codigo, datos.mensaje, datos.status);
  }

  return NextResponse.json({
    ok: true,
    usuarios: datos.usuarios,
    setupError: datos.setupError,
  });
}

export async function POST(request: Request) {
  const autorizacion = await autorizarAdmin();
  if (!autorizacion.ok) return autorizacion.respuesta;

  const cuerpo = (await request.json().catch(() => null)) as {
    userId?: unknown;
    activo?: unknown;
  } | null;

  const userId =
    typeof cuerpo?.userId === "string" ? cuerpo.userId.trim() : "";
  const activo =
    typeof cuerpo?.activo === "boolean" ? cuerpo.activo : null;

  if (!UUID.test(userId) || activo === null) {
    return respuestaError(
      "datos_invalidos",
      "Los datos del usuario no son válidos.",
      400
    );
  }

  if (userId === autorizacion.userId) {
    return respuestaError(
      "usuario_actual",
      "No podés deshabilitar tu propio usuario.",
      400
    );
  }

  const admin = crearClienteAdmin();
  if (!admin.ok) {
    return respuestaError(admin.codigo, admin.mensaje, admin.status);
  }

  const resultado = await cambiarEstadoEquipo(admin.cliente, userId, activo);
  if (!resultado.ok) {
    return respuestaError(
      resultado.codigo,
      resultado.mensaje,
      resultado.status
    );
  }

  return NextResponse.json({ ok: true, activo: resultado.activo });
}
