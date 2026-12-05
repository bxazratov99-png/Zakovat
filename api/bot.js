import { tg } from './_lib.js'

export default async function handler(req, res) {
  if (req.headers['x-telegram-bot-api-secret-token'] !== process.env.ZK_KEY.slice(0, 32)) return res.status(403).end()
  const msg = req.body?.message
  if (msg?.chat?.type === 'private') {
    const app = process.env.APP_URL || `https://${req.headers.host}`
    const name = msg.from?.first_name || ''
    await tg('sendMessage', {
      chat_id: msg.chat.id,
      text: `🎡 Salom${name ? ', ' + name : ''}! Zakovat o'yiniga xush kelibsiz.\n\nRuletkani aylantiring, savollarga javob bering va Botni yenging. Tezkor «Blits» rejimi ham bor.\n\nBoshlash uchun pastdagi tugmani bosing 👇`,
      reply_markup: { inline_keyboard: [[{ text: "🎡 O'ynash", web_app: { url: app } }]] },
    })
  }
  res.status(200).json({ ok: true })
}
