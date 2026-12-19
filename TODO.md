# TODO - armaduki

Tablero vivo de la app (v2): qué se hizo, qué sigue y en qué orden. La v1 (Fase 2, febrero a noviembre de 2026) está archivada en `docs/TODO - v1.md`, con sus decisiones y esquemas.

## Cómo usar este TODO

- [x] Se lee y se ejecuta de arriba hacia abajo, de a un ítem por vez. Un ítem no toca otros módulos salvo lo que necesita.
- [x] Los sprints son por objetivo, no por fecha. Al cerrar cada uno, Ángela lo revisa antes de seguir.
- [x] Cuando Ángela dice «hacé el Sprint N», Claude lo implementa, lo verifica (lint, tests, build y una prueba en navegador contra una API local), hace commit y push a `main`, que publica en Vercel, y le pasa dónde y cómo probarlo. El sprint se cierra cuando ella lo prueba. El rediseño (Sprint 5) fue la excepción: se hizo en la rama `sprint-5` y pasó a `main` cuando Ángela lo aprobó (25/11).
- [x] Primero la base (Sprints 1 a 5), después las funciones nuevas (Sprints 6 a 11).
- [x] En cada sprint va solo lo que se puede hacer ya. Lo que espera una decisión va en «Cosas por cerrar», con quién decide y un default para seguir.
- [x] Un ítem nuevo se conversa antes de construirlo. Lo que sugiere Claude está marcado como **Propuesta**: Ángela lo acepta o lo descarta.
- [x] Lo que Ángela anota en Notion (Personal / Projects / armaduki) se pasa acá antes de hacerlo.
- [x] Los ítems que vienen de la v1 conservan su código entre paréntesis (`F2-…`, `RV-…`).
- [x] Cada ítem se prueba en local al cerrarlo. Cada sprint cierra con lint, tests, build, commit y pasos cortos de prueba manual.
- [x] Mobile-first: cada cambio de UI se diseña y se prueba primero en el teléfono.
- [x] La UI de la app está en inglés por defecto; el Sprint 5 le suma un switch a castellano rioplatense (24/11). Este TODO y las conversaciones, en castellano.
- [x] El generador no cambia sin tests: `npm test`, lint y build antes y después. Cómo funciona: `docs/GENERADOR.md`.
- [x] Si un ítem toca la planilla o el Apps Script, primero se actualiza el contrato de datos y se confirma que lo anterior sigue andando. La planilla solo suma columnas, así la versión anterior del backend siempre sirve para volver atrás.
- [x] El backend se publica con `npm run backend:release` (detalle en `apps-script/README.md`): tests, versión nueva, prueba en una implementación temporal y recién ahí producción, que vuelve sola a la versión anterior si algo falla.

## Decisiones cerradas

- [x] Backend: Google Sheets + Apps Script, publicado con `clasp` (`npm run backend:release`). Producción usa la versión 27 (1/12/2026); la 26 queda para volver atrás.
- [x] El ID de la planilla vive en las propiedades del script, no en el código; el Script ID, en `apps-script/.clasp.json`, que git ignora.
- [x] Una sola implementación del backend en producción, más `@HEAD`; las viejas se borraron (18/11). Las versiones quedan en el historial del script.
- [x] `main` publica en Vercel. El repo es público: ningún ID, clave ni dato de la planilla entra al repo.
- [x] Nada de Claude web: ni artifacts, ni Claude Docs, ni conectores de claude.ai. Notion entra como servidor local.
- [x] Reglas del generador de la v1 (F2-01.2, F2-01.3, F2-01.5, F2-01.7): wants mutuos estrictos (desde el Sprint 2, los de un solo lado son preferencia); si un equipo no tiene GK, necesita 2 arquerxs de emergencia (`good` o `low`); 3 GK no se bloquea; ATT con diferencia máxima de 1 entre equipos; owner bias por Power.
- [x] Owner bias: sigue como regla fuerte y con Power (19/11).
- [x] Los equipos se cargan a mano en la pestaña `Teams`; el modal solo los elige (F2-05.2.0).
- [x] Orden de los sprints: la base, el generador y el rediseño van antes de las funciones nuevas (18/11).
- [x] Fecha de nacimiento: opcional; se guarda la fecha y se muestra la edad (18/11).
- [x] Clave (20/11): vive en la propiedad `ACCESS_KEY` del script; nunca en el código, en `.env`, en Vercel ni en el repo, que es público. Con la clave cargada no se lee ni se guarda sin ella. Cada dispositivo la escribe una vez, en el penal de entrada.
- [x] Players y Match son una sola pantalla (19/11): tocar la tarjeta la elige; editar y borrar siguen en la tarjeta, para borrar rápido (con confirmación); el resultado aparece debajo de la lista.
- [x] Rediseño (24/11): un cambio moderado, no radical. La misma pantalla, con cada cosa en su lugar, más moderna, prolija y animada, y que no parezca hecha por IA. Sigue la identidad de armaduki: oscuro, rojo y la pelota. Las ideas de un rediseño grande quedan en «Para otra versión».
- [x] Idioma (24/11): la UI sigue en inglés por defecto, con un switch a castellano rioplatense que cada dispositivo recuerda. En castellano, la app y los docs nombran a las personas con x (jugadorxs, elegidxs, arquerxs), porque en los grupos juegan personas de distintas identidades (25/11).
- [x] Lxs seleccionadxs (24/11): no hace falta verlxs aparte en el header; con lx décimx, lxs elegidxs suben solxs al principio de la lista. Cierra el pedido de Notion «que en el navbar aparezcan los seleccionados».
- [x] El rediseño se hace con Claude Fable 5.2, el modelo del rediseño de VolkosFood (24/11).

## Sprint 0 - Revisión técnica (hecho)

Objetivo: que lo que ya existe funcione bien antes de sumar cosas. El detalle está en la sección «Revisión técnica» de la v1.

- [x] **Ángela:** guardó desde el sitio publicado y todo anduvo bien (18/11) (RV-11).
- [x] Cada guardado se confirma con la respuesta del Apps Script: si falla, aparece un aviso con `Retry`. Los guardados van de a uno y en orden (RV-01).
- [x] Un cambio manda solo los campos que cambiaron (RV-02).
- [x] Un ID nuevo nunca reusa uno viejo; borrar a alguien limpia sus links; aviso si la planilla tiene IDs repetidos o vacíos (RV-03). La planilla real está limpia.
- [x] Clear links solo toca a quien tiene links (RV-04).
- [x] Generador: cuando ningún reparto cumple todo, elige el que rompe menos reglas y explica por qué; la etapa estricta da lo mismo que antes (RV-05). Tests con `npm test` (RV-06).
- [x] Arreglos del modal, el avatar y la vista en el teléfono (RV-07, RV-08).
- [x] Apps Script: candado en las escrituras, rechazo de IDs repetidos, chequeo de esquema cacheado e ID de la planilla en propiedades (RV-09). Publicado con `clasp` en la versión 19 y probado en una implementación temporal y en producción (RV-10).
- [x] Implementaciones viejas del backend borradas (RV-17).
- [x] De los criterios de cierre de la Fase 2 ya se cumplían lint, build, el scroll al resultado (F2-09), el footer abajo (F2-00.7) y Escape en los modales (F2-00.8). Los demás son objetivo de los Sprints 6, 8 y 11.

## Sprint 1 - Lo que anotaste en Notion (hecho)

Objetivo: los pedidos chicos que anotaste en Notion. Solo frontend. El tercero, «Terminar Fase 2», quedó repartido en los Sprints 6 a 11.

- [x] **Ángela:** probarlo con los pasos de abajo.
- [x] «sort selected»: orden «Sort: selected» en Match y en Players, que deja arriba a lxs elegidxs y mantiene el orden de siempre dentro de cada grupo (19/11).
- [x] «que en el navbar aparezcan los seleccionados»: la primera versión (lxs elegidxs como chips en una segunda fila del header de Match) no gustó y se sacó (19/11). Pasa al rediseño (Sprint 5).
- [x] Verificado en Edge, en teléfono y en escritorio, contra una API local: ningún error de consola.

Prueba (en https://armaduki.vercel.app, mejor desde el teléfono):

1. En Match, tocá algunxs jugadorxs y elegí «Sort: selected» en el orden: lxs elegidxs quedan primero. Con ese orden, una tarjeta que tocás salta arriba.
2. En Players, elegí «Sort: selected»: las tarjetas que dicen «selected» quedan primero.
3. El header volvió a ser como antes, sin la fila de elegidxs.

## Sprint 2 - El generador: cómo funciona y qué mejorar (hecho)

Objetivo: entender el algoritmo y decidir si se mejora. La explicación completa, con cómo era antes de la revisión, está en `docs/GENERADOR.md`.

- [x] **Ángela:** probarlo con los pasos de abajo.
- [x] **Ángela:** leer `docs/GENERADOR.md` (19/11).
- [x] Prioridad del fallback: queda como está (19/11). Ver «Cosas por cerrar».
- [x] Ideas (19/11): se prueban los wants de un solo lado como preferencia y la social satisfaction como desempate. El owner bias sigue como regla fuerte. Los pesos se ajustan con los resultados de los partidos (Sprint 9). La variedad pasa al backlog. Rating y formación ideal: ver «Cosas por cerrar».
- [x] Wants: los mutuos siguen estrictos; los de un solo lado son preferencia y cada uno que queda en equipos distintos resta 15 puntos, lo mismo que 1,5 puntos de diferencia de rating (19/11). Ver «Cosas por cerrar».
- [x] Social satisfaction como desempate entre repartos con el mismo score (19/11).
- [x] El análisis muestra los wants de un solo lado respetados y rotos, y el término `wantsPref` en la fórmula. La etiqueta «balanced» no descuenta los wants rotos.
- [x] Verificado: sin wants de un solo lado, el resultado es idéntico al de antes, en estricto y en fallback; con wants de un solo lado, un verificador independiente elige el mismo reparto; tests nuevos en `npm test` y prueba en Edge contra una API local.

Prueba (en https://armaduki.vercel.app):

1. En Players, editá a unx jugadorx (A) y marcá que quiere jugar con otrx (B), sin que B lx marque a ellx. Después armá un par mutuo: C quiere jugar con D y D con C.
2. En Match, elegí 10 que incluyan a A, B, C y D y generá los equipos.
3. C y D quedan siempre juntxs. A y B quedan juntxs salvo que separarlxs empareje bastante los equipos. En el análisis, en «Social», aparece cuántos wants de un solo lado se respetaron («One-way wants … kept») o cuáles se rompieron.
4. Para ver uno roto seguro: hacé que unx GK quiera jugar con otrx GK, de un solo lado. Elegí a lxs dos entre lxs 10, sin lx tercerx GK (con 3 GK siempre hay fallback). Como no pueden ir dos GK en el mismo equipo, antes esto mandaba al fallback. Ahora sale un resultado normal y el análisis muestra «Broken one-way wants» y `wantsPref(-15)` en la fórmula.
5. Al terminar, sacá esos wants editando a A, C, D y lx GK. «Clear Wants» también sirve, pero borra los wants de todxs.

## Sprint 3 - Base técnica (hecho)

Objetivo: dejar el código y las herramientas listos para crecer.

- [x] **Ángela:** probarlo con los pasos de abajo.
- [x] **Ángela:** aprobó publicar el backend nuevo (19/11). Claude lo publicó con `npm run backend:release -- "readAll"`: producción pasó de la versión 19 a la 20, con pruebas en la implementación temporal y en producción, y la temporal se borró.
- [x] Búsqueda, filtros y orden de Players y Match en un solo lugar (F2-06.6, RV-15): la lógica en `src/utils/playerListing.ts`, con tests; el estado en `src/hooks/usePlayerListing.ts`, uno por página; los controles y sus estilos en `src/components/PlayerListControls`. Un recorrido grabado por las dos páginas, en teléfono y en escritorio, da el mismo resultado antes y después.
- [x] Los tests de la revisión están en `npm test`: `Code.gs` en Node contra una planilla en memoria y el store de punta a punta contra `Code.gs`. Ninguno puede llegar a la planilla real.
- [x] `npm run backend:release`: tests de `Code.gs`, versión nueva, implementación temporal con pruebas, pase a producción, pruebas otra vez y limpieza. Si una prueba falla antes del pase, producción no cambia; si falla después, vuelve a la versión anterior. No imprime IDs. `npm run backend:release -- --check` solo muestra la versión de producción. Probado con un clasp simulado y usado de verdad para publicar la versión 20 (19/11).
- [x] Una sola lectura al abrir: la acción `readAll` trae jugadorxs y equipos en un pedido. Si la pestaña `Teams` falla, lxs jugadorxs cargan igual. Con un backend sin `readAll` (la versión 19 o anteriores, por ejemplo al volver atrás), la app usa las dos lecturas de antes, después de un pedido de más. En producción, el pedido único tarda un poco menos que las dos lecturas en paralelo.
- [x] `npm audit fix` (RV-16): react-router 7.18.6, vite 7.3.8 y typescript-eslint 8.73; `npm audit` sin vulnerabilidades.
- [x] Borrados `src/assets/react.svg` y `public/vite.svg`, que no se usaban.
- [x] Verificado: lint, tipos, 67 tests, build y pruebas en Edge contra una API local: un pedido al abrir con el backend nuevo, las dos lecturas de antes con la versión 19 y jugadorxs cargadxs con la pestaña `Teams` rota.

Prueba (en https://armaduki.vercel.app, mejor desde el teléfono):

1. Probá la búsqueda, el filtro de rol y los órdenes: todo anda igual que antes. Con privacy mode apagado, probá también el filtro y el orden por score, con la flecha.
2. «Clear» → «Clear Filters» deja todo como al principio.
3. «+ Add Player» → «Extra info»: la lista de equipos carga.
4. La app abre con un solo pedido. En la computadora se ve con F12 → Network, filtrando por `exec`: aparece `readAll` y ya no `read` ni `readTeams`.

## Sprint 3b - Players y Match en una sola pantalla (hecho)

Objetivo: elegir, editar y armar el partido en el mismo lugar, sin acordarse en qué pantalla se está (pedido de Ángela, 19/11).

- [x] **Ángela:** probarlo con los pasos de abajo.
- [x] Una sola pantalla, «Players», en `src/pages/PlayersPage.tsx`: tocar una tarjeta la elige; el lápiz y el tacho de la tarjeta editan y borran (en la computadora aparecen al pasar el mouse; en el teléfono están siempre); el resultado aparece debajo de la lista. Arriba: «+ Add Player», el contador, «Clear» (selección, filtros, wants, avoids y links) y «Generate Teams».
- [x] Con 10 elegidxs, las demás tarjetas no se pueden elegir, pero se pueden editar y borrar.
- [x] Se fueron las pestañas del header; `/match` y cualquier dirección vieja llevan a la pantalla única.
- [x] Donde las dos pantallas eran distintas: grilla de Match, aviso de error de carga arriba de la lista (con «×»), texto de lista vacía de Players y botones con el estilo de siempre.
- [x] Verificado en Edge contra una API local, con clics de mouse en tamaño computadora y toques simulados en tamaño teléfono (no en un teléfono real): elegir, editar y borrar sin elegir, los menús y el pie tapan a las tarjetas, el tope de 10, borrar con 10 elegidxs, generar y ver el resultado debajo, editar unx elegidx borra el resultado viejo, «Clear Selection», `/match` y un solo pedido al abrir.

Prueba (en https://armaduki.vercel.app, mejor desde el teléfono):

1. Tocá algunas tarjetas: se eligen y el contador sube. Tocá el lápiz de otra: se abre la edición sin elegirla. El tacho pide confirmación, como siempre.
2. Elegí 10: las demás tarjetas quedan apagadas, pero su lápiz y su tacho siguen andando.
3. «Generate Teams»: el resultado aparece debajo de la lista.
4. En la computadora, el lápiz y el tacho aparecen al pasar el mouse por la tarjeta.

## Sprint 4 - Clave y privacidad (hecho)

Objetivo: proteger los datos con una clave, con el mismo esquema que VolkosFood.

- [x] **Ángela:** aprobó publicar el backend con la clave (20/11). Claude lo publicó con `npm run backend:release`: producción pasó de la versión 20 a la 21.
- [x] **Ángela:** prendió la clave (20/11): `npm run backend:release -- --check` confirma que producción la pide y que la de `.env.release` es aceptada. Cómo se hace: En el editor de Apps Script del proyecto: Configuración del proyecto (el engranaje) → Propiedades del script → Agregar propiedad de script → nombre `ACCESS_KEY`, valor: la clave → Guardar. Funciona al instante. Para apagarla, borrar la propiedad.
- [x] **Ángela:** probarlo con los pasos de abajo.
- [x] La clave se pide para leer y para guardar (RV-13, F2-12.4): sin ella el backend responde «unauthorized» antes de abrir la planilla. Backend versión 21. Sin la propiedad, todo queda abierto.
- [x] El penal de entrada: un dispositivo sin la clave ve un arco, la pelota y lx arquerx en lugar de la app. Escribir la clave es patear: si está bien, gol y entra; si está mal, lx arquerx ataja; si no hay respuesta, palo. Mientras el backend contesta, la pelota se carga y lx arquerx se mueve en la línea. Rediseñado el 20/11 a pedido de Ángela: más chico y minimalista, sin carteles ni papelitos, con lx arquerx flaquitx y chiquitx del equipo (camiseta roja, mangas y pantalón negros, guantes naranjas). Después de atajar se levanta y la pelota vuelve al punto. Con codos, rodillas y manos con forma de guante; la postura previa al penal (pies bien separados, rodillas apenas flexionadas, brazos abiertos) y la pelota del logo, roja y negra.
- [x] El dispositivo guarda la clave recién cuando el backend la aceptó. Si el backend la rechaza más adelante (por ejemplo, porque cambió), el dispositivo la olvida, borra su copia y vuelve al penal.
- [x] Abre al instante con la última lectura guardada en el dispositivo y actualiza detrás. Con la copia en pantalla se puede elegir enseguida; agregar, editar, borrar y limpiar links esperan a la lectura nueva (dice «Updating from Google Sheets...»). Si la actualización falla, por ejemplo sin señal en la cancha, queda un botón «Saved copy · Refresh» para reintentar. Al llegar la lectura nueva, lo elegido que ya no existe sale de la selección.
- [x] Privacy mode (RV-12): ahora también oculta el total de rating de cada equipo en el análisis.
- [x] `npm run backend:release` manda la clave en sus pruebas (la toma de `.env.release`, que git ignora) y `-- --check` dice si producción pide clave y si la del archivo es aceptada.
- [x] Verificado: lint, tipos, 84 tests, build y pruebas en Edge contra una API local, en tamaño teléfono y computadora (no en un teléfono real): sin clave, clave equivocada, sin respuesta, clave correcta, volver a entrar con la copia guardada y un solo pedido, sin señal sobre la copia guardada, clave cambiada en el backend y backend sin clave.

Prueba (después de prender la clave; en https://armaduki.vercel.app, mejor desde el teléfono):

1. Abrí la app: aparece el penal. Escribí cualquier cosa y tocá «Shoot»: lx arquerx ataja.
2. Escribí la clave: gol, y entra a la app.
3. Cerrá y volvé a abrir: entra directo, con la lista al instante, y a los segundos se actualiza.
4. Para volver a ver el penal: una ventana privada, o borrar los datos del sitio en el navegador.
5. Con privacy mode prendido, generá equipos: en el análisis, la línea «Rating» muestra la diferencia pero no el total de cada equipo.

## Sprint 5 - Rediseño con Fable (hecho)

Objetivo: que la app se vea más moderna, prolija y animada sin cambiar cómo se usa (24/11). Hecho con Claude Fable 5.2 y ajustado con Claude Opus en la rama `sprint-5`; Ángela lo aprobó y pasó a `main`, y de ahí a Vercel, el 25/11. La dirección está en `docs/DESIGN_DIRECTION.md`; lo que cambió y cómo se verificó, en `docs/REDESIGN_REVIEW.md`.

- [x] Dirección de diseño en `docs/DESIGN_DIRECTION.md` (24/11): idea, decisiones, lenguaje visual, la pantalla, el resultado, el modal, el idioma y lo que no cambia.
- [x] **Ángela:** aprobó la dirección (24/11).
- [x] **Ángela:** primera prueba (25/11). Le gustaron el switch y las rayitas de los atributos; pidió cinco cambios, hechos ese día (abajo).
- [x] **Ángela:** probó los cambios y aprobó el sprint (25/11): «terminó el S5».
- [x] **Ángela:** confirmó que el modal nuevo entra bien en su pantalla (25/11).
- [x] Lenguaje visual nuevo en toda la app: colores propios como variables, Barlow y Barlow Condensed servidas desde la app, una sola familia de íconos y estados claros. Se fueron los emojis de los atributos y las etiquetas «Filter: …» y «Sort: …».
- [x] Tarjetas con la foto un poco más grande: 48 px en la computadora y 40 en el teléfono.
- [x] Con lx décimx elegidx, el orden pasa solo a «Sort: Selected» y las tarjetas viajan arriba; al vaciar la selección vuelve el orden que había. Con tests en `playerListing`.
- [x] Switch de idioma: inglés por defecto y castellano rioplatense, con la pelota del logo como perilla, en el header y en el penal. El dispositivo lo recuerda, también si pierde la clave.
- [x] El resultado, debajo de la lista como siempre, rediseñado: los equipos, un resumen de tres datos y el análisis completo plegado.
- [x] Fallback legible: arriba, por qué no se pudo cumplir todo; después, qué regla se rompió y con quién, y qué reglas se mantuvieron. Rojo solo en lo roto. El generador elige igual (2000 selecciones al azar dan lo mismo que en `main`) y además devuelve esos datos, para que la app los muestre y los traduzca.
- [x] Modal de jugadorx: en la computadora, tan alto como su contenido (arriba quién es; abajo cómo juega y, al lado, con quién); en el teléfono, una hoja de pantalla completa. Rehecho el 25/11 (ver abajo).
- [x] Movimiento al nivel del penal: elegir, reordenar, repartir los equipos, abrir el modal y el switch. Todo se apaga con «reducir movimiento».
- [x] El penal ya no se saltea el gol cuando el backend contesta en menos de 0,8 s (apareció al probar; con Apps Script no pasaba).
- [x] Cambios del 25/11, después de la prueba de Ángela:
  - Las pills de rol vuelven a los colores de siempre (gris, verde, ámbar, rojo, violeta), sólidas y con la forma nueva. El puesto elegido en el modal se ve igual.
  - El lápiz y el tacho de la tarjeta, uno sobre el otro, arriba a la derecha: el lápiz arriba y el tacho abajo (en la computadora y en el teléfono).
  - Modal rehecho: el primero se estiraba hasta el alto de la ventana y dejaba mucho espacio vacío, con los campos desparejos. Ahora mide 960 de ancho y entre 550 y 630 de alto, con apodo, nombre y camiseta en una fila, y las listas de wants y avoids del mismo alto que la columna de juego, con dos nombres por fila y scroll por dentro. Sin lugares vacíos para el Sprint 6: sus campos entran cuando lleguen (dónde va cada uno, en la dirección).
  - El análisis completo arranca «En palabras», con una frase por tema (si un equipo no tiene GK, dice quién ataja bien y cuántxs más pueden); las barras van sin números y el score se explica línea por línea, solo con lo que lo movió.
  - La pelota del switch: en inglés, el logo tal cual; en castellano, sus colores se intercambian con un fundido.
- [x] Rojo y Negro en vez de Team 1 y Team 2 (pedido de Ángela, 25/11): ROJO en rojo y NEGRO en negro, sobre una etiqueta gris clara; el Rojo con línea roja y fondo apenas rojo, el Negro con fondo negro; en el análisis, barras rojas hacia el Rojo y negras hacia el Negro. En las frases, ROJO y NEGRO en mayúscula, en su color y sin artículo, sin pill; NEGRO en negro puro, sobre una tarjeta de resultado un toque más clara. Las barras de la comparación, sobre fondo blanco, con ROJO y NEGRO arriba sin pill. El Negro lleva una línea gris arriba, como la roja del Rojo (RED y BLACK en inglés). «Copiar equipos» queda como estaba.
- [x] Verificado: lint, tipos, 104 tests, build y pruebas en Edge contra una API local, en tamaño computadora y teléfono (no en un teléfono real), en los dos idiomas y con privacy mode prendido y apagado: 57 chequeos del rediseño en cada tamaño, más las suites de la pantalla única (Sprint 3b) y del penal (Sprint 4), que siguen pasando, y una corrida a escala real con 61 jugadorxs inventadxs.

Prueba (desde el 25/11, en https://armaduki.vercel.app; antes, en local con la rama `sprint-5`):

1. Abrí https://armaduki.vercel.app. Si entra directo, sin el penal, es porque ese navegador ya tiene la clave guardada: para ver el penal, abrilo en una ventana privada.
2. En el penal, tocá el switch de la esquina: los textos pasan a castellano. Entrá con la clave.
3. Mirá la pantalla: las pills de rol con sus colores de siempre y, al pasar el mouse por una tarjeta, el lápiz arriba y el tacho abajo. Tocá el switch EN / ES del header: la pelota rueda y, en castellano, sus colores se invierten con un fundido. Recargá: sigue en el idioma que elegiste.
4. Elegí 10: con lx décimx suben arriba y el menú de orden dice «Selected». Sacá unx y elegí otrx. «Clear» → «Clear Selection» devuelve el orden que tenías.
5. «Generate Teams»: el Rojo y el Negro se reparten debajo de la lista, cada uno con su color, con el resumen. Abrí «Full Analysis»: arranca «En palabras», las barras no tienen números y el score se explica línea por línea. Probá también «Show Second Option» y «Copy Teams».
6. Para ver el fallback: elegí 10 con 3 GK. Arriba del resultado aparece por qué, qué se rompió y qué se mantuvo, y lo único rojo es lo roto.
7. Tocá «+ Add Player» y después el lápiz de unx jugadorx: el modal nuevo, compacto, con apodo, nombre y camiseta en una fila y las listas de wants y avoids al lado del juego. Guardar escribe en la planilla, como siempre.
8. Privacy mode (tres toques en el ojo del pie): prendido, no se ven ratings, Power ni la diferencia de rating del resumen.
9. Si algo no te cierra, decime qué.

## Sprint 6 - Campos de jugadorx (hecho)

Objetivo: cargar desde el modal los datos que la planilla ya tiene lugar para guardar (resto de la Fase 2) y crear equipos y grupos sin ir a la planilla. Decidido con Ángela el 25/11. Los esquemas están en `apps-script/README.md`; el modal, en `docs/DESIGN_DIRECTION.md`; la cobertura, en `docs/GENERADOR.md`.

- [x] **Segundo puesto** (F2-05.9), opcional: DEF, MID, ATT o GK, distinto del principal, en la columna `secondaryRole`. Se ve en el modal, en las tarjetas y en los equipos armados, al lado del principal, más chico y del mismo color, más suave. Las reglas siguen mirando solo el puesto principal (ver «Cosas por cerrar»).
- [x] Con GK de segundo puesto, «¿Ataja?» no se muestra y se guarda `good`, como con un GK principal. Si se saca GK, vuelve la respuesta que tenía.
- [x] **Cobertura de DEF y ATT**, el híbrido de Ángela: si un equipo se queda sin DEF principal, el score prefiere que tenga a alguien con DEF de segundo puesto, y lo mismo con ATT. Es una preferencia, no una regla, y pesa 15, lo que pesaba un want de un solo lado hasta el 2/12. El análisis lo cuenta en «Puestos»: «NEGRO no tiene DEF: defiende Caro, que también juega de DEF». Unx GK no cubre (está en el arco). Sin segundos puestos, los equipos salen idénticos a los de antes, también con fallback (2000 grupos al azar).
- [x] «¿Ataja?» arranca en `no` al sumar a alguien (ver «Cosas por cerrar»).
- [x] **Activx** (F2-05.10): un switch al lado de la × del modal, solo al editar. Apagado, esa persona no aparece en la lista, sale de lxs elegidxs y no se puede elegir; no se borra nada. El total cuenta solo a lxs activxs. La última opción del filtro de rol, «Inactive» («Inactivxs»), lxs muestra apagadxs, para volver a prenderlxs. Las listas de wants y avoids lxs dejan afuera, salvo que ya estén marcadxs.
- [x] **Notas** internas y opcionales (F2-05.11): texto libre en el modal, al lado de los grupos. En la computadora aparecen al dejar el mouse sobre la tarjeta o sobre lx jugadorx en los equipos armados; en el teléfono, solo en el modal. Privacy mode las oculta, también en el modal, y guardar con privacy mode las deja como estaban.
- [x] **Fecha de nacimiento** (F2-05.8), opcional: día, mes y año; con el año alcanza, y un día sin mes no se puede guardar. Va en la columna nueva `birthDate` (AAAA, AAAA-MM o AAAA-MM-DD), como texto; `birthYear` queda sin uso (se lee solo si `birthDate` está vacía). La edad se ve en el modal y en la tarjeta, debajo del número de camiseta; si falta el día, con «~». Privacy mode la oculta.
- [x] **Grupos** (F2-05.3): fichas en el modal, como los equipos, sin uno principal. Se leen de la pestaña `Groups`, en la misma lectura de siempre. Los días que puede cada unx quedan para más adelante (backlog).
- [x] **Crear equipos y grupos desde el modal:** una ficha punteada «+ New» («+ Nuevo») al final de cada fila. Se escribe el nombre (y, si es un equipo, se eligen sus dos colores: arrancan en el rojo y negro de la pelota); Enter crea y Escape cierra solo la ficha. Se guarda en la planilla y queda marcado. Un nombre que ya existe marca ese mismo. Cambiar nombres o colores y borrar sigue en la planilla; un modal propio queda en el backlog.
- [x] Mostrar el equipo en la tarjeta (F2-05.6): alcanza con los dos colores del equipo principal, en la esquina (25/11).
- [x] Al cerrar: los campos nuevos leen y escriben sin romper a lxs jugadorxs existentes (criterio de cierre de la Fase 2). Una fila sin las columnas nuevas, o editada a mano (un segundo puesto igual al principal, FLEX como segundo puesto, una fecha escrita como fecha), se lee sin problemas.
- [x] Arreglo que apareció al probar: al guardar un cambio, el backend volvía a escribir la fila entera, y la planilla volvía a leer su texto: «1994-03» pasaba a ser el 1/3/1994 y una camiseta «007», un 7. Ahora escribe solo las celdas que cambian, y la fecha, las notas y la camiseta se guardan como texto.
- [x] Backend publicado con `npm run backend:release` (25/11): producción pasó de la versión 21 a la 22, y las pruebas del pase dieron bien antes y después. Su primera lectura sumó la columna `birthDate` al final de la pestaña Players. Con un backend anterior, la app no ofrece fecha, grupos ni «+ New» (los perdería). El publicador se corre desde PowerShell: desde Bash, clasp lee la unidad `c:` en minúscula y frena con un falso «symlink».
- [x] **Ángela:** probó el sprint y anduvo todo bien (25/11).
- [x] Verificado: lint, tipos, 135 tests, build y pruebas en Edge contra una API local que corre `Code.gs` sobre planillas en memoria que, como Google Sheets, convierten en fecha el texto que parece una fecha. Nada tocó la planilla real. En tamaño computadora y teléfono (no en un teléfono real), en los dos idiomas y con privacy mode prendido y apagado:
  - El Sprint 6: unos 35 chequeos en cada tamaño.
  - La app nueva contra el backend de hoy (versión 21): sin fecha, grupos ni «+ New»; el segundo puesto, activx y las notas se guardan.
  - Escala real, con 61 jugadorxs inventadxs con segundo puesto, notas, fechas, 7 equipos y 5 grupos: a 360 px nada se sale de las tarjetas ni de los equipos. En la ventana de Ángela (unos 1100 × 920), con dos equipos y cinco grupos, el modal mide 960 × 740 y no scrollea; a 1280 × 680 su cuerpo scrollea unos 90 px.
  - Las suites de los sprints 3b, 4 y 5 siguen pasando.

Prueba (en https://armaduki.vercel.app):

1. Apagá privacy mode (tres toques en el ojo del pie): las notas, la fecha y la edad solo se ven así.
2. Tocá el lápiz de alguien. Arriba a la derecha, el switch «Active»; en la primera fila, «Born»; debajo de los equipos, los grupos y, al lado, las notas; al lado del puesto, «Second position».
3. Elegí un segundo puesto y guardá: en la tarjeta aparece al lado del principal, más chico. Si elegís GK, «Goalkeeper?» desaparece.
4. Poné solo el mes y el año (por ejemplo 3 y 1994), guardá y recargá la página: el modal tiene que seguir diciendo 3 y 1994, no 1/3/1994. Cambiá otra cosa de esa persona, guardá y recargá otra vez: tiene que seguir igual. La tarjeta muestra «~32 yrs» debajo del número.
5. Escribí una nota y guardá. Dejá el mouse sobre su tarjeta: la nota aparece abajo después de un momento. Con privacy mode prendido no aparece.
6. En los grupos, tocá «+ New», escribí «Segurola 20hs Jueves» y Enter: queda creado y marcado. Hacé lo mismo con un equipo, eligiendo sus dos colores. Guardá y mirá la planilla: aparecen en las pestañas Groups y Teams, y en la columna `birthDate` de Players, la fecha.
7. Apagá el switch de alguien y guardá: desaparece de la lista y de lxs elegidxs. En el filtro «Role», la última opción, «Inactive», lx muestra; desde ahí lx volvés a prender.
8. Elegí 10 con un solo DEF y alguien con DEF de segundo puesto, y generá: abrí «Full Analysis» y en «Positions» dice quién cubre DEF del lado que no tiene.
9. Tocá «+ Add Player»: «Goalkeeper?» arranca en «No».
10. Pasá a castellano: «Activx», «Segundo puesto», «Nacimiento», «Grupos», «+ Nuevo» e «Inactivxs».
11. Si algo no te cierra, decime qué.

## Sprint 7 - Filtros y orden (hecho)

Objetivo: encontrar rápido a quién elegir. Usa la búsqueda unificada del Sprint 3. Decidido con Ángela el 25/11: los equipos y los grupos se cargan de a unx en el modal, y los filtros no se recuerdan al recargar. Solo frontend: no toca la planilla ni el backend.

- [x] **Filtro por equipo** (F2-06.1, F2-06.3): un menú «Team» («Equipo») con cada equipo por nombre y sus dos colores. Aparece todx quien tenga ese equipo, sea o no su principal. Al final, «No team» («Sin equipo»): quienes no tienen ninguno, para ver a quién falta cargarle (un equipo borrado de la planilla cuenta como ninguno).
- [x] **Filtro por grupo** (F2-06.2): un menú «Group» («Grupo»), igual, con «No group» («Sin grupo») al final. El de día/lugar (F2-06.4) espera a los días (backlog).
- [x] Un equipo y un grupo por vez; se combinan entre sí, con el rol, el score, la búsqueda e «Inactive». Cuentan como filtros para «Clear Filters» y para «Showing X of Y players» («X de Y jugadorxs»). Se ven también con privacy mode. Sin equipos o sin grupos en la planilla, ese menú no aparece.
- [x] **El filtro de rol suma el segundo puesto:** «DEF» muestra primero a lxs DEF y después a quienes tienen DEF de segundo puesto (la pill chiquita dice quién es quién), con cualquier orden; solo «Selected» pone antes a lxs elegidxs. Lo mismo con GK, MID y ATT.
- [x] **Orden por camiseta** (F2-06.5): de menor a mayor; el 7 y el 007 empatan y desempata el apodo; sin número, al final.
- [x] **Orden por equipo** (F2-06.5): por el equipo principal, el de los colores de la esquina, en orden alfabético; sin equipo, al final; dentro de cada equipo, por apodo. Si alguien tiene equipos pero ninguno marcado como principal (una fila editada en la planilla), cuenta el primero, como en el modal, y su tarjeta muestra esos colores.
- [x] Sin orden por grupo: quien está en varios grupos no tiene un solo lugar, y el filtro ya lxs junta.
- [x] Dónde van: en el teléfono, rol, score y orden en una fila, y equipo y grupo debajo, a media fila (entra «Segurola 20hs…»); el menú de la derecha abre hacia la izquierda, así un nombre largo no se sale de la pantalla. Desde 960 px de ancho, todo en la fila de la búsqueda. Detalle en `docs/DESIGN_DIRECTION.md`.
- [x] Arreglo que apareció al probar: en un teléfono angosto, con el orden por score, el menú de orden quedaba en «S…» al lado de la flecha de dirección. Pasaba desde antes y no se veía porque con privacy mode no hay orden por score. Ahora dice «Score».
- [x] **Ángela:** probó el sprint y anduvo todo bien (25/11).
- [x] Verificado: lint, tipos, 145 tests, build y pruebas en Edge contra una API local que corre `Code.gs` sobre planillas en memoria (nada tocó la planilla real), en tamaño computadora (también a 1100 y 820 de ancho) y teléfono (también a 360), en los dos idiomas y con privacy mode prendido y apagado:
  - El Sprint 7: 33 chequeos en la compu y 35 en el teléfono, entre ellos que los menús abiertos no se salgan de la pantalla a 360 px y que sin grupos no aparezca su menú.
  - Las suites de los sprints 3b, 4, 5 y 6 siguen pasando, también la de escala real (61 jugadorxs, 7 equipos y 5 grupos).

Prueba (en https://armaduki.vercel.app):

1. Debajo de la búsqueda hay dos menús nuevos, «Team» y «Group» («Equipo» y «Grupo» en castellano). En el teléfono van en una segunda fila; en la compu, en la misma fila que la búsqueda.
2. Abrí «Team»: tus equipos por nombre, cada uno con sus dos colores, y al final «No team». Elegí uno: aparece todx quien lo tiene, sea o no su equipo principal. Debajo de la lista dice cuántxs se ven de cuántxs.
3. Abrí «Group» y elegí un grupo: quedan sus jugadorxs. Combinalo con un equipo o con un rol.
4. Elegí «No group»: son quienes no tienen grupo todavía. Abrí a unx con el lápiz, marcale un grupo y guardá: sale de esa lista. Lo mismo con «No team».
5. En «Role», elegí DEF: primero lxs DEF y después quienes tienen DEF de segundo puesto, con la pill chiquita.
6. En «Sort», probá «Shirt» (por número de camiseta, sin número al final) y «Team» (agrupadxs por equipo principal, con los colores de la esquina juntos).
7. «Clear» → «Clear Filters» deja todo como al principio. Recargá la página: los filtros vuelven a «All».
8. Con privacy mode prendido, «Team» y «Group» siguen; «Score» no.
9. Si algo no te cierra, decime qué.

## Sprint 8 - Wants y avoids con historial (hecho)

Objetivo: elegir relaciones más rápido, empezando por las de siempre. Decidido con Ángela el 25/11, cuando también sumó ocultar los avoids con privacy mode y que cada dispositivo recuerde privacy mode.

- [x] **Historial** (F2-07.1, F2-07.3, F2-07.5): la pestaña `RelationshipHistory`, con el contrato de la v1 (`sourceId`, `targetId`, `wantsCount`, `avoidsCount`, `updatedAt`). El backend suma 1 cada vez que un guardado trae un want o un avoid que esa persona no tenía, también al volver a marcarlo después de limpiarlo. Guarda quién marcó a quién, nunca resta y arranca vacío. «Clear Wants», «Clear Avoids» y «Clear Links» no lo borran: para empezar de cero se borran filas a mano en la pestaña. Un «no quiero» es un avoid. Los ids y la hora se guardan como texto, y si la pestaña fallara, el guardado de lx jugadorx igual queda.
- [x] Backend publicado con `npm run backend:release` (26/11): producción pasó de la versión 22 a la 23, y las pruebas del pase dieron bien antes y después. Desde ahí, cada guardado con un want o un avoid nuevo suma en la pestaña `RelationshipHistory`. Con la versión 22 la app anda igual, sin el historial en el orden.
- [x] **Lectura** (F2-07.2, F2-07.4, F2-07.6): el historial llega en `readAll`, con su propia clave. Vacío, o con un backend anterior, las listas andan igual. La app suma en su copia lo que guarda, así el orden ya lo tiene en cuenta sin recargar.
- [x] **Buscador** (F2-08.1, F2-08.2): uno solo, arriba de las dos listas. Filtra Wants y Avoids a la vez, por apodo o nombre y sin acentos, como el de la lista principal. Si no queda nadie, cada lista dice «Nadie con ese nombre». Escape limpia la búsqueda sin cerrar el modal, y Enter no guarda.
- [x] **Orden de cada lista** (F2-08.3 a F2-08.6), fijo al abrir el modal (buscar o tocar un botón no mueve a los demás):
  1. Lxs que esa persona ya tiene marcadxs, como hoy.
  2. Lxs que hoy la marcan a ella: al abrir a B, si A quiere a B, A aparece arriba en los Wants de B; lo mismo con los avoids. Pedido de Ángela: a veces el want se carga del lado que es más rápido, y en realidad era al revés.
  3. Los de siempre, contando las dos direcciones: que A haya querido a B suma en la lista de A y en la de B. Más veces, más arriba.
  4. La popularidad general: en Wants, lxs que más veces estuvieron en un want, de cualquier lado; en Avoids, lo mismo con los avoids.
  5. El resto, por apodo (antes iban en el orden de la planilla).
- [x] Se nota solo en el orden, sin números ni marcas. Siguen las pistas de quién lx quiere o lx evita (F2-08.7), y lxs inactivxs afuera salvo que ya estén marcadxs.
- [x] **Privacy mode oculta los avoids** (pedido de Ángela, 25/11): en el modal no aparece la lista de avoids y los wants ocupan todo el ancho; guardar deja los avoids como estaban. En el resultado no hay nombres ni cantidades de avoids: el resumen y el análisis hablan solo de wants, y si el reparto rompió o chocó con un avoid, dice «un avoid no se pudo cumplir» o «un avoid choca con los wants mutuos», sin nombres. Los equipos salen iguales: el generador sigue usando los avoids. El porcentaje social los sigue contando, sin decir quién. Si con privacy mode se marca un want con alguien que esa persona evita, el avoid se borra, como siempre.
- [x] **Privacy mode se recuerda** (pedido de Ángela, 25/11): cada dispositivo guarda si lo dejó prendido o apagado, como el idioma, y lo recupera al volver. Un dispositivo nuevo arranca con privacy mode prendido.
- [x] Validado en el teléfono: el buscador a todo el ancho y a 16 px (el iPhone no hace zoom), las listas con scroll y nada se sale de costado (F2-08.8).
- [x] **Ángela:** probó el sprint (26/11).
- [x] Al cerrar: los selectores buscan y ordenan por historial cuando existe (criterio de cierre de la Fase 2).
- [x] Verificado: lint, tipos, 163 tests, build y pruebas en Edge contra una API local que corre `Code.gs` sobre planillas en memoria, que ahora también convierten en fecha un texto con fecha y hora (nada tocó la planilla real), en tamaño computadora (también a 1100 de ancho) y teléfono, en los dos idiomas y con privacy mode prendido y apagado:
  - El Sprint 8: 28 chequeos en la compu y 27 en el teléfono. Entre ellos, que Enter en el buscador no guarde (y, de control, que en el apodo sí), que el historial siga después de «Clear Wants» y que con un backend anterior las listas anden.
  - Las suites de los sprints 3b a 7 siguen pasando, también la de escala real.

Prueba (en https://armaduki.vercel.app, mejor primero en el teléfono):

1. Apagá privacy mode (tres toques en el ojo del pie) y recargá la página: sigue apagado. Prendelo y recargá: sigue prendido. Dejalo apagado para lo que sigue.
2. Abrí a alguien con el lápiz. Arriba de las listas de wants y avoids hay un buscador: escribí el comienzo de un apodo y las dos listas quedan con esa persona. En la compu, Escape limpia la búsqueda sin cerrar el modal, y Enter no guarda.
3. Mirá el orden: primero lxs que esa persona ya tiene marcadxs, después quienes la marcan a ella (con el puntito verde o rojo), después los de siempre y el resto por apodo. El historial arranca vacío, así que los de siempre aparecen a medida que marcás.
4. En A, marcá a B como want y guardá; mejor un par de los de siempre, porque el conteo queda. En la planilla, la pestaña `RelationshipHistory` tiene una fila con los ids de A y de B (no los apodos), un 1 y la hora; en la barra de fórmulas se ve un apóstrofo antes del id y de la hora, y es lo esperado. Abrí a B: A aparece arriba en sus Wants, porque A lx quiere.
5. Volvé a A, desmarcá a B y guardá. Abrí a B otra vez: A sigue arriba, ahora por el historial. Si el par no era de los de siempre, borrá esa fila en la pestaña.
6. Prendé privacy mode y abrí a alguien: no está la lista de avoids y los wants ocupan todo el ancho. Guardá un cambio: sus avoids quedan como estaban (se ven al apagar privacy mode).
7. Elegí 10 con algún avoid entre ellxs y armá equipos con privacy mode prendido: ni el resumen ni el análisis nombran avoids. Apagalo: aparecen («Avoids 1/1», «Separadxs»).
8. Si algo no te cierra, decime qué.

## Sprint 9 - Partidos: armarlos y anotarlos (hecho)

Objetivo: anotar los partidos como se jugaron de verdad, con su resultado, sin importar si los armó la app, Ángela u otra persona. Pedido de Ángela (26/11): muchas veces los equipos no salen de la app, porque los arma otra persona (por ejemplo, por el color de las camisetas) o ella los cambia a mano, y quiere llevar los partidos por grupo, fecha y lugar, ver cuánto mide cada equipo y anotar los goles. Lo charlamos el 26/11: Ángela decidió lo de lxs arquerxs y los contadores, y le dio el «dale» al resto de lo propuesto. Las estadísticas van en el Sprint 10.

- [x] **Contrato de los datos** (F2-11.1, F2-11.2), como se propuso (detalle en `apps-script/README.md`): la planilla solo suma columnas.
  - `MatchHistory`, una fila por partido: siguen las columnas de la v1 y se suman `date`, `groupId`, `place`, `team1Goals`, `team2Goals`, `team1KeeperId`, `team2KeeperId`, `origin` y `updatedAt`. `score`, `stage` y `socialSatisfactionPct` guardan lo que medía el partido al anotarlo (vacíos sin análisis); `stage`, solo si los equipos son los de la app sin cambios. `origin` es `app`, `edited` o `manual`. `isTest` queda en `false`. Un arquerx vacío quiere decir que ese equipo rotó.
  - `MatchPlayers`, pestaña nueva: una fila por jugadorx y partido, con su equipo, goles, `conceded` (los que le hicieron), errores y una foto de ese día (puesto, segundo puesto, rating, atributos, si ataja, y sus wants y avoids con lxs del partido). Con la foto, un partido viejo mide lo mismo aunque cambien los ratings, y alguien borradx sigue apareciendo con su apodo.
  - Las dos van aparte de `RelationshipHistory` (F2-11.5). Las fechas, los ids, la hora y el lugar se guardan como texto: un lugar como `5/11` queda así.
- [x] **Backend** (F2-11.3): `saveMatch` guarda el partido entero (lo crea o lo reemplaza, con sus filas de `MatchPlayers`), así un reintento nunca duplica nada; `deleteMatch` lo borra; `readMatches` los trae. Los partidos se leen al abrir «Partidos» o un partido, nunca al abrir la app, y no quedan guardados en el dispositivo. `readAll` avisa que el backend guarda partidos: con uno anterior, «Partidos» y «Anotar partido» no aparecen.
- [x] **Ids que no se repiten** (salió haciendo el sprint): si se borraba a lx jugadorx con el id más alto, lx siguiente nuevx heredaba ese id, y con él su historial de links y ahora sus partidos. El backend recuerda el id más alto que se borró o que jugó un partido (propiedad `HIGHEST_PLAYER_ID` del script, también si la fila se borra a mano en la planilla) y la app nunca lo vuelve a dar.
- [x] **La lista «Partidos»** («Matches» en inglés), con el botón arriba a la derecha, al lado del idioma: del más nuevo al más viejo, cada partido con el día, el grupo, el lugar y el resultado en palabras («Ganó ROJO 5 a 3», «Empate», «Sin resultado»). «+ Nuevo partido» empieza uno, tocar uno lo abre para corregirlo, y el tacho lo borra con confirmación. Desde los partidos, el mismo botón dice «Jugadorxs».
- [x] **Armar a mano:** un buscador por apodo o nombre, sin acentos, ofrece a cada unx con dos botones, ROJO y NEGRO; ⇄ pasa a alguien al otro equipo y × lx saca. Escape limpia la búsqueda sin cerrar el partido y Enter no guarda. Lxs jugadorxs tienen que estar en la lista.
- [x] **Desde el resultado de la app** (F2-11.4): «Anotar partido», al lado de «Copiar equipos», abre el partido con los dos equipos del armado, encima del resultado. Al guardar volvés al resultado como estaba, y el botón pasa a «Ver partido».
- [x] **Fecha, grupo y lugar:** la fecha arranca en hoy (el día del teléfono, también después de las 21) y el lugar con el del grupo; un lugar escrito a mano queda aunque cambies el grupo.
- [x] **Arquerxs** (Ángela, 26/11: van fijxs y, si no hay arquerx, rotan): en cada equipo, «Al arco» arranca con su GK si tiene unx solx, y si no, en «Rotan»; se puede cambiar. Con arquerx fijx, lo que le hicieron sale del resultado: los goles del otro equipo, y el resto de ese equipo queda en 0. Si rotan, cada unx tiene su contador de «Le hicieron». Se vuelve a calcular en cada guardado.
- [x] **Cuánto mide:** el mismo resumen y el mismo análisis completo del resultado, para cualquier par de equipos de 5, con los lados como están (ROJO sigue siendo ROJO). Si el armado rompe reglas, un bloque dice cuáles y con quién, como el del fallback. Con otro tamaño, el partido se guarda sin análisis y una línea dice cuántxs tiene cada equipo.
- [x] **El resultado, con contadores** (Ángela, 26/11): los goles de cada equipo y, por jugadorx, − n + de goles, errores y, si su equipo rota, «Le hicieron». Aparecen cuando hay resultado. Si los goles con nombre no suman el resultado, se guarda igual y una línea gris lo dice.
- [x] **Privacy mode:** en el partido no se ven los ratings ni los errores, y guardar los deja como estaban; el análisis oculta lo mismo que en el resultado.
- [x] **El resultado se puede cargar después** (la propuesta): el partido se anota al armarlo y, cuando termina, se suman los goles; mientras tanto, la lista dice «Sin resultado».
- [x] **El botón atrás** (la propuesta): de «Partidos» vuelve a lxs jugadorxs, y con un partido abierto, lo cierra. Un link a un partido lo abre encima de la lista.
- [x] Backend publicado con `npm run backend:release` (26/11): producción pasó de la versión 23 a la 24, y las pruebas del pase dieron bien antes y después. El primer pedido después del pase le sumó a `MatchHistory` las columnas nuevas y creó `MatchPlayers`; después, una lectura de control confirmó que producción avisa que guarda partidos y que `readMatches` responde (sin partidos todavía). Con la versión 23 la app anda igual, sin «Partidos».
- [x] Verificado: lint, tipos, 202 tests, build y pruebas en Edge contra una API local que corre `Code.gs` sobre planillas en memoria (nada tocó la planilla real), en tamaño computadora y teléfono, también a 360 px, en los dos idiomas y con privacy mode prendido y apagado:
  - El Sprint 9: 74 chequeos en la compu y 77 en el teléfono. Entre ellos, «Anotar partido» y la vuelta al resultado como estaba, el lugar del grupo, arquerx fijx y rotan con los goles que les hicieron, privacy mode sin errores ni nombres de avoids, Escape con un menú abierto, armar a mano con el buscador, las reglas que rompe, app, editado y a mano, borrar, atrás, un link a un partido, y /matches en un dispositivo que todavía necesita la clave.
  - A escala real (61 jugadorxs con fotos y apodos largos), en tu ventana, a 390 y a 360 px: un nombre largo en el buscador ensanchaba el partido en el teléfono, y quedó arreglado.
  - Las suites de los sprints 3b a 8 siguen pasando. Dos chequeos del penal leían la pantalla después de una captura y a veces llegaban tarde, también con la versión anterior; ahora leen antes.
- [x] **Ángela:** probar el sprint (26/11): salió bien. Lo único: al buscar jugadorxs, el partido se agrandaba y se achicaba, y molestaba verlo (el ajuste, abajo).
- [x] **El partido no cambia de tamaño** (Ángela, 26/11, al probarlo). En la compu, el partido tomaba el alto de lo que tenía adentro y quedaba centrado, así que cada búsqueda, cada jugadorx que entraba, los contadores y el análisis lo agrandaban o lo achicaban, y lo movían. Ahora:
  - En la compu tiene siempre el mismo alto (880 px, o lo que entre en la ventana) y lo de adentro se desplaza, como en el teléfono. También mientras carga, así no salta cuando llega el partido. Un aviso corto (un partido que ya no está, sin conexión) tiene un marco a su medida.
  - Los resultados de la búsqueda flotan debajo del buscador, encima de los equipos, como un menú: nada se corre mientras buscás. Tocar afuera los cierra y deja el texto; al volver al buscador, aparecen de nuevo. Escape, también desde un botón ROJO o NEGRO, limpia la búsqueda sin cerrar el partido.
  - El renglón de «Equipos armados a mano», debajo del título, está desde el principio, así la cabecera no crece cuando entra lx primerx.
  - El lugar de la barra de scroll queda reservado, así nada se corre de costado cuando el partido empieza a desplazarse.
  - Un partido nuevo arranca con lugar vacío abajo, que se llena a medida que sumás jugadorxs. A Ángela le cerró así (26/11); la otra opción era que arrancara a su medida y creciera solo hacia abajo.
  - Verificado con 15 chequeos nuevos en la compu y 14 en el teléfono, con clicks y toques de verdad; contra la versión anterior fallaban. Cubren tres cosas:
    - El marco y los equipos quedan quietos al buscar, cuando entra lx primerx, con los contadores, con lxs diez y el análisis, y mientras carga el partido.
    - Los resultados flotan encima de los equipos, y tocar afuera los cierra y deja el texto.
    - Escape desde un botón ROJO o NEGRO no cierra el partido.
- [x] **Ángela:** probó el ajuste (26/11): todo ok.

Prueba (en https://armaduki.vercel.app, mejor primero en el teléfono):

1. Arriba a la derecha, al lado del idioma, hay un botón «Partidos» («Matches» en inglés). Abrilo: la lista está vacía. El botón atrás del teléfono te devuelve a lxs jugadorxs.
2. Elegí 10 y armá equipos. Al lado de «Copiar equipos» está «Anotar partido»: se abre el partido con los dos equipos, la fecha de hoy y, arriba, «Equipos de la app». La fecha usa el calendario del teléfono, que es nuevo en la app: fijate que se vea bien y que puedas cambiarla. Elegí el grupo: si la pestaña `Groups` tiene su lugar, se llena solo. Guardá: volvés al resultado, y el botón dice «Ver partido».
3. En la planilla, la pestaña `MatchHistory` tiene una fila nueva (las columnas nuevas quedaron a la derecha de las de antes) y la pestaña nueva `MatchPlayers`, una fila por jugadorx. En la barra de fórmulas, la fecha, los ids y la hora llevan un apóstrofo antes; es lo esperado.
4. Abrí «Partidos» y tocá el partido. Cargá el resultado: aparecen los contadores. En un equipo con GK, «Al arco» dice quién ataja; en uno sin GK dice «Rotan», y cada unx tiene «Le hicieron». Sumá algunos goles con «+» y guardá: la lista dice, por ejemplo, «Ganó ROJO 5 a 3».
5. Prendé privacy mode (tres toques en el ojo del pie) y abrí el partido: no se ven los errores ni los ratings. Apagalo: los errores siguen como los dejaste.
6. «+ Nuevo partido»: buscá a cada unx y sumalx con ROJO o NEGRO; ⇄ lx pasa al otro equipo. Con 5 y 5 aparece «Cuánto mide»; si el armado rompe una regla (por ejemplo, dos GK en un equipo), lo dice.
7. El partido del martes: cargalo así, con su resultado y los goles, y mirá cuánto medía. Los partidos que hayas creado solo para probar, borralos con el tacho de la lista (pide confirmación).
8. Si algo no te cierra, decime qué.

Prueba del ajuste (26/11, en https://armaduki.vercel.app):

1. En la compu, «Partidos» → «+ Nuevo partido»: el partido ya abre con todo su alto, con lugar vacío abajo. Buscá y sumá a varixs: los resultados aparecen flotando encima de los equipos y el partido no se mueve.
2. Con los resultados a la vista, tocá afuera (por ejemplo, en el título): se cierran y el texto queda. Tocá el buscador: vuelven.
3. En el teléfono, lo mismo: mientras buscás, los resultados tapan los equipos, y al sumar a alguien se cierran.
4. Si el lugar vacío del partido nuevo te molesta, decime y lo cambio para que arranque a su medida y crezca solo hacia abajo.

## Antes del Sprint 10 - Arreglos (hechos)

Dos los anotó Ángela en Notion el 27/11, después de probar el Sprint 9; los otros dos los pidió el 30/11, mirando el partido. Solo los positivos tocan el backend.

- [x] **El partido no pide lugar** (30/11). El nombre del grupo ya dice el día, la hora y el lugar.
  - El partido no muestra «Lugar». Arriba quedan, en una fila, la fecha, el grupo y el resultado (en el teléfono, el resultado abajo), y el buscador va debajo, a todo el ancho.
  - La lista de partidos muestra el grupo. Un partido viejo sin grupo muestra el lugar con el que se guardó.
  - En la planilla no se borra nada. La columna `place` queda: los partidos nuevos la dejan vacía, y uno viejo conserva su lugar aunque lo guardes de nuevo. La columna `place` de `Groups` ya no se usa.
  - Las estadísticas del Sprint 10 filtran por grupo y fechas, sin lugar.
- [x] **Instalarla como VolkosFood** (30/11). Hasta ahora Chrome no ofrecía instalarla, y al agregarla a la pantalla de inicio, Android la abría como un acceso directo, con la barra «armaduki.vercel.app» arriba. Le faltaba lo que VolkosFood sí tiene, y ahora lo tiene:
  - el manifiesto de la app (`public/manifest.webmanifest`), para que abra a pantalla completa;
  - los íconos: la pelota de armaduki sobre negro, en los tamaños de Android (192 y 512) y del iPhone (180);
  - el nombre y el ícono para el iPhone.

  Como VolkosFood, no guarda la app en el teléfono: siempre abre la última versión.
- [x] **Los contadores, como una planilla** (Ángela, 30/11: «me gustaría un mejor UI acá, muy raro quedó»).
  - **Antes:** cada fila repetía los nombres de los contadores. En un equipo que rotaba, bajaban a una tercera línea, así que los dos equipos quedaban con filas de distinto alto y los − n + no se alineaban.
  - **Las columnas:** con resultado, cada equipo nombra sus columnas una sola vez, arriba, y esa fila queda fija mientras se desplaza el equipo.
  - **Los contadores:** cada unx tiene sus − n + debajo de cada nombre, como una sola pastilla.
  - **El alto de las filas:** dos líneas en todas, el mismo en los dos equipos.
- [x] **Positivos y negativos** (Ángela, 30/11: «goles sí; goles que te hicieron, al pedo siento»). Las columnas pasan a ser «Goles», «Positivos» y «Negativos», a criterio de Ángela:
  - **Positivos:** un pase gol, un buen quite, una buena jugada. En las estadísticas, uno pesa lo mismo que un gol.
  - **Negativos:** culpable de un gol, mala onda. Los errores que ya estaban anotados pasaron a ser negativos, porque eran justamente «culpable de un gol».
  - **«Le hicieron» no se pregunta más.** «Al arco» queda: con arquerx fijx, el partido le guarda los goles del otro equipo para las estadísticas de arquerxs, sin pedir nada. Lo que se anotó antes, cuando un equipo rotaba, queda en la planilla.
  - **Privacy mode** oculta positivos y negativos: queda solo la columna de goles, y guardar los deja como estaban.
  - **La ayuda:** en la compu, pasar el mouse por «Positivos» o «Negativos» dice qué cuentan; en el teléfono no se ve.
  - **En la planilla:** la columna `errors` guarda los negativos, y se suma `positives` al final de `MatchPlayers`. Por eso hay que publicar el backend (versión 25).
  - **Con una app vieja:** si guarda un partido sin positivos (por ejemplo, la instalada, que no recarga sola), el backend conserva los que había. Con la versión 24, la app muestra goles y negativos, sin positivos.
- [x] Verificado: lint, tipos, 204 tests, build y pruebas en Edge contra una API local que corre `Code.gs` sobre planillas en memoria (nada tocó la planilla real), en compu y teléfono, también a 360 px:
  - Las pruebas del Sprint 9 pasan con los chequeos nuevos: 98 en la compu y 100 en el teléfono. Los nuevos cubren esto:
    - no se pide lugar, y un partido viejo conserva el suyo al guardarlo;
    - la fecha, el grupo y el resultado en una fila;
    - las columnas de la planilla, alineadas y del mismo alto, y la fila de nombres que queda fija;
    - goles, positivos y negativos, cada uno en su columna, y lx arquerx fijx con los goles del otro equipo;
    - privacy mode con solo los goles, y guardar sin perder positivos ni negativos;
    - con el backend de la versión 24, sin positivos.
  - Los tests del backend prueban dos cosas:
    - en una planilla que ya tiene partidos, la columna `positives` se suma al final, y las filas de antes leen 0;
    - un guardado sin positivos conserva los que había.
  - Una prueba nueva de la instalación: la página enlaza el manifiesto, Edge no encuentra nada que impida instalarla, y cada ícono es un PNG de su tamaño. Revisa el contenido de cada archivo, no solo que conteste, porque un archivo que falta igual devolvería la página.
  - A escala real (61 jugadorxs), en tu ventana, a 390 y a 360 px: nada se sale.
  - Las suites de los sprints 3b a 8 siguen pasando.
- [x] Backend publicado con `npm run backend:release` (30/11): producción pasó de la versión 24 a la 25, y las pruebas del pase dieron bien antes y después. Una lectura de control confirmó tres cosas:
  - producción avisa que guarda positivos;
  - el partido que ya estaba sigue entero: 1 partido y 10 jugadorxs, antes y después;
  - cada jugadorx tiene sus positivos, en 0.

  Con la versión 24 la app anda igual, sin positivos.
- [x] **Ángela:** probó los arreglos (1/12): «todo ok».

Prueba (en https://armaduki.vercel.app):

1. **El lugar.** Abrí «Partidos» → «+ Nuevo partido»: arriba quedan la fecha, el grupo y el resultado, sin «Lugar». En la lista, cada partido muestra su grupo.
2. **La planilla.** Abrí el partido del martes:
   - Cada equipo tiene arriba «Goles», «Positivos» y «Negativos», y los − n + van en columnas, todas las filas del mismo alto. Los errores que habías anotado aparecen como negativos.
   - Sumá algún positivo y guardá. En la planilla, la pestaña `MatchPlayers` tiene la columna nueva `positives`, al final.
   - Prendé privacy mode: queda solo la columna de goles.
   - En el teléfono, desplazá un equipo hacia abajo: los nombres de las columnas quedan arriba.
3. **Instalarla en Android.**
   - Borrá el acceso directo de armaduki que tenés ahora.
   - Entrá a https://armaduki.vercel.app con Chrome: tendría que ofrecerte «Instalar app». Si no aparece, está en el menú ⋮.
   - Abrila desde el ícono nuevo: pantalla completa, sin la barra de arriba.
   - Como no tiene botón de recargar, después de cada cambio que suba cerrala y abrila de nuevo.
4. **En un iPhone** (Compartir → «Agregar a inicio»): probablemente te pida la clave otra vez, porque la app instalada guarda sus datos aparte de Safari.
5. Si algo no te cierra, decime qué.

## Antes del Sprint 10 - Cinco cosas de Notion (hechas)

Las anotó Ángela en Notion y las pidió el 1/12, antes de las estadísticas. Lo charlamos ese día: le dio el «dale» a las propuestas y decidió cómo es el orden.

- [x] **Un loader mejor**, como el de la naranja de VolkosFood pero con la pelota de armaduki:
  - la pelota pica en el piso, se aplasta al caer, se estira al subir y su sombra se achica mientras está arriba;
  - debajo, una frase corta: «Trayendo el plantel…», «Trayendo los partidos…» o «Abriendo el partido…»;
  - aparece un instante tarde, así una lectura rápida no lo muestra.
- [x] **Niveles del score:** cuánto es mucho (¿−10 está bien y −240 no?). Son cinco, con el corte en −100 (Ángela, 1/12):
  - muy parejo: 70 o más;
  - parejo: 40 a 69;
  - jugable: 0 a 39;
  - desparejo: −1 a −100;
  - muy desparejo: menos de −100.

  Debajo del nivel, una barrita de cinco pasos, de muy desparejo a muy parejo, con el de ese armado prendido en su color. El análisis completo dice dónde empieza y termina cada nivel, y qué mira: solo qué tan parejos son los equipos, sin los wants de un solo lado ni la cobertura de DEF y ATT, que el score sí resta. Cuando restaron algo, dice el número del nivel («sin eso, este armado tiene 52: parejo»), así el score de arriba nunca parece contradecir los rangos. Los cortes se ajustan con los resultados, cuando haya unas 20 mezclas anotadas (2/12). Como referencia: −10 es lo mismo que 11 puntos de rating de diferencia, y −240, que 34.
- [x] **El loader al abrir en el celular:** al abrir no se veía que cargaba, y recién se notaba cuando aparecía «Partidos». La app muestra lo que guardó la última vez y decía «Actualizando…» abajo de todo, donde en el teléfono no se ve. Ahora, mientras se actualiza, la pelota del logo pica, en cualquier pantalla y sin correr nada. Cuando termina, aterriza y se queda quieta.
- [x] **El orden «Partidos»** («Matches» en inglés), el de entrada: lxs que más juegan primero. El nombre es corto para que entre en el menú de un teléfono de 360 px («Más juegan» no entraba). Lo que decidió Ángela (1/12):
  - **Todos los partidos cuentan:** cada partido pesa la mitad por cada mes que pasa. Así arriba quedan lxs que vienen seguido últimamente; alguien que jugó mucho pero dejó de venir baja de a poco, y si vuelve, sube.
  - **Con un grupo elegido** en el menú «Grupo» de la lista, cuentan solo los partidos de ese grupo.
  - **Lxs que nunca jugaron** van al final, en el orden de creación, como estaban.
  - **Con lxs 10 elegidxs**, suben como siempre, y cada parte sigue este orden.
  - **De dónde sale:** cada lectura trae quién jugó cada partido, con su día y su grupo (el backend necesita la versión 26). El dispositivo lo guarda con su copia, así la lista abre en este orden antes de que conteste la planilla. Un partido que guardás o borrás también entra en esa copia, así la próxima vez abre ya en orden y nada se mueve cuando contesta la planilla; mientras tanto, la lista de la pantalla no cambia.
  - **Dos veces se va a reacomodar sola, una sola vez cada una:** la primera vez que abras después de esta actualización (la copia guardada todavía no tiene los partidos), y después de anotar un partido desde otro dispositivo.
  - **El orden de antes** se llama ahora «Creación» («Added» en inglés).
- [x] **Elegir a lxs de un partido guardado:**
  - abajo del partido, «Elegir a estxs jugadorxs» lxs elige en la lista, en lugar de lo que estaba elegido;
  - te lleva ahí con ellxs arriba, listo para «Armar equipos»; un resultado armado con lxs de antes se va;
  - lxs borradxs o inactivxs no se pueden elegir, ni más de 10: un aviso dice quiénes quedaron afuera, hasta que lo cerrás;
  - en el teléfono, el botón va en su propia fila, arriba de «Cancelar» y «Guardar partido».
- [x] Verificado: lint, tipos, 217 tests, build y pruebas en Edge contra una API local que corre `Code.gs` sobre planillas en memoria, con partidos inventados de distintas fechas y grupos (nada tocó la planilla real), en compu y teléfono, también a 360 px, en los dos idiomas:
  - **Una prueba nueva de las cinco cosas:** 32 chequeos en la compu y 33 en el teléfono. Cubren esto:
    - el loader con su frase;
    - el logo que pica mientras se actualiza y aterriza al terminar;
    - la lista guardada, que ya abre en orden y no se mueve cuando contesta la planilla, también después de anotar un partido que cambia el orden;
    - el orden por partidos y por grupo, y lxs que nunca jugaron al final;
    - los cinco niveles con su barra, un partido muy desparejo, y uno con un want de un solo lado roto, donde el análisis da el número del nivel;
    - elegir desde la lista de partidos y desde «Ver partido», con el aviso de quiénes quedaron afuera;
    - el pie del partido, que entra a 360 px.
  - **Las suites de los sprints 3b a 9 siguen pasando,** con los nombres nuevos del menú «Orden».
- [x] Backend publicado con `npm run backend:release` (1/12): producción pasó de la versión 25 a la 26, y las pruebas del pase dieron bien antes y después. Una lectura de control confirmó que avisa que manda el registro de partidos, con una entrada por partido, cada una con su día y su gente, y que los partidos siguen iguales: 2 partidos y 20 filas de jugadorxs, antes y después. Con la versión 25 la app anda igual, con la lista en el orden de creación.
- [x] **Ángela:** probó las cinco (2/12): «todo ok».

Prueba (en https://armaduki.vercel.app; si la tenés instalada, cerrala y abrila):

1. **El logo:** al abrir, la pelota del logo pica hasta que termina de actualizar; ahí aterriza y aparece «Partidos».
2. **El orden:** la lista abre en «Orden: Partidos», con lxs del partido del martes arriba. Probá «Grupo»: con un grupo, el orden mira solo sus partidos. «Creación» es el orden de antes.
3. **Los niveles:** armá equipos. Debajo de «Parejo» (o el nivel que salga) está la barrita; en «Análisis completo», al final de la cuenta, dice dónde empieza y termina cada nivel.
4. **Elegir:** abrí «Partidos», tocá el partido del martes y «Elegir a estxs jugadorxs». Te lleva a la lista con lxs 10 arriba, listo para armar. Si alguien está inactivx, un aviso lo dice.
5. **El loader nuevo** aparece cuando algo tarda: por ejemplo, al abrir «Partidos». Es la pelota picando con su frase.
6. Si algo no te cierra, decime qué.

## Antes del Sprint 10 - Tipos de partido: mezcla, amistoso y torneo (hecho)

Pedido de Ángela (1/12): anotar partidos que no son un 5 contra 5 mezclado.
- **Amistoso:** dos equipos de la pestaña `Teams`, con gente anotada en la app y cambios durante el partido.
- **Torneo:** uno de sus equipos contra un rival que no está en la app.

Va antes de las estadísticas, porque cambia lo que van a contar. Lo que decidió Ángela (1/12), y cómo quedó:

- [x] **Tres tipos**, arriba de todo en el partido: «Mezcla», «Amistoso» y «Torneo» («Mix», «Friendly» y «Tournament» en inglés).
  - «Mezcla» es ROJO contra NEGRO, como hasta ahora. «Anotar partido» arranca como mezcla, y los partidos anotados hasta ahora son mezcla.
  - En la planilla, `kind` vale `mix`, `friendly` o `tournament`; vacío es mezcla.
- [x] **Amistoso:**
  - Debajo del tipo, «Equipos»: un equipo «vs» el otro, de la pestaña `Teams`, con sus colores. El segundo menú no ofrece el que ya está elegido en el primero.
  - Desde ahí, el resultado, la cabecera de cada lado, los botones del buscador y las frases del análisis dicen el nombre del equipo, sobre sus colores, en lugar de ROJO y NEGRO. Un nombre largo se corta con «…».
- [x] **«Sumar el plantel»:** al pie de cada lado, por ejemplo «Sumar el plantel (7)». De un toque suma como titulares a lxs activxs que tienen ese equipo en su ficha y no están en el partido. Después se saca con × a quien no vino.
- [x] **Titulares y suplentes:**
  - Con más de 5 en un lado, cada fila tiene una flecha, como en las planillas de fútbol: ↓ la manda al banco y ↑ la vuelve a titular. En un 5 contra 5 no aparecen.
  - La fila no se mueve: queda más tenue y dice «banco». Es más corto que «suplente», así en un teléfono de 360 px le queda lugar al nombre.
  - Se mide solo a lxs titulares: con 5 contra 5 aparece «Cuánto mide»; si no, una línea dice cuántxs titulares tiene cada lado. Se puede subir y bajar a gusto para mirar cada momento. No hay historial de cambios: queda como quede.
  - Lxs del banco también tienen sus contadores: unx suplente también hace goles.
- [x] **Cuánto mide en un amistoso:** el balance y el análisis, sin los vínculos ni las reglas del generador (owner bias, avoids, límites de GK y DEF), que son para armar mezclas. Se puede cambiar si querés verlas.
- [x] **Torneo:**
  - «Equipos»: tu equipo «vs» el rival, que se escribe; y «Torneo», su nombre, si tiene.
  - Se anota solo tu lado: jugadorxs, arquerx, goles, positivos y negativos, y el resultado. Tu arquerx fijx se lleva los goles del rival, para las estadísticas de arquerxs.
  - Junto al resultado, el rival dice «Rival», así nada se mueve mientras escribís su nombre, ni siquiera el pie cuando el rival es lo último que faltaba. Su nombre aparece en un recuadro al lado de tu equipo.
  - No hay ⇄ ni «Cuánto mide»: para medir hacen falta los dos equipos.
  - Si pasás una mezcla a torneo, lxs del otro lado quedan ocultxs, no se borran: un aviso dice que no se guardan, y volviendo a mezcla aparecen. Si unx de ellxs jugó en tu equipo, lx buscás y lx sumás.
  - En la planilla, `rival` y `tournament`, de texto.
- [x] **La lista:** un amistoso dice «Amistoso» junto al grupo, y el resultado con los dos equipos: «[EQUIPO A] 3 a 2 [EQUIPO B]», o «vs» si todavía no tiene. Un torneo dice «Torneo» con su nombre, y tu equipo contra el rival.
- [x] **El orden «Partidos»:** cuentan los amistosos y los torneos (de un torneo, tu lado). Así arriba quedan lxs que están activxs y se pueden invitar, y quien se fue de viaje o se lesionó baja de a poco.
- [x] **La planilla** (backend, versión 27):
  - `MatchHistory` suma `kind`, `team1TeamId`, `team2TeamId`, `rival` y `tournament`;
  - `MatchPlayers` suma `bench`;
  - una app instalada de antes que guarda un partido no le borra el tipo, los equipos ni el banco;
  - con la versión 26 la app anda igual, sin tipos ni banco: todo es mezcla.
- [x] **Un detalle de colores:** un equipo con un color claro y uno oscuro (azul y amarillo, por ejemplo) no tiene un color de letra que se lea sobre los dos. En estas etiquetas el nombre lleva un halo finito del tono contrario, solo en esos casos.
- [x] Verificado: lint, tipos, 229 tests, build y pruebas en Edge contra una API local que corre `Code.gs` sobre planillas en memoria (nada tocó la planilla real). Con equipos y jugadorxs inventadxs, en compu y teléfono, también a 360 px, en los dos idiomas:
  - **Una prueba nueva de los tipos:** 55 chequeos en la compu y 61 en el teléfono. Cubren esto:
    - el amistoso con sus dos equipos y sus planteles;
    - el banco, con las filas quietas y la medida con 5 titulares contra 5;
    - guardarlo, volver a abrirlo y verlo en la lista;
    - una mezcla de antes pasada a amistoso, con su resultado y sus goles;
    - el torneo: el rival y el torneo se escriben sin que nada se mueva, se guarda solo tu lado y lx arquerx se lleva los goles del rival;
    - el otro lado oculto en un torneo, y unx recuperadx;
    - un backend de antes, sin tipos ni banco;
    - los nombres largos a 360 px, también con los ratings a la vista;
    - en la lista, un grupo con nombre largo, como los tuyos (día, hora y lugar), y un torneo del año pasado: el día queda entero y lo que se corta con «…» es el grupo o el torneo. Antes de este arreglo, en el teléfono el día quedaba encima de la etiqueta del tipo.
  - **Las suites de los sprints 3b a 10 siguen pasando.**
- [x] Backend publicado con `npm run backend:release` (1/12): producción pasó de la versión 26 a la 27, y las pruebas del pase dieron bien antes y después. Una lectura de control, antes y después, dio lo mismo: 2 partidos y 20 filas de jugadorxs, todos leídos como mezcla y nadie en el banco. Ahora avisa que guarda los tipos (`matchKinds`). Los 10 equipos tienen plantel activo, así que «Sumar el plantel» tiene a quién sumar en todos. La versión 26 queda para volver atrás.
- [x] **Ángela:** probó los tipos (2/12): «todo ok».

Prueba (en https://armaduki.vercel.app; si la tenés instalada, cerrala y abrila):

1. **El amistoso de hoy:** si lo anotaste como mezcla, abrilo en «Partidos», tocá «Amistoso» y elegí los dos equipos. Quedan todxs en su lado, con el resultado y los goles. Guardá: en la lista dice «Amistoso» y los dos equipos.
2. **Uno nuevo:** «+ Nuevo partido», «Amistoso», elegí los equipos y tocá «Sumar el plantel» en cada lado. Sacá con × a quien no vino.
3. **El banco:** con más de 5 en un lado, mandá gente al banco con ↓ hasta que queden 5 contra 5: aparece «Cuánto mide». Subí y bajá con ↑ y ↓ para comparar.
4. **Un torneo:** «Torneo», tu equipo, el rival y el nombre del torneo; «Sumar el plantel» y el resultado.
5. Si algo no te cierra, decime qué.

## Sprint 10 - Estadísticas (hecho)

Objetivo: ver cómo van lxs jugadorxs y los equipos con los partidos anotados. Lo charlamos el 26/11, el 1/12 y el 2/12: lo marcado con su nombre lo decidió Ángela, y el resto son los defaults que propuso Claude. Es solo la app: sale de lo que ya guardan los partidos, sin tocar la planilla ni publicar el backend.

- [x] **Su propia pantalla** (Ángela, 2/12): «Estadísticas» («Stats» en inglés) va al lado de «Jugadorxs» y «Partidos», no adentro de «Partidos», porque son estadísticas de lxs jugadorxs y de los partidos.
  - Las tres pantallas son pestañas. En el teléfono no entran en el header: a 360 px, al lado del idioma queda lugar para un solo botón. Por eso van en una fila propia debajo del logo, un tercio cada una y fija con el header (Ángela eligió esta opción el 2/12; la otra era un botón de menú). En la compu van en el header, donde estaba «Partidos».
  - La de la pantalla en la que estás va en blanco, con la línea roja de la pelota debajo.
  - La fila está desde que abre la app, así nada se corre cuando contesta la planilla. Con un backend que no guarda partidos queda con «Jugadorxs» sola.
  - El resultado del armado frena debajo del header más alto del teléfono.
- [x] **Filtros:** grupo, fechas (todo, este mes, este año, o desde/hasta) y tipo (Ángela, 2/12): todos, que es con el que arranca, solo mezclas, solo amistosos o solo torneos. Debajo, lo que abarcan, por ejemplo «9 partidos · 30 jugadorxs».
- [x] **Cuentan los tres tipos** (Ángela, 2/12). De un torneo, tu lado. Un amistoso cuenta para lxs jugadorxs de los dos equipos.
- [x] **Tres partes**, con los mismos filtros: «Jugadorxs», «Equipos» y «La app» (que se titula «¿Acierta la app?»). Se pasa de una a otra con tres botones debajo de los filtros.
- [x] **Arriba, en frases.** Cada una aparece cuando alguien llega a 3 partidos:
  - quién ganó más;
  - quién hizo más goles;
  - quién aportó más: goles más positivos menos negativos, que pesan uno cada uno (Ángela, 30/11);
  - al arco, a quién le hicieron menos goles por partido, con sus vallas invictas. Esta pide 3 partidos como arquerx fijx.
- [x] **Lxs jugadorxs, en una lista:** como la de jugadorxs, con la foto, el apodo, una línea corta («7 partidos · ganó 4 · 3 goles») y, a la derecha, el número del orden elegido: Ganados, Partidos, Goles, Aporte o Al arco. Con positivos, negativos y aporte, una tabla no entra en el teléfono.
- [x] **El detalle de cada unx**, al tocarlx:
  - cómo le va en una frase, con su racha;
  - sus partidos;
  - su arco, si atajó fijx;
  - sus positivos y negativos;
  - con quién más ganó: solo en mezclas, con un mínimo de 3 partidos juntxs (Ángela, 2/12);
  - va en la dirección (`?player=`), así el botón atrás del teléfono lo cierra; si no tiene positivos ni negativos, lo dice así.
- [x] **Equipos** (Ángela, 2/12): todos los equipos, no solo uno elegido como «mi equipo», porque Ángela puede seguir a varios: tiene dos, y con amigas quizás se anoten en un torneo con otro.
  - Cada equipo de la pestaña `Teams` que jugó un amistoso o un torneo, con más partidos primero: partidos, ganados, empatados y perdidos, y goles a favor y en contra.
  - Al tocarlo: contra quién jugó, en qué torneo, y sus jugadorxs con lo que hicieron jugando para él.
  - Todo sale de lo que jugó cada lado, invitadxs incluidxs, y no de los equipos de la ficha de cada unx.
  - Un equipo del que solo se anotaron uno o dos partidos, contra uno de los de Ángela, muestra esos. A ella le parece bien (2/12).
  - La idea de elegir «mi equipo» quedó afuera, y con ella la de que un torneo nuevo arrancara con ese equipo ya elegido.
- [x] **¿Acierta la app?** Cruza lo que medía cada partido con cómo terminó. Lo calcula el generador de hoy con la foto de ese día. Así quedó después de que Ángela lo probara (2/12):
  - **Lxs titulares, también en los amistosos.** Cuentan las mezclas y los amistosos con 5 titulares contra 5; el banco no cuenta. Ángela deja de titulares a lxs cinco que más jugaron, aunque no hayan arrancado. Los torneos no, porque del rival no hay jugadorxs. Si lxs titulares no son 5 contra 5, el partido no se mide y una línea dice cuántos quedaron afuera. (Antes contaban solo las mezclas sin nadie en el banco.)
  - **Un veredicto por partido.** Si la app dijo muy parejo, parejo o jugable, «acertó» si terminó parejo y si no, «terminó desparejo». Si dijo desparejo o muy desparejo, «acertó» si ganó el más fuerte por más de 2, «terminó parejo» si fue por 2 o menos, y «ganó el otro» si ganó el más débil. Antes solo decía «parejo» o «no parejo», y un muy desparejo que terminó en goleada parecía un error.
  - **Las frases** cuentan los aciertos: en total, por nivel («Cuando dijo «muy desparejo», acertó en 1 de 3; 1 terminó parejo y en 1 ganó el otro»), según quién armó los equipos, con los amistosos aparte, y cómo le fue al equipo más fuerte.
  - **El más fuerte es el de más Power**, que suma el rating y los atributos: la misma medida del owner bias (Ángela, 2/12, para que «más fuerte» quiera decir lo mismo en toda la app). Antes «a favor de» miraba solo el rating, y pasó que nombraba a un equipo mientras el owner bias decía que el más fuerte era el otro. Por eso la frase del owner bias ahora aclara «(más Power: rating y atributos sumados)».
  - **Cada partido**, debajo de las frases: el día, el nivel y, si dijo desparejo, «a favor de» el más fuerte; el resultado con los nombres de los equipos, y el veredicto (acertó en verde, ganó el otro en ámbar, el resto en gris). Tocarlo abre el partido, para ver su «Cuánto mide».
  - Con menos de 20 partidos, una línea dice que todavía son pocos para sacar conclusiones.
  - Con unas 20 mezclas sirve para ajustar los cortes de los niveles y los pesos del score, y para probar la propuesta de rating y atributos («Cosas por cerrar»). Eso no entra en este sprint.
- [x] **Privacy mode** (Ángela, 2/12: la página se puede ver, pero tiene que quedar objetiva):
  - se ve lo que sale solo de los resultados y los goles: partidos, ganados, empatados y perdidos, goles, el arco, con quién más ganó y los equipos;
  - se oculta lo que sale del criterio de Ángela: los positivos, los negativos, el aporte (su orden y su frase) y todo «¿Acierta la app?», que sale de los ratings;
  - las frases dicen resultados, nunca una opinión.
- [x] **Lo demás** (defaults del 26/11 y el 2/12):
  - cuentan solo los partidos con resultado;
  - «Ganados» va por porcentaje, con un mínimo de 3 partidos; quien tiene menos queda abajo, aparte;
  - un partido parejo es un empate o una diferencia de hasta 2 goles;
  - el banco no se cuenta aparte: para los partidos, los goles y el orden «Partidos», todxs lxs anotadxs jugaron (solo «¿Acierta la app?» mide a lxs titulares);
  - los negativos van solo en el detalle de cada unx, nunca en un ranking propio;
  - al arco cuenta solo lx arquerx fijx: cuando un equipo rotaba no se sabe quién atajó cada gol, así que no cuenta para nadie (Ángela, 30/11);
  - los goles sin nombre suman al resultado, pero a nadie en particular;
  - alguien borradx aparece con el apodo de ese día, y lxs inactivxs, si jugaron.
- [x] Verificado: lint, tipos, 237 tests (8 nuevos de las estadísticas, con los números calculados a mano) y build. Pruebas en Edge contra una API local que corre `Code.gs` sobre planillas en memoria (nada tocó la planilla real), con jugadorxs, equipos, grupos, resultados y fechas inventadxs:
  - **Una prueba nueva de las estadísticas:** 58 chequeos en la compu y 67 en el teléfono. Cubren esto:
    - las tres pestañas: en el header en la compu y en su fila en el teléfono, ya presentes mientras se lee la planilla, sin que nada se mueva cuando contesta; en el teléfono, el resultado del armado frena debajo del header;
    - lo que abarcan los filtros, quién va adelante en palabras, cada orden con sus números, y quien tiene menos de 3 partidos, aparte;
    - el detalle de alguien: su frase, su racha, su arco, con quién más ganó (también empatadxs) y sus partidos. Se abre en la dirección y se cierra con el botón atrás, Escape o la ✕; dos toques rápidos en la ✕ vuelven una sola vez;
    - los equipos: contra quién (el rival escrito de dos formas es uno), sus torneos y sus jugadorxs, con una invitada;
    - «La app» mide a lxs titulares de las mezclas (también la que tiene a alguien en el banco) y del amistoso, y deja afuera los torneos y el partido sin resultado;
    - cada partido de «La app» tiene el veredicto que dice la regla para su nivel y su resultado. Tres mezclas inventadas, muy desparejas, muestran los tres casos: acertó, terminó parejo y ganó el otro, con «a favor de» el equipo de más rating;
    - las frases cuentan lo mismo que las filas, el amistoso dice los nombres de sus equipos, y tocar un partido lo abre y al cerrarlo vuelve a «La app»;
    - guardar desde ahí un partido con alguien más en el banco (4 titulares contra 5) vuelve a «La app», el partido sale de la lista y una línea dice que no se mide; elegir a sus jugadorxs desde ahí y volver atrás deja otra vez en «Estadísticas»;
    - privacy mode: no aparece ni un positivo, ni un negativo, ni el aporte, ni «La app», y al apagarlo vuelve lo que estaba;
    - cada filtro (tipo, grupo, sin grupo, este año, este mes, entre fechas), 360 px con nombres largos, inglés y un backend de antes.
  - **A escala real** (61 jugadorxs con fotos y apodos largos), en tu ventana, a 390 y a 360 px: las estadísticas y el detalle de alguien entran.
  - **Las suites de los sprints 3b a 10 siguen pasando**, con las pestañas en lugar del botón «Partidos». Una ahora revisa también que, al abrir con la lista guardada, la primera tarjeta no baje cuando contesta la planilla.
- [x] **Ángela:** probó (2/12).

Prueba (en https://armaduki.vercel.app; si la tenés instalada, cerrala y abrila):

1. **Las pestañas:** debajo del logo, «Jugadorxs», «Partidos» y «Estadísticas». Ya están al abrir, y cuando termina de actualizar no se mueve nada.
2. **Estadísticas:** tocá la pestaña. Arriba, lo que abarcan los filtros; después, quién va adelante, en palabras, y la lista por «Ganados». Con pocos partidos, casi todxs quedan en «Con menos de 3 partidos»: es lo esperado.
3. **Alguien:** tocá una fila y mirá su frase, sus goles, sus positivos y negativos y sus partidos. El botón atrás del teléfono lo cierra.
4. **Los equipos:** «Equipos» muestra los que jugaron amistosos o torneos. Tocá uno para ver contra quién jugó y sus jugadorxs.
5. **La app:** abrí el amistoso de ayer en «Partidos», dejá de titulares a lxs cinco que más jugaron de cada lado (con ↓ y ↑) y guardá. En «Estadísticas» → «La app», cada partido dice su nivel, a favor de quién si dijo desparejo, cómo terminó y si acertó. Tocá uno para abrirlo.
6. **Privacy mode** (tres toques en el ojo del pie): desaparecen los positivos, los negativos, el aporte y «La app». Apagalo y vuelven.
7. **Los filtros:** probá «Tipo: Solo mezclas», un grupo y «Entre fechas».
8. Si algo no te cierra, decime qué.

## Después del Sprint 10 - Wants, owner bias y el score (hecho)

Objetivo: lo que Ángela vio probando el score nuevo. Un want de un solo lado se rompió aunque quería que se respetara, y el owner bias la dejaba en el equipo apenas más débil. Lo charlamos el 2/12: lo marcado con su nombre lo decidió Ángela. Cada cambio va en su propio commit. Los wants se pueden volver atrás solos; el margen se apoya en el cambio del score, así que para sacar el del score hay que sacar antes el del margen.

- [x] **Wants de un solo lado más caros** (Ángela, 2/12): romper uno cuesta 40 en vez de 15. Los números, en «Cosas por cerrar».
- [x] **El score es qué tan parejo.** El resumen, la frase del análisis y la otra opción muestran el número del nivel, sin los wants de un solo lado ni la cobertura de DEF y ATT. Antes mostraban el total con esas preferencias, y un armado muy parejo con un want roto podía decir «Score 55», que es parejo.
  - En la cuenta, el score va primero, con su nivel. Si alguna preferencia restó, va después, con su propio total, «Con preferencias», que es el que usa la app para elegir. En un amistoso no aparecen.
  - Se muestra redondeado para abajo, así siempre cae dentro de su nivel.
- [x] **Cuánto costaba cada want roto.** Al lado de cada want de un solo lado que se separó, el análisis dice cuántos puntos perdía el mejor armado con lxs dos juntxs, y qué tan parejo quedaba. Siempre es más de lo que vale el want, porque si no habría ganado ese armado, aunque quedara casi igual de parejo: pasa cuando juntarlxs rompe otro want. Si ningún armado lxs juntaba sin romper una regla (dos GK, por ejemplo), lo dice.
- [x] **La otra opción** muestra su score y su nivel. Si es más pareja que la primera, dice qué resigna («Es más parejo, pero separa 1 want de un solo lado»), que es por lo que quedó segunda.
- [x] **Orden del fallback** (Ángela, 2/12). Cuando ningún armado cumple todas las reglas, se cuidan en este orden: owner bias, reparto de ATT y DEF, límites de GK y DEF, avoids y wants mutuos. La última es la primera que cede. Antes cuidaba primero los avoids, y con un avoid que chocaba con el owner bias mandó cuatro ATT al mismo equipo (jugable). Con el orden nuevo cede el avoid, las ATT van 2 y 2 y el armado sale parejo.
  - El texto de la app decía «Las reglas ceden en este orden» con la lista de la más cuidada a la menos: se leía al revés. Ahora dice «Si chocan, se cuidan en este orden (la última es la primera que cede)», y lo que se mantuvo y lo que se rompió van en ese mismo orden.
  - Dos GK que se quieren mutuamente ahora quedan separadas: el límite de GK se cuida antes que los wants mutuos.
- [x] **Margen del owner bias** (Ángela, 2/12: «un margen mayor está bien»). La regla sigue igual: nunca en el equipo más fuerte. Además, el score prefiere que su equipo tenga cerca de 1 punto de Power menos.
  - Cada punto que falta resta 20, como preferencia: no cambia el score que se ve ni el nivel. En la cuenta aparece como «Margen del owner bias».
  - Con su plantel, su margen pasa de medio punto a 1 en la mediana. Los equipos salen parejos o mejor 99 de cada 100 veces; muy parejos, 79 de cada 100 sin wants (antes 84) y 64 con un want en juego (antes 68).
- [x] Verificado: lint, tipos, 251 tests y build. Hay 10 tests nuevos:
  - el costo de un want roto, también cuando juntxs quedaba casi igual de parejo pero rompía otro want;
  - un empate, que el análisis dice como empate y no como «costaba 40 (el want vale 40)»;
  - un want que ningún armado podía respetar;
  - el orden del fallback: con 4 ATT y un avoid de la dueña de la app que choca con el owner bias, cede el avoid y las ATT van 2 y 2;
  - la otra opción que resigna un want;
  - el margen: su peso por encima del de la diferencia de Power, y que gane el armado con margen aunque otro sea un poco más parejo.

  Con su plantel, en solo lectura, el generador de verdad repite la medición: wants hacia ella respetados 92 de cada 100 y entre otrxs 95; su margen, 1 en la mediana; muy parejo 79 de cada 100 sin wants y 64 con un want en juego; parejo o mejor, 99 de cada 100. «¿Acierta la app?» sigue en 3 de 3, con los mismos niveles.

  Pruebas en Edge contra una API local con `Code.gs` y jugadorxs inventadxs: todas las suites de los sprints 3b a 10 pasan, con chequeos nuevos de los wants rotos y su costo, la cuenta con el margen y un partido medido a mano. Una suite nueva, a escala real (61 jugadorxs, apodos largos), mira el análisis y la otra opción en castellano, en tu ventana, a 390 y a 360 px.
- [x] **Ángela:** probó (16/12).

Prueba (en https://armaduki.vercel.app; si la tenés instalada, cerrala y abrila):

1. **Con vos entre lxs diez**, armá equipos. El resumen dice el score del nivel: el número siempre cae dentro de los rangos.
2. **Abrí el análisis.** En «Cómo se calcula el score», primero el score con su nivel. Si algo de lo que preferís restó (un want de un solo lado separado, un equipo sin quien cubra DEF o ATT, o tu margen), va debajo, con «Con preferencias» al final. «Margen del owner bias» aparece cuando tu equipo quedó con menos de 1 punto de Power de diferencia.
3. **Un want que convenga separar:** marcá uno de un solo lado entre dos de lxs más fuertes y armá. En «Links», al lado del want separado: cuánto costaba juntarlxs y cómo quedaba. Si lo hacés entre dos GK, dice que no había forma.
4. **«Ver otra opción»:** su score y su nivel. Si es más pareja que la primera, dice qué resigna.
5. **Un amistoso** (en «Partidos»): su cuenta no muestra preferencias.
6. **El armado con tu avoid y las 4 ATT:** ahora cede el avoid, las ATT van 2 y 2 y vos seguís en el equipo más débil. Abajo del bloque dice «Si chocan, se cuidan en este orden (la última es la primera que cede)», con tu orden.
7. Si algo no te cierra, decime qué.

## Sprint 11 - Lxs que se conocen (hecho)

Objetivo, charlado con Ángela el 16 y el 17/12: lxs que juegan juntxs en un equipo real se conocen. Del mismo lado hay más pases y más entendimiento, así que ese lado es un poco más fuerte, y la app suma ese plusito a la fuerza al emparejar. Conocer a alguien del otro lado vale para los dos equipos y se cancela: solo cuenta del mismo lado. Lo marcado con su nombre lo decidió Ángela; el resto son defaults de Claude («hacé el sprint 11», 17/12).

No es una preferencia para juntarlxs, que era la primera idea (F2-10.1: +1 al score por pareja junta). La app no lxs junta ni lxs separa a propósito: compensa. Y con el score del 2/12, un punto es una décima de Power, así que el +1 casi no cambiaba nada.

- [x] **El plusito** (Ángela, 17/12: «va por ahí»): cada par de un mismo lado que comparte un equipo (sus equipos o el principal; si comparten dos, cuenta una vez) suma 0,2 de Power a ese lado (`TEAMMATE_PAIR_POWER`). Tres que se conocen son 3 pares, +0,6; cuatro, 6 pares, +1,2; cinco, 10 pares, +2.
- [x] **«Más fuerte» lo incluye:** el plusito entra en el Power, así que lo usan la diferencia de Power del score, el owner bias y su margen, «a favor de» y «¿Acierta la app?». Si sus compañerxs caen con ella, su lado cuenta un poco más fuerte.
- [x] **Los partidos guardados:** la foto de cada partido no guarda los equipos de cada unx, así que se miden con los equipos de hoy, sin publicar el backend. El análisis de un partido anotado desde el resultado mide lo mismo que el resultado. Si alguien cambia de equipo, sus partidos viejos se miden con el nuevo.
- [x] **Cómo se ve:**
  - en el resultado, y en la otra opción, un puntito del color del equipo después del apodo de quien tiene compañerxs de su lado, con el segundo color como borde, así un equipo negro se ve sobre NEGRO. Al pasar el mouse dice «Juega en Celestes con Caro y Flor». No agrega ancho a la fila: con un apodo largo, baja con la última palabra;
  - en el análisis, en «En palabras», una línea «Se conocen. En ROJO, Sol, Caro y Flor, de Celestes (+0,6 de Power); en NEGRO, Lu y Noe, de Violetas (+0,2 de Power). Cada par de compañerxs del mismo lado suma 0,2 de Power». Con privacy mode, sin los números;
  - «Copiar equipos» queda igual: solo los apodos.
- [x] **Lo que cambia, con su plantel** (solo lectura, con el generador de verdad):
  - en 250 tandas al azar con ella, el armado cambia 25 de cada 100 veces; su lado nunca queda más fuerte contando a sus compañerxs (antes pasaba en 10, porque no se veía); sus compañerxs caen con ella 34 de cada 100 veces en vez de 39; muy parejo, 78 de cada 100, y parejo o mejor, todas;
  - en sus partidos reales hay más compañerxs juntxs que en las tandas al azar. Con lxs diez de sus 5 mezclas guardadas, el armado cambia en 4, y todas siguen por lo menos parejas;
  - «¿Acierta la app?» sigue acertando los 6 partidos. Dos niveles bajan un escalón y, en uno, el más fuerte pasa a ser el otro.
- [x] Verificado: lint, tipos, 259 tests y build. Hay 8 tests nuevos: el Power a mano con pares (y un par que comparte dos equipos), que el generador compense a tres compañerxs con los ratings iguales, el owner bias contando a su compañerx, el bloque del análisis, un partido medido con los equipos de hoy que da lo mismo que el resultado y guarda eso, «¿Acierta la app?» con el más fuerte que cambia, y los textos. Los tests de antes pasan sin tocarlos.
  - Pruebas en Edge contra una API local con `Code.gs` y jugadorxs inventadxs, en la compu, a 390 y a 360 px: quién va de cada lado, los puntitos y su color, el Power con el plusito, la línea en inglés y en castellano, privacy mode, la otra opción, «Copiar equipos», el partido anotado y uno guardado, un amistoso (donde cada lado ya se llama como su equipo, así que la línea no lo repite) y «¿Acierta la app?». A escala real (61 jugadorxs con fotos, apodos largos y 7 equipos, uno negro), en su ventana, a 390 y a 360 px: nada se sale y ninguna fila se ensancha.
  - Las pruebas de los sprints anteriores vivían en una carpeta temporal que se perdió; esta vez se armaron de nuevo solo las de este sprint, en `node_modules/.cache/armaduki-qa` (git no la ve). Las de los sprints 3b a 10 no se volvieron a correr.
- [x] **Ángela:** probó (17/12). Revisar el 0,2 con unos 20 partidos queda para más adelante, con lo demás que espera esos partidos («Cosas por cerrar»).

Prueba (en https://armaduki.vercel.app; si la tenés instalada, cerrala y abrila):

1. **Armá equipos** con varixs que juegan en un mismo equipo. Al lado del apodo de quien tiene compañerxs de su lado aparece un puntito del color del equipo. En la compu, al pasar el mouse dice con quién.
2. **El Power** de cada lado ya incluye el plusito. En el análisis, «Se conocen» dice quiénes, de qué equipo y cuánto suma cada lado.
3. **Cinco de un mismo equipo juntxs:** anotá un partido a mano con las cinco del mismo lado. En «Cuánto mide», ese lado suma 2 de Power, y el nivel lo muestra.
4. **Privacy mode:** los puntitos y los nombres quedan; los números se van.
5. **Un partido guardado:** abrilo en «Partidos» y mirá su análisis: cuenta con los equipos de hoy. En «Estadísticas» → «La app», cada partido ya lo cuenta.
6. Si el plusito te parece mucho o poco, decime: es un solo número.

## Cierre de la v3 - Lo de Notion (17/12)

Bugs y cositas que Ángela anotó en su Notion para cerrar la v3. Se copiaron acá el 17/12, sin nombres, y la página de Notion quedó en blanco: sigue llamándose «armaduki», con un encabezado rojo «TO DO V4» adentro (así la dejó Ángela). Las capturas se describen en palabras: tenían nombres reales.

- [x] **Las pills de ROJO y NEGRO** (hecho, 17/12). Eran blancas con letra roja o negra; ahora ROJO va en una pill roja y NEGRO en una negra, las dos con letra blanca y sin borde (Ángela sacó el gris de la negra: la roja no tiene), en los encabezados, la lista de partidos, las estadísticas y también en las frases del análisis. El pedido: Probar el fondo del color de cada lado con letra blanca, como las de los equipos, y usarlas también en las frases del análisis, donde ROJO y NEGRO van en letras de color: el negro casi no se lee sobre el fondo oscuro.
- [x] **La otra opción, con su análisis** (hecho, 17/12). «Ver otra opción» tiene su propio «Análisis completo», plegado, al lado de «Copiar otra opción».
- [x] **Positivos y negativos** (hecho, 17/12: la opción B, «la de los puntos»). Cada uno es una pill de su color con su cuenta: «+2» en verde, «−1» en rojo; en 0, solo el contorno con su signo. Tocarla suma uno; mantenerla apretada medio segundo saca uno (en la computadora también el clic derecho, y Supr con el teclado). Los goles siguen con «− n +». Antes: en el editor cada columna era un contador «− n +», y en negativos el «+» para sumar uno confundía. Ángela: que cada jugadorx pueda tener positivos y negativos, no un número que sube y baja; con color y una forma clara de borrar lo que se sumó.
- [x] **Que el segundo puesto DEF valga** (hecho, 17/12: la opción B, defensa y ataque). Cada lado suma su defensa y su ataque: unx DEF (o unx ATT) cuenta 1, quien lo juega de segundo puesto ½ y unx GK nada. Es una preferencia: medio punto de diferencia es libre y cada punto de más resta 20 al elegir, sin cambiar el score ni el nivel. En su captura, 2 a 0: −30, además de los −15 de la cobertura. Medido con su plantel (250 tandas al azar con ella): un lado con 1,5 o más de defensa que el otro pasa de 6 de cada 100 a 2, y de ataque, de 11 a 1; muy parejo, 74 en vez de 81; parejo o mejor, todas. El análisis lo dice en «Puestos» y la cuenta suma «Defensa y ataque desparejos». Detalle en `docs/GENERADOR.md`. Antes: la captura era un armado con lxs tres que defienden del mismo lado y del otro lado solo atacantes, porque las reglas miran solo el puesto principal. Ángela: que valga, pero menos que el puesto principal, y quizás como preferencia y no como regla.
- [ ] **Ángela: probar** las pills sin borde, positivos y negativos, el segundo puesto (17/12) y los goles en contra (18/12).
  - En el teléfono, en un partido con resultado: tocar «+» o «−» suma uno; mantenerlo apretado medio segundo saca uno, sin abrir menú ni marcar texto, y al soltar no vuelve a sumar.
  - Deslizar la lista con el dedo apoyado en una pill (también dejándolo quieto un momento antes) no cambia ningún número.
  - Segundo puesto: en un partido armado a mano con unx DEF y dos con DEF de segundo puesto del mismo lado, «Puestos» dice «ROJO defiende más: 2 a 0» y la cuenta resta 30 en «Defensa y ataque desparejos». Al armar equipos con esxs mismxs jugadorxs, la app lxs reparte.
  - Goles en contra: en un partido con un gol sin nombre (por ejemplo, 2 a 1 con un solo gol anotado del lado que hizo 2), tocar «¿En contra?» y elegir quién del otro equipo lo hizo. Aparece «en contra» debajo de su nombre y «Goles con nombre» se va; tocando la marca, se saca. Guardado y abierto de nuevo, sigue ahí. En Estadísticas, esa persona dice «Hizo 1 gol en contra».
  - Antes, cerrar y volver a abrir la app instalada, para que cargue la versión nueva.
  - Al tocar «¿En contra?», ningún nombre tiene que quedar marcado como elegido. Y al tocar la marca «en contra» para sacarla, no tiene que cambiar el contador de goles que está justo abajo.
  - Todo esto se probó con un teléfono simulado: la prueba de verdad es en el suyo.
- [x] **Goles en contra** (hecho, 18/12: la opción B, «aparece solo cuando hace falta»). Si al resultado de un lado le faltan nombres, al lado de «Goles con nombre: 1 de 2» aparece «¿En contra?»: se elige quién del otro equipo lo hizo, y queda una marca roja «en contra» en una línea debajo de su nombre (al lado del nombre, con dos puestos, cortaba un apodo corto en un teléfono de 360 px), que se saca tocándola. Si todos los goles tienen nombre, no se ve nada. No va en los torneos: del rival se anota solo el nombre. En las estadísticas va aparte: «Hizo 1 gol en contra», y en sus partidos; no suma a los goles ni al aporte, porque un negativo puede estar anotando el mismo gol. Privacy mode lo muestra, como los goles. Una columna nueva, `ownGoals`, en `MatchPlayers` (backend v28; con uno anterior, la app no ofrece nada). Antes: Ángela (17/12) quería anotarlos sin cargar más la pantalla, que ya está muy cargada.
- [x] **Torneo de verano** → a la v4 (Ángela, 17/12): un creador de torneos, otra función de la app. El primero, un cuadrangular este verano con su equipo como anfitrión. Ahí también van los goles en contra de los torneos.

## La demo pública (18/12, hecho)

Ángela necesita mostrar la app a gente que no la conoce. Cualquiera la puede usar sin código, con datos inventados; su app, con sus datos, pide el código. Charlado el 18/12: primero quería sus jugadorxs reales con los datos sensibles tapados, pero tapar en pantalla no es lo mismo que no mandarlos (cualquiera los ve con las herramientas del navegador) y la demo perdía los ratings y los atributos. Eligió todo inventado.

- [ ] **Ángela: probar** en una ventana de incógnito (sin código).
  - Abre directo, sin el penal: arriba, el chip «DEMO» con el candado, y un aviso de que es una demo.
  - Se ve todo: 70 jugadorxs inventadxs con su cara en píxel, ratings, atributos, 20 partidos y las estadísticas, con «¿Acierta la app?». Se puede probar todo (armar equipos, editar, anotar partidos) y al recargar vuelve a como estaba.
  - Tocar «DEMO» abre el penal: con un código cualquiera, atajada; con el tuyo, gol y entra tu app.
  - En tu app, arriba, el candado abierto: pregunta y cierra, olvida el código en ese dispositivo y vuelve a la demo.
  - En tu teléfono y en tu compu, que ya tienen el código, todo sigue igual que antes, salvo que ya no está el ojito.
- [x] **Todo inventado.** 70 jugadorxs activxs y 2 que ya no juegan, con la forma de su plantel (cuántxs de cada puesto, cómo se reparten los ratings, 25 con segundo puesto, quién ataja), contada sin nombres; apodos, nombres, equipos (5), grupos (3) y partidos inventados. Ningún apodo inventado coincide con uno suyo (se comprobó sin mostrar nombres). Los ids empiezan en 1001: nadie es la dueña, así que la demo no tiene owner bias. Se arma con `node scripts/build-demo.mjs`.
- [x] **Caras inventadas, en píxel** (Ángela eligió el estilo 3 entre 5): cada jugadorx con una combinación distinta de piel, pelo, ojos, boca, anteojos, gorra o vincha, y la camiseta de su equipo.
- [x] **20 partidos inventados:** 13 mezclas, 5 amistosos y 2 torneos, en las semanas antes de hoy (la fecha se calcula al abrir, así la demo nunca envejece), con goles, positivos, negativos y algún gol en contra.
- [x] **Que se entienda que es una demo:** el chip «DEMO» con el candado (se mueve un poco al entrar) y un aviso arriba, que se puede cerrar por la visita.
- [x] **El penal, detrás del candado,** con su ✕ y Escape para volver. Si un día el código cambia, la app vuelve a la demo con el penal abierto, diciendo que el código ya no entra.
- [x] **El ojito se fue** (Ángela, 18/12): la app es la demo, donde no hay nada que ocultar, o la suya. Lo que tapaba sigue en el código, apagado, para el backlog.
- [x] El backend no cambia: ya pedía el código para todo, así que sin código nadie ve lo real.
- [x] **El idioma del navegador** (Ángela, 18/12): una visita (o cualquier dispositivo que nunca eligió idioma) arranca en el idioma de su navegador: castellano si lo pide, inglés si no. Cuando alguien usa el switch, ese dispositivo lo recuerda. Hasta ahora todo dispositivo nuevo arrancaba en inglés.

## Cosas por cerrar

- [x] **Prioridad del fallback del generador.** Desde el 2/12, el orden de Ángela: owner bias > spread ATT/DEF > límites GK/DEF > avoids > wants mutuos (la primera se cuida primero). Antes: avoids > wants > owner bias > spread ATT/DEF > límites GK/DEF (19/11). Cuando los wants de un solo lado pasen a preferencia, en el segundo lugar quedan solo los mutuos.
- [x] **Rating y atributos: primer ajuste (Ángela, 2/12).** El rating es la base de la fuerza y los atributos la ajustan un poco (su idea: el rating como multiplicador), con la importancia de siempre; los estilos cuentan una sola vez. Lo que sigue abierto es cuánto: se mira con unos 20 partidos en «¿Acierta la app?». Detalle en `docs/GENERADOR.md`. Lo de antes: **Propuesta:** no tocarlos por ahora. El rating y los atributos miden casi lo mismo, así que el nivel cuenta dos veces. Con resultados de partidos (Sprint 9), probar que los atributos midan solo el estilo (que la velocidad o la defensa no queden todas del mismo lado) y no el nivel. El Power del owner bias no cambia. Decide: Ángela. Default: no tocarlos hasta tener resultados.
  - **2/12:** en los primeros partidos ya pasó que el rating y el Power apuntaran a equipos distintos: en el Power, los atributos pesan más que el rating (entre todo alto y todo bajo hay 21 puntos; entre un 1 y un 10 de rating, 9). Ángela decidió que «más fuerte» sea el Power en toda la app. Cuánto tienen que pesar los atributos frente al rating queda para cuando haya unos 20 partidos: «¿Acierta la app?» puede mostrar entonces quién ganó más seguido, el de más rating o el de más Power. La idea de las estadísticas es justamente mejorar el algoritmo.
- [x] **Formación ideal.** No se agrega: con los roles de hoy no sería un buen criterio (19/11). Se puede repensar con el segundo puesto del Sprint 6.
- [x] **Cuánto cuesta romper un want de un solo lado.** 40 puntos de score desde el 2/12, lo mismo que 4 puntos de diferencia de Power (`ONE_WAY_WANT_PENALTY`; antes, 15). Con el score nuevo hay más repartos casi igual de parejos y el 15 se pagaba seguido: Ángela vio romperse uno que quería respetado. En 240 tandas de diez al azar de su plantel, con 15 se respetaban 3 de cada 4 wants hacia ella y 8 de cada 10 entre otrxs; con 40, 9 de cada 10 y 94 de cada 100. A cambio, con un want en juego, los equipos salen muy parejos 68 de cada 100 veces en vez de 79, y parejos o mejor 99 de cada 100. La cobertura de DEF y ATT sigue en 15 (`COVER_PENALTY`). Decidió Ángela (2/12).
- [x] **Varios roles: qué cuentan las reglas.** El puesto principal, por ahora (25/11): el máximo de GK y de DEF y los repartos de DEF y de ATT siguen mirando solo ese. El segundo puesto se ve, pero no cambia las reglas.
- [ ] **El puesto que le toca en cada equipo.** Que el generador decida quién juega de qué usando el segundo puesto. Por ejemplo, con 3 GK elegidxs, unx que también juega de DEF jugaría de DEF y no haría falta el fallback. Para revisar más adelante, con resultados de partidos (Sprint 9). Decide: Ángela. Default: no, por ahora.
- [ ] **Qué hacer con FLEX.** Ángela lo creó para quienes juegan de dos cosas (casi nunca de tres), así que con el segundo puesto puede sobrar. Más adelante: mantenerlo, o pasar esas filas a puesto principal más segundo puesto. Mientras tanto, en la cobertura de DEF y ATT (Sprint 6), unx FLEX sin segundo puesto no cubre: un equipo con FLEX y sin DEF cuenta como sin DEF, y el análisis lo dice. Para que cubra, alcanza con marcarle DEF o ATT de segundo puesto. Decide: Ángela. Default: queda como está.
- [x] **Qué es «sort selected».** «Sort: selected» en Match y en Players: deja arriba a lxs elegidxs (19/11).
- [x] **«Fable 2.5».** Era Claude Fable 5.2, el modelo del rediseño de VolkosFood (24/11).
- [x] **Default de arquerx (`gkWillingness`).** `no` en los dos (25/11): el modal crea jugadorxs con `no`, igual que una fila de la planilla sin el dato (RV-14), así lo desconocido no cuenta como arquerx de emergencia. Se hace en el Sprint 6.
- [x] **Qué oculta privacy mode** (RV-12). Se aplicó el default (20/11): oculta también el total de rating de cada equipo en el análisis. La diferencia entre equipos se sigue viendo, porque el score la necesita para entenderse.
- [x] **Wants y avoids: ¿para cada partido o fijos?** Para cada partido: Ángela casi siempre los borra antes de marcar uno nuevo (25/11). El historial sirve, así que el Sprint 8 va completo.
- [x] **Popularidad general en Avoids.** Igual que en Wants (25/11): arriba de la lista de Avoids quedan lxs que más evita todo el mundo, y así se marcan rápido los choques de siempre.
- [x] **Guardar partidos: automático o con botón** (F2-11.4). Con botón (26/11): «Anotar partido» en el resultado de la app y «+ Nuevo partido» en la lista «Partidos». No hay «prueba» ni «partido real»: cuenta todo lo que se guarda, y un partido que no se jugó se borra.
- [x] **Goles: uno por uno o con contadores** (Sprint 9). Con contadores (26/11): Ángela lo confirmó y el Sprint 9 quedó así. Al lado de cada nombre, − n + de goles, errores y, si su equipo rota, «le hicieron»; anotar gol por gol sigue siendo posible más adelante si hace falta saber qué error terminó en qué gol. Desde el 30/11 los contadores son goles, positivos y negativos (ver «Antes del Sprint 10»).
- [ ] **Con unos 20 partidos** (Ángela, 17/12: más adelante). Mirar en «¿Acierta la app?» los cortes de los niveles, cuánto pesan los atributos frente al rating, los pesos del score y el plusito de lxs que se conocen (0,2, F2-10.5). El 17/12 había 6 partidos anotados.
- [ ] **Alcance** (F2-12.6): uso personal o abrir a más grupos. Cambia cuánto pesan la clave, los roles y el multi-grupo. Decide: Ángela. Default: uso personal.
- [ ] **Requisitos dudosos de la v1:** «sugerencia #1 no entendida» (F2-12.7) y «pregunta #10 no entendida» (F2-12.8). Decide: Ángela. Default: se descartan si nadie los recuerda.

## Backlog · Nice to have

- [ ] Suplentes: 10 titulares y 1 o 2 suplentes en gris, con una copia clara (F2-12.1).
- [ ] Partidos de otro tamaño sin romper el balanceador (F2-12.2), y equipos de F6, F7, etc. (F2-12.3).
- [ ] Roles para editar (F2-12.4), si el alcance pasa a más grupos. Para el uso personal alcanza la clave del Sprint 4.
- [x] Un lugar en la app para olvidar la clave en ese dispositivo: desde el 18/12, el candado abierto de su app.
- [ ] **Que otra persona use la app real sin ver lo que Ángela piensa de cada unx** (Ángela, 18/12): lo que hacía el ojito (ratings, notas, avoids, positivos y negativos), para alguien que no sea ella. Está en el código, apagado.
- [ ] Frenar los intentos de clave repetidos desde el backend. **Propuesta.**
- [ ] Multi-grupo o multi-liga (F2-12.5).
- [ ] Variedad en el generador: «otro reparto» entre los casi iguales, o no repetir los equipos de la última fecha (con el historial del Sprint 9).
- [ ] **Apodos repetidos.** El 2/12 había 6 apodos que usaban dos jugadorxs distintxs. Las listas de wants y avoids muestran solo el apodo, así que al abrir a una aparece la otra, y parece ella misma. Propuesta: al lado de un apodo repetido, el principio del nombre; y al guardar unx jugadorx con un apodo que ya existe, un aviso. Ángela (16/12): al backlog.
- [ ] Fotos más livianas: las fotos guardadas en la planilla son casi todo lo que baja al abrir la app (medido el 19/11). Achicarlas al guardarlas, o traerlas aparte de la lectura inicial. Se complementa con abrir con la última lectura guardada (Sprint 4). **Propuesta.**
- [ ] Navegación en la URL: el botón atrás cierra el modal y vuelve de pantalla, como en VolkosFood. Puede entrar en el rediseño. **Propuesta.** Desde el Sprint 9 ya pasa con los partidos (la pantalla y el partido abierto); falta el modal de jugadorx.
- [ ] Pedir confirmación al cerrar el modal con cambios sin guardar. **Propuesta.**
- [ ] Borrar desde el modal de edición en vez de la tarjeta. Por ahora no: Ángela prefiere borrar rápido desde la tarjeta (19/11). **Propuesta.**
- [ ] Que «Copy Teams» no se confunda con apodos de más de una palabra. **Propuesta.**
- [ ] Mostrar los escudos (`crest`) de los equipos. **Propuesta.**
- [ ] Accesibilidad de diálogos y menús: el foco queda dentro del diálogo y los menús usan los roles correctos. **Propuesta.**
- [ ] Que el fallback encuentre la causa en más casos. Hoy detecta de antemano algunas (GK o DEF de más, faltan arquerxs de emergencia, cadenas de wants, un avoid dentro de una cadena); si no encuentra ninguna, dice que las reglas chocan cuando se combinan. Encontrar más cambia el generador y lleva tests, así que va aparte del rediseño. **Propuesta.**
- [ ] Los días que puede cada unx (`availability`, F2-05.3) y su filtro (F2-06.4). Por ahora el nombre del grupo dice el día (25/11).
- [ ] Un modal propio para equipos y grupos: crear, cambiar nombre y colores, sumar el escudo y borrar. Por ahora se crean desde el modal de jugadorx y se editan en la planilla (25/11).
- [ ] Crear un torneo en la app: sus equipos, sus partidos y la tabla. Ángela (2/12): con su equipo quieren armar uno.
- [ ] Algo con las edades, como la edad promedio de cada equipo. Por ahora solo se guardan y se ven en la tarjeta (25/11). **Propuesta.**

## Para otra versión

Ideas de un rediseño grande que Ángela guardó para más adelante (24/11). Por ahora prefiere un cambio moderado (Sprint 5).

- [ ] **La pizarra del DT:** la app como una cancha de noche. La lista es el plantel, elegir es convocar, y al armar los equipos lxs 10 aparecen dibujadxs en la cancha, cada equipo en su mitad y cada unx en su puesto.
- [ ] **El álbum de figuritas:** tarjetas con la foto grande, el apodo y el rol, tres por fila en el teléfono.
- [ ] **La planilla de partido:** una lista sobria con números de camiseta.
- [ ] Una barra fija abajo con las caritas de lxs elegidxs y «7/10 · Generate Teams», a mano con el pulgar (Propuesta del 19/11).
- [ ] El resultado en su propia vista, con «volver» que conserva la selección (Propuesta del 19/11).
