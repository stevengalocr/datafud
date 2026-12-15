# Vault-sync · 2026-12-15 · Equipo técnico: prueba e2e de los legales

Aplicado en vault: sí

### M-01 · Pruebas e2e de términos 1.4, privacidad 1.1 y enlace del formulario · commit 0b92e6b · rama `sistema-en-mesa-1-16`, sin publicar
**Pendientes.md** — Cerrado «Probar el equipo técnico en una tarea chica (Lía → Bruno → Inés → Alma) y ajustar las fichas de agente», hecho 2026-12-15 (la tarea fue esta prueba e2e).
**Pendientes-De-Proyectos.md** — Datafud: la misma línea marcada `[x]` con ` · hecho 2026-12-15 (…)`, en la misma corrida que `Pendientes.md`.
**Decisiones.md** — Sin decisiones nuevas.
**Seguridad.md** — Sin cambios.
**Otras páginas** — `Ficha-Tecnica.md`: «Estado actual» al 2026-12-15 (producción 1.9.0; rama 1.16.0 sin publicar hasta que Steven corra el esquema, `verify.sql` 59/59) y trampas 24 (`<!-- -->` en textos con variables de React: leer `textContent`) y 25 (el formulario de contacto depende de `RESEND_API_KEY`). Las fichas de agente no tienen «Trampas conocidas»: no se tocaron.
**log.md** — `## [2026-12-15] ingest | Equipo técnico: prueba e2e de los legales`
- Brief de Lía en `docs/plans/2026-12-15-e2e-legal-brief.md`; implementó Bruno; Inés aprobó sin Critical ni Important.
- Minor anotados, sin arreglar: versión duplicada en el ternario de `scripts/e2e.mjs`; el resumen no cuenta las comprobaciones omitidas.
- Verificado por el controlador: `npm run build && npm run test:e2e` → «e2e: ok (27 comprobaciones)», 1 omitida.
