# El generador de equipos

Cómo arma armaduki los dos equipos de 5, cómo era el fallback antes de la revisión de noviembre de 2026 y qué se podría mejorar. El código está en `src/services/teamGenerator.ts` y los tests, en `tests/teamGenerator.test.ts`.

## En una frase

Prueba todos los repartos posibles de lxs 10 elegidxs en dos equipos de 5 (son 126), descarta los que rompen alguna regla y se queda con el más parejo.

## Paso a paso

1. Entran exactamente 10 jugadorxs.
2. Se arman los 126 repartos posibles.
3. Cada reparto se controla contra las reglas fuertes:
   - **Avoids:** dos que se evitan no van en el mismo equipo.
   - **Wants mutuos:** si dos se quieren mutuamente, van juntxs. Los wants de un solo lado no son regla sino preferencia (ver el score).
   - **GK y DEF:** máximo 1 GK y 2 DEF por equipo. Si hay exactamente 2 DEF, va unx a cada lado.
   - **ATT:** la diferencia de ATT entre equipos es como mucho 1.
   - **Arquerx de emergencia:** un equipo sin GK necesita al menos 2 jugadorxs que atajen (`good` o `low`).
   - **Owner bias:** la dueña de la app (`VITE_OWNER_ID`) va al equipo con menos Power, o con el mismo. Desde el 2/12, además, el score prefiere que su equipo tenga cerca de 1 punto de Power menos (abajo, «Margen del owner bias»).
4. A cada reparto que cumple todo se le calcula un score (abajo).
5. El de mayor score es el resultado. El segundo es la «Second Option», con la diferencia contra el primero.
6. Si dos repartos empatan en score, gana el de mayor social satisfaction, después el de menor diferencia de rating y por último un orden fijo por ids. La misma selección da siempre el mismo resultado.

## El score

Arranca en 100 y resta lo desparejo. Así desde el 2/12, el primer ajuste con resultados (abajo, «Lo que cambió el 2/12»):

- **La importancia de cada atributo**, la misma de la primera versión: pace y stamina 2; shooting, control, passing y defense 1,5; vision y grit 1.
- **Power (la fuerza):** el rating de cada jugadorx, un poco más o menos según sus atributos (la idea de Ángela: el rating como multiplicador). Cada alto suma el 2% del rating por punto de importancia, y cada bajo resta lo mismo: un alto en pace suma el 4%, en passing el 3%, en vision el 2%. Una de 8 con pace alto vale 8,32. El Power de un equipo es la suma, más un plusito por cada par de su lado que juega en un mismo equipo (desde el Sprint 11, abajo, «Lxs que se conocen»). «Más fuerte» quiere decir esto en toda la app: el owner bias, el Power del resultado, «a favor de» en las estadísticas.
- **La diferencia de Power:** −10 por cada punto.
- **Los estilos:** para que cada atributo quede repartido, por cada uno se cuenta la diferencia de altos menos bajos entre los equipos, una sola vez y por su importancia: cada alto (o bajo) de diferencia resta 3,3 en pace y stamina, 2,5 en los técnicos y 1,7 en vision y grit.
- **Arquerxs:** en un equipo sin GK, +4 por cada `good` y −12 por cada arquerx que falte para llegar a 2.
- **ATT:** −6 por cada ATT de diferencia. Si hay 5 ATT o más y un equipo tiene más, +6 si ese equipo tiene DEF y −8 si no.
- **Wants de un solo lado:** −40 por cada uno que queda en equipos distintos (lo mismo que 4 puntos de diferencia de Power). El número es la constante `ONE_WAY_WANT_PENALTY`. Hasta el 2/12 era −15: con el score nuevo hay más repartos casi igual de parejos, así que el 15 se pagaba seguido, y Ángela vio romperse uno que quería respetado. Medido en tandas de diez al azar de su plantel, con ella siempre adentro (240 de 250: las otras 10 no tenían un reparto que cumpliera todas las reglas):
  - con 15 se respetaban 3 de cada 4 wants hacia ella y 8 de cada 10 entre otrxs; con 40, 9 de cada 10 y 94 de cada 100;
  - a cambio, con un want en juego, los equipos salen muy parejos 68 de cada 100 veces en vez de 79, y parejos o mejor 99 de cada 100.
- **Cobertura de DEF y ATT** (Sprint 6, el híbrido de Ángela): las reglas miran solo el puesto principal, pero si un equipo se queda sin DEF, el score prefiere que tenga a alguien con DEF de segundo puesto; lo mismo con ATT. Cada equipo que queda sin cubrir cuando otro reparto lo cubría resta 15 (`COVER_PENALTY`; hasta el 2/12, lo mismo que un want de un solo lado). Detalles:
  - Unx GK nunca cubre: está en el arco, aunque su segundo puesto sea DEF.
  - Un segundo puesto igual al principal, o FLEX, no cuenta (filas editadas a mano).
  - Si menos de dos jugadorxs pueden jugar de DEF (de principal o de segundo puesto), un equipo se queda sin DEF en cualquier reparto, y eso no resta.
  - Solo cuenta cuando alguien entre lxs diez tiene ese segundo puesto. Sin segundos puestos, el resultado es idéntico al de antes del Sprint 6, también en fallback (comparado en 2000 grupos al azar, 1385 de ellos con fallback).

  El análisis lo cuenta en «Puestos»: «NEGRO no tiene DEF: defiende Caro, que también juega de DEF».
- **Defensa y ataque de cada lado** (Ángela, 17/12, la opción B): que el segundo puesto valga, pero menos que el principal. Lo pidió por un armado con las tres que defendían del mismo lado (una DEF y dos con DEF de segundo puesto) y del otro lado ninguna.
  - Cada lado suma su defensa: una DEF cuenta 1, quien juega de DEF como segundo puesto ½ (`SECOND_POSITION_WEIGHT`) y unx GK nada, porque está en el arco. Lo mismo con el ataque.
  - Es una preferencia, como los wants: no cambia el score ni el nivel. Medio punto de diferencia es libre (`ROLE_GAP_FREE`); cada punto de más resta 20 (`ROLE_GAP_POINTS`). En su captura, 2 a 0: 1,5 de más, −30, además de los −15 de la cobertura.
  - Solo para el puesto que alguien entre lxs diez tiene de segundo, como la cobertura: con puestos principales solos ya deciden las reglas de reparto y de límites. Con alguien de segundo puesto, siempre hay algún reparto de lxs diez que queda en medio punto o menos (comprobado en todas las mezclas posibles de puestos). Las reglas pueden descartarlo, por ejemplo wants mutuos que juntan a quienes defienden: entonces todos los repartos posibles restan algo, y el orden no cambia.
  - Medido con su plantel y el generador de verdad (las mismas 250 tandas al azar con ella, solo lectura): el armado cambia 29 de cada 100 veces; un lado con 1,5 o más de defensa que el otro pasa de 6 de cada 100 a 2, y de ataque, de 11 a 1. Muy parejo, 74 de cada 100 en vez de 81; parejo o mejor, todas, como antes; el owner bias, igual. El reparto elegido igual resta algo por esto 19 de cada 100 veces: era el mejor aun así, y la cuenta lo muestra.
  - El análisis lo dice en «Puestos» cuando restó: «ROJO defiende más: 2 a 0. Cada DEF cuenta 1, y quien juega de DEF como segundo puesto, ½». En la cuenta, «Defensa y ataque desparejos».
- **Margen del owner bias** (Ángela, 2/12): la regla sigue igual, y además el score prefiere que el equipo de la dueña de la app tenga por lo menos 1 punto de Power menos que el otro (`OWNER_MARGIN`).
  - Cada punto que le falte a ese margen resta 20 (`OWNER_MARGIN_POINTS`). Tiene que ser más que los 10 de un punto de diferencia de Power: si no, nunca convendría dejarla más débil.
  - Lo que falta nunca pasa de 1 punto: quedar en el equipo más fuerte ya rompe la regla.
  - Medido como los wants, en las mismas 240 tandas y con el generador de verdad: su margen pasa de medio punto a 1 en la mediana (1 o más en la mitad de las tandas; antes, en 1 de cada 5). Los equipos salen parejos o mejor 99 de cada 100 veces, igual que antes. Muy parejos, 79 de cada 100 sin wants (antes 84) y 64 con un want en juego (antes 68).
- **Lxs que se conocen** (Sprint 11, la idea de Ángela, 17/12): lxs que juegan juntxs en un equipo real se conocen, y del mismo lado hay más pases y más entendimiento, así que ese lado es un poco más fuerte.
  - Cada par de un mismo lado que comparte un equipo (sus equipos o el principal; si comparten dos, cuenta una vez) suma 0,2 de Power a ese lado (`TEAMMATE_PAIR_POWER`). Tres que se conocen son 3 pares, +0,6; cuatro, 6 pares, +1,2; cinco, 10 pares, +2.
  - Conocer a alguien del otro lado vale para los dos equipos y se cancela, así que no cuenta.
  - Es fuerza, no una preferencia: entra en el Power, así que lo usan la diferencia de Power del score, el owner bias y su margen, «a favor de» y «¿Acierta la app?». El generador no lxs junta ni lxs separa a propósito: compensa, y el lado con más compañerxs recibe un poco menos de rating.
  - Medido con su plantel y el generador de verdad (250 tandas al azar con ella, solo lectura): cambia el armado 25 de cada 100 veces; su lado nunca queda más fuerte contando a sus compañerxs (antes pasaba en 10 de 250, porque no se veía); sus compañerxs caen con ella 34 de cada 100 veces en vez de 39; muy parejo, 78 de cada 100, y parejo o mejor, todas.
  - En sus partidos reales hay más compañerxs juntxs que en las tandas al azar: en sus mezclas hubo lados con 5 de un mismo equipo. Con lxs diez de sus 5 mezclas guardadas, el armado cambia en 4 y todas siguen por lo menos parejas.
  - El 0,2 es una primera idea; se revisa con unos 20 partidos, en «¿Acierta la app?».

Desde el Sprint 5, el generador devuelve el análisis también como datos (`report`, además del texto de siempre), y la app arma las frases con ellos, en inglés o en castellano. El análisis empieza con frases y muestra la cuenta línea por línea, solo con lo que movió el score (lo que no sumó ni restó se nombra en una frase); muestra también el balance de cada atributo, lxs arquerxs, el reparto de ATT y la **social satisfaction**: el porcentaje de wants y avoids cumplidos. La social satisfaction no suma al score, pero desempata. Si hay wants de un solo lado, el análisis dice cuántos se respetaron y cuáles se rompieron.

**El score y las preferencias (desde el 2/12).** El score que muestra la app mide solo qué tan parejos son los equipos: Power, estilos, arquerxs y ATT. De él sale el nivel.
- Los wants de un solo lado, la cobertura de DEF y ATT, la defensa y el ataque de cada lado (desde el 17/12) y el margen del owner bias son preferencias: el generador las resta para elegir entre repartos, pero no cambian ni el score ni el nivel. En la cuenta van después del score, con su propio total, «Con preferencias», que es el que ordena los repartos. En un amistoso, que no arma la app, no aparecen.
- Antes el resumen mostraba ese total, así que un armado muy parejo con un want roto decía «Muy parejo · Score 60», como si contradijera los rangos.
- El score se muestra redondeado para abajo, para que siempre caiga dentro de su nivel: 69,6 es parejo, y «70» se leería muy parejo.
- Cada want de un solo lado roto dice cuánto costaba respetarlo: cuántos puntos perdía el mejor reparto con lxs dos juntxs, contando lo que ese reparto rompía o dejaba sin cubrir. Siempre es más de lo que vale el want, porque si no, habría ganado ese reparto; por eso puede pasar que juntxs quedara casi igual de parejo. Si ningún reparto con lxs dos juntxs cumplía las reglas (por ejemplo, dos GK), lo dice.
- La otra opción muestra su score y su nivel. Si es más pareja que la primera, dice qué preferencia resigna, que es por lo que quedó segunda.
- En la planilla, cada partido sigue guardando el total con preferencias, como antes.

Desde el 1/12 son cinco niveles, para que se sepa cuánto es mucho (Ángela preguntaba si −10 y −240 eran lo mismo): muy parejo, 70 o más; parejo, 40 a 69; jugable, 0 a 39; desparejo, −1 a −100; muy desparejo, menos de −100. Como referencia, sin contar los estilos, −10 es lo mismo que 11 puntos de diferencia de Power, y −240, que 34. El corte en −100 es una primera idea: se revisa con los resultados de los partidos (Sprint 10).

## Cuando ningún reparto cumple todo (fallback)

### Antes de la revisión (v1, hasta el 13/11/2026)

1. **Social-hard.** Buscaba repartos que cumplieran avoids, wants, owner bias y el spread de ATT/DEF, y elegía el de mejor score. Los límites de GK y DEF no se miraban, y la falta de arquerx de emergencia solo restaba puntos.
2. **Snake.** Si tampoco había, ordenaba a lxs 10 por rating + pace + control y lxs repartía 1-2-2-1, sin mirar ninguna regla, ni siquiera los avoids.

La revisión encontró dos problemas:

- Con 3 GK, podía dejar las 3 en el mismo equipo, porque no comparaba cuántos límites se rompían.
- El snake podía juntar a dos que se evitan aunque hubiera un reparto que lxs separaba. En una simulación con datos realistas pasó en 351 de 942 fallbacks.

### Ahora

Un solo paso: entre los 126 repartos elige el que rompe menos reglas, en este orden de importancia (desde el 2/12, el de Ángela):

1. owner bias;
2. spread de ATT/DEF;
3. límites de GK y DEF, y arquerx de emergencia;
4. avoids;
5. wants mutuos.

Si empatan, gana el de mejor score. La primera se cuida primero; la última es la primera que cede. En pantalla dice «Si chocan, se cuidan en este orden (la última es la primera que cede)»; hasta el 2/12 decía «Las reglas ceden en este orden», que se leía al revés.

- Con 3 GK reparte 2/1, y si eso choca con otra regla, cede la que esté más abajo.
- Un avoid se rompe solo si no hay un reparto que lo respete sin romper el owner bias, el spread o los límites. Un want mutuo, lo mismo, y además antes que un avoid.
- **Por qué cambió (2/12).** El orden de antes era avoids, wants mutuos, owner bias, spread y límites. Por ejemplo, con 4 ATT y un avoid entre la dueña de la app y una ATT de rating bajo, a veces no hay forma de dejarla en el equipo más débil con las ATT 2 y 2. El fallback cuidaba el avoid y el owner bias y mandaba las cuatro ATT al mismo equipo, y el armado quedaba jugable. Con el orden nuevo cede el avoid: las ATT van 2 y 2, ella queda en el más débil, y el armado sale parejo.
- El análisis suma un bloque «Fallback» con el motivo (por ejemplo, «3 GK selected» o una cadena de wants mutuos de más de 5) y qué regla se rompió, con nombres. En pantalla (Sprint 5) va arriba del resultado: primero por qué, después qué se rompió y con quién, y qué reglas se mantuvieron. Si no hay una causa única, empieza por lo que se rompió.

Cuando hay solución estricta, el resultado es idéntico al de antes de la revisión: se comparó contra la versión anterior en 6000 grupos al azar.

Desde el Sprint 2 (19/11/2026), los wants de un solo lado no traban: una cadena de 6 de un solo lado ya no lleva al fallback. Sin wants de un solo lado, el resultado es idéntico al de antes del Sprint 2, en estricto y en fallback (comparado en 4500 grupos al azar).

El orden de la revisión lo propuso Claude y Ángela lo aprobó el 19/11/2026; el 2/12 ella lo cambió por el de arriba.

## Medir equipos armados a mano (Sprint 9)

`analyzeSplit` mide dos equipos que no armó la app (los de otra persona, o los de la app cambiados a mano) con el mismo score y el mismo análisis que un resultado. No elige nada: el generador sigue igual. Tres diferencias:

- Los lados quedan como están. El generador ordena los equipos por los ids, para que el mismo reparto se lea siempre igual; acá ROJO sigue siendo ROJO, y la diferencia de rating o un GK de más se dicen del lado donde están.
- Devuelve todas las reglas fuertes que aplican, cumplidas o rotas, con los mismos detalles que el fallback, y la app dice cuáles rompe ese armado. Un armado a mano no es un fallback: no tiene causas ni orden en que ceden las reglas.
- Solo mide 5 contra 5, como el generador. Con otro tamaño no hay análisis.

Un partido guardado se mide con lxs jugadorxs como estaban ese día (la foto en la pestaña `MatchPlayers`), así no cambia cuando después cambian los ratings. Los equipos de cada unx no están en la foto: desde el Sprint 11 se toman los de hoy, así que si alguien cambia de equipo, sus partidos viejos se miden con el nuevo, y alguien borradx de la lista no tiene equipos.

## Ideas para mejorarlo

Charladas con Ángela el 19/11/2026. Lo que se hace está en el Sprint 2 del TODO; lo que espera decisión, en «Cosas por cerrar».

- **Wants de un solo lado: hecho (Sprint 2).** Antes pesaban igual que los mutuos, así que una cadena de 6 (A quiere a B, B a C…) obligaba al fallback. Ahora los mutuos siguen estrictos y los de un solo lado restan puntos si se rompen: 15 hasta el 2/12, 40 desde entonces (arriba).
- **Social satisfaction como desempate: hecho (Sprint 2).** Con los wants de un solo lado ya en el score, cambia pocos resultados.
- **Owner bias: sigue como está,** como regla fuerte y con Power. Desde el 2/12 suma un margen, como preferencia (arriba).
- **Pesos del score: con resultados.** Están elegidos a mano; se ajustan con los resultados de los partidos, que se anotan desde el Sprint 9 y se cruzan en las estadísticas del Sprint 10 («¿Acierta la app?»).
- **Lo que cambió el 2/12, el primer ajuste con resultados.** En un partido con los ratings casi iguales, un equipo tenía toda la velocidad y el aire y el otro casi toda la técnica: el score lo daba «muy desparejo» a favor del equipo rápido, y lo ganó el otro. Ángela lo había sentido parejo, apenas a favor del que ganó. Pasaba porque pace y stamina contaban tres veces: valían el doble por jugadorx (±2), entraban en la suma de los 8 atributos y restaban otra vez aparte (−10 y −8 por punto; defense, −5 aparte). Y en el Power los atributos pesaban más que el rating (entre todo alto y todo bajo había 21 puntos; entre un 1 y un 10 de rating, 9). Ahora el rating manda y los atributos lo ajustan, y cada estilo cuenta una vez: ese partido da «parejo». Con los tres partidos que había, «¿Acierta la app?» pasó de acertar 1 a acertar los 3; con tan pocos es fácil que cualquier fórmula encaje, así que se sigue mirando con cada partido nuevo. Los cortes de los niveles no cambiaron. El score que guarda cada partido en la planilla es el de cuando se guardó, con la cuenta de ese momento.
- **Rating y atributos: primer paso hecho (2/12).** El rating es la base de la fuerza y los atributos la ajustan un poco; además reparten los estilos. Cuánto ajustan (el 2% por punto de importancia) y cuánto pesan los estilos quedan para revisar con unos 20 partidos, mirando en «¿Acierta la app?» si acierta más.
- **Posiciones.** FLEX es comodín: defiende, ataca y a veces ataja. MID juega en el medio, más defensiva que ofensiva. Lo ideal por equipo suele ser GK, DEF, 2 MID y ATT.
  - **Formación ideal: no se agrega (19/11).** Con los roles de hoy no sería un buen criterio. Se puede repensar con el segundo puesto.
  - **Segundo puesto: hecho (Sprint 6).** Las reglas miran solo el puesto principal; el segundo suma la cobertura de DEF y ATT al score (arriba) y, desde el 17/12, vale ½ en la defensa y el ataque de cada lado, como preferencia. Quedan para más adelante qué hacer con FLEX y que el generador decida en qué puesto juega cada unx dentro de su equipo (ver «Cosas por cerrar» en el TODO).
- **Variedad: más adelante** (backlog): «otro reparto» entre los casi iguales, o no repetir los equipos de la última fecha.
- **Lxs que se conocen: hecho (Sprint 11).** La primera idea era un +1 al score por cada pareja de un mismo equipo que quedara junta, para juntarlxs. Ángela explicó que no era eso: juntxs rinden más, así que es fuerza y entra en el Power (arriba).
- **Suplentes y otros tamaños** (backlog): con 12 o 14 jugadorxs hay más repartos para probar, pero sigue siendo rápido.
