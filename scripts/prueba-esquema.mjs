// Prueba del SQL sin Supabase: `supabase/schema.sql` dos veces (idempotente), `supabase/verify.sql`
// con sus 59 filas en true y el aislamiento entre dos negocios por RLS, todo sobre una Postgres en
// memoria (PGlite). npm run test:esquema · sin red ni base real · también en la CI.
//
// Supabase trae cosas que una Postgres sola no tiene (roles anon/authenticated/service_role,
// auth.users, auth.uid(), el esquema storage). Abajo van como réplicas mínimas: alcanzan para que
// el esquema corra y para que las políticas se evalúen igual, no prueban Supabase en sí. La prueba
// con dos locales reales en producción sigue siendo `scripts/prueba-aislamiento.mjs`.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const leer = (ruta) => readFile(`${raiz}${ruta}`, "utf8");

// Réplica mínima de lo que Supabase ya trae antes de correr schema.sql.
const SUPABASE_MINIMO = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                  nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid, status text);
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant execute on function auth.jwt() to anon, authenticated, service_role;

create schema storage;
create table storage.buckets (
  id text primary key, name text not null unique, owner uuid, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[],
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id),
  name text, owner uuid, metadata jsonb,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language plpgsql immutable as $$
declare _parts text[];
begin
  select string_to_array(name, '/') into _parts;
  return _parts[1:array_length(_parts, 1) - 1];
end $$;
grant usage on schema storage to anon, authenticated, service_role;
grant all on storage.objects, storage.buckets to anon, authenticated, service_role;

-- Como un proyecto de Supabase: la Data API recibe todo por defecto en public. schema.sql
-- (sección 11) tiene que quitárselo; si no lo hace, verify.sql lo nota.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;

const ID = {
  admin: "00000000-0000-4000-8000-0000000000aa",
  duenoA: "00000000-0000-4000-8000-00000000000a",
  duenoB: "00000000-0000-4000-8000-00000000000b",
};

const db = await PGlite.create({ extensions: { pgcrypto } });

async function run(paso, sql) {
  try {
    return await db.exec(sql);
  } catch (e) {
    throw new Error(`${paso}: ${e.message}`);
  }
}

// Corre `fn` con la sesión de `rol` (y el usuario `uid`, si hay), como lo haría la Data API.
async function como(rol, uid, fn) {
  await db.exec(`set role ${rol}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? ""]);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}

async function falla(promesa, patron, que) {
  await assert.rejects(promesa, patron, que);
}

// 1) Esquema dos veces: la segunda tiene que pasar igual sobre una base con datos (D-009).
const schema = await leer("supabase/schema.sql");
const verify = await leer("supabase/verify.sql");
await run("réplica de Supabase", SUPABASE_MINIMO);
await run("schema.sql (primera vez)", schema);

// Datos: dos locales en Estándar (con pedidos), uno suspendido, sus dueños y el super admin.
await run(
  "datos de prueba",
  `
  insert into auth.users (id, email) values
    ('${ID.admin}', 'admin@prueba.local'), ('${ID.duenoA}', 'a@prueba.local'), ('${ID.duenoB}', 'b@prueba.local');
  insert into public.tenants (name, slug, status, plan_id)
    select v.name, v.slug, v.status::tenant_status, p.id
      from (values ('Local A', 'local-a', 'active'), ('Local B', 'local-b', 'active')) v(name, slug, status)
      cross join public.plans p where p.code = 'estandar';
  insert into public.profiles (id, tenant_id, role, full_name) values
    ('${ID.admin}', null, 'super_admin', 'Admin'),
    ('${ID.duenoA}', (select id from public.tenants where slug = 'local-a'), 'restaurant_admin', 'Dueño A'),
    ('${ID.duenoB}', (select id from public.tenants where slug = 'local-b'), 'restaurant_admin', 'Dueño B');
  insert into public.tenant_settings (tenant_id, currency_code, restaurant_name)
    select id, 'CRC', name from public.tenants;
  insert into public.categories (tenant_id, name_i18n)
    select id, jsonb_build_object('es', 'Platos de ' || name) from public.tenants;
  insert into public.products (tenant_id, category_id, name_i18n, price)
    select t.id, c.id, jsonb_build_object('es', 'Casado de ' || t.name), 3500
      from public.tenants t join public.categories c on c.tenant_id = t.id;
  insert into public.tables (tenant_id, label) select id, 'Mesa 1' from public.tenants;
  `
);

await run("schema.sql (segunda vez, con datos)", schema);
const datos = await db.query("select count(*)::int as n from public.products");
assert.equal(datos.rows[0].n, 2, "la segunda corrida de schema.sql no borra datos");

// 2) verify.sql: las 59 filas en true.
const res = await db.query(verify);
const filas = res.rows;
const malas = filas.filter((f) => f.ok !== true).map((f) => `${f.orden} · ${f.chequeo}`);
assert.equal(filas.length, 59, `verify.sql devuelve 59 filas (dio ${filas.length})`);
assert.deepEqual(malas, [], `filas de verify.sql en false:\n  ${malas.join("\n  ")}`);

// 3) Aislamiento entre negocios por RLS (lo mismo que mira prueba-aislamiento.mjs, sin red).
const tenant = async (slug) =>
  (await db.query("select id from public.tenants where slug = $1", [slug])).rows[0].id;
const A = await tenant("local-a");
const B = await tenant("local-b");
const token = async (t) =>
  (await db.query("select qr_token from public.tables where tenant_id = $1", [t])).rows[0].qr_token;
const productoDe = async (t) =>
  (await db.query("select id from public.products where tenant_id = $1", [t])).rows[0].id;
const tokenA = await token(A);
const prodA = await productoDe(A);
const prodB = await productoDe(B);

await como("authenticated", ID.duenoA, async () => {
  for (const tabla of ["tenants", "tenant_settings", "categories", "products", "tables", "orders", "order_items"]) {
    const { rows } = await db.query(`select tenant_id_de_fila from (select ${tabla === "tenants" ? "id" : "tenant_id"} as tenant_id_de_fila from public.${tabla}) x`);
    assert.ok(rows.every((r) => r.tenant_id_de_fila === A), `${tabla}: el dueño A solo ve filas de su local`);
  }
  const perfiles = await db.query("select id from public.profiles");
  assert.deepEqual(perfiles.rows.map((r) => r.id), [ID.duenoA], "profiles: el dueño A solo se ve a sí mismo");

  const cambio = await db.query("update public.products set price = 1 where id = $1 returning id", [prodB]);
  assert.equal(cambio.rows.length, 0, "el dueño A no cambia un platillo de B");
  const borrado = await db.query("delete from public.products where id = $1 returning id", [prodB]);
  assert.equal(borrado.rows.length, 0, "el dueño A no borra un platillo de B");
  await falla(
    db.query("insert into public.products (tenant_id, name_i18n, price) values ($1, '{\"es\":\"x\"}', 1)", [B]),
    /row-level security/,
    "el dueño A no crea platillos en B"
  );
  await falla(
    db.query("update public.products set tenant_id = $1 where id = $2", [B, prodA]),
    /row-level security/,
    "el dueño A no pasa un platillo suyo a B"
  );
  await falla(
    db.query("insert into public.orders (tenant_id, status) values ($1, 'pending')", [A]),
    /permission denied/,
    "las órdenes entran solo por place_order (S11)"
  );
  const pagos = await db.query("select tenant_id from public.subscription_payments");
  assert.ok(pagos.rows.every((r) => r.tenant_id === A), "el dueño A no ve pagos de otros locales");
});

await como("authenticated", ID.admin, async () => {
  const { rows } = await db.query("select count(*)::int as n from public.tenants");
  assert.equal(rows[0].n, 2, "el super admin ve todos los locales");
});

// 4) El comensal (anon): sin acceso a tablas, solo las dos RPC.
await como("anon", null, async () => {
  await falla(db.query("select * from public.products"), /permission denied/, "anon no lee tablas");
  await falla(db.query("select * from public.v_daily_sales"), /permission denied/, "anon no lee los reportes");
  const menu = await db.query("select public.get_menu('local-a', $1) as m", [tokenA]);
  assert.ok(menu.rows[0].m, "get_menu devuelve la carta del local A");
  const ajena = await db.query("select public.get_menu('local-b', $1) as m", [tokenA]);
  assert.equal(ajena.rows[0].m, null, "el QR de A no abre la carta de B");
  const items = JSON.stringify([{ product_id: prodA, quantity: 2 }]);
  const orden = await db.query("select public.place_order('local-a', $1, $2::jsonb, null, null) as id", [tokenA, items]);
  assert.ok(orden.rows[0].id, "place_order crea la orden en A");
  const cruzada = JSON.stringify([{ product_id: prodB, quantity: 1 }]);
  await falla(
    db.query("select public.place_order('local-a', $1, $2::jsonb, null, null)", [tokenA, cruzada]),
    /no están disponibles/,
    "place_order no acepta un platillo de B en la mesa de A"
  );
});

const total = await db.query("select total::numeric as t from public.orders where tenant_id = $1", [A]);
assert.equal(Number(total.rows[0].t), 7000, "el precio sale de products, no del navegador");

// 5) 1.16.0: opciones y extras (D-071), cargo por servicio (D-072) y llamados de mesa (D-073).
const U = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const G_TAMANO = U(101);
const G_EXTRAS = U(102);
const O_REGULAR = U(111);
const O_GRANDE = U(112);
const O_QUESO = U(121);
const O_AGUACATE = U(122);
const opcion = (id, es, price, available = true) => ({ id, name_i18n: { es }, price, available });
const MODIFICADORES = [
  {
    id: G_TAMANO,
    name_i18n: { es: "Tamaño", en: "Size" },
    min: 1,
    max: 1,
    options: [opcion(O_REGULAR, "Regular", 0), opcion(O_GRANDE, "Grande", 800)],
  },
  {
    id: G_EXTRAS,
    name_i18n: { es: "Extras" },
    min: 0,
    max: 2,
    options: [opcion(O_QUESO, "Queso", 500), opcion(O_AGUACATE, "Aguacate", 700, false)],
  },
];
const tokenB = await token(B);

await como("authenticated", ID.duenoA, async () => {
  const guardar = (m) =>
    db.query("update public.products set modifiers = $1::jsonb where id = $2 returning id", [JSON.stringify(m), prodA]);
  assert.equal((await guardar(MODIFICADORES)).rows.length, 1, "el dueño guarda las opciones de su platillo");
  const malos = [
    [[{ ...MODIFICADORES[0], max: 5 }], "el máximo no pasa las opciones del grupo"],
    [[{ ...MODIFICADORES[0], min: 2, max: 1 }], "el mínimo no pasa el máximo"],
    [[MODIFICADORES[0], { ...MODIFICADORES[1], id: G_TAMANO }], "ningún id repetido en el platillo"],
    [[{ ...MODIFICADORES[0], precio: 1 }], "ninguna clave fuera de la forma"],
    [[{ ...MODIFICADORES[0], options: [opcion(O_REGULAR, "Regular", -1)] }], "sin precio extra negativo"],
    [[{ ...MODIFICADORES[0], options: [opcion(O_REGULAR, "", 0)] }], "la opción lleva nombre en español"],
    [[{ ...MODIFICADORES[0], options: [] }], "un grupo lleva al menos una opción"],
    [[{ ...MODIFICADORES[0], id: "no-es-uuid" }], "los ids son uuid"],
    [{}, "las opciones son un arreglo"],
  ];
  for (const [m, que] of malos) await falla(guardar(m), /products_modifiers_check/, que);
  const ajeno = await db.query("update public.products set modifiers = $1::jsonb where id = $2 returning id", [
    JSON.stringify(MODIFICADORES),
    prodB,
  ]);
  assert.equal(ajeno.rows.length, 0, "el dueño A no cambia las opciones de un platillo de B");

  const servicio = await db.query("update public.tenant_settings set service_pct = 10 where tenant_id = $1 returning tenant_id", [A]);
  assert.equal(servicio.rows.length, 1, "el dueño fija el cargo por servicio de su local");
  await falla(
    db.query("update public.tenant_settings set service_pct = 25 where tenant_id = $1", [A]),
    /tenant_settings_service_pct_check/,
    "el cargo por servicio llega hasta 20 %"
  );
  await falla(
    db.query("update public.tables set service_call = 'otra' where tenant_id = $1", [A]),
    /tables_service_call_check/,
    "un llamado es waiter o bill"
  );
});

let ordenConOpciones;
let llamado;
await como("anon", null, async () => {
  const menu = (await db.query("select public.get_menu('local-a', $1) as m", [tokenA])).rows[0].m;
  const enCarta = menu.products.find((p) => p.id === prodA);
  assert.equal(enCarta.modifiers.length, 2, "get_menu devuelve las opciones del platillo");
  assert.equal(Number(menu.settings.service_pct), 10, "get_menu devuelve el cargo por servicio");
  assert.equal(menu.service_calls, true, "get_menu dice si la mesa puede llamar");

  const pedir = (items) =>
    db.query("select public.place_order('local-a', $1, $2::jsonb, null, null) as id", [tokenA, JSON.stringify(items)]);
  const linea = (options, quantity = 1) => ({ product_id: prodA, quantity, options });
  ordenConOpciones = (await pedir([linea([O_GRANDE, O_QUESO], 2)])).rows[0].id;
  assert.ok(ordenConOpciones, "place_order acepta una línea con opciones válidas");

  const rechazos = [
    [[linea([O_QUESO])], "el grupo obligatorio no se salta"],
    [[{ product_id: prodA, quantity: 1 }], "sin opciones tampoco, si hay un grupo obligatorio"],
    [[linea([O_REGULAR, O_GRANDE])], "no más opciones que el máximo del grupo"],
    [[linea([O_REGULAR, O_AGUACATE])], "una opción agotada no se pide"],
    [[linea([O_REGULAR, U(999)])], "una opción que no es del platillo no se pide"],
    [[linea([O_REGULAR, O_REGULAR])], "la misma opción no va dos veces"],
    [[linea("grande")], "las opciones son una lista"],
  ];
  for (const [items, que] of rechazos) await falla(pedir(items), /opciones de un platillo cambiaron/, que);

  const llamar = (slug, tok, kind) =>
    db.query("select public.call_service($1, $2, $3) as t", [slug, tok, kind]).then((r) => r.rows[0].t);
  llamado = await llamar("local-a", tokenA, "waiter");
  assert.ok(llamado, "la mesa llama al salonero");
  assert.equal(String(await llamar("local-a", tokenA, "waiter")), String(llamado), "el mismo llamado no se repite en 30 s");
  const cuenta = await llamar("local-a", tokenA, "bill");
  assert.equal(String(await llamar("local-a", tokenA, "waiter")), String(cuenta), "llamar al salonero no pisa la cuenta");
  await falla(llamar("local-b", tokenA, "waiter"), /Mesa no válida/, "el QR de A no llama en B");
  await falla(llamar("local-a", tokenA, "propina"), /Llamado no válido/, "solo waiter o bill");
});

const orden = await db.query("select subtotal::numeric as s, service_amount::numeric as v, total::numeric as t from public.orders where id = $1", [ordenConOpciones]);
assert.deepEqual(
  orden.rows[0] && [Number(orden.rows[0].s), Number(orden.rows[0].v), Number(orden.rows[0].t)],
  [9600, 960, 10560],
  "(3500 + 800 + 500) × 2 = 9600, servicio 10 % = 960, total 10 560"
);
const lineaOrden = await db.query("select unit_price_snapshot::numeric as u, options from public.order_items where order_id = $1", [ordenConOpciones]);
assert.equal(Number(lineaOrden.rows[0].u), 4800, "el precio unitario lleva los extras");
assert.deepEqual(
  lineaOrden.rows[0].options.map((o) => `${o.group}: ${o.option} +${o.price}`),
  ["Tamaño: Grande +800", "Extras: Queso +500"],
  "la línea guarda la foto de las opciones"
);
const mesaA = await db.query("select service_call from public.tables where tenant_id = $1", [A]);
assert.equal(mesaA.rows[0].service_call, "bill", "la mesa quedó pidiendo la cuenta");

// Redondeo del servicio a la moneda (colones sin céntimos): 3500 × 7,5 % = 262,5 → 263.
await run("servicio 7,5 %", `update public.tenant_settings set service_pct = 7.5 where tenant_id = '${A}'`);
await como("anon", null, async () => {
  const id = (await db.query("select public.place_order('local-a', $1, $2::jsonb, null, null) as id", [
    tokenA,
    JSON.stringify([{ product_id: prodA, quantity: 1, options: [O_REGULAR] }]),
  ])).rows[0].id;
  const r = await db.query("select public.get_menu('local-a', $1) as m", [tokenA]);
  assert.ok(r.rows[0].m, "la carta sigue abierta");
  ordenConOpciones = id;
});
const redondeo = await db.query("select service_amount::numeric as v, total::numeric as t from public.orders where id = $1", [ordenConOpciones]);
assert.deepEqual([Number(redondeo.rows[0].v), Number(redondeo.rows[0].t)], [263, 3763], "servicio redondeado a colones enteros");

// Reportes: v_daily_sales separa el servicio (es del personal, D-072) de lo vendido.
await run("órdenes entregadas", `update public.orders set status = 'delivered' where tenant_id = '${A}'`);
const ventas = await db.query("select sum(revenue)::numeric as r, sum(service_total)::numeric as v from public.v_daily_sales where tenant_id = $1", [A]);
const subtotales = await db.query("select sum(subtotal)::numeric as s from public.orders where tenant_id = $1", [A]);
assert.deepEqual(
  [Number(ventas.rows[0].r) - Number(ventas.rows[0].v), Number(ventas.rows[0].v)],
  [Number(subtotales.rows[0].s), 960 + 263],
  "v_daily_sales: lo vendido sin servicio y el servicio aparte"
);

// El plan Carta no llama al salonero (como no recibe pedidos), y el panel atiende solo sus mesas.
await run("B en plan Carta", `update public.tenants set plan_id = (select id from public.plans where code = 'basico') where id = '${B}'`);
await como("anon", null, async () => {
  await falla(
    db.query("select public.call_service('local-b', $1, 'waiter')", [tokenB]),
    /no recibe pedidos/,
    "el plan Carta no tiene llamados de mesa"
  );
});
await run("B de vuelta a Estándar", `update public.tenants set plan_id = (select id from public.plans where code = 'estandar') where id = '${B}'`);
await como("authenticated", ID.duenoB, async () => {
  const ajena = await db.query("update public.tables set service_call = null where tenant_id = $1 returning id", [A]);
  assert.equal(ajena.rows.length, 0, "el dueño B no atiende los llamados de A");
});
await como("authenticated", ID.duenoA, async () => {
  const atendida = await db.query(
    "update public.tables set service_call = null, service_call_at = null where tenant_id = $1 returning id",
    [A]
  );
  assert.equal(atendida.rows.length, 1, "el dueño A marca el llamado como atendido");
});

// 6) Un local suspendido queda de solo lectura en la base, no solo en la interfaz.
await run("suspender B", `update public.tenants set status = 'suspended' where id = '${B}'`);
await como("authenticated", ID.duenoB, async () => {
  const { rows } = await db.query("select count(*)::int as n from public.products");
  assert.equal(rows[0].n, 1, "el local suspendido sigue viendo su menú");
  // Lo frena la base (trigger o RLS): o lanza, o no cambia ninguna fila.
  const cambio = await db
    .query("update public.products set price = 1 where tenant_id = $1 returning id", [B])
    .then((r) => r.rows.length, () => 0);
  assert.equal(cambio, 0, "el local suspendido no cambia su menú");
});

const precio = await db.query("select price::numeric as p from public.products where tenant_id = $1", [B]);
assert.equal(Number(precio.rows[0].p), 3500, "el precio del local suspendido quedó igual");

// 6) Doble factor del super admin (S16): sin factor entra con aal1; con un factor verificado, solo aal2.
const esAdmin = async (aal) => {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ID.admin]);
  await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: ID.admin, aal })]);
  try {
    return (await db.query("select public.is_super_admin() as ok")).rows[0].ok;
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
    await db.query("select set_config('request.jwt.claims', '', false)");
  }
};
assert.equal(await esAdmin("aal1"), true, "sin factor inscrito, el super admin entra con contraseña");
await run("factor sin verificar", `insert into auth.mfa_factors (user_id, status) values ('${ID.admin}', 'unverified')`);
assert.equal(await esAdmin("aal1"), true, "un factor a medio inscribir no cierra la puerta");
await run("factor verificado", `update auth.mfa_factors set status = 'verified' where user_id = '${ID.admin}'`);
assert.equal(await esAdmin("aal1"), false, "con factor verificado, una sesión aal1 no es super admin");
assert.equal(await esAdmin("aal2"), true, "con el código, aal2 sí");
await run("sin factor", `delete from auth.mfa_factors where user_id = '${ID.admin}'`);

await db.close();
console.log(`esquema: ok (schema.sql dos veces, verify.sql ${filas.length}/59, aislamiento por RLS, opciones, servicio, llamados y doble factor)`);
