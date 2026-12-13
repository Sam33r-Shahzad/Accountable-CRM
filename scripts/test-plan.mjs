import path from "node:path";

export const READY = "All test servers are up.";

export const MAX_WORKERS = 64;

export const MAX_RUNS = 16;

export const TURNS = 2;

// The made-up OpenRouter key each worker's backend gets, which only its stand-in model takes.
export const STAND_IN_KEY = "stand-in-key";

const WORKERS_PER_CORE = 0.6;
const GB_PER_WORKER = 1;
const GB_SET_ASIDE = 4;

const FIRST_PORT = 20000;
const PORTS_PER_WORKER = 5;

const FIRST_WORKER_PORT = FIRST_PORT + 1 + MAX_RUNS;
const FIRST_TURN_PORT = FIRST_WORKER_PORT + MAX_RUNS * MAX_WORKERS * PORTS_PER_WORKER;

export const RUN_PORTS = {
  speedTurn: FIRST_PORT,
  slots: Array.from({ length: MAX_RUNS }, (_, slot) => FIRST_PORT + 1 + slot),
  turns: Array.from({ length: TURNS }, (_, turn) => FIRST_TURN_PORT + turn),
};

export function chooseWorkers({ cores, memoryGb, requested, otherRuns = 0 }) {
  if (requested) {
    const count = Number(requested);
    if (!Number.isInteger(count) || count < 1 || count > MAX_WORKERS) {
      throw new Error(`ACCOUNTABLE_TEST_WORKERS must be a whole number from 1 to ${MAX_WORKERS}, not "${requested}".`);
    }
    return count;
  }
  const byCores = Math.floor(cores * WORKERS_PER_CORE);
  const byMemory = Math.floor((memoryGb - GB_SET_ASIDE) / GB_PER_WORKER);
  const forTheMachine = Math.min(byCores, byMemory, MAX_WORKERS);
  return Math.max(1, Math.floor(forTheMachine / (otherRuns + 1)));
}

function portsFor(slot, worker) {
  const first = FIRST_WORKER_PORT + (slot * MAX_WORKERS + worker) * PORTS_PER_WORKER;
  return { webPort: first, apiPort: first + 1, copyWebPort: first + 2, copyApiPort: first + 3, modelPort: first + 4 };
}

export function stackFor({ slot, worker, database }) {
  return {
    ...portsFor(slot, worker),
    database: path.join(path.dirname(database), `worker-${worker}`, path.basename(database)),
  };
}

export function workerPorts(slot, workers) {
  return Array.from({ length: workers }, (_, worker) => Object.values(portsFor(slot, worker))).flat();
}
