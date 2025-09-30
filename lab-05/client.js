const dgram = require("dgram");
const config = require("./config");

const client = dgram.createSocket("udp4");

const message = Buffer.from(
  JSON.stringify({
    command: "get-time",
    source: "client",
  })
);

setInterval(() => {
  client.send(message, config.mediatorPort, config.address, (err) => {
    console.log(`Запрос времени...`);
  });
}, 5000);

client.on("message", (msg) => {
  console.log(`Время: ${msg.toString()}`);
});

client.bind(config.clientPort, () => {
  console.log(`Клиент запущен на порту ${config.clientPort}`);
});
