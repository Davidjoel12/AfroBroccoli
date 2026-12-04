import { claveDia } from "./fechas";

// ============================================================================
// Asistencia mensual de miembros
//
// La regla del salón es simple: una miembro "cumple" el mes si vino al menos
// una vez. No hay cupo de visitas ni una tarjeta aparte: todo se deriva del
// historial de `visitas`.
//
// `visitas.membresia` se guarda al escanear, así que una miembro con la cuota
// vencida puede tener visitas marcadas como regulares. Esas visitas también
// cuentan para la asistencia (la clienta vino), pero se avisan aparte.
// ============================================================================

export type EstadoAsistenciaMes =
  | "cumplio"
  | "no_cumplio"
  | "en_curso"
  | "parcial"
  | "sin_datos";

export type MesAsistencia = {
  /** Mes en formato "YYYY-MM". */
  clave: string;
  /** Días del mes en que vino, sin repetir y en orden. */
  dias: number[];
  /** true si alguna visita del mes se registró como regular. */
  vinoComoRegular: boolean;
  estado: EstadoAsistenciaMes;
};

export type AsistenciaMiembro = {
  /** Un elemento por mes visible, en orden cronológico. */
  meses: MesAsistencia[];
  /** Última visita registrada desde que es miembro (ISO). */
  ultimaVisita: string | null;
};

export type DatosAsistencia = {
  /** Meses visibles, en orden cronológico. */
  meses: string[];
  porMiembro: Record<string, AsistenciaMiembro>;
};

export type VisitaAsistencia = {
  created_at: string;
  membresia: boolean;
};

function claveCivil(fecha: string | null | undefined): string | null {
  if (!fecha) return null;
  // Las fechas civiles ("YYYY-MM-DD") se leen tal cual. Los timestamps pasan
  // por la zona del salón para que una visita de la noche no cambie de día.
  return fecha.includes("T") ? claveDia(fecha) : fecha.slice(0, 10);
}

/** Mes "YYYY-MM" de una fecha civil o un timestamp. */
export function mesDeFecha(fecha: string | null | undefined): string | null {
  return claveCivil(fecha)?.slice(0, 7) ?? null;
}

export function claveMesActual(hoy = claveDia()): string {
  return hoy.slice(0, 7);
}

/** Los últimos `cantidad` meses, en orden cronológico, terminando en `hoy`. */
export function mesesHasta(hoy: string, cantidad: number): string[] {
  const [anio, mes] = hoy.slice(0, 7).split("-").map(Number);
  return Array.from({ length: cantidad }, (_, i) => {
    const fecha = new Date(
      Date.UTC(anio, mes - 1 - (cantidad - 1 - i), 1)
    );
    return `${fecha.getUTCFullYear()}-${String(
      fecha.getUTCMonth() + 1
    ).padStart(2, "0")}`;
  });
}

/** true si la membresía arrancó después del día 1 de ese mes. */
export function esMesParcial(
  membresiaDesde: string | null | undefined,
  clave: string
): boolean {
  const fecha = claveCivil(membresiaDesde);
  if (!fecha) return false;
  return (
    fecha.slice(0, 7) === clave && Number(fecha.slice(8, 10)) > 1
  );
}

/**
 * Estado de un mes puntual:
 * - Antes de ser miembro: "sin_datos".
 * - Si vino al menos un día: "cumplio".
 * - Mes actual sin visitas: "en_curso" (todavía puede venir).
 * - Mes de alta sin visitas: "parcial" (no se cuenta como incumplimiento).
 * - Mes cerrado sin visitas: "no_cumplio".
 */
export function estadoAsistenciaMes({
  clave,
  hoy,
  membresiaDesde,
  dias,
}: {
  clave: string;
  hoy: string;
  membresiaDesde: string | null;
  dias: number;
}): EstadoAsistenciaMes {
  const mesAlta = mesDeFecha(membresiaDesde);
  if (mesAlta && clave < mesAlta) return "sin_datos";
  if (dias > 0) return "cumplio";
  if (clave === claveMesActual(hoy)) return "en_curso";
  if (esMesParcial(membresiaDesde, clave)) return "parcial";
  return "no_cumplio";
}

/**
 * Arma la asistencia de una miembro para los meses pedidos.
 * Las visitas anteriores a `membresia_desde` no cuentan: pudo haber venido
 * como cliente regular antes de inscribirse.
 */
export function calcularAsistenciaMiembro({
  visitas,
  membresiaDesde,
  hoy,
  meses,
}: {
  visitas: VisitaAsistencia[];
  membresiaDesde: string | null;
  hoy: string;
  meses: string[];
}): AsistenciaMiembro {
  const alta = claveCivil(membresiaDesde);
  const porMes = new Map<
    string,
    { dias: Set<number>; vinoComoRegular: boolean }
  >();
  let ultimaVisita: string | null = null;

  for (const visita of visitas) {
    const diaClave = visita.created_at.includes("T")
      ? claveDia(visita.created_at)
      : visita.created_at.slice(0, 10);
    if (alta && diaClave < alta) continue;

    const clave = diaClave.slice(0, 7);
    const dia = Number(diaClave.slice(8, 10));
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) continue;

    const actual =
      porMes.get(clave) ?? { dias: new Set<number>(), vinoComoRegular: false };
    actual.dias.add(dia);
    if (!visita.membresia) actual.vinoComoRegular = true;
    porMes.set(clave, actual);

    if (!ultimaVisita || visita.created_at > ultimaVisita) {
      ultimaVisita = visita.created_at;
    }
  }

  const resultado = meses.map((clave) => {
    const datos = porMes.get(clave);
    const dias = datos ? [...datos.dias].sort((a, b) => a - b) : [];
    return {
      clave,
      dias,
      vinoComoRegular: Boolean(datos?.vinoComoRegular),
      estado: estadoAsistenciaMes({
        clave,
        hoy,
        membresiaDesde,
        dias: dias.length,
      }),
    };
  });

  return { meses: resultado, ultimaVisita };
}

/** Cantidad de días del mes de `clave` ("YYYY-MM"). */
export function diasDelMes(clave: string): number {
  const [anio, mes] = clave.split("-").map(Number);
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

/** Día de la semana del primer día del mes (0 = lunes … 6 = domingo). */
export function primerDiaSemanaMes(clave: string): number {
  const [anio, mes] = clave.split("-").map(Number);
  const dia = new Date(Date.UTC(anio, mes - 1, 1)).getUTCDay();
  return (dia + 6) % 7;
}
