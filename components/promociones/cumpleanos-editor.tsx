"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Textarea } from "@/components/ui/input";
import { PillTabs } from "@/components/ui/pill-tabs";
import { useT } from "@/components/i18n/language-provider";
import { supabase } from "@/lib/supabase";
import {
  guardarConfigCumpleanos,
  MENSAJE_CUMPLEANOS_POR_DEFECTO,
  MENSAJE_CUMPLEANOS_POR_DEFECTO_EN,
} from "@/lib/cumpleanos";
import type { IdiomaCorreo } from "@/lib/idiomas";
import { textosCumpleanos } from "@/lib/premios";

// ============================================================================
// Editor del correo de cumpleaños
//
// El asunto, el título y el diseño son fijos, pero existen en español y en
// inglés. El cuerpo editable también tiene una versión por idioma. El cron
// diario elige el idioma según `clientes.pais`.
// ============================================================================

type Aviso = { tipo: "ok" | "error"; texto: string };

export default function CumpleanosEditor({
  mensajeEsInicial,
  mensajeEnInicial,
  setupError,
  nombreEjemplo,
}: {
  mensajeEsInicial: string;
  mensajeEnInicial: string;
  setupError: string | null;
  nombreEjemplo: string;
}) {
  const t = useT();
  const [idioma, setIdioma] = useState<IdiomaCorreo>("es");
  const [mensajeEs, setMensajeEs] = useState(mensajeEsInicial);
  const [mensajeEn, setMensajeEn] = useState(mensajeEnInicial);
  const [guardando, setGuardando] = useState(false);
  const [probando, setProbando] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  const esIngles = idioma === "en";
  const mensaje = esIngles ? mensajeEn : mensajeEs;
  const setMensaje = esIngles ? setMensajeEn : setMensajeEs;
  const mensajePorDefecto = esIngles
    ? MENSAJE_CUMPLEANOS_POR_DEFECTO_EN
    : MENSAJE_CUMPLEANOS_POR_DEFECTO;
  const mensajeVisible = mensaje.trim() || mensajePorDefecto;
  const textos = textosCumpleanos(idioma);
  const bloqueado = Boolean(setupError);

  function cambiarIdioma(id: string) {
    setIdioma(id as IdiomaCorreo);
    setAviso(null);
  }

  async function guardar() {
    setGuardando(true);
    setAviso(null);

    const ok = await guardarConfigCumpleanos(supabase, {
      es: mensajeEs,
      en: mensajeEn,
    });
    setGuardando(false);
    setAviso(
      ok
        ? { tipo: "ok", texto: t("Mensajes guardados.") }
        : {
            tipo: "error",
            texto: t("No se pudo guardar el mensaje. Intentá de nuevo."),
          }
    );
  }

  async function enviarPrueba() {
    setProbando(true);
    setAviso(null);

    try {
      const respuesta = await fetch("/api/cumpleanos/prueba", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensaje, idioma }),
      });

      const data = (await respuesta.json().catch(() => null)) as {
        ok?: boolean;
        mensaje?: string;
      } | null;

      if (!respuesta.ok || !data?.ok) {
        setAviso({
          tipo: "error",
          texto: data?.mensaje ?? t("No se pudo enviar la prueba."),
        });
        return;
      }

      setAviso({
        tipo: "ok",
        texto: t("Correo de prueba enviado a tu correo."),
      });
    } catch (err) {
      console.error("[cumpleanos:prueba]", err);
      setAviso({
        tipo: "error",
        texto: t("No se pudo conectar con el servidor. Intentá de nuevo."),
      });
    } finally {
      setProbando(false);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
      <Card className="p-5 sm:p-6">
        <h3 className="text-lg font-semibold text-ink">
          {t("Correo de cumpleaños")}
        </h3>
        <p className="mt-1 text-sm text-muted">
          {t(
            "El mensaje se manda automáticamente el día del cumpleaños de cada clienta."
          )}
        </p>

        <div className="mt-4 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
              {t("Idioma del correo")}
            </span>
            <PillTabs
              tabs={[
                { id: "es", label: "Español" },
                { id: "en", label: "English" },
              ]}
              active={idioma}
              onChange={cambiarIdioma}
            />
          </div>
          <p className="text-xs leading-5 text-muted">
            {t(
              "Se envía en inglés a clientes de países de habla inglesa y en español al resto."
            )}
          </p>
        </div>

        {setupError && (
          <div className="mt-4 rounded-xl border border-danger/25 bg-danger/5 p-4 text-sm text-danger">
            <p className="font-semibold">
              {t("Falta correr el SQL de Cumpleaños en Supabase.")}
            </p>
            <p className="mt-1 text-xs">
              {t("Mientras tanto, el envío automático usa el mensaje por defecto.")}
            </p>
            <details className="mt-2 text-xs">
              <summary className="cursor-pointer font-medium">
                {t("Detalle técnico")}
              </summary>
              <p className="mt-1 break-words opacity-80">{setupError}</p>
            </details>
          </div>
        )}

        {aviso && (
          <div
            role={aviso.tipo === "error" ? "alert" : "status"}
            className={
              aviso.tipo === "ok"
                ? "mt-4 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-ink"
                : "mt-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
            }
          >
            {aviso.texto}
          </div>
        )}

        <div className="mt-5 flex flex-col gap-4">
          <Field
            label={
              esIngles ? t("Mensaje en inglés") : t("Mensaje en español")
            }
            htmlFor="cumple-mensaje"
          >
            <Textarea
              id="cumple-mensaje"
              value={mensaje}
              onChange={(evento) => {
                setMensaje(evento.target.value);
                setAviso(null);
              }}
              rows={8}
              maxLength={4000}
              placeholder={mensajePorDefecto}
              disabled={bloqueado}
            />
          </Field>

          <p className="text-xs leading-5 text-muted">
            {t(
              "El asunto, el título y el diseño quedan fijos. Podés usar saltos de línea para separar párrafos."
            )}
          </p>
          <p className="text-xs leading-5 text-muted">
            {t(
              "El asunto, el título, el botón y el pie también se traducen según el idioma."
            )}
          </p>
          <p className="text-xs leading-5 text-muted">
            {t("Si lo dejás vacío, se usa el mensaje por defecto.")}
          </p>
          <p className="text-xs leading-5 text-muted">
            {t("Se guardan las versiones en español e inglés.")}
          </p>
          <p className="text-xs leading-5 text-muted">
            {t("La prueba se envía en el idioma seleccionado.")}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={guardar}
              disabled={guardando || bloqueado}
            >
              {guardando ? t("Guardando…") : t("Guardar mensajes")}
            </Button>
            <Button
              type="button"
              variant="subtle"
              onClick={enviarPrueba}
              disabled={probando || bloqueado}
            >
              {probando ? t("Enviando…") : t("Enviar prueba a mi correo")}
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-4 sm:p-5 xl:sticky xl:top-6">
        <h3 className="text-sm font-semibold text-ink">{t("Vista previa")}</h3>
        <p className="mt-0.5 text-xs text-muted">
          {t("Así lo va a ver la clienta")}
        </p>

        <div className="mt-4 overflow-hidden rounded-2xl border border-ink/15 bg-white shadow-sm">
          <div className="bg-ink px-5 py-6 text-center">
            <p className="font-script text-2xl text-cream">AfroBroccoli</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
              {textos.etiqueta}
            </p>
          </div>
          <div className="p-5 text-center">
            <h4 className="font-serif text-xl font-semibold leading-tight text-ink">
              {textos.titulo(nombreEjemplo)}
            </h4>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted">
              {mensajeVisible}
            </p>
            <div className="mt-4 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
                {textos.destacadoEtiqueta}
              </p>
              <p className="mt-1 font-serif text-lg text-ink">
                {textos.destacado}
              </p>
            </div>
            <p className="mt-3 text-sm text-muted">{textos.detalle}</p>
            <div className="mt-5">
              <span className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-ink">
                {textos.boton}
              </span>
            </div>
          </div>
          <div className="border-t border-ink/10 bg-cream/60 px-5 py-4 text-center text-[11px] leading-5 text-muted">
            {textos.pie}
          </div>
        </div>
      </Card>
    </div>
  );
}
