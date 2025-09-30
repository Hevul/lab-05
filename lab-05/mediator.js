const dgram = require("node:dgram");
const config = require("./config");

let port = process.argv[2] ? parseInt(process.argv[2]) : config.mediatorPort;
let currentCoordinatorPort = Math.max(...config.ports);

const mediator = dgram.createSocket("udp4");

mediator.on("message", (data) => {
  const body = JSON.parse(data.toString());

  switch (body.source) {
    case "client":
      handleClient(body);
      break;
    case "time-server":
      handleTimeServer(body);
      break;
  }
});

const handleClient = (body) => {
  switch (body.command) {
    case "get-time":
      const request = { command: "get-time", source: "mediator" };

      console.log(
        `Получен запрос от клиента. Он будет перенаправлен на сервер (${currentCoordinatorPort})`
      );

      mediator.send(
        Buffer.from(JSON.stringify(request)),
        currentCoordinatorPort
      );
      break;
  }
};

const handleTimeServer = (body) => {
  switch (body.command) {
    case "return-time":
      const time = body.data;

      mediator.send(Buffer.from(time), config.clientPort);
      break;
    case "coordinator":
      currentCoordinatorPort = body.port;

      console.log(`Координатором стал ${currentCoordinatorPort}`);

      break;
  }
};

mediator.on("listening", () => {
  console.log(`Запущен посредник на порту ${port}`);
});

mediator.bind(port);
