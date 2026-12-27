const canvas = document.getElementById('reactorCanvas');
const ctx = canvas.getContext('2d');
const resize = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; };
window.addEventListener('resize', resize);
resize();

let leftLaser = 2, rightLaser = 2, stab = 85, quota = 1, timeLeft = 60, ordersDone = 0;
const levels = [{ val: 1, name: 'LOW' }, { val: 2, name: 'MED' }, { val: 3, name: 'MAX' }];
let order = levels[1], holdTime = 0, state = 'PLAYING', disaster = null, dTimer = 0, drips = [], particles = [], shake = 0;

function setLaser(side, val) {
  if (state !== 'PLAYING') return;
  if (side === 'left') leftLaser = val; else rightLaser = val;
  ['low', 'med', 'max'].forEach((l, i) => {
    document.getElementById('L-' + l).className = 'ctrl-btn' + (leftLaser === i + 1 ? ' active-' + l : '');
    document.getElementById('R-' + l).className = 'ctrl-btn' + (rightLaser === i + 1 ? ' active-' + l : '');
  });
  document.getElementById('avgPowerBadge').textContent = 'AVG: ' + ['LOW', 'MED', 'MAX'][Math.round((leftLaser + rightLaser) / 2) - 1];
}

function boostStab(target) {
  if (state === 'PLAYING') stab = target === 20 ? 20 : Math.min(100, Math.max(stab, target));
}

function nextOrder() {
  const pool = levels.filter(l => l.val !== order.val);
  order = pool[Math.floor(Math.random() * pool.length)];
  holdTime = 0;
  document.getElementById('orderText').textContent = `Hold Lasers at ${order.name} for 3s`;
}

function triggerDisaster() {
  state = 'DISASTER'; dTimer = 0; drips = [];
  const avg = (leftLaser + rightLaser) / 2;
  disaster = avg >= 2.5 ? 'MELTDOWN' : avg <= 1.5 ? 'BLACKHOLE' : 'RADIATION';
  document.getElementById('coreStatusText').textContent = `WARNING: ${disaster}!`;
}

function showGameOver() {
  state = 'EXPLODED';
  const info = {
    MELTDOWN: ['MELTDOWN EXPLOSION', '#ef4444', 'Stabilization stayed LOW at MAX power. The core overheated and exploded!'],
    BLACKHOLE: ['BLACK HOLE COLLAPSE', '#38bdf8', 'Stabilization stayed LOW at LOW power. The core collapsed into a black hole and exploded!'],
    RADIATION: ['RADIATION SHOCKWAVE', '#4ade80', 'Stabilization stayed LOW at MED power. The core liquefied and exploded!']
  }[disaster];
  const t = document.getElementById('disasterTitle');
  t.textContent = info[0]; t.style.color = info[1];
  document.getElementById('disasterDesc').textContent = info[2];
  document.getElementById('gameOverOverlay').classList.add('show');
}

function resetGame() {
  leftLaser = rightLaser = 2; stab = 85; quota = 1; timeLeft = 60; ordersDone = 0;
  state = 'PLAYING'; disaster = null; dTimer = 0; drips = []; particles = []; shake = 0;
  document.getElementById('gameOverOverlay').classList.remove('show');
  document.getElementById('scoreText').textContent = 'ORDERS COMPLETED: 0';
  document.getElementById('quotaLabel').textContent = 'Quota 1 • Survive';
  setLaser('left', 2); nextOrder();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;

  if (state === 'PLAYING') {
    timeLeft -= dt;
    if (timeLeft <= 0) { quota++; timeLeft = 60; stab = Math.min(100, stab + 25); document.getElementById('quotaLabel').textContent = `Quota ${quota} • Survive`; }
    const s = Math.ceil(timeLeft);
    document.getElementById('timerDisplay').textContent = `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

    stab = Math.max(0, stab - (3.2 + (quota - 1) * 0.75) * dt);
    document.getElementById('stabFill').style.width = stab + '%';
    ['S-low', 'S-med', 'S-max'].forEach(id => document.getElementById(id).className = 'ctrl-btn');

    if (stab <= 22) { document.getElementById('S-low').className = 'ctrl-btn active-max'; document.getElementById('coreStatusText').textContent = 'ALERT: STABILIZATION LOW!'; }
    else if (stab <= 65) { document.getElementById('S-med').className = 'ctrl-btn active-med'; document.getElementById('coreStatusText').textContent = 'CORE STATUS: STABLE'; }
    else { document.getElementById('S-max').className = 'ctrl-btn active-max'; document.getElementById('coreStatusText').textContent = 'CORE STATUS: OPTIMAL'; }
    document.getElementById('stabLevelText').textContent = `${stab <= 22 ? 'LOW' : stab <= 65 ? 'MED' : 'MAX'} (${Math.round(stab)}%)`;

    if (leftLaser === order.val && rightLaser === order.val) {
      holdTime += dt;
      if (holdTime >= 3) { ordersDone++; stab = Math.min(100, stab + 18); document.getElementById('scoreText').textContent = `ORDERS COMPLETED: ${ordersDone}`; nextOrder(); }
    } else holdTime = Math.max(0, holdTime - dt * 0.5);

    document.getElementById('orderStatus').textContent = `${holdTime.toFixed(1)}s / 3.0s`;
    document.getElementById('orderFill').style.width = `${(holdTime / 3) * 100}%`;
    if (stab <= 15) triggerDisaster();
  } else if (state === 'DISASTER') {
    dTimer += dt; shake = Math.min(18, dTimer * 6);
    if (disaster === 'RADIATION' && Math.random() < 0.45) drips.push({ x: (Math.random() - 0.5) * 60, y: 25, vy: 70 + Math.random() * 80, r: 4 + Math.random() * 4 });
    drips.forEach(d => d.y += d.vy * dt);
    if (dTimer >= 3.2) {
      for (let i = 0; i < 90; i++) {
        const a = Math.random() * Math.PI * 2, sp = 100 + Math.random() * 420;
        particles.push({ x: canvas.width / 2, y: canvas.height / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 4 + Math.random() * 7, a: 1 });
      }
      showGameOver();
    }
  } else if (state === 'EXPLODED') {
    particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.a = Math.max(0, p.a - dt * 0.7); });
  }

  // Draw Scene
  const w = canvas.width, h = canvas.height, cx = w / 2, cy = h / 2;
  ctx.save();
  if (shake > 0 && state === 'DISASTER') ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  ctx.fillStyle = '#090d16'; ctx.fillRect(0, 0, w, h);

  // Pillars
  ctx.fillStyle = '#334155'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 3;
  ctx.fillRect(cx - 28, 0, 56, h * 0.28); ctx.strokeRect(cx - 28, 0, 56, h * 0.28);
  ctx.fillRect(cx - 28, h * 0.72, 56, h * 0.28); ctx.strokeRect(cx - 28, h * 0.72, 56, h * 0.28);

  // Lasers
  if (state !== 'EXPLODED') {
    [[w * 0.16, h * 0.78, leftLaser], [w * 0.84, h * 0.78, rightLaser]].forEach(([ox, oy, lvl]) => {
      const col = { 1: '#38bdf8', 2: '#4ade80', 3: '#f87171' }[lvl];
      ctx.save(); ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 18;
      ctx.lineWidth = lvl * 5 + Math.sin(now * 0.02) * 2;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(cx, cy); ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(ox, oy, 20, 0, Math.PI * 2); ctx.fill();
    });

    let r = 42 + Math.sin(now * 0.008) * 2 + (state === 'DISASTER' ? dTimer * 8 : 0);
    let col = '#38bdf8', glow = '#0284c7';
    if (state === 'DISASTER') {
      if (disaster === 'MELTDOWN') { col = '#ff2a2a'; glow = '#ef4444'; }
      if (disaster === 'BLACKHOLE') {
        col = '#000'; glow = '#3b82f6';
        for (let i = 1; i <= 3; i++) {
          ctx.save(); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.ellipse(cx, cy, r + i * 22, (r + i * 22) * 0.45, now * 0.003 * (i % 2 ? 1 : -1), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
      }
      if (disaster === 'RADIATION') {
        col = '#22c55e'; glow = '#4ade80'; ctx.fillStyle = '#4ade80';
        drips.forEach(d => { ctx.beginPath(); ctx.arc(cx + d.x, cy + d.y, d.r, 0, Math.PI * 2); ctx.fill(); });
      }
    }
    ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 35; ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    if (disaster === 'BLACKHOLE') { ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.restore();
  } else {
    const rgb = disaster === 'MELTDOWN' ? '239,68,68' : disaster === 'BLACKHOLE' ? '56,189,248' : '74,222,128';
    particles.forEach(p => { ctx.fillStyle = `rgba(${rgb},${p.a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); });
  }
  ctx.restore();
  requestAnimationFrame(loop);
}

nextOrder();
requestAnimationFrame(loop);
