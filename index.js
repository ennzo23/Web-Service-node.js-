require('dotenv').config();
const { Telegraf } = require('telegraf');
const express = require('express');
const axios = require('axios');
const bodyParser = require('body-parser');

const bot = new Telegraf(process.env.BOT_TOKEN);
const app = express();
app.use(bodyParser.json());

// /start com rastreio
bot.start((ctx) => {
  const payload = ctx.startPayload || 'desconhecido';
  ctx.reply(`👋 Seja bem-vindo!\nOrigem: ${payload}\nEscolha seu plano:`, {
    reply_markup: {
      inline_keyboard: [
        [{ text: "Plano Novinhas - R$9,90", callback_data: "plano_novinhas" }],
        [{ text: "Plano Completo - R$19,90", callback_data: "plano_completo" }]
      ]
    }
  });
});

// Quando clica num plano
bot.action(/plano_(.+)/, async (ctx) => {
  const plano = ctx.match[1];
  const valor = plano === "completo" ? 19.9 : 9.9;

  // Criar cobrança Pix
  const response = await axios.post(
    "https://api.pushinpay.com/v1/payment",
    {
      value: valor,
      metadata: {
        telegram_id: ctx.chat.id,
        plano
      }
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.PUSHINPAY_API_KEY}`
      }
    }
  );

  const { qr_code, copy_paste } = response.data;
  ctx.reply(`💳 Pague com Pix:\n${qr_code}`, {
    reply_markup: {
      inline_keyboard: [
        [{ text: "Copiar Pix", url: copy_paste }]
      ]
    }
  });
});

// Webhook para confirmação
app.post("/webhook", async (req, res) => {
  const { metadata, status } = req.body;

  if (status === "paid") {
    const { telegram_id, plano } = metadata;
    await bot.telegram.sendMessage(telegram_id, `✅ Pagamento confirmado!\nPlano: ${plano}`);
    await bot.telegram.sendMessage(telegram_id, `🔓 Acesso liberado: https://t.me/seuGrupoVIP`);
  }

  res.sendStatus(200);
});

// Start bot e servidor
bot.launch();
app.listen(process.env.PORT, () => {
  console.log(`Bot e Webhook rodando na porta ${process.env.PORT}`);
});

