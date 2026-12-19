import Link from "next/link";
import { Card } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils/cn";

export type SetupProgress = { logo: boolean; menu: boolean; tables: boolean; firstOrder: boolean };

/**
 * Guía de arranque del Resumen (1.17): los pasos de un local nuevo, en orden, con lo que ya está
 * hecho según los datos (nada se marca a mano). Solo el primer paso pendiente lleva botón. Sale de
 * la página cuando el local ya opera: tiene carta, mesas y, si su plan recibe pedidos, la primera
 * orden (el logo cuenta como paso, pero no la deja pegada).
 */
export function SetupGuide({ progress: p, ordering }: { progress: SetupProgress; ordering: boolean }) {
  if (p.menu && p.tables && (p.firstOrder || !ordering)) return null;

  const steps = [
    {
      done: p.menu,
      title: "Cargá tu carta",
      text: "Las categorías primero y después los platillos, con precio y foto.",
      href: "/dashboard/menu",
      cta: "Ir a Menú",
    },
    {
      done: p.logo,
      title: "Poné tu logo y tus colores",
      text: "Así la carta se ve como tu local.",
      href: "/dashboard/settings",
      cta: "Ir a Configuración",
    },
    {
      done: p.tables,
      title: "Agregá tus mesas",
      text: ordering
        ? "Cada mesa recibe su propio QR."
        : "Cada mesa recibe su propio QR: imprimilo y ponelo a la vista.",
      href: "/dashboard/tables",
      cta: "Ir a Mesas y QR",
    },
    ...(ordering
      ? [
          {
            done: p.firstOrder,
            title: "Imprimí los QR y hacé una orden de prueba",
            text: "Escaneá uno con tu teléfono, pedí algo y mirá cómo entra en Órdenes.",
            href: "/dashboard/tables",
            cta: "Imprimir los QR",
          },
        ]
      : []),
  ];
  const done = steps.filter((s) => s.done).length;
  const current = steps.findIndex((s) => !s.done);

  return (
    <Card className="mb-6 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-xl text-brand-900">Dejá tu local listo</h2>
        <p className="text-sm text-stone-600 tabular-nums">
          {done} de {steps.length} pasos
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="Avance de la guía"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
        className="mt-3 h-2 overflow-hidden rounded-full bg-cream-200"
      >
        <div className="plan-meter-fill h-full rounded-full bg-brand-600" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="mt-5 space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} aria-current={i === current ? "step" : undefined} className="flex gap-3">
            <span
              className={cn(
                "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
                s.done
                  ? "bg-brand-600 text-cream-50"
                  : i === current
                    ? "bg-accent-100 text-accent-900 ring-2 ring-accent-500"
                    : "bg-cream-200 text-stone-700"
              )}
            >
              {s.done ? <Icon name="check" size={16} /> : i + 1}
            </span>
            <div className="min-w-0">
              <p className={cn("font-semibold", s.done ? "text-stone-600" : "text-brand-950")}>
                {s.title}
                {s.done && <span className="sr-only"> (listo)</span>}
              </p>
              {!s.done && <p className="mt-0.5 text-sm text-stone-600">{s.text}</p>}
              {i === current && (
                <Link href={s.href} className={cn(buttonClasses("primary", "md"), "mt-3")}>
                  {s.cta}
                  <Icon name="arrow-right" size={16} />
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
