// All drawing: the striped pitch, goals, nets, players, the ball, the
// crowd, the scoreboard, banners and the menu / full-time screens.

import { PITCH, TEAMS } from './config.js';
import { PHASE } from './match.js';

const TAU = Math.PI * 2;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowd = [];
    // A fixed crowd of dots around the pitch, each with its own seat and hue.
    let seed = 987654321;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const palette = ['#f4d35e', '#ee964b', '#f95738', '#8ecae6', '#e0aaff', '#90be6d', '#ffffff'];
    for (let i = 0; i < 520; i++) {
      const side = Math.floor(rnd() * 4);
      let x = 0;
      let y = 0;
      if (side === 0) { x = rnd() * 1280; y = 6 + rnd() * 26; }
      else if (side === 1) { x = rnd() * 1280; y = 688 + rnd() * 26; }
      else if (side === 2) { x = 6 + rnd() * 26; y = rnd() * 720; }
      else { x = 1248 + rnd() * 26; y = rnd() * 720; }
      this.crowd.push({ x, y, color: palette[Math.floor(rnd() * palette.length)], phase: rnd() * TAU });
    }
  }

  // Fit the 1280x720 logical stage onto the canvas, letterboxed.
  fit() {
    const scale = Math.min(this.canvas.width / 1280, this.canvas.height / 720);
    this.ctx.setTransform(scale, 0, 0, scale, (this.canvas.width - 1280 * scale) / 2, (this.canvas.height - 720 * scale) / 2);
  }

  draw(match, time) {
    const ctx = this.ctx;
    this.fit();
    ctx.clearRect(0, 0, 1280, 720);
    this.drawStands(ctx, match, time);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    this.drawPlayers(ctx, match, time);
    this.drawBall(ctx, match);
    this.drawScoreboard(ctx, match);
    if (match.phase === PHASE.MENU) this.drawMenu(ctx, time);
    if (match.phase === PHASE.GOAL) this.drawGoalBanner(ctx, match, time);
    if (match.phase === PHASE.FULLTIME) this.drawFulltime(ctx, match, time);
    if (match.phase === PHASE.KICKOFF) this.drawKickoffHint(ctx, match);
  }

  drawStands(ctx, match, time) {
    // Dark stands with a dotted crowd that jumps when excitement is high.
    ctx.fillStyle = '#14261c';
    ctx.fillRect(0, 0, 1280, 720);
    const jump = match.crowdExcitement * 7;
    for (const fan of this.crowd) {
      const bob = Math.sin(time * 3 + fan.phase) * (1.5 + jump * 0.9);
      ctx.fillStyle = fan.color;
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - Math.abs(bob), 2.6, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Advertising boards around the pitch.
    ctx.fillStyle = '#0d1f16';
    ctx.fillRect(0, 34, 1280, 10);
    ctx.fillRect(0, 676, 1280, 10);
  }

  drawPitch(ctx) {
    const x0 = PITCH.margin;
    const y0 = PITCH.margin;
    const w = PITCH.width;
    const h = PITCH.height;
    // Mowed stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
      ctx.fillRect(x0 + (w / stripes) * i, y0, w / stripes + 1, h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x0, y0, w, h);
    // Halfway line and centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(x0 + w / 2, y0);
    ctx.lineTo(x0 + w / 2, y0 + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0 + w / 2, y0 + h / 2, PITCH.centreRadius, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0 + w / 2, y0 + h / 2, 4, 0, TAU);
    ctx.fill();
    // Penalty boxes, six-yard boxes and spots, both ends.
    for (const dir of [1, -1]) {
      const gx = dir === 1 ? x0 : x0 + w;
      const s = dir;
      ctx.strokeRect(Math.min(gx, gx + s * PITCH.boxWidth), y0 + (h - PITCH.boxHeight) / 2, PITCH.boxWidth, PITCH.boxHeight);
      ctx.strokeRect(Math.min(gx, gx + s * 62), y0 + (h - 150) / 2, 62, 150);
      ctx.beginPath();
      ctx.arc(gx + s * PITCH.spotDistance, y0 + h / 2, 4, 0, TAU);
      ctx.fill();
      // Corner arcs.
      const cx = dir === 1 ? x0 : x0 + w;
      for (const cy of [y0, y0 + h]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, TAU);
        ctx.stroke();
      }
    }
  }

  drawGoals(ctx) {
    const y0 = PITCH.margin;
    const goalTop = y0 + (PITCH.height - PITCH.goalWidth) / 2;
    for (const dir of [1, -1]) {
      const gx = dir === 1 ? PITCH.margin : PITCH.margin + PITCH.width;
      const nx = dir === 1 ? gx - PITCH.goalDepth : gx;
      // Net, drawn as a light mesh box behind the line.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(nx, goalTop, PITCH.goalDepth, PITCH.goalWidth);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(nx + (PITCH.goalDepth / 5) * i, goalTop);
        ctx.lineTo(nx + (PITCH.goalDepth / 5) * i, goalTop + PITCH.goalWidth);
        ctx.stroke();
      }
      for (let i = 1; i < 7; i++) {
        ctx.beginPath();
        ctx.moveTo(nx, goalTop + (PITCH.goalWidth / 7) * i);
        ctx.lineTo(nx + PITCH.goalDepth, goalTop + (PITCH.goalWidth / 7) * i);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 3, goalTop - 4, 6, 10);
      ctx.fillRect(gx - 3, goalTop + PITCH.goalWidth - 6, 6, 10);
      ctx.fillRect(gx - 3, goalTop - 4, 6, PITCH.goalWidth + 8);
    }
  }

  drawPlayers(ctx, match, time) {
    const all = [...match.squads.home, ...match.squads.away];
    // Shadows first, then bodies, so nobody is hidden by a shadow.
    for (const p of all) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + 12, 15, 5, 0, 0, TAU);
      ctx.fill();
    }
    for (const p of all) {
      const team = TEAMS[p.team.id];
      // Control ring + stamina bar under the human's player.
      if (match.controlled === p) {
        ctx.strokeStyle = '#ffe14d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 22 + Math.sin(time * 5) * 1.5, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(p.x - 20, p.y + 24, 40, 6);
        ctx.fillStyle = p.stamina > 30 ? '#7CFC00' : '#ff5a3c';
        ctx.fillRect(p.x - 19, p.y + 25, 38 * (p.stamina / 100), 4);
      }
      // Body: kit-coloured disc with a darker ring, skin-tone head, number.
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 15, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#f2c89b';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 3, 6.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = team.trim;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.number), p.x, p.y + 8);
      // Little boot direction tick so movement reads at a glance.
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.faceX * 19, p.y + p.faceY * 19);
      ctx.stroke();
    }
  }

  drawBall(ctx, match) {
    const b = match.ball;
    const r = 9 + b.lift * 4;
    // Shadow stays on the grass; the ball rises above it.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x + 2, b.y + 8, 10, 4, 0, 0, TAU);
    ctx.fill();
    const by = b.y - b.lift * 26;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, by, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Rotating pentagon patches so the ball reads at speed.
    ctx.fillStyle = '#222';
    ctx.save();
    ctx.translate(b.x, by);
    ctx.rotate(b.spin);
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 6.4, Math.sin(a) * 6.4, 1.8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawScoreboard(ctx, match) {
    const cx = 640;
    const w = 470;
    const h = 52;
    const x = cx - w / 2;
    const y = 8;
    ctx.fillStyle = 'rgba(8,20,14,0.88)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Home block.
    ctx.fillStyle = TEAMS.home.kit;
    ctx.beginPath();
    ctx.roundRect(x + 8, y + 8, 150, h - 16, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MERAPI', x + 18, y + h / 2 + 1);
    // Away block.
    ctx.fillStyle = TEAMS.away.kit;
    ctx.beginPath();
    ctx.roundRect(x + w - 158, y + 8, 150, h - 16, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'right';
    ctx.fillText('SAMUDRA', x + w - 18, y + h / 2 + 1);
    // Score and clock in the middle.
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${match.score.home}  -  ${match.score.away}`, cx, y + 19);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(match.phase === PHASE.FULLTIME ? 'FULL-TIME' : match.clockText, cx, y + 41);
    // Small "RIMBA CUP" tag under the board.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('RIMBA CUP  •  5-A-SIDE', cx, y + h + 14);
  }

  drawKickoffHint(ctx, match) {
    ctx.fillStyle = 'rgba(8,20,14,0.8)';
    ctx.beginPath();
    ctx.roundRect(440, 300, 400, 64, 12);
    ctx.fill();
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KICK-OFF!', 640, 322);
    ctx.fillStyle = '#fff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('WASD / arrows to move  •  Space shoot  •  X pass', 640, 348);
  }

  drawGoalBanner(ctx, match, time) {
    const g = match.lastGoal;
    if (!g) return;
    const team = TEAMS[g.team];
    const pop = 1 + Math.sin(Math.min(1, (2.6 - match.phaseTimer) * 4)) * 0.06;
    ctx.save();
    ctx.translate(640, 330);
    ctx.scale(pop, pop);
    ctx.fillStyle = 'rgba(8,20,14,0.88)';
    ctx.beginPath();
    ctx.roundRect(-300, -58, 600, 116, 16);
    ctx.fill();
    ctx.strokeStyle = team.kit;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = team.kit;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOOOL!', 0, -18);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${g.scorer}  •  ${match.score.home} - ${match.score.away}`, 0, 30);
    ctx.restore();
    // Confetti burst.
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * TAU + time * 0.4;
      const r = 60 + ((i * 37) % 260) + (2.6 - match.phaseTimer) * 90;
      const colors = ['#ffe14d', '#e53238', '#1f6fd6', '#7CFC00', '#ffffff'];
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(640 + Math.cos(a) * r, 330 + Math.sin(a) * r * 0.6, 6, 4);
    }
  }

  drawMenu(ctx, time) {
    ctx.fillStyle = 'rgba(6,16,11,0.72)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('RIMBA CUP', 640, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('MERAPI FC  vs  SAMUDRA FC', 640, 262);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('5-a-side football  •  2-minute match  •  first to lead at full-time takes the cup', 640, 306);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Move: WASD or arrow keys  •  Sprint: Shift (uses stamina)', 640, 380);
    ctx.fillText('Shoot: Space (or click toward the goal)  •  Pass: X', 640, 410);
    ctx.fillText('Mouse click shoots toward your cursor', 640, 440);
    const pulse = 0.65 + Math.sin(time * 4) * 0.35;
    ctx.fillStyle = `rgba(255,225,77,${pulse})`;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Press ENTER or CLICK to kick off', 640, 520);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('M mute  •  R restart after full-time', 640, 566);
  }

  drawFulltime(ctx, match, time) {
    ctx.fillStyle = 'rgba(6,16,11,0.78)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('FULL-TIME', 640, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(match.winnerName, 640, 216);
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText(`${TEAMS.home.short} ${match.score.home}  -  ${match.score.away} ${TEAMS.away.short}`, 640, 300);
    // Match stats.
    const totalPoss = Math.max(1, match.stats.possession.home + match.stats.possession.away);
    const homePoss = Math.round((match.stats.possession.home / totalPoss) * 100);
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(`Shots   ${match.stats.shots.home}  -  ${match.stats.shots.away}`, 640, 380);
    ctx.fillText(`Possession   ${homePoss}%  -  ${100 - homePoss}%`, 640, 414);
    ctx.fillText(`Goals   ${match.stats.goals.map((g) => `${TEAMS[g.team].short} ${g.clock}`).join('   ') || 'none'}`, 640, 448);
    const pulse = 0.65 + Math.sin(time * 4) * 0.35;
    ctx.fillStyle = `rgba(255,225,77,${pulse})`;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press R to play again', 640, 530);
  }
}
