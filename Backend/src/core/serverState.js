const SERVER_STATES = {
  STARTING: "STARTING",
  RUNNING: "RUNNING",
  DEGRADED: "DEGRADED",
  DOWN: "DOWN",
};

let serverState = SERVER_STATES.STARTING;

function getServerState() {
  return serverState;
}

function setServerState(state) {
  console.log(`[SERVER] Estado cambiado: ${serverState} -> ${state}`);
  serverState = state;
}

module.exports = {
  SERVER_STATES,
  getServerState,
  setServerState,
};
