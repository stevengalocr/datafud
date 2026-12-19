"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { updateOrderStatus } from "../actions";
import { SoundToggle, useAvisoSonoro, useBeepOnNew, useNewIds, useTitleCount } from "../aviso-sonoro";
import type { OrderView } from "../_lib/orders";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/shell/empty-state";
import { PanelError } from "@/components/shell/panel-states";
import { ORDER_STATUS_LABEL } from "@/lib/constants";
import { formatTime } from "@/lib/dates";
import { readItemOptions } from "@/lib/modifiers";
import type { OrderStatus } from "@/lib/supabase/types";

// Minutos de espera a partir de los que la tarjeta avisa: ámbar y después rojo.
const WAIT_WARN = 10;
const WAIT_LATE = 20;

/**
 * Tablero de cocina (D-074): dos columnas (Nuevas, En preparación), tarjetas grandes para leer de
 * lejos, minutos de espera, opciones y notas a la vista, un botón por tarjeta, pantalla completa y
 * sonido al entrar una orden (lo activa la persona). Si una carga falla, sigue lo último bueno.
 */
export function KitchenBoard({
  orders,
  errorRef,
  readOnly,
}: {
  orders: OrderView[] | null;
  errorRef: string | null;
  readOnly: boolean;
}) {
  const [lastGood, setLastGood] = useState<OrderView[] | null>(orders);
  if (orders && orders !== lastGood) setLastGood(orders);
  const list = orders ?? lastGood;

  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [full, setFull] = useState(false);
  // Se sabe recién en el navegador (en el servidor no hay document): evita un desajuste al hidratar.
  const [canFullscreen, setCanFullscreen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const sound = useAvisoSonoro();
  useBeepOnNew(list?.filter((o) => o.status === "pending").map((o) => o.id) ?? [], sound.enabled, sound.beep);
  const fresh = useNewIds(list?.map((o) => o.id) ?? []);
  useTitleCount(list?.length ?? 0);
  const notify = useToast();

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    setCanFullscreen(!!document.fullscreenEnabled);
    const onFs = () => setFull(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, []);

  if (!list) {
    return <PanelError error={Object.assign(new Error("cocina"), { digest: errorRef ?? undefined })} reset={() => {}} />;
  }

  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await rootRef.current?.requestFullscreen();
    } catch {
      // Sin pantalla completa (iPhone, o el navegador no lo permite): la vista sigue igual.
    }
  };

  // Un toque de más en la cocina se arregla ahí mismo: el aviso trae «Deshacer» (una vez, y la base
  // cierra la ventana igual que en Órdenes).
  const move = (o: OrderView, from: OrderStatus, to: OrderStatus, undo = false) => {
    setError(null);
    setBusyId(o.id);
    start(async () => {
      try {
        const res = await updateOrderStatus(o.id, from, to);
        if (!res.ok) setError(`${o.tableLabel}: ${res.error}`);
        else
          notify({
            text: `${o.tableLabel}: «${ORDER_STATUS_LABEL[to]}»`,
            action: undo ? undefined : { label: "Deshacer", run: () => move(o, to, from, true) },
          });
      } catch {
        setError("No se pudo cambiar la orden. Revisá la conexión y probá de nuevo.");
      } finally {
        setBusyId(null);
      }
    });
  };

  const nuevas = list.filter((o) => o.status === "pending");
  const enCurso = list.filter((o) => o.status === "preparing");

  const column = (title: string, items: OrderView[], to: OrderStatus, action: string, empty: string) => (
    <section aria-label={title} className="min-w-0">
      <h2 className="mb-3 flex items-baseline gap-2 font-display text-2xl text-brand-950">
        {title} <span className="font-sans text-base font-semibold tabular-nums text-stone-600">({items.length})</span>
      </h2>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-stone-300 bg-cream-50 px-4 py-6 text-center text-stone-600">{empty}</p>
      ) : (
        <ul className="space-y-4">
          {items.map((o) => {
            const mins = Math.max(0, Math.floor((now - new Date(o.created_at).getTime()) / 60_000));
            const tone =
              mins >= WAIT_LATE ? "border-rose-300 bg-rose-50" : mins >= WAIT_WARN ? "border-accent-300 bg-accent-50" : "border-stone-200 bg-white";
            const busy = pending && busyId === o.id;
            return (
              <li key={o.id} className={`rounded-2xl border-2 p-5 shadow-sm ${tone} ${fresh.has(o.id) ? "order-new" : ""}`} aria-busy={busy}>
                <div className="flex items-start justify-between gap-3">
                  <p className="font-display text-3xl leading-none text-brand-950 [overflow-wrap:anywhere]">{o.tableLabel}</p>
                  <p className="shrink-0 text-right text-sm text-stone-700">
                    <span className={`block text-lg font-bold tabular-nums ${mins >= WAIT_LATE ? "text-rose-800" : "text-brand-950"}`}>
                      {mins} min
                    </span>
                    {formatTime(o.created_at)}
                  </p>
                </div>
                <ul className="mt-4 space-y-3">
                  {o.items.map((it) => {
                    const opts = readItemOptions(it.options);
                    return (
                      <li key={it.id} className="text-lg leading-snug text-brand-950">
                        <span className="font-bold tabular-nums">{it.quantity}×</span> {it.product_name_snapshot}
                        {opts.length > 0 && (
                          <span className="mt-0.5 block text-base font-semibold text-brand-700">
                            {opts.map((x) => x.option).join(" · ")}
                          </span>
                        )}
                        {it.note && <span className="mt-0.5 block text-base italic text-stone-700">«{it.note}»</span>}
                      </li>
                    );
                  })}
                </ul>
                {o.customer_note && (
                  <p className="mt-4 rounded-lg bg-accent-100 px-3 py-2 text-base text-accent-900 [overflow-wrap:anywhere]">
                    <span className="font-bold">Nota:</span> {o.customer_note}
                  </p>
                )}
                <Button className="mt-5 h-14 w-full text-base" onClick={() => move(o, o.status, to)} disabled={pending || readOnly}>
                  {busy ? "Guardando…" : action}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  return (
    <div ref={rootRef} className={full ? "h-full overflow-y-auto bg-cream-50 p-6" : ""}>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SoundToggle enabled={sound.enabled} onToggle={sound.toggle} />
        {canFullscreen && (
          <Button type="button" size="sm" variant="soft" onClick={toggleFull}>
            <Icon name={full ? "minimize" : "maximize"} size={16} />
            {full ? "Salir de pantalla completa" : "Pantalla completa"}
          </Button>
        )}
      </div>
      {!orders && (
        <p role="status" className="mb-4 rounded-lg border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-900">
          No se pudo actualizar. Se muestra lo último que cargó; se vuelve a intentar solo en unos segundos.
        </p>
      )}
      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 [overflow-wrap:anywhere]">
          {error}
        </p>
      )}
      {list.length === 0 ? (
        <EmptyState icon="utensils" title="Nada por preparar">
          Cuando un cliente pida desde el QR de su mesa, la orden aparece acá. La vista se actualiza sola
          cada 15 segundos.
        </EmptyState>
      ) : (
        <div className="grid gap-8 lg:grid-cols-2">
          {column("Nuevas", nuevas, "preparing", "Empezar a preparar", "Ninguna orden nueva.")}
          {column("En preparación", enCurso, "ready", "Marcar lista", "Nada en preparación.")}
        </div>
      )}
    </div>
  );
}
