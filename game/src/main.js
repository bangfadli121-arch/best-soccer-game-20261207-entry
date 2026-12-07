// Boot, game loop and input: keyboard + mouse, the menu/full-time keys,
// and the ?scene= / ?quick= hooks the maker uses for screenshots and tests.

import { Match, PHASE } from './match.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';
import { MATCH, PITCH } from './config.js';

const canvas = document.getElementById('game');
const match = new Match();
const renderer = new Renderer(canvas);
const sounds = new SoundBank();

const params = new URLSearchParams(window.location.search);
const quick = params.get('quick') === '1';

// Input state: held keys plus the mouse position in pitch coordinates.
const keys = new Set();
let mouseX = 0;
let mouseY = 0;
let mouseInCanvas = false;

function pitchPoint(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = 1280 / rect.width;
  const scaleY = 720 / rect.height;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
}

const input = {
  moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len };
  },
  get sprint() {
    return keys.has('ShiftLeft') || keys.has('ShiftRight');
  },
};

function startMatch() {
  sounds.ensure();
  match.startMatch(quick);
  sounds.whistle(1);
}

function kickoffFromMenu() {
  if (match.phase === PHASE.MENU) startMatch();
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  sounds.ensure();
  if (e.code === 'Enter' || e.code === 'Space') kickoffFromMenu();
  if (e.code === 'KeyM') sounds.toggleMute();
  if (e.code === 'KeyR' && match.phase === PHASE.FULLTIME) startMatch();
  if (e.code === 'Space' && match.phase === PHASE.PLAYING) {
    match.humanShoot(MATCH.maxShotPower * 0.92);
    sounds.kick(0.9);
  }
  if (e.code === 'KeyX' && match.phase === PHASE.PLAYING) {
    match.humanPass();
    sounds.kick(0.55);
  }
});

window.addEventListener('keyup', (e) => keys.delete(e.code));

canvas.addEventListener('mousemove', (e) => {
  const p = pitchPoint(e.clientX, e.clientY);
  mouseX = p.x;
  mouseY = p.y;
  mouseInCanvas = true;
});

canvas.addEventListener('mousedown', (e) => {
  sounds.ensure();
  if (match.phase === PHASE.MENU) { startMatch(); return; }
  if (match.phase !== PHASE.PLAYING) return;
  const p = pitchPoint(e.clientX, e.clientY);
  // Click shoots toward the cursor; a click near a teammate passes instead.
  const controlled = match.controlled;
  if (!controlled || match.carrier !== controlled) return;
  const target = match.bestPassTarget(controlled);
  const toTarget = target ? Math.hypot(target.x - p.x, target.y - p.y) : Infinity;
  if (toTarget < 46) {
    match.humanPass();
  } else {
    match.humanShootAt(p.x, p.y);
  }
  sounds.kick(0.9);
});

// Sounds for match events.
match.onGoalCallback = () => { sounds.cheer(); sounds.whistle(2); };
match.onWhistleCallback = (kind) => {
  if (kind === 'fulltime') sounds.whistle(3);
};

// --- Screenshot / test scenes ---------------------------------------------
// ?scene=kickoff|action|goal|fulltime drops the match straight into a
// readable state so the maker can photograph it. These are presentation
// shortcuts only; normal play always starts from the menu.
function applyScene(scene) {
  if (scene === 'kickoff') {
    match.startMatch(quick);
    match.phase = PHASE.PLAYING;
    match.timeLeft = MATCH.durationSeconds;
  } else if (scene === 'action') {
    match.startMatch(quick);
    match.phase = PHASE.PLAYING;
    match.timeLeft = 74;
    // Put the ball at the feet of a red forward near the blue box, with the
    // defence closing in: a shot on goal is one Space away.
    const fwd = match.squads.home.find((p) => p.role === 'FWD');
    match.ball.reset(PITCH.margin + PITCH.width - 260, PITCH.margin + PITCH.height / 2 - 40);
    match.carrier = fwd;
    fwd.hasBall = true;
    fwd.x = match.ball.x - 18;
    fwd.y = match.ball.y + 6;
    match.controlled = fwd;
    match.stats.shots.home = 3;
    match.stats.shots.away = 2;
    match.score = { home: 1, away: 0 };
  } else if (scene === 'goal') {
    match.startMatch(quick);
    match.score = { home: 2, away: 1 };
    match.phase = PHASE.GOAL;
    match.phaseTimer = MATCH.goalPauseSeconds;
    match.lastGoal = { team: 'home', scorer: '#4 MERAPI FC', minute: '01:12' };
    match.stats.goals.push({ team: 'home', clock: '00:48' });
    match.stats.goals.push({ team: 'away', clock: '01:02' });
    match.stats.goals.push({ team: 'home', clock: '01:12' });
    match.ball.reset(PITCH.margin + PITCH.width - 8, PITCH.margin + PITCH.height / 2);
    match.crowdExcitement = 1;
    match.timeLeft = 48;
  } else if (scene === 'fulltime') {
    match.startMatch(quick);
    match.score = { home: 3, away: 1 };
    match.stats.shots = { home: 9, away: 6 };
    match.stats.possession = { home: 74, away: 46 };
    match.stats.goals = [
      { team: 'home', clock: '00:48' },
      { team: 'away', clock: '01:02' },
      { team: 'home', clock: '01:12' },
      { team: 'home', clock: '01:41' },
    ];
    match.timeLeft = 0;
    match.phase = PHASE.FULLTIME;
  }
}

const scene = params.get('scene');
if (scene) applyScene(scene);

// Test hook: the playtest script reads state and drives the match through it.
window.__soccer = {
  match,
  get phase() { return match.phase; },
  get score() { return { ...match.score }; },
  get clock() { return match.clockText; },
  get timeLeft() { return match.timeLeft; },
  get carrier() { return match.carrier ? `${match.carrier.team.id}#${match.carrier.number}` : null; },
  get ball() { return { x: match.ball.x, y: match.ball.y, speed: match.ball.speed }; },
  start() { startMatch(); },
  shoot(power = MATCH.maxShotPower) { match.humanShoot(power); },
  pass() { match.humanPass(); },
  errors: [],
};

window.addEventListener('error', (e) => window.__soccer.errors.push(String(e.message)));

// --- Main loop --------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  match.update(dt, input);
  renderer.draw(match, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
