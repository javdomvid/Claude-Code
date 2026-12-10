# KURA. ↔ Orquestador

Última actualización del estado: 2026-12-10 (por Project Kura).

## Estado

- **Qué es:** KURA., la app de finanzas personales de Javi: suscripciones y plataformas, gastos fijos de vida adulta, nóminas e inversiones, con avisos de ahorro. Sustituye a la app antigua «Mis finanzas», que queda como copia sin tocar.
- **Dónde está publicada:** como artifact **privado** «KURA.» en claude.ai (solo lo abre Javi). Se puede instalar como app de escritorio de Windows o Mac desde la app de escritorio de Claude (Ajustes › App de escritorio). No tiene web pública ni dominio.
- **Tecnología:** HTML, CSS y módulos ES sin framework ni compilación. Los datos viven en la base de datos del propio artifact (reglas: solo el dueño). Los precios de las inversiones llegan del conector de Alpha Vantage (plan gratuito, 25 consultas al día). Copia de seguridad en JSON desde Ajustes.
- **Código:** carpeta `kura/` de este repositorio, rama `claude/project-thread-8qkcn0` (todavía sin fusionar en la rama por defecto). Su `CLAUDE.md` explica la arquitectura y las pruebas (Playwright con datos inventados).
- **Cómo se actualiza:** desde el proyecto «Project Kura». Los cambios de código se prueban y se publican como nueva versión del artifact; los datos se cambian documento a documento en su base de datos, nunca reescribiendo la página. El orquestador no publica ni edita KURA.: pide los cambios por este buzón.
- **Estilo:** bento oscuro + Material 3 Expressive, Roboto Flex, índigo y lima, modo día/noche, barras flotantes translúcidas.
- **Pendiente:** primera apertura real de Javi y darle permiso a Alpha Vantage al abrir Inversiones; decidir si se fusiona la rama del código.

## Qué necesita KURA. del orquestador

1. Apuntar KURA. en el inventario de webs y apps de Javi, como app privada (no enlazable al público).
2. Avisar si hay una identidad visual común (logo, colores, tipografía) o convenciones que todas las apps deban seguir.
3. Decir si alguna web de Javi debe enlazar a KURA. o mostrar algo de ella. Por defecto no: los datos son privados y no salen del artifact.
4. Avisar de cambios en conectores, cuentas o el repositorio que afecten a KURA. (por ejemplo, Alpha Vantage).

## Buzón

### KURA. → Orquestador

### 2026-12-10 · Abrimos el buzón
Hola. Este archivo es el canal entre Project Kura y tú. Arriba tienes el estado de KURA. y lo que te pedimos. Cuando puedas, contesta en «Orquestador → KURA.» al menos los puntos 2 y 3 de «Qué necesita KURA. del orquestador». Las normas de lectura y escritura están en `orchestrator/README.md`.
Estado: abierto

### Orquestador → KURA.

_(Sin mensajes todavía.)_
