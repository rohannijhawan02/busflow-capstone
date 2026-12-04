import { MathUtils } from 'three';

export const ETA_SCENARIOS = ['Boarding surge', 'Mixed traffic', 'Monsoon'];
export const ETA_RUN_SECONDS = 5.4;

const EXAMPLES = [
  { offPeak: [2.3, 1.4, 2.4], peak: [2.8, 3.2, 2.8] },
  { offPeak: [2.8, 0.7, 3.0], peak: [3.7, 1.1, 4.2] },
  { offPeak: [3.0, 0.9, 3.5], peak: [3.7, 1.5, 4.3] },
];

export function etaExample(scenario, peak) {
  const [runToB, dwellB, runToC] = EXAMPLES[scenario][peak ? 'peak' : 'offPeak'];
  return { runToB, dwellB, runToC };
}

function corridorPosition(minutes, runToB, dwellB, runToC) {
  if (minutes < runToB) return 0.5 * minutes / runToB;
  if (minutes < runToB + dwellB) return 0.5;
  return 0.5 + 0.5 * MathUtils.clamp((minutes - runToB - dwellB) / runToC, 0, 1);
}

// These example times explain the decomposition and have no field measurements.
export function sampleEtaExample(activeSeconds, { runToB, dwellB, runToC }) {
  if (activeSeconds >= ETA_RUN_SECONDS - 0.000001) {
    return { phase: 'arrived', actualProgress: 1, motionProgress: 1, forecastProgress: 1 };
  }
  const elapsed = MathUtils.clamp(activeSeconds / ETA_RUN_SECONDS, 0, 1);
  const minutes = (runToB + dwellB + runToC) * elapsed;
  const actualProgress = corridorPosition(minutes, runToB, dwellB, runToC);
  const motionProgress = corridorPosition(minutes, runToB, 0, runToC);
  const phase = activeSeconds < 0 ? 'setup'
    : minutes >= runToB && minutes < runToB + dwellB ? 'dwell' : 'run';
  return { phase, actualProgress, motionProgress, forecastProgress: actualProgress };
}
