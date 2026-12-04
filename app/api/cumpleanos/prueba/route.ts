import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { esIdiomaCorreo, idiomaDePais } from "@/lib/idiomas";
import { construirCorreoCumpleanos } from "@/lib/premios";
import { correoConfigurado, enviarCorreo, origenDe } from "@/lib/email";

// ============================================================================
// POST /api/cumpleanos/prueba
//
// Manda el correo de cumpleaños al correo del admin para que vea cómo queda el
// mensaje editable antes de que salga el envío automático. Solo el admin puede
// llamarlo. El asunto, el título y el diseño son fijos; el cuerpo es el que se
// está editando en el panel.
// ============================================================================

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function error(codigo: string, mensaje: string, status: number) {
  return NextResponse.json({ ok: false, codigo, mensaje }, { status });
}

export async function POST(request: Request) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return error("no_autorizado", "Tenés que iniciar sesión.", 401);
  }

  const { data: perfil } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (perfil?.role !== "admin") {
    return error(
      "sin_permiso",
      "Solo el administrador puede enviar la prueba de cumpleaños.",
      403
    );
  }

  const cuerpo = (await request.json().catch(() => null)) as {
    mensaje?: unknown;
    idioma?: unknown;
  } | null;

  const mensaje =
    typeof cuerpo?.mensaje === "string" ? cuerpo.mensaje.trim() : "";
  const idiomaSolicitado = esIdiomaCorreo(cuerpo?.idioma)
    ? cuerpo.idioma
    : null;

  if (mensaje.length > 4000) {
    return error(
      "mensaje_invalido",
      "El mensaje de cumpleaños es demasiado largo.",
      400
    );
  }

  const correoPrueba = (user.email ?? "").trim();
  if (!CORREO_VALIDO.test(correoPrueba)) {
    return error(
      "sin_correo",
      "Tu usuario no tiene un correo válido para la prueba.",
      400
    );
  }

  const configurado = correoConfigurado();
  if (!configurado.ok) {
    return error("sin_configurar", configurado.mensaje, 503);
  }

  // Usamos el primer cliente como muestra para que la prueba se vea como el
  // correo real. Si no hay clientes, va un nombre genérico. El idioma que manda
  // el editor tiene prioridad; si no viene, se deduce del país de la muestra.
  const { data: muestra } = await supabase
    .from("clientes")
    .select("nombre, codigo, pais")
    .order("nombre")
    .limit(1)
    .maybeSingle();

  const nombreMuestra =
    String(muestra?.nombre ?? "").trim() || "Cliente de prueba";
  const codigoMuestra =
    String(muestra?.codigo ?? "").trim() || "AB-0000";
  const idioma = idiomaSolicitado ?? idiomaDePais(muestra?.pais);

  const origen =
    origenDe(request, process.env.NEXT_PUBLIC_SITE_URL) ||
    "https://afrobroccoli.vercel.app";

  const correoArmado = construirCorreoCumpleanos({
    nombre: nombreMuestra,
    codigo: codigoMuestra,
    correo: correoPrueba,
    mensaje: mensaje || undefined,
    idioma,
    origen,
  });

  const resultado = await enviarCorreo(correoArmado, {
    nombre: nombreMuestra,
    correo: correoPrueba,
  });

  if (!resultado.ok) {
    return error(resultado.codigo, resultado.mensaje, resultado.status);
  }

  return NextResponse.json({
    ok: true,
    prueba: true,
    idioma,
    enviados: 1,
  });
}
