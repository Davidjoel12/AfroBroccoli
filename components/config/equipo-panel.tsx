"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { useIdioma, useT } from "@/components/i18n/language-provider";
import type { UsuarioEquipo } from "@/lib/equipo";
import { cn } from "@/lib/utils";

type Pendiente = {
  usuario: UsuarioEquipo;
  siguienteActivo: boolean;
};

type RespuestaEquipo = {
  ok?: boolean;
  usuarios?: UsuarioEquipo[];
  setupError?: string | null;
  mensaje?: string;
};

type ResultadoCarga =
  | { ok: true; usuarios: UsuarioEquipo[]; setupError: string | null }
  | { ok: false; mensaje: string };

async function obtenerEquipo(): Promise<ResultadoCarga> {
  try {
    const respuesta = await fetch("/api/equipo", { cache: "no-store" });
    const datos = (await respuesta.json().catch(() => null)) as
      | RespuestaEquipo
      | null;

    if (!respuesta.ok || !datos?.ok) {
      return {
        ok: false,
        mensaje:
          datos?.mensaje ??
          "No se pudo cargar el equipo. Intentá de nuevo.",
      };
    }

    return {
      ok: true,
      usuarios: datos.usuarios ?? [],
      setupError: datos.setupError ?? null,
    };
  } catch (error) {
    console.error("[equipo:cargar]", error);
    return {
      ok: false,
      mensaje: "No se pudo conectar con el servidor. Intentá de nuevo.",
    };
  }
}

export default function EquipoPanel({
  usuarioActualId,
}: {
  usuarioActualId: string;
}) {
  const t = useT();
  const { idioma } = useIdioma();
  const [usuarios, setUsuarios] = useState<UsuarioEquipo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");
  const [setupError, setSetupError] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorAccion, setErrorAccion] = useState("");
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    let vigente = true;

    obtenerEquipo().then((resultado) => {
      if (!vigente) return;

      if (!resultado.ok) {
        setErrorCarga(t(resultado.mensaje));
        setCargando(false);
        return;
      }

      setUsuarios(resultado.usuarios);
      setSetupError(resultado.setupError);
      setErrorCarga("");
      setCargando(false);
    });

    return () => {
      vigente = false;
    };
  }, [recarga, t]);

  function reintentar() {
    setCargando(true);
    setErrorCarga("");
    setRecarga((valor) => valor + 1);
  }

  function abrirConfirmacion(usuario: UsuarioEquipo) {
    setAviso("");
    setErrorAccion("");
    setPendiente({ usuario, siguienteActivo: !usuario.activo });
  }

  function cerrarModal() {
    if (guardando) return;
    setPendiente(null);
    setErrorAccion("");
  }

  async function confirmar() {
    if (!pendiente || guardando) return;

    setGuardando(true);
    setErrorAccion("");

    try {
      const respuesta = await fetch("/api/equipo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: pendiente.usuario.id,
          activo: pendiente.siguienteActivo,
        }),
      });

      const datos = (await respuesta.json().catch(() => null)) as
        | RespuestaEquipo
        | null;

      if (!respuesta.ok || !datos?.ok) {
        setErrorAccion(
          t(
            datos?.mensaje ??
              "No se pudo cambiar el estado. Intentá de nuevo."
          )
        );
        return;
      }

      const { usuario, siguienteActivo } = pendiente;

      setUsuarios((prev) =>
        prev.map((item) =>
          item.id === usuario.id
            ? { ...item, activo: siguienteActivo }
            : item
        )
      );

      setAviso(
        siguienteActivo
          ? t("Usuario habilitado. Ya puede iniciar sesión.")
          : t("Usuario deshabilitado. Ya no puede iniciar sesión.")
      );
      setPendiente(null);
    } catch (error) {
      console.error("[equipo:estado]", error);
      setErrorAccion(
        t("No se pudo conectar con el servidor. Intentá de nuevo.")
      );
    } finally {
      setGuardando(false);
    }
  }

  function formatearFecha(fecha: string) {
    const valor = new Date(fecha);
    if (Number.isNaN(valor.getTime())) return "";

    return new Intl.DateTimeFormat(idioma === "en" ? "en-US" : "es-PA", {
      dateStyle: "medium",
    }).format(valor);
  }

  return (
    <>
      <Card className="p-6 sm:p-8">
        <h2 className="text-2xl font-semibold">{t("Equipo")}</h2>
        <p className="mt-1 text-base text-muted">{t("Usuarios del salón")}</p>
        <p className="mt-3 text-sm leading-6 text-muted">
          {t(
            "Deshabilitá a alguien del staff para que no pueda iniciar sesión. Su historial se conserva y podés habilitarlo de nuevo cuando quieras."
          )}
        </p>

        {aviso && (
          <p
            role="status"
            className="mt-5 rounded-lg bg-primary/15 px-4 py-3 text-sm font-medium text-ink"
          >
            {aviso}
          </p>
        )}

        {setupError && (
          <div className="mt-5 rounded-xl border border-danger/25 bg-danger/5 p-4 text-sm text-danger">
            <p className="font-semibold">
              {t("Falta correr el SQL de Equipo en Supabase.")}
            </p>
            <p className="mt-1 text-xs">
              {t("Mientras tanto, no se puede deshabilitar a nadie.")}
            </p>
            <details className="mt-2 text-xs">
              <summary className="cursor-pointer font-medium">
                {t("Detalle técnico")}
              </summary>
              <p className="mt-1 break-words opacity-80">{setupError}</p>
            </details>
          </div>
        )}

        {errorCarga && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-danger/25 bg-danger/5 p-4 text-sm text-danger"
          >
            <p className="font-semibold">{t("No se pudo cargar el equipo.")}</p>
            <p className="mt-1 text-xs">{errorCarga}</p>
            <Button
              variant="subtle"
              className="mt-3 h-9 px-4 text-sm"
              onClick={reintentar}
              disabled={cargando}
            >
              {t("Reintentar")}
            </Button>
          </div>
        )}

        {cargando ? (
          <p className="mt-6 text-sm text-muted">{t("Cargando equipo…")}</p>
        ) : (
          !errorCarga && (
            <>
              {usuarios.length === 0 ? (
                <p className="mt-6 rounded-xl border border-ink/10 bg-cream/40 p-4 text-sm text-muted">
                  {t("No hay usuarios para mostrar.")}
                </p>
              ) : (
                <ul className="mt-6 flex flex-col divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10">
                  {usuarios.map((usuario) => {
                    const esActual = usuario.id === usuarioActualId;
                    const puedeCambiar =
                      usuario.role === "staff" &&
                      !esActual &&
                      usuario.tieneUsuarioAuth;

                    return (
                      <li
                        key={usuario.id}
                        className="flex flex-col gap-3 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate font-semibold text-ink">
                              {usuario.nombre || t("Sin nombre")}
                            </p>
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                                usuario.role === "admin"
                                  ? "bg-ink/5 text-ink"
                                  : "bg-cream text-muted"
                              )}
                            >
                              {usuario.role === "admin"
                                ? t("Administrador")
                                : t("Staff")}
                            </span>
                            {esActual && (
                              <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
                                {t("Vos")}
                              </span>
                            )}
                          </div>

                          <p className="mt-1 truncate text-sm text-muted">
                            {usuario.email || t("Sin correo")}
                          </p>

                          {usuario.ultimoAcceso && (
                            <p className="mt-0.5 text-xs text-muted">
                              {t("Último acceso:")}{" "}
                              {formatearFecha(usuario.ultimoAcceso)}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-3">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                              usuario.activo
                                ? "bg-primary/15 text-ink"
                                : "bg-danger/10 text-danger"
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                usuario.activo ? "bg-primary" : "bg-danger"
                              )}
                            />
                            {usuario.activo ? t("Activo") : t("Deshabilitado")}
                          </span>

                          {usuario.role === "staff" &&
                            !usuario.tieneUsuarioAuth && (
                              <span className="text-xs font-medium text-muted">
                                {t("Sin acceso")}
                              </span>
                            )}

                          {puedeCambiar && (
                            <Button
                              variant={usuario.activo ? "subtle" : "primary"}
                              className={cn(
                                "h-9 px-4 text-sm",
                                usuario.activo &&
                                  "text-danger hover:bg-danger/5"
                              )}
                              onClick={() => abrirConfirmacion(usuario)}
                              disabled={Boolean(setupError)}
                            >
                              {usuario.activo
                                ? t("Deshabilitar")
                                : t("Habilitar")}
                            </Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )
        )}
      </Card>

      {pendiente && (
        <Modal
          titulo={
            pendiente.siguienteActivo
              ? t("Habilitar usuario")
              : t("Deshabilitar usuario")
          }
          subtitulo={
            pendiente.usuario.nombre ||
            pendiente.usuario.email ||
            undefined
          }
          onClose={cerrarModal}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="subtle"
                onClick={cerrarModal}
                disabled={guardando}
              >
                {t("Cancelar")}
              </Button>
              <Button
                variant={pendiente.siguienteActivo ? "primary" : "subtle"}
                className={cn(
                  !pendiente.siguienteActivo &&
                    "text-danger hover:bg-danger/5"
                )}
                onClick={() => void confirmar()}
                disabled={guardando}
              >
                {guardando
                  ? t("Guardando…")
                  : pendiente.siguienteActivo
                    ? t("Habilitar")
                    : t("Deshabilitar")}
              </Button>
            </div>
          }
        >
          <div className="flex flex-col gap-3 text-sm text-ink">
            <p>
              {pendiente.siguienteActivo
                ? t("Va a poder iniciar sesión de nuevo.")
                : t(
                    "No va a poder iniciar sesión hasta que lo habilites de nuevo."
                  )}
            </p>

            {errorAccion && (
              <p
                role="alert"
                className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger"
              >
                {errorAccion}
              </p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
