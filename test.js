const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");

const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: { headless: false }
});

client.on("qr", qr => {
  console.log("Escaneie este QR Code:");
  qrcode.generate(qr, { small: true });
});

client.on("ready", () => {
  console.log("Client is ready!");
});

client.on("message_create", msg => {
  console.log("Nova mensagem:", msg.body);
  if (!msg.fromMe) {
    client.sendMessage(msg.from, "Bot ativo! Recebi sua mensagem.");
  }
});

client.initialize();
