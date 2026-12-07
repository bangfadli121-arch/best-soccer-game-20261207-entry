// RIMBA CUP — shared constants for the pitch, the teams and the match rules.
// All distances are in pitch units; the renderer scales the pitch to the canvas.

export const PITCH = {
  width: 1000,
  height: 640,
  margin: 46,          // grass apron around the touchlines, where the crowd sits
  goalDepth: 34,
  goalWidth: 170,
  centreRadius: 78,
  boxWidth: 150,
  boxHeight: 260,
  spotDistance: 105,  // penalty spot from the goal line
};

export const MATCH = {
  durationSeconds: 120,   // a full match lasts two minutes
  quickSeconds: 15,       // ?quick=1 shortens it for testing the ending
  goalPauseSeconds: 2.6,  // celebration freeze after a goal
  kickoffPauseSeconds: 1.0,
  maxShotPower: 980,
  passPower: 560,
  playerRadius: 15,
  ballRadius: 9,
  sprintDrain: 34,         // stamina per second while sprinting
  staminaRegen: 22,        // stamina per second while resting
};

export const TEAMS = {
  home: {
    id: 'home',
    name: 'MERAPI FC',
    short: 'MER',
    kit: '#e53238',        // red shirts
    trim: '#ffffff',
    attackX: 1,            // attacks the right-hand goal
  },
  away: {
    id: 'away',
    name: 'SAMUDRA FC',
    short: 'SAM',
    kit: '#1f6fd6',        // blue shirts
    trim: '#ffe14d',
    attackX: -1,           // attacks the left-hand goal
  },
};

// Starting formation: goalkeeper, two defenders, two forwards (5-a-side).
// x is measured from the team's own goal line, y from the top touchline.
export const FORMATION = [
  { role: 'GK',  x: 42,  y: 320 },
  { role: 'DEF', x: 215, y: 170 },
  { role: 'DEF', x: 215, y: 470 },
  { role: 'FWD', x: 380, y: 215 },
  { role: 'FWD', x: 380, y: 425 },
];
