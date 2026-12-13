import crypto from 'node:crypto'

const SB_URL = process.env.SUPABASE_URL
const SB_KEY = process.env.SUPABASE_ANON
const ZK_KEY = process.env.ZK_KEY
const BOT_TOKEN = process.env.BOT_TOKEN
export const ADMIN_IDS = (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean)

export async function rpc(fn, args = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_key: ZK_KEY, ...args }),
  })
  const t = await r.text()
  if (!r.ok) throw new Error(`rpc ${fn}: ${r.status} ${t.slice(0, 200)}`)
  return t ? JSON.parse(t) : null
}

// Telegram Mini App initData tekshiruvi
export function verifyInitData(initData) {
  if (!initData || !BOT_TOKEN) return null
  const params = new URLSearchParams(initData)
  const hash = params.get('hash')
  if (!hash) return null
  params.delete('hash')
  const dataCheck = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('\n')
  const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest()
  const calc = crypto.createHmac('sha256', secret).update(dataCheck).digest('hex')
  if (calc.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null
  const authDate = Number(params.get('auth_date') || 0)
  if (Date.now() / 1000 - authDate > 60 * 60 * 24 * 30) return null
  try { return JSON.parse(params.get('user')) } catch { return null }
}

// ---- Javobni tekshirish ----
const CYR = { а: 'a', б: 'b', в: 'v', г: 'g', ғ: "g'", д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', қ: 'q', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ў: "o'", ф: 'f', х: 'x', ҳ: 'h', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya' }
export function norm(s) {
  let x = String(s || '').toLowerCase().trim()
  x = x.replace(/[а-яёўқғҳ]/g, ch => CYR[ch] ?? ch)
  x = x.replace(/[‘’ʻʼ`´']/g, '')
  x = x.replace(/[^a-z0-9.,]/g, '')
  x = x.replace(/,/g, '.')
  // yumshoq moslik: x/h, q/k, ts/s
  x = x.replace(/h/g, 'x').replace(/q/g, 'k').replace(/ts/g, 's').replace(/yu/g, 'u').replace(/iy$/, 'i')
  return x
}
function lev(a, b) {
  if (a === b) return 0
  const m = a.length, n = b.length
  if (!m || !n) return m || n
  let prev = Array.from({ length: n + 1 }, (_, i) => i)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[n]
}
export function checkText(input, q) {
  const got = norm(input)
  if (!got) return false
  const variants = [q.a, ...(q.alts || []), String(q.a).replace(/\(.*?\)/g, '')].map(norm).filter(Boolean)
  for (const v of variants) {
    if (/^[0-9.]+$/.test(v)) { if (got === v) return true; continue }
    const tol = v.length <= 4 ? 0 : v.length <= 7 ? 1 : 2
    if (lev(got, v) <= tol) return true
  }
  return false
}

// Javob shakli: so'zlar bo'yicha harflar soni (O', G', SH, CH bitta katak)
export function pattern(a) {
  return String(a).toUpperCase().replace(/[‘’ʻʼ`]/g, "'").split(/[\s-]+/).filter(Boolean)
    .map(w => (w.match(/O'|G'|SH|CH|[A-ZА-Я0-9.,]/g) || []).length).filter(Boolean)
}

export function publicQ(q) {
  if (!q) return null
  const out = { id: q.id, type: q.type, q: q.q, level: q.level, cat: q.cat, img: q.img || null }
  if (q.img_full) out.hasFull = true
  if (q.type === 'text') out.pattern = pattern(q.a)
  else out.options = q.options
  return out
}

export async function tg(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  return r.json()
}
