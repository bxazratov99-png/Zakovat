export const SECTORS = 15
export const WIN_SCORE = 8 // 15 tadan ko'pchilik
export const ANSWER_TIME = 60
export const HINT_AT = 30 // shuncha soniya qolganda bitta harf ochiladi

const DIGRAPHS = ["O'", "G'", 'SH', 'CH']
const APOS = /[‘’ʻʼ`]/g

// "CHO'LPON" -> ["CH","O'","L","P","O","N"]
export function tokenize(word) {
  const w = word.toUpperCase().replace(APOS, "'").replace(/\s+/g, '')
  const out = []
  let i = 0
  while (i < w.length) {
    const two = w.slice(i, i + 2)
    if (DIGRAPHS.includes(two)) { out.push(two); i += 2 }
    else { out.push(w[i]); i += 1 }
  }
  return out
}

const ALPHABET = ['A','B','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','X','Y','Z',"O'","G'",'SH','CH']

export function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Javob harflari + chalg'ituvchi harflar
export function makeBank(tokens) {
  const total = Math.min(18, Math.max(12, tokens.length + 5))
  const decoys = []
  while (tokens.length + decoys.length < total) {
    decoys.push(ALPHABET[Math.floor(Math.random() * ALPHABET.length)])
  }
  return shuffle([...tokens, ...decoys]).map((ch, id) => ({ id, ch, used: false }))
}

export function pickQuestions(all, n = SECTORS) {
  let seen = []
  try { seen = JSON.parse(localStorage.getItem('zk_seen') || '[]') } catch {}
  const fresh = all.map((q, i) => ({ ...q, id: i })).filter(q => !seen.includes(q.id))
  const pool = fresh.length >= n ? fresh : all.map((q, i) => ({ ...q, id: i }))
  if (fresh.length < n) { try { localStorage.setItem('zk_seen', '[]') } catch {} }
  return shuffle(pool).slice(0, n)
}

export function markSeen(id) {
  try {
    const seen = JSON.parse(localStorage.getItem('zk_seen') || '[]')
    if (!seen.includes(id)) seen.push(id)
    localStorage.setItem('zk_seen', JSON.stringify(seen))
  } catch {}
}

// Zakovat qoidasi: strelka o'ynalgan sektorga tushsa, soat yo'nalishi bo'yicha keyingi bo'sh sektor olinadi
export function nextFree(start, played) {
  for (let k = 0; k < SECTORS; k++) {
    const idx = (start + k) % SECTORS
    if (!played[idx]) return idx
  }
  return -1
}

export const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined
export function haptic(kind) {
  try {
    if (!tg?.HapticFeedback) return
    if (kind === 'success' || kind === 'error' || kind === 'warning') tg.HapticFeedback.notificationOccurred(kind)
    else tg.HapticFeedback.impactOccurred(kind || 'light')
  } catch {}
}
