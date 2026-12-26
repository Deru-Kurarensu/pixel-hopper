// Drawing, input, game state and leaderboard.
const { TILE, ROWS, LEVELS, createLevel, createPlayer, step } = Engine;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);
const input = { left: false, right: false, jump: false };

let state = "menu", level = createLevel(0), player = createPlayer();
let score = 0, lives = 3, frames = 0;
let runFrames = 0, finishMs = null; // whole-run timer, in physics frames (60 per second)

function formatTime(ms) {
  const tenths = Math.floor(ms / 100);
  const seconds = String(Math.floor(tenths / 10) % 60).padStart(2, "0");
  return `${Math.floor(tenths / 600)}:${seconds}.${tenths % 10}`;
}

const runMs = () => Math.round((runFrames * 1000) / 60);

function loadLevel(index) {
  level = createLevel(index);
  player = createPlayer();
  frames = 0;
}

function startGame() {
  score = 0;
  lives = 3;
  runFrames = 0;
  finishMs = null;
  loadLevel(0);
  state = "playing";
  $("overlay").hidden = true;
  $("save-form").hidden = true;
  $("message").textContent = "";
  document.activeElement.blur();
}

function endGame(title) {
  state = "over";
  $("overlay").hidden = false;
  $("title").textContent = title;
  $("subtitle").textContent = finishMs === null
    ? `Final score: ${score}`
    : `Time: ${formatTime(finishMs)}  |  Score: ${score}`;
  $("start").textContent = "Play again";
  $("save-form").hidden = false;
  $("save").disabled = false;
}

function update() {
  if (state !== "playing") return;
  frames++;
  runFrames++;
  for (const event of step(level, player, input)) {
    if (event === "cell") score += 100;
    if (event === "stomp") score += 200;
    if (event === "goal") {
      score += 1000 + Math.max(0, 90 - Math.floor(frames / 60)) * 10;
      if (level.index < LEVELS.length - 1) return loadLevel(level.index + 1);
      score += lives * 500;
      finishMs = runMs();
      return endGame("You win!");
    }
    if (event === "hurt") {
      if (--lives === 0) return endGame("Game over");
      player = createPlayer();
      return;
    }
  }
}

function box(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function draw() {
  const camera = Math.max(0, Math.min(player.x - canvas.width / 2, level.width - canvas.width));
  box(0, 0, canvas.width, canvas.height, "#161a33");
  for (let i = 0; i < 40; i++) // slow-moving stars
    box((((i * 97 - camera * 0.2) % canvas.width) + canvas.width) % canvas.width, (i * 53) % 260, 2, 2, "#8c93c9");

  ctx.save();
  ctx.translate(-Math.round(camera), 0);
  for (const key of level.solid) {
    const [x, y] = key.split(",").map(Number);
    box(x * TILE, y * TILE, TILE, TILE, "#3b4a6b");
    box(x * TILE, y * TILE, TILE, 5, "#54d1b0");
  }
  for (const s of level.spikes) {
    ctx.fillStyle = "#ff6b6b";
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(s.x + i * 8, s.y + s.h);
      ctx.lineTo(s.x + i * 8 + 4, s.y);
      ctx.lineTo(s.x + i * 8 + 8, s.y + s.h);
    }
    ctx.fill();
  }
  for (const c of level.cells) {
    if (c.taken) continue;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(c.x + 8, c.y);
    ctx.lineTo(c.x + 16, c.y + 8);
    ctx.lineTo(c.x + 8, c.y + 16);
    ctx.lineTo(c.x, c.y + 8);
    ctx.fill();
  }
  for (const b of level.bots) {
    if (!b.alive) continue;
    box(b.x, b.y + 4, b.w, b.h - 8, "#b57bee");
    box(b.x + 6, b.y + 9, 5, 5, "#161a33");
    box(b.x + 17, b.y + 9, 5, 5, "#161a33");
    box(b.x + 2, b.y + b.h - 4, 7, 4, "#e0c3ff");
    box(b.x + b.w - 9, b.y + b.h - 4, 7, 4, "#e0c3ff");
  }
  const g = level.goal; // warp gate
  box(g.x, g.y, g.w, g.h, "#4cc9f0");
  box(g.x + 8, g.y + 8, g.w - 16, g.h - 8, frames % 40 < 20 ? "#e0fbff" : "#90e0ef");

  // Hero: a small robot
  box(player.x + 10, player.y - 4, 2, 6, "#ced4da");
  box(player.x + 8, player.y - 7, 6, 4, "#ffd166");
  box(player.x, player.y + 2, player.w, 20, "#f4a261");
  box(player.x + (player.facing > 0 ? 10 : 2), player.y + 7, 10, 7, "#161a33");
  box(player.x + 2, player.y + 22, 6, 8, "#ced4da");
  box(player.x + 14, player.y + 22, 6, 8, "#ced4da");
  ctx.restore();

  ctx.fillStyle = "#fff";
  ctx.font = "16px monospace";
  ctx.fillText(`Score ${score}   Lives ${lives}   Level ${level.index + 1}/${LEVELS.length}`, 12, 24);
  ctx.fillText(`Time ${formatTime(runMs())}`, canvas.width - 130, 24);
}

// Fixed 60 updates per second on any screen refresh rate.
let last = performance.now(), pending = 0;
function loop(now) {
  pending += Math.min(now - last, 100);
  last = now;
  while (pending >= 1000 / 60) { update(); pending -= 1000 / 60; }
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

const KEYS = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ArrowUp: "jump", KeyW: "jump", Space: "jump",
};
function onKey(e, down) {
  if (!KEYS[e.code] || e.target.tagName === "INPUT") return;
  if (state === "playing") e.preventDefault();
  input[KEYS[e.code]] = down;
}
addEventListener("keydown", (e) => onKey(e, true));
addEventListener("keyup", (e) => onKey(e, false));
addEventListener("blur", () => (input.left = input.right = input.jump = false));
for (const button of document.querySelectorAll("[data-key]")) {
  const set = (value) => (e) => { e.preventDefault(); input[button.dataset.key] = value; };
  button.addEventListener("pointerdown", set(true));
  for (const type of ["pointerup", "pointerleave", "pointercancel"]) button.addEventListener(type, set(false));
}

async function loadBoard(name, listId, emptyText, label) {
  const list = $(listId), status = $(`${listId}-status`);
  try {
    const response = await fetch(`/api/scores?board=${name}`);
    if (!response.ok) throw new Error();
    const rows = await response.json();
    list.replaceChildren(...rows.map((row) => {
      const item = document.createElement("li");
      item.textContent = `${row.nickname}: ${label(row)}`;
      return item;
    }));
    status.textContent = rows.length ? "" : emptyText;
  } catch {
    status.textContent = "Leaderboard is offline.";
  }
}

function loadScores() {
  loadBoard("fastest", "times", "No finishes yet. Be the first!", (row) => formatTime(row.time_ms));
  loadBoard("score", "scores", "No scores yet. Be the first!", (row) => row.score);
}

$("start").addEventListener("click", startGame);
$("save-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("save").disabled = true;
  try {
    const response = await fetch("/api/scores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname: $("nickname").value, score, level: level.index + 1, time_ms: finishMs }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    $("message").textContent = "Score saved!";
    $("save-form").hidden = true;
    loadScores();
  } catch (error) {
    $("message").textContent = error.message || "Could not save.";
    $("save").disabled = false;
  }
});
loadScores();
