import { rpc, verifyInitData, checkText, publicQ, ADMIN_IDS } from './_lib.js'

const LEVELS = { '1': [1], '2': [2], '3': [3], mix: [1, 2, 3] }
const TEXT_LIMIT_MS = 95_000 // 60 s + zaxira

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
    const { action } = body

    // Foydalanuvchini aniqlash
    let uid, first = null, username = null, admin = false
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
        return res.json({ correct, a: q.a, comment: q.comment || '' })
      }

      case 'finish': {
        const me = Math.max(0, Math.min(15, Number(body.me) || 0))
        const bot = Math.max(0, Math.min(15, Number(body.bot) || 0))
        const u = await rpc('zk_finish', { p_id: uid, p_mode: String(body.mode || ''), p_level: String(body.level || ''), p_me: me, p_bot: bot })
        return res.json({ user: u })
      }

      case 'leaders':
        return res.json({ top: await rpc('zk_leaderboard') })

      case 'admin':
        if (!isAdmin) return res.status(403).json({ error: 'forbidden' })
        return res.json({ stats: await rpc('zk_admin') })

      case 'add_question': {
        if (!isAdmin) return res.status(403).json({ error: 'forbidden' })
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

      default:
        return res.status(400).json({ error: 'unknown action' })
    }
  } catch (e) {
    console.error(e)
    return res.status(500).json({ error: 'server' })
  }
}
