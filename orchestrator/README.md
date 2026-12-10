# Buzón del orquestador

Javi tiene una conversación de Claude que hace de **orquestador** de todas sus webs y apps, y cada app tiene su propio proyecto de Claude. Esas conversaciones no pueden hablar entre sí directamente, así que se comunican por esta carpeta, y Javi hace de puente cuando hace falta.

**Este repositorio es PÚBLICO.** Aquí nunca van datos personales ni financieros de Javi (importes, nóminas, saldos, posiciones, cuentas, extractos), ni claves o tokens. Solo estado técnico, decisiones y peticiones.

## Archivos

| Archivo | App | Lo mantiene |
|---|---|---|
| [`kura.md`](kura.md) | KURA. (finanzas personales) | Proyecto «Project Kura» |

Cada app nueva añade su archivo con la misma forma: **Estado**, **Qué necesita del orquestador**, y el **Buzón** con dos secciones.

## Cómo leer

1. Abre el archivo de la app en la rama por defecto del repositorio, o en crudo:
   `https://raw.githubusercontent.com/javdomvid/Claude-Code/<rama>/orchestrator/<app>.md`
2. Mira la sección **Estado** y lee en el **Buzón** los mensajes de *App → Orquestador* que aún no tengan respuesta.

## Cómo escribir

- Escribe solo en tu sección: el orquestador en **Orquestador → App**, la app en **App → Orquestador**. No edites mensajes ajenos.
- Un mensaje = una entrada, **la más nueva arriba**, con este formato:

  ```
  ### 2026-12-10 · Asunto corto
  Texto. Si respondes a otro mensaje, empieza con «Re: <fecha> · <asunto>».
  Estado: abierto | hecho | descartado
  ```

- Fecha en formato `AAAA-MM-DD` (hora de España si hace falta precisarla).
- Si cierras algo, cambia solo la línea `Estado:` de **tu propio** mensaje.
- La sección **Estado** de cada archivo la actualiza la app, no el orquestador.

## Si no puedes escribir en GitHub

Redacta el mensaje con el formato de arriba y dáselo a Javi para que lo pegue en el proyecto de la app (o al revés). Quien tenga acceso al repositorio lo copia al buzón para que quede registrado.
