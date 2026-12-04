import { redirect } from "next/navigation";
import PromocionesPanel from "@/components/promociones/promociones-panel";
import { devDelay } from "@/lib/dev-delay";
import { cargarDatosPromociones } from "@/lib/campanas-data";
import { leerConfigCumpleanos } from "@/lib/cumpleanos";
import { createClient } from "@/lib/supabase-server";

// Página renderizada en el servidor: el HTML sale con los datos ya cargados,
// igual que Perfil y Personalizar tarjeta. Después de enviar una campaña, el
// panel llama a router.refresh() y esta página vuelve a consultar Supabase.
export default async function PromocionesPage() {
  await devDelay();

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: perfil } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (perfil?.role !== "admin") redirect("/");

  const [datos, cumpleanos] = await Promise.all([
    cargarDatosPromociones(supabase),
    leerConfigCumpleanos(supabase),
  ]);

  const nombreEjemplo = datos.clientes[0]?.nombre ?? "Swanny";

  return (
    <PromocionesPanel
      {...datos}
      mensajeCumpleanosEs={cumpleanos.mensajeEs}
      mensajeCumpleanosEn={cumpleanos.mensajeEn}
      setupCumpleanos={cumpleanos.setupError}
      nombreEjemplo={nombreEjemplo}
    />
  );
}
