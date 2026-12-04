import { redirect } from "next/navigation";
import MiembrosPanel from "@/components/config/miembros-panel";
import { devDelay } from "@/lib/dev-delay";
import { cargarDatosMiembros } from "@/lib/miembros-data";
import { createClient } from "@/lib/supabase-server";

// Página renderizada en el servidor: el HTML sale con los datos ya cargados,
// igual que Perfil y Personalizar tarjeta. Después de un pago o un cambio, el
// panel llama a router.refresh() y esta página vuelve a consultar Supabase.
export default async function MiembrosPage() {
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

  const datos = await cargarDatosMiembros(supabase);

  return <MiembrosPanel {...datos} />;
}
