const express = require("express");
const cors = require("cors");

const app = express();

app.use(express.json());

// Configuração de CORS para permitir que o Vite (porta 5173) acesse o servidor (porta 3001)
app.use(
  cors({
    origin: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Garante o tratamento de requisições Preflight (comum no ambiente de desenvolvimento)
app.options("/api/send-push", cors());

app.post("/api/send-push", async (req, res) => {
  try {
    let { to, title, body, data } = req.body || {};

    if (!to || !body) {
      return res.status(400).json({ error: "Campos obrigatórios ausentes: to, body" });
    }

    // --- LÓGICA DE LIMPEZA DO TOKEN ---
    // Remove o prefixo "cliente_" que está invalidando os tokens no Expo
    const cleanToken = (token) => {
      if (typeof token !== "string") return token;
      return token.replace("cliente_", "");
    };

    // Suporta tanto um único token quanto um array de tokens
    const finalTo = Array.isArray(to) ? to.map(cleanToken) : cleanToken(to);
    // ----------------------------------

    console.log(`[LOG] Tentando enviar notificação para: ${finalTo}`);

    const expoRes = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: finalTo,
        title: title ?? "Notificação",
        body,
        sound: "default",
        priority: "high",
        data: data ?? {},
      }),
    });

    const responseData = await expoRes.json().catch(() => ({}));

    // Exibe no terminal o que o Expo respondeu para facilitar o debug
    console.log("[LOG] Resposta do Expo:", JSON.stringify(responseData, null, 2));

    return res.status(expoRes.ok ? 200 : 400).json(responseData);
  } catch (e) {
    console.error("[ERRO] Falha no proxy do servidor:", e);
    return res.status(500).json({ error: String(e) });
  }
});

// Porta 3001 conforme configurado no seu vite.config.ts
const PORT = 3001;
app.listen(PORT, "0.0.0.0", () => {
  console.log("--------------------------------------------------");
  console.log(`🚀 API Proxy do Dashboard rodando em: http://localhost:${PORT}`);
  console.log(`✅ Aguardando requisições do Vite...`);
  console.log("--------------------------------------------------");
});