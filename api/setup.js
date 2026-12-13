import { rpc, tg } from './_lib.js'
import QUESTIONS from './_data/questions.json' with { type: 'json' }

// /api/setup?key=...&do=seed|webhook  — bir martalik sozlash
export default async function handler(req, res) {
  try {
  if (req.query.key !== process.env.ZK_KEY) return res.status(403).json({ error: 'forbidden' })
  const app = process.env.APP_URL || `https://${req.headers.host}`
  const out = {}
  if (req.query.do === 'seed' || req.query.do === 'all') {
    const all = QUESTIONS
    let added = 0
    for (let i = 0; i < all.length; i += 150) added += await rpc('zk_add_questions', { p_items: all.slice(i, i + 150) })
    out.seed = { total: all.length, added }
  }
  if (req.query.do === 'webhook' || req.query.do === 'all') {
    out.webhook = await tg('setWebhook', {
      url: `${app}/api/bot`, secret_token: process.env.ZK_KEY.slice(0, 32), allowed_updates: ['message'], drop_pending_updates: true,
    })
    out.commands = await tg('setMyCommands', { commands: [{ command: 'start', description: "O'yinni boshlash" }] })
    out.menu = await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: "O'ynash", web_app: { url: app } } })
    out.desc = await tg('setMyDescription', { description: "🎬 KINO ZAKOVAT — filmlar, rejissyorlar, aktyorlar va kadrlar bo'yicha Zakovat uslubidagi o'yin.\n\n🎡 15 sektorli ruletka\n⚡ Blits\n👥 Do'stlar bilan jamoa\n\nBegzodni yenga olasizmi? 😎 «Start»ni bosing!" })
    out.short = await tg('setMyShortDescription', { short_description: "🎬 Kino Zakovat — kino bo'yicha intellektual o'yin. Begzodni yenga olasizmi? 😎" })
  }
  res.json(out)
  } catch (e) { console.error(e); res.status(500).json({ error: String(e.message || e) }) }
}
