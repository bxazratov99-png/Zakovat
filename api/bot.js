import { tg } from './_lib.js'

export default async function handler(req, res) {
  if (req.headers['x-telegram-bot-api-secret-token'] !== process.env.ZK_KEY.slice(0, 32)) return res.status(403).end()
  const msg = req.body?.message
  if (msg?.chat?.type === 'private') {
    const app = process.env.APP_URL || `https://${req.headers.host}`
    const name = msg.from?.first_name || ''
    const m = String(msg.text || '').match(/^\/start\s+room_([A-Z0-9]{4,8})/i)
    if (m) {
      const code = m[1].toUpperCase()
      await tg('sendPhoto', {
        chat_id: msg.chat.id, photo: `${app}/afisha.jpg`,
        caption: `👥 Sizni Kino Zakovat jamoasiga taklif qilishdi!\n\nXona kodi: ${code}\nPastdagi tugmani bosib jamoaga qo'shiling. Maslahatlashish uchun guruhda ovozli chat oching 🎙`,
        reply_markup: { inline_keyboard: [[{ text: "👥 Jamoaga qo'shilish", web_app: { url: `${app}/?room=${code}` } }]] },
      })
      return res.status(200).json({ ok: true })
    }
    await tg('sendPhoto', {
      chat_id: msg.chat.id, photo: `${app}/afisha.jpg`,
      caption: `🎬 Salom${name ? ', ' + name : ''}! Kino Zakovat'ga xush kelibsiz 🎬\n\nFilmlar, rejissyorlar, aktyorlar va kino qahramonlari haqida Zakovat uslubidagi savollar: ruletkani aylantiring, o'ylang va Begzodni yenging 😎. Do'stlar bilan jamoa bo'lib ham o'ynash mumkin.\n\nBoshlash uchun pastdagi tugmani bosing 👇`,
      reply_markup: { inline_keyboard: [[{ text: "🎡 O'ynash", web_app: { url: app } }]] },
    })
  }
  res.status(200).json({ ok: true })
}
