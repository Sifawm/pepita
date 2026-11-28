# Informe de comité · Pepita (auditoría UX/UI)

> Análisis estático de código + documentos (sin ejecutar la app). Comité de diseño, informe A.
> Fecha: 28 nov 2026 · Repositorio: `/home/fernando/Workspaces/pepita`
> Referencias leídas: `PRODUCT.md`, `DESIGN.md`, `.impeccable/design-full.md`, `docs/spec-v1.md`,
> `docs/decisions.md`, `src/screens/*`, `src/components/*`, `src/components/ui/*`, `src/index.css`,
> `App.tsx`, `db.ts`, `lib/utils.ts`, `i18n/*`, `index.html`, `vite.config.ts`.

## Veredicto

Pepita tiene una base de interacción excelente (la tarjeta-gesto, el anillo de 500 ms, el undo con
"Rehacer", el manejo de foco, `prefers-reduced-motion`, paridad i18n 492/492). El problema no es el
craft del bucle, es **dónde se coloca cada cosa**: el diagnóstico —la intervención que diferencia el
producto— está colapsado al final de Hoy; la versión completa no se lee en ninguna pantalla; el
detalle del hábito es un scroll de 8 bloques donde el calendario (lo que el icono promete) aparece
tras tres secciones de estadísticas; y editar un hábito obliga a recorrer el mismo asistente de 8
pasos que crearlo. Hay además un fallo de PWA iOS (sin safe-area superior) y ~13 detalles de
homogeneidad del sistema.

## Alcance y método

Leídos: todos los documentos y el 100 % de `src/`. **No ejecuté la app** (no hay `node_modules` y el
encargo es solo análisis): todo se basa en código y documentos, no en capturas. Los puntos marcados
*(verificar en dispositivo)* necesitan un iPhone real.

## Lo que ya está bien (no tocar al reconciliar)

- La tarjeta-gesto con anillo de progreso y el menú como alternativa accesible.
- Toda acción destructiva o de escritura tiene su camino de vuelta (`removed` + Rehacer, `focusById`,
  avisos `role="status"`).
- El `<dialog>` nativo del diagnóstico (trap de foco y Escape gratis), y el `ErrorBoundary` + `SaveFailure`.
- La revisión semanal enlaza cada campo vacío al paso exacto del asistente (`stepFor`) y tiene vista de
  impresión real.
- Objetivos táctiles: **todos ≥44 px** (verificado). Foco visible en todos los interactivos.

---

# Hallazgos

## A. Pantalla Hoy

### T-01 · El número gigante es el total histórico, no los votos de hoy
**Dónde:** `src/screens/Today.tsx:126,139-144` — Hoy, cabecera.
**Hoy:** `text-5xl` con `summarizeIdentities(...)` (todo el histórico) y, debajo, en
`text-sm text-muted-foreground`, "3 votos hoy". **Duele:** el dato que se mueve con el bucle diario es
el pequeño; el grande es una cifra que casi no cambia y no responde a la acción de hoy. La jerarquía
visual contradice el propósito.
**Cambio:** invertir: el numeral de 3 rem es "votos hoy"; el acumulado pasa a caption ("1.243 en
total") o a la pantalla de identidades.
**Impacto/Esfuerzo:** Alto · S
**Guía:** `impeccable layout Today` + `impeccable typeset`; criterio: a 375×667, el número que cambia
al tocar una tarjeta es el más grande de la pantalla.

### T-02 · Los chips de identidad empujan la lista
**Dónde:** `src/screens/Today.tsx:149-177` — Hoy, filtro.
**Hoy:** "Todas" + un chip de 44 px por identidad activa, en `flex-wrap`; cada chip lleva además el
total histórico sin etiqueta (`votesOf(i.id)`, l. 168). Con 5 identidades son 2 filas (~100 px) antes
de la primera tarjeta; con 8, tres filas.
**Duele:** espacio y ambigüedad (¿ese número son votos de hoy, totales, hábitos?) justo encima de la
acción principal.
**Cambio:** si hay ≤3 identidades, chips; si hay más, un `Select` de una línea con `identities.filter`
("Ver hábitos de", la clave ya existe) o una fila con scroll horizontal sin wrap. Quitar el número del
chip o etiquetarlo como hoy.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable layout Today`; criterio (ui-ux-pro-max `chip-collection-reflow`,
`content-priority`): con 8 identidades, la primera tarjeta de hábito sigue sobre el pliegue.

### T-03 · El diagnóstico vive dentro de "Pepita tiene N notas"
**Dónde:** `src/screens/Today.tsx:208-234` (el `<details>`), `DiagnosisList` en l. 222; contador en l. 128.
**Hoy:** el diagnóstico pendiente (dos fallos seguidos → la acción central del método) se renderiza
dentro de un `<details>` colapsado, debajo de la lista y encima de la navegación secundaria. En
`HabitDetail` sí va arriba (`HabitDetail.tsx:105`). Además ese mismo acordeón mezcla sugerencias,
aviso de copia y pausa global: cuatro cosas de naturaleza distinta.
**Duele:** la app esconde su propia intervención; quien vuelve tras un mal día ve el borde de
recuperación, pero no la pregunta que debería ayudarle.
**Cambio:** separar en dos niveles: (a) diagnósticos pendientes como **tarjeta visible**, justo encima
de la lista de hábitos (o intercalada con las tarjetas en recuperación); (b) el `<details>` queda solo
para sugerencias, copia y pausa, y se renombra ("Más de Pepita"). El aviso de copia deja de contarse
como "nota de Pepita".
**Impacto/Esfuerzo:** Alto · S/M
**Guía:** `impeccable critique Today` para puntuar la jerarquía, luego `impeccable layout`; criterio
(ui-ux-pro-max `content-priority`): un diagnóstico pendiente es visible sin desplegar nada.

### T-04 · La navegación secundaria son cuatro barras de ancho completo
**Dónde:** `src/screens/Today.tsx:236-255` — Hoy, pie.
**Hoy:** "Nuevo hábito" (secondary) + "Identidades" + "Revisión semanal" + "Archivados" (ghost),
apiladas: 3–4 × 44 px + gaps ≈ 200–212 px, y por debajo de toda la lista.
**Duele:** ocupa el espacio de dos tarjetas de hábito, se lee como un menú indiferenciado y no existe
en ninguna otra pantalla (no hay navegación persistente).
**Cambio:** mantener "Nuevo hábito" como botón de ancho completo y convertir el resto en una fila de 3
accesos con icono + etiqueta (`grid-cols-3`, ~64 px). Alternativa de producto: barra inferior de 3
pestañas — pero eso exige cambiar DESIGN.md (ver DS-17).
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable layout Today` + `impeccable distill`; criterio (ui-ux-pro-max `nav-hierarchy`,
`persistent-nav`): el bloque secundario mide ≤130 px y sigue mostrando icono y texto.

### T-05 · El menú de opciones es un panel inline con formularios dentro
**Dónde:** `src/components/HabitCard.tsx:340-381` (menú), `372-379` (`SkipAndPause`),
`src/components/Pauses.tsx:42-111` (formulario con dos fechas).
**Hoy:** el `⋯` expande dentro de la tarjeta 6–8 acciones y, sin transición de contenedor, dos
formularios completos (motivo del salto y rango de pausa). La tarjeta crece, la lista se desplaza y el
usuario pierde la referencia de qué hábito está editando.
**Duele:** un menú contextual no debería contener un formulario; y en móvil queda lejos del pulgar si
la tarjeta está alta.
**Cambio:** hoja inferior con el patrón `<dialog>` ya usado en `DiagnosisCard` (`mt-auto`, ancho
completo, `max-h-[85dvh] overflow-y-auto`, botón Cerrar). Agrupar: *Registrar*
(mínima/completa/nota/deshacer), *Organizar* (editar, saltar, pausar). La pausa puede vivir en la hoja,
pero no como formulario permanente.
**Impacto/Esfuerzo:** Medio · M
**Guía:** `impeccable shape "hoja de opciones del hábito"` y luego `impeccable polish`; ui-ux-pro-max:
`search.py "bottom sheet actions mobile" --domain ux`. Criterio: mismas acciones, todas ≥44 px, Escape
y botón Cerrar, foco devuelto al `⋯`.

### T-06 · La versión completa no se lee en ninguna parte (y el gesto deja de sugerirse)
**Dónde:** `src/components/HabitCard.tsx:21,79-81` (`HINT_DAYS = 7`), `246`; `grep fullVersion` → solo
existe en `HabitWizard.tsx:71,357` y `ProgressionSuggestion.tsx:15`.
**Hoy:** la tarjeta muestra la mínima (o la frase de intención, que termina en la mínima).
`habit.fullVersion` **no se renderiza en ninguna pantalla de lectura**. A los 7 días con registro,
también desaparece la única pista del gesto ("Toca: mínima · Mantén pulsado: completa").
**Duele:** la distinción mínima/completa es el corazón del método (R2.19) y queda como un campo de
escritura sin lectura. Un usuario nuevo nunca descubrirá la completa; uno veterano no recuerda qué
escribió.
**Cambio:** (1) las acciones del menú/hoja llevan el texto: "Hecho: versión completa (leer 30 min)";
(2) la pista del gesto se muda al encabezado del menú (permanente) en vez de la tarjeta; (3) en
tarjetas en recuperación, la línea sugerida nombra la completa: "Buen día para volver. Toca: mínima ·
Mantén: completa". Opcional: en la tarjeta hecha, un `switchTo` mínimo→completa como ya existe en el
calendario.
**Impacto/Esfuerzo:** Alto · S/M
**Guía:** `impeccable clarify` + `impeccable layout` sobre HabitCard; ui-ux-pro-max
`gesture-alternative`, `progressive-disclosure`. Criterio: el texto de la versión completa es legible
sin entrar a editar; un usuario nuevo registra la completa sin ayuda externa.

### T-07 · En los hábitos de "evitar", la acción más prominente es el desliz
**Dónde:** `src/components/HabitCard.tsx:446-458` — tarjeta avoid.
**Hoy:** un `Button variant="secondary"` de ancho completo, "He tenido un desliz", domina la tarjeta; el
día limpio es una línea de texto.
**Duele:** el objetivo 1 ("marcar hecho debe ser lo más prominente") se invierte: lo más grande es
registrar el fallo. Además es fácil de pulsar al hacer scroll.
**Cambio:** el cuerpo de la tarjeta se centra en el día limpio ("Día limpio · +1 voto al cerrar") y el
desliz pasa a acción secundaria (ghost con icono, o dentro del menú con confirmación de una línea). No
ocultarlo: sigue a un toque + un toque.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable critique` + `impeccable layout`; ui-ux-pro-max `primary-action`,
`destructive-emphasis`. Criterio: la acción de fallo no es el elemento de mayor peso visual de la tarjeta.

### T-08 · Cuantitativas: `at_most` no tiene indicador y sumar exige teclear
**Dónde:** `src/components/HabitCard.tsx:157,160,269-274`; `src/components/QuantitativeInputs.tsx:82-111`.
**Hoy:** el círculo/anillo se omite cuando `mode === 'at_most'` (l. 160), así que ese hábito es un
bloque de texto + campo numérico, sin señal de progreso. Para ambos modos, cada registro es teclear +
"Sumar"; no hay +1 rápido ni paso.
**Duele:** el hábito cuantitativo es el más lento de registrar y el `at_most` no comunica "vas bien / te
pasaste" más que con una frase.
**Cambio:** un medidor propio para `at_most` (barra que se llena hacia el límite, con umbral y los
estados `within`/`over` ya traducidos; sin rojo, regla Never Red) y un par de atajos de suma (+1 / +5
según unidad) junto al campo. En `at_least`, mantener el anillo actual.
**Impacto/Esfuerzo:** Medio · M
**Guía:** `impeccable shape "medidor de límite"` + `impeccable polish`; ui-ux-pro-max `color-not-only`,
`data-table`. Criterio: ambos modos tienen señal visual de estado y el registro más común se hace en un toque.

### T-09 · La línea de metadatos mezcla tres significados con el mismo "·"
**Dónde:** `src/components/HabitCard.tsx:258` (`[identidad, contador, status].join(' · ')`) y
`today.pending` = "Toca: mínima · Mantén pulsado: completa".
**Hoy:** una sola línea de 14 px puede leerse "Yo que leo · 2 de 3 esta semana · Toca: mínima · Mantén
pulsado: completa", con dos niveles de "·" indistinguibles.
**Duele:** ruido en el punto de decisión; la pista de gesto parece un estado más.
**Cambio:** dos líneas: `identidad · contador` y, aparte, el estado o la pista (una sola, nunca ambas).
Sin "·" anidados.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable clarify` + `impeccable layout`; criterio: ninguna línea de la tarjeta contiene dos
niveles de separador.

### T-10 · Estado vacío sin acción
**Dónde:** `src/screens/Today.tsx:179-180`.
**Hoy:** "Hoy no tienes nada pendiente. Descansa, o añade un hábito pequeño si te apetece." y nada más;
el botón de crear está 200 px más abajo.
**Duele:** el único momento en que el usuario no tiene nada que tocar es el que no ofrece nada que tocar.
**Cambio:** acción dentro del vacío (secondary "Nuevo hábito"), con el texto actual; el botón del pie
desaparece si la lista está vacía.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable onboard Today` (estados vacíos); ui-ux-pro-max `empty-states`. Criterio: el vacío
tiene exactamente una acción.

### T-11 · Deshacer con un toque sobre una tarjeta hecha
**Dónde:** `src/components/HabitCard.tsx:93-128,299-302`.
**Hoy:** volver a tocar una tarjeta hecha **borra** el registro; el aviso es una línea bajo la tarjeta
con "Rehacer".
**Duele:** en una lista que se recorre con el pulgar, es fácil deshacer sin querer; el feedback (una
línea de 14 px) es más débil que el de apuntar (toast verde). Funciona como red, pero el error ocurre
antes.
**Cambio:** mantener el gesto (es la vía rápida) pero con la misma celebración invertida: toast neutro
"Registro quitado · Rehacer" durante 5 s. Alternativa conservadora: el segundo toque abre una
confirmación de una línea en la tarjeta.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable animate`/`polish` sobre `Celebration`; ui-ux-pro-max `undo-support`. Criterio:
quitar y reponer tienen feedback de igual peso y ambos son accesibles por lector de pantalla.

### T-12 · "Hoy" + fecha + número: tres bloques antes del primer hábito
**Dónde:** `src/screens/Today.tsx:133-146` + `ScreenHeader` (título portado).
**Hoy:** h1 "Hoy", debajo la fecha con `first-letter:uppercase`, debajo el numeral y su frase.
**Duele:** el h1 repite lo que la fecha ya dice; en una app que se abre 8 veces al día, cada línea de
contexto cuesta una tarjeta.
**Cambio:** el h1 pasa a ser "Hoy, 28 de noviembre" (o la fecha como subtítulo en la misma línea) y se
elimina la línea duplicada.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable layout` + `impeccable distill`; criterio: la cabecera baja ~32 px y la fecha sigue
anunciándose al cambiar de día.

---

## B. Detalle del hábito

### D-01 · El icono "Calendario" aterriza cuatro secciones por encima del calendario
**Dónde:** `HabitCard.tsx:316-322` y `IdentityDetail.tsx:98-102` (icono `CalendarDays`, aria-label
"Calendario de…"), destino `HabitDetail.tsx:95-119` (el calendario es el 6.º bloque, l. 113).
**Hoy:** el usuario pulsa "Calendario" y llega a una página cuya primera pantalla es diagnóstico +
sugerencia + gráfico de fuerza + heatmap + ratio.
**Duele:** es la promesa incumplida más clara de la app; parece que el enlace está roto.
**Cambio:** reordenar (ver D-02) para que el calendario esté arriba; y renombrar el icono a "Detalle del
hábito" si no se reordena.
**Impacto/Esfuerzo:** Alto · S
**Guía:** `impeccable layout HabitDetail`; ui-ux-pro-max `content-priority`, `back-behavior`. Criterio:
la primera celda del calendario es visible sin scroll a 375×667.

### D-02 · La página no tiene jerarquía: stats, editor y configuración al mismo nivel
**Dónde:** `src/screens/HabitDetail.tsx:95-119`.
**Hoy:** 8 bloques con el mismo `space-y-8`: racha, diagnósticos, sugerencia, fuerza, heatmap, ratio,
calendario, cambio de frecuencia, editar.
**Duele:** no hay una respuesta clara a "¿para qué entro aquí?"; todo pesa igual y la acción (editar un
día) queda enterrada.
**Cambio:** tres zonas: (1) *Estado* (nombre, racha, diagnóstico/sugerencia); (2) *Día a día*
(calendario con su editor); (3) `<details>` "Progreso y ajustes" con fuerza, heatmap, ratio, frecuencia
y editar. Un solo nivel visible al entrar.
**Impacto/Esfuerzo:** Alto · M
**Guía:** `impeccable distill HabitDetail` + `impeccable layout`; ui-ux-pro-max `progressive-disclosure`,
`visual-hierarchy`. Criterio: al abrir la pantalla se ven ≤3 bloques y una acción clara.

### D-03 · "Cambiar la frecuencia" es un formulario permanente que duplica el asistente
**Dónde:** `src/screens/HabitDetail.tsx:115,466-495`, frente a `HabitWizard.tsx:67,349-351`.
**Hoy:** dos superficies editan la misma regla (ambas pasan por `changeRule`, así que el comportamiento
es correcto) pero con dos UX distintas y una de ellas es un formulario con su propio "Guardar
frecuencia" dentro de una página de estadísticas.
**Duele:** duplicación de patrón; el usuario no sabe cuál es "la buena".
**Cambio:** dueño único: la página de edición (D/W-01). En el detalle, como mucho un enlace dentro de
"Ajustes".
**Impacto/Esfuerzo:** Medio · M
**Guía:** `impeccable distill`; ui-ux-pro-max `consistency`, `redundant-entry`. Criterio: `grep
FrequencyPicker` → un solo uso de edición.

### D-04 · "Editar hábito" es el último píxel de la página
**Dónde:** `src/screens/HabitDetail.tsx:116-118`.
**Hoy:** el enlace secundario de ancho completo cierra un scroll de ~2.500 px.
**Duele:** la acción más frecuente tras "ver progreso" está en el peor sitio táctil y visual.
**Cambio:** icono de lápiz en la cabecera (patrón del engranaje de `App.tsx:79-83`), junto al título;
eliminar el botón del final.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable layout`; ui-ux-pro-max `primary-action`. Criterio: editar está a un toque desde
que la pantalla abre.

### D-05 · Heatmap y calendario son dos rejillas de días casi iguales
**Dónde:** `src/screens/HabitDetail.tsx:162-191` (26 semanas, celdas de 12 px, no interactivas) y
`217-303` (mes editable, celdas de 44 px).
**Hoy:** dos visualizaciones del mismo dato, una muerta y una viva, separadas por el bloque de ratio.
**Duele:** el heatmap es bonito pero no hace nada y compite con el calendario, que es el que sirve.
Duplica la leyenda (D-06).
**Cambio:** el heatmap baja al `<details>` "Progreso" como imagen de contexto (no interactiva, ya
documentado como tal); el calendario es la única rejilla de días visible. Spec 76 se sigue cumpliendo.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable distill`; ui-ux-pro-max `content-priority`. Criterio: una sola rejilla de días
visible al entrar.

### D-06 · La leyenda del calendario son 6 ítems que ocupan ~90 px
**Dónde:** `src/screens/HabitDetail.tsx:289-298`.
**Hoy:** seis pares color+forma+texto bajo cada mes, siempre visibles.
**Duele:** espacio permanente para una explicación que se lee una vez; además el calendario ya combina
color + forma (bien hecho).
**Cambio:** `<details>` "Qué significa cada color" (o mostrarla solo el primer mes). Mantener el
`aria-label` de la rejilla.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable distill`; criterio: el calendario y su editor caben en una pantalla sin leyenda
desplegada.

### D-07 · El selector de ley del fallo tiene opciones larguísimas
**Dónde:** `src/screens/HabitDetail.tsx:443-450` + `recovery.laws.1-4` ("No lo vi (1ª ley: que sea obvio)").
**Hoy:** un `<select>` nativo con 4 opciones de ~45 caracteres + "Sin elegir"; en 375 px se truncan.
**Duele:** el usuario elige a ciegas la parte que se corta; la ley es justo lo que describe el método.
**Cambio:** opciones cortas ("No lo vi", "No me apetecía", "Era difícil", "No compensaba") y la ley
entre paréntesis en el texto de ayuda bajo el campo. Reutilizar la misma copia en el diagnóstico.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable clarify`; ui-ux-pro-max `truncation-strategy`. Criterio: a 200 % de texto ninguna
opción se corta.

### D-08 · Tres botones por cada registro del día
**Dónde:** `src/screens/HabitDetail.tsx:347-374`.
**Hoy:** por cada log: "Era la mínima/completa" (secondary), "Añadir nota" (ghost), "Deshacer" (ghost),
en `flex-wrap`.
**Duele:** con 3 registros son 9 botones; la acción principal de la zona (apuntar) pierde peso.
**Cambio:** una acción textual por registro + `⋯` que despliega las otras dos (o un menú de fila). El
botón de apuntar queda como único primary.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable distill`; ui-ux-pro-max `overflow-menu`. Criterio: una fila de registro = un
control visible + desbordamiento.

---

## C. Crear y editar hábito

### W-01 · Editar un hábito obliga a recorrer hasta 8 pasos
**Dónde:** `src/screens/HabitWizard.tsx:44-88` (STEPS), `95-134` (misma pantalla para `/new` y
`/habit/:id/edit`), `170-176`.
**Hoy:** cambiar "dónde" requiere: detalle → Editar → Siguiente ×3–5 hasta "Cuándo y dónde" → Guardar.
En iOS la rueda del selector de hora y el teclado añaden fricción. Los enlaces `?step=` del diagnóstico
y la revisión aterrizan en medio del flujo sin contexto del resto.
**Duele:** el objetivo 2 ("editar cómodo") no se cumple; el asistente es un buen profesor y un mal formulario.
**Cambio:** en modo edición, **una página** con las mismas `STEPS` como secciones (`<details>` abierto el
`?step=` recibido), un solo "Guardar" y sin "Paso n de m". El asistente queda para crear. Es
reutilización, no reescritura.
**Impacto/Esfuerzo:** Alto · L
**Guía:** `impeccable shape "edición del hábito"` → `impeccable layout` + `impeccable harden`;
ui-ux-pro-max `multi-step-progress`, `field-grouping`, `redundant-entry`. Criterio: cambiar un campo
cuesta ≤3 toques desde el detalle; los enlaces de la revisión abren su sección ya desplegada y enfocada.

### W-02 · Cada paso tiene hasta tres botones de ancho completo apilados
**Dónde:** `src/screens/HabitWizard.tsx:240-253`.
**Hoy:** "Siguiente" (primary) + "Ahora no" (secondary) + "Guardar cambios" (secondary), todos de 44 px
y ancho completo.
**Duele:** dos secondary idénticos con significados distintos, ~150 px de pie en cada uno de 8 pasos; no
hay jerarquía.
**Cambio:** un primary y una acción de texto (ghost) por pantalla; "Guardar cambios" pasa a la cabecera
o desaparece con W-01.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable layout`; ui-ux-pro-max `primary-action`. Criterio: como máximo un botón relleno
por paso.

### W-03 · Al editar no se ve qué hábito estás editando
**Dónde:** `src/screens/HabitWizard.tsx:178` (`heading = t(habit ? 'wizard.edit' : 'new.title')`), `219`.
**Hoy:** el h1 es "Editar hábito"; el nombre solo aparece en el primer paso, que normalmente no es el
que se abre (por `?step=`).
**Duele:** pérdida de contexto y riesgo de editar el hábito equivocado.
**Cambio:** h1 = nombre del hábito (como en `HabitDetail`), con "Editar" como subtítulo o etiqueta.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable clarify`; criterio: el nombre del hábito es visible en todos los pasos/secciones.

### W-04 · Archivar y borrar se repiten bajo los 8 pasos
**Dónde:** `src/screens/HabitWizard.tsx:256-273`.
**Hoy:** una sección "Más opciones" con archivar + `DeleteHabit` (confirmación incluida) se renderiza
bajo *cada* paso en modo edición, fuera del `<form>`.
**Duele:** dos acciones destructivas permanentes en el flujo de edición; contradice la separación de
acciones peligrosas.
**Cambio:** moverlas al `⋯` de la cabecera (o a un último paso "Opciones del hábito"). Mantener la
confirmación con foco en Cancelar.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable distill`; ui-ux-pro-max `destructive-nav-separation`. Criterio: no hay acciones
destructivas visibles durante la edición normal.

### W-05 · Salir del asistente pierde los cambios sin avisar
**Dónde:** `ScreenHeader` (`useRouteBack`, l. 13-21) + `HabitWizard.tsx:177` (`back`), sin guardia.
**Hoy:** el chevron de atrás navega y descarta el borrador; el botón atrás del navegador también.
**Duele:** perder 5 campos rellenados es exactamente el tipo de fricción que hace abandonar la creación.
**Cambio:** confirmación al salir si el borrador difiere del inicial (chevrón y "Cancelar"); para el
atrás del navegador, o se migra a un data router (`useBlocker`) o se guarda el borrador en
`sessionStorage`. Empezar por el chevrón.
**Impacto/Esfuerzo:** Medio · M
**Guía:** `impeccable harden`; ui-ux-pro-max `sheet-dismiss-confirm`, `form-autosave`. Criterio: ningún
camino in-app descarta cambios sin preguntar.

### W-06 · "Ahora no" significa cosas distintas al crear y al editar
**Dónde:** `src/screens/HabitWizard.tsx:212-215` + `wizard.notNow`.
**Hoy:** en creación salta el paso; en edición **revierte** los campos a su valor inicial.
**Duele:** el mismo texto produce dos efectos; al editar, "Ahora no" suena a "más tarde" y en realidad
es "descarta".
**Cambio:** en edición no se muestra (ver W-01) o pasa a "Descartar este cambio".
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable clarify`; criterio: ninguna etiqueta cambia de efecto según el modo.

### W-07 · Sin progreso ni forma de saltar; el deep-link entra sin contexto
**Dónde:** `src/screens/HabitWizard.tsx:222` ("Paso {{n}} de {{total}}"), `171`.
**Hoy:** solo texto; no hay barra ni índice. `?step=` abre en el paso pedido, pero "atrás" vuelve al paso
anterior del asistente, no al origen.
**Duele:** en una creación de 8 pasos, no saber cuánto falta desanima; y llegar desde la revisión deja
al usuario en un flujo ajeno.
**Cambio:** barra de progreso fina (2 px, primary) + texto; y con W-01, en edición no hay pasos.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable layout`; ui-ux-pro-max `multi-step-progress`. Criterio: el progreso se percibe de
un vistazo y el destino de atrás es el origen real.

---

## D. Identidades y archivados

### I-01 · Cuatro acciones por identidad que se parten en tres líneas
**Dónde:** `src/screens/Identities.tsx:187-211`.
**Hoy:** subir/bajar (icono 44 px) + "Renombrar" + "Archivar" con texto, en `flex-wrap gap-1`: en 375 px
ocupa 2–3 filas y cada identidad mide ~110–140 px.
**Duele:** una lista de 6 identidades se convierte en 800 px de botones.
**Cambio:** las cuatro como iconos de 44 px con `aria-label` (ya existe el `sr-only`), o dos iconos de
reordenar + `⋯` con renombrar/archivar.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable distill Identities` + `layout`; criterio: cada fila ≤88 px y todo control ≥44 px.

### I-02 · El detalle de identidad no deja renombrar ni archivar
**Dónde:** `src/screens/IdentityDetail.tsx:40-121`.
**Hoy:** solo curva, hitos y hábitos; para renombrar hay que volver a la lista.
**Duele:** incoherencia con `HabitDetail`, donde editar existe (aunque mal colocado). Toda pantalla de
detalle debería permitir editar su objeto.
**Cambio:** `⋯` en la cabecera con "Renombrar" (reutilizar el formulario inline de
`Identities.tsx:162-185`) y "Archivar".
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable critique`; ui-ux-pro-max `consistency`. Criterio: toda entidad tiene su edición en
su detalle.

### I-03 · Crear una identidad: formulario permanente al final de la lista
**Dónde:** `src/screens/Identities.tsx:70-89`.
**Hoy:** campo + "Añadir" siempre visibles después de todas las identidades.
**Duele:** con 8 identidades, la acción de crear está a dos scrolls; y el campo vacío ocupa espacio permanente.
**Cambio:** botón "+ Nueva identidad" arriba que despliega el mismo formulario (o espacio reservado al
final, pero con ancla desde el encabezado).
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable onboard` (altas); ui-ux-pro-max `progressive-disclosure`. Criterio: crear una
identidad está a un toque desde que la pantalla abre.

### I-04 · "Hábitos archivados" solo existe desde Hoy y solo si hay archivados
**Dónde:** `src/screens/Today.tsx:249-254`; `App.tsx:117`.
**Hoy:** el enlace aparece condicionalmente; no hay acceso desde Identidades ni Ajustes.
**Duele:** la navegación cambia de forma según los datos y un hábito archivado es difícil de recuperar
si no recuerdas que existía.
**Cambio:** enlace estable en Identidades (sección "Hábitos archivados") o en Ajustes, sin condición.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable critique`; ui-ux-pro-max `empty-nav-state`, `navigation-consistency`. Criterio:
ningún destino de navegación aparece y desaparece.

---

## E. Ajustes

### S-01 · Ajustes no tiene esqueleto de secciones
**Dónde:** `src/screens/Settings.tsx:18-57`.
**Hoy:** "Hora de cierre del día" es un `Label` huérfano sin `h2`, antes de "Idioma"; después
Vacaciones, Recordatorios, Copias y Onboarding. Lo destructivo (restaurar) queda en medio.
**Duele:** se lee como un volcado; el usuario no puede escanear.
**Cambio:** todas las secciones con `h2` (Día, Idioma, Recordatorios, Datos, Empezar de nuevo) y las
acciones destructivas al final, separadas.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable layout Settings`; ui-ux-pro-max `field-grouping`, `destructive-nav-separation`.
Criterio: todo bloque tiene encabezado y lo peligroso está al final.

### S-02 · El idioma se elige con tarjetas de onboarding
**Dónde:** `src/screens/Settings.tsx:38-43` → `Onboarding.tsx:221-245` (`LanguagePicker`).
**Hoy:** dos tarjetas radio de 44–56 px con `text-lg`, patrón de primera vez.
**Duele:** para un ajuste que se cambia una vez al año, ocupa una pantalla; y el mismo componente en
dos contextos impide afinarlo.
**Cambio:** en Ajustes, un `Select` compacto o un segmentado de dos botones; el `LanguagePicker` con
tarjetas se queda en onboarding.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable layout Settings`; ui-ux-pro-max `system-controls`. Criterio: el bloque de idioma
mide ≤1 fila.

### S-03 · "Vacaciones" nombra una pausa global que también sirve para enfermedad
**Dónde:** `src/components/Pauses.tsx:115-171`; `pauses.global.*` ("Empezar las vacaciones", "Estás de
vacaciones…").
**Hoy:** el dominio dice `globalPause`; la copia asume vacaciones.
**Duele:** quien pausa por enfermedad lee un mensaje que no le habla; y el spec (R3.28) dice
"vacaciones o estar enfermo".
**Cambio:** "Pausa general" como título; "Empezar una pausa"; el texto menciona ambas ("vacaciones,
enfermedad o lo que necesites").
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable clarify`; criterio: la copia cubre los dos casos sin sonar a ocio.

### S-04 · Dos botones primarios y "Restaurar" con el mismo peso que exportar
**Dónde:** `src/components/Reminders.tsx:22-31` (`variant` default, `w-full`),
`src/components/BackupSection.tsx:67,71,75`.
**Hoy:** en una sola vista hay dos rellenos verdes (exportar .ics y guardar copia JSON) y "Restaurar
una copia" (que borra todo) es un secondary igual que "Exportar CSV".
**Duele:** rompe "un primario por vista" y no separa lo destructivo.
**Cambio:** un solo primary ("Guardar una copia"); .ics secondary; restaurar en un grupo "Datos"
aparte, como ghost o con borde destructivo.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable critique Settings`; ui-ux-pro-max `primary-action`, `destructive-emphasis`.
Criterio: un botón relleno por vista y restaurar visualmente separado.

---

## F. Revisión semanal

### R-01 · La configuración de impresión está siempre abierta
**Dónde:** `src/screens/WeeklyReview.tsx:86-126`.
**Hoy:** título + ayuda + 2 fechas + 7 checkboxes de 44 px (~310 px) + botón "Imprimir", permanente,
entre la nota y el final.
**Duele:** una función usada una vez al mes ocupa casi una pantalla en cada visita semanal.
**Cambio:** `<details>` "Imprimir o guardar en PDF" (o hoja inferior) que despliega el formulario; el
botón "Imprimir" queda accesible al abrir. Mantener el estado de secciones.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable distill WeeklyReview`; ui-ux-pro-max `progressive-disclosure`. Criterio: la
revisión baja ~400 px y la impresión sigue a dos toques.

### R-02 · La nota libre va después de siete secciones
**Dónde:** `src/screens/WeeklyReview.tsx:84,264-300`.
**Hoy:** el cierre reflexivo es lo último escribible antes del bloque de impresión.
**Duele:** el momento de "cerrar la semana" exige atravesar todo el informe; con R-01 se mitiga en parte.
**Cambio:** subir la nota justo después de "Votos por identidad" (mirar el resumen → escribir) o dejarla
al final pero con un ancla "Escribir la nota" junto al navegador de semanas.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable layout`; criterio: escribir la nota no requiere más de un scroll desde el inicio.

### R-03 · Siete secciones, cinco vacías, cinco líneas de "nada"
**Dónde:** `src/screens/WeeklyReview.tsx:143-256` + `review.*.empty`.
**Hoy:** cada sección vacía imprime su frase ("Nada en recuperación.", "No hay preguntas
pendientes."…).
**Duele:** una semana normal se lee como un informe con siete huecos; el ruido tapa lo que sí importa.
**Cambio:** mostrar solo las secciones con contenido y una única línea "Nada más esta semana" con las
vacías agrupadas (en pantalla; en papel puede mantenerse el detalle).
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable distill`; ui-ux-pro-max `empty-states`, `data-density`. Criterio: una semana sin
incidencias ocupa ≤1 pantalla.

---

## G. Onboarding y diagnóstico

### O-01 · Dos títulos: "Primeros pasos" y el del paso
**Dónde:** `src/screens/Onboarding.tsx:190-202`.
**Hoy:** h1 fijo "Primeros pasos" en la cabecera + h2 con la pregunta del paso.
**Duele:** el h1 no informa ni avanza; el título que importa es el segundo.
**Cambio:** el h1 es el título del paso (portal) y "Primeros pasos" pasa a la marca del primer paso o al
contador.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable clarify`/`layout`; ui-ux-pro-max `heading-hierarchy`. Criterio: un solo h1 por
pantalla y nombra el paso actual.

### O-02 · "¿Tienes una copia? Restáurala en Ajustes" saca del flujo
**Dónde:** `src/screens/Onboarding.tsx:102-106`.
**Hoy:** un enlace a `/settings` en el paso de idioma; Ajustes tiene "atrás" a Hoy, que redirige a
onboarding si no hay datos.
**Duele:** un usuario que quiere restaurar una copia (caso real de cambio de móvil) navega a ciegas y
puede acabar creando datos encima.
**Cambio:** llevar la restauración al propio onboarding (abrir `BackupSection` en una hoja) o, como
mínimo, un enlace con retorno explícito al paso de idioma.
**Impacto/Esfuerzo:** Medio · M
**Guía:** `impeccable onboard` (activación y retorno); ui-ux-pro-max `back-stack-integrity`. Criterio:
restaurar una copia no abandona el onboarding.

### G-01 · El diagnóstico es un modal centrado para un flujo que luego navega
**Dónde:** `src/components/DiagnosisCard.tsx:40-54,106-175`; acciones que navegan en `75-104`.
**Hoy:** `<dialog>` nativo centrado con `max-w-md`; al elegir causa y acción, la mayoría de acciones
hacen `navigate()` (al asistente, a identidad, al detalle) y el diálogo desaparece sin cerrar.
**Duele:** el contenedor no coincide con el flujo: dos pasos + una salida a otra pantalla; en móvil, un
modal centrado tapa el contexto y no permite volver al punto. Tampoco se puede enlazar/retomar (un
diagnóstico pospuesto solo se recupera desde el detalle).
**Cambio:** **página** (`/habit/:id/diagnosis`) o hoja a pantalla completa con indicador de pasos (causa
→ acción → hecho). El aviso de Hoy se convierte en enlace. Se conserva el guardado de la respuesta y el
foco al volver.
**Impacto/Esfuerzo:** Alto · M
**Guía:** `impeccable shape "diagnóstico como página"` → `impeccable layout`/`polish`; ui-ux-pro-max
`modal-vs-navigation`, `modal-escape`. Criterio: la respuesta se completa sin que ninguna acción salga
de un `<dialog>`; atrás devuelve a Hoy con el estado actualizado.

### G-02 · El diálogo no tiene altura máxima ni scroll explícito
**Dónde:** `src/components/DiagnosisCard.tsx:107-113` (`m-auto w-[calc(100%-2rem)] max-w-md … p-6`).
**Hoy:** ni `max-h` ni `overflow-y`; con texto al 200 % o un nombre de hábito largo, el contenido
(título + intro + 4 causas + 3 acciones) puede exceder el viewport.
**Duele:** riesgo de botones inalcanzables; incumple "el foco nunca queda oculto".
**Cambio:** `max-h-[calc(100dvh-2rem)] overflow-y-auto` (o el patrón de hoja inferior con `dvh`).
Verificar con 200 % de texto.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable audit` + `impeccable adapt`; ui-ux-pro-max `focus-not-obscured`. Criterio: a 200 %
de texto, todos los botones son alcanzables por scroll.

---

## H. Transversal

### X-01 · Falta la safe-area superior en la PWA de iOS
**Dónde:** `index.html:5` (`viewport-fit=cover`), `vite.config.ts:36` (`display: 'standalone'`),
`src/App.tsx:109` (solo `env(safe-area-inset-bottom)`).
**Hoy:** el contenedor reserva el inset inferior pero no el superior; el encabezado (`min-h-14`,
`App.tsx:76`) arranca en el píxel 0.
**Duele:** en iPhone instalado, la barra de estado/isla dinámica se superpone al título y al chevron de
atrás — el back, que es el control de escape, queda bajo el reloj. (El `ErrorBoundary` sí lo contempla,
`Failures.tsx:30`: prueba de que el patrón falta solo en el layout normal.)
**Cambio:** `pt-[max(0.5rem,env(safe-area-inset-top))]` en el contenedor de `App` (o en el `header`).
**Impacto/Esfuerzo:** Alto · S · *(verificar en dispositivo)*
**Guía:** `impeccable adapt`; ui-ux-pro-max `safe-area-awareness`, `fixed-element-offset`. Criterio: en
standalone con notch, el h1 y el chevron están por debajo de la barra de estado y el área táctil no se solapa.

### X-02 · Cargar una pantalla = pantalla en blanco
**Dónde:** `App.tsx:112` (`<Suspense fallback={null}>`) y `return null` en Today:120, HabitDetail:80,
HabitWizard:104, Identities:25, IdentityDetail:24, Archived:16, Settings:16, WeeklyReview:49,
Onboarding:41.
**Hoy:** al entrar en una ruta diferida o mientras Dexie responde, no hay cabecera, ni spinner, ni
esqueleto: un destello de nada. En una PWA instalada el salto es más visible porque no hay barra del
navegador.
**Duele:** parece que la app se ha roto justo al tocar; y en iOS el "flash" blanco se lee como fallo.
**Cambio:** fallback mínimo con la cabecera y 2 placeholders de tarjeta (`animate-pulse` +
`motion-reduce`), reutilizable por todas las pantallas.
**Impacto/Esfuerzo:** Medio · S/M
**Guía:** `impeccable harden`/`optimize`; ui-ux-pro-max `progressive-loading`, `content-jumping`.
Criterio: ninguna navegación muestra un viewport vacío.

### X-03 · No hay ruta 404
**Dónde:** `src/App.tsx:113-124`.
**Hoy:** un hash desconocido no casa con ninguna `<Route>`: `main` queda vacío bajo la cabecera.
**Duele:** un enlace viejo o un backup con nombres raros deja al usuario en una página muda.
**Cambio:** `<Route path="*" …>` con el patrón ya usado en `habit.notFound` + un botón "Ir a Hoy".
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable harden`; ui-ux-pro-max `error-recovery`. Criterio: cualquier hash inválido muestra
título, explicación y salida.

### X-04 · Dos patrones de anillo de foco
**Dónde:** con offset (`button.tsx:7`, `HabitCard.tsx:307`, `HabitDetail.tsx:277`) y sin offset
(`Today.tsx:160,210`, `WeeklyReview.tsx:25`, `Identities.tsx:121`, `SeriesChart.tsx:60`,
`ProgressionSuggestion.tsx:69,119`, `input/select/textarea`).
**Hoy:** 13 sitios reproducen `focus-visible:ring-[3px] ring-ring` a mano, 2 de ellos con
`ring-offset-2`; el resultado es que el mismo foco se ve pegado en unos controles y separado en otros.
**Duele:** el foco es la señal de accesibilidad más importante de la app y hoy cambia de forma según
dónde estés.
**Cambio:** un `@utility focus-ring` en `index.css` (3 px ring + offset 2 px, `outline-none`) y sustituir
las 13 copias. Excepción documentada: campos dentro de tarjetas sin offset.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable extract` para llevarlo al sistema; `impeccable audit`. Criterio: `grep -c
"ring-\[3px\]"` → solo en la utilidad; el foco se ve idéntico en botón, enlace, chip y campo.

### X-05 · Tres lenguajes distintos para "seleccionado"
**Dónde:** chips de Hoy (`Today.tsx:161`: `border-foreground bg-secondary`), opciones radio
(`HabitWizard.tsx:309`, `FrequencyPicker.tsx:11`, `Onboarding.tsx:230`: `border-primary bg-accent`),
día del calendario (`HabitDetail.tsx:279`: `ring-2 ring-foreground ring-offset-2`).
**Hoy:** el mismo estado (elegido) se dibuja con tinta, con verde+relleno y con un anillo negro de 2 px.
**Duele:** el anillo negro del calendario se confunde con el foco (que es verde de 3 px) y con el borde
de "recuperación" (verde de 2 px); el usuario no puede aprender un solo código visual.
**Cambio:** una regla: **selección = borde de 2 px Cricket Green + relleno Moss Glow**; **foco = anillo
de 3 px**; el negro deja de ser señal interactiva. Aplicar al día del calendario.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable extract` + `document`; criterio: en una misma pantalla, "seleccionado" y
"enfocado" son distinguibles a simple vista y usan el mismo par de tokens.

### X-06 · Sin primitivas: 23 `h2` y 19 shells de tarjeta copiados
**Dónde:** `h2` con `text-xl font-bold` en 22 sitios; `rounded-lg border bg-card` en 19
(`BackupSection:92`, `DeleteHabit:25`, `HabitCard:151,347,428,502,536,563`, `ProgressionSuggestion:69`,
`Archived:32`, `HabitDetail:334`, `Identities:99,165,189`, `IdentityDetail:92`, `Onboarding:230`,
`WeeklyReview:86`, …).
**Hoy:** no existen `Card`, `SectionHeading`, `Notice` ni `EmptyState`; cada pantalla reinventa el
padding (p-3/p-4/p-5/p-6), el `space-y` y el color del aviso.
**Duele:** es la fuente de casi toda la deriva de esta sección; cualquier cambio de tono exige 20
ediciones y siempre queda una fuera.
**Cambio:** cuatro primitivas en `src/components/ui/` (`SectionHeading`, `Card` con `p-4` y variante
`inline` p-3, `Notice` con `role="status"` + `text-primary` y modo `sr-only`, `EmptyState` con acción
opcional) y migrar por pantalla.
**Impacto/Esfuerzo:** Medio · M · (paralelizable con cualquier lote)
**Guía:** `impeccable extract "Card, SectionHeading, Notice, EmptyState"`; criterio: `grep` de las
clases repetidas no encuentra copias fuera de `components/ui`.

### X-07 · `destructive` no es una variante del botón
**Dónde:** `src/components/DeleteHabit.tsx:31-33` (`bg-destructive text-background
hover:bg-destructive/90`), `ui/button.tsx:9-15`.
**Hoy:** el único botón destructivo se estiliza a mano, con `text-background` como color de texto
(funciona por casualidad de tokens, no por diseño) y sin estado de foco coherente con el resto.
**Duele:** deriva silenciosa; el siguiente botón destructivo copiará la línea.
**Cambio:** `variant: { destructive: 'bg-destructive text-primary-foreground …' }` en el `cva` (con un
token de texto sobre Ember Red documentado) y usarlo.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable extract`; ui-ux-pro-max `destructive-emphasis`. Criterio: cero clases de color
destructivo escritas a mano.

### X-08 · Token fuera de DESIGN.md
**Dónde:** `src/index.css:35` (`--primary-foreground: #0f1a14` en oscuro) frente a la paleta de
`DESIGN.md`/`design-full.md`.
**Hoy:** un color que no existe en el catálogo (los demás mapean 1:1: `--input`=Pebble, `--accent`=Moss
Glow, `--muted`=Oat Mist, `--secondary`=Sage Wash…).
**Duele:** el siguiente que diseñe en Penpot no tiene ese verde; y es el color de texto de todos los
botones primarios en oscuro.
**Cambio:** añadirlo al catálogo con nombre (p. ej. `pine-deep`) y su par, o reutilizar
`paper-cream-dark` si el contraste lo permite.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable document` para regenerar la parte de `DESIGN.md`; criterio: cada variable CSS
tiene un token con nombre en el documento.

### X-09 · DESIGN.md describe cosas que el código no hace
**Dónde:** `design-full.md:251` (el hito se fija "just below the header") vs `Today.tsx:260-271` (pila
inferior); `design-full.md:179` ("Today's accumulated vote count" = votos de hoy) vs `Today.tsx:139`
(total histórico); `design-full.md:196,239` (navegación secundaria en botones apilados) — que T-04
propone cambiar.
**Hoy:** el documento es la autoridad declarada, pero tres de sus afirmaciones no se cumplen.
**Duele:** en la reconciliación, cualquiera de los dos agentes "arreglará" hacia el lado equivocado si
el doc y el código no coinciden.
**Cambio:** decidir una postura por punto y actualizar el doc: hito arriba o abajo (recomiendo abajo,
junto al toast, con `stack` compartido), numeral = hoy, navegación compacta. Regenerar con `document`.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable document` + `impeccable doctor` para detectar la deriva restante; criterio: cada
afirmación del doc es verificable con un `grep` o una captura.

### X-10 · "Atrás" se calcula por ruta, no por historial
**Dónde:** `src/components/ScreenHeader.tsx:13-21`.
**Hoy:** `/habit/:id` siempre vuelve a `/`; `/review` y `/archived`, también. Si vienes de
`IdentityDetail` (`IdentityDetail.tsx:98`) o de la revisión (`WeeklyReview.tsx:149,218`), pierdes la
identidad o la semana en curso (el `?week=` vive en la URL del review, pero el hábito no lo conserva).
**Duele:** rompe la continuidad justo cuando el usuario está investigando un hábito; volver a la semana
revisada son dos navegaciones.
**Cambio:** guardar el origen (`state.from` al navegar, o `navigate(-1)` con fallback) y que
`useRouteBack` lo prefiera; conservar `?week=` en los enlaces de la revisión.
**Impacto/Esfuerzo:** Medio · M
**Guía:** `impeccable harden`; ui-ux-pro-max `back-behavior`, `state-preservation`,
`back-stack-integrity`. Criterio: identidad → hábito → atrás = identidad; revisión → hábito → atrás =
la misma semana.

### X-11 · Pasada de copy (4 cadenas)
**Dónde:** `es.json`/`en.json`.
**Hoy y por qué:** (a) `quantitative.status.over` = "Esta vez se pasó del límite. El próximo periodo
empieza de cero" — el único texto que reprocha, y anticipa el castigo; (b) `wizard.type.help` empieza
por la excepción ("Para romper un hábito, el método se da la vuelta") como ayuda de "¿Qué tipo de
hábito es?"; (c) `diagnosis.dismiss`="Descartar" vs `progression.dismiss`="Ahora no" para la misma
acción; (d) `today.pending` mezcla instrucción y estado con el separador de metadatos (T-09).
**Cambio:** (a) "Te has pasado del límite. Mañana empieza de nuevo."; (b) ayuda neutra sobre los tres
tipos + el aviso inverso dentro de la opción `avoid` (que ya tiene su `avoidHelp`); (c) unificar "Ahora
no"; (d) separar.
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable clarify` sobre `src/i18n/*`; criterio: ninguna cadena juzga, y la misma acción
tiene el mismo nombre en toda la app.

### X-12 · `role="alertdialog"` inline sin trampa de foco
**Dónde:** `BackupSection.tsx:91-110` (confirmación de importación, que sustituye **todos** los datos),
`DeleteHabit.tsx:25-44`, `ProgressionSuggestion.tsx:78-88`.
**Hoy:** se declara `alertdialog` pero es un `div` en el flujo: sin `aria-modal`, sin trampa, sin foco
inicial al diálogo; en la importación aparece **debajo** del botón que lo disparó, posiblemente fuera de
pantalla, sin mover el foco.
**Duele:** una acción irreversible puede confirmarse sin que el usuario haya leído el aviso; y un lector
de pantalla no sabe que hay un diálogo.
**Cambio:** o un `<dialog>` nativo (patrón G-01) o quitar el rol y tratarlo como confirmación inline con
`role="group"` + foco al texto y a Cancelar. Para importar, diálogo.
**Impacto/Esfuerzo:** Medio · S
**Guía:** `impeccable audit`; ui-ux-pro-max `confirmation-dialogs`, `focus-management`. Criterio: al
abrir una confirmación, el foco está en ella y Escape/Cancelar la cierran.

### X-13 · El toast "+1 voto" es una live region con un botón dentro
**Dónde:** `src/components/HabitCard.tsx:611-628`.
**Hoy:** `role="status"` envuelve el texto y el botón "Añadir nota"; el contenedor existe siempre.
**Duele:** un control interactivo dentro de una región viva puede anunciarse dos veces y descolocar el
recorrido del lector; además, "Añadir nota" abre el editor dentro de la tarjeta, que puede estar fuera
de vista.
**Cambio:** la región viva solo con el texto; el botón fuera de ella (o el texto con `aria-live` y el
botón como hermano). Si se pulsa, hacer scroll/foco al editor (ya tiene `autoFocus`, verificar).
**Impacto/Esfuerzo:** Bajo · S
**Guía:** `impeccable audit`; ui-ux-pro-max `toast-accessibility`, `toast-dismiss`. Criterio: el toast se
anuncia una vez y el botón sigue siendo alcanzable con teclado.

---

## Contenedores: qué debería ser cada cosa

| Contenedor | Hoy | Debería ser |
|---|---|---|
| Diagnóstico (`DiagnosisCard`) | `<dialog>` centrado | **Página** (o hoja a pantalla completa) — G-01 |
| Opciones de la tarjeta (`HabitCard`) | panel inline con formularios | **Hoja inferior** — T-05 |
| Nota de un registro / desliz | formulario inline | **Inline** (correcto: está pegado a su contexto) |
| Confirmar importación | `alertdialog` inline bajo el botón | **Diálogo** — X-12 |
| Confirmar borrado de hábito | `alertdialog` inline en el sitio del botón | **Inline con foco atrapado** (casi correcto) |
| Configuración de impresión | bloque permanente | **`<details>`** — R-01 |
| Cambiar frecuencia | formulario permanente | **Dentro de la edición** — D-03 |
| Asistente de hábito | 8 páginas | **Páginas al crear / página única al editar** — W-01 |
| Hito y "+1 voto" | capas flotantes inferiores | **Correcto** (solo decidir y documentar la posición) — X-09 |
| Onboarding | páginas | **Correcto** |
| Ajustes | página | **Página con secciones** — S-01 |

---

# Hoja de ruta

Ordenada por impacto/esfuerzo. Cada lote es desplegable por separado.

### Lote 0 — "Sin sustos" (todo S, 1–2 días)
| # | ID | Cambio | Imp. | Esf. |
|---|---|---|---|---|
| 1 | X-01 | Safe-area superior | Alto | S |
| 2 | T-03 | Diagnóstico visible en Hoy | Alto | S/M |
| 3 | T-01 | Numeral = votos de hoy | Alto | S |
| 4 | T-06 | La versión completa se lee (menú + recuperación) | Alto | S/M |
| 5 | W-04 | Archivar/borrar fuera de los 8 pasos | Medio | S |
| 6 | W-03 | Nombre del hábito al editar | Medio | S |
| 7 | S-01 · S-02 · S-04 | Esqueleto de Ajustes, idioma compacto, un primario | Medio | S |
| 8 | R-01 | Impresión colapsada | Medio | S |
| 9 | X-03 · X-07 · X-08 | 404, variante destructive, token documentado | Bajo | S |
| 10 | X-11 · O-01 · W-06 · S-03 · T-09 | Pasada de copy + títulos | Bajo | S |

### Lote 1 — "El bucle de Hoy" (M)
| # | ID | Cambio | Imp. | Esf. |
|---|---|---|---|---|
| 11 | T-02 | Filtro compacto | Medio | S |
| 12 | T-04 | Navegación secundaria ≤130 px | Medio | S |
| 13 | T-07 · T-08 | Tarjeta avoid y medidor `at_most` | Medio | M |
| 14 | T-10 · T-11 | Vacío con acción y undo con feedback | Bajo | S |
| 15 | T-12 | Cabecera sin duplicar | Medio | S |

### Lote 2 — "Detalle útil" (M)
| # | ID | Cambio | Imp. | Esf. |
|---|---|---|---|---|
| 16 | D-01 · D-04 | Calendario arriba, editar en cabecera | Alto | S |
| 17 | D-02 · D-05 · D-06 | Zonas + "Progreso" colapsable + leyenda | Alto | M |
| 18 | D-03 · D-07 · D-08 | Una sola frecuencia, leyes cortas, fila de registro | Medio | S |

### Lote 3 — "Editar de verdad" (L)
| # | ID | Cambio | Imp. | Esf. |
|---|---|---|---|---|
| 19 | W-01 · W-02 · W-05 · W-07 | Página de edición por secciones, un guardar, guardia de salida, progreso al crear | Alto | L |
| 20 | G-01 · G-02 | Diagnóstico como página + scroll | Alto | M |

### Lote 4 — "Sistema" (paralelo, M)
| # | ID | Cambio | Imp. | Esf. |
|---|---|---|---|---|
| 21 | X-04 · X-05 · X-06 | Utilidad de foco, regla de selección, primitivas | Medio | M |
| 22 | X-02 · X-12 · X-13 | Esqueletos, confirmaciones, toast | Medio | S/M |
| 23 | X-10 | Atrás por historial | Medio | M |
| 24 | I-01 · I-02 · I-03 · I-04 | Identidades compactas y editables | Bajo | S |
| 25 | R-02 · R-03 · O-02 | Revisión y onboarding | Bajo | S/M |
| 26 | X-09 | Alinear DESIGN.md con lo decidido | Medio | S |

### Lote 5 — "Restos" (lo que no entró en ningún lote)
| # | ID | Cambio | Imp. | Esf. |
|---|---|---|---|---|
| 27 | T-05 | Opciones del hábito en hoja inferior | Medio | M |
| 28 | DS-03 · DS-04 · DS-11 · DS-15 · DS-16 | Un mapa de estado, radios, tamaños de icono, ritmo de 32 px, tamaño `icon` | Bajo | S |

---

# Homogeneidad del sistema de diseño

Cada fila es **una regla única**; la última columna dice si `DESIGN.md` debe cambiar.

| # | Inconsistencia hoy | Dónde | Regla única | ¿Doc? |
|---|---|---|---|---|
| DS-01 | Foco con y sin `ring-offset-2` (13 copias) | X-04 | Un `focus-ring`: 3 px Cricket Green + offset 2 px; dentro de tarjeta, sin offset (documentado) | Sí |
| DS-02 | Tres señales de "seleccionado" (tinta, verde+relleno, anillo negro) | X-05 | Selección = borde 2 px primary + `bg-accent`; foco = anillo 3 px; el negro nunca es señal | Sí |
| DS-03 | El mismo estado se pinta distinto en heatmap y calendario | `HabitDetail.tsx:54-63` vs `152-160` | Un solo mapa `PeriodStatus → clases`; mínimo = `border-primary bg-accent` siempre | No (código) |
| DS-04 | `rounded` suelto junto a `rounded-sm`/`md`/`lg`/`xl`/`full` | `HabitDetail.tsx:184,294`, `Today.tsx:160` | Escala del doc: controles `md`, tarjetas `lg`, hito `xl`, celdas `sm`, píldoras `full`; nunca `rounded` a secas | Sí (`pill`) |
| DS-05 | `destructive` escrito a mano | `DeleteHabit.tsx:32` | Variante `destructive` del botón + token de texto sobre Ember Red | Sí |
| DS-06 | Dos primarios en una vista | `Reminders.tsx:28` + `BackupSection.tsx:67` | Un botón relleno por vista; el resto secondary/ghost | Sí (explicitar) |
| DS-07 | 23 `h2` con `text-xl font-bold` copiado | X-06 | `SectionHeading` (h2, headline 1.25/700); prohibido escribir el par a mano | No |
| DS-08 | 19 shells de tarjeta con p-3/4/5/6 | X-06 | `Card` p-4 para tarjetas; p-3 para paneles inline; borde `linen`, radio `lg`, sin sombra | Sí |
| DS-09 | Cuatro patrones de aviso (`role=status` p, `aria-live` p, `empty:sr-only`, `sr-only`) | X-06 | `Notice`: `role="status"`, `text-sm font-semibold text-primary`, oculto si vacío | No |
| DS-10 | Estados vacíos sin componente ni acción | T-10, X-06 | `EmptyState` con texto muted + acción opcional | No |
| DS-11 | Tamaños de icono 12/16/20/24/32 mezclados | `HabitDetail.tsx:283`, `Today.tsx:164`, cva, `HabitCard.tsx:169` | 16 inline, 20 controles, 24 navegación/check; nada <16 salvo indicadores decorativos con alternativa textual | Sí |
| DS-12 | Dos editores de la misma regla | D-03 | Un dueño por propiedad; la frecuencia se edita solo en la edición del hábito | No |
| DS-13 | El hito se celebra abajo; el doc dice arriba | X-09 | Abajo, en la misma pila que el toast (recomendado) | Sí (corregir) |
| DS-14 | `--primary-foreground` oscuro fuera de la paleta | X-08 | Añadir `pine-deep #0f1a14` al catálogo con su par | Sí |
| DS-15 | Ritmo vertical 24 vs 32 entre pantallas | `Today/Settings` (6) vs `HabitDetail/Identities/WeeklyReview` (8) | Pantallas 32 px; dentro de sección 16; entre tarjetas 12 | Sí |
| DS-16 | Botones de icono recreados con `min-w-11 px-0` (7+ sitios) | `App.tsx:80`, `ScreenHeader.tsx:23`, `HabitCard.tsx:319,333,464,478`, `HabitDetail.tsx:234,244` | Tamaño `icon` en el `cva` (44×44, `px-0`) | No |
| DS-17 | Navegación secundaria apilada | X-09, T-04 | "Nuevo hábito" full-width + fila de 3 accesos; sin barra de pestañas | Sí (corregir) |
| DS-18 | Numeral = total histórico | X-09, T-01 | Numeral = votos de hoy; total como caption | Sí (aclarar) |

---

# Dudas y puntos donde no estoy seguro

1. **No vi la app renderizada.** Sin `node_modules` ni capturas, la jerarquía vertical (cuánto empuja
   cada bloque) es aritmética aproximada a 375×667, no medida. Los ítems de espacio (T-02, T-12, R-01)
   deben confirmarse con una captura real antes de recortar.
2. **X-01 (safe-area)**: es el hallazgo que más me preocupa y el que menos puedo probar aquí. La lógica
   (`viewport-fit=cover` + `display: standalone` + solo inset inferior) es sólida, pero necesita un
   iPhone instalado. Si el `pt` ya lo aporta iOS en tu versión, sería un no-problema.
3. **T-06 vs. la intención declarada.** DESIGN.md convierte el gesto en la firma del producto y el
   límite de 7 días en coaching deliberado. Mi propuesta no lo elimina (añade lectura, no un botón
   rival), pero es una decisión de producto, no un defecto objetivo.
4. **T-03 (diagnóstico visible)**: si el autor quiere que Hoy sea solo el bucle y todo lo demás "espere
   abajo", el diagnóstico colapsado es una postura, no un bug. Yo la desafío porque es la única función
   que ningún competidor tiene y el spec la pone en el centro (R2.20/R4.41).
5. **T-04 (navegación)**: choca con una decisión escrita ("no tab bar", `design-full.md:239`). Presento
   una opción que la respeta (fila de 3 accesos) y otra que la cambia (pestañas). Es llamada del propietario.
6. **W-01 (editar en una página)**: es el cambio más grande y el que más se beneficia de un prototipo.
   La variante "acordeón reutilizando `STEPS`" es la más barata, pero cambia el ritmo del asistente en
   creación; conviene `impeccable shape` antes de codificar.
7. **G-01 (diagnóstico como página)**: no sé si el autor valora el modal por su "no te saca de Hoy".
   Contraargumento: casi todas las acciones ya navegan, así que hoy no se queda en Hoy de todas formas.
8. **T-08 (`at_most` sin medidor)**: puede ser intencional (no gamificar un límite). Si es así, el
   problema se reduce a la copia y a los atajos de suma.
9. **Contraste**: revisé los pares principales (muted sobre fondo, primary sobre accent, destructive) y
   no vi fallos AA, pero **no ejecuté una auditoría automática** ni medí todos los pares en oscuro.
10. **No revisé** los tests de dominio ni el service worker: quedan fuera del alcance de UI.

---

## Checklist de implementación

Marca `[x]` conforme completes cada ítem (los lotes son independientes).

### Lote 0
- [x] X-01 · safe-area superior (verificado con inset emulado; falta confirmar en iPhone)
- [x] T-03 · diagnóstico visible en Hoy
- [x] T-01 · numeral = votos de hoy
- [x] T-06 · versión completa legible
- [x] W-04 · archivar/borrar fuera de los pasos
- [x] W-03 · nombre del hábito al editar
- [x] S-01 · esqueleto de Ajustes
- [x] S-02 · idioma compacto
- [x] S-04 · un primario + restaurar separado
- [x] R-01 · impresión colapsada
- [x] X-03 · ruta 404
- [x] X-07 · variante destructive
- [x] X-08 · token documentado
- [x] X-11 · pasada de copy
- [x] O-01 · un solo título en onboarding
- [x] W-06 · "Ahora no" inequívoco
- [x] S-03 · "Pausa general"
- [x] T-09 · metadatos sin "·" anidados

### Lote 1
- [x] T-02 · filtro compacto
- [x] T-04 · navegación ≤130 px
- [x] T-07 · tarjeta avoid
- [x] T-08 · medidor `at_most`
- [x] T-10 · vacío con acción
- [x] T-11 · undo con feedback
- [x] T-12 · cabecera sin duplicar

### Lote 2
- [x] D-01 · calendario arriba
- [x] D-04 · editar en cabecera
- [x] D-02 · zonas del detalle
- [x] D-05 · heatmap a "Progreso"
- [x] D-06 · leyenda colapsable
- [x] D-03 · una sola frecuencia
- [x] D-07 · leyes cortas
- [x] D-08 · fila de registro con desbordamiento

### Lote 3
- [x] W-01 · página de edición
- [x] W-02 · un primario por paso
- [x] W-05 · guardia de salida (chevrón, engranaje y atrás del navegador vía `useBlocker`; recarga/cerrar vía `beforeunload`)
- [x] W-07 · progreso al crear
- [x] G-01 · diagnóstico como página
- [x] G-02 · scroll en el diálogo (ya no hay diálogo; el de salida lleva `max-h` + `overflow-y-auto`)

### Lote 4
- [x] X-04 · utilidad de foco (`focus-ring` como outline; excepción `focus-ring-inset` en los resúmenes que llenan su tarjeta)
- [x] X-05 · regla de selección (`selected`; en el calendario, `selected-day` en doble filete, porque borde verde + Moss Glow ya es «versión mínima»)
- [x] X-06 · primitivas Card/SectionHeading/Notice/EmptyState
- [x] X-02 · esqueletos de carga
- [x] X-12 · confirmaciones con foco (importar y salir del asistente: `ConfirmDialog`; borrar y sugerencia: grupo en línea. La de la sugerencia, verificada solo en código)
- [x] X-13 · toast sin botón en live region
- [x] X-10 · atrás por historial
- [x] I-01 · identidades compactas (opción «⋯»: 74 px por fila; un nombre de dos líneas llega a 102 px)
- [x] I-02 · editar desde el detalle de identidad
- [x] I-03 · crear identidad arriba
- [x] I-04 · archivados accesibles (fijo en Hoy y en Identidades)
- [x] R-02 · nota libre arriba
- [x] R-03 · secciones vacías agrupadas (la nota pasa a 3 filas para que una semana tranquila quepa en 667 px)
- [x] O-02 · restaurar copia sin salir del onboarding
- [x] X-09 · alinear DESIGN.md (también `design-full.md` y `design.json`)

### Lote 5
- [x] T-05 · opciones en hoja inferior (`Sheet`; saltar y pausar plegados dentro; Escape, fondo y Cerrar devuelven el foco al «⋯»)
- [x] DS-03 · un solo mapa de estado (el mapa de calor usa el del calendario; solo «saltado» es un punto, porque a ≤20 px el punteado se confunde con el discontinuo)
- [x] DS-04 · sin `rounded` a secas
- [x] DS-11 · tamaños de icono 16/20/24 (engranaje, accesos de Hoy y confeti a 24; la marca de 12 px del calendario es la excepción decorativa)
- [x] DS-15 · ritmo vertical: 32 px entre secciones, 16 px dentro de una sección, 12 px entre tarjetas; etiqueta, campo, ayuda y su botón juntos a 8 px (la revisión tranquila baja a 646 px)
- [x] DS-16 · tamaño `icon` en el botón
