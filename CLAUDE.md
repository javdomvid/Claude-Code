# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What is here

`kura/` holds **KURA.**, a personal-finance web app (subscriptions, fixed living costs, payslips, investments). It runs as a private multi-file claude.ai artifact: plain HTML, CSS and ES modules with relative imports, no framework, no build step. UI copy, identifiers and comments are in Spanish.

**This repository is public.** Never commit real financial data: the artifact's database contents, statements, payslips, positions, or the one-off migration from the old app. That material lives only in the owner's private project files; `.gitignore` blocks `kura/migration/`, `datos-reales*.json` and test screenshots. Tests use invented data (`kura/test/datos-demo.json`).

## Commands

There is no build or lint step: `kura/app/` is published as-is.

Tests drive the app in Chromium with Playwright and a simulated Claude runtime (`kura/test/mock.js`: in-memory db, fixed Alpha Vantage prices, fake downloads). Playwright and Chromium are preinstalled in Claude's cloud environment; elsewhere run `npm i -g playwright && npx playwright install chromium`. Each script exits with code 1 on any failed check.

```sh
node kura/test/calc.js       # pure calc, no browser: payday rule, month bar, cycle roll-forward
node kura/test/run.js        # every screen: expected Home figures, horizontal overflow, console errors
node kura/test/interact.js   # end-to-end: carousel, edit + save only changed fields, validation, undo, new payslip, inline search, day/night toggle, download, delete
node kura/test/estados.js    # no database, Alpha Vantage daily limit, connector needs re-auth
node kura/test/escritorio.js # desktop app: the install card in each install state, icon and window size inside the app
node kura/test/calc.js && node kura/test/run.js && node kura/test/interact.js && node kura/test/estados.js && node kura/test/escritorio.js   # all
```

- One screen: `RUTAS=nominas node kura/test/run.js` (hash routes: inicio, plataformas, vida, nominas, inversiones, ajustes). `interact.js` is one sequential flow with no per-step filter.
- Variants: `W=360` (width), `BLOCK=1` (own font blocked, as on some Android viewers), `DARK=1`, `SHOTS=1` (screenshots to `kura/test/shots/`). Always check `W=360 BLOCK=1` after layout changes.
- Other data: `KURA_DATOS=/path/datos.json` with `{hoy, cifras, pruebas, precios, docs}` (or a bare list of `{path, data}` docs). `cifras` are strings that must appear on the Home (they depend on `hoy`, which also drives the month bar); `pruebas` names the rows the interaction test edits, breaks, deletes and searches.

Publishing goes through the claude-artifacts MCP server: `publish_files` with each file's `as` equal to its path under `kura/app/` (patch mode keeps unlisted files). Declared capabilities: `db` (owner-only rules), `mcp` (Alpha Vantage), `downloads`, `desktop` (installable as a Windows or Mac app from the Claude desktop app; no permissions, so no manifest tag) and `ui: {claims: "all"}` (no platform Share/Comment row: it is an app). `declare_capabilities` takes the whole declaration; declare a new capability before publishing the code that uses it. Data changes go through `db_write` (one doc per item, `ifVersion` for existing docs, at most 50 ops per call); the page never seeds or rewrites data on load.

## Architecture

- `index.html` loads `css/kura.css` and `js/app.js`: hash router, repaint on store changes (deferred while a field has focus) and when the day changes, scroll and focus kept across repaints, the two floating glass bars (top: logo, inline search, day/night toggle, account; bottom: sections with a label under each icon, and the + menu).
- `js/tema.js`: day/night. `auto` follows the host's `data-theme` (then the system); a manual choice is kept in `localStorage` (`kura.tema`) and applied as `color-scheme` on `<html>`, which every `light-dark()` token follows. `data-tema-ef` holds the effective theme.
- `js/escritorio.js`: the `desktop` capability. Outside the installed app only `install` exists, which drives the Ajustes card (install, open, or how to install from the Claude desktop app); inside the app window it sets the app icon (drawn on a 256 px canvas) and a constant window size. `install.request()` and `open()` must be called within the click.
- `js/store.js` is the only module that talks to the `db` capability. It subscribes once to six collections plus `app/meta` and `app/ajustes`, keeps everything in `estado`, batches repaints per animation frame (`avisar`) and shows nothing until every subscription has answered once. Writes (`crear`, `cambiar`, `restaurar`, `borrar`) stamp `origen` or `editado`.
- `js/market.js` reads live prices through the `mcp` capability: Alpha Vantage `GLOBAL_QUOTE` per `posiciones.simbolo` and `CURRENCY_EXCHANGE_RATE` USD→EUR, via `watchTool` with a 12 h cache, staggered 1.3 s apart (free tier: 25 calls a day, 1 per second); manual refresh at most every 30 min. Without prices the app falls back to each position's stored `valor`.
- `js/calc.js` is pure (no DOM): monthly normalisation per `ciclo`, totals, upcoming charges (past `proximo` dates roll forward by cycle), free money per month, savings ideas, the Home notices carousel (`avisosHome`), the portfolio (`cartera`) and the payday countdown: `diaDeCobro` (day 30, in February the last day; Saturday or Sunday moves it to the Friday before; on a Monday it may come the Friday before, returned as `antes`) and `cuentaAtras` for the Home month bar (days to payday on one side, share of the month done on the other).
- UI layers: `dom.js` (the `h()` builder; data always goes in as text nodes, never markup), `ui.js` (shared rows, cards, headers), `sheet.js` (bottom sheets, toasts, form fields, two-step delete), `editors.js` (create, edit, delete with undo), `avisos.js` (notice sheets, loose-charge review), `search.js` (inline search in the top bar; results in a panel under it, grouped by section, keyboard navigable), `charts.js` (HTML/CSS mini charts), `colores.js` (light/dark palettes), and `screens/` (`home`, `gastos` for both spending groups, `nominas`, `inversiones`, `ajustes` with the JSON backup download through the `downloads` capability).
- `css/kura.css`: tokens with `light-dark()` (the host sets the theme), components, animations only under `.anim`, `prefers-reduced-motion` respected. Text never sits in fixed heights because the font can fall back. Glass (`backdrop-filter`) only on the floating bars, never animated, with opaque fallbacks when it is unsupported or `prefers-reduced-transparency` is set. Prefix new class names (the month bar uses `mb-`): short names like `.mes` or `.marca` are already taken.

## Data model (artifact database, rules owner-only on every collection)

- `suscripciones/{id}`: `nombre, grupo ('plataformas'|'vida'), categoria, importe, ciclo ('mes'|'año'|'4 semanas'|'trimestre'|'semana'), proximo (YYYY-MM-DD|null), estado ('activa'|'pausada'|'cancelada'|'bloqueada'), canal, tarjeta, nota, accion, alerta, prioridad ('alta' = urgent card), renueva, temporal, etiquetaCobro`.
- `avisos/{id}`: `titulo, texto` (a leading "Pasos: 1) … 2) …" renders as steps), `tipo ('ahorro'|'aviso'|'pregunta'), estado ('abierto'|'resuelto'), ahorroAnual, suscripcion, corto, enlace ('sueltos' opens the loose-charge review)`.
- `nominas/{YYYY-MM}`: `mes, neto, estado ('real'|'estimada'), banco, nota`.
- `posiciones/{id}`: `nombre, ticker, tipo, broker, unidades, invertido, valor` (last stored value), `actualizado, simbolo` (Alpha Vantage symbol), `moneda ('EUR'|'USD')`. `historial/{posicion}_{fecha}`: `posicion, fecha, invertido, valor`.
- `movimientos/{YYYY-MM}_{slug}`: statement charges: `mes, concepto, importe, grupo, suscripcion` (null = loose charge to review), `cuenta, revisado`.
- `app/meta` (`esquema: 1`), `app/ajustes` (`nombre, nominaPorDefecto, diasProximos`, optional `diaCobro`: payday, 30 when absent).
