const dgram = require("node:dgram");
const config = require("./config");

let port = process.argv[2] ? parseInt(process.argv[2]) : 5556;
let currentCoordinatorPort = Math.max(...config.ports);
let attempts = 3;
let isElection = false;
let attemptTimer = null;
let electionTimer = null;

const server = dgram.createSocket("udp4");

function getCurrentTime() {
  return new Date().toLocaleTimeString();
}

function toJsonMessage(obj) {
  return Buffer.from(JSON.stringify(obj));
}

function broadcast(message, ports = config.ports) {
  for (const p of ports) {
    server.send(message, p);
  }
}

function becomeCoordinator() {
  currentCoordinatorPort = port;

  const message = {
    command: "coordinator",
    source: "time-server",
    port: currentCoordinatorPort,
  };

  broadcast(toJsonMessage(message), [...config.ports, config.mediatorPort]);
}

function startElection() {
  console.log(`Начинаю голосование...`);

  isElection = true;

  const ports = config.ports.filter((p) => p > port);

  const message = {
    command: "election",
    source: "time-server",
    port: port,
  };

  broadcast(toJsonMessage(message), ports);

  electionTimer = setTimeout(() => {
    console.log(`Никто не ответил, становлюсь координатором...`);
    becomeCoordinator();
  }, 3000);
}

setInterval(() => {
  if (isElection) return;
  if (port === currentCoordinatorPort) return;

  const message = {
    command: "coordinator-health",
    source: "time-server",
  };

  console.log(`Опрос координатора (${currentCoordinatorPort})...`);

  server.send(toJsonMessage(message), currentCoordinatorPort);

  attemptTimer = setTimeout(() => {
    attempts--;

    console.log(
      `Координатор не ответил. Количество оставшихся попыток: ${attempts}`
    );

    if (attempts === 0) startElection();
  }, 3000);
}, 5000);

server.on("message", (data) => {
  const body = JSON.parse(data.toString());

  switch (body.command) {
    case "get-time":
      const response = {
        command: "return-time",
        data: getCurrentTime(),
        source: "time-server",
      };

      server.send(
        toJsonMessage(response),
        config.mediatorPort,
        config.localhost
      );

      break;

    case "coordinator":
      currentCoordinatorPort = body.port;

      console.log(
        `Координатором стал сервер с портом ${currentCoordinatorPort}`
      );

      attempts = 3;

      isElection = false;

      break;

    case "coordinator-health":
      const message = {
        command: "coordinator-is-alive",
        source: "time-server",
      };

      broadcast(toJsonMessage(message));

      break;

    case "coordinator-is-alive":
      if (currentCoordinatorPort === port) return;

      clearTimeout(attemptTimer);

      console.log(`Координатор ${currentCoordinatorPort} жив`);

      break;

    case "election":
      if (port > body.port) {
        const message = {
          command: "alive",
          port: port,
          source: "time-server",
        };

        server.send(toJsonMessage(message), body.port);
      }

      break;

    case "alive":
      clearTimeout(electionTimer);

      break;
  }
});

server.on("listening", () => {
  console.log(`Запущен сервер времени на порту ${port}`);

  if (port === Math.max(...config.ports)) becomeCoordinator();
});

server.bind(port);
