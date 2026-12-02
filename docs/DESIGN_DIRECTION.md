# armaduki — Camiseta nueva

Dirección vigente desde el 24/11/2026: Ángela la aprobó ese día, se implementó en la rama `sprint-5`, se ajustó el 25/11 después de sus pruebas y ese mismo día pasó a `main`. Cómo quedó y cómo se verificó: [REDESIGN_REVIEW.md](REDESIGN_REVIEW.md). Parte de lo que eligió el 24/11: un cambio moderado y no radical, la identidad de armaduki, la app más linda, profesional y animada, y que no parezca hecha por IA.

## Idea

Mismo club, camiseta nueva. armaduki sigue siendo la misma pantalla: la lista de jugadorxs, tocar para elegir 10, armar los equipos y verlos abajo. Cambia la terminación: letra de camiseta, un rojo usado con criterio, superficies prolijas, movimiento que explica lo que pasa y un resultado que se entiende de un vistazo, sobre todo cuando el generador no pudo cumplir todas las reglas.

El recorrido: tocás 10 tarjetas → suben solas y la pantalla vuelve al contador → «Generate Teams» → los equipos se reparten debajo de la lista → «Copy Teams». Si hubo fallback, lo primero que se lee es por qué.

Referencia: las placas de estadísticas de una transmisión de fútbol. Números grandes y angostos, barras finas, fondo negro y poco color. No un tablero de software.

## Decisiones

- **Evolución, no revolución.** Cada cosa queda donde está: el header, los controles, la lista, el lápiz y el tacho en la tarjeta, y el resultado debajo. No hay que volver a aprender la app.
- **Que no parezca hecha por IA.** La calidad sale del detalle (la letra, la alineación, el espaciado parejo y los estados claros), no de los efectos. Se van las marcas de plantilla que tiene hoy:
  - los emojis 🔴🟡🟢 como botones de los atributos;
  - las etiquetas «Filter: all roles» y «Sort: none»;
  - los colores escritos a mano en el modal;
  - la letra del sistema: hoy no carga ninguna, porque «Inter» nunca llega;
  - el análisis entero en rojo cuando hay fallback.

  Tampoco entra nada de lo típico: degradados, brillos, sombras de neón, vidrio esmerilado, chispitas, emojis ni tarjetas infladas con bordes muy redondos.
- **El rojo se gana.** El rojo de la pelota marca solo lo elegido, la acción principal, lo que se rompió y lo que borra. Lo que se cumplió nunca va en rojo. Por eso «+ Add Player» pasa a ser un botón de borde: el rojo queda para «Generate Teams». La excepción son las pills de rol, que usan sus colores de siempre, incluido el rojo de ATT.
- **La foto, un poco más grande.** 48 px en la computadora y 40 en el teléfono (hoy, 40 y 32). La grilla sigue igual: dos por fila en el teléfono.
- **Lxs 10 suben solxs.** Cada vez que la selección llega a 10, el orden pasa solo a «Sort: selected», que se ve en el menú y se puede cambiar: lxs elegidxs quedan primero, con el orden de siempre dentro de cada grupo, y la pantalla sube al contador, como hoy. La búsqueda y los filtros siguen valiendo. Si sacás unx, baja a su lugar entre lxs demás; lx próximx que elijas sube. Cuando la selección queda vacía, vuelve el orden que había antes de lx décimx, salvo que lo hayas cambiado a mano. Esto cierra el pedido de Notion de ver lxs seleccionadxs en el navbar.
- **El resultado se lee de arriba hacia abajo:** los equipos, un resumen de tres datos y el análisis completo plegado.
- **ROJO y NEGRO, no Team 1 y Team 2** (25/11): los equipos se llaman por el color de la pechera, que se entiende más rápido. En las frases van en mayúscula, en su color y sin artículo: «ROJO suma 2 puntos más de rating». En inglés, RED y BLACK.
- **El fallback dice primero por qué.** Después, qué se rompió y con quién, y qué se mantuvo. Rojo solo en lo roto.
- **Inglés, con un switch al castellano.** Inglés por defecto; la pelota del logo hace de perilla para pasar a castellano rioplatense.
- **El modal de jugadorx, compacto:** tan alto como su contenido, sin lugares vacíos reservados. Arriba, quién es; abajo, cómo juega y con quién (25/11).
- **Movimiento al nivel del penal:** fluido, corto y sin rebotes. Cada animación cuenta algo que pasó.

## Lenguaje visual

- **Color.** Fondo negro casi puro, con dos o tres escalones de gris apenas más claros para tarjetas, menús y el modal, y bordes finos. Texto en un blanco un poco cálido, con dos grises para lo secundario. El rojo es el de la pelota del logo (`#dc2626`) y no cambia. Verde apagado para lo cumplido y para los wants; ámbar para los avisos. Los roles conservan los colores de siempre (GK gris, DEF verde, MID ámbar, ATT rojo, FLEX violeta), como pills sólidas con la forma nueva: así lo eligió Ángela el 25/11. Todo el texto con contraste AA. Los colores viven como variables en `index.css`; ningún componente escribe un color a mano, salvo los de los equipos, que vienen de la planilla, y la escena del penal.
- **Letra.** Barlow Condensed (semibold y bold) para el logo, los títulos, el contador y los números; Barlow (regular, medium y semibold) para todo lo demás. Números tabulares, para que no bailen al cambiar. Las etiquetas chicas, en mayúsculas y con un poco de aire entre letras, como en la espalda de una camiseta. Las dos se sirven desde la app, como en VolkosFood (solo latín y solo los pesos que se usan), sin depender de Google.
- **Formas.** Radios chicos y parejos: 6 px en tarjetas, botones y campos; 12 px en el modal. Bordes de 1 px. Sombra solo en lo que flota (menús y modal). Espaciado en múltiplos de 4.
- **Íconos.** Una sola familia de trazo, la de hoy (lápiz, tacho, ojo, lupa), con el mismo grosor y tamaño. Ningún emoji.
- **Movimiento.**
  - Tocar una tarjeta: se hunde apenas y aparece el borde rojo (150 ms).
  - Lx décimx: las tarjetas viajan a su lugar nuevo (300 ms) mientras la pantalla sube.
  - Generar: los equipos aparecen y lxs jugadorxs se reparten de a unx, alternando el Rojo y el Negro, como cartas (menos de un segundo en total).
  - El modal entra con un fundido y una subida corta (200 ms); en el teléfono, la hoja sube desde abajo.
  - El switch: la pelota rueda hasta el otro idioma (300 ms) y, al pasar al castellano, sus colores se intercambian con un fundido.
  - «Copy Teams» confirma con un ✓ por un momento.

  Con «reducir movimiento» nada se desplaza: los cambios son instantáneos o con un fundido corto. Sin librerías nuevas: CSS y la Web Animations API del navegador.

## La pantalla

- **Header.** El logo a la izquierda (`armaduki`, en minúscula y rojo, ahora en Barlow Condensed, con la pelota) y el switch de idioma a la derecha.
- **Las tres pantallas (2/12).** «Jugadorxs», «Partidos» y «Estadísticas», como pestañas: la letra de camiseta en gris, y la de la pantalla en la que estás en blanco, con la línea roja de la pelota debajo. En la compu van en el header, al lado del idioma. En el teléfono no entran ahí, así que van en una fila propia debajo del logo, un tercio cada una y fija con el header; su borde de abajo es el del header. La fila está desde que abre la app, aunque la planilla todavía no haya contestado, así nada se corre cuando contesta. Con un backend que no guarda partidos queda la fila, con «Jugadorxs» sola. Reemplazó al botón de borde con el nombre de la otra pantalla (Sprint 9), que no daba para tres.
- **Arriba de la lista.** «Players», «+ Add Player», el contador, «Clear» y «Generate Teams», en los mismos lugares. El contador va en números grandes («7/10») con diez puntitos que se llenan de a uno; con 10, «Generate Teams» se enciende con un destello, una sola vez. En el teléfono, el número va sobre sus puntitos, sin la palabra, para que entren «Clear» y «Generate Teams» en la misma fila.
- **Controles.** Búsqueda, rol, score y orden, como hoy. Los menús muestran un nombre chico arriba y el valor abajo («Role» / «All», «Sort» / «Selected»). Desde el 1/12 la lista abre en «Matches» («Partidos»), corto para que entre en un tercio de un teléfono de 360 px: lxs que más juegan primero, con todos los partidos pero los últimos pesando más (cada partido pesa la mitad por mes que pasa), solo los del grupo si hay uno elegido, y lxs que nunca jugaron al final, en el orden de creación. Ese orden de siempre se llama «Added» («Creación»).
- **Sprint 8 en el modal.** Un buscador arriba de las dos listas de wants y avoids, del ancho de las dos, que las filtra a la vez por apodo o nombre; si no queda nadie, cada lista dice «Nobody by that name». Escape lo limpia antes de cerrar el modal y Enter no lo guarda. Las listas se ordenan al abrir: lxs marcadxs, quienes marcan a esa persona, los de siempre (el historial, en las dos direcciones), lxs más linkeadxs y el resto por apodo; nada se mueve al tocar ni al buscar. No se ven números del historial: solo cambia el orden. Con privacy mode no aparece la lista de avoids y los wants ocupan todo el ancho.
- **Sprint 7 en los controles.** Dos menús más, «Team» y «Group», iguales a los otros: «All» arriba, después cada equipo o grupo por nombre (los equipos con sus dos colores, partidos en diagonal como la esquina de la tarjeta) y al final «No team» o «No group». En el teléfono, y en ventanas de menos de 960 px, la búsqueda va sola en su fila; debajo, rol, score y orden en tercios (en mitades con privacy mode), y debajo, equipo y grupo en mitades, para que entre más de un nombre largo; el menú de la derecha abre hacia la izquierda. Desde 960 px, todo en una fila, con la búsqueda a la izquierda. Un menú sin equipos o sin grupos no aparece. En un teléfono angosto, con el orden por score, el menú de orden pierde su flechita para que entre «Score» al lado de la flecha de dirección.
- **Tarjeta.** La misma información en el mismo orden: foto y número, apodo, nombre, rol y rating (oculto con privacy mode), y el marcador del equipo en la esquina. Elegida: borde rojo, fondo apenas teñido y una marca chica sobre la foto. Con 10 elegidxs, las demás tarjetas se apagan, pero el lápiz y el tacho siguen andando. Los dos van arriba a la derecha, uno sobre el otro: el lápiz arriba y el tacho abajo (25/11). En la computadora aparecen al pasar el mouse, como hoy.
- **Sprint 6 en la tarjeta.** El segundo puesto va al lado del principal, más chico y del mismo color, más suave. La edad va debajo del número de camiseta, como él (con «~» si falta el día). En la computadora, al dejar el mouse sobre la tarjeta aparece su nota debajo, después de un momento. La edad y la nota no se ven con privacy mode. Lxs inactivxs no aparecen; con el filtro «Inactive», sus tarjetas se ven apagadas y no se pueden elegir.
- **Estados.** La carga es la pelota que pica en el piso con su sombra, como la naranja de VolkosFood, con una frase corta debajo («Trayendo el plantel…», «Trayendo los partidos…», «Abriendo el partido…»); aparece un instante tarde, así una lectura rápida no la muestra (1/12; antes era la pelota que se llena). Mientras la app se actualiza detrás de la copia guardada, pica la pelota del logo, en cualquier pantalla y sin correr nada, y aterriza al terminar: en el teléfono no se veía que estaba cargando (1/12). «Updating from Google Sheets...» y «Saved copy · Refresh» pasan a una línea de estado discreta. Los errores van en una franja con el estilo del resto, con «Retry» y «×».

## El resultado

Debajo de la lista, como hoy, en tres partes:

1. **Los equipos.** El Rojo y el Negro lado a lado, también en el teléfono, cada uno con su color: el Rojo con una línea roja arriba y el fondo apenas teñido de rojo; el Negro, con fondo negro y una línea gris arriba (negra no se vería). La tarjeta del resultado es un toque más clara que el resto, para que NEGRO en negro se lea en las frases. Los nombres van en una etiqueta gris clara, ROJO en rojo y NEGRO en negro (sobre el fondo oscuro el negro no se leería). Cada jugadorx con su foto chica (en el teléfono, sin foto, para que entre un apodo largo), el apodo, el rol y su segundo puesto si tiene, ordenadxs por puesto como hoy; en la computadora, su nota aparece al pasar el mouse. Debajo de cada equipo, su Power (oculto con privacy mode). «Copy Teams» queda abajo, a mano.
2. **El resumen.** Tres datos en una fila:
   - **Parejo:** la etiqueta del score (highly balanced, balanced…) y, sin privacy mode, la diferencia de rating y a qué equipo favorece. Debajo de la etiqueta, una barrita de cinco pasos, de muy desparejo a muy parejo, con el de ese armado prendido: verde si es parejo, ámbar si es jugable y rojo si es desparejo (1/12). Los niveles son cinco desde el 1/12: muy parejo, 70 o más; parejo, 40 a 69; jugable, 0 a 39; desparejo, −1 a −100; muy desparejo, menos de −100.
   - **Social:** el porcentaje y los wants cumplidos.
   - **Reglas:** «todas se cumplen» o «fallback: se rompió 1».
3. **El análisis completo**, plegado, con más palabras que números (25/11):
   - **En palabras:** una frase por tema, con su palabra al frente: parejo (y el score), rating (cuánto más suma un equipo), atributos (quién es mejor en qué), arquerxs (si un equipo no tiene GK, quién ataja bien y cuántxs más pueden), ATT, puestos (si un equipo no tiene DEF o ATT, quién lo cubre de segundo puesto; Sprint 6) y links (cuántos se cumplieron, con las parejas).
   - **ROJO vs NEGRO:** las barras, sin números, sobre un fondo blanco: rojas hacia ROJO y negras hacia NEGRO. Arriba, ROJO y NEGRO en su color, sin pill. Una línea explica cómo leerlas.
   - **Cómo se calcula el score:** arranca en 100 y cada línea dice qué resta o suma y por qué. Solo aparece lo que movió el score; lo demás se nombra en una frase.

«Show Second Option» sigue plegada, con la misma estética, y marca quién cambia de equipo.

Con privacy mode, el resumen muestra la etiqueta y el score, sin números de rating, como el header de hoy; el análisis completo muestra la diferencia pero no el total de cada equipo, como se decidió en el Sprint 4. Se prueba en los dos idiomas.

### Cuando hay fallback

El resultado sale igual y, arriba del resumen, aparece un bloque que se entiende de un vistazo (los ejemplos van en castellano; en inglés dicen lo mismo):

- **Por qué**, en una línea y más grande: «Hay 3 GK elegidxs y el máximo es 1 por equipo».
- **Qué se rompió**, y con quién: «Límites de GK y DEF: ROJO quedó con 2 GK» o «Wants mutuos: A y B quieren jugar juntxs y quedaron separadxs». Es lo único en rojo.
- **Qué se mantuvo**, en gris y con ✓: avoids, wants mutuos, owner bias y reparto de ATT y DEF.
- Al pie, chico, el orden en que ceden las reglas, que no cambia: avoids > wants > owner bias > reparto de ATT y DEF > límites de GK y DEF.

Si el generador no encuentra una causa única, el bloque empieza por lo que se rompió y lo aclara en una línea chica: «No hay una sola causa: las reglas chocan cuando se combinan». Que encuentre la causa en más casos es otro trabajo (está en el backlog del TODO).

El resto del resultado se ve normal: ningún otro texto se pone rojo.

Para esto, el generador entrega, además del texto de hoy, los datos de cada regla (cumplida o rota, y con quién) y las causas que detecta. Elige el reparto igual que antes, y los tests lo cuidan. Con esos datos, la app arma las frases en el idioma elegido.

## Los partidos (Sprint 9)

Una segunda pantalla, «Partidos» («Matches»), para anotar los partidos como se jugaron, aunque los equipos no los haya armado la app.

- **Cómo se llega.** Con la pestaña «Partidos» del header (desde el 2/12; antes era un botón de borde con el nombre de la otra pantalla). El botón atrás del teléfono vuelve de una pantalla a la otra.
- **La lista.** «Partidos» y «+ Nuevo partido» arriba, como «Jugadorxs» y «+ Sumar jugadorx». Una fila por partido, del más nuevo al más viejo: el día con la letra de camiseta («MAR 24/11»; con el año si no es este), el grupo en gris, y el resultado en palabras con la etiqueta del que ganó: «Ganó [ROJO] 5 a 3», «Empate 2 a 2» o «Sin resultado». El tacho a la derecha borra, con confirmación. En el teléfono, el día y el resultado arriba, y el grupo abajo.
- **El partido**, en el mismo modal que lx jugadorx (en el teléfono, la hoja de pantalla completa). Se abre encima de la pantalla de la que vino, así cerrar o volver la deja como estaba: desde «Anotar partido», el resultado sigue ahí, con el mismo scroll. En la compu tiene siempre el mismo alto (880 px, o lo que entre en la ventana) y lo de adentro se desplaza: tomando el alto de su contenido, se agrandaba y se achicaba con cada búsqueda, y a Ángela le molestaba verlo (26/11). Nada cambia de lugar mientras se llena: el renglón de origen debajo del título y el lugar de la barra de scroll están reservados. Arriba, el título («Partido nuevo», o el día) y de dónde salieron los equipos («Equipos de la app», «…cambiados a mano», «Equipos armados a mano»). Después, de arriba hacia abajo:
  - En una fila, la fecha (arranca en hoy), el grupo y el resultado, con dos casilleros grandes entre ROJO y NEGRO. En el teléfono, el resultado va abajo de la fecha y el grupo. No hay lugar: el nombre del grupo ya dice el día, la hora y dónde (Ángela, 27/11).
  - «Sumar jugadorxs», a todo el ancho: un buscador por apodo o nombre que ofrece a cada unx con dos botones, ROJO y NEGRO, como sus etiquetas. Los resultados flotan debajo del buscador, encima de los equipos, como los menús; tocar afuera los cierra y deja el texto.
  - Los dos equipos, como en el resultado (ROJO con su línea roja, NEGRO en negro), lado a lado en la compu y uno debajo del otro en el teléfono. En la cabecera, «Al arco»: lx GK del equipo si hay unx solx, o «Rotan». Con arquerx fijx, el partido le guarda los goles del otro equipo, para las estadísticas de arquerxs, sin pedir nada. Cada jugadorx con su puesto, «al arco» si ataja fijo, el rating (oculto con privacy mode), ⇄ para pasarlx al otro equipo y × para sacarlx. Si los goles con nombre no suman el resultado, una línea gris lo dice.
  - Cuando hay resultado aparecen los contadores, como en una planilla de partido (30/11):
    - Cada equipo nombra una sola vez sus columnas: «Goles», «Positivos» y «Negativos». Esa fila queda fija arriba mientras se desplaza el equipo. En la compu, pasar el mouse por «Positivos» y «Negativos» dice qué cuentan.
    - **Positivos y negativos** son a criterio de Ángela (30/11). Positivos: un pase gol, un buen quite, una buena jugada; un positivo pesa lo mismo que un gol. Negativos: culpable de un gol, mala onda. Reemplazaron a «Errores», que pasaron a ser negativos, y a «Le hicieron», que no se pregunta más.
    - Con privacy mode se ocultan positivos y negativos: queda solo la columna de goles.
    - Debajo de cada nombre, en la misma columna, el − n + de cada unx, como una sola pastilla.
    - Todas las filas tienen el mismo alto en los dos equipos.

    Antes, cada fila repetía los nombres y, en un equipo que rotaba, los errores bajaban a una tercera línea: a Ángela le pareció «muy raro».
  - «Cuánto mide»: la tarjeta del resultado, un toque más clara, con el mismo resumen de tres datos, las reglas que rompe ese armado (si rompe alguna, con el bloque del fallback, rojo solo en lo roto) y el análisis completo plegado. Con otro tamaño que 5 contra 5, una línea dice cuántxs tiene cada equipo.
  - Abajo, siempre a la vista, «Cancelar» y «Guardar partido»; mientras falte algo, una línea gris dice qué. En un partido nuevo esa línea queda, vacía, cuando ya no falta nada: en el teléfono va en su propia fila, y así el pie no cambia de alto al completar el partido escribiendo (1/12).
  - En un partido guardado, abajo a la izquierda, «Elegir a estxs jugadorxs» (1/12): lxs elige en la lista en lugar de lo que estaba elegido y te lleva ahí, con ellxs arriba y listo para armar. Si alguien ya no está o está inactivx, un aviso dice quién quedó afuera. En el teléfono va en su propia fila, arriba de «Cancelar» y «Guardar partido».
- **En el resultado,** «Anotar partido» al lado de «Copiar equipos» (en el teléfono, los dos en la primera fila). Guardado ese partido, el botón pasa a «Ver partido», en verde, y lo abre.
- **Tipos de partido (1/12).** Arriba de todo en el partido, «Tipo»: tres botones como los de «¿Ataja?» en la ficha, «Mezcla», «Amistoso» y «Torneo», con el elegido prendido. Con un backend de antes no aparecen, y todo es mezcla.
  - **Amistoso.** Debajo del tipo, «Equipos»: dos menús con los equipos de `Teams` y su muestra de colores, con «vs» en el medio. Donde decía ROJO o NEGRO va el nombre del equipo sobre sus dos colores en diagonal, como la esquina de la tarjeta: junto al resultado, en la cabecera de cada lado, en los botones del buscador y en las frases del análisis. La letra es clara u oscura según los colores; cuando uno es claro y el otro oscuro, lleva un halo finito del tono contrario. Junto al resultado, cada lado tiene la mitad del ancho: un nombre largo no le saca lugar al corto, y se corta con «…». Los marcos de cada lado siguen siendo el rojo y el negro.
  - **«Sumar el plantel (N)»**, al pie de cada lado, punteado como «+ New» en la ficha: suma a lxs activxs de ese equipo que no están. Si no queda nadie por sumar, no aparece.
  - **Titulares y suplentes.** Con más de 5 en un lado, ↓ y ↑ antes del ⇄, como en las planillas de fútbol (sale y entra). La fila no se mueve: el nombre, el avatar y el puesto quedan tenues, con «banco» punteado al lado; los contadores y los botones no cambian. Se mide solo a lxs titulares.
  - **«Cuánto mide» en un amistoso:** solo el balance, sin vínculos ni reglas, que son para armar mezclas; el análisis, sin vínculos.
  - **Torneo.** «Equipos» con tu equipo «vs» un campo para el rival, y «Torneo» al lado (abajo, en el teléfono). Un solo lado, el tuyo, sin ⇄. A su derecha (abajo, en el teléfono), un recuadro gris con el nombre del rival y «Del rival se anota solo el nombre y sus goles». Junto al resultado, el rival dice «Rival», con borde y sin color: escribir su nombre no mueve nada. «Cuánto mide» dice que un torneo no se mide.
  - **En la lista,** «AMISTOSO» o «TORNEO» chiquito y con borde, como «al arco», antes del grupo (y del nombre del torneo). El resultado, con los dos equipos: «[A] 3 a 2 [B]», o «vs» sin resultado. Los dos nombres se reparten el lugar, así uno corto entra entero. En el teléfono, el día con el tipo y el grupo arriba, y los equipos abajo, a todo el ancho. El día siempre queda entero: lo que se corta con «…» es el grupo o el torneo, que suelen ser largos. En la compu, la columna del día crece solo para un día con su año.

## Las estadísticas (Sprint 10, 2/12)

Una tercera pantalla, «Estadísticas» («Stats»), al lado de las otras dos: son de lxs jugadorxs y de los partidos, no algo de «Partidos» (Ángela, 2/12). Todo sale de los partidos con resultado.

- **Arriba,** «Estadísticas» como título, y los filtros con los menús de la lista: «Grupo» (en el teléfono, en su propia fila, porque los nombres de los grupos son largos), «Fechas» (todo, este mes, este año o entre fechas, que muestra «Desde» y «Hasta» debajo) y «Tipo» (todos, solo mezclas, solo amistosos o solo torneos). Debajo, en gris, lo que abarcan: «7 partidos · 14 jugadorxs».
- **Tres partes,** con botones como los de «Tipo» en el partido: «Jugadorxs», «Equipos» y «La app». Con privacy mode, «La app» no está.
- **Jugadorxs.** Primero, quién va adelante, en palabras, en un recuadro con el borde gris («Kari ganó más: 2 de 4.»): quién ganó más, quién hizo más goles, quién aportó más y, al arco, a quién le hicieron menos. Cada frase aparece cuando alguien llega a 3 partidos (al arco, 3 como arquerx fijx). Después, el orden a la derecha y la lista: una fila por persona, como las de los partidos, con la cara (o la inicial), el apodo, una línea corta en palabras («7 partidos · ganó 3 · 2 goles») y, a la derecha, el número del orden en la letra de camiseta («3 de 7», «8», «+9», «1,7 por partido»). En «Ganados» y «Al arco», quien tiene menos de 3 queda abajo, aparte, bajo «Con menos de 3 partidos». No es una tabla: con positivos, negativos y aporte no entraba en el teléfono.
- **El detalle de alguien,** al tocar su fila, en el modal de jugadorx (en el teléfono, la hoja). Va en la dirección (`?player=`), así el botón atrás lo cierra. Arriba, la cara y cómo le va en una frase, con su racha («Jugó 7: ganó 3, empató 2 y perdió 2. Viene de ganar 2 seguidos.»). Después, sus goles, sus positivos y negativos con el aporte, su arco si atajó fijx y con quién más ganó, con lo que cuenta debajo, en gris. Al final, sus partidos: el día, su lado (ROJO, NEGRO o el equipo), el resultado desde su lado («Ganó 2 a 1»), sus goles y «al arco».
- **Equipos.** Una fila por equipo que jugó un amistoso o un torneo, el que más jugó primero: su etiqueta con sus colores y, debajo, sus números en palabras («3 partidos: ganó 2 y perdió 1 · 7 a favor y 6 en contra»), en dos renglones si hace falta. Al tocarlo, su detalle: la etiqueta y su frase, contra quién jugó (otro equipo con sus colores, o el rival de un torneo con borde), sus torneos, sus jugadorxs (la cara, el apodo y debajo sus números jugando para ese equipo) y sus partidos.
- **La app.** «¿Acierta la app?», qué cuenta (mezclas y amistosos, con sus titulares), y las frases: cuántas acertó en total, por nivel, según quién armó los equipos, en los amistosos y cómo le fue al que tenía más rating. Debajo, en gris, qué es parejo y cuándo acierta y, con menos de 20 partidos, que todavía es poco. Al final, cada partido como una fila que se toca y lo abre: el día, su nivel (si dijo desparejo, «a favor de» y la etiqueta del más fuerte, el de más Power: rating y atributos sumados, como en el owner bias), el resultado en palabras con las etiquetas de los equipos, y a la derecha el veredicto: «acertó» en verde, «ganó el otro» en ámbar, y «terminó parejo» o «terminó desparejo» en gris (2/12). En el teléfono, el resultado y el veredicto bajan a la línea de abajo cuando no entran.
- **Privacy mode:** la pantalla se ve, pero solo con lo que sale de los resultados y los goles. Lo que sale del criterio de Ángela (los positivos, los negativos, el aporte, y «La app», que sale de los ratings) no se dibuja. Si estaba elegido, se vuelve a «Ganados» y a «Jugadorxs», y al apagarlo vuelve lo que estaba.

## La app instalada (30/11)

Como VolkosFood: Chrome ofrece instalarla y abre a pantalla completa, sin la barra del navegador. El ícono es la pelota roja del header sobre negro (`#0a0a0a`, el mismo del arranque), al 70% del lado, para que Android no la corte cuando lo recorta en círculo. En el iPhone, el mismo ícono y el nombre «armaduki».

## El modal de jugadorx

Uno solo para sumar y para editar. Rehecho el 25/11: el primero, ancho y con columnas estiradas, dejaba mucho espacio vacío.

- **En la computadora**, de 960 px de ancho y tan alto como su contenido (unos 550 px con privacy mode y 630 sin él, con dos equipos cargados):
  - **Arriba, quién es:** la foto (tocarla la cambia) y, en una fila, apodo, nombre o descripción y camiseta; debajo, los equipos como fichas, con la pelota para marcar el principal.
  - **Abajo a la izquierda, cómo juega:** el puesto (el elegido, como su pill), ¿ataja? (good, low, no), el rating del 1 al 10 con la sugerencia marcada con un punto (oculto con privacy mode) y los 8 atributos con sus tres rayitas.
  - **Abajo a la derecha, con quién:** «Wants to play with» y «Avoids» lado a lado, con dos nombres por fila, lxs marcadxs primero y las pistas de relación inversa. Ocupan el mismo alto que la columna de juego y scrollean por dentro, así nunca estiran el modal.
  - Abajo, siempre a la vista: «Cancel» y «Save». Enter guarda y Escape cierra, como hoy.
- **En el teléfono**, una hoja de pantalla completa: las partes una debajo de la otra, el apodo y la × arriba, y «Cancel» y «Save» fijos abajo. El número y los equipos siguen plegados en «Más datos». Cada lista de relaciones va en su caja y scrollea por dentro.
- **Los campos del Sprint 6** entraron sin lugares vacíos y el modal creció lo justo:
  - «Activx», un switch al lado de la ×; solo al editar.
  - La fecha de nacimiento, en la fila de arriba (día, mes y año; con el año alcanza), con la edad al lado de su nombre.
  - Debajo de los equipos, los grupos como fichas; a su derecha, las notas, en una línea que crece con el texto.
  - Equipos y grupos terminan en una ficha punteada «+ New» que se abre ahí mismo: nombre (y los dos colores, si es un equipo), Enter crea y Escape cierra solo esa ficha.
  - El segundo puesto, al lado del puesto, en el mismo color pero más suave. Con GK ahí, «¿Ataja?» no se muestra, como con un GK principal.
  - Con privacy mode no se ven la fecha ni las notas, como el rating.
  - En la ventana de Ángela (unos 1100 × 920), con dos equipos y cinco grupos, mide 960 × 740 y no scrollea; a 1280 × 680, su cuerpo scrollea unos 90 px. En el teléfono, la fecha, los grupos y las notas van en «Más datos».
  - Los días que puede cada unx quedaron para más adelante: el nombre del grupo dice el día.

## El idioma

- Inglés por defecto. El switch lo pasa a castellano rioplatense y cada dispositivo recuerda lo que eligió. No se adivina por el idioma del navegador.
- El switch: «EN» de un lado, «ES» del otro y la pelota del logo como perilla, que rueda (gira mientras se desplaza) hacia el idioma elegido. En inglés es el logo tal cual, roja con negro; en castellano los colores se intercambian con un fundido: lo rojo pasa a negro y lo negro a rojo (25/11). El activo en blanco y el otro en gris. Está a la derecha del header y en una esquina del penal, porque el penal tapa el header y sus textos también se traducen.
- Castellano con voseo y con x para nombrar personas, porque en los grupos juegan personas de distintas identidades (pedido de Ángela, 25/11): «Sumar jugadorx», «7/10 elegidxs», «arquerxs de emergencia», «juegan juntxs»; «Armar equipos», «ROJO» y «NEGRO», «Copiar equipos», «Otra opción». En el penal: «Hacé el gol para entrar», «Gol», «Atajada. Esa no es la clave.», «Palo. No hubo respuesta, probá de nuevo.».
- Los atributos, como se dicen en la cancha: remate, control, pase, marca, velocidad, visión, garra y aire.
- Los roles quedan con sus códigos (GK, DEF, MID, ATT, FLEX) en los dos idiomas: son los de la planilla y los que ya se usan.
- No se traduce lo que viene de la planilla: apodos, nombres y notas.
- Los avisos de error se escriben en el idioma que había cuando pasaron: uno que ya está en pantalla no cambia al tocar el switch.

## No cambia

- Una sola pantalla para armar: tocar la tarjeta la elige; editar y borrar, en la tarjeta (borrar, con confirmación); el resultado, debajo de la lista. Los partidos jugados tienen su propia pantalla desde el Sprint 9.
- El penal de entrada: la misma escena y lx mismx arquerx. Solo se traduce, suma el switch y sus textos toman la letra nueva.
- Privacy mode: el ojo escondido del pie, que se prende con tres toques, y lo que oculta.
- El fondo oscuro y el diseño pensado primero para el teléfono.
- El backend, la planilla, las reglas y cómo elige el generador.
- Las ideas de un rediseño grande (la pizarra del DT, el álbum de figuritas, la planilla de partido, la barra fija abajo y el resultado en su propia vista) quedan en el TODO, en «Para otra versión».
