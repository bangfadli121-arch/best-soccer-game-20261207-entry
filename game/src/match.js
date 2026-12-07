// Match rules: phases (menu, kickoff, playing, goal, fulltime), the clock,
// goals, kickoff resets and the stats the full-time screen shows.

import { PITCH, MATCH, TEAMS } from './config.js';
import { Ball } from './ball.js';
import { buildSquads, aiTick, pickControlled } from './players.js';

export const PHASE = {
  MENU: 'menu',
  KICKOFF: 'kickoff',
  PLAYING: 'playing',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

export class Match {
  constructor() {
    this.ball = new Ball();
    this.squads = buildSquads(TEAMS.home, TEAMS.away);
    this.phase = PHASE.MENU;
    this.timeLeft = MATCH.durationSeconds;
    this.score = { home: 0, away: 0 };
    this.stats = {
      shots: { home: 0, away: 0 },
      possession: { home: 0, away: 0 }, // seconds, counted while playing
      goals: [],
    };
    this.phaseTimer = 0;
    this.lastGoal = null;       // { team, scorer, minute }
    this.kickoffTeam = 'home';
    this.controlled = null;
    this.carrier = null;
    this.crowdExcitement = 0;   // 0..1, drives the crowd's jump on a goal
    this.rngState = 1234567;
    this.onGoalCallback = null;
    this.onWhistleCallback = null;
    this.resetPositions('home');
  }

  // Small deterministic PRNG so AI decisions stay stable in tests.
  rng() {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  get clockSeconds() { return Math.max(0, Math.ceil(this.timeLeft)); }

  get clockText() {
    const s = this.clockSeconds;
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  get leader() {
    if (this.score.home > this.score.away) return 'home';
    if (this.score.away > this.score.home) return 'away';
    return null;
  }

  get winnerName() {
    const l = this.leader;
    if (!l) return 'DRAW — HONOURS EVEN';
    return `${TEAMS[l].name} WIN${l === 'home' ? 'S' : 'S'} THE RIMBA CUP`;
  }

  resetPositions(kickoffTeam) {
    this.kickoffTeam = kickoffTeam;
    for (const side of ['home', 'away']) {
      for (const p of this.squads[side]) p.placeForKickoff(kickoffTeam);
    }
    this.ball.reset(PITCH.width / 2 + PITCH.margin, PITCH.height / 2 + PITCH.margin);
    this.carrier = null;
    this.controlled = null;
  }

  startMatch(quick = false) {
    this.score = { home: 0, away: 0 };
    this.stats = { shots: { home: 0, away: 0 }, possession: { home: 0, away: 0 }, goals: [] };
    this.timeLeft = quick ? MATCH.quickSeconds : MATCH.durationSeconds;
    this.lastGoal = null;
    this.crowdExcitement = 0;
    this.beginKickoff('home');
  }

  beginKickoff(team) {
    this.resetPositions(team);
    this.phase = PHASE.KICKOFF;
    this.phaseTimer = MATCH.kickoffPauseSeconds;
    // The kickoff team's forward starts with the ball at the centre spot.
    const kicker = this.squads[team].find((p) => p.role === 'FWD');
    if (kicker) {
      kicker.x = PITCH.width / 2 + PITCH.margin - TEAMS[team].attackX * 26;
      kicker.y = PITCH.height / 2 + PITCH.margin;
      this.carrier = kicker;
      kicker.hasBall = true;
    }
    this.controlled = team === 'home' ? this.carrier : pickControlled(this.squads.home, this.ball);
  }

  onShot(player) {
    this.stats.shots[player.team.id]++;
  }

  // The human's pass target: the teammate best placed toward the attack.
  bestPassTarget(from) {
    const mates = this.squads[from.team.id].filter((m) => m !== from && m.role !== 'GK');
    if (mates.length === 0) return null;
    const dir = from.team.attackX;
    mates.sort((a, b) => (b.x * dir + b.y * 0.05) - (a.x * dir + a.y * 0.05));
    return mates[0];
  }

  humanShoot(power) {
    if (this.phase !== PHASE.PLAYING || this.carrier !== this.controlled || !this.controlled) return;
    const p = this.controlled;
    const goalX = p.team.attackX === 1 ? PITCH.margin + PITCH.width : PITCH.margin;
    const goalY = PITCH.margin + PITCH.height / 2;
    const aimY = goalY + (this.rng() - 0.5) * 40;
    if (p.shoot(this.ball, goalX, aimY, power)) this.onShot(p);
  }

  humanPass() {
    if (this.phase !== PHASE.PLAYING || this.carrier !== this.controlled || !this.controlled) return;
    const target = this.bestPassTarget(this.controlled);
    if (target && this.controlled.pass(this.ball, target)) this.onShot(this.controlled);
  }

  humanShootAt(x, y) {
    if (this.phase !== PHASE.PLAYING || this.carrier !== this.controlled || !this.controlled) return;
    const p = this.controlled;
    if (p.shoot(this.ball, x, y, MATCH.maxShotPower * 0.9)) this.onShot(p);
  }

  update(dt, input) {
    this.crowdExcitement = Math.max(0, this.crowdExcitement - dt * 0.25);

    if (this.phase === PHASE.MENU) return;

    if (this.phase === PHASE.KICKOFF) {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = PHASE.PLAYING;
        if (this.onWhistleCallback) this.onWhistleCallback('kickoff');
      }
      return;
    }

    if (this.phase === PHASE.GOAL) {
      this.phaseTimer -= dt;
      this.ball.update(dt * 0.15); // the ball trickles on during the celebration
      if (this.phaseTimer <= 0) {
        this.beginKickoff(this.lastGoal.team === 'home' ? 'away' : 'home');
      }
      return;
    }

    if (this.phase === PHASE.FULLTIME) return;

    // PLAYING
    this.timeLeft -= dt;
    if (this.carrier) this.stats.possession[this.carrier.team.id] += dt;

    this.updatePossession(dt);
    this.updatePlayers(dt, input);
    this.ball.update(dt);
    this.tryShotBlocks();

    // The ball sticks to its carrier's feet while dribbling.
    if (this.carrier && this.ball.speed < 40) {
      const c = this.carrier;
      const ahead = 20;
      this.ball.x = c.x + c.faceX * ahead;
      this.ball.y = c.y + c.faceY * ahead;
      this.ball.vx = 0;
      this.ball.vy = 0;
    }

    const crossed = this.ball.crossedGoal();
    if (crossed) this.registerGoal(crossed);

    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.phase = PHASE.FULLTIME;
      this.phaseTimer = 0;
      if (this.onWhistleCallback) this.onWhistleCallback('fulltime');
    }
  }

  // Who holds the ball right now? A loose ball is won by the nearest player.
  updatePossession(dt) {
    const r = MATCH.playerRadius + MATCH.ballRadius + 6;
    if (this.carrier) {
      const c = this.carrier;
      const d = Math.hypot(c.x - this.ball.x, c.y - this.ball.y);
      if (d > r + 26 || this.ball.speed > 60) {
        c.hasBall = false;
        this.carrier = null;
      }
      return;
    }
    if (this.ball.speed > 130) return; // a travelling pass/shot cannot be trapped
    let best = null;
    let bestD = Infinity;
    for (const side of ['home', 'away']) {
      for (const p of this.squads[side]) {
        const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
        if (d < bestD) { bestD = d; best = p; }
      }
    }
    if (best && bestD < r) {
      this.carrier = best;
      best.hasBall = true;
      this.ball.lastTouch = best.team.id;
      // The human takes over the nearest red outfielder when we win the ball.
      if (best.team.id === 'home' && best.role !== 'GK') this.controlled = best;
    }
  }

  updatePlayers(dt, input) {
    const ctx = {
      ball: this.ball,
      carrier: this.carrier,
      squads: this.squads,
      match: this,
      rng: () => this.rng(),
    };
    // Re-pick the controlled player when the ball changes hands to red.
    if (this.carrier && this.carrier.team.id === 'home' && this.carrier.role !== 'GK') {
      this.controlled = this.carrier;
    }
    for (const side of ['home', 'away']) {
      for (const p of this.squads[side]) {
        if (p === this.controlled && side === 'home') {
          const mv = input.moveVector();
          if (mv.x !== 0 || mv.y !== 0) {
            p.steer(p.x + mv.x * 100, p.y + mv.y * 100, dt, input.sprint);
          } else {
            p.idle(dt);
          }
        } else {
          ctx.carrier = this.carrier;
          aiTick(p, ctx, dt);
        }
        p.integrate(dt);
      }
    }
    // Keep players from standing on top of each other.
    const all = [...this.squads.home, ...this.squads.away];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = MATCH.playerRadius * 2 - 2;
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
  }

  // A hard shot is blocked by the first body in its way: goalkeepers smother
  // central shots, so scorers must pick a corner. The kicker's own grace
  // period (ball.blockCooldown) stops a shot being blocked at their feet.
  tryShotBlocks() {
    const ball = this.ball;
    if (ball.speed < 200 || ball.blockCooldown > 0) return;
    const all = [...this.squads.home, ...this.squads.away];
    for (const p of all) {
      const radius = p.role === 'GK' ? 30 : 22;
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        const vn = ball.vx * nx + ball.vy * ny;
        if (vn < 0) {
          ball.vx -= 2 * vn * nx;
          ball.vy -= 2 * vn * ny;
          ball.vx *= 0.5;
          ball.vy *= 0.5;
          ball.vy += (this.rng() - 0.5) * 120;
          ball.liftSpeed = 0.4;
          ball.blockCooldown = 0.3;
        }
        return;
      }
    }
  }

  registerGoal(concededGoal) {
    // concededGoal is the goal the ball entered: 'home' goal = away scores.
    const scoringTeam = concededGoal === 'home' ? 'away' : 'home';
    this.score[scoringTeam]++;
    const scorer = this.carrier || this.squads[scoringTeam].find((p) => p.role === 'FWD');
    this.lastGoal = {
      team: scoringTeam,
      scorer: scorer ? `#${scorer.number} ${TEAMS[scoringTeam].name}` : TEAMS[scoringTeam].name,
      minute: this.clockText,
    };
    this.stats.goals.push({ team: scoringTeam, clock: this.clockText });
    this.crowdExcitement = 1;
    this.phase = PHASE.GOAL;
    this.phaseTimer = MATCH.goalPauseSeconds;
    this.carrier = null;
    if (this.onGoalCallback) this.onGoalCallback(this.lastGoal);
  }
}
