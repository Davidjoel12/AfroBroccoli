"use client";

import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { SelectMenu } from "@/components/ui/select-menu";
import { useT } from "@/components/i18n/language-provider";
import { cn } from "@/lib/utils";
import {
  fechaCorta,
  partesMes,
  type EstadoMembresia,
  type MiembroMembresia,
} from "@/lib/miembros";
import {
  diasDelMes,
  primerDiaSemanaMes,
  type AsistenciaMiembro,
  type EstadoAsistenciaMes,
  type MesAsistencia,
} from "@/lib/asistencia";

// ============================================================================
// Asistencia de miembros
//
// La regla es una por mes: una miembro cumple si vino al menos una vez.
// Todo se calcula en el servidor a partir de `visitas`; acá solo se muestra.
// ============================================================================

type FiltroAsistencia =
  | "todos"
  | "cumplio"
  | "no_cumplio"
  | "parcial"
  | "pago_pendiente";

type FilaAsistencia = {
  miembro: MiembroMembresia;
  mes: MesAsistencia;
  anterior: MesAsistencia | null;
};

const ORDEN_ESTADO: Record<EstadoAsistenciaMes, number> = {
  no_cumplio: 0,
  en_curso: 1,
  parcial: 2,
  sin_datos: 3,
  cumplio: 4,
};

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function etiquetaMes(clave: string, t: (texto: string) => string): string {
  const partes = partesMes(`${clave}-01`);
  return `${t(partes.mes)} ${partes.anio}`;
}

function IconoBuscar() {
  return (
    <svg
      aria-hidden="true"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.2-3.2" />
    </svg>
  );
}

function EstadoAsistenciaBadge({
  estado,
  esMesActual,
}: {
  estado: EstadoAsistenciaMes;
  esMesActual: boolean;
}) {
  const t = useT();
  const estilos: Record<
    EstadoAsistenciaMes,
    { label: string; clase: string }
  > = {
    cumplio: {
      label: esMesActual ? "Ya vino" : "Cumplió",
      clase: "border-primary/30 bg-primary/15 text-ink",
    },
    no_cumplio: {
      label: "No cumplió",
      clase: "border-danger/30 bg-danger/10 text-danger",
    },
    en_curso: {
      label: "Aún no viene",
      clase: "border-pending/40 bg-pending/15 text-ink",
    },
    parcial: {
      label: "Parcial",
      clase: "border-ink/15 bg-ink/5 text-muted",
    },
    sin_datos: {
      label: "Sin datos",
      clase: "border-ink/10 bg-white text-muted",
    },
  };
  const actual = estilos[estado];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold",
        actual.clase
      )}
    >
      {t(actual.label)}
    </span>
  );
}

function EstadoPagoBadge({ estado }: { estado: EstadoMembresia }) {
  const t = useT();
  const estilos: Record<EstadoMembresia, { label: string; clase: string }> = {
    al_dia: {
      label: "Al día",
      clase: "border-primary/30 bg-primary/15 text-ink",
    },
    pendiente: {
      label: "Por vencer",
      clase: "border-pending/40 bg-pending/15 text-ink",
    },
    vencido: {
      label: "Vencido",
      clase: "border-danger/30 bg-danger/10 text-danger",
    },
    sin_periodo: {
      label: "Sin período",
      clase: "border-ink/15 bg-ink/5 text-muted",
    },
  };
  const actual = estilos[estado];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold",
        actual.clase
      )}
    >
      {t(actual.label)}
    </span>
  );
}

function Metrica({
  label,
  value,
  detalle,
}: {
  label: string;
  value: string | number;
  detalle: string;
}) {
  const t = useT();
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
        {t(label)}
      </p>
      <p className="mt-1 text-2xl font-semibold text-ink">{value}</p>
      <p className="mt-1 text-xs text-muted">{detalle}</p>
    </Card>
  );
}

function CalendarioMes({
  clave,
  dias,
}: {
  clave: string;
  dias: number[];
}) {
  const t = useT();
  const total = diasDelMes(clave);
  const offset = primerDiaSemanaMes(clave);
  const visitados = new Set(dias);
  const diasSemana = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

  return (
    <div className="mt-2 rounded-xl border border-ink/10 bg-white p-3">
      <div className="grid grid-cols-7 gap-1">
        {diasSemana.map((dia) => (
          <div
            key={dia}
            className="pb-1 text-center text-[10px] font-semibold uppercase tracking-wide text-muted"
          >
            {t(dia)}
          </div>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <div key={`vacio-${i}`} />
        ))}
        {Array.from({ length: total }, (_, i) => {
          const dia = i + 1;
          const vino = visitados.has(dia);
          return (
            <div
              key={dia}
              aria-label={`${dia} · ${vino ? t("Visitó") : t("Sin visita")}`}
              className={cn(
                "grid aspect-square place-items-center rounded-lg text-xs font-semibold",
                vino ? "bg-primary text-ink" : "bg-cream/60 text-muted"
              )}
            >
              {dia}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-4 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
          {t("Visitó")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-cream" />
          {t("Sin visita")}
        </span>
      </div>
    </div>
  );
}

function HistorialMeses({
  meses,
  hoy,
}: {
  meses: MesAsistencia[];
  hoy: string;
}) {
  const t = useT();
  const actual = hoy.slice(0, 7);
  const visibles = meses.filter((mes) => mes.estado !== "sin_datos");

  if (visibles.length === 0) {
    return (
      <p className="mt-2 rounded-lg bg-cream/60 px-4 py-3 text-sm text-muted">
        {t("Sin datos")}
      </p>
    );
  }

  return (
    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {[...visibles].reverse().map((mes) => {
        const partes = partesMes(`${mes.clave}-01`);
        return (
          <div
            key={mes.clave}
            className="flex flex-col gap-1 rounded-lg border border-ink/10 bg-cream/40 p-2"
          >
            <p className="text-[11px] font-semibold text-ink">
              {t(partes.mes)} {partes.anio}
            </p>
            <EstadoAsistenciaBadge
              estado={mes.estado}
              esMesActual={mes.clave === actual}
            />
          </div>
        );
      })}
    </div>
  );
}

function DetalleAsistenciaModal({
  miembro,
  datos,
  mes,
  hoy,
  onClose,
}: {
  miembro: MiembroMembresia;
  datos: AsistenciaMiembro;
  mes: MesAsistencia;
  hoy: string;
  onClose: () => void;
}) {
  const t = useT();
  const esMesActual = mes.clave === hoy.slice(0, 7);
  const partes = partesMes(`${mes.clave}-01`);
  const totalDias = mes.dias.length;

  return (
    <Modal
      titulo={miembro.nombre}
      subtitulo={`${miembro.codigo} · ${t("Asistencia")}`}
      onClose={onClose}
      ancho="max-w-2xl"
    >
      <div className="flex flex-col gap-5">
        <div className="rounded-xl bg-cream/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink">
                {t(partes.mes)} {partes.anio}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {totalDias}{" "}
                {totalDias === 1 ? t("día visitado") : t("días visitados")}
              </p>
            </div>
            <EstadoAsistenciaBadge
              estado={mes.estado}
              esMesActual={esMesActual}
            />
          </div>

          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">{t("Última visita")}</dt>
              <dd className="font-semibold text-ink">
                {datos.ultimaVisita ? fechaCorta(datos.ultimaVisita) : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("Pago actual")}</dt>
              <dd className="mt-0.5">
                <EstadoPagoBadge estado={miembro.estado} />
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("Miembro desde")}</dt>
              <dd className="font-semibold text-ink">
                {fechaCorta(miembro.membresiaDesde)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("Días visitados")}</dt>
              <dd className="font-semibold text-ink">{totalDias}</dd>
            </div>
          </dl>

          {mes.vinoComoRegular && (
            <p className="mt-3 rounded-lg bg-pending/10 px-3 py-2 text-xs font-medium text-ink">
              {t(
                "Alguna visita se registró como regular porque la membresía estaba vencida."
              )}
            </p>
          )}

          {mes.estado === "parcial" && (
            <p className="mt-2 text-xs text-muted">
              {t(
                "Se unió a la membresía este mes, por eso no se cuenta como incumplimiento."
              )}
            </p>
          )}

          {mes.estado === "sin_datos" && (
            <p className="mt-2 text-xs text-muted">
              {t("No era miembro en este mes.")}
            </p>
          )}
        </div>

        <div>
          <h3 className="text-sm font-semibold text-ink">
            {t("Calendario del mes")}
          </h3>
          <CalendarioMes clave={mes.clave} dias={mes.dias} />
        </div>

        <div>
          <h3 className="text-sm font-semibold text-ink">
            {t("Historial de asistencia")}
          </h3>
          <HistorialMeses meses={datos.meses} hoy={hoy} />
        </div>
      </div>
    </Modal>
  );
}

export default function MiembrosAsistencia({
  miembros,
  asistencia,
  meses,
  hoy,
  error,
}: {
  miembros: MiembroMembresia[];
  asistencia: Record<string, AsistenciaMiembro>;
  meses: string[];
  hoy: string;
  error: string | null;
}) {
  const t = useT();
  const mesActual = hoy.slice(0, 7);
  const [mes, setMes] = useState(mesActual);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<FiltroAsistencia>("todos");
  const [detalle, setDetalle] = useState<MiembroMembresia | null>(null);

  const esMesActual = mes === mesActual;
  const indiceMes = meses.indexOf(mes);
  const mesAnterior = indiceMes > 0 ? meses[indiceMes - 1] : null;

  const opcionesMes = useMemo(
    () =>
      [...meses]
        .reverse()
        .map((clave) => ({ value: clave, label: etiquetaMes(clave, t) })),
    [meses, t]
  );

  const filas = useMemo<FilaAsistencia[]>(
    () =>
      miembros.map((miembro) => {
        const datos = asistencia[miembro.id];
        const delMes =
          datos?.meses.find((item) => item.clave === mes) ??
          ({
            clave: mes,
            dias: [],
            vinoComoRegular: false,
            estado: "sin_datos",
          } satisfies MesAsistencia);
        const anterior = mesAnterior
          ? datos?.meses.find((item) => item.clave === mesAnterior) ?? null
          : null;
        return { miembro, mes: delMes, anterior };
      }),
    [miembros, asistencia, mes, mesAnterior]
  );

  const resumen = useMemo(() => {
    const evaluados = filas.filter(
      (fila) => fila.mes.estado !== "sin_datos"
    );
    const cumplieron = evaluados.filter(
      (fila) => fila.mes.estado === "cumplio"
    ).length;
    const noCumplieron = evaluados.filter(
      (fila) => fila.mes.estado === "no_cumplio"
    ).length;
    const enCurso = evaluados.filter(
      (fila) => fila.mes.estado === "en_curso"
    ).length;
    const parciales = evaluados.filter(
      (fila) => fila.mes.estado === "parcial"
    ).length;
    // Para el porcentaje no se cuentan los meses parciales (altas a mitad de
    // mes) ni, en meses cerrados, los que todavía no se evaluaron.
    const baseCumplimiento = evaluados.filter(
      (fila) =>
        fila.mes.estado === "cumplio" ||
        fila.mes.estado === "no_cumplio" ||
        (esMesActual && fila.mes.estado === "en_curso")
    );
    const porcentaje =
      baseCumplimiento.length > 0
        ? Math.round((cumplieron / baseCumplimiento.length) * 100)
        : 0;

    const paganYNoVienen = esMesActual
      ? evaluados.filter(
          (fila) =>
            fila.miembro.estado === "al_dia" &&
            (fila.mes.estado === "no_cumplio" ||
              fila.mes.estado === "en_curso")
        ).length
      : 0;
    const debenYVienen = esMesActual
      ? evaluados.filter(
          (fila) =>
            (fila.miembro.estado === "pendiente" ||
              fila.miembro.estado === "vencido") &&
            fila.mes.estado === "cumplio"
        ).length
      : 0;

    return {
      total: filas.length,
      evaluados: evaluados.length,
      cumplieron,
      noCumplieron,
      enCurso,
      parciales,
      baseCumplimiento: baseCumplimiento.length,
      porcentaje,
      paganYNoVienen,
      debenYVienen,
    };
  }, [filas, esMesActual]);

  const filtrados = useMemo(() => {
    const texto = normalizar(busqueda);

    return filas
      .filter((fila) => {
        if (texto) {
          const contenido = normalizar(
            `${fila.miembro.nombre} ${fila.miembro.codigo}`
          );
          if (!contenido.includes(texto)) return false;
        }

        switch (filtro) {
          case "cumplio":
            return fila.mes.estado === "cumplio";
          case "no_cumplio":
            return esMesActual
              ? fila.mes.estado === "en_curso"
              : fila.mes.estado === "no_cumplio";
          case "parcial":
            return fila.mes.estado === "parcial";
          case "pago_pendiente":
            return (
              fila.miembro.estado === "pendiente" ||
              fila.miembro.estado === "vencido"
            );
          default:
            return true;
        }
      })
      .sort((a, b) => {
        const diferencia =
          ORDEN_ESTADO[a.mes.estado] - ORDEN_ESTADO[b.mes.estado];
        if (diferencia !== 0) return diferencia;
        return a.miembro.nombre.localeCompare(b.miembro.nombre);
      });
  }, [filas, busqueda, filtro, esMesActual]);

  const filtros: Array<{ id: FiltroAsistencia; label: string }> = [
    { id: "todos", label: "Todos" },
    { id: "cumplio", label: esMesActual ? "Ya vinieron" : "Cumplieron" },
    {
      id: "no_cumplio",
      label: esMesActual ? "Aún no vienen" : "No cumplieron",
    },
    { id: "parcial", label: "Parciales" },
    { id: "pago_pendiente", label: "Pago pendiente" },
  ];

  const detalleActual = detalle ? asistencia[detalle.id] ?? null : null;
  const mesDetalle = detalleActual?.meses.find((item) => item.clave === mes);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-ink">
            {t("Asistencia de miembros")}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {t("Controlá quién vino al menos una vez en el mes.")}
          </p>
        </div>
        <SelectMenu
          label={t("Mes")}
          value={mes}
          options={opcionesMes}
          onChange={setMes}
          className="w-52"
        />
      </div>

      {error && (
        <div className="rounded-card border border-danger/30 bg-danger/10 p-4 text-sm">
          <p className="font-semibold text-ink">
            {t("No se pudo cargar el historial de visitas.")}
          </p>
          <p className="mt-1 text-muted">
            {t("Revisá la conexión e intentá de nuevo.")}
          </p>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-semibold text-ink">
              {t("Detalle técnico")}
            </summary>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-white/60 p-3 text-xs text-muted">
              {error}
            </pre>
          </details>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Metrica
          label="Miembros evaluados"
          value={resumen.evaluados}
          detalle={`${resumen.total} ${t("en total")}`}
        />
        <Metrica
          label={esMesActual ? "Ya vinieron" : "Cumplieron"}
          value={resumen.cumplieron}
          detalle={`${resumen.porcentaje}% ${t("del total")}`}
        />
        <Metrica
          label={esMesActual ? "Aún no vienen" : "No cumplieron"}
          value={esMesActual ? resumen.enCurso : resumen.noCumplieron}
          detalle={
            resumen.parciales > 0
              ? `${resumen.parciales} ${t("parciales")}`
              : `${resumen.evaluados - resumen.cumplieron} ${t("sin visita")}`
          }
        />
        <Metrica
          label="Cumplimiento"
          value={`${resumen.porcentaje}%`}
          detalle={`${resumen.cumplieron} ${t("de")} ${resumen.baseCumplimiento}`}
        />
      </div>

      {esMesActual &&
        (resumen.paganYNoVienen > 0 || resumen.debenYVienen > 0) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {resumen.paganYNoVienen > 0 && (
              <div className="rounded-card border border-pending/40 bg-pending/10 p-4">
                <p className="text-sm font-semibold text-ink">
                  {t("Pagan pero no vinieron este mes")}
                </p>
                <p className="mt-1 text-2xl font-semibold text-ink">
                  {resumen.paganYNoVienen}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {t("Están al día con la cuota, pero todavía no tienen visitas.")}
                </p>
              </div>
            )}
            {resumen.debenYVienen > 0 && (
              <div className="rounded-card border border-danger/30 bg-danger/10 p-4">
                <p className="text-sm font-semibold text-ink">
                  {t("Vinieron con pago pendiente")}
                </p>
                <p className="mt-1 text-2xl font-semibold text-ink">
                  {resumen.debenYVienen}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {t("Ya vinieron este mes, pero tienen cuota pendiente.")}
                </p>
              </div>
            )}
          </div>
        )}

      <Card className="p-4 sm:p-6">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative min-w-0 flex-1 lg:max-w-sm">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">
                <IconoBuscar />
              </span>
              <Input
                aria-label={t("Buscar por nombre o código")}
                placeholder={t("Nombre o código")}
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="pl-11"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {filtros.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={filtro === item.id}
                  onClick={() => setFiltro(item.id)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
                    filtro === item.id
                      ? "border-ink/20 bg-ink text-cream"
                      : "border-ink/15 bg-white text-muted hover:border-ink/30 hover:text-ink"
                  )}
                >
                  {t(item.label)}
                </button>
              ))}
            </div>
          </div>

          {miembros.length === 0 ||
          resumen.evaluados === 0 ||
          filtrados.length === 0 ? (
            <div className="rounded-xl bg-cream/60 px-5 py-8 text-center">
              <p className="font-semibold text-ink">
                {miembros.length === 0
                  ? t("Todavía no hay miembros.")
                  : resumen.evaluados === 0
                    ? t("No hay datos de asistencia para este mes.")
                    : t("Ningún miembro coincide con los filtros.")}
              </p>
              <p className="mt-1 text-sm text-muted">
                {miembros.length === 0
                  ? t("Marcá a una clienta como miembro desde Home para empezar.")
                  : resumen.evaluados === 0
                    ? t("Probá con otro mes.")
                    : t("Probá con otro nombre o limpiá los filtros.")}
              </p>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[880px] text-left text-sm">
                  <thead>
                    <tr className="border-t border-ink/15 text-[11px] uppercase tracking-wide text-muted">
                      <th className="py-3 pr-4">{t("Miembro")}</th>
                      <th className="py-3 pr-4">{t("Asistencia")}</th>
                      <th className="py-3 pr-4">{t("Días visitados")}</th>
                      <th className="py-3 pr-4">{t("Última visita")}</th>
                      <th className="py-3 pr-4">{t("Mes anterior")}</th>
                      <th className="py-3 pr-4">{t("Pago actual")}</th>
                      <th className="py-3 text-right">{t("Detalle")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink/10">
                    {filtrados.map((fila) => {
                      const ultima =
                        asistencia[fila.miembro.id]?.ultimaVisita ?? null;
                      return (
                        <tr
                          key={fila.miembro.id}
                          className="align-top hover:bg-cream/40"
                        >
                          <td className="py-4 pr-4">
                            <p className="font-semibold text-ink">
                              {fila.miembro.nombre}
                            </p>
                            <p className="mt-0.5 text-xs font-medium text-muted">
                              {fila.miembro.codigo}
                            </p>
                          </td>
                          <td className="py-4 pr-4">
                            <EstadoAsistenciaBadge
                              estado={fila.mes.estado}
                              esMesActual={esMesActual}
                            />
                            {fila.mes.vinoComoRegular && (
                              <p className="mt-1 text-[11px] font-medium text-pending">
                                {t("Vino como regular")}
                              </p>
                            )}
                          </td>
                          <td className="py-4 pr-4 font-medium text-ink">
                            {fila.mes.dias.length}
                            {fila.mes.dias.length > 0 && (
                              <span className="ml-1 text-xs font-normal text-muted">
                                {fila.mes.dias.length === 1
                                  ? t("día")
                                  : t("días")}
                              </span>
                            )}
                          </td>
                          <td className="py-4 pr-4 text-muted">
                            {ultima ? fechaCorta(ultima) : "—"}
                          </td>
                          <td className="py-4 pr-4">
                            {fila.anterior ? (
                              <EstadoAsistenciaBadge
                                estado={fila.anterior.estado}
                                esMesActual={false}
                              />
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                          <td className="py-4 pr-4">
                            <EstadoPagoBadge estado={fila.miembro.estado} />
                          </td>
                          <td className="py-4 text-right">
                            <button
                              type="button"
                              onClick={() => setDetalle(fila.miembro)}
                              className="inline-flex h-9 items-center rounded-full border border-ink/15 bg-white px-3 text-xs font-semibold text-muted transition-colors hover:bg-cream hover:text-ink"
                            >
                              {t("Ver detalle")}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-ink/10 md:hidden">
                {filtrados.map((fila) => {
                  const ultima =
                    asistencia[fila.miembro.id]?.ultimaVisita ?? null;
                  return (
                    <li
                      key={fila.miembro.id}
                      className="flex flex-col gap-3 py-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-ink">
                            {fila.miembro.nombre}
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-muted">
                            {fila.miembro.codigo}
                          </p>
                        </div>
                        <EstadoAsistenciaBadge
                          estado={fila.mes.estado}
                          esMesActual={esMesActual}
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-cream/60 p-3 text-xs">
                        <div>
                          <p className="text-muted">{t("Días visitados")}</p>
                          <p className="mt-0.5 font-semibold text-ink">
                            {fila.mes.dias.length}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted">{t("Última visita")}</p>
                          <p className="mt-0.5 font-semibold text-ink">
                            {ultima ? fechaCorta(ultima) : "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted">{t("Pago actual")}</p>
                          <p className="mt-1">
                            <EstadoPagoBadge
                              estado={fila.miembro.estado}
                            />
                          </p>
                        </div>
                      </div>

                      {fila.mes.vinoComoRegular && (
                        <p className="text-[11px] font-medium text-pending">
                          {t("Vino como regular")}
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={() => setDetalle(fila.miembro)}
                        className="inline-flex h-9 w-fit items-center rounded-full border border-ink/15 bg-white px-3 text-xs font-semibold text-muted"
                      >
                        {t("Ver detalle")}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </Card>

      {detalle && detalleActual && mesDetalle && (
        <DetalleAsistenciaModal
          miembro={detalle}
          datos={detalleActual}
          mes={mesDetalle}
          hoy={hoy}
          onClose={() => setDetalle(null)}
        />
      )}
    </div>
  );
}
