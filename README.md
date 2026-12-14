# SELENE — First Light (3D Lunar Base)

A unified, playable 3D lunar-base experience integrating:
- **Cinematic Launch-to-Landing Sequence** (`src/story/CinematicSequence.tsx`): Procedural 3D Earth launchpad liftoff, deep-space transit, and lunar descent/touchdown.
- **Mini 2 (`src/mini2/`)**: Sculpted EVA astronauts, lunar movement, sample site discovery, core sampling, and lab analysis loop.
- **Mini 3 (`src/mini3/`)**: Four-seat car-sized lunar rover, central habitat, science labs, solar arrays, monitoring equipment, and procedural regolith terrain.
- **Mini 4 (`src/mini4/`)**: Mission HUD, phase state machine, telemetry panels, and typed event bus.

## Setup & Run

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

To typecheck and build for production:

```bash
npm run build
```

## Controls

- **WASD / Arrow Keys**: Move EVA astronaut
- **E / Space**: Interact / collect regolith sample / deliver to lab
- **Skip / HUD Controls**: Use the on-screen Mission HUD to skip the intro cinematic, toggle telemetry panels, or inspect mission objectives.

## Notes & Limitations

- `mini1.zip` was not present in the uploaded archives, so a clean Vite + React 18 + Three.js + React Three Fiber foundation and the procedural `CinematicSequence` were built from scratch to replace Mini 1.
