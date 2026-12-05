// The Survey Charter: six objectives that pull the ship further out, each paid
// once in credits when it completes. The Grand Survey — all three relics home —
// ends the run in victory.

import { CHARTER } from './config.js';

export function createMissions() {
  const done = new Set();

  function progressFor(id, counters) {
    if (id === 'survey10' || id === 'survey30') return counters.surveyed;
    if (id === 'haul300') return counters.mineralsSold;
    if (id === 'data200') return counters.dataSold;
    if (id === 'relics') return counters.relics;
    if (id === 'far') return Math.round(counters.farthest);
    if (id === 'salvage5') return counters.salvaged;
    if (id === 'skim3') return counters.skimmed;
    return 0;
  }

  function check(counters, ship, addLog, announce) {
    for (const goal of CHARTER) {
      if (done.has(goal.id)) continue;
      if (progressFor(goal.id, counters) >= goal.goal) {
        done.add(goal.id);
        ship.credits += goal.reward;
        counters.creditsEarned += goal.reward;
        addLog(`Charter complete: ${goal.label} (+${goal.reward} cr)`, 'mission');
        announce(`Charter complete: ${goal.label}`, 5);
      }
    }
  }

  function rows(counters) {
    return CHARTER.map((goal) => ({
      label: goal.label,
      reward: goal.reward,
      done: done.has(goal.id),
      progress: Math.min(progressFor(goal.id, counters), goal.goal),
      goal: goal.goal,
    }));
  }

  function grandSurveyComplete(counters) {
    return counters.relics >= 3;
  }

  return { check, rows, grandSurveyComplete, done };
}
