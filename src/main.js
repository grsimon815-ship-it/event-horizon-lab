import { FRAGMENT_SHADER, VERTEX_SHADER } from "./shaders.js";

const PRESETS = {
  gargantua: {
    mass: 1.0,
    spin: 1.2,
    density: 1.15,
    doppler: 0.75,
    tintHot: [1.0, 0.88, 0.65],
    tintCool: [0.95, 0.35, 0.08],
  },
  sgrA: {
    mass: 0.85,
    spin: 1.65,
    density: 1.4,
    doppler: 0.9,
    tintHot: [1.0, 0.76, 0.42],
    tintCool: [0.85, 0.22, 0.05],
  },
  m87: {
    mass: 1.45,
    spin: 0.8,
    density: 1.3,
    doppler: 1.05,
    tintHot: [1.0, 0.65, 0.35],
    tintCool: [0.65, 0.14, 0.04],
  },
  quasar: {
    mass: 1.1,
    spin: 2.35,
    density: 1.75,
    doppler: 1.2,
    tintHot: [0.78, 0.92, 1.0],
    tintCool: [0.28, 0.42, 0.95],
  },
};

const canvas = document.getElementById("gl-canvas");
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });

if (!gl) {
  document.body.innerHTML =
    '<div style="color:#fff;padding:24px;font-family:sans-serif">WebGL2 is required to run Event Horizon Lab.</div>';
  throw new Error("WebGL2 not supported");
}

function compileShader(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error: ${info}`);
  }
  return shader;
}

function createProgram(vsSource, fsSource) {
  const program = gl.createProgram();
  const vs = compileShader(gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Program link error: ${gl.getProgramInfoLog(program)}`);
  }
  return program;
}

const program = createProgram(VERTEX_SHADER, FRAGMENT_SHADER);
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);

const uniforms = {
  resolution: gl.getUniformLocation(program, "uResolution"),
  time: gl.getUniformLocation(program, "uTime"),
  camPos: gl.getUniformLocation(program, "uCamPos"),
  camMat: gl.getUniformLocation(program, "uCamMat"),
  mass: gl.getUniformLocation(program, "uMass"),
  spin: gl.getUniformLocation(program, "uSpin"),
  density: gl.getUniformLocation(program, "uDensity"),
  doppler: gl.getUniformLocation(program, "uDoppler"),
  tintHot: gl.getUniformLocation(program, "uTintHot"),
  tintCool: gl.getUniformLocation(program, "uTintCool"),
};

const state = {
  ...PRESETS.gargantua,
  yaw: 0.4,
  pitch: 0.22,
  distance: 13.5,
  paused: false,
  simTime: 0,
};

function updateTelemetry() {
  document.getElementById("stat-rs").textContent = state.mass.toFixed(2);
  document.getElementById("stat-photon").textContent = (state.mass * 1.5).toFixed(2);
  document.getElementById("stat-isco").textContent = (state.mass * 3.0).toFixed(2);
}

function syncSliders() {
  const map = [
    ["ctrl-mass", "val-mass", state.mass],
    ["ctrl-spin", "val-spin", state.spin],
    ["ctrl-density", "val-density", state.density],
    ["ctrl-doppler", "val-doppler", state.doppler],
  ];
  for (const [inputId, labelId, val] of map) {
    document.getElementById(inputId).value = val;
    document.getElementById(labelId).textContent = val.toFixed(2);
  }
  updateTelemetry();
}

function bindControls() {
  const bindSlider = (inputId, labelId, key) => {
    const input = document.getElementById(inputId);
    input.addEventListener("input", () => {
      state[key] = parseFloat(input.value);
      document.getElementById(labelId).textContent = state[key].toFixed(2);
      if (key === "mass") updateTelemetry();
    });
  };

  bindSlider("ctrl-mass", "val-mass", "mass");
  bindSlider("ctrl-spin", "val-spin", "spin");
  bindSlider("ctrl-density", "val-density", "density");
  bindSlider("ctrl-doppler", "val-doppler", "doppler");

  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = PRESETS[btn.dataset.preset];
      if (!preset) return;
      Object.assign(state, preset);
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      syncSliders();
    });
  });

  const pauseBtn = document.getElementById("btn-pause");
  const togglePause = () => {
    state.paused = !state.paused;
    pauseBtn.textContent = state.paused ? "Resume" : "Pause";
  };
  pauseBtn.addEventListener("click", togglePause);

  document.getElementById("btn-reset").addEventListener("click", () => {
    state.yaw = 0.4;
    state.pitch = 0.22;
    state.distance = 13.5;
  });

  const hud = document.getElementById("hud");
  const toggleHud = () => hud.classList.toggle("hidden");
  document.getElementById("toggle-hud").addEventListener("click", toggleHud);

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      togglePause();
    } else if (e.key.toLowerCase() === "h") {
      toggleHud();
    }
  });

  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    state.yaw -= dx * 0.006;
    state.pitch = Math.max(-1.45, Math.min(1.45, state.pitch + dy * 0.006));
  });

  canvas.addEventListener("pointerup", (e) => {
    dragging = false;
    canvas.releasePointerCapture(e.pointerId);
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      state.distance = Math.max(4.5, Math.min(28.0, state.distance + e.deltaY * 0.01));
    },
    { passive: false }
  );
}

function getCameraBasis() {
  const cp = Math.cos(state.pitch);
  const sp = Math.sin(state.pitch);
  const cy = Math.cos(state.yaw);
  const sy = Math.sin(state.yaw);

  const pos = [state.distance * cp * sy, state.distance * sp, state.distance * cp * cy];
  const len = Math.hypot(pos[0], pos[1], pos[2]);
  const forward = [-pos[0] / len, -pos[1] / len, -pos[2] / len];

  const worldUp = [0, 1, 0];
  let right = [
    forward[1] * worldUp[2] - forward[2] * worldUp[1],
    forward[2] * worldUp[0] - forward[0] * worldUp[2],
    forward[0] * worldUp[1] - forward[1] * worldUp[0],
  ];
  const rLen = Math.hypot(right[0], right[1], right[2]) || 1;
  right = [right[0] / rLen, right[1] / rLen, right[2] / rLen];

  const up = [
    right[1] * forward[2] - right[2] * forward[1],
    right[2] * forward[0] - right[0] * forward[2],
    right[0] * forward[1] - right[1] * forward[0],
  ];

  const mat = new Float32Array([
    right[0], right[1], right[2],
    up[0], up[1], up[2],
    forward[0], forward[1], forward[2],
  ]);

  return { pos, mat };
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = Math.floor(window.innerWidth * dpr);
  const h = Math.floor(window.innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, canvas.width, canvas.height);
}

bindControls();
syncSliders();
window.addEventListener("resize", resize);
resize();

let lastFrame = performance.now();
let fpsAcc = 0;
let fpsCount = 0;
const fpsEl = document.getElementById("stat-fps");

function frame(now) {
  const dt = Math.min((now - lastFrame) / 1000, 0.1);
  lastFrame = now;

  if (!state.paused) {
    state.simTime += dt;
  }

  fpsAcc += dt;
  fpsCount++;
  if (fpsAcc >= 0.5) {
    fpsEl.textContent = Math.round(fpsCount / fpsAcc);
    fpsAcc = 0;
    fpsCount = 0;
  }

  const { pos, mat } = getCameraBasis();

  gl.useProgram(program);
  gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
  gl.uniform1f(uniforms.time, state.simTime);
  gl.uniform3fv(uniforms.camPos, pos);
  gl.uniformMatrix3fv(uniforms.camMat, false, mat);
  gl.uniform1f(uniforms.mass, state.mass);
  gl.uniform1f(uniforms.spin, state.spin);
  gl.uniform1f(uniforms.density, state.density);
  gl.uniform1f(uniforms.doppler, state.doppler);
  gl.uniform3fv(uniforms.tintHot, state.tintHot);
  gl.uniform3fv(uniforms.tintCool, state.tintCool);

  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
