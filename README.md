# The 1st Citizen

An isometric city-building game set in a colony of the Roman Republic. Found the city, keep its people fed and content, steer your laws through a divided Senate, and win election after election until the Senate names you *Princeps*: the First Citizen.

Everything is drawn procedurally on an HTML canvas. There is no build step and nothing to install.

## Play

Serve the folder and open it in a browser:

```bash
python3 -m http.server 8765
```

Then visit http://localhost:8765. Progress saves to the browser automatically each season.

## What's in it

- **Logistics.** Goods are physical. Porters from the Curia and each Horreum walk the roads, carrying inputs to workshops and bringing finished goods home. Production chains: grain → flour → bread, logs → planks, ore + logs → tools, wool → cloth, plus wine and fish.
- **Society.** Dwellings grow from Casa to Insula, Domus and Villa as their needs are met. Residents rise from Plebeians to Equites to Patricians, and each order has its own mood, taxes and votes.
- **Politics.** Yearly consular elections against a named rival. A 100-seat Senate of Populares, Moderates and Optimates votes on eight laws. Laws cost auctoritas, and the tribunes can veto them.
- **Events.** Seasons, a day/night cycle, fires, fever, crime, thieves, and secessions of the plebs.
- **Supply warnings.** Days of food left, how fast each stockpile is changing, and alerts before a resource runs out.

## Controls

| Input | Action |
| --- | --- |
| Drag, or `W` `A` `S` `D` | Move the camera |
| Mouse wheel | Zoom |
| Click | Place a building, or inspect one |
| Drag with the road tool | Lay a road |
| Right-click or `Esc` | Cancel |
| `Space` / `1` `2` `3` | Pause / game speed |
| `R` / `X` | Road tool / demolish tool |
| `H` | Mood map |
| `N` | Toggle day and night |

## Code layout

| File | Contents |
| --- | --- |
| `js/data.js` | Buildings, goods, laws and other static data |
| `js/sim.js` | Simulation: map generation, logistics, households, Senate and elections. No DOM access. |
| `js/render.js` | Isometric renderer and animations |
| `js/ui.js` | HUD, panels, input and the main loop |
