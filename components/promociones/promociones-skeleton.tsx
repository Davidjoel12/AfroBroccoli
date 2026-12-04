import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto de Promociones: se usa al navegar mientras el servidor carga los datos.
export default function PromocionesSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true">
      <Skeleton className="h-40 rounded-card bg-ink/20" />

      <div className="flex gap-2">
        <Skeleton className="h-9 w-32 rounded-full bg-white/60" />
        <Skeleton className="h-9 w-32 rounded-full bg-white/60" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <Skeleton className="h-[560px] rounded-card bg-white/60" />
        <Skeleton className="h-[420px] rounded-card bg-white/60" />
      </div>
    </div>
  );
}
