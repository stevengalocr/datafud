"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { AuthError, AuthFrame } from "@/components/shell/auth-frame";
import { CodeInput } from "@/components/shell/code-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { logoutAction, verifySecondFactor, type CodeState } from "../actions";

export function CodeForm({ redirectTo }: { redirectTo: string }) {
  const [state, formAction, pending] = useActionState<CodeState, FormData>(verifySecondFactor, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const busy = useRef(false);
  const [errorKey, setErrorKey] = useState(0);
  const errorId = "codigo-error";

  useEffect(() => {
    if (!pending) busy.current = false;
  }, [pending]);
  useEffect(() => {
    if (state?.error) setErrorKey((k) => k + 1);
  }, [state]);

  const send = () => {
    const form = formRef.current;
    if (!form || busy.current) return;
    busy.current = true;
    const data = new FormData(form);
    startTransition(() => formAction(data));
  };

  return (
    <AuthFrame
      eyebrow="Panel interno"
      title="Falta tu código"
      description="Abrí tu app de autenticación y escribí los 6 números de DataFud. Cambian cada 30 segundos."
      logoHref={null}
      footer={
        <form action={logoutAction}>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline decoration-accent-400 decoration-2 underline-offset-4 hov:text-brand-900"
          >
            Salir y entrar con otra cuenta
          </button>
        </form>
      }
    >
      <form
        ref={formRef}
        action={formAction}
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="space-y-4"
        aria-busy={pending}
      >
        <input type="hidden" name="redirect" value={redirectTo} />
        <div>
          <Label htmlFor="code">Código</Label>
          <CodeInput
            id="code"
            invalid={Boolean(state?.error)}
            describedBy={state?.error ? errorId : undefined}
            disabled={pending}
            resetKey={errorKey}
            onComplete={() => requestAnimationFrame(send)}
          />
        </div>
        {state?.error && (
          <AuthError key={errorKey} id={errorId}>
            {state.error}
          </AuthError>
        )}
        <Button type="submit" size="lg" className="w-full" pending={pending} pendingText="Revisando…">
          Entrar al panel
        </Button>
      </form>
    </AuthFrame>
  );
}
