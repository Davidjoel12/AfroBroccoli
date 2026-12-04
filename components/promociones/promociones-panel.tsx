"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { PillTabs } from "@/components/ui/pill-tabs";
import { useT } from "@/components/i18n/language-provider";
import type { Campana, ClientePromocion } from "@/lib/campanas";
import CampanasPanel from "./campanas-panel";
import CumpleanosEditor from "./cumpleanos-editor";

// ============================================================================
// Promociones: dos herramientas en una sola página
//
//  - Campañas: correo masivo para miembros o para todos los clientes.
//  - Cumpleaños: editor del mensaje que manda el cron el día del cumpleaños.
// ============================================================================

type Pestana = "promociones" | "cumpleanos";

export default function PromocionesPanel({
  clientes,
  campanas,
  setupError,
  hoy,
  mensajeCumpleanosEs,
  mensajeCumpleanosEn,
  setupCumpleanos,
  nombreEjemplo,
}: {
  clientes: ClientePromocion[];
  campanas: Campana[];
  setupError: string | null;
  hoy: string;
  mensajeCumpleanosEs: string;
  mensajeCumpleanosEn: string;
  setupCumpleanos: string | null;
  nombreEjemplo: string;
}) {
  const t = useT();
  const [pestana, setPestana] = useState<Pestana>("promociones");

  return (
    <div className="flex flex-col gap-5">
      <Card className="overflow-hidden p-0">
        <div className="bg-ink p-6 text-cream sm:p-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-mint">
            {t("Campañas y cumpleaños")}
          </p>
          <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">
            {t("Promociones")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-nav">
            {t(
              "Enviá promociones a tus miembros o a todos tus clientes, y personalizá el correo de cumpleaños."
            )}
          </p>
        </div>
      </Card>

      <PillTabs
        tabs={[
          { id: "promociones", label: t("Promociones") },
          { id: "cumpleanos", label: t("Cumpleaños") },
        ]}
        active={pestana}
        onChange={(id) => setPestana(id as Pestana)}
        className="flex-wrap"
      />

      {/*
        Mantenemos ambos paneles montados para no perder borradores al cambiar
        de pestaña. `hidden` los saca del layout y del foco.
      */}
      <div hidden={pestana !== "promociones"}>
        <CampanasPanel
          clientes={clientes}
          campanas={campanas}
          setupError={setupError}
          hoy={hoy}
        />
      </div>
      <div hidden={pestana !== "cumpleanos"}>
        <CumpleanosEditor
          mensajeEsInicial={mensajeCumpleanosEs}
          mensajeEnInicial={mensajeCumpleanosEn}
          setupError={setupCumpleanos}
          nombreEjemplo={nombreEjemplo}
        />
      </div>
    </div>
  );
}
