# Development guide

The game is made of static files: HTML, CSS and JavaScript modules. There is no build step, no package manager and no server code. Three.js 0.160 is loaded from unpkg, so you need an internet connection.

## Run it locally

JavaScript modules do not load from a double-clicked file, so start a local server in the project folder:

```
python -m http.server 8080
```

Then open http://localhost:8080.

### Test tools

| Tool | Where it works | What it does |
| --- | --- | --- |
| K key | Locally, and in the test game | Skips to the night |
| `window.__officina` | Locally only | Gives the console access to the state (`S`), the 3D references (`G`) and the renderer |
| `?prova=boss` | Everywhere | Starts the test game: day 14 at 17:00, with a separate save |

There are no automated tests. Play through every action you change, to the end, before publishing.

## Publishing

GitHub Pages serves the `main` branch. Each push to `main` updates the online game within a couple of minutes. Reload with Ctrl+F5, or Cmd+Shift+R on a Mac, to skip the browser cache.

## Code structure

| File | Contents |
| --- | --- |
| `index.html` | Page, CSS, HUD template, start screen |
| `icon.svg`, `icon.png` | Game icon; the PNG is a 512 px render of the SVG |
| `js/main.js` | Startup, keyboard input, first-person view, split screen, HUD, main loop |
| `js/state.js` | Shared state, balance constants, car physics, walking collisions |
| `js/world.js` | Building layout, obstacles, interaction spots, race track and city |
| `js/economy.js` | Menus, money, fitting parts, laundering, hiding places |
| `js/customers.js` | Customer cars, walk-in customers, the day's timing |
| `js/inspection.js` | Carabinieri inspections |
| `js/boss.js` | Boss visits, debt, the 15 steps, the fire |
| `js/race.js` | Night, race, police, minimap, start of a new day |
| `js/fanta.js` | How Fanta moves around the building |
| `js/minigame.js` | The timing minigame |
| `js/models.js` | 3D models generated in code |
| `js/audio.js` | Synthesised sounds |
| `js/mouse.js`, `js/pad.js` | Mouse and gamepad input |
| `js/save.js` | Saving, loading, the test game's starting data |

Two objects in `state.js` are shared by every module:

- `S` holds the game state: money, stock, day, car parts, suspicion and so on.
- `G` holds references to 3D objects, players and characters.

## Common changes

**Change prices and balance.** Edit the constants at the top of `js/state.js`. Values for inspections and the boss are at the top of `js/inspection.js` and `js/boss.js`. Update the [gameplay guide](GAMEPLAY.md) and the table in `CLAUDE.md` too.

**Add a shop item.** Add an entry to `SHOP_ITEMS` in `js/state.js`. The PC, the shelves and the customers read from it.

**Add a shelf.** Add an entry to `LAYOUT.shelves` in `js/world.js`. Obstacles and interaction spots are built from the layout.

**Add a menu.** Call `openMenu(player, title, build)` from `js/economy.js`. `build` returns a list of `{ label, action }` items and runs on every frame, so the menu always shows the current state.

**Keep new data between days.** Add it to `js/save.js`. If the save format changes, raise `VERSION`, which makes older saves unreadable. Then check that `?prova=boss` still starts.

## Saves

Saves are in `localStorage`, under `officina-napoli:save` and `officina-napoli:prova`. These keys keep the game's original name so that existing saves still load.

The game saves only at the start of a new day, after the boss's step has been applied. Reloading the page therefore does not undo a step.

## Project rules

- In-game text is in Italian.
- Every menu and minigame must work with mouse, keyboard and gamepad.
- Models are original and generated in code. Do not add third-party assets that contain brands or protected characters.
- The repository is public: keep personal data, private links and passwords out of files and commits.
