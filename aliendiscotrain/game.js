const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const followersEl = document.getElementById('followers');
const timeEl = document.getElementById('time');
const statusEl = document.getElementById('status');
const startButton = document.getElementById('startButton');

const state = {
  width: canvas.width,
  height: canvas.height,
  running: true,
  won: false,
  lost: false,
  timeLeft: 60,
  distance: 0,
  spawnAccumulator: 0,
  stars: [],
  pickups: [],
  obstacles: [],
  pointerDown: false,
  targetX: canvas.width / 2,
  player: null,
  lastTime: performance.now(),
};

function resetState() {
  state.running = true;
  state.won = false;
  state.lost = false;
  state.timeLeft = 60;
  state.distance = 0;
  state.spawnAccumulator = 0;
  state.pickups = [];
  state.obstacles = [];
  state.targetX = canvas.width / 2;
  state.player = {
    x: canvas.width / 2,
    y: canvas.height * 0.78,
    radius: 18,
    speed: 360,
    trail: 1,
    wobble: 0,
    invulnerable: 0,
  };

  state.stars = Array.from({ length: 90 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    size: Math.random() * 2 + 1,
    speed: Math.random() * 60 + 20,
  }));

  for (let i = 0; i < 12; i += 1) {
    spawnEntity(true);
  }
  syncHud();
}

function syncHud() {
  followersEl.textContent = state.player.trail;
  timeEl.textContent = state.timeLeft.toFixed(1);
  if (state.won) {
    statusEl.textContent = 'Du vann';
  } else if (state.lost) {
    statusEl.textContent = 'Game over';
  } else if (state.player.invulnerable > 0) {
    statusEl.textContent = 'Aj. Förlorade en alien';
  } else {
    statusEl.textContent = 'Samla tåget';
  }
}

function spawnEntity(initial = false) {
  const topOffset = initial ? Math.random() * canvas.height : -120 - Math.random() * 220;
  const lane = 56 + Math.random() * (canvas.width - 112);
  const roll = Math.random();

  if (roll < 0.56) {
    state.pickups.push({
      x: lane,
      y: topOffset,
      radius: 14,
      bob: Math.random() * Math.PI * 2,
      speed: 250 + Math.random() * 70,
    });
    return;
  }

  const wide = roll > 0.88;
  state.obstacles.push({
    x: lane,
    y: topOffset,
    w: wide ? 92 : 62,
    h: wide ? 20 : 28,
    speed: 270 + Math.random() * 90,
    phase: Math.random() * Math.PI * 2,
    drift: Math.random() * 80 - 40,
    hue: wide ? '#ff9a5c' : '#ff5ca8',
  });
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function setPointer(clientX) {
  const rect = canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * canvas.width;
  state.targetX = clamp(x, 34, canvas.width - 34);
}

canvas.addEventListener('pointerdown', (event) => {
  state.pointerDown = true;
  setPointer(event.clientX);
});

canvas.addEventListener('pointermove', (event) => {
  if (!state.pointerDown) return;
  setPointer(event.clientX);
});

window.addEventListener('pointerup', () => {
  state.pointerDown = false;
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') {
    state.targetX -= 64;
  }
  if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') {
    state.targetX += 64;
  }
  if (event.key === ' ' && (state.won || state.lost)) {
    resetState();
  }
  state.targetX = clamp(state.targetX, 34, canvas.width - 34);
});

startButton.addEventListener('click', () => {
  resetState();
});

function update(dt) {
  if (!state.running) return;

  state.timeLeft = Math.max(0, state.timeLeft - dt);
  state.distance += dt * 260;
  state.spawnAccumulator += dt * 260;

  const player = state.player;
  player.wobble += dt * 8;
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  const dx = state.targetX - player.x;
  const step = Math.sign(dx) * Math.min(Math.abs(dx), player.speed * dt);
  player.x = clamp(player.x + step, 34, canvas.width - 34);

  while (state.spawnAccumulator > 130) {
    state.spawnAccumulator -= 130;
    spawnEntity();
  }

  for (const star of state.stars) {
    star.y += star.speed * dt;
    if (star.y > canvas.height) {
      star.y = -8;
      star.x = Math.random() * canvas.width;
    }
  }

  for (const pickup of state.pickups) {
    pickup.y += pickup.speed * dt;
    pickup.bob += dt * 5;
  }

  for (const obstacle of state.obstacles) {
    obstacle.y += obstacle.speed * dt;
    obstacle.phase += dt * 2;
    obstacle.x += Math.sin(obstacle.phase) * obstacle.drift * dt;
    obstacle.x = clamp(obstacle.x, obstacle.w / 2 + 12, canvas.width - obstacle.w / 2 - 12);
  }

  state.pickups = state.pickups.filter((pickup) => {
    if (pickup.y > canvas.height + 40) return false;
    const hit = Math.hypot(pickup.x - player.x, pickup.y - player.y) < pickup.radius + player.radius;
    if (!hit) return true;
    player.trail += 1;
    syncHud();
    if (player.trail >= 10) {
      state.won = true;
      state.running = false;
      syncHud();
    }
    return false;
  });

  state.obstacles = state.obstacles.filter((obstacle) => {
    if (obstacle.y > canvas.height + 60) return false;
    const hitX = Math.abs(player.x - obstacle.x) < obstacle.w / 2 + player.radius - 4;
    const hitY = Math.abs(player.y - obstacle.y) < obstacle.h / 2 + player.radius - 4;
    if (!(hitX && hitY) || player.invulnerable > 0) return true;
    if (player.trail > 1) {
      player.trail -= 1;
      player.invulnerable = 1.2;
      syncHud();
      return false;
    }
    state.lost = true;
    state.running = false;
    syncHud();
    return true;
  });

  if (state.timeLeft <= 0 && !state.won) {
    state.lost = true;
    state.running = false;
    syncHud();
  }
}

function drawBackground() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#160f2d');
  gradient.addColorStop(0.45, '#10233f');
  gradient.addColorStop(1, '#08111c');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (const star of state.stars) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }

  ctx.save();
  ctx.strokeStyle = 'rgba(138, 245, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 18]);
  const offset = (state.distance * 0.6) % 28;
  for (let x = 74; x < canvas.width; x += 68) {
    ctx.beginPath();
    ctx.moveTo(x, -30 + offset);
    ctx.lineTo(x, canvas.height + 30);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAlien(x, y, hue, scale = 1, eyeOffset = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = hue;
  ctx.beginPath();
  ctx.ellipse(0, 2, 18, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(-6, -4, 5, 0, Math.PI * 2);
  ctx.arc(6, -4, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#09111f';
  ctx.beginPath();
  ctx.arc(-6 + eyeOffset, -4, 2.5, 0, Math.PI * 2);
  ctx.arc(6 + eyeOffset, -4, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = hue;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-8, -18);
  ctx.lineTo(-12, -28);
  ctx.moveTo(8, -18);
  ctx.lineTo(12, -28);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.arc(-6, 10, 5, 0, Math.PI * 2);
  ctx.arc(6, 10, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayerTrain() {
  const player = state.player;
  const pulse = Math.sin(player.wobble) * 4;

  for (let i = player.trail - 1; i >= 1; i -= 1) {
    const waggle = Math.sin(player.wobble * 0.8 - i * 0.7) * 14;
    drawAlien(
      player.x + waggle,
      player.y + i * 38,
      i % 2 === 0 ? '#8af5ff' : '#ff7ad9',
      0.88,
      Math.sin(player.wobble + i) * 1.5,
    );
  }

  if (player.invulnerable > 0) {
    ctx.save();
    ctx.globalAlpha = 0.45 + Math.sin(player.wobble * 18) * 0.2;
  }

  drawAlien(player.x, player.y + pulse, '#9cff8d', 1, Math.sin(player.wobble) * 1.5);

  if (player.invulnerable > 0) {
    ctx.restore();
  }
}

function drawPickups() {
  for (const pickup of state.pickups) {
    const bob = Math.sin(pickup.bob) * 5;
    drawAlien(pickup.x, pickup.y + bob, '#ffd36d', 0.82, Math.sin(pickup.bob) * 1.5);
  }
}

function drawObstacles() {
  for (const obstacle of state.obstacles) {
    ctx.save();
    ctx.translate(obstacle.x, obstacle.y);
    ctx.fillStyle = obstacle.hue;
    ctx.shadowBlur = 18;
    ctx.shadowColor = obstacle.hue;
    ctx.beginPath();
    ctx.roundRect(-obstacle.w / 2, -obstacle.h / 2, obstacle.w, obstacle.h, 12);
    ctx.fill();
    ctx.restore();
  }
}

function drawOverlay() {
  if (state.running) return;

  ctx.save();
  ctx.fillStyle = 'rgba(5, 8, 16, 0.68)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eef7ff';
  ctx.font = '700 34px Inter, sans-serif';
  ctx.fillText(state.won ? 'Discotåget komplett' : 'Alien utslagen', canvas.width / 2, canvas.height / 2 - 28);
  ctx.font = '500 18px Inter, sans-serif';
  const subtitle = state.won
    ? `Du hann samla ${state.player.trail} aliens med ${state.timeLeft.toFixed(1)}s kvar.`
    : `Du slutade på ${state.player.trail} av 10 aliens.`;
  ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 8);
  ctx.fillStyle = '#8af5ff';
  ctx.fillText('Tryck på Starta om eller mellanslag', canvas.width / 2, canvas.height / 2 + 44);
  ctx.restore();
}

function render() {
  drawBackground();
  drawPickups();
  drawObstacles();
  drawPlayerTrain();
  drawOverlay();
}

function frame(now) {
  const dt = Math.min(0.033, (now - state.lastTime) / 1000);
  state.lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

resetState();
requestAnimationFrame((now) => {
  state.lastTime = now;
  frame(now);
});
