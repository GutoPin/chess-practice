# Gambitero

Aplicación web para practicar gambitos de ajedrez. Funciona en el navegador, sin cuenta ni servidor.

```sh
npm install
npm run dev      # http://localhost:5173
```

## Qué hace

- **Ver**: recorre una línea paso a paso o reproducida, con las continuaciones posibles desde cada posición.
- **Practicar**: juegas de memoria y el rival responde. Con "Todas las variantes" elige al azar. Los fallos quedan tachados en la planilla y Stockfish dice cuánto cuestan; al segundo fallo aparece la flecha.
- **En partida**: metes las jugadas y ves qué gambitos puedes jugar ya o más adelante, según tu color, y qué jugar aunque el rival se salga de la teoría, con el motivo. Dice en qué variante estás y reconoce transposiciones. Da hasta tres buenas jugadas. También puedes poner a mano una partida ya empezada y seguir desde ahí. Los gambitos que el motor da por perdidos (peor que −1,2) no se proponen. Para estudio: usarlo en partidas en línea contra personas es trampa.
- **Mates rápidos**: los mates típicos de apertura (loco, pastor, Légal, Greco…), para verlos y practicarlos de memoria. «En partida» avisa de los que aún pueden salir y de si el rival ya falló.
- **Contra el motor**: sigue la partida desde cualquier posición, con el Elo que elijas.
- **Bot**: partida completa contra un rival de 300 a 2400. Desde 1320 usa el límite de Stockfish; por debajo, `domain/bot.ts` añade ruido a su valoración. El Elo es aproximado.
- **Estadísticas**: cuántas veces practicas cada gambito frente a cuántas lo juegas (bot, En partida y Mis partidas), con resultados.
- **Cómo se gana**: celadas clásicas y errores tentadores del rival, con su castigo hasta ganar material o dar mate.
- **Repaso**: repetición espaciada (1, 3, 7, 16 y 35 días). Un fallo devuelve la línea a hoy.
- **Ejercicios**: táctica de partidas reales que empezaron con un gambito, por tema (dobles, clavadas, enfiladas, descubiertas…) o en secuencias que combinan varios, y finales de peones para practicar la oposición.
- **Agilidad**: cuatro pruebas contrarreloj (coordenadas, pieza gratis, mate en 1 y táctica en subida) con récord.
- **Mis partidas**: pega o sube el PGN de tus partidas de cualquier sitio. También se puede probar con el usuario de Chess.com, aunque a veces bloquea la petición. El motor busca tus errores graves, los clasifica y los convierte en ejercicios. El análisis ocurre en tu navegador.

El progreso se guarda en el `localStorage` del navegador: si borras sus datos, se pierde.

## Estructura

Las dependencias van hacia dentro: `ui → app → domain`.

| Carpeta | Contenido |
| --- | --- |
| `src/domain` | Reglas puras: árbol de variantes, buscador de gambitos por posición, juicio de jugadas, repetición espaciada |
| `src/app` | `Session`: una partida de práctica. `Round`: una ronda contrarreloj. `Scan`: el análisis de tus partidas |
| `src/infra` | Stockfish en un Web Worker y progreso guardado |
| `src/data` | Repertorio. `notes.json` y `traps.json` se editan a mano; `openings.json`, `wins.json`, `puzzles.json` y `opposition.json` se generan |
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

## De dónde salen las líneas

Los nombres y jugadas de teoría vienen de Lichess. Muchas líneas con nombre son muy cortas, así que Stockfish las alarga hasta unas 14 medias jugadas. Esas jugadas salen en gris en la planilla: son buenas según una búsqueda corta, no teoría.

## Licencias

El proyecto usa GPL-3.0 porque incluye [Stockfish.js](https://github.com/nmrugg/stockfish.js) 19.0.2 y [chessground](https://github.com/lichess-org/chessground). Los datos de [aperturas](https://github.com/lichess-org/chess-openings) y [ejercicios](https://database.lichess.org/#puzzles) son CC0.
