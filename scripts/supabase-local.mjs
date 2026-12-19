// Supabase de mentira para probar los paneles con sesión en esta máquina, sin tocar la base real.
// Corre `supabase/schema.sql` sobre una Postgres en memoria (PGlite) y contesta lo poco de la API
// que usa la app: PostgREST (select con relaciones, filtros, insert, update, delete, rpc), Auth con
// contraseña y Storage. Las políticas RLS son las de verdad: cada consulta corre con el rol y el
// usuario del token. Solo escucha en 127.0.0.1 y todo se pierde al cerrarlo.
//
//   node scripts/supabase-local.mjs            (puerto 54321)
//
// Lo usa `npm run test:panel`. No prueba Supabase en sí, prueba la app.
import { createServer } from "node:http";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { SUPABASE_MINIMO } from "./supabase-minimo.mjs";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const id = (n) => `"${String(n).replace(/"/g, '""')}"`;
const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
// Relación a uno por el nombre de la tabla embebida.
const FK = { plans: "plan_id", tenants: "tenant_id", categories: "category_id", tables: "table_id" };

/** Parte por comas sin entrar en paréntesis. */
function partir(s) {
  const out = [];
  let nivel = 0;
  let actual = "";
  for (const ch of s) {
    if (ch === "(") nivel++;
    if (ch === ")") nivel--;
    if (ch === "," && nivel === 0) {
      out.push(actual);
      actual = "";
    } else actual += ch;
  }
  if (actual) out.push(actual);
  return out.map((x) => x.trim()).filter(Boolean);
}

function columnas(select, alias) {
  return partir((select || "*").replace(/\s+/g, ""))
    .map((c) => {
      const m = c.match(/^(?:(\w+):)?(\w+)\((.*)\)$/);
      if (!m) return c === "*" ? `${alias}.*` : `${alias}.${id(c)}`;
      const [, nombre, tabla, dentro] = m;
      const fk = FK[tabla];
      if (!fk) throw new Error(`relación sin soporte: ${c}`);
      return `(select to_jsonb(x) from (select ${columnas(dentro, "e")} from public.${id(tabla)} e where e.id = ${alias}.${id(fk)}) x) as ${id(nombre ?? tabla)}`;
    })
    .join(", ");
}

const OPS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };
const RESERVADOS = new Set(["select", "order", "limit", "offset", "columns", "on_conflict"]);

function filtros(params) {
  const out = [];
  for (const [col, valor] of params) {
    if (RESERVADOS.has(col)) continue;
    let resto = valor;
    const no = resto.startsWith("not.");
    if (no) resto = resto.slice(4);
    const corte = resto.indexOf(".");
    const op = resto.slice(0, corte);
    const v = resto.slice(corte + 1);
    let sql;
    if (OPS[op]) sql = `t.${id(col)} ${OPS[op]} ${lit(v)}`;
    else if (op === "is" && /^(null|true|false)$/.test(v)) sql = `t.${id(col)} is ${v}`;
    else if (op === "in") {
      const lista = v.slice(1, -1).match(/"(?:[^"\\]|\\.)*"|[^,]+/g) ?? [];
      sql = lista.length ? `t.${id(col)} in (${lista.map((x) => lit(x.replace(/^"|"$/g, ""))).join(",")})` : "false";
    } else throw new Error(`filtro sin soporte: ${col}=${valor}`);
    out.push(no ? `not (${sql})` : sql);
  }
  return out.length ? ` where ${out.join(" and ")}` : "";
}

/** Levanta el servidor. `db` queda a mano para sembrar datos y revisar resultados. */
export async function levantar({ puerto = 54321 } = {}) {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_MINIMO);
  await db.exec(await readFile(`${raiz}supabase/schema.sql`, "utf8"));

  const usuarios = new Map(); // id -> { id, email, password, user_metadata }
  const refrescos = new Map(); // refresh_token -> id
  const archivos = new Map(); // ruta -> { tipo, bytes }
  const stats = { pedidos: 0, errores: [] };

  const publico = (u) => ({
    id: u.id, aud: "authenticated", role: "authenticated", email: u.email, phone: "",
    app_metadata: { provider: "email" }, user_metadata: u.user_metadata, identities: [], factors: [],
    created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  });
  const sesion = (u) => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const refresh = randomBytes(12).toString("hex");
    refrescos.set(refresh, u.id);
    const claims = { sub: u.id, role: "authenticated", aal: "aal1", email: u.email, session_id: randomUUID(), exp, iat: exp - 3600 };
    return {
      access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}.${"x".repeat(43)}`,
      token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: refresh, user: publico(u),
    };
  };
  const usuario = async (email, password, meta = {}) => {
    const u = { id: randomUUID(), email, password, user_metadata: meta };
    await db.query("insert into auth.users (id, email) values ($1, $2)", [u.id, email]);
    usuarios.set(u.id, u);
    return u;
  };
  // El token dice quién es; sin uno válido, anon (como la clave pública).
  const quien = (req) => {
    const token = (req.headers.authorization ?? "").replace(/^Bearer /i, "");
    if (token === "clave-de-servicio-local") return { rol: "service_role", claims: {} };
    try {
      const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
      if (usuarios.has(claims.sub)) return { rol: "authenticated", claims };
    } catch {
      // No es un token de usuario.
    }
    return { rol: "anon", claims: {} };
  };
  const como = ({ rol, claims }, fn) =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true)", [
        JSON.stringify(claims), claims.sub ?? "",
      ]);
      await tx.exec(`set local role ${rol}`);
      return fn(tx);
    });

  async function rest(req, res, url, cuerpo) {
    const ruta = url.pathname.slice("/rest/v1/".length);
    const yo = quien(req);
    const prefer = req.headers.prefer ?? "";
    const uno = (req.headers.accept ?? "").includes("vnd.pgrst.object");
    const p = url.searchParams;

    if (ruta.startsWith("rpc/")) {
      const fn = ruta.slice(4);
      const args = Object.entries(JSON.parse(cuerpo.toString() || "{}"));
      const tipos = { p_items: "::jsonb", p_token: "::uuid", p_client_ref: "::uuid" };
      const sql = `select public.${id(fn)}(${args.map(([k], i) => `${id(k)} => $${i + 1}${tipos[k] ?? "::text"}`).join(", ")}) as r`;
      const { rows } = await como(yo, (tx) => tx.query(sql, args.map(([k, v]) => (k === "p_items" ? JSON.stringify(v) : v))));
      return responder(res, 200, rows[0].r);
    }

    const tabla = `public.${id(ruta)}`;
    const donde = filtros(p);
    const orden = p.get("order")
      ? ` order by ${p.get("order").split(",").map((o) => {
          const [c, ...m] = o.split(".");
          return `t.${id(c)} ${m.includes("desc") ? "desc" : "asc"}${m.includes("nullslast") ? " nulls last" : ""}`;
        }).join(", ")}`
      : "";
    const pagina = `${p.get("limit") ? ` limit ${Number(p.get("limit"))}` : ""}${p.get("offset") ? ` offset ${Number(p.get("offset"))}` : ""}`;

    if (req.method === "GET" || req.method === "HEAD") {
      const { filas, total } = await como(yo, async (tx) => ({
        filas: req.method === "HEAD" ? [] : (await tx.query(`select to_jsonb(r) as r from (select ${columnas(p.get("select"), "t")} from ${tabla} t${donde}${orden}${pagina}) r`)).rows.map((x) => x.r),
        total: prefer.includes("count=exact") ? (await tx.query(`select count(*)::int as n from ${tabla} t${donde}`)).rows[0].n : null,
      }));
      const rango = filas.length ? `0-${filas.length - 1}` : "*";
      return entregar(res, 200, filas, uno, { "content-range": `${rango}/${total ?? "*"}` });
    }

    const datos = cuerpo.length ? JSON.parse(cuerpo.toString()) : null;
    let sql;
    let args = [];
    if (req.method === "POST") {
      const lista = Array.isArray(datos) ? datos : [datos];
      const cols = [...new Set(lista.flatMap((x) => Object.keys(x)))];
      sql = `insert into ${tabla} (${cols.map(id).join(", ")}) select ${cols.map(id).join(", ")} from jsonb_populate_recordset(null::${tabla}, $1::jsonb) returning *`;
      args = [JSON.stringify(lista)];
    } else if (req.method === "PATCH") {
      const cols = Object.keys(datos);
      sql = `update ${tabla} t set ${cols.map((c) => `${id(c)} = n.${id(c)}`).join(", ")} from jsonb_populate_record(null::${tabla}, $1::jsonb) n${donde} returning t.*`;
      args = [JSON.stringify(datos)];
    } else if (req.method === "DELETE") sql = `delete from ${tabla} t${donde} returning t.*`;
    else return responder(res, 405, { message: "método" });

    const filas = await como(yo, async (tx) =>
      (await tx.query(`with t as (${sql}) select to_jsonb(r) as r from (select ${columnas(p.get("select"), "t")} from t) r`, args)).rows.map((x) => x.r)
    );
    if (!prefer.includes("return=representation")) return responder(res, req.method === "POST" ? 201 : 204);
    return entregar(res, req.method === "POST" ? 201 : 200, filas, uno);
  }

  function entregar(res, estado, filas, uno, cabeceras = {}) {
    if (!uno) return responder(res, estado, filas, cabeceras);
    if (filas.length === 1) return responder(res, estado, filas[0], cabeceras);
    return responder(res, 406, { code: "PGRST116", message: "no es una sola fila", details: `The result contains ${filas.length} rows` });
  }

  async function auth(req, res, url, cuerpo) {
    const ruta = url.pathname.slice("/auth/v1/".length);
    const datos = cuerpo.length ? JSON.parse(cuerpo.toString()) : {};
    const yo = quien(req);
    const mio = usuarios.get(yo.claims.sub);
    if (ruta === "token") {
      const u = url.searchParams.get("grant_type") === "refresh_token"
        ? usuarios.get(refrescos.get(datos.refresh_token))
        : [...usuarios.values()].find((x) => x.email === datos.email && x.password === datos.password);
      return u ? responder(res, 200, sesion(u)) : responder(res, 400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
    }
    if (ruta === "user" && !mio) return responder(res, 401, { code: 401, error_code: "no_authorization", msg: "sin sesión" });
    if (ruta === "user" && req.method === "PUT") {
      if (datos.password) mio.password = datos.password;
      if (datos.data) mio.user_metadata = { ...mio.user_metadata, ...datos.data };
      return responder(res, 200, publico(mio));
    }
    if (ruta === "user") return responder(res, 200, publico(mio));
    if (ruta === "logout") return responder(res, 204);
    if (ruta === "admin/users" && yo.rol === "service_role") {
      return responder(res, 200, publico(await usuario(datos.email, datos.password, datos.user_metadata ?? {})));
    }
    return responder(res, 404, { msg: `auth sin soporte: ${req.method} ${ruta}` });
  }

  function responder(res, estado, cuerpo, cabeceras = {}) {
    res.writeHead(estado, { "content-type": "application/json", ...cabeceras });
    res.end(cuerpo === undefined ? "" : JSON.stringify(cuerpo));
  }

  const server = createServer(async (req, res) => {
    stats.pedidos++;
    const url = new URL(req.url, `http://127.0.0.1:${puerto}`);
    const partes = [];
    for await (const x of req) partes.push(x);
    const cuerpo = Buffer.concat(partes);
    try {
      if (url.pathname.startsWith("/rest/v1/")) return await rest(req, res, url, cuerpo);
      if (url.pathname.startsWith("/auth/v1/")) return await auth(req, res, url, cuerpo);
      const lectura = url.pathname.match(/^\/storage\/v1\/object\/public\/(.+)$/);
      if (lectura) {
        const f = archivos.get(lectura[1]);
        res.writeHead(f ? 200 : 404, f ? { "content-type": f.tipo } : {});
        return res.end(f?.bytes);
      }
      const subida = url.pathname.match(/^\/storage\/v1\/object\/(.+)$/);
      if (subida && req.method === "POST") {
        archivos.set(subida[1], { tipo: req.headers["content-type"] ?? "application/octet-stream", bytes: cuerpo });
        return responder(res, 200, { Key: subida[1], Id: randomUUID() });
      }
      if (subida && req.method === "DELETE") return responder(res, 200, []);
      return responder(res, 404, { message: `sin soporte: ${req.method} ${url.pathname}` });
    } catch (e) {
      stats.errores.push(`${req.method} ${url.pathname}${url.search}: ${e.message}`);
      return responder(res, 400, { code: e.code ?? "XX000", message: e.message, hint: e.hint ?? null, details: e.detail ?? null });
    }
  });
  await new Promise((ok, mal) => server.once("error", mal).listen(puerto, "127.0.0.1", ok));
  return { db, usuario, stats, url: `http://127.0.0.1:${puerto}`, cerrar: async () => { server.close(); server.closeAllConnections(); await db.close(); } };
}

/** Datos de prueba: un local lleno, uno recién creado (sin carta ni mesas) y el super admin. */
export async function sembrar({ db, usuario }, clave) {
  const admin = await usuario("admin@datafud.test", clave);
  const lleno = await usuario("lleno@datafud.test", clave);
  const nuevo = await usuario("nuevo@datafud.test", clave);
  const t = async (nombre, slug) =>
    (await db.query(`insert into public.tenants (name, slug, status, plan_id) select $1, $2, 'active', id from public.plans where code = 'estandar' returning id`, [nombre, slug])).rows[0].id;
  const A = await t("Soda La Prueba", "soda-prueba");
  const B = await t("Café Nuevo", "cafe-nuevo");
  await db.query("insert into public.profiles (id, tenant_id, role, full_name) values ($1, null, 'super_admin', 'Admin'), ($2, $3, 'restaurant_admin', 'Dueña A'), ($4, $5, 'restaurant_admin', 'Dueño B')", [admin.id, lleno.id, A, nuevo.id, B]);
  await db.query("insert into public.tenant_settings (tenant_id, currency_code, restaurant_name, service_pct, enabled_languages) values ($1, 'CRC', 'Soda La Prueba', 10, '{es,en}'), ($2, 'CRC', 'Café Nuevo', 0, '{es}')", [A, B]);
  const platos = { Casados: [["Casado con pollo", 3500], ["Casado con pescado", 4200], ["Casado vegetariano", 3200]], Bebidas: [["Fresco de cas", 1200], ["Café chorreado", 900]] };
  const opciones = [{ id: randomUUID(), name_i18n: { es: "Tamaño", en: "Size" }, min: 1, max: 1, options: [
    { id: randomUUID(), name_i18n: { es: "Regular", en: "Regular" }, price: 0, available: true },
    { id: randomUUID(), name_i18n: { es: "Grande", en: "Large" }, price: 800, available: true },
  ] }];
  let n = 0;
  for (const [cat, lista] of Object.entries(platos)) {
    const c = (await db.query("insert into public.categories (tenant_id, name_i18n, sort_order) values ($1, $2, $3) returning id", [A, { es: cat }, n++])).rows[0].id;
    for (const [i, [nombre, precio]] of lista.entries())
      await db.query("insert into public.products (tenant_id, category_id, name_i18n, description_i18n, price, sort_order, modifiers) values ($1, $2, $3, $4, $5, $6, $7::jsonb)",
        [A, c, { es: nombre }, { es: "Hecho en el momento" }, precio, i, JSON.stringify(nombre === "Casado con pollo" ? opciones : [])]);
  }
  const mesas = (await db.query("insert into public.tables (tenant_id, label) values ($1, 'Mesa 1'), ($1, 'Mesa 2'), ($1, 'Terraza') returning id, label, qr_token", [A])).rows;
  return { A, B, mesas };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1].replace(/\//g, "\\").replace(/^([a-z]):/, (m) => m.toUpperCase())) {
  const clave = process.env.PANEL_CLAVE || randomBytes(9).toString("base64url");
  const srv = await levantar();
  await sembrar(srv, clave);
  console.log(`Supabase local en ${srv.url} · admin@datafud.test, lleno@datafud.test y nuevo@datafud.test · clave ${clave}`);
}
