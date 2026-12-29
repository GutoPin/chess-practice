# Gambitero

Aplicación web para practicar gambitos de ajedrez. Funciona en el navegador, sin cuenta ni servidor.

```sh
npm install
npm run dev      # http://localhost:5173
```

## Qué hace

- **Entrenar** (portada): arriba, el grupo para llegar a 1000 de Elo, que viene elegido. Son cuatro aperturas (Gambito de Dama y Vienés con blancas, Caro-Kann contra 1.e4 y Budapest contra 1.d4) y cuatro mates rápidos (Pastor, Légal y los ahogados de la Siciliana y la Caro-Kann). Debajo, otras jugadas agrupadas por lo que hace el rival (1…e5, 1…c5, 1…e6…), con cuándo convienen, qué se gana y qué hacer si no cae, revisadas con el motor. Con el botón + añades cualquier otro gambito o mate.
- **Contra el bot, con mis jugadas**: el bot elige una de tus jugadas y lleva la partida hacia ella. Cuando llega su error, cae tres de cada cuatro veces. «Guíame» dice a qué vas y cómo entrar; «Sorpresa» no dice nada hasta que pides una pista. Se anota cuántas ocasiones aprovechas. Estas partidas no cuentan como ganadas ni perdidas en Estadísticas, porque el rival falla a propósito. Si una jugada de teoría es floja, el motor avisa.
- **Símbolos**: cada jugada tuya contra el bot o el motor lleva su clase, como en Chess.com: brillante, gran jugada, mejor, excelente, buena, de libro, con truco, imprecisión, error, oportunidad perdida y error grave. `domain/grade.ts` usa los cortes que publica Chess.com sobre la curva de probabilidad de Lichess; se parece, pero no es idéntico.
- **Ver**: recorre una línea paso a paso o reproducida, con las continuaciones posibles desde cada posición.
- **Practicar**: juegas de memoria y el rival responde. Con "Todas las variantes" elige al azar. Los fallos quedan tachados en la planilla y Stockfish dice cuánto cuestan; al segundo fallo aparece la flecha.
- **Reloj**: contra el bot puedes jugar sin reloj o a 1, 3 o 10 minutos. El reloj arranca cuando los dos han movido una vez. Con reloj hay premoves (se marcan en azul y coronan dama) y no se puede deshacer. Si se te acaba el tiempo, te dice cómo ibas en el tablero; si te dan mate o te rindes, cuál fue tu último error. En Estadísticas cada tiempo lleva su propio marcador.
- **En partida contra un bot**: eliges Elo, reloj y color, y juegas desde el principio o desde lo que haya en el tablero. Al lado sale lo que te puede entrar: mates a mano, gambitos que puedes jugar ya y los que van llegando, con tus jugadas por delante. El bot abre con teoría para que salgan y, por debajo de 1320, a veces cae en el mate. «¿Qué juego?» pide la jugada al motor. Como hay ayuda, estas partidas no cuentan como ganadas ni perdidas. Al acabar se quedan en el tablero para repasarlas.
- **En partida, moviendo tú los dos lados**: metes las jugadas y ves qué gambitos puedes jugar ya o más adelante, según tu color, y qué jugar aunque el rival se salga de la teoría, con el motivo. Dice en qué variante estás y reconoce transposiciones. Da hasta tres buenas jugadas. También puedes poner a mano una partida ya empezada y seguir desde ahí. Los gambitos que el motor da por perdidos (peor que −1,2) no se proponen. Para estudio: usarlo en partidas en línea contra personas es trampa.
- **Mates rápidos**: los mates típicos de apertura (loco, pastor, Légal, Greco…), para verlos y practicarlos de memoria. «En partida» avisa de los que aún pueden salir y de si el rival ya falló.
- **Para bullet**: seis aperturas con un orden fijo, dos por caso, una segura y otra con más pelea: Londres y Jobava con blancas; Caro-Kann y Escandinava contra 1.e4; un triángulo c6-d5-e6 e India de Rey contra lo demás. Cada una dice cuándo salirse del orden y qué hacer si el rival se lanza a atacar, con sus variantes para practicar. Al final, reglas contra rivales agresivos y para el reloj.
- **Consejos**: mapa interactivo de cuántos saltos necesita un caballo para dar jaque a tu rey, y reglas visuales de táctica y finales con lo que conviene hacer y evitar.
- **Seguir con el motor**: sigue la partida desde cualquier posición, con el Elo que elijas.
- **Contra el bot, partida libre**: partida completa contra un rival de 300 a 2400. Desde 1320 usa el límite de Stockfish; por debajo, `domain/bot.ts` añade ruido a su valoración. El Elo es aproximado.
- **Estadísticas**: cuántas veces practicas cada gambito frente a cuántas lo juegas (bot, En partida y Mis partidas), con resultados.
- **Cómo se gana**: celadas clásicas y errores tentadores del rival, con su castigo hasta ganar material o dar mate.
- **Repaso**: repetición espaciada (1, 3, 7, 16 y 35 días). Un fallo devuelve la línea a hoy.
- **Ejercicios**: táctica de partidas reales que empezaron con un gambito, por tema (dobles, clavadas, enfiladas, descubiertas…) o en secuencias que combinan varios, y finales de peones para practicar la oposición.
- **Agilidad**: cinco pruebas contrarreloj (coordenadas, pieza gratis, mate en 1, táctica en subida y apertura relámpago) con récord.
- **Mis partidas**: pega o sube el PGN de tus partidas de cualquier sitio. También se puede probar con el usuario de Chess.com, aunque a veces bloquea la petición. El motor busca tus errores graves, los clasifica y los convierte en ejercicios. Un error resuelto no vuelve a salir, aunque se repita en otra partida; para repetirlo, toca su punto en la gráfica. «Revisar partida» la recorre con el símbolo de cada jugada, tuya y del rival. El análisis ocurre en tu navegador.

El progreso se guarda en el `localStorage` del navegador: si borras sus datos, se pierde.

## Estructura

Las dependencias van hacia dentro: `ui → app → domain`.

| Carpeta | Contenido |
| --- | --- |
| `src/domain` | Reglas puras: árbol de variantes, buscador de gambitos por posición, rival con guion (`training.ts`), juicio de jugadas, repetición espaciada |
| `src/app` | `Session`: una partida de práctica. `Clock`: el reloj de los dos. `Round`: una ronda contrarreloj. `Scan`: el análisis de tus partidas |
| `src/infra` | Stockfish en un Web Worker y progreso guardado |
| `src/data` | Repertorio. `notes.json`, `traps.json`, `core.json` y `pack.json` (tus jugadas y sus consejos), `bullet.json` y `tips.json` se editan a mano; `openings.json`, `wins.json`, `puzzles.json` y `opposition.json` se generan |
| `src/ui` | Componentes Svelte |
| `scripts` | Generadores de datos |

## Comandos

| Comando | Uso |
| --- | --- |
| `npm test` | Pruebas, incluida la legalidad de todas las líneas y ejercicios (2 procesos como máximo) |
| `npm run check` | Tipos |
| `npm run build` | Versión final en `dist/` |
| `npm run data` | Regenera `openings.json` tras editar notas, trampas o `data-src/`. Usa 3 motores con prioridad baja y una caché |
| `npm run wins` | Regenera `wins.json` (castigos) tras `npm run data`. Tarda varios minutos con 3 motores de prioridad baja |
| `npm run puzzles` | Baja 45 s de la base de Lichess y regenera los ejercicios |

Para añadir una trampa, agrégala a `traps.json` con el nombre exacto del grupo y ejecuta `npm test`, que valida las jugadas. Si acaba en mate, sale también en «Mates rápidos».

En `bullet.json`, la primera línea de cada apertura es la que enseña el orden y el tablero. `npm test` comprueba que dentro de una apertura ninguna posición pida dos respuestas distintas.

## De dónde salen las líneas

Los nombres y jugadas de teoría vienen de Lichess. Muchas líneas con nombre son muy cortas, así que Stockfish las alarga hasta unas 14 medias jugadas. Esas jugadas salen en gris en la planilla: son buenas según una búsqueda corta, no teoría.

Las tres aperturas principales (Dama, Caro-Kann y Vienés) están en `core.json`: caminos cortos con una sola respuesta por posición y los errores típicos del rival con su castigo, comprobados con Stockfish. El entrenador y «En partida» usan solo esos caminos; el resto de la teoría de esos gambitos sigue en su página, detrás.

Las aperturas para bullet están escritas a mano y revisadas con Stockfish: ninguna de tus jugadas pierde más de 6 puntos de probabilidad de ganar frente a la mejor, salvo …c6 contra 1.g4, que se queda porque es la jugada del premove. Si cambias una regla, cambia también sus líneas: el entrenador solo acepta lo que dicen las líneas.

## Licencias

El proyecto usa GPL-3.0 porque incluye [Stockfish.js](https://github.com/nmrugg/stockfish.js) 19.0.2 y [chessground](https://github.com/lichess-org/chessground). Los iconos son de [Lucide](https://lucide.dev) (ISC) y la letra es Rubik (OFL). Los datos de [aperturas](https://github.com/lichess-org/chess-openings) y [ejercicios](https://database.lichess.org/#puzzles) son CC0.
