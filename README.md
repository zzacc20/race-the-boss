<img src="icon.svg" alt="" width="96" height="96">

# Cat'ch the Boss

A browser game set in Naples. By day you run a shop that grows into a garage and a car repair workshop. In the evening you can race your car in illegal street races. Every two weeks the boss comes to collect protection money.

One to four players share the same screen and the same car. The game's interface is in Italian.

## Play

**https://zzacc20.github.io/catch-the-boss/**

It runs in the browser on Windows and Mac, with nothing to install. You need a keyboard and an internet connection.

To see the boss without playing for three hours, use the [test game](https://zzacc20.github.io/catch-the-boss/?prova=boss). It starts on day 14, the evening before his first visit. To try the expansions, use the [growth test](https://zzacc20.github.io/catch-the-boss/?prova=crescita), which starts at level 7 with plenty of money. Both have their own save, and the K key skips to the night.

## What you do

- **Day:** light the neon arch to open, stock the shelves, serve the queue and clean up during the break. Later, repair customers' cars and launder the race money.
- **Growth:** levels, race wins and clean money unlock 16 parts, 22 shop products in three qualities, and 9 expansions to the site. You start with just the shop. You can also hire staff, paint the walls, decorate the yard and set your own prices.
- **Market:** part prices change every day. Read the newspaper on the tablet, or buy a tip from the boss, and stock up before prices rise.
- **Evening:** drive around town, take one of the cousin's three races, work on the site or go to bed. Fanta the cat is your co-driver. He only says "miao"; the subtitles give the directions.
- **Carabinieri:** if the shop looks too suspicious, they inspect it. Hide the evidence before they walk in.
- **The boss:** pay him in clean money, or things get worse one step a day, for 15 steps. The last step ends the game.

## Controls

| Action | Player 1 | Player 2 | Gamepad |
| --- | --- | --- | --- |
| Move | WASD | Up / down arrows | Left stick |
| Look | Mouse | Left / right arrows | Right stick |
| Run | R | M | Press the left stick |
| Interact, choose | E or click | Enter | A |
| Open the tablet | Q | The key next to the period (- or /) | Y |
| Close a menu | Esc | Backspace | B |
| Accelerate, brake | W, S | Up, down arrows | RT / R2, LT / L2 |
| Steer | A, D | Left, right arrows | Left stick |
| Slap, push | Space, F | Period (.), comma (,) | X, RB |
| Use a trick in a race | Space | Period (.) | X |
| Horn | F | Comma (,) | Y |

Press any button on a gamepad to activate it. Players 3 and 4 can only use gamepads, so they get them first, then player 2, then player 1. You need at least one gamepad for three players and two for four.

## Saving

The game saves by itself at the start of each new day, in that browser on that computer. There is one save slot. If you close the page during the day or a race, you restart from that morning.

## Documentation

- [Gameplay guide](docs/GAMEPLAY.md): rules, prices, inspections, levels, expansions, the boss's 15 steps and an Italian glossary
- [Development guide](docs/DEVELOPMENT.md): running it locally, code structure and how to extend it
- [CLAUDE.md](CLAUDE.md): the original design rules, in Italian

## Status

This is a playable prototype built with [Three.js](https://threejs.org/). All 3D models are original and generated in code. Still to come: the evidence hunt against the boss and the final race. [IDEAS.md](IDEAS.md) lists the ideas and what is done, in Italian.

## License

All rights reserved. This is not an open source project: you can play the game online and read the files, but you may not use, copy, modify, distribute or sell any part of it, for profit or not, without written permission. Please do not fork the repository. See [LICENSE](LICENSE).
