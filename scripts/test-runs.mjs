
import net from "node:net";

import { portIsFree } from "./setup.mjs";
import { RUN_PORTS } from "./test-plan.mjs";

const HOST = "127.0.0.1";

const IDLE = "idle";
const QUEUED = "queued";
const BUSY = "busy";
const SPEED = "speed";

const TURN = "turn";
const SPEED_TURN = "speed tests";

const ASK_TIMEOUT_MS = 5000;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function listen(port, say) {
  return new Promise((resolve, reject) => {
    const server = net.createServer((socket) => {
      socket.on("error", () => {});
      socket.end(say());
    });
    server.once("error", (error) => (error.code === "EADDRINUSE" ? resolve(null) : reject(error)));
    server.listen(port, HOST, () => resolve(server.unref()));
  });
}

function close(server) {
  return new Promise((resolve) => server.close(() => resolve()));
}

function ask(port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, HOST);
    let connected = false;
    let reply = "";
    socket.setEncoding("utf8");
    socket.setTimeout(ASK_TIMEOUT_MS, () => socket.destroy());
    socket.on("connect", () => (connected = true));
    socket.on("data", (chunk) => (reply += chunk));
    socket.on("error", () => {});
    socket.on("close", () => resolve(connected ? reply : null));
  });
}

async function allFree(ports) {
  return (await Promise.all(ports.map(portIsFree))).every(Boolean);
}

async function claimSlot(slotPorts, portsFor, say) {
  for (const [slot, port] of slotPorts.entries()) {
    const server = await listen(port, say);
    if (!server) continue;
    if (await allFree(portsFor(slot))) return { slot, server };
    await close(server);
  }
  throw new Error(
    `There are already ${slotPorts.length} test runs on this computer, or other programs are using their ports. Wait for one to finish and try again.`,
  );
}

function turnAt(port, name) {
  let strangerAnswered = false;
  return async function take() {
    const turn = await listen(port, () => name);
    if (turn) return turn;
    const holder = await ask(port);
    const stranger = holder !== null && holder !== name;
    if (stranger && strangerAnswered) {
      throw new Error(`Port ${port} is in use by another program, and the test runs need it to take turns.`);
    }
    strangerAnswered = stranger;
    return null;
  };
}

function readRun(reply, slot) {
  const [state, joined] = (reply ?? "").split(" ");
  return { slot, state, joined: Number(joined) };
}

function once(callback = () => {}) {
  let called = false;
  return () => {
    if (!called) callback();
    called = true;
  };
}

function onLastingChange(tell = () => {}) {
  let seen = null;
  let told = null;
  return (reason) => {
    const key = JSON.stringify(reason);
    if (key === seen && key !== told) {
      tell(reason);
      told = key;
    }
    seen = key;
  };
}

export async function joinTestRuns({ ports = RUN_PORTS, portsFor = () => [], pollMs = 250 } = {}) {
  let state = IDLE;
  let joinedQueue = null;
  const say = () => (state === QUEUED ? `${QUEUED} ${joinedQueue}` : state);
  const { slot, server } = await claimSlot(ports.slots, portsFor, say);

  const others = ports.slots.map((port, index) => ({ port, slot: index })).filter((other) => other.slot !== slot);
  const turns = ports.turns.map((port) => turnAt(port, TURN));
  const takeSpeedTurnPort = turnAt(ports.speedTurn, SPEED_TURN);
  let turn = null;

  const otherRuns = async () =>
    (await Promise.all(others.map((other) => ask(other.port)))).map((reply, index) =>
      readRun(reply, others[index].slot),
    );
  const otherBusyRuns = async () => (await otherRuns()).filter((run) => run.state === BUSY).length;
  const speedTestsGoFirst = async (runs) =>
    runs.some((run) => run.state === SPEED) || (await ask(ports.speedTurn)) === SPEED_TURN;
  const isAhead = (run) =>
    run.state === QUEUED && (run.joined < joinedQueue || (run.joined === joinedQueue && run.slot < slot));

  async function takeFreeTurn() {
    for (const take of turns) {
      const taken = await take();
      if (taken) return taken;
    }
    return null;
  }

  async function handBackTurn() {
    if (turn) await close(turn);
    turn = null;
  }

  async function tryToGo() {
    const runs = await otherRuns();
    if (await speedTestsGoFirst(runs)) return { waitingFor: "speed tests" };
    const ahead = runs.filter(isAhead).length;
    const freeTurns = turns.length - runs.filter((run) => run.state === BUSY).length;
    if (ahead >= freeTurns) return { waitingFor: "turn", ahead };
    turn = await takeFreeTurn();
    if (!turn) return { waitingFor: "turn", ahead };

    state = BUSY;
    if (!(await speedTestsGoFirst(await otherRuns()))) return null;
    state = QUEUED;
    await handBackTurn();
    return { waitingFor: "speed tests" };
  }

  async function takeTurn(onWait) {
    const tell = onLastingChange(onWait);
    joinedQueue = Date.now();
    state = QUEUED;
    for (;;) {
      const reason = await tryToGo();
      if (!reason) return;
      tell(reason);
      await pause(pollMs);
    }
  }

  async function takeSpeedTurn(onWait) {
    const waiting = once(onWait);
    state = SPEED;
    await handBackTurn();
    let speedTurn;
    while (!(speedTurn = await takeSpeedTurnPort())) {
      waiting();
      await pause(pollMs);
    }
    while ((await otherBusyRuns()) > 0) {
      waiting();
      await pause(pollMs);
    }
    return async () => {
      state = IDLE;
      await close(speedTurn);
    };
  }

  return {
    slot,
    otherBusyRuns,
    takeTurn,
    takeSpeedTurn,
    leave: async () => {
      await handBackTurn();
      await close(server);
    },
  };
}
