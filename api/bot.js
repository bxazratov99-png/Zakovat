import { tg, rpc, ADMIN_IDS } from './_lib.js'

function describe(msg) {
  if (msg.text) return ['text', msg.text]
  const cap = msg.caption ? ' ' + msg.caption : ''
  if (msg.photo) return ['photo', '[🖼 rasm]' + cap]
  if (msg.video) return ['video', '[🎬 video]' + cap]
  if (msg.voice) return ['voice', '[🎤 ovozli xabar]']
  if (msg.video_note) return ['video', '[⭕️ video xabar]']
  if (msg.sticker) return ['sticker', `[stiker ${msg.sticker.emoji || ''}]`]
  if (msg.document) return ['document', `[📎 ${msg.document.file_name || 'fayl'}]` + cap]
  if (msg.audio) return ['audio', '[🎵 audio]' + cap]
  return ['other', '[xabar]']
}

export default async function handler(req, res) {
  if (req.headers['x-telegram-bot-api-secret-token'] !== process.env.ZK_KEY.slice(0, 32)) return res.status(403).end()
  const msg = req.body?.message
  try {
    if (msg?.chat?.type === 'private') {
      const app = process.env.APP_URL || `https://${req.headers.host}`
      const from = msg.from || {}
      const name = from.first_name || ''
      const isAdmin = ADMIN_IDS.includes(String(from.id))

      // Admin bildirishnomaga "reply" qilsa — javob o'sha odamga ketadi
      const rt = msg.reply_to_message?.text || msg.reply_to_message?.caption || ''
      const target = isAdmin && rt.match(/🆔\s*(\d+)/)
      if (target) {
        const to = Number(target[1])
        const r = msg.text
          ? await tg('sendMessage', { chat_id: to, text: msg.text })
          : await tg('copyMessage', { chat_id: to, from_chat_id: msg.chat.id, message_id: msg.message_id })
        if (r.ok) await rpc('zk_msg_add', { p_tg: to, p_text: describe(msg)[1], p_admin: true, p_kind: describe(msg)[0] })
        await tg('sendMessage', { chat_id: msg.chat.id, text: r.ok ? '✅ Javob yuborildi' : `⚠️ Yuborilmadi: ${r.description || ''}`, reply_to_message_id: msg.message_id })
        return res.status(200).json({ ok: true })
      }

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
      if (/^\/start\b/.test(msg.text || '')) {
        await tg('sendPhoto', {
          chat_id: msg.chat.id, photo: `${app}/afisha.jpg`,
          caption: `🎬 Salom${name ? ', ' + name : ''}! Kino Zakovat'ga xush kelibsiz 🎬\n\nFilmlar, rejissyorlar, aktyorlar va kino qahramonlari haqida Zakovat uslubidagi savollar: ruletkani aylantiring, o'ylang va Begzodni yenging 😎. Do'stlar bilan jamoa bo'lib ham o'ynash mumkin.\n\nSavol yoki taklifingiz bo'lsa, shu yerga yozing — javob beramiz.\n\nBoshlash uchun pastdagi tugmani bosing 👇`,
          reply_markup: { inline_keyboard: [[{ text: "🎡 O'ynash", web_app: { url: app } }]] },
        })
        return res.status(200).json({ ok: true })
      }

      // Oddiy xabar — chatga saqlanadi va adminlarga xabar beriladi
      const [kind, text] = describe(msg)
      const recent = await rpc('zk_msg_add', { p_tg: from.id, p_text: text, p_admin: false, p_kind: kind, p_name: [from.first_name, from.last_name].filter(Boolean).join(' '), p_username: from.username || null })
      if (!recent) await tg('sendMessage', { chat_id: msg.chat.id, text: '✅ Xabaringiz qabul qilindi. Tez orada javob beramiz!' })
      const head = `📩 ${[from.first_name, from.last_name].filter(Boolean).join(' ')}${from.username ? ' @' + from.username : ''}\n🆔 ${from.id}`
      for (const a of ADMIN_IDS) {
        if (a === String(from.id)) continue
        if (kind === 'text') await tg('sendMessage', { chat_id: a, text: `${head}\n\n${text}\n\n↩️ Javob berish uchun shu xabarga «Reply» qiling yoki admin paneldagi 💬 Chat bo'limidan yozing.` })
        else {
          await tg('sendMessage', { chat_id: a, text: `${head}\n\n${text}\n\n↩️ Javob uchun shu xabarga «Reply» qiling.` })
          await tg('forwardMessage', { chat_id: a, from_chat_id: msg.chat.id, message_id: msg.message_id })
        }
      }
    }
  } catch (e) { console.error(e) }
  res.status(200).json({ ok: true })
}
