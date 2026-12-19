"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils/cn";

// Avisos cortos de los paneles (1.17): confirman que algo se guardó, se borró o cambió, estés donde
// estés de la página, y ofrecen «Deshacer» cuando se puede. Los errores de un formulario siguen
// junto al formulario: ahí es donde se arreglan.

export type Toast = {
  text: string;
  /** Acción del aviso (por ejemplo «Deshacer»). El aviso se cierra al tocarla. */
  action?: { label: string; run: () => void };
};
type Shown = Toast & { id: number };

const NORMAL_MS = 4000;
// Con una acción hay algo que leer y decidir: dura más.
const ACTION_MS = 8000;
const MAX = 3;

const ToastContext = createContext<(t: Toast) => void>(() => {});

/** `notify({ text: "Platillo guardado." })`. Fuera de los paneles no hace nada. */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Shown[]>([]);
  const nextId = useRef(0);
  const close = useCallback((id: number) => setList((l) => l.filter((t) => t.id !== id)), []);
  const notify = useCallback((t: Toast) => {
    const id = ++nextId.current;
    setList((l) => [...l.slice(1 - MAX), { ...t, id }]);
  }, []);

  // En pantalla completa (Cocina) solo se ve lo que está dentro de ese elemento: los avisos se mudan ahí.
  const [host, setHost] = useState<Element | null>(null);
  useEffect(() => {
    const onChange = () => setHost(document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const region = (
      /* La región existe siempre: un lector de pantalla solo anuncia lo que entra a una que ya estaba. */
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[55] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:px-6"
      >
        {list.map((t) => (
          <ToastRow key={t.id} toast={t} onClose={close} />
        ))}
      </div>
  );
  return (
    <ToastContext.Provider value={notify}>
      {children}
      {host ? createPortal(region, host) : region}
    </ToastContext.Provider>
  );
}

function ToastRow({ toast, onClose }: { toast: Shown; onClose: (id: number) => void }) {
  const [held, setHeld] = useState(false);
  const { id, action } = toast;
  // El tiempo no corre mientras la persona lo mira con el mouse o el teclado encima.
  useEffect(() => {
    if (held) return;
    const t = window.setTimeout(() => onClose(id), action ? ACTION_MS : NORMAL_MS);
    return () => window.clearTimeout(t);
  }, [held, id, action, onClose]);

  const button =
    "flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-[transform,background-color] duration-[160ms] ease-out-expo active:scale-[0.97] hov:bg-white/10";

  return (
    <div
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="toast-in pointer-events-auto flex min-h-12 w-full max-w-md items-center gap-3 rounded-xl bg-brand-900 py-1 pl-4 pr-1 text-sm font-medium text-cream-50 shadow-panel-lg sm:w-auto sm:min-w-72"
    >
      <Icon name="check" size={18} className="shrink-0 text-accent-300" />
      <span className="min-w-0 flex-1 py-2 [overflow-wrap:anywhere]">{toast.text}</span>
      {action && (
        <button
          type="button"
          onClick={() => {
            onClose(id);
            action.run();
          }}
          className={cn(button, "px-3 font-semibold text-accent-300")}
        >
          {action.label}
        </button>
      )}
      <button type="button" onClick={() => onClose(id)} aria-label="Cerrar aviso" className={cn(button, "w-11")}>
        <Icon name="x" size={16} />
      </button>
    </div>
  );
}
