import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/utils/cn";

// Cuánto del plan está usando el local (platillos, categorías, mesas). Los topes los hace cumplir
// la base (`enforce_plan_limit()`); esto solo los muestra antes de chocar con ellos. Un recurso sin
// tope (Empresarial o local sin plan) no se dibuja.

export type PlanUsageItem = { label: string; used: number; max: number | null; icon: IconName };

export function PlanUsage({
  items,
  planLabel,
  planHref = "/dashboard/settings",
}: {
  items: PlanUsageItem[];
  planLabel: string | null;
  planHref?: string;
}) {
  const shown = items.filter((i): i is PlanUsageItem & { max: number } => typeof i.max === "number" && i.max > 0);
  if (shown.length === 0) return null;
  const full = shown.filter((i) => i.used >= i.max);

  return (
    <section
      aria-label={`Uso de tu plan${planLabel ? ` ${planLabel}` : ""}`}
      className="panel-stagger mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      {shown.map((i) => {
        const pct = Math.min(100, Math.round((i.used / i.max) * 100));
        const tone = i.used >= i.max ? "full" : pct >= 80 ? "near" : "ok";
        return (
          <div key={i.label} className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 font-semibold text-brand-950">
                <Icon name={i.icon} size={16} className="shrink-0 text-brand-700" />
                {i.label}
              </span>
              <span className="shrink-0 tabular-nums text-stone-700">
                <strong className="font-semibold text-brand-950">{i.used}</strong> de {i.max}
              </span>
            </div>
            <div
              role="meter"
              aria-label={`${i.label} usados`}
              aria-valuemin={0}
              aria-valuemax={i.max}
              aria-valuenow={Math.min(i.used, i.max)}
              className="mt-3 h-2 w-full overflow-hidden rounded-full bg-cream-200"
            >
              <div
                className={cn(
                  "plan-meter-fill h-full rounded-full",
                  tone === "ok" && "bg-brand-600",
                  tone === "near" && "bg-accent-500",
                  tone === "full" && "bg-rose-700",
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
      {full.length > 0 && (
        <p role="note" className="panel-notice flex items-start gap-2 text-sm text-brand-900 sm:col-span-2 lg:col-span-3">
          <Icon name="zap" size={16} className="mt-0.5 shrink-0 text-accent-700" />
          <span className="min-w-0">
            Llegaste al tope de {full.map((i) => i.label.toLowerCase()).join(" y ")} de tu plan
            {planLabel ? ` ${planLabel}` : ""}. Para sumar más, pasá a un plan con más espacio.{" "}
            <Link
              href={planHref}
              className="font-semibold text-brand-700 underline decoration-accent-400 decoration-2 underline-offset-4 hov:text-brand-900"
            >
              Ver tu plan
            </Link>
          </span>
        </p>
      )}
    </section>
  );
}
