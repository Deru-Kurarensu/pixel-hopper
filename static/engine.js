// Game rules and physics. No drawing here, so it can be tested with Node.
(function (root) {
  const TILE = 32, ROWS = 12, GRAVITY = 0.6, JUMP = -12, SPEED = 4;

  // Each level: width in tiles, pits [from, length], ledges [x, y, length],
  // spikes (x), bots (x), cells [x, y].
  const LEVELS = [
    { width: 60, pits: [[14, 2], [30, 3]],
      ledges: [[8, 7, 4], [20, 7, 3], [24, 5, 4], [40, 7, 5]],
      spikes: [36], bots: [18, 46],
      cells: [[9, 6], [10, 6], [15, 7], [21, 6], [25, 4], [26, 4], [31, 7], [42, 6], [52, 8]] },
    { width: 75, pits: [[12, 3], [27, 3], [44, 3], [58, 2]],
      ledges: [[18, 7, 4], [33, 7, 3], [37, 5, 3], [49, 7, 4], [64, 7, 3]],
      spikes: [23, 53, 54], bots: [20, 35, 50, 68],
      cells: [[13, 6], [19, 6], [28, 6], [34, 6], [38, 4], [45, 6], [50, 6], [53, 7], [65, 6]] },
    { width: 90, pits: [[10, 3], [22, 3], [34, 3], [47, 3], [62, 3], [76, 3]],
      ledges: [[15, 7, 3], [27, 7, 3], [31, 5, 2], [40, 7, 4], [53, 7, 3], [57, 5, 3], [69, 7, 4]],
      spikes: [18, 19, 44, 55, 67, 82], bots: [16, 29, 41, 52, 71, 84],
      cells: [[11, 6], [16, 6], [23, 6], [31, 4], [35, 6], [42, 6], [48, 6], [58, 4], [63, 6], [77, 6]] },
  ];

  function createLevel(index) {
    const def = LEVELS[index];
    const solid = new Set();
    for (let x = 0; x < def.width; x++) {
      const pit = def.pits.some(([from, len]) => x >= from && x < from + len);
      if (!pit) for (const y of [10, 11]) solid.add(x + "," + y);
    }
    for (const [x, y, len] of def.ledges)
      for (let i = 0; i < len; i++) solid.add(x + i + "," + y);
    return {
      index,
      width: def.width * TILE,
      solid,
      spikes: def.spikes.map((x) => ({ x: x * TILE + 4, y: 10 * TILE - 14, w: 24, h: 14 })),
      bots: def.bots.map((x) => ({ x: x * TILE, y: 10 * TILE - 24, w: 28, h: 24, dir: -1, alive: true })),
      cells: def.cells.map(([x, y]) => ({ x: x * TILE + 8, y: y * TILE + 8, w: 16, h: 16, taken: false })),
      goal: { x: (def.width - 3) * TILE, y: 7 * TILE, w: 40, h: 3 * TILE },
    };
  }

  const createPlayer = () => ({
    x: 2 * TILE, y: 10 * TILE - 30, w: 22, h: 30, vx: 0, vy: 0, onGround: true, facing: 1,
  });

  const overlaps = (a, b) =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  const isSolid = (level, px, py) =>
    level.solid.has(Math.floor(px / TILE) + "," + Math.floor(py / TILE));

  function touchesTile(level, box) {
    const x2 = box.x + box.w - 0.01, y2 = box.y + box.h - 0.01;
    return [box.x, x2].some((px) =>
      [box.y, box.y + box.h / 2, y2].some((py) => isSolid(level, px, py)));
  }

  // Advance one frame (1/60 s). Returns a list of events.
  function step(level, p, input) {
    const events = [];
    p.vx = (input.right ? SPEED : 0) - (input.left ? SPEED : 0);
    if (p.vx) p.facing = Math.sign(p.vx);
    if (input.jump && p.onGround) { p.vy = JUMP; events.push("jump"); }
    p.vy = Math.min(p.vy + GRAVITY, 12);

    p.x = Math.max(0, Math.min(p.x + p.vx, level.width - p.w));
    if (touchesTile(level, p))
      p.x = p.vx > 0
        ? Math.floor((p.x + p.w) / TILE) * TILE - p.w
        : (Math.floor(p.x / TILE) + 1) * TILE;

    p.y += p.vy;
    p.onGround = false;
    if (touchesTile(level, p)) {
      if (p.vy > 0) { p.y = Math.floor((p.y + p.h) / TILE) * TILE - p.h; p.onGround = true; }
      else p.y = (Math.floor(p.y / TILE) + 1) * TILE;
      p.vy = 0;
    }

    for (const bot of level.bots) {
      if (!bot.alive) continue;
      const nx = bot.x + bot.dir;
      const front = bot.dir < 0 ? nx : nx + bot.w;
      // Turn around at walls and ledge edges.
      if (isSolid(level, front, bot.y + bot.h - 1) || !isSolid(level, front, bot.y + bot.h + 1)) bot.dir *= -1;
      else bot.x = nx;
      if (overlaps(p, bot)) {
        if (p.vy > 0 && p.y + p.h - bot.y <= 16) {
          bot.alive = false; p.vy = JUMP * 0.7; events.push("stomp");
        } else events.push("hurt");
      }
    }
    for (const cell of level.cells)
      if (!cell.taken && overlaps(p, cell)) { cell.taken = true; events.push("cell"); }
    if (level.spikes.some((s) => overlaps(p, s)) || p.y > ROWS * TILE) events.push("hurt");
    if (overlaps(p, level.goal)) events.push("goal");
    return events;
  }

  const Engine = { TILE, ROWS, LEVELS, createLevel, createPlayer, step };
  if (typeof module !== "undefined") module.exports = Engine;
  else root.Engine = Engine;
})(this);
