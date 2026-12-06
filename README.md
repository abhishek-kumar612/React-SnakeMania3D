# SnakeMania 3D

A classic Snake game on a 3D farm board. Pick a mode and difficulty, collect fruit, and see how long you can last. Built with React, TypeScript, Vite, and Three.js.

## Run locally

Install Node.js 22.18 or later and pnpm, then run these commands from the project folder.

```sh
pnpm install
pnpm dev
```

Open the URL printed by Vite. To play on a phone, open the **Network** URL while connected to the same Wi-Fi.

## How to play

- **Classic** ends the run if you hit a wall.
- **Endless** lets you wrap around the board.
- **Hardcore** adds rocks and a faster pace.

Steer with **WASD** or the **arrow keys**. On mobile, swipe on the board or tap the directional buttons. Press **Space** to pause, **R** to restart, or **F** to toggle fullscreen.

Regular fruit grows the snake and earns **10 points**. A golden apple earns **50 points** and disappears after a short time.

## Contributing

Bug reports and pull requests are welcome. Run `pnpm lint` and `pnpm test` before opening a pull request. Use `pnpm build` to create the static site in `dist/`.
