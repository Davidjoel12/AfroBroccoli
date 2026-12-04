import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// ============================================================================
// Equipo: administración del acceso del staff
//
// Este módulo usa la service role key. Solo debe importarse desde el servidor
// (route handlers). El navegador nunca recibe esa llave: el panel client llama
// a /api/equipo y el servidor valida primero que quien llama sea admin.
// ============================================================================

export type RolEquipo = "admin" | "staff";

export type UsuarioEquipo = {
  id: string;
  nombre: string;
  email: string;
  role: RolEquipo;
  activo: boolean;
  ultimoAcceso: string | null;
  tieneUsuarioAuth: boolean;
};

export type DatosEquipo = {
  usuarios: UsuarioEquipo[];
  setupError: string | null;
};

type ClienteAdmin = SupabaseClient;

type PerfilFila = {
  id: string;
  nombre: string | null;
  role: string | null;
  activo?: boolean | null;
};

type Resultado<T> =
  | ({ ok: true } & T)
  | { ok: false; codigo: string; mensaje: string; status: number };

type ErrorSupabase = { code?: string; message?: string } | null;

/** Detecta si la consulta falló porque todavía no existe profiles.activo. */
function esColumnaActivoFaltante(error: ErrorSupabase) {
  if (!error) return false;

  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /activo/i.test(error.message ?? "")
  );
}

export function crearClienteAdmin(): Resultado<{ cliente: ClienteAdmin }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey) {
    return {
      ok: false,
      codigo: "sin_configurar",
      mensaje:
        "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor. Agregala en .env.local (local) o en Vercel, y reiniciá/redeployá la app.",
      status: 503,
    };
  }

  return {
    ok: true,
    cliente: createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  };
}

export async function listarEquipo(
  cliente: ClienteAdmin
): Promise<Resultado<DatosEquipo>> {
  const [respuestaAuth, consultaPerfiles] = await Promise.all([
    cliente.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    cliente
      .from("profiles")
      .select("id, nombre, role, activo")
      .order("nombre"),
  ]);

  if (respuestaAuth.error) {
    console.error("[equipo:auth]", respuestaAuth.error.message);
    return {
      ok: false,
      codigo: "auth_fallida",
      mensaje: "No se pudieron leer los usuarios de Supabase Auth.",
      status: 500,
    };
  }

  let setupError: string | null = null;
  let filas = (consultaPerfiles.data ?? []) as PerfilFila[];

  if (consultaPerfiles.error) {
    if (!esColumnaActivoFaltante(consultaPerfiles.error)) {
      console.error(
        "[equipo:perfiles]",
        consultaPerfiles.error.code,
        consultaPerfiles.error.message
      );
      return {
        ok: false,
        codigo: "consulta_fallida",
        mensaje: "No se pudo leer el equipo.",
        status: 500,
      };
    }

    // Sin la columna nueva igual mostramos el equipo. El panel desactiva los
    // botones hasta que se corra el SQL.
    setupError = consultaPerfiles.error.message;

    const { data: base, error: errBase } = await cliente
      .from("profiles")
      .select("id, nombre, role")
      .order("nombre");

    if (errBase) {
      console.error("[equipo:perfiles-base]", errBase.code, errBase.message);
      return {
        ok: false,
        codigo: "consulta_fallida",
        mensaje: "No se pudo leer el equipo.",
        status: 500,
      };
    }

    filas = (base ?? []) as PerfilFila[];
  }

  const authPorId = new Map(
    respuestaAuth.data.users.map((usuario) => [usuario.id, usuario])
  );

  const usuarios: UsuarioEquipo[] = filas
    .map((fila) => {
      const auth = authPorId.get(fila.id);
      const baneado = auth?.banned_until
        ? new Date(auth.banned_until).getTime() > Date.now()
        : false;
      const activoPerfil = fila.activo !== false;
      const tieneUsuarioAuth = Boolean(auth);

      return {
        id: fila.id,
        nombre: (fila.nombre ?? "").trim(),
        email: (auth?.email ?? "").trim(),
        role: fila.role === "admin" ? "admin" : "staff",
        activo: activoPerfil && !baneado && tieneUsuarioAuth,
        ultimoAcceso: auth?.last_sign_in_at ?? null,
        tieneUsuarioAuth,
      } satisfies UsuarioEquipo;
    })
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === "admin" ? -1 : 1;
      return a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" });
    });

  return { ok: true, usuarios, setupError };
}

export async function cambiarEstadoEquipo(
  cliente: ClienteAdmin,
  userId: string,
  activo: boolean
): Promise<Resultado<{ activo: boolean }>> {
  const { data: perfil, error: errPerfil } = await cliente
    .from("profiles")
    .select("id, role, activo")
    .eq("id", userId)
    .maybeSingle();

  if (errPerfil) {
    if (esColumnaActivoFaltante(errPerfil)) {
      return {
        ok: false,
        codigo: "sql_pendiente",
        mensaje:
          "Falta correr el SQL de Equipo en Supabase (columna profiles.activo).",
        status: 503,
      };
    }

    console.error("[equipo:perfil]", errPerfil.code, errPerfil.message);
    return {
      ok: false,
      codigo: "consulta_fallida",
      mensaje: "No se pudo leer el usuario.",
      status: 500,
    };
  }

  if (!perfil) {
    return {
      ok: false,
      codigo: "no_encontrado",
      mensaje: "El usuario no existe.",
      status: 404,
    };
  }

  if (perfil.role !== "staff") {
    return {
      ok: false,
      codigo: "rol_invalido",
      mensaje: "Solo se pueden deshabilitar usuarios del staff.",
      status: 400,
    };
  }

  try {
    const { error: errAuth } = await cliente.auth.admin.updateUserById(userId, {
      ban_duration: activo ? "none" : "876000h",
    });

    if (errAuth) {
      console.error("[equipo:ban]", errAuth.message);
      return {
        ok: false,
        codigo: "auth_fallida",
        mensaje:
          "No se pudo actualizar el acceso del usuario en Supabase Auth.",
        status: 500,
      };
    }
  } catch (error) {
    console.error("[equipo:ban]", error);
    return {
      ok: false,
      codigo: "auth_fallida",
      mensaje: "No se pudo actualizar el acceso del usuario en Supabase Auth.",
      status: 500,
    };
  }

  const { error: errEstado } = await cliente
    .from("profiles")
    .update({ activo })
    .eq("id", userId);

  if (errEstado) {
    console.error("[equipo:estado]", errEstado.code, errEstado.message);

    // Si el perfil no se pudo actualizar, deshacemos el cambio en Auth para no
    // dejar a la persona bloqueada sin que la base lo refleje.
    try {
      await cliente.auth.admin.updateUserById(userId, {
        ban_duration: activo ? "876000h" : "none",
      });
    } catch (error) {
      console.error("[equipo:revertir]", error);
    }

    const sqlPendiente = esColumnaActivoFaltante(errEstado);

    return {
      ok: false,
      codigo: sqlPendiente ? "sql_pendiente" : "estado_fallido",
      mensaje: sqlPendiente
        ? "Falta correr el SQL de Equipo en Supabase (columna profiles.activo)."
        : "No se pudo guardar el estado del usuario.",
      status: sqlPendiente ? 503 : 500,
    };
  }

  return { ok: true, activo };
}
