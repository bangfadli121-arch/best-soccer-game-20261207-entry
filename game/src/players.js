// Players: movement, dribbling, passing, shooting and the simple AI that
// drives teammates, opponents and both goalkeepers.

import { PITCH, MATCH, FORMATION } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export class Player {
  constructor(team, index, formationSlot) {
    this.team = team;
    this.index = index;
    this.role = formationSlot.role;
    this.homeX = formationSlot.x;
    this.homeY = formationSlot.y;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.stamina = 100;
    this.sprinting = false;
    this.hasBall = false;
    this.controlled = false;   // the human drives this one
    this.kickCooldown = 0;
    this.number = index + 1;
    this.faceX = team.attackX;
    this.faceY = 0;
  }

  placeForKickoff(kickoffTeam) {
    // Mirror the formation to the team's half; the kickoff team's forwards
    // start close to the centre spot.
    const dir = this.team.attackX;
    const fx = dir === 1 ? this.homeX : PITCH.width - this.homeX;
    let fy = this.homeY;
    if (this.role === 'FWD' && this.team.id === kickoffTeam) {
      this.x = PITCH.width / 2 - dir * 34;
      this.y = PITCH.height / 2 + (this.index - 3) * 26;
    } else {
      this.x = fx;
      this.y = fy;
    }
    this.vx = 0; this.vy = 0; this.hasBall = false;
    this.faceX = dir; this.faceY = 0;
  }

  get baseSpeed() {
    return this.role === 'GK' ? 235 : this.role === 'FWD' ? 305 : 285;
  }

  get speed() {
    const sprintBonus = this.sprinting && this.stamina > 1 ? 1.38 : 1;
    return this.baseSpeed * sprintBonus;
  }

  // Move toward a target point, with acceleration so players feel weighty.
  steer(tx, ty, dt, sprint) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    this.sprinting = sprint && d > 12 && this.stamina > 1;
    if (d < 4) { this.vx *= 0.8; this.vy *= 0.8; return; }
    const want = this.speed;
    this.vx += ((dx / d) * want - this.vx) * Math.min(1, dt * 9);
    this.vy += ((dy / d) * want - this.vy) * Math.min(1, dt * 9);
    this.faceX = dx / d;
    this.faceY = dy / d;
    if (this.sprinting) this.stamina = Math.max(0, this.stamina - MATCH.sprintDrain * dt);
    else this.stamina = Math.min(100, this.stamina + MATCH.staminaRegen * dt);
  }

  idle(dt) {
    this.vx *= Math.pow(0.001, dt);
    this.vy *= Math.pow(0.001, dt);
    this.sprinting = false;
    this.stamina = Math.min(100, this.stamina + MATCH.staminaRegen * dt);
  }

  integrate(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const r = MATCH.playerRadius;
    const left = PITCH.margin + r;
    const right = PITCH.margin + PITCH.width - r;
    const top = PITCH.margin + r;
    const bottom = PITCH.margin + PITCH.height - r;
    this.x = clamp(this.x, left - PITCH.goalDepth, right + PITCH.goalDepth);
    this.y = clamp(this.y, top, bottom);
    // Keep players out of the goal nets' side walls, inside the mouth only.
    const goalTop = PITCH.margin + (PITCH.height - PITCH.goalWidth) / 2;
    const goalBottom = goalTop + PITCH.goalWidth;
    if (this.x < left && (this.y < goalTop || this.y > goalBottom)) this.x = left;
    if (this.x > right && (this.y < goalTop || this.y > goalBottom)) this.x = right;
    this.kickCooldown = Math.max(0, this.kickCooldown - dt);
  }

  canKick() { return this.kickCooldown <= 0; }

  shoot(ball, targetX, targetY, power) {
    if (!this.canKick()) return false;
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    ball.kick(dx, dy, power, power > 700 ? 1.15 : 0.35);
    ball.lastTouch = this.team.id;
    this.hasBall = false;
    this.kickCooldown = 0.45;
    return true;
  }

  pass(ball, mate) {
    if (!this.canKick() || !mate) return false;
    const lead = 0.22; // lead the receiver a little
    const tx = mate.x + mate.vx * lead;
    const ty = mate.y + mate.vy * lead;
    this.shoot(ball, tx, ty, MATCH.passPower);
    return true;
  }
}

// Build both squads: 5 players a side, numbers 1-5, kits from config.
export function buildSquads(homeTeam, awayTeam) {
  const squads = { home: [], away: [] };
  for (let i = 0; i < FORMATION.length; i++) {
    squads.home.push(new Player(homeTeam, i, FORMATION[i]));
    squads.away.push(new Player(awayTeam, i, FORMATION[i]));
  }
  return squads;
}

// --- AI --------------------------------------------------------------------

// Where a player should stand when their team does NOT have the ball.
function defensiveSpot(p, ball, match) {
  const dir = p.team.attackX;
  const ownGoalX = dir === 1 ? PITCH.margin : PITCH.margin + PITCH.width;
  if (p.role === 'GK') {
    // Shuffle along the goal line, tracking the ball's height.
    const goalY = PITCH.margin + PITCH.height / 2;
    const tx = ownGoalX + (dir === 1 ? 26 : -26);
    const ty = goalY + clamp(ball.y - goalY, -95, 95) * 0.55;
    return { x: tx, y: ty };
  }
  // Outfielders: drop between the ball and their own goal, marking space.
  const anchorX = p.homeX * (dir === 1 ? 1 : -1) + (dir === 1 ? 0 : PITCH.width);
  const ballPull = 0.45;
  return {
    x: anchorX * (1 - ballPull) + ball.x * ballPull,
    y: p.homeY * 0.55 + ball.y * 0.45,
  };
}

// Where a player should stand when their team HAS the ball (support runs).
function attackingSpot(p, ball) {
  const dir = p.team.attackX;
  if (p.role === 'GK') {
    const ownGoalX = dir === 1 ? PITCH.margin : PITCH.margin + PITCH.width;
    return { x: ownGoalX + (dir === 1 ? 60 : -60), y: PITCH.margin + PITCH.height / 2 };
  }
  // Spread out ahead of the ball, opening a passing lane.
  const push = dir * 130;
  return {
    x: clamp(ball.x + push + (p.index % 2 === 0 ? 60 : -40), PITCH.margin + 60, PITCH.margin + PITCH.width - 60),
    y: clamp(p.homeY * 0.7 + ball.y * 0.3, PITCH.margin + 50, PITCH.margin + PITCH.height - 50),
  };
}

// One AI tick for a single player. `carrier` is the player holding the ball
// (or null). `decide` callbacks let the match layer react to AI shots/passes.
export function aiTick(p, ctx, dt) {
  const { ball, carrier, squads, match, rng } = ctx;
  const myTeam = squads[p.team.id];
  const foes = squads[p.team.id === 'home' ? 'away' : 'home'];
  const iHaveIt = carrier === p;
  const weHaveIt = carrier && carrier.team.id === p.team.id;

  if (iHaveIt) {
    // Dribble toward the opponent goal; shoot when close, pass when pressed.
    const goalX = p.team.attackX === 1 ? PITCH.margin + PITCH.width : PITCH.margin;
    const goalY = PITCH.margin + PITCH.height / 2;
    const dGoal = dist(p.x, p.y, goalX, goalY);
    const nearestFoe = Math.min(...foes.map((f) => dist(f.x, f.y, p.x, p.y)));
    if (dGoal < 250 && p.canKick() && rng() < 0.55) {
      const aimY = goalY + (rng() - 0.5) * (PITCH.goalWidth - 46);
      p.shoot(ball, goalX, aimY, MATCH.maxShotPower * (0.82 + rng() * 0.18));
      match.onShot(p);
      return;
    }
    if (nearestFoe < 52 && p.canKick()) {
      // Pass to the teammate furthest upfield with the clearest lane.
      const mates = myTeam.filter((m) => m !== p && m.role !== 'GK');
      mates.sort((a, b) => (b.x * p.team.attackX) - (a.x * p.team.attackX));
      if (mates.length > 0 && p.pass(ball, mates[0])) { match.onShot(p); return; }
    }
    // Dribble: push upfield, steering around the nearest defender.
    const foe = foes.reduce((a, b) => (dist(a.x, a.y, p.x, p.y) < dist(b.x, b.y, p.x, p.y) ? a : b));
    const dodge = dist(foe.x, foe.y, p.x, p.y) < 70 ? (p.y < foe.y ? -1 : 1) : 0;
    p.steer(goalX, goalY + dodge * 130, dt, dGoal > 320);
    return;
  }

  if (weHaveIt) {
    const spot = attackingSpot(p, ball);
    p.steer(spot.x, spot.y, dt, false);
    return;
  }

  // We do not have the ball: the closest outfielder presses, the rest hold shape.
  if (p.role === 'GK') {
    const spot = defensiveSpot(p, ball, match);
    p.steer(spot.x, spot.y, dt, false);
    return;
  }
  const closest = myTeam
    .filter((m) => m.role !== 'GK')
    .reduce((a, b) => (dist(a.x, a.y, ball.x, ball.y) < dist(b.x, b.y, ball.x, ball.y) ? a : b));
  if (closest === p) {
    // Press the carrier, aiming a step ahead of the ball.
    const lead = 0.12;
    p.steer(ball.x + ball.vx * lead, ball.y + ball.vy * lead, dt, true);
  } else {
    const spot = defensiveSpot(p, ball, match);
    p.steer(spot.x, spot.y, dt, false);
  }
}

// Pick who the human controls: the outfielder closest to the ball.
export function pickControlled(squad, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of squad) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
