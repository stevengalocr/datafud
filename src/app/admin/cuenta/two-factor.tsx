"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldHint, Label } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { CodeInput } from "@/components/shell/code-input";
import { confirmTotp, enrollTotp, removeTotp, type TotpEnrollment } from "../actions";

// Doble factor del super admin (S16). Tres estados: apagado → escaneando el QR → activo. El paso
// de escanear entra con el mismo salto corto del panel; nada depende de que la animación corra.

type Msg = { tone: "error" | "success"; text: string } | null;

export function TwoFactorCard({ activeFactorId }: { activeFactorId: string | null }) {
  const [enrolling, setEnrolling] = useState<TotpEnrollment | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [errorKey, setErrorKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  const begin = () =>
    start(async () => {
      setMsg(null);
      const res = await enrollTotp();
      if (res.ok && res.data) setEnrolling(res.data);
      else setMsg({ tone: "error", text: res.ok ? "No se pudo empezar." : res.error });
    });

  const confirm = (form: HTMLFormElement) =>
    start(async () => {
      if (!enrolling) return;
      const code = String(new FormData(form).get("code") ?? "");
      const res = await confirmTotp(enrolling.factorId, code);
      if (res.ok) {
        setEnrolling(null);
        setMsg({ tone: "success", text: "Listo: desde ahora el panel te pide el código al entrar." });
      } else {
        setErrorKey((k) => k + 1);
        setMsg({ tone: "error", text: res.error });
      }
    });

  const remove = () =>
    start(async () => {
      if (!activeFactorId) return;
      setMsg(null);
      const res = await removeTotp(activeFactorId);
      setMsg(res.ok ? { tone: "success", text: "Doble factor quitado. Entrás solo con la contraseña." } : { tone: "error", text: res.error });
    });

  return (
    <Card className="mt-6">
      <CardHeader className="justify-between">
        <CardTitle>Doble factor</CardTitle>
        <span
          className={
            activeFactorId
              ? "inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-800"
              : "inline-flex items-center gap-1.5 rounded-full bg-cream-100 px-2.5 py-1 text-xs font-semibold text-stone-700"
          }
        >
          <Icon name={activeFactorId ? "shield" : "clock"} size={14} />
          {activeFactorId ? "Activo" : "Apagado"}
        </span>
      </CardHeader>
      <CardBody>
        {activeFactorId ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-prose text-sm leading-relaxed text-stone-700">
              Al entrar, después de la contraseña, el panel te pide el código de tu app de autenticación.
              Si perdés el teléfono, el factor se borra desde el panel de Supabase (Authentication, Users).
            </p>
            <Button variant="danger-soft" onClick={remove} pending={pending} pendingText="Quitando…" className="shrink-0">
              Quitar doble factor
            </Button>
          </div>
        ) : enrolling ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirm(e.currentTarget);
            }}
            className="panel-notice grid gap-6 md:grid-cols-[auto_minmax(0,1fr)]"
            aria-busy={pending}
          >
            <div className="mx-auto rounded-xl border border-stone-200 bg-white p-3 shadow-panel-xs">
              {/* El QR es un SVG que devuelve Supabase como data: URI (img-src ya admite data:). */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={enrolling.qr} alt="Código QR para tu app de autenticación" width={184} height={184} className="h-[184px] w-[184px]" />
            </div>
            <div className="min-w-0 space-y-4">
              <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-stone-700">
                <li>Abrí Google Authenticator, Microsoft Authenticator o 1Password.</li>
                <li>Escaneá el QR. Si no podés, copiá la clave.</li>
                <li>Escribí el código de 6 números que aparece.</li>
              </ol>
              <div className="flex flex-wrap items-center gap-2">
                <code className="min-w-0 rounded-md bg-cream-100 px-2.5 py-1.5 text-xs text-brand-900 [overflow-wrap:anywhere]">
                  {enrolling.secret}
                </code>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(enrolling.secret);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  <Icon name={copied ? "check" : "copy"} size={14} />
                  {copied ? "Copiada" : "Copiar clave"}
                </Button>
              </div>
              <div className="max-w-sm">
                <Label htmlFor="code">Código</Label>
                <CodeInput
                  id="code"
                  invalid={msg?.tone === "error"}
                  disabled={pending}
                  resetKey={errorKey}
                  onComplete={() =>
                    requestAnimationFrame(() => {
                      const form = document.getElementById("code")?.closest("form");
                      if (form) confirm(form);
                    })
                  }
                />
              </div>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" pending={pending} pendingText="Revisando…">
                  Activar
                </Button>
                <Button type="button" variant="ghost" onClick={() => setEnrolling(null)} disabled={pending}>
                  Cancelar
                </Button>
              </div>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-prose text-sm leading-relaxed text-stone-700">
              Esta cuenta ve y cambia todos los locales. Con el doble factor, una contraseña filtrada no alcanza:
              además hace falta el código que cambia cada 30 segundos en tu teléfono.
            </p>
            <Button onClick={begin} pending={pending} pendingText="Preparando…" className="shrink-0">
              Activar doble factor
            </Button>
          </div>
        )}
        <div aria-live="polite" className="mt-3 min-h-5">
          {msg && (
            <FieldHint tone={msg.tone} className="font-medium">
              {msg.text}
            </FieldHint>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
