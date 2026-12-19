# Event Horizon Lab

Real-time WebGL2 gravitational lensing & relativistic accretion disk simulator.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![WebGL2](https://img.shields.io/badge/WebGL2-GLSL%20300%20es-orange.svg)

## Features

- **Geodesic Raymarching**: Approximates light bending around a Schwarzschild black hole, producing photon spheres and Einstein rings in real time.
- **Relativistic Accretion Disk**: Multi-octave procedural plasma turbulence with Keplerian differential rotation and relativistic Doppler beaming (blue-shifted approaching side, red-shifted receding side).
- **Interactive Camera & Presets**: Orbit, zoom, and switch between presets (*Gargantua*, *Sagittarius A\**, *M87\**, *Quasar Core*).
- **Live Telemetry**: Real-time Schwarzschild radius, photon sphere radius, ISCO (Innermost Stable Circular Orbit), and frame rate readout.
- **Zero Dependencies**: Pure HTML5, CSS3, and WebGL2 (GLSL ES 3.00). No build step required.

## Quick Start

Serve the directory with any static HTTP server:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open `http://localhost:8080` in any WebGL2-capable browser.

## Controls

| Input | Action |
| --- | --- |
| **Left Drag** | Orbit camera around the black hole |
| **Scroll Wheel** | Zoom in / out |
| **Space** | Pause / resume simulation |
| **H** | Toggle HUD visibility |
