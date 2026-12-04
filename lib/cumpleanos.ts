import type { SupabaseClient } from "@supabase/supabase-js";
import {
  MENSAJE_CUMPLEANOS_POR_DEFECTO,
  MENSAJE_CUMPLEANOS_POR_DEFECTO_EN,
} from "./premios";

// ============================================================================
// Configuración del correo de cumpleaños
//
// El cron diario lee `config.cumpleanos_mensaje` (español) y
// `config.cumpleanos_mensaje_en` (inglés). Si una columna no existe o el texto
// está vacío, cae al mensaje por defecto de ese idioma. El asunto, el título y
// el diseño quedan fijos en `lib/premios.ts`, traducidos según la clienta.
// ============================================================================

export {
  MENSAJE_CUMPLEANOS_POR_DEFECTO,
  MENSAJE_CUMPLEANOS_POR_DEFECTO_EN,
};

export type ConfigCumpleanos = {
  mensajeEs: string;
  mensajeEn: string;
  setupError: string | null;
};

const MENSAJES_POR_DEFECTO = {
  mensajeEs: MENSAJE_CUMPLEANOS_POR_DEFECTO,
  mensajeEn: MENSAJE_CUMPLEANOS_POR_DEFECTO_EN,
};

function textoDe(fila: Record<string, unknown> | null, columna: string) {
  const valor = fila?.[columna];
  return typeof valor === "string" ? valor.trim() : "";
}

export async function leerConfigCumpleanos(
  sb: SupabaseClient
): Promise<ConfigCumpleanos> {
  // `select("*")` no falla si todavía falta una columna nueva; así una
  // migración pendiente no rompe la lectura del otro idioma.
  const { data, error } = await sb
    .from("config")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    console.error("[cumpleanos:config]", error.code, error.message);
    return {
      ...MENSAJES_POR_DEFECTO,
      setupError:
        error.code === "42703"
          ? "Falta una columna de configuración del correo. Corré el SQL de Cumpleaños en Supabase."
          : error.message,
    };
  }

  const fila = (data ?? null) as Record<string, unknown> | null;

  if (!fila) {
    return {
      ...MENSAJES_POR_DEFECTO,
      setupError:
        "No se encontró la fila de configuración (config id = 1). Corré el SQL de Cumpleaños en Supabase.",
    };
  }

  const faltantes: string[] = [];
  if (!("cumpleanos_mensaje" in fila)) faltantes.push("cumpleanos_mensaje");
  if (!("cumpleanos_mensaje_en" in fila)) {
    faltantes.push("cumpleanos_mensaje_en");
  }

  return {
    mensajeEs:
      textoDe(fila, "cumpleanos_mensaje") ||
      MENSAJES_POR_DEFECTO.mensajeEs,
    mensajeEn:
      textoDe(fila, "cumpleanos_mensaje_en") ||
      MENSAJES_POR_DEFECTO.mensajeEn,
    setupError:
      faltantes.length > 0
        ? `Faltan columnas en config: ${faltantes.join(", ")}. Corré el SQL de Cumpleaños en Supabase.`
        : null,
  };
}

export async function guardarConfigCumpleanos(
  sb: SupabaseClient,
  mensajes: { es: string; en: string }
): Promise<boolean> {
  const { data, error } = await sb
    .from("config")
    .update({
      cumpleanos_mensaje: mensajes.es.trim() || null,
      cumpleanos_mensaje_en: mensajes.en.trim() || null,
    })
    .eq("id", 1)
    .select("id");

  if (error) {
    console.error("[cumpleanos:guardar]", error.code, error.message);
    return false;
  }

  const filas = (data ?? []) as Array<{ id?: number }>;
  if (filas.length === 0) {
    console.error("[cumpleanos:guardar] no se actualizó la fila config id = 1");
    return false;
  }

  return true;
}
