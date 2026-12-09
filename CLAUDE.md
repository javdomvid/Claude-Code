# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What is here

`kura/` holds **KURA.**, a personal-finance web app (subscriptions, fixed living costs, payslips, investments). It runs as a private multi-file claude.ai artifact: plain HTML, CSS and ES modules with relative imports, no framework, no build step. UI copy, identifiers and comments are in Spanish.

**This repository is public.** Never commit real financial data: the artifact's database contents, statements, payslips, positions, or the one-off migration from the old app. That material lives only in the owner's private project files; `.gitignore` blocks `kura/migration/`, `datos-reales*.json` and test screenshots. Tests use invented data (`kura/test/datos-demo.json`).

## Commands

There is no build or lint step: `kura/app/` is published as-is.

Tests drive the app in Chromium with Playwright and a simulated Claude runtime (`kura/test/mock.js`: in-memory db, fixed Alpha Vantage prices, fake downloads). Playwright and Chromium are preinstalled in Claude's cloud environment; elsewhere run `npm i -g playwright && npx playwright install chromium`. Each script exits with code 1 on any failed check.

```sh
node kura/test/run.js        # every screen: expected Home figures, horizontal overflow, console errors
node kura/test/interact.js   # end-to-end: carousel, edit + save only changed fields, validation, undo, new payslip, search, download, delete
node kura/test/estados.js    # no database, Alpha Vantage daily limit, connector needs re-auth
node kura/test/run.js && node kura/test/interact.js && node kura/test/estados.js   # all
```

- One screen: `RUTAS=nominas node kura/test/run.js` (hash routes: inicio, plataformas, vida, nominas, inversiones, ajustes). `interact.js` is one sequential flow with no per-step filter.
- Variants: `W=360` (width), `BLOCK=1` (own font blocked, as on some Android viewers), `DARK=1`, `SHOTS=1` (screenshots to `kura/test/shots/`). Always check `W=360 BLOCK=1` after layout changes.
- Other data: `KURA_DATOS=/path/datos.json` with `{hoy, cifras, pruebas, precios, docs}` (or a bare list of `{path, data}` docs). `cifras` are strings that must appear on the Home; `pruebas` names the rows the interaction test edits, breaks, deletes and searches.

Publishing goes through the claude-artifacts MCP server: `publish_files` with each file's `as` equal to its path under `kura/app/` (patch mode keeps unlisted files). Data changes go through `db_write` (one doc per item, `ifVersion` for existing docs, at most 50 ops per call); the page never seeds or rewrites data on load.

## Architecture

- `index.html` loads `css/kura.css` and `js/app.js`: hash router, repaint on store changes (deferred while a field has focus), scroll and focus kept across repaints, the + menu and the search button.
- `js/store.js` is the only module that talks to the `db` capability. It subscribes once to six collections plus `app/meta` and `app/ajustes`, keeps everything in `estado`, batches repaints per animation frame (`avisar`) and shows nothing until every subscription has answered once. Writes (`crear`, `cambiar`, `restaurar`, `borrar`) stamp `origen` or `editado`.
- `js/market.js` reads live prices through the `mcp` capability: Alpha Vantage `GLOBAL_QUOTE` per `posiciones.simbolo` and `CURRENCY_EXCHANGE_RATE` USD→EUR, via `watchTool` with a 12 h cache, staggered 1.3 s apart (free tier: 25 calls a day, 1 per second); manual refresh at most every 30 min. Without prices the app falls back to each position's stored `valor`.
- `js/calc.js` is pure (no DOM): monthly normalisation per `ciclo`, totals, upcoming charges (past `proximo` dates roll forward by cycle), free money per month, savings ideas, the Home notices carousel (`avisosHome`) and the portfolio (`cartera`).
- UI layers: `dom.js` (the `h()` builder; data always goes in as text nodes, never markup), `ui.js` (shared rows, cards, headers), `sheet.js` (bottom sheets, toasts, form fields, two-step delete), `editors.js` (create, edit, delete with undo), `avisos.js` (notice sheets, loose-charge review), `search.js`, `charts.js` (HTML/CSS mini charts), `colores.js` (light/dark palettes), and `screens/` (`home`, `gastos` for both spending groups, `nominas`, `inversiones`, `ajustes` with the JSON backup download through the `downloads` capability).
- `css/kura.css`: tokens with `light-dark()` (the host sets the theme), components, animations only under `.anim`, `prefers-reduced-motion` respected. Text never sits in fixed heights because the font can fall back.

## Data model (artifact database, rules owner-only on every collection)

- `suscripciones/{id}`: `nombre, grupo ('plataformas'|'vida'), categoria, importe, ciclo ('mes'|'año'|'4 semanas'|'trimestre'|'semana'), proximo (YYYY-MM-DD|null), estado ('activa'|'pausada'|'cancelada'|'bloqueada'), canal, tarjeta, nota, accion, alerta, prioridad ('alta' = urgent card), renueva, temporal, etiquetaCobro`.
- `avisos/{id}`: `titulo, texto` (a leading "Pasos: 1) … 2) …" renders as steps), `tipo ('ahorro'|'aviso'|'pregunta'), estado ('abierto'|'resuelto'), ahorroAnual, suscripcion, corto, enlace ('sueltos' opens the loose-charge review)`.
- `nominas/{YYYY-MM}`: `mes, neto, estado ('real'|'estimada'), banco, nota`.
- `posiciones/{id}`: `nombre, ticker, tipo, broker, unidades, invertido, valor` (last stored value), `actualizado, simbolo` (Alpha Vantage symbol), `moneda ('EUR'|'USD')`. `historial/{posicion}_{fecha}`: `posicion, fecha, invertido, valor`.
- `movimientos/{YYYY-MM}_{slug}`: statement charges: `mes, concepto, importe, grupo, suscripcion` (null = loose charge to review), `cuenta, revisado`.
- `app/meta` (`esquema: 1`), `app/ajustes` (`nombre, nominaPorDefecto, diasProximos`).
