#!/usr/bin/env node
/**
 * Muestra para un prospecto (1.16.0): capturas de cómo se vería SU carta, sin publicar nada.
 *
 *   node scripts/muestra-prospecto.mjs muestra-<local> [--dir entregas/muestras/<local>] [--puerto 3178]
 *
 * Lee `menu.csv` y `carta.json` de la carpeta (el mismo formato que `carta-nueva.mjs`, ver
 * `docs/ventas/MUESTRA-PROSPECTO.md`; normalmente 3 a 6 platillos), arma la carta en esta copia
 * del repo, la abre con `next dev` en un puerto propio y guarda en la misma carpeta:
 *
 *   muestra-1-portada.png   la carta en un teléfono (390 × 844), arriba
 *   muestra-2-platillos.png la lista de platillos
 *   muestra-3-ingles.png    la misma carta en inglés (si carta.json trae "en")
 *   muestra-completa.png    la carta entera, para mandar como una sola imagen
 *
 * Al final **siempre** deshace la carta (`carta-borrar.mjs --fixture`) y comprueba que en git no
 * quedó nada: una muestra nunca se commitea ni se publica (es el menú de un local que todavía no
 * es cliente). Por eso el slug tiene que empezar con `muestra-` y la carpeta vive en `entregas/`,
 * que está en `.gitignore`. Una muestra no lleva `codigo_qr`.
 *
 * Chromium como en carta-kit: `KIT_CHROMIUM`, `/opt/pw-browsers/chromium` o el de Playwright.
 */

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { correr, fallar, parseArgs } from "./carta-lib.mjs";

const RUTAS_DE_CARTAS = ["src/content/cartas", "src/content/qr.ts", "public/cartas"];

const esArchivo = (p) => {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
};

function chromiumPath() {
  if (process.env.KIT_CHROMIUM) return process.env.KIT_CHROMIUM;
  if (esArchivo("/opt/pw-browsers/chromium")) return "/opt/pw-browsers/chromium";
  return undefined;
}

/** Cambios de git en las rutas de cartas (para no tocar ni dejar nada). */
function cambiosEnCartas() {
  const r = spawnSync("git", ["status", "--porcelain", "--", ...RUTAS_DE_CARTAS], { encoding: "utf8" });
  if (r.status !== 0) fallar(`git status falló: ${r.stderr}`);
  return r.stdout.trim();
}

function node(args) {
  const r = spawnSync(process.execPath, args, { stdio: "inherit" });
  return r.status === 0;
}

function apagar(server) {
  if (!server?.pid) return;
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  else {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      server.kill();
    }
  }
}

async function arriba(url) {
  try {
    const r = await fetch(url, { redirect: "manual" });
    return r.status === 200;
  } catch {
    return false;
  }
}

await correr(async () => {
  const args = parseArgs(process.argv.slice(2));
  const slug = args._[0];
  if (!slug || !/^muestra-[a-z0-9-]+$/.test(slug)) {
    fallar("El slug de una muestra empieza con «muestra-» y va en minúscula, sin tildes ni espacios.\n       node scripts/muestra-prospecto.mjs muestra-<local>");
  }
  const dir = args.dir || path.join("entregas", "muestras", slug.slice("muestra-".length));
  const puerto = Number(args.puerto || 3178);
  for (const f of ["menu.csv", "carta.json"]) {
    if (!existsSync(path.join(dir, f))) fallar(`No existe ${path.join(dir, f)}. Ver docs/ventas/MUESTRA-PROSPECTO.md.`);
  }
  const meta = JSON.parse(readFileSync(path.join(dir, "carta.json"), "utf8"));
  if (meta.codigo_qr) fallar(`${dir}/carta.json: una muestra no lleva codigo_qr (los códigos impresos son solo de clientes).`);
  if (cambiosEnCartas()) {
    fallar("Hay cambios sin commitear en las cartas (src/content/cartas, src/content/qr.ts o public/cartas). Guardalos o descartalos antes: la muestra se arma y se borra sobre esas rutas.");
  }

  const sinFotos = !existsSync(path.join(dir, "fotos"));
  let server = null;
  let armada = false;
  try {
    console.log(`· Armando la carta ${slug} (sin publicar)…`);
    if (!node(["scripts/carta-nueva.mjs", slug, "--dir", dir, ...(sinFotos ? ["--sin-fotos"] : [])])) {
      fallar("carta-nueva.mjs no pudo armar la muestra (el error está arriba).");
    }
    armada = true;

    const base = `http://127.0.0.1:${puerto}`;
    if (await arriba(`${base}/`)) fallar(`El puerto ${puerto} ya está ocupado. Usá --puerto con otro.`);
    console.log(`· Levantando next dev en :${puerto} (la primera carga tarda un poco)…`);
    server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", String(puerto)], {
      stdio: "ignore",
      detached: process.platform !== "win32",
    });
    const url = `${base}/c/${slug}`;
    for (let i = 0; i < 180 && !(await arriba(url)); i++) await new Promise((r) => setTimeout(r, 1000));
    if (!(await arriba(url))) fallar(`La carta no respondió en ${url}.`);

    mkdirSync(dir, { recursive: true });
    const browser = await chromium.launch({ executablePath: chromiumPath() });
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      await page.goto(url, { waitUntil: "networkidle" });
      // El indicador de Next en modo desarrollo no va en una captura para un cliente.
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(dir, "muestra-1-portada.png") });
      await page.evaluate(() => window.scrollTo(0, Math.round(window.innerHeight * 0.75)));
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(dir, "muestra-2-platillos.png") });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: path.join(dir, "muestra-completa.png"), fullPage: true });
      const en = page.getByRole("button", { name: "English" });
      if (await en.count()) {
        await en.click();
        await page.waitForTimeout(600);
        await page.screenshot({ path: path.join(dir, "muestra-3-ingles.png") });
      }
    } finally {
      await browser.close();
    }
    console.log(`\nListo. Capturas en ${dir}:\n  muestra-1-portada.png · muestra-2-platillos.png · muestra-completa.png${meta.idiomas?.includes("en") ? " · muestra-3-ingles.png" : ""}`);
  } finally {
    apagar(server);
    if (armada) {
      console.log("· Deshaciendo la muestra (no se publica)…");
      node(["scripts/carta-borrar.mjs", slug, "--fixture"]);
    }
    const quedan = cambiosEnCartas();
    if (quedan) {
      console.error(`\nATENCIÓN: quedaron cambios en las cartas; revisalos y descartalos a mano antes de commitear:\n${quedan}`);
      process.exitCode = 1;
    }
  }
});
