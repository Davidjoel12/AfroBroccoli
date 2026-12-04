import { redirect } from "next/navigation";
import AppNav from "@/components/nav/app-nav";
import { NotificacionesProvider } from "@/components/notifications/notificaciones-provider";
import { createClient } from "@/lib/supabase-server";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // El rol se resuelve en el servidor para que el nav salga completo en el
  // HTML inicial. Así Promociones se pre-renderiza y se prefetchea igual que
  // Home, Código QR y Configuración, en vez de aparecer después de hidratar.
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let esAdmin = false;

  if (user) {
    const { data: perfil } = await supabase
      .from("profiles")
      .select("role, activo")
      .eq("id", user.id)
      .single();

    let rol = perfil?.role;
    const activo = perfil?.activo;

    // Antes de correr el SQL de Equipo, profiles.activo todavía no existe.
    // Reintentamos sin esa columna para que el rol no se pierda.
    if (!perfil) {
      const { data: perfilBase } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      rol = perfilBase?.role;
    }

    esAdmin = rol === "admin";

    if (activo === false) {
      redirect("/auth/salir?deshabilitado=1");
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <NotificacionesProvider>
        <AppNav esAdmin={esAdmin} />
        <main className="flex-1 px-4 py-6 lg:px-8">{children}</main>
      </NotificacionesProvider>
    </div>
  );
}
