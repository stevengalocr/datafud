"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldHint, Input, Label, Select } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { t } from "@/lib/i18n/dictionaries";
import { MAX_GROUPS, MAX_OPTIONS, NAME_MAX, readModifiers, type ModifierGroup } from "@/lib/modifiers";
import type { Product } from "@/lib/supabase/types";

// Editor de opciones y extras de un platillo (D-071). Vive dentro del formulario del platillo y
// manda todo en un campo oculto `modifiers` (JSON); el servidor lo valida con modifiersSchema y
// la base con modifiers_ok. Pensado para el dueño del local, no para un programador: cada grupo
// dice si es obligatorio y cuántas opciones se pueden elegir, y cada opción su precio extra.

const newId = () => crypto.randomUUID();

/** Grupo que el editor maneja: el máximo es texto para que el campo se pueda vaciar mientras se escribe. */
type Draft = {
  id: string;
  es: string;
  en: string;
  required: boolean;
  max: string;
  options: { id: string; es: string; en: string; price: string; available: boolean }[];
};

const toDraft = (g: ModifierGroup): Draft => ({
  id: g.id,
  es: g.name_i18n.es ?? "",
  en: g.name_i18n.en ?? "",
  required: g.min > 0,
  max: String(g.max),
  options: g.options.map((o) => ({
    id: o.id,
    es: o.name_i18n.es ?? "",
    en: o.name_i18n.en ?? "",
    price: o.price ? String(o.price) : "",
    available: o.available,
  })),
});

/** Lo que viaja al servidor. Si algo no cuadra, el servidor lo dice con un mensaje claro. */
function toPayload(drafts: Draft[]) {
  return drafts.map((g) => {
    const max = Math.max(1, Math.min(g.options.length || 1, Math.trunc(Number(g.max)) || 1));
    return {
      id: g.id,
      name_i18n: { es: g.es.trim(), ...(g.en.trim() ? { en: g.en.trim() } : {}) },
      min: g.required ? 1 : 0,
      max,
      options: g.options.map((o) => ({
        id: o.id,
        name_i18n: { es: o.es.trim(), ...(o.en.trim() ? { en: o.en.trim() } : {}) },
        price: Number(String(o.price).replace(",", ".")) || 0,
        available: o.available,
      })),
    };
  });
}

const emptyOption = () => ({ id: newId(), es: "", en: "", price: "", available: true });

export function ModifiersEditor({
  initial,
  currency,
  priceStep,
  others,
}: {
  /** Opciones actuales del platillo (vacío al crear). */
  initial?: unknown;
  currency: string;
  priceStep: string;
  /** Otros platillos del local con opciones, para copiarlas. */
  others: Product[];
}) {
  const [groups, setGroups] = useState<Draft[]>(() => readModifiers(initial).map(toDraft));
  const [copyFrom, setCopyFrom] = useState("");
  const uid = useId();
  const withOptions = others.filter((p) => readModifiers(p.modifiers).length > 0);

  const update = (gi: number, patch: Partial<Draft>) =>
    setGroups((gs) => gs.map((g, i) => (i === gi ? { ...g, ...patch } : g)));
  const updateOption = (gi: number, oi: number, patch: Partial<Draft["options"][number]>) =>
    setGroups((gs) =>
      gs.map((g, i) => (i === gi ? { ...g, options: g.options.map((o, j) => (j === oi ? { ...o, ...patch } : o)) } : g))
    );

  const addGroup = () =>
    setGroups((gs) =>
      gs.length >= MAX_GROUPS
        ? gs
        : [...gs, { id: newId(), es: "", en: "", required: false, max: "1", options: [emptyOption(), emptyOption()] }]
    );

  // Copia los grupos de otro platillo con ids nuevos: cada platillo tiene los suyos.
  const copy = () => {
    const src = withOptions.find((p) => p.id === copyFrom);
    if (!src) return;
    const copied = readModifiers(src.modifiers).map((g) => ({
      ...toDraft(g),
      id: newId(),
      options: toDraft(g).options.map((o) => ({ ...o, id: newId() })),
    }));
    setGroups((gs) => [...gs, ...copied].slice(0, MAX_GROUPS));
    setCopyFrom("");
  };

  return (
    <div className="space-y-3 rounded-lg border border-stone-200 bg-white p-4">
      <input type="hidden" name="modifiers" value={JSON.stringify(toPayload(groups))} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-brand-950">Opciones y extras</p>
          <p className="text-sm text-stone-600">
            Por ejemplo: «Acompañamiento» (elegí una) o «Extras» (queso con precio extra). El cliente las elige al
            agregar el platillo y la cocina las ve en la orden.
          </p>
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={addGroup} disabled={groups.length >= MAX_GROUPS}>
          <Icon name="plus" size={16} /> Agregar grupo
        </Button>
      </div>

      {withOptions.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 sm:max-w-xs">
            <Label htmlFor={`${uid}-copiar`}>Copiar opciones de otro platillo</Label>
            <Select id={`${uid}-copiar`} value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
              <option value="">Elegí un platillo</option>
              {withOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {t(p.name_i18n, "es")}
                </option>
              ))}
            </Select>
          </div>
          <Button type="button" size="sm" variant="soft" onClick={copy} disabled={!copyFrom || groups.length >= MAX_GROUPS}>
            <Icon name="copy" size={16} /> Copiar
          </Button>
        </div>
      )}

      {groups.length === 0 && (
        <FieldHint>Este platillo no tiene opciones: se agrega a la orden con un toque.</FieldHint>
      )}

      {groups.map((g, gi) => {
        const gid = `${uid}-g${gi}`;
        const maxOptions = Math.max(1, g.options.length);
        return (
          <fieldset key={g.id} className="space-y-3 rounded-lg border border-stone-200 bg-cream-50 p-3">
            <legend className="sr-only">Grupo {gi + 1}: {g.es || "sin nombre"}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor={`${gid}-es`}>Nombre del grupo</Label>
                <Input
                  id={`${gid}-es`}
                  value={g.es}
                  maxLength={NAME_MAX}
                  onChange={(e) => update(gi, { es: e.target.value })}
                  placeholder="Acompañamiento"
                  required
                />
              </div>
              <div>
                <Label htmlFor={`${gid}-en`}>En inglés (opcional)</Label>
                <Input id={`${gid}-en`} value={g.en} maxLength={NAME_MAX} onChange={(e) => update(gi, { en: e.target.value })} placeholder="Side" />
              </div>
            </div>
            <div className="flex flex-wrap items-end gap-4">
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-brand-950">
                <input
                  type="checkbox"
                  checked={g.required}
                  onChange={(e) => update(gi, { required: e.target.checked })}
                  className="h-4 w-4 accent-brand-600"
                />
                Obligatorio
              </label>
              <div className="w-40">
                <Label htmlFor={`${gid}-max`}>Puede elegir hasta</Label>
                <Input
                  id={`${gid}-max`}
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max={maxOptions}
                  step="1"
                  value={g.max}
                  onChange={(e) => update(gi, { max: e.target.value })}
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="danger-soft"
                onClick={() => setGroups((gs) => gs.filter((_, i) => i !== gi))}
                aria-label={`Quitar el grupo ${g.es || gi + 1}`}
              >
                <Icon name="trash" size={16} /> Quitar grupo
              </Button>
            </div>

            <ul className="space-y-2">
              {g.options.map((o, oi) => {
                const oid = `${gid}-o${oi}`;
                return (
                  <li key={o.id} className="grid gap-2 rounded-md border border-stone-200 bg-white p-2 sm:grid-cols-[1fr_1fr_8rem_auto_auto] sm:items-end">
                    <div>
                      <Label htmlFor={`${oid}-es`}>Opción</Label>
                      <Input
                        id={`${oid}-es`}
                        value={o.es}
                        maxLength={NAME_MAX}
                        onChange={(e) => updateOption(gi, oi, { es: e.target.value })}
                        placeholder="Papas"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor={`${oid}-en`}>En inglés</Label>
                      <Input id={`${oid}-en`} value={o.en} maxLength={NAME_MAX} onChange={(e) => updateOption(gi, oi, { en: e.target.value })} placeholder="Fries" />
                    </div>
                    <div>
                      <Label htmlFor={`${oid}-precio`}>Extra ({currency})</Label>
                      <Input
                        id={`${oid}-precio`}
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step={priceStep}
                        value={o.price}
                        onChange={(e) => updateOption(gi, oi, { price: e.target.value })}
                        placeholder="0"
                      />
                    </div>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-brand-950">
                      <input
                        type="checkbox"
                        checked={o.available}
                        onChange={(e) => updateOption(gi, oi, { available: e.target.checked })}
                        className="h-4 w-4 accent-brand-600"
                      />
                      Disponible
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => update(gi, { options: g.options.filter((_, j) => j !== oi) })}
                      disabled={g.options.length <= 1}
                      aria-label={`Quitar la opción ${o.es || oi + 1}`}
                    >
                      <Icon name="x" size={16} />
                    </Button>
                  </li>
                );
              })}
            </ul>
            {g.required && !g.options.some((o) => o.available) && (
              <FieldHint tone="error">
                Este grupo es obligatorio y no tiene ninguna opción disponible: en la carta el platillo va a
                salir como no disponible hasta que vuelva una.
              </FieldHint>
            )}
            <Button
              type="button"
              size="sm"
              variant="soft"
              onClick={() => update(gi, { options: [...g.options, emptyOption()] })}
              disabled={g.options.length >= MAX_OPTIONS}
            >
              <Icon name="plus" size={16} /> Agregar opción
            </Button>
          </fieldset>
        );
      })}
      {groups.length > 0 && (
        <FieldHint>
          Una opción sin disponibilidad se ve en la carta como agotada. El precio extra se suma al del
          platillo; dejalo en 0 si no cuesta más.
        </FieldHint>
      )}
    </div>
  );
}
