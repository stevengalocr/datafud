"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

// Aviso sonoro del tablero y de la vista de cocina (1.16.0, D-074): suena cuando entra una orden
// o una mesa llama. Los navegadores no dejan sonar una página sin que la persona toque algo
// primero, así que se activa con un botón y la elección queda guardada en este navegador.
// El sonido se genera con Web Audio (dos tonos cortos): no hay archivos que cargar.

const KEY = "datafud:aviso-sonoro";

export function useAvisoSonoro() {
  const [enabled, setEnabled] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    try {
      setEnabled(window.localStorage.getItem(KEY) === "1");
    } catch {
      // Sin almacenamiento: arranca apagado.
    }
  }, []);

  // Al salir de la página se cierra el audio: cada visita a Órdenes o Cocina no deja uno abierto.
  useEffect(
    () => () => {
      void ctxRef.current?.close().catch(() => {});
      ctxRef.current = null;
    },
    []
  );

  const context = useCallback(() => {
    if (typeof window === "undefined") return null;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!ctxRef.current) ctxRef.current = new Ctor();
    return ctxRef.current;
  }, []);

  // Activado desde una visita anterior: el audio queda listo con el primer toque en la página.
  useEffect(() => {
    if (!enabled) return;
    const unlock = () => {
      const ctx = context();
      if (ctx?.state === "suspended") void ctx.resume();
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [enabled, context]);

  const beep = useCallback(() => {
    const ctx = context();
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();
    const t0 = ctx.currentTime;
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = t0 + i * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.17);
    });
  }, [context]);

  const toggle = useCallback(() => {
    const next = !enabled;
    setEnabled(next);
    try {
      window.localStorage.setItem(KEY, next ? "1" : "0");
    } catch {
      // Igual que arriba.
    }
    // El toque de la persona habilita el audio: se aprovecha para sonar una vez y que sepa cómo es.
    if (next) beep();
  }, [enabled, beep]);

  return { enabled, toggle, beep };
}

/** Suena cuando aparece un id que no estaba en la carga anterior (no en la primera carga). */
export function useBeepOnNew(ids: readonly string[], enabled: boolean, beep: () => void) {
  const seen = useRef<Set<string> | null>(null);
  const key = ids.join(",");
  useEffect(() => {
    const now = new Set(key ? key.split(",") : []);
    const before = seen.current;
    seen.current = now;
    if (!before || !enabled) return;
    for (const id of now) {
      if (!before.has(id)) {
        beep();
        return;
      }
    }
  }, [key, enabled, beep]);
}

const NEW_MS = 12_000;

/**
 * Los ids que entraron después de la primera carga, por unos segundos: el tablero y la cocina los
 * resaltan. Es el aviso visual que acompaña al sonido (y el único si está apagado).
 */
export function useNewIds(ids: readonly string[]): ReadonlySet<string> {
  const seen = useRef<Set<string> | null>(null);
  const timers = useRef<number[]>([]);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set());
  const key = ids.join(",");
  useEffect(() => {
    const now = key ? key.split(",") : [];
    const before = seen.current;
    // Se acumulan: una orden que vuelve al tablero por «Deshacer» no es nueva.
    seen.current = new Set([...(before ?? []), ...now]);
    if (!before) return;
    const added = now.filter((id) => !before.has(id));
    if (!added.length) return;
    setFresh((f) => new Set([...f, ...added]));
    timers.current.push(
      window.setTimeout(() => setFresh((f) => new Set([...f].filter((id) => !added.includes(id)))), NEW_MS)
    );
  }, [key]);
  useEffect(() => {
    const list = timers.current;
    return () => list.forEach((t) => window.clearTimeout(t));
  }, []);
  return fresh;
}

/** «(3) …» en la pestaña del navegador: se ve lo que espera aunque se esté en otra pestaña. */
export function useTitleCount(count: number) {
  useEffect(() => {
    const clean = () => document.title.replace(/^\(\d+\) /, "");
    document.title = count > 0 ? `(${count}) ${clean()}` : clean();
    return () => {
      document.title = clean();
    };
  }, [count]);
}

export function SoundToggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <Button type="button" size="sm" variant={enabled ? "secondary" : "soft"} onClick={onToggle} aria-pressed={enabled}>
      <Icon name={enabled ? "volume" : "volume-off"} size={16} />
      {enabled ? "Sonido activado" : "Activar sonido"}
    </Button>
  );
}
