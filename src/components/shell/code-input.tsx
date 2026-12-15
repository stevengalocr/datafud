"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Seis casillas para el código de una app de autenticación. Es un solo `<input>` real (lo que
 * escribe, pega o autocompleta el teléfono con `one-time-code`) dibujado como seis casillas: cada
 * número que entra hace un pequeño salto y la casilla activa lleva el cursor. Al completar los 6,
 * llama a `onComplete` (el formulario se envía solo).
 */
export function CodeInput({
  id,
  name = "code",
  invalid,
  describedBy,
  disabled,
  resetKey,
  onComplete,
}: {
  id: string;
  name?: string;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  /** Cambia con cada error: borra lo escrito y devuelve el foco. */
  resetKey?: number;
  onComplete?: () => void;
}) {
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!resetKey) return;
    setValue("");
    ref.current?.focus();
  }, [resetKey]);

  return (
    <div className={cn("relative", invalid && "code-shake")} key={resetKey}>
      <input
        ref={ref}
        id={id}
        name={name}
        value={value}
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, "").slice(0, 6);
          setValue(next);
          if (next.length === 6) onComplete?.();
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        required
        autoFocus
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
      />
      <div aria-hidden="true" className="grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }, (_, i) => {
          const digit = value[i];
          const active = focused && (i === value.length || (i === 5 && value.length === 6));
          return (
            <span
              key={i}
              className={cn(
                "flex h-14 items-center justify-center rounded-lg border bg-white font-display text-2xl text-brand-950 shadow-panel-xs transition-[border-color,box-shadow] duration-150",
                invalid ? "border-rose-600" : active ? "border-brand-600 ring-2 ring-brand-500/30" : "border-stone-300",
              )}
            >
              {digit ? (
                <span key={`${i}-${digit}`} className="code-digit tabular-nums">
                  {digit}
                </span>
              ) : active ? (
                <span className="code-caret h-6 w-px bg-brand-700" />
              ) : null}
            </span>
          );
        })}
      </div>
    </div>
  );
}
