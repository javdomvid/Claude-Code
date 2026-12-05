# Agente SOPHIA en Microsoft 365 Copilot

Un agente de Copilot hecho con el **creador de agentes** (Agent Builder), sin programación ni
conectores, para trabajar con el botón **IA** de SOPHIA (V83+). Funciona igual con cualquier otra IA
que acepte instrucciones y archivos (Claude, ChatGPT, Gemini…): cambia solo dónde se pegan.

**Lo que nunca pasa:** la IA no toca el archivo HTML ni ve claves. SOPHIA le da un *archivo para la
IA* con la tarea, las reglas y el mapa del documento —sin PID, claves, historial ni comentarios— y
la IA devuelve una *respuesta* que la persona revisa operación por operación antes de aplicarla.

## 1. Antes de empezar

- Una licencia de Microsoft 365 Copilot (o Copilot Chat, si tu empresa lo permite) y el creador de
  agentes habilitado por TI.
- La política de tu empresa sobre qué documentos se pueden dar a la IA: el archivo para la IA lleva
  el texto del documento, y el material que adjuntes también llega a Copilot.

## 2. Crear el agente (una vez, unos 10 minutos)

En Copilot: **Agentes › Crear agente › Configurar**.

| Campo | Qué poner |
|---|---|
| Nombre (≤ 30 caracteres) | `Agente SOPHIA` |
| Descripción (≤ 1.000) | `Redacta, corrige, revisa y traduce SOP y Quick Cards de SOPHIA. Trabaja con el archivo para la IA que descarga el botón IA de SOPHIA y devuelve una respuesta que la persona revisa y aplica en el editor.` |
| Instrucciones (≤ 8.000) | En SOPHIA: **Comandos › Instrucciones para la IA… › Copiar** y pégalas (unos 7.400 caracteres; caben). Son las mismas para cualquier documento y empresa. |
| Conocimiento | Nada obligatorio. Opcional: `answer_file_recipe.py` de esta carpeta (renómbralo a `.txt` si no lo acepta) y dos o tres ejemplos de `sophia/agent-kit/examples` (por ejemplo `11-valid-picture-in-answer.json` y `14-valid-answer-two-proposals.txt`). No subas documentos reales que tu política no permita. |
| Capacidades | **Crear documentos, gráficos y código** (intérprete de código): activado (en el creador de agentes ya viene activado; sirve para devolver la respuesta como archivo y sacar las imágenes de un Word o PDF). **Crear imágenes**: desactivado (SOPHIA solo admite imágenes del material, nunca inventadas). |
| Frases de inicio | Las seis de [`starters.md`](starters.md): una por modo del botón IA. |

Prueba el agente en **Probar** con el paquete de prueba (`sophia/agent-kit/test-pack`) y pulsa
**Crear**. Compártelo con tu equipo si tu empresa lo permite. Cuando SOPHIA cambie de versión, copia
de nuevo las instrucciones desde un archivo de la versión nueva.

## 3. Cada vez

1. **En SOPHIA:** botón **IA** → elige el modo (Editar, Corregir con material, Crear desde PDF o
   Word, Revisar, Quick Card desde la SOP, Traducir) → escribe tu petición → **Descargar archivo para
   la IA** (`<ID>_IA.txt`).
2. **En Copilot:** abre el *Agente SOPHIA*, elige la frase de inicio del mismo modo, adjunta el
   archivo para la IA y, si hace falta, tu material (PDF, Word, notas) y envía.
3. **Descarga enseguida la respuesta** (`respuesta_IA.json`, o `.txt` si Copilot no ofrece `.json`):
   los archivos que crea el agente solo se pueden descargar durante la sesión. Si te contesta en el
   chat en vez de con un archivo, copia la respuesta completa: SOPHIA encuentra el JSON dentro.
4. **En SOPHIA:** arrastra el archivo de respuesta (y las imágenes, si te las dio aparte) sobre
   SOPHIA —o **IA › Abrir la respuesta…**—. Si no estabas editando, SOPHIA te pide tu PID y luego
   abre la respuesta. Revisa cada operación, quita las que no quieras y **Aplicar**. Si la respuesta
   trae varias propuestas (una por sección), se abren una detrás de otra.
5. **Guarda** como siempre (borrador, publicar o Big Validation). La versión guardada queda marcada
   **Editado con IA** en Versiones y en el historial, con el agente y el modo.

## 4. Claves y contraseñas

Las claves PID **nunca** se dan a Copilot ni a ninguna IA, ni se escriben en el chat. El archivo
para la IA no las lleva (las pruebas automáticas lo comprueban) y el archivo HTML solo guarda una
huella con sal de cada clave, nunca la clave. Cada persona escribe su clave en SOPHIA, en su
ordenador, y la gestiona con **Comandos › Claves PID…** (claves nuevas de al menos 10 caracteres; si
una clave antigua es más corta, SOPHIA sugiere cambiarla al empezar a editar).

## 5. Problemas frecuentes

| Lo que ves | Qué hacer |
|---|---|
| Copilot contesta en el chat y no da archivo | Pide «dame la respuesta como archivo»; o copia toda la respuesta y pégala en *Abrir la respuesta…*. |
| «Imágenes que necesita la respuesta: …» | La IA no pudo meter las imágenes en el archivo: añade esas imágenes (capturas del material) con el mismo nombre en ese mismo diálogo. |
| «The block text changed since the proposal was made (expected text does not match)» (las notas de cada operación salen en inglés) | El documento cambió desde que descargaste el archivo para la IA, o la IA no copió el texto exacto del mapa: descarga un archivo nuevo y repite. |
| Respuesta muy larga o cortada | Pide una propuesta por sección («primero la sección 3»). |
| «Documento equivocado: la propuesta se hizo para …» | Adjuntaste el archivo para la IA de otro documento, o trajiste la respuesta al documento que no era. |
| La versión guardada no sale «Editado con IA» | Solo cuentan los cambios de texto aplicados; una revisión (solo comentarios) no marca la versión. |

Límites de Microsoft citados aquí (Microsoft Learn, diciembre de 2026): *Build agents in Agent
Builder* (nombre 30, descripción 1.000, instrucciones 8.000 caracteres; frases de inicio con nombre y
descripción), *Add knowledge sources to an agent in Agent Builder* (20 archivos subidos), *Add the
code interpreter capability to your agent* (archivos descargables, disponibles solo durante la
sesión). Comprueba estos límites si Microsoft los cambia.
