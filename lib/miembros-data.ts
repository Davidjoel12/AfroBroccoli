import type { SupabaseClient } from "@supabase/supabase-js";
import {
  calcularAsistenciaMiembro,
  mesesHasta,
  type DatosAsistencia,
  type VisitaAsistencia,
} from "./asistencia";
import { claveDia } from "./fechas";
import {
  calcularResumenMembresia,
  normalizarConfigMembresia,
  type ConfigMembresia,
  type MiembroMembresia,
  type PeriodoMembresia,
} from "./miembros";

// ============================================================================
// Lectura de datos de Miembros
//
// Vive fuera de la página para que el Server Component la resuelva antes de
// renderizar, igual que Perfil y Personalizar tarjeta. Las consultas siguen
// protegidas por RLS.
// ============================================================================

type ClienteFila = {
  id: string;
  codigo: string | null;
  nombre: string;
  email: string | null;
  telefono: string | null;
  membresia: boolean;
  membresia_desde: string | null;
  promociones_opt_out: boolean | null;
};

type PeriodoFila = {
  id: string;
  cliente_id: string;
  periodo: string;
  vence_el: string | null;
  monto: number | string | null;
  estado: string;
  pagado_at: string | null;
  nota: string | null;
  revisar: boolean | null;
  recordatorio_at: string | null;
  recordatorio_count: number | null;
};

export type DatosMiembros = {
  miembros: MiembroMembresia[];
  config: ConfigMembresia;
  hoy: string;
  setupError: string | null;
  asistencia: DatosAsistencia;
  asistenciaError: string | null;
};

/** Meses de historial que se cargan para la pantalla de Asistencia. */
const MESES_ASISTENCIA = 12;

type VisitaFila = VisitaAsistencia & { cliente_id: string | null };

function esEstadoCuota(valor: string): valor is PeriodoMembresia["estado"] {
  return valor === "pendiente" || valor === "pagado" || valor === "exento";
}

export async function cargarDatosMiembros(
  sb: SupabaseClient
): Promise<DatosMiembros> {
  let setupError = "";

  // La configuración no depende de las funciones SQL: la dejamos correr
  // mientras se preparan las cuotas del mes.
  const configPromise = sb
    .from("config")
    .select("membresia_monto, membresia_dia_cobro, membresia_dias_gracia")
    .eq("id", 1)
    .maybeSingle();

  const { error: errPreparar } = await sb.rpc("preparar_membresias_mes");
  if (errPreparar) {
    setupError = errPreparar.message;
    console.error("[miembros:preparar]", errPreparar.code, errPreparar.message);
  }

  const columnasCompletas =
    "id, codigo, nombre, email, telefono, membresia, membresia_desde, promociones_opt_out";
  const columnasBase =
    "id, codigo, nombre, email, telefono, membresia, created_at";

  // Los clientes se leen después de preparar las cuotas, pero en paralelo con
  // el marcado de cuotas viejas para revisar.
  const clientesPromise = sb
    .from("clientes")
    .select(columnasCompletas)
    .eq("membresia", true)
    .order("nombre");

  const { error: errRevisar } = await sb.rpc("marcar_membresias_revisar");
  if (errRevisar) {
    if (!setupError) setupError = errRevisar.message;
    console.error("[miembros:revisar]", errRevisar.code, errRevisar.message);
  }

  const [
    { data: configData, error: errConfig },
    { data: clientesData, error: errClientes },
  ] = await Promise.all([configPromise, clientesPromise]);

  if (errConfig && !setupError) setupError = errConfig.message;

  const config = normalizarConfigMembresia(configData);

  let filasClientes = (clientesData ?? []) as ClienteFila[];

  if (errClientes) {
    console.error("[miembros:clientes]", errClientes.code, errClientes.message);
    if (!setupError) setupError = errClientes.message;

    // Si falta el SQL nuevo, igual mostramos la lista de miembros para que el
    // admin sepa a quién tiene que configurar. Sin cuotas no se puede cobrar.
    const { data: baseData } = await sb
      .from("clientes")
      .select(columnasBase)
      .eq("membresia", true)
      .order("nombre");

    filasClientes = ((
      baseData ?? []
    ) as Array<Omit<ClienteFila, "membresia_desde" | "promociones_opt_out">>).map(
      (cliente) => ({
        ...cliente,
        membresia_desde: null,
        promociones_opt_out: false,
      })
    );
  }

  const ids = filasClientes.map((cliente) => cliente.id);
  let filasPeriodos: PeriodoFila[] = [];

  if (ids.length > 0) {
    const { data: periodosData, error: errPeriodos } = await sb
      .from("membresias_periodos")
      .select(
        "id, cliente_id, periodo, vence_el, monto, estado, pagado_at, nota, revisar, recordatorio_at, recordatorio_count"
      )
      .in("cliente_id", ids)
      .order("periodo", { ascending: false });

    if (errPeriodos) {
      console.error("[miembros:periodos]", errPeriodos.code, errPeriodos.message);
      if (!setupError) setupError = errPeriodos.message;
    } else {
      filasPeriodos = (periodosData ?? []) as PeriodoFila[];
    }
  }

  const periodosPorCliente = new Map<string, PeriodoMembresia[]>();

  for (const fila of filasPeriodos) {
    if (!esEstadoCuota(fila.estado)) continue;

    const periodo: PeriodoMembresia = {
      id: fila.id,
      clienteId: fila.cliente_id,
      periodo: fila.periodo,
      venceEl: fila.vence_el,
      monto: Number(fila.monto) || 0,
      estado: fila.estado,
      pagadoAt: fila.pagado_at,
      nota: fila.nota,
      revisar: Boolean(fila.revisar),
      recordatorioAt: fila.recordatorio_at,
      recordatorioCount: Number(fila.recordatorio_count) || 0,
    };

    const lista = periodosPorCliente.get(fila.cliente_id) ?? [];
    lista.push(periodo);
    periodosPorCliente.set(fila.cliente_id, lista);
  }

  const hoy = claveDia();

  const miembros: MiembroMembresia[] = filasClientes.map((cliente) => {
    const periodos = periodosPorCliente.get(cliente.id) ?? [];
    const resumen = calcularResumenMembresia(
      periodos,
      hoy,
      config.diasGracia
    );

    return {
      id: cliente.id,
      codigo: cliente.codigo ?? "",
      nombre: cliente.nombre,
      correo: (cliente.email ?? "").trim(),
      telefono: (cliente.telefono ?? "").replace(/[^\d]/g, ""),
      telefonoFormato: cliente.telefono ?? "",
      membresiaDesde: cliente.membresia_desde,
      promocionesOptOut: Boolean(cliente.promociones_opt_out),
      periodos,
      ...resumen,
    };
  });

  // --------------------------------------------------------------------------
  // Asistencia: se derivan los últimos 12 meses del historial de visitas.
  // Se pide solo lo necesario y acotado por fecha para no traer todo el
  // histórico del salón en cada carga de Miembros.
  // --------------------------------------------------------------------------
  const meses = mesesHasta(hoy, MESES_ASISTENCIA);
  const porMiembro: DatosAsistencia["porMiembro"] = {};
  let asistenciaError: string | null = null;

  if (miembros.length > 0) {
    // Panama es UTC-5 todo el año. Así el corte cae a medianoche local y no
    // se cuela la noche del mes anterior.
    const desde = new Date(
      `${meses[0]}-01T00:00:00-05:00`
    ).toISOString();
    const ids = miembros.map((miembro) => miembro.id);
    const PAGINA = 1000;
    const filasVisitas: VisitaFila[] = [];
    let errVisitas: { code?: string; message: string } | null = null;

    // Supabase corta las respuestas en 1000 filas por defecto. Para que un
    // salón con muchas visitas no pierda asistencia, se pagina hasta terminar.
    for (let inicio = 0; ; inicio += PAGINA) {
      const { data: pagina, error } = await sb
        .from("visitas")
        .select("id, cliente_id, created_at, membresia")
        .in("cliente_id", ids)
        .gte("created_at", desde)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(inicio, inicio + PAGINA - 1);

      if (error) {
        errVisitas = error;
        break;
      }

      const filas = (pagina ?? []) as VisitaFila[];
      filasVisitas.push(...filas);
      if (filas.length < PAGINA) break;
    }

    if (errVisitas) {
      console.error(
        "[miembros:visitas]",
        errVisitas.code,
        errVisitas.message
      );
      asistenciaError = errVisitas.message;
    } else {
      const porCliente = new Map<string, VisitaAsistencia[]>();

      for (const fila of filasVisitas) {
        if (!fila.cliente_id) continue;
        const lista = porCliente.get(fila.cliente_id) ?? [];
        lista.push({
          created_at: fila.created_at,
          membresia: Boolean(fila.membresia),
        });
        porCliente.set(fila.cliente_id, lista);
      }

      for (const miembro of miembros) {
        porMiembro[miembro.id] = calcularAsistenciaMiembro({
          visitas: porCliente.get(miembro.id) ?? [],
          membresiaDesde: miembro.membresiaDesde,
          hoy,
          meses,
        });
      }
    }
  }

  // Si la consulta falló, no inventamos asistencias: la UI muestra el error y
  // el estado vacío. Si salió bien, completamos a quienes no tuvieron filas.
  if (!asistenciaError) {
    for (const miembro of miembros) {
      if (!porMiembro[miembro.id]) {
        porMiembro[miembro.id] = calcularAsistenciaMiembro({
          visitas: [],
          membresiaDesde: miembro.membresiaDesde,
          hoy,
          meses,
        });
      }
    }
  }

  return {
    miembros,
    config,
    hoy,
    setupError: setupError || null,
    asistencia: { meses, porMiembro },
    asistenciaError,
  };
}
