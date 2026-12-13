export const SECTORS = 15
export const WIN_SCORE = 8 // 15 tadan ko'pchilik
export const ANSWER_TIME = 45
export const HINT_AT = 20 // shuncha soniya qolganda bitta harf ochiladi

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

// Ruletka aylanganda "tiring-tiring" ovozi (sekinlashib boradi)
let _ac
export function spinSound(ms = 4200) {
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)()
    const ac = _ac; if (ac.state === 'suspended') ac.resume()
    let t = 0, gap = 0.045
    const t0 = ac.currentTime + 0.02, end = ms / 1000
    while (t < end) {
      const o = ac.createOscillator(), g = ac.createGain()
      o.type = 'triangle'
      o.frequency.setValueAtTime(1800, t0 + t)
      o.frequency.exponentialRampToValueAtTime(1100, t0 + t + 0.06)
      g.gain.setValueAtTime(0.0001, t0 + t)
      g.gain.exponentialRampToValueAtTime(0.25, t0 + t + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + 0.09)
      o.connect(g).connect(ac.destination); o.start(t0 + t); o.stop(t0 + t + 0.1)
      t += gap; gap *= 1.07
    }
    // to'xtaganda "diiing"
    const o = ac.createOscillator(), g = ac.createGain()
    o.type = 'sine'; o.frequency.setValueAtTime(1320, t0 + end)
    g.gain.setValueAtTime(0.0001, t0 + end); g.gain.exponentialRampToValueAtTime(0.3, t0 + end + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + end + 0.8)
    o.connect(g).connect(ac.destination); o.start(t0 + end); o.stop(t0 + end + 0.85)
  } catch {}
}

export const RIVAL = 'Begzod'
const TAUNTS = ['Topolmadingmi? Bu ball meniki 😏', 'Begzod yutyapti! 😎', 'Eh, shuniyam topolmaysanmi? 😄', 'Yana bir ball menga, rahmat! 🙌', 'Kino ko\'rish kerak, kino! 🍿', 'Hisobga qara, Begzod oldinda 😉']
export const taunt = (seed = 0) => TAUNTS[Math.abs(Number(seed) || 0) % TAUNTS.length]
