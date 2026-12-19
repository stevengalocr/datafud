"use client";

import { useEffect, useState, useTransition } from "react";
import { attendTableCall, updateOrderStatus } from "../actions";
import { SoundToggle, useAvisoSonoro, useBeepOnNew, useNewIds, useTitleCount } from "../aviso-sonoro";
import { CALL_LABEL, type TableCall } from "../_lib/table-calls";
import { readItemOptions } from "@/lib/modifiers";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/shell/empty-state";
import { PanelError } from "@/components/shell/panel-states";
import { formatMoney } from "@/lib/currency/format";
import { formatDate, formatTime, localDayKey } from "@/lib/dates";
import { ORDER_STATUS_COLOR, ORDER_STATUS_LABEL } from "@/lib/constants";
import type { OrderStatus } from "@/lib/supabase/types";
import { isActive, NEXT_ACTION, NEXT_STATUS, UNDO_UI_MS } from "../_lib/order-status";
import type { BoardSnapshot, OrderView } from "../_lib/orders";

/** El último cambio hecho desde este tablero, para poder deshacerlo un rato. */
type LastChange = { id: string; from: OrderStatus; to: OrderStatus };

export function OrderBoard({
  snapshot,
  errorRef,
  currency,
  readOnly = false,
  calls = [],
  tableOrdering = true,
}: {
  /** Mesas que llamaron al salonero o pidieron la cuenta, sin atender (1.16.0, D-073). null = no se pudieron cargar. */
  calls?: TableCall[] | null;
  /** Sin pedidos desde la mesa (plan Carta) tampoco hay llamados: el panel de llamados no sale. */
  tableOrdering?: boolean;
  /** Local suspendido o cancelado: las órdenes se ven, pero no se mueven (el servidor también lo rechaza). */
  readOnly?: boolean;
  /** null si la última carga falló. */
  snapshot: BoardSnapshot | null;
  /** Código de la falla en los registros del servidor. */
  errorRef: string | null;
  currency: string;
}) {
  // Lo último que cargó bien. Si un refresco falla, el tablero sigue a la vista (con aviso) y el
  // refresco automático sigue corriendo; la página de error solo sale si nunca cargó.
  const [lastGood, setLastGood] = useState<BoardSnapshot | null>(snapshot);
  if (snapshot && snapshot !== lastGood) setLastGood(snapshot);
  const board = snapshot ?? lastGood;

  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<LastChange | null>(null);
  const { confirm, dialog } = useConfirm();
  // Suena con una orden nueva o un llamado nuevo de una mesa (si la persona activó el sonido).
  const sound = useAvisoSonoro();
  // Llamados: si una carga falla, siguen los últimos que cargaron bien (como el tablero) y se avisa.
  const [lastCalls, setLastCalls] = useState<TableCall[]>(calls ?? []);
  if (calls && calls !== lastCalls) setLastCalls(calls);
  const shownCalls = calls ?? lastCalls;
  const activeIds = (snapshot ?? lastGood)?.active.map((o) => o.id) ?? [];
  useBeepOnNew([...activeIds, ...shownCalls.map((c) => `${c.tableId}@${c.at}`)], sound.enabled, sound.beep);
  const fresh = useNewIds(activeIds);
  const freshCalls = useNewIds(shownCalls.map((c) => `${c.tableId}@${c.at}`));
  useTitleCount(activeIds.length + shownCalls.length);

  // «Deshacer» dura un minuto: después la orden sigue su curso normal.
  useEffect(() => {
    if (!last) return;
    const id = window.setTimeout(() => setLast(null), UNDO_UI_MS);
    return () => window.clearTimeout(id);
  }, [last]);

  if (!board) {
    return (
      <PanelError
        error={Object.assign(new Error("tablero"), { digest: errorRef ?? undefined })}
        reset={() => {}}
      />
    );
  }
  const { active, closed, closedTotal } = board;
  const stale = !snapshot && (
    <p role="status" className="rounded-lg border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-900">
      No se pudo actualizar el tablero. Se muestra lo último que cargó; se vuelve a intentar solo en
      unos segundos.
    </p>
  );

  const callsPanel = tableOrdering ? (
    <TableCallsPanel
      calls={shownCalls}
      fresh={freshCalls}
      stale={calls === null}
      disabled={readOnly}
      onError={setError}
      soundToggle={<SoundToggle enabled={sound.enabled} onToggle={sound.toggle} />}
    />
  ) : null;

  if (active.length === 0 && closed.length === 0) {
    return (
      <div className="space-y-4">
        {stale}
        {callsPanel}
        <EmptyState icon="receipt" title="Todavía no hay órdenes">
          Cuando un cliente pida desde el QR de su mesa, la orden aparece acá. El tablero se actualiza
          solo cada 15 segundos.
        </EmptyState>
      </div>
    );
  }

  const change = (o: OrderView, to: OrderStatus, undo = false) => {
    setError(null);
    setBusyId(o.id);
    start(async () => {
      try {
        const res = await updateOrderStatus(o.id, o.status, to);
        if (!res.ok) setError(`${o.tableLabel}: ${res.error}`);
        else setLast(undo ? null : { id: o.id, from: o.status, to });
      } catch {
        setError("No se pudo cambiar el estado de la orden. Revisá la conexión y probá de nuevo.");
      } finally {
        setBusyId(null);
      }
    });
  };

  const askCancel = async (o: OrderView) => {
    const ok = await confirm({
      title: `¿Cancelar la orden de ${o.tableLabel}?`,
      description:
        "Pasa a «Cerradas hoy» y deja de contar como pendiente. Si el cliente ya estaba esperando, avisale.",
      confirmLabel: "Cancelar orden",
      cancelLabel: "Volver",
    });
    if (ok) change(o, "cancelled");
  };

  const today = localDayKey();
  const card = (o: OrderView) => (
    <OrderCard
      key={o.id}
      order={o}
      isNew={fresh.has(o.id)}
      currency={currency}
      today={today}
      busy={pending && busyId === o.id}
      disabled={pending || readOnly}
      // Solo el último cambio, y solo si la base todavía lo tiene como último (previous_status).
      undo={last && last.id === o.id && last.to === o.status && (o.previous_status ?? last.from) === last.from ? last.from : null}
      onNext={(to) => change(o, to)}
      onUndo={(to) => change(o, to, true)}
      onCancel={() => askCancel(o)}
    />
  );

  return (
    <div className="space-y-8">
      {stale}
      {callsPanel}
      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 [overflow-wrap:anywhere]">
          {error}
        </p>
      )}

      <section aria-labelledby="por-atender">
        <h2 id="por-atender" className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-600">
          Por atender <span className="font-normal tabular-nums">({active.length})</span>
        </h2>
        {active.length === 0 ? (
          <p className="rounded-lg border border-dashed border-stone-300 bg-cream-50 px-4 py-3 text-sm text-stone-600">
            Nada por atender ahora. Las órdenes nuevas aparecen acá, la más vieja primero.
          </p>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">{active.map(card)}</ul>
        )}
      </section>

      {closed.length > 0 && (
        <section aria-labelledby="cerradas-hoy">
          <h2 id="cerradas-hoy" className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-600">
            Cerradas hoy <span className="font-normal tabular-nums">({closedTotal})</span>
          </h2>
          {closedTotal > closed.length && (
            <p className="mb-3 text-sm text-stone-600">
              Se muestran las últimas {closed.length} de {closedTotal}. El total del día está en
              Resumen y en Reportes.
            </p>
          )}
          <ul className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">{closed.map(card)}</ul>
        </section>
      )}
      {dialog}
    </div>
  );
}

function OrderCard({
  order: o,
  isNew,
  currency,
  today,
  busy,
  disabled,
  undo,
  onNext,
  onUndo,
  onCancel,
}: {
  order: OrderView;
  /** Acaba de entrar: se resalta unos segundos. */
  isNew: boolean;
  currency: string;
  today: string;
  busy: boolean;
  disabled: boolean;
  /** Estado al que se puede volver, si esta orden fue la del último cambio. */
  undo: OrderStatus | null;
  onNext: (to: OrderStatus) => void;
  onUndo: (to: OrderStatus) => void;
  onCancel: () => void;
}) {
  const next = NEXT_STATUS[o.status];
  const money = (n: number) => formatMoney(n, o.currency_code ?? currency);
  const when =
    localDayKey(o.created_at) === today
      ? `Hoy, ${formatTime(o.created_at)}`
      : `${formatDate(o.created_at)}, ${formatTime(o.created_at)}`;
  const open = isActive(o.status);

  return (
    <li>
      <Card className={`flex h-full flex-col p-5 ${isNew ? "order-new" : ""}`} aria-busy={busy}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-xl leading-tight text-brand-950 [overflow-wrap:anywhere]">
              {o.tableLabel}
            </h3>
            <p className="mt-1 text-sm text-stone-700">
              <span className="font-semibold text-brand-950 tabular-nums">{money(Number(o.total))}</span>
              <span className="text-stone-600"> · {when}</span>
            </p>
            {Number(o.service_amount) > 0 && (
              <p className="text-xs text-stone-600">
                Incluye servicio de <span className="tabular-nums">{money(Number(o.service_amount))}</span>
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <span key={o.status} className="value-in">
              <Badge className={ORDER_STATUS_COLOR[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
            </span>
            {isNew && <Badge className="bg-accent-100 text-accent-900">Recién llegó</Badge>}
          </div>
        </div>

        <ul className="mt-4 space-y-1.5 text-sm">
          {o.items.map((it) => (
            <li key={it.id} className="flex justify-between gap-3">
              <span className="min-w-0 text-brand-950 [overflow-wrap:anywhere]">
                <span className="font-semibold tabular-nums">{it.quantity}×</span> {it.product_name_snapshot}
                {readItemOptions(it.options).length > 0 && (
                  <span className="block text-xs font-medium text-brand-800">
                    {readItemOptions(it.options).map((x) => x.option).join(" · ")}
                  </span>
                )}
                {it.note && <span className="block text-xs text-stone-600">{it.note}</span>}
              </span>
              <span className="shrink-0 text-stone-600 tabular-nums">{money(Number(it.line_total))}</span>
            </li>
          ))}
        </ul>

        {o.customer_note && (
          <p className="mt-3 rounded-lg bg-accent-50 px-3 py-2 text-sm text-accent-900 [overflow-wrap:anywhere]">
            <span className="font-semibold">Nota:</span> {o.customer_note}
          </p>
        )}

        {undo && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-cream-100 px-3 py-2 text-sm text-brand-900">
            <span className="min-w-0">
              Pasó de «{ORDER_STATUS_LABEL[undo]}» a «{ORDER_STATUS_LABEL[o.status]}».
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onUndo(undo)}
              disabled={disabled}
              aria-label={`Deshacer: volver a «${ORDER_STATUS_LABEL[undo]}»`}
            >
              Deshacer
            </Button>
          </div>
        )}

        {(next || open) && (
          <div className="mt-auto flex gap-2 pt-4">
            {next && (
              <Button className="flex-1" onClick={() => onNext(next)} disabled={disabled}>
                {busy ? "Guardando…" : NEXT_ACTION[o.status]}
              </Button>
            )}
            {open && (
              <Button variant="danger-soft" onClick={onCancel} disabled={disabled}>
                Cancelar
              </Button>
            )}
          </div>
        )}
      </Card>
    </li>
  );
}

/** Minutos desde un momento, para «hace 3 min». */
function minutesSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
}

// Mesas que llaman (D-073): arriba del tablero, la más vieja primero, con «Atendido». Junto va el
// botón del sonido, que avisa tanto las órdenes nuevas como los llamados.
function TableCallsPanel({
  calls,
  fresh,
  stale,
  disabled,
  onError,
  soundToggle,
}: {
  calls: TableCall[];
  /** Llamados que acaban de entrar (`mesa@hora`): se resaltan. */
  fresh: ReadonlySet<string>;
  /** La última carga de llamados falló: se muestran los anteriores. */
  stale: boolean;
  disabled: boolean;
  onError: (e: string | null) => void;
  soundToggle: React.ReactNode;
}) {
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const attend = (c: TableCall) => {
    onError(null);
    setBusy(c.tableId);
    start(async () => {
      try {
        const res = await attendTableCall(c.tableId, c.at);
        if (!res.ok) onError(`${c.label}: ${res.error}`);
      } catch {
        onError("No se pudo marcar el llamado. Revisá la conexión y probá de nuevo.");
      } finally {
        setBusy(null);
      }
    });
  };

  return (
    <section aria-labelledby="mesas-llaman" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="mesas-llaman" className="text-sm font-semibold uppercase tracking-wide text-stone-600">
          Mesas que llaman <span className="font-normal tabular-nums">({calls.length})</span>
        </h2>
        {soundToggle}
      </div>
      {stale && (
        <p role="status" className="rounded-lg border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-900">
          No se pudieron cargar los llamados de las mesas. Se muestran los últimos que cargaron; se vuelve a
          intentar solo en unos segundos.
        </p>
      )}
      {calls.length === 0 && !stale ? (
        <p className="rounded-lg border border-dashed border-stone-300 bg-cream-50 px-4 py-3 text-sm text-stone-600">
          Ninguna mesa está llamando. Cuando un cliente toque «Llamar al salonero» o «Pedir la cuenta»
          en la carta, aparece acá.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {calls.map((c) => {
            const mins = minutesSince(c.at, now);
            return (
              <li
                key={c.tableId}
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${fresh.has(`${c.tableId}@${c.at}`) ? "order-new" : ""} ${c.kind === "bill" ? "border-accent-300 bg-accent-50" : "border-brand-200 bg-brand-50"}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Icon name={c.kind === "bill" ? "receipt" : "bell"} size={22} className="shrink-0 text-brand-800" />
                  <div className="min-w-0">
                    <p className="font-display text-lg leading-tight text-brand-950 [overflow-wrap:anywhere]">{c.label}</p>
                    <p className="text-sm text-brand-900">
                      {CALL_LABEL[c.kind]} · {mins === 0 ? "recién" : `hace ${mins} min`}
                    </p>
                  </div>
                </div>
                <Button size="sm" onClick={() => attend(c)} disabled={disabled || pending}>
                  {pending && busy === c.tableId ? "Guardando…" : "Atendido"}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
