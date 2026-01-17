require("dotenv").config();

const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");
const OpenAI = require("openai");

const memory = require("./memory");

// 🧠 memória das conversas por cliente
const conversations = {};

// ⏳ atraso humano
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const client = new Client({
  authStrategy: new LocalAuth({
    clientId: "bot-session"
  }),

  webVersion: "2.2409.2",
  webVersionCache: {
    type: "local"
  },

  puppeteer: {
    headless: false,
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  }
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// ===== QR CODE =====
client.on("qr", (qr) => {
  console.log("📲 Escaneie o QR Code");
  qrcode.generate(qr, { small: true });
});

// ===== READY + FIX DO ERRO =====
client.on("ready", async () => {
  console.log("🤖 Bot online e pronto para atender");

  try {
    await client.pupPage.evaluate(() => {

      if (window.WWebJS && window.WWebJS.sendSeen) {
        window.WWebJS.sendSeen = async () => {};
      }

      if (window.Store && window.Store.Chat) {
        Object.values(window.Store.Chat.models).forEach(chat => {
          chat.markUnread = () => {};
          chat.markRead = () => {};
        });
      }

    });
  } catch (e) {
    console.log("⚠️ Fix aplicado");
  }
});

// ===== MENSAGENS (COM MEMÓRIA) =====
client.on("message_create", async (msg) => {
  try {
    if (msg.fromMe) return;
    if (msg.from.includes("@g.us")) return;
    if (!msg.body) return;

    const chatId = msg.from;

    console.log("📩 Mensagem recebida:", msg.body);

    // cria memória se não existir
    if (!conversations[chatId]) {
      conversations[chatId] = [];
    }

    // salva mensagem do cliente
    conversations[chatId].push({
      role: "user",
      content: msg.body
    });

    // limita histórico
    if (conversations[chatId].length > 20) {
      conversations[chatId].shift();
    }

    // monta contexto
    const messages = [
      { role: "system", content: memory },
      ...conversations[chatId]
    ];

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages
    });

    const botReply = completion.choices[0].message.content;

    // salva resposta do bot na memória
    conversations[chatId].push({
      role: "assistant",
      content: botReply
    });

    // atraso humano
    const delayTime =
      botReply.length > 600 ? 5000 :
      botReply.length > 300 ? 3000 :
      1200;

    await delay(delayTime);
    await client.sendMessage(chatId, botReply);

  } catch (err) {
    console.error("❌ Erro OpenAI:", err.message);
    try {
      await client.sendMessage(msg.from, "❌ Tive um erro ao responder, pode repetir?");
    } catch {}
  }
});

// ===== INICIA =====
client.initialize();
