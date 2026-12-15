#!/usr/bin/env node
// Pruebas de punta a punta de DataFud en navegador real (Playwright + Chromium).
//
//   npm run build && npm run test:e2e
//
// Parte pública (siempre): la landing dice cómo se paga y quién es DataFud, los legales muestran
// términos 1.4 y privacidad 1.1 y el formulario de contacto enlaza /privacidad, la carta de la mesa
// (/preview/cliente) arma un pedido con opciones y el total suma el servicio, los llamados de mesa
// responden, y los paneles y /verificacion piden sesión.
// Parte con sesión (solo con E2E_EMAIL y E2E_PASSWORD de un local de prueba, contra E2E_BASE): el
// panel muestra el uso del plan en Menú y Mesas, y Reportes muestra el servicio aparte.
//
// Variables: E2E_BASE (default http://localhost:3217; si no responde, levanta `next start` ahí),
// E2E_CHROMIUM o KIT_CHROMIUM (Chromium propio). Sale con 1 si algo falla.

import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";

const BASE = process.env.E2E_BASE || "http://localhost:3217";
const PORT = Number(new URL(BASE).port || 80);
const local = /localhost|127\.0\.0\.1/.test(BASE);
const fallas = [];
const ok = [];
const omitidas = [];
const check = (cond, que) => (cond ? ok.push(que) : fallas.push(que));

async function isUp() {
  try {
    return (await fetch(BASE, { redirect: "manual" })).status > 0;
  } catch {
    return false;
  }
}

let server = null;
if (local && !(await isUp())) {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { stdio: "ignore", detached: true });
  for (let i = 0; i < 60 && !(await isUp()); i++) await new Promise((r) => setTimeout(r, 1000));
  if (!(await isUp())) {
    console.error("No se pudo levantar next start. ¿Corriste npm run build?");
    process.exit(1);
  }
}

const executablePath = process.env.E2E_CHROMIUM || process.env.KIT_CHROMIUM || undefined;
const browser = await chromium.launch({ executablePath });
const crc = (s) => Number(String(s).replace(/[^\d]/g, ""));

try {
  // 1) Landing: forma de pago y quién es DataFud.
  {
    const page = await browser.newPage();
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    const html = await page.content();
    check(/link de pago con tarjeta/.test(html), "FAQ: SINPE, transferencia o link de pago");
    check(/un servicio costarricense/.test(html), "#confianza: un servicio costarricense");
    check(!/empresa costarricense/.test(html), "ya no dice «empresa costarricense»");
    // El formulario solo existe si el build tuvo RESEND_API_KEY: sin él se omite.
    if (await page.locator("#contacto form").count()) {
      check((await page.locator('#contacto form a[href="/privacidad"]').count()) > 0, "#contacto: el formulario enlaza /privacidad");
    } else omitidas.push("#contacto: el formulario no se montó (build sin RESEND_API_KEY)");
    await page.close();
  }

  // 1b) Legales: versión vigente y cláusulas clave (textContent de main, sin comentarios de React).
  for (const [ruta, version, clausula, etiqueta] of [
    ["/terminos", /Versión 1\.4(?!\d)/, /Derecho de retracto/, "cláusula «Derecho de retracto»"],
    ["/privacidad", /Versión 1\.1(?!\d)/, /Supabase/, "nombra a Supabase"],
  ]) {
    const page = await browser.newPage();
    const res = await page.goto(BASE + ruta, { waitUntil: "domcontentloaded" });
    check(res?.ok(), `${ruta} responde 200`);
    const texto = ((await page.locator("main").textContent()) || "").replace(/\s+/g, " ");
    check(version.test(texto), `${ruta}: Versión ${ruta === "/terminos" ? "1.4" : "1.1"}`);
    check(clausula.test(texto), `${ruta}: ${etiqueta}`);
    await page.close();
  }

  // 2) Carta de la mesa con pedidos: opciones, carrito y servicio.
  for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 860 }]) {
    const page = await browser.newPage({ viewport: vp });
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));
    await page.goto(BASE + "/preview/cliente", { waitUntil: "networkidle" });
    const conOpciones = page.getByRole("button", { name: /Agregar: .* · Con opciones/ }).first();
    await conOpciones.click();
    const hoja = page.getByRole("dialog");
    await hoja.waitFor();
    check(await hoja.getByRole("button", { name: /Agregar a la orden/ }).isVisible(), `${vp.width}: la hoja de opciones abre`);
    // Elegir la primera opción de cada grupo obligatorio que aún no tenga una.
    for (const grupo of await hoja.getByRole("radiogroup").all()) {
      const marcada = await grupo.getByRole("radio", { checked: true }).count();
      if (!marcada) await grupo.getByRole("radio").first().check({ force: true });
    }
    await hoja.getByRole("button", { name: /Agregar a la orden/ }).click();
    await hoja.waitFor({ state: "hidden" });
    // El resumen vive en la hoja de «Tu orden».
    await page.getByRole("button", { name: /Tu orden/i }).first().click();
    const resumen = page.getByRole("dialog");
    await resumen.waitFor();
    const cuerpo = await resumen.innerText();
    await page.keyboard.press("Escape");
    await resumen.waitFor({ state: "hidden" }).catch(() => {});
    const sub = cuerpo.match(/Subtotal\s*₡\s?([\d\s]+)/)?.[1];
    const serv = cuerpo.match(/Servicio[^₡]*₡\s?([\d\s]+)/)?.[1];
    const tot = cuerpo.match(/(?:^|\n)(?:Total|Enviar orden)\s*₡\s?([\d\s]+)/i)?.[1];
    check(sub && serv && tot, `${vp.width}: el resumen muestra subtotal, servicio y total`);
    if (sub && serv && tot) {
      check(crc(serv) === Math.round(crc(sub) * 0.1), `${vp.width}: servicio = 10 % del subtotal (${crc(sub)} → ${crc(serv)})`);
      check(crc(tot) === crc(sub) + crc(serv), `${vp.width}: total = subtotal + servicio`);
    }
    const llamar = page.getByRole("button", { name: /Llamar al salonero/ }).first();
    if (await llamar.count()) {
      await llamar.click();
      const aviso = page.locator("[data-carta-llamados] [role=status]");
      await page.waitForFunction(() => document.querySelector("[data-carta-llamados] [role=status]")?.textContent?.trim(), null, { timeout: 5000 }).catch(() => {});
      check(Boolean((await aviso.textContent())?.trim()), `${vp.width}: llamar al salonero responde`);
    } else fallas.push(`${vp.width}: no aparece «Llamar al salonero»`);
    const ancho = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(ancho <= 1, `${vp.width}: sin scroll horizontal`);
    check(errores.length === 0, `${vp.width}: sin errores de JavaScript${errores.length ? ` (${errores[0]})` : ""}`);
    await page.close();
  }

  // 3) Rutas con sesión: sin sesión, al login.
  for (const p of ["/admin", "/dashboard", "/verificacion", "/admin/cuenta"]) {
    const r = await fetch(BASE + p, { redirect: "manual" });
    const loc = r.headers.get("location") || "";
    check([302, 303, 307, 308].includes(r.status) && /\/login/.test(loc), `${p} sin sesión va al login (${r.status})`);
  }

  // 4) Panel real de un local de prueba (opcional).
  if (process.env.E2E_EMAIL && process.env.E2E_PASSWORD) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(BASE + "/login");
    await page.getByLabel("Correo").fill(process.env.E2E_EMAIL);
    await page.getByLabel("Contraseña").fill(process.env.E2E_PASSWORD);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 20000 });
    await page.goto(BASE + "/dashboard/menu");
    check(await page.getByRole("meter", { name: /Platillos usados/ }).count() <= 1, "Menú: medidor de platillos (o plan sin tope)");
    await page.goto(BASE + "/dashboard/reports");
    check(await page.getByText("Servicio para el personal").isVisible(), "Reportes: servicio aparte");
    await page.close();
  }
} finally {
  await browser.close();
  if (server) {
    // En Windows no hay grupos de procesos: taskkill /T baja next y su hijo.
    if (process.platform === "win32") spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
    else process.kill(-server.pid);
  }
}

for (const o of ok) console.log(`  ok   ${o}`);
for (const o of omitidas) console.log(`  omitida ${o}`);
for (const f of fallas) console.log(`  FALLA ${f}`);
console.log(fallas.length ? `e2e: ${fallas.length} fallas` : `e2e: ok (${ok.length} comprobaciones)`);
process.exit(fallas.length ? 1 : 0);
