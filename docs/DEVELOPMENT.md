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
| K key | Locally, and in the test games | Skips to the night |
| `window.__officina` | Locally only | Gives the console access to the state (`S`), the 3D references (`G`) and the renderer |
| `?prova=boss` | Everywhere | Starts a test game on day 14 at 17:15, just before the boss's first visit |
| `?prova=crescita` | Everywhere | Starts a test game at level 7 with 7 race wins and 60000 €, to try the expansions |

Each test game has its own save and never touches the real one.

There are no automated tests. Play through every action you change, to the end, before publishing.

## Publishing

GitHub Pages serves the `main` branch. Each push to `main` updates the online game within a couple of minutes. Reload with Ctrl+F5, or Cmd+Shift+R on a Mac, to skip the browser cache.

## Code structure

| File | Contents |
| --- | --- |
| `index.html` | Page, CSS, HUD template, start screen |
| `icon.svg`, `icon.png` | Game icon; the PNG is a 512 px render of the SVG |
| `js/main.js` | Startup, keyboard input, first-person view, split screen, HUD, main loop |
| `js/catalog.js` | Parts, products, qualities, levels, expansions, customers, staff and improvements: data only |
| `js/progress.js` | Points, levels, race wins, buying and building expansions |
| `js/state.js` | Shared state, balance constants, car physics, walking collisions |
| `js/world.js` | Site layout, building stages, parking spaces, obstacles, interaction spots, houses |
| `js/city.js` | Streets, buildings, race routes, collisions with buildings |
| `js/clock.js` | Opening hours, the break, floor stains |
| `js/home.js` | Homes, beds and furniture |
| `js/menu.js` | Menu component: lists, grids, pages, input |
| `js/tablet.js` | The players' tablets: jobs, markets, cousin, premises |
| `js/economy.js` | Menus of each place on the site, money, fitting parts, laundering, hiding places |
| `js/customers.js` | Customers' requests, shoppers, checkout queue, opening and closing |
| `js/market.js` | Daily prices, newspaper, the boss's tips, selling prices |
| `js/overnight.js` | Customers' cars that stay on the lifts at night and in the save |
| `js/mount.js` | Fitting a part: places on the car, camera, button sequence |
| `js/social.js` | Speech bubbles, slaps and pushes |
| `js/thumbs.js` | Product pictures for the tablet, rendered from the 3D models |
| `js/staff.js` | Cashier and storekeeper |
| `js/cousin.js` | Calling the cousin |
| `js/decor.js` | Painting, asphalt and placed objects |
| `js/carry.js` | Parcels and objects carried by hand |
| `js/traffic.js` | How people and cars move, car routes, parking |
| `js/nav.js` | Pathfinding for people and Fanta (A* on a half-metre grid) |
| `js/delivery.js` | Tablet orders, the delivery van and its parcels |
| `js/inspection.js` | Carabinieri inspections |
| `js/boss.js` | Boss visits, debt, the 15 steps, the fire |
| `js/race.js` | Evening, the cousin's races, police, minimap, start of a new day |
| `js/fanta.js` | How Fanta moves around the site |
| `js/minigame.js` | The timing minigame and the fitting bar |
| `js/models.js` | 3D models generated in code |
| `js/look-a.js` | Default cyberpunk look: materials, light edges, neon, sky, lights, bloom. `?versione=cartone` turns it off |
| `js/mesh.js` | Shared model helpers: outline, merging, materials |
| `js/cars.js` | Cars, van, paintwork, cover, wheel and body movement (`rollCar`) |
| `js/people.js` | People and cat with a skeleton, and how they move (`animate`) |
| `js/audio.js` | Synthesised sounds |
| `js/mouse.js`, `js/pad.js` | Mouse and gamepad input |
| `js/save.js` | Saving, loading, the test games' starting data |

Two objects in `state.js` are shared by every module:

- `S` holds the game state: money, stock, day, car parts, suspicion and so on.
- `G` holds references to 3D objects, players and characters.

## Common changes

**Change prices and balance.** Prices, levels and expansions are in `js/catalog.js`. Other constants are at the top of `js/state.js`. Values for races, inspections and the boss are at the top of `js/race.js`, `js/inspection.js` and `js/boss.js`. Update the [gameplay guide](GAMEPLAY.md) and the table in `CLAUDE.md` too.

**Add a shop product.** Add a line to `SHOP_ITEMS` in `js/catalog.js`, with its level and three purchase prices. The tablet, the shelves and the customers read from it. `sellPrice` in `js/market.js` calculates the selling price; add the product to a group in `GROUPS` there too.

**Change the cousin's parts.** Edit `BLACK_ITEMS` in `js/state.js`. Each line is one version, with its price and the numbers that `js/race.js` uses. The turbo's effect is in `carPerf`.

**Add news.** Add a headline to a group in `GROUPS`, or a tip to `TIPS`, in `js/market.js`.

**Add a part.** Add a line to `PARTS` in `js/catalog.js`, its model to `makePart` in `js/models.js`, its place on the car to `PLACE` in `js/mount.js` and its group to `GROUPS` in `js/market.js`. Customers start asking for it at its level. To give it an effect on the race car, use it in `carPerf` in `js/state.js`.

**Add an expansion.** Add an entry to `UPGRADES` in `js/catalog.js` and one with the same id to `EXTRA` in `js/world.js`, listing its new lifts and shelves. If it changes walls, floors or roofs, add a function with that id to `WORKS`. To give it a plot with a sign, add it to `LOTS`. People find their own way around new obstacles.

**Move a parking space, a lane or a wall.** Edit `STALLS`, `LANE`, `WORKS` or `buildGarage` in `js/world.js`. Car routes in `js/traffic.js` are built from `LANE`. Then simulate a full day from the console with every expansion, and check that no cars touch each other or a wall. People's paths update by themselves.

**Add a customer type.** Add a line to `CLIENTS` in `js/catalog.js`, clothes to `makeClient` in `js/people.js` and, if needed, a car look to `makeNpcCar` in `js/cars.js`.

**Add an object to place.** Add a line to `DECOR` in `js/catalog.js` and its model to `makeDecor`.

**Add a race route.** Add a line to the list of routes at the end of `buildCity` in `js/city.js`. The two numbers are the streets that lead in and out of the square.

**Add furniture.** Add a line to `FURNITURE` in `js/catalog.js` and its model to `makeFurniture` in `js/models.js`.

**Change suspicion.** Always call `suspect(amount, reason)` in `js/state.js`: the tablet shows the reason.

**Add scenery.** Put objects that never move in a group and pass it to `bake` in `js/mesh.js`. It merges them into two meshes, which keeps split screen fast.

**Add a menu.** Call `openMenu(player, title, build)` from `js/menu.js`. `build` returns the list of items and runs on every frame, so the menu always shows the current state. The item types, such as headings, notes, buttons and grid rows, are listed at the top of the file. Give items a `key` if the list can change while it is open.

**Add a tablet page.** Add an entry to `TABS` in `js/tablet.js`.

**Keep new data between days.** Add it to `js/save.js`. If the save format changes, raise `VERSION`, which makes older saves unreadable. Then check that both test games still start.

## Saves

Saves are in `localStorage`, under `officina-napoli:save`, `officina-napoli:prova` and `officina-napoli:prova-crescita`. These keys keep the game's original name.

Stock and shelves use keys such as `olio:2`: the item and its quality, from 1 to 3. Saves from before the new layout (`VERSION` 1) cannot be resumed; the start screen says so.

The game saves only at the start of a new day, after the boss's step has been applied. Reloading the page therefore does not undo a step.

## Project rules

- In-game text is in Italian.
- Every menu and minigame must work with mouse, keyboard and gamepad.
- Models are original and generated in code. Do not add third-party assets that contain brands or protected characters.
- The repository is public: keep personal data, private links and passwords out of files and commits.
