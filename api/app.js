import crypto from 'node:crypto'
import { rpc, verifyInitData, checkText, publicQ, ADMIN_IDS, tg } from './_lib.js'
import { roomAction } from './_room.js'

const LEVELS = { '1': [2], '2': [2, 3], '3': [3], mix: [2, 3] }
const TEXT_LIMIT_MS = 60_000 // 45 s + zaxira

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
    const { action } = body

    // Foydalanuvchini aniqlash
    let uid, first = null, username = null, admin = false
    // Brauzerdagi admin sayt: parol bilan kirish
    if (body.adminPass !== undefined) {
      const pass = process.env.ADMIN_PASS || ''
      const ok = pass.length >= 8 && typeof body.adminPass === 'string' && body.adminPass.length === pass.length &&
        crypto.timingSafeEqual(Buffer.from(body.adminPass), Buffer.from(pass))
      if (!ok) { await new Promise(r => setTimeout(r, 800)); return res.status(401).json({ error: 'Parol noto\'g\'ri' }) }
      if (!ADMIN_ACTIONS.includes(action)) return res.status(400).json({ error: 'Bu amal admin saytda yo\'q' })
      return adminAction(action, body, req, res)
    }
    const tgUser = verifyInitData(body.initData)
    if (tgUser) {
      uid = tgUser.id; first = tgUser.first_name || null; username = tgUser.username || null
      admin = ADMIN_IDS.includes(String(uid))
    } else if (Number.isInteger(body.guest) && body.guest < 0) {
      uid = body.guest; first = 'Mehmon' // Telegram'dan tashqarida sinash uchun
    } else {
      return res.status(401).json({ error: 'Telegram orqali oching' })
    }

    const user = await rpc('zk_upsert_user', { p_id: uid, p_first: first, p_username: username, p_admin: admin })
    const isAdmin = !!user?.is_admin

    if (String(action).startsWith('room_')) return roomAction(action, body, uid, user, res)

    if (ADMIN_ACTIONS.includes(action)) {
      if (!isAdmin) return res.status(403).json({ error: 'forbidden' })
      return adminAction(action, body, req, res)
    }

    switch (action) {
      case 'me':
        return res.json({ user, admin: isAdmin })

      case 'register': {
        const name = String(body.name || '').trim()
        if (name.length < 2) return res.status(400).json({ error: 'Ism kamida 2 harf bo\'lsin' })
        return res.json({ user: await rpc('zk_set_name', { p_id: uid, p_name: name }) })
      }

      case 'next': {
        const mode = body.mode === 'blitz' ? 'blitz' : 'roulette'
        const types = mode === 'blitz' ? ['choice', 'yesno'] : ['text']
        const levels = mode === 'blitz' ? (body.level === '2' ? [2] : [1]) : (LEVELS[body.level] || LEVELS.mix)
        const exclude = Array.isArray(body.exclude) ? body.exclude.filter(Number.isInteger).slice(0, 50) : []
        const q = await rpc('zk_next', { p_id: uid, p_types: types, p_levels: levels, p_exclude: exclude })
        return res.json({ q: publicQ(q) })
      }

      case 'hint': {
        const q = await rpc('zk_get', { p_id: uid, p_qid: body.qid })
        if (!q || q.type !== 'text') return res.status(404).json({ error: 'not found' })
        const first = String(q.a).toUpperCase().match(/O'|G'|SH|CH|./)?.[0] || ''
        return res.json({ first })
      }

      case 'answer': {
        const q = await rpc('zk_get', { p_id: uid, p_qid: body.qid })
        if (!q) return res.status(404).json({ error: 'not found' })
        let correct = false
        if (q.type === 'text') {
          const late = Date.now() - new Date(q.served_at).getTime() > TEXT_LIMIT_MS
          correct = !late && checkText(body.answer, q)
        } else {
          correct = String(body.answer) === String(q.a)
        }
        if (q.answered) correct = false
        await rpc('zk_answer', { p_id: uid, p_qid: q.id, p_correct: correct })
        return res.json({ correct, a: q.a, comment: q.comment || '', img_full: q.img_full || null })
      }

      case 'finish': {
        const me = Math.max(0, Math.min(15, Number(body.me) || 0))
        const bot = Math.max(0, Math.min(15, Number(body.bot) || 0))
        const u = await rpc('zk_finish', { p_id: uid, p_mode: String(body.mode || ''), p_level: String(body.level || ''), p_me: me, p_bot: bot })
        return res.json({ user: u })
      }

      case 'leaders':
        return res.json({ top: await rpc('zk_leaderboard') })

      case 'submit': {
        const q = String(body.q || '').trim(), a = String(body.a || '').trim()
        if (q.length < 30) return res.status(400).json({ error: 'Savol juda qisqa (kamida 30 belgi)' })
        if (!a) return res.status(400).json({ error: 'Javobni yozing' })
        const alts = String(body.alts || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 10)
        const ok = await rpc('zk_submit', { p_id: uid, p_name: user?.name || first, p_q: q, p_a: a, p_alts: alts, p_comment: String(body.comment || '') })
        if (!ok) return res.status(429).json({ error: 'Bugun juda ko\'p savol yubordingiz' })
        return res.json({ ok: true })
      }

      default:
        return res.status(400).json({ error: 'unknown action' })
    }
  } catch (e) {
    console.error(e)
    return res.status(500).json({ error: 'server' })
  }
}

const ADMIN_ACTIONS = ['admin', 'chats', 'chat', 'chat_send', 'segments', 'broadcast', 'add_question', 'submissions', 'decide']

async function adminAction(action, body, req, res) {
  try {
    switch (action) {
      case 'admin':
        return res.json({ stats: await rpc('zk_admin') })

      case 'chats':
        return res.json({ chats: await rpc('zk_chats') })

      case 'chat':
        return res.json({ messages: await rpc('zk_chat', { p_tg: Number(body.tg_id) }) })

      case 'chat_send': {
        const text = String(body.text || '').trim().slice(0, 4000)
        if (!text) return res.status(400).json({ error: 'Bo\'sh xabar' })
        const r = await tg('sendMessage', { chat_id: Number(body.tg_id), text })
        if (!r.ok) return res.status(400).json({ error: r.description === 'Forbidden: bot was blocked by the user' ? 'Bu odam botni bloklagan' : (r.description || 'Yuborilmadi') })
        await rpc('zk_msg_add', { p_tg: Number(body.tg_id), p_text: text, p_admin: true, p_kind: 'text' })
        return res.json({ ok: true })
      }

      case 'segments':
        return res.json({ counts: await rpc('zk_segment_counts') })

      case 'broadcast': {
        const seg = String(body.segment || '')
        const text = String(body.text || '').trim().slice(0, 3500)
        if (!text) return res.status(400).json({ error: 'Xabar matni bo\'sh' })
        if (!/^(all|old|today|new|inactive3|inactive7|noplay|players|top|user:\d+)$/.test(seg)) return res.status(400).json({ error: 'Noto\'g\'ri guruh' })
        const ids = await rpc('zk_segment', { p_seg: seg })
        const app = process.env.APP_URL || `https://${req.headers.host}`
        const markup = body.button ? { inline_keyboard: [[{ text: '🎬 O\'ynash', web_app: { url: app } }]] } : undefined
        let sent = 0, failed = 0
        for (let i = 0; i < ids.length; i += 20) {
          const part = ids.slice(i, i + 20)
          const rs = await Promise.all(part.map(id => (body.photo
            ? tg('sendPhoto', { chat_id: id, photo: `${app}/afisha.jpg`, caption: text.slice(0, 1024), reply_markup: markup })
            : tg('sendMessage', { chat_id: id, text, reply_markup: markup })).catch(() => ({ ok: false }))))
          rs.forEach(r => (r && r.ok ? sent++ : failed++))
          if (i + 20 < ids.length) await new Promise(r => setTimeout(r, 1100))
        }
        await rpc('zk_broadcast_log', { p_seg: seg, p_text: text, p_sent: sent, p_failed: failed }).catch(() => {})
        return res.json({ sent, failed, total: ids.length })
      }

      case 'add_question': {
        const it = body.item || {}
        const type = ['text', 'choice', 'yesno'].includes(it.type) ? it.type : 'text'
        if (!it.q || !it.a) return res.status(400).json({ error: 'Savol va javob kerak' })
        const item = {
          type, q: String(it.q).trim(), a: String(it.a).trim(),
          alts: (it.alts || []).map(String).filter(Boolean),
          options: type === 'text' ? null : type === 'yesno' ? ['Ha', 'Yo\'q'] : [it.a, ...(it.wrong || [])].map(String).filter(Boolean),
          level: [1, 2, 3].includes(Number(it.level)) ? Number(it.level) : 2,
          cat: String(it.cat || 'Admin'), comment: String(it.comment || ''),
        }
        const n = await rpc('zk_add_questions', { p_items: [item] })
        return res.json({ added: n })
      }

      case 'submissions':
        return res.json({ items: await rpc('zk_submissions_list') })

      case 'decide':
        return res.json({ ok: await rpc('zk_submission_decide', { p_sid: Number(body.id), p_approve: !!body.approve, p_level: Number(body.level) || 2, p_cat: String(body.cat || '') }) })

      default:
        return res.status(400).json({ error: 'unknown action' })
    }
  } catch (e) {
    console.error(e)
    return res.status(500).json({ error: 'server' })
  }
}
