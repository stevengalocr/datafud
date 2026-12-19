// Esqueletos de carga de los paneles, uno por forma de página: reservan el lugar de lo que llega
// para que nada salte. El pulso parte de opacidad completa y reduced-motion lo apaga.
function Bar({ className }: { className: string }) {
  return <div className={`rounded-md bg-cream-200 ${className}`} />;
}
const BOX = "rounded-xl border border-stone-200 bg-white shadow-panel-sm";
const times = (n: number) => Array.from({ length: n }, (_, i) => i);

function Stats() {
  return (
    <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
      {times(3).map((i) => (
        <div key={i} className={`${BOX} px-5 py-4`}>
          <Bar className="h-4 w-24" />
          <Bar className="mt-3 h-7 w-16" />
        </div>
      ))}
    </div>
  );
}

function List() {
  return (
    <div className={`${BOX} mt-6 p-5`}>
      <Bar className="h-4 w-40" />
      {times(4).map((i) => (
        <Bar key={i} className="mt-4 h-10 w-full" />
      ))}
    </div>
  );
}

function Cards({ columns }: { columns: string }) {
  return (
    <div className={`grid gap-4 ${columns}`}>
      {times(6).map((i) => (
        <div key={i} className={`${BOX} p-5`}>
          <div className="flex justify-between gap-4">
            <Bar className="h-6 w-24" />
            <Bar className="h-6 w-20" />
          </div>
          <Bar className="mt-5 h-4 w-full" />
          <Bar className="mt-2 h-4 w-2/3" />
          <Bar className="mt-5 h-11 w-full" />
        </div>
      ))}
    </div>
  );
}

function Form() {
  return (
    <div className="space-y-6">
      {times(2).map((i) => (
        <div key={i} className={`${BOX} grid gap-5 p-5 sm:grid-cols-2`}>
          {times(4).map((j) => (
            <div key={j}>
              <Bar className="h-4 w-28" />
              <Bar className="mt-2 h-11 w-full" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function PanelLoading({ shape = "stats" }: { shape?: "stats" | "list" | "cards" | "columns" | "form" }) {
  return (
    <div role="status" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Cargando…</span>
      <Bar className="mb-3 h-8 w-56" />
      <Bar className="mb-8 h-4 w-80 max-w-full" />
      {shape === "stats" && (
        <>
          <Stats />
          <List />
        </>
      )}
      {shape === "list" && (
        <>
          <List />
          <List />
        </>
      )}
      {shape === "cards" && <Cards columns="sm:grid-cols-2 xl:grid-cols-3" />}
      {shape === "columns" && <Cards columns="lg:grid-cols-2" />}
      {shape === "form" && <Form />}
    </div>
  );
}
