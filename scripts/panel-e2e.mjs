#!/usr/bin/env node
// Prueba de los paneles con sesión, en navegador real y sin tocar la base de verdad (1.17).
//
//   npm run test:panel            (hace el build contra la base local, en .next-panel)
//   npm run test:panel -- --sin-build   (reutiliza ese build)
//
// Levanta `supabase-local.mjs` (schema.sql y RLS reales sobre Postgres en memoria) y `next start`
// apuntando ahí; recorre el panel de un local nuevo, el de uno que ya opera, la carta de una mesa y
// el panel interno; y pasa axe (WCAG 2 A y AA) en cada página, en teléfono y en escritorio.
// Las claves son al azar por corrida. Con PANEL_CAPTURAS=<carpeta> guarda una captura de cada página.

import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { levantar, sembrar } from "./supabase-local.mjs";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const PUERTO_BASE = 54321;
const PUERTO_APP = 3227;
const BASE = `http://localhost:${PUERTO_APP}`;
const next = `${raiz}node_modules/next/dist/bin/next`;
const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${PUERTO_BASE}`,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "clave-publica-local",
  SUPABASE_SERVICE_ROLE_KEY: "clave-de-servicio-local",
  NEXT_PUBLIC_SITE_URL: BASE,
  DATAFUD_DIST_DIR: ".next-panel",
};
const capturas = process.env.PANEL_CAPTURAS;
const axeFuente = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

const ok = [];
const fallas = [];
const check = (cond, que) => (cond ? ok : fallas).push(que);

const correr = (args) =>
  new Promise((bien, mal) => {
    const p = spawn(process.execPath, [next, ...args], { cwd: raiz, env, stdio: ["ignore", "ignore", "inherit"] });
    p.on("exit", (c) => (c === 0 ? bien() : mal(new Error(`next ${args[0]} salió con ${c}`))));
  });

if (!process.argv.includes("--sin-build")) {
  // Next agrega la carpeta de salida a tsconfig.json: se devuelve como estaba.
  const ts = await readFile(`${raiz}tsconfig.json`, "utf8");
  try {
    await correr(["build"]);
  } finally {
    await writeFile(`${raiz}tsconfig.json`, ts);
  }
}

const srv = await levantar({ puerto: PUERTO_BASE });
const clave = randomBytes(12).toString("base64url");
const { A, mesas } = await sembrar(srv, clave);
const app = spawn(process.execPath, [next, "start", "-p", String(PUERTO_APP)], { cwd: raiz, env, stdio: ["ignore", "ignore", "inherit"] });
const viva = () => fetch(`${BASE}/login`).then((r) => r.ok, () => false);
for (let i = 0; i < 60 && !(await viva()); i++) await new Promise((r) => setTimeout(r, 500));

const browser = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM || process.env.KIT_CHROMIUM || undefined });
const MOVIL = { width: 390, height: 844 };
const ESCRITORIO = { width: 1280, height: 900 };

async function entrar(correo, destino) {
  const ctx = await browser.newContext({ viewport: ESCRITORIO });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => fallas.push(`error de JavaScript en ${page.url()}: ${e.message}`));
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(clave);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL(new RegExp(destino), { timeout: 20_000 });
  return page;
}

/** axe, desborde lateral y captura de una página, en los dos tamaños. */
async function revisar(page, nombre) {
  for (const [tam, vp] of [["movil", MOVIL], ["escritorio", ESCRITORIO]]) {
    await page.setViewportSize(vp);
    // Sin animaciones a medias: axe mide el color final.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity), null, { timeout: 5000 }).catch(() => {});
    await page.evaluate(axeFuente);
    const malas = await page.evaluate(async () =>
      (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map(
        (v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => `${n.target.join(" ")} (${(n.any[0] ?? n.all[0] ?? n.none[0])?.message ?? ""})`).join(" | ")}`
      )
    );
    check(malas.length === 0, `${nombre} (${tam}): accesibilidad AA${malas.length ? ` → ${malas.join(" ;; ")}` : ""}`);
    const ancho = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(ancho <= 1, `${nombre} (${tam}): sin scroll horizontal`);
    if (capturas) {
      await mkdir(capturas, { recursive: true });
      await page.screenshot({ path: `${capturas}/${nombre.replace(/\W+/g, "-")}-${tam}.png`, fullPage: tam === "escritorio" });
    }
  }
}
const aviso = (page, texto) => page.getByRole("status").getByText(texto).first();
const sale = async (loc, que) => check(await loc.waitFor({ timeout: 10_000 }).then(() => true, () => false), que);

try {
  // 1) Local nuevo: la guía lleva de la mano y avanza con los datos.
  {
    const page = await entrar("nuevo@datafud.test", "/dashboard");
    await sale(page.getByRole("heading", { name: "Dejá tu local listo" }), "local nuevo: la guía aparece");
    check((await page.getByText("0 de 4 pasos").count()) === 1, "local nuevo: 0 de 4 pasos");
    await revisar(page, "resumen-nuevo");
    await page.getByRole("link", { name: "Ir a Menú" }).click();
    await page.waitForURL(/\/menu/);
    await page.getByRole("button", { name: "Nueva categoría" }).click();
    await page.getByLabel("Nombre (español)").fill("Cafés");
    await page.getByRole("button", { name: "Guardar categoría" }).click();
    await sale(aviso(page, "Categoría agregada."), "menú: avisa al agregar la categoría");
    await page.getByRole("button", { name: "Nuevo platillo" }).click();
    await page.getByLabel("Nombre (español)").fill("Capuchino");
    await page.getByLabel(/^Precio/).fill("1800");
    await page.getByRole("button", { name: "Guardar platillo" }).click();
    await sale(aviso(page, "Platillo agregado a tu carta."), "menú: avisa al agregar el platillo");
    await page.goto(`${BASE}/dashboard`);
    await sale(page.getByText("1 de 4 pasos"), "local nuevo: la guía avanza sola");
    await page.goto(`${BASE}/dashboard/tables`);
    await page.getByLabel("Nombre de la mesa").fill("Barra");
    await page.getByRole("button", { name: "Agregar mesa" }).click();
    await sale(aviso(page, "Barra agregada."), "mesas: avisa al agregar");
    await revisar(page, "mesas-nuevo");
    await page.context().close();
  }

  // 2) Local que opera: pedido real desde la carta de la mesa y tablero, cocina y menú.
  const page = await entrar("lleno@datafud.test", "/dashboard");
  await page.goto(`${BASE}/dashboard/orders`);
  await revisar(page, "ordenes-vacio");

  const ctxMesa = await browser.newContext({ viewport: MOVIL });
  const mesa = await ctxMesa.newPage();
  mesa.on("pageerror", (e) => fallas.push(`error de JavaScript en la carta: ${e.message}`));
  await mesa.goto(`${BASE}/m/soda-prueba/${mesas[0].qr_token}`);
  await revisar(mesa, "carta-mesa");
  await mesa.setViewportSize(MOVIL);
  await mesa.getByRole("button", { name: /Agregar: Fresco de cas/ }).click();
  await sale(mesa.getByText("Agregado: Fresco de cas (1)"), "carta: anuncia lo agregado");
  await mesa.getByRole("button", { name: /Agregar: Casado con pollo/ }).click();
  await revisar(mesa, "carta-opciones");
  await mesa.setViewportSize(MOVIL);
  await mesa.getByRole("dialog").getByRole("button", { name: /Agregar a la orden/ }).click();
  await mesa.getByRole("button", { name: /Tu orden/ }).click();
  await revisar(mesa, "carta-orden");
  await mesa.setViewportSize(MOVIL);
  await mesa.getByRole("button", { name: /Enviar orden/ }).click();
  await sale(mesa.getByRole("heading", { name: /Orden enviada/ }), "carta: la confirmación aparece");
  await revisar(mesa, "carta-enviada");
  await mesa.getByRole("button", { name: "Pedir algo más" }).click();
  await sale(mesa.getByText(/Orden enviada a las/), "carta: recuerda la orden enviada");
  const guardada = await srv.db.query("select total::int as t from public.orders where tenant_id = $1", [A]);
  check(guardada.rows.length === 1 && guardada.rows[0].t === 5170, `base: una orden por 5170 (3500 + 1200 + 10 %), dio ${JSON.stringify(guardada.rows)}`);
  await mesa.getByRole("button", { name: /Llamar al salonero/ }).click();
  await sale(mesa.getByText("Listo, ya le avisamos al salonero."), "carta: llama al salonero");

  // El tablero ya estaba abierto: el refresco periódico trae la orden y la resalta.
  await page.setViewportSize(ESCRITORIO);
  check(await page.getByText("Recién llegó").waitFor({ timeout: 25_000 }).then(() => true, () => false), "órdenes: la orden nueva entra sola y se resalta");
  check(/^\(\d\) /.test(await page.title()), "órdenes: la pestaña cuenta lo pendiente");
  await revisar(page, "ordenes");
  await page.getByRole("button", { name: "Atendido" }).click();
  await sale(page.getByText("Ninguna mesa está llamando."), "órdenes: el llamado se atiende");

  await page.goto(`${BASE}/dashboard/cocina`);
  await revisar(page, "cocina");
  await page.getByRole("button", { name: "Empezar a preparar" }).click();
  await sale(aviso(page, "Mesa 1: «En preparación»"), "cocina: avisa el cambio");
  await revisar(page, "cocina-aviso");
  await page.getByRole("button", { name: "Deshacer" }).click();
  await sale(page.getByRole("button", { name: "Empezar a preparar" }), "cocina: deshacer devuelve la orden");

  await page.getByRole("button", { name: "Pantalla completa" }).click();
  await page.getByRole("button", { name: "Empezar a preparar" }).click();
  await page.waitForTimeout(400);
  const dentro = await page.evaluate(() => !document.fullscreenElement || document.fullscreenElement.textContent.includes("Deshacer"));
  check(dentro, "cocina: en pantalla completa también se ve «Deshacer»");
  await page.getByRole("button", { name: "Deshacer" }).click();
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());

  await page.goto(`${BASE}/dashboard/menu`);
  await revisar(page, "menu");
  await page.getByRole("button", { name: "Marcar agotado" }).first().click();
  await sale(aviso(page, "agotado, ya no se puede pedir"), "menú: avisa el agotado");
  await page.getByRole("button", { name: "Deshacer" }).click();
  await sale(aviso(page, "disponible otra vez"), "menú: deshacer el agotado");
  const agotados = await srv.db.query("select count(*)::int as n from public.products where tenant_id = $1 and not is_available", [A]);
  check(agotados.rows[0].n === 0, "base: nada quedó agotado");
  await page.getByRole("button", { name: "Editar Casado con pollo" }).click();
  await revisar(page, "menu-editar");

  await page.goto(`${BASE}/dashboard/settings`);
  await page.getByLabel("Teléfono").fill("2222-3333");
  await page.getByRole("button", { name: "Guardar configuración" }).click();
  await sale(aviso(page, "Cambios guardados. Ya se ven en tu carta."), "configuración: avisa al guardar");
  await revisar(page, "configuracion");

  await srv.db.query("update public.orders set status = 'preparing' where tenant_id = $1", [A]);
  await srv.db.query("update public.orders set status = 'ready' where tenant_id = $1", [A]);
  await srv.db.query("update public.orders set status = 'delivered' where tenant_id = $1", [A]);
  for (const [ruta, nombre] of [["", "resumen"], ["/reports", "reportes"], ["/tables", "mesas"], ["/tables/imprimir", "mesas-imprimir"]]) {
    await page.goto(`${BASE}/dashboard${ruta}`);
    await page.locator("h1").first().waitFor();
    await revisar(page, nombre);
  }
  await page.goto(`${BASE}/dashboard`);
  check((await page.getByRole("heading", { name: "Dejá tu local listo" }).count()) === 0, "local que opera: la guía ya no sale");
  const cifras = (await page.getByRole("region", { name: "Cifras de hoy" }).innerText()).replace(/\s/g, " ");
  check(/4 700/.test(cifras) && !/5 170/.test(cifras), `resumen: vendido hoy va sin el servicio, como en Reportes; dio ${cifras}`);
  check((await page.title()) === "Resumen · DataFud", `resumen: la pestaña dice dónde está, dio ${await page.title()}`);

  // Teléfono: barra de abajo y hoja «Más».
  await page.setViewportSize(MOVIL);
  await page.getByRole("navigation", { name: "Accesos rápidos" }).getByRole("link", { name: "Órdenes" }).click();
  await page.waitForURL(/\/orders/);
  ok.push("teléfono: la barra de abajo navega");
  await page.getByRole("button", { name: "Más" }).click();
  const hoja = page.getByRole("dialog", { name: "Menú del panel" });
  await sale(hoja, "teléfono: «Más» abre la hoja");
  await revisar(page, "mas");
  await page.setViewportSize(MOVIL);
  await page.keyboard.press("Escape");
  check(await page.getByRole("button", { name: "Más" }).evaluate((b) => b === document.activeElement), "teléfono: al cerrar, el foco vuelve a «Más»");
  await page.context().close();

  // 3) Panel interno.
  const admin = await entrar("admin@datafud.test", "/admin");
  for (const ruta of ["", "/tenants", "/payments", "/charges", "/plans"]) {
    await admin.goto(`${BASE}/admin${ruta}`);
    await admin.locator("h1").first().waitFor();
    check((await admin.getByText("Esta página no cargó").count()) === 0, `admin${ruta}: carga`);
    await revisar(admin, `admin${ruta}`);
  }
  await admin.goto(`${BASE}/admin/charges`);
  await admin.getByRole("button", { name: "Registrar cargo" }).click();
  await sale(aviso(admin, "Cargo registrado."), "admin: avisa el cargo");

  // 4) Nada se escapó a otra base y ninguna consulta quedó sin atender.
  check(srv.stats.pedidos > 50, "todo pasó por la base local");
  check(srv.stats.errores.length === 0, `base local sin errores${srv.stats.errores.length ? ` → ${srv.stats.errores.join(" | ")}` : ""}`);
} catch (e) {
  fallas.push(`se cortó: ${e.message}`);
  if (capturas) for (const c of browser.contexts()) for (const [i, p] of c.pages().entries()) await p.screenshot({ path: `${capturas}/corte-${i}.png` }).catch(() => {});
} finally {
  await browser.close();
  app.kill();
  await srv.cerrar();
}

for (const o of ok) console.log(`  ok   ${o}`);
for (const f of fallas) console.log(`  FALLA ${f}`);
console.log(fallas.length ? `panel: ${fallas.length} fallas` : `panel: ok (${ok.length} comprobaciones)`);
process.exitCode = fallas.length ? 1 : 0;
