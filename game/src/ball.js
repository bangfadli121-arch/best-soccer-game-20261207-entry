// Ball physics: free roll with friction, wall bounces, goal detection and
// a little "lift" so a hard shot visibly rises off the grass (shadow + scale).

import { PITCH, MATCH } from './config.js';

export class Ball {
  constructor() {
    this.reset(PITCH.width / 2, PITCH.height / 2);
    this.lift = 0;        // visual height above the grass, 0..1
    this.liftSpeed = 0;
    this.lastTouch = null; // team id that last touched the ball (for stats)
    this.spin = 0;
    this.blockCooldown = 0; // grace after a kick: nobody blocks it instantly
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.lift = 0;
    this.liftSpeed = 0;
    this.spin = 0;
  }

  kick(vx, vy, power, lift = 0) {
    const speed = Math.hypot(vx, vy) || 1;
    this.vx = (vx / speed) * power;
    this.vy = (vy / speed) * power;
    this.liftSpeed = lift;
    this.spin = (Math.random() - 0.5) * 14;
    this.blockCooldown = 0.35;
  }

  update(dt) {
    this.blockCooldown = Math.max(0, this.blockCooldown - dt);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Rolling friction: the ball slows down on the grass.
    const friction = Math.pow(0.42, dt);
    this.vx *= friction;
    this.vy *= friction;
    if (Math.hypot(this.vx, this.vy) < 6) { this.vx = 0; this.vy = 0; }
    // Lift arcs back down to the grass.
    if (this.lift > 0 || this.liftSpeed > 0) {
      this.lift += this.liftSpeed * dt;
      this.liftSpeed -= 3.2 * dt;
      if (this.lift <= 0) { this.lift = 0; this.liftSpeed = 0; }
    }
    this.spin += Math.hypot(this.vx, this.vy) * dt * 0.02;

    const r = MATCH.ballRadius;
    const top = PITCH.margin;
    const bottom = PITCH.margin + PITCH.height;
    const left = PITCH.margin;
    const right = PITCH.margin + PITCH.width;
    // Top and bottom touchlines: the ball bounces back into play.
    if (this.y < top + r) { this.y = top + r; this.vy = Math.abs(this.vy) * 0.72; }
    if (this.y > bottom - r) { this.y = bottom - r; this.vy = -Math.abs(this.vy) * 0.72; }
    // Goal lines: inside the goal mouth the ball goes in; elsewhere it bounces.
    const goalTop = PITCH.margin + (PITCH.height - PITCH.goalWidth) / 2;
    const goalBottom = goalTop + PITCH.goalWidth;
    const inMouth = this.y > goalTop && this.y < goalBottom;
    if (this.x < left + r && !inMouth) { this.x = left + r; this.vx = Math.abs(this.vx) * 0.72; }
    if (this.x > right - r && !inMouth) { this.x = right - r; this.vx = -Math.abs(this.vx) * 0.72; }
    // Past the line inside the mouth: a goal is checked by the match, not here.
    if (this.x < left - PITCH.goalDepth) this.x = left - PITCH.goalDepth;
    if (this.x > right + PITCH.goalDepth) this.x = right + PITCH.goalDepth;
  }

  // Which goal, if any, has the ball fully crossed? 'home' means the ball is
  // in the home (left) goal, i.e. the away team scored.
  crossedGoal() {
    const left = PITCH.margin;
    const right = PITCH.margin + PITCH.width;
    if (this.x <= left - 2) return 'home';
    if (this.x >= right + 2) return 'away';
    return null;
  }

  get speed() { return Math.hypot(this.vx, this.vy); }
}
