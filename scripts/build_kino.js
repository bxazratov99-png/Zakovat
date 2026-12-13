// node scripts/build_kino.js -> api/_data/questions.json (faqat kino savollari)
// Daraja 2–3: ruletka (ochiq javob). Daraja 1: Blits (variantli, distraktorlar shu turdagi javoblardan).
import fs from 'node:fs'
import { KINO1 } from './kino1.js'
import { KINO2 } from './kino2.js'
import { KINO3 } from './kino3.js'
import { KINO4 } from './kino4.js'
import { KINO5 } from './kino5.js'
import { KINO6 } from './kino6.js'
import { KINO7 } from './kino7.js'
import { POSTERS } from './posters.js'
import { STICKMEN } from './stickman.js'

let seed = 7
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

const ALL = [...KINO1, ...KINO2, ...KINO3, ...KINO4, ...KINO5, ...KINO6, ...KINO7]
const byCat = {}
for (const [, a, , cat] of ALL) (byCat[cat] ||= new Set()).add(a)

const out = []
const seen = new Set()
for (const [q, a, level, cat, alts, comment] of ALL) {
  if (seen.has(q)) throw new Error('takror savol: ' + q.slice(0, 60))
  seen.add(q)
  if (level === 1) {
    const pool = [...byCat[cat]].filter(x => x.toLowerCase() !== a.toLowerCase())
    const wrong = shuffle(pool).slice(0, 3)
    if (wrong.length < 3) throw new Error('distraktor yetmadi: ' + cat)
    out.push({ type: 'choice', q, a, options: shuffle([a, ...wrong]), level: 1, cat, comment, alts: [] })
  } else {
    out.push({ type: 'text', q, a, alts: alts || [], level, cat, comment })
  }
}
for (const [id, a, alts, hint, comment, level] of STICKMEN) {
  out.push({ type: 'text', q: `✏️ Chizilgan sahna qaysi filmdan? Ishora: ${hint}`, a, alts, level, cat: 'Film', comment, img: `/stickman/${id}.jpg` })
}
for (const [id, a, alts, hint, comment, level, kind] of POSTERS) {
  out.push({ type: 'text', q: `🎬 Bu kadr qaysi ${kind === 'serial' ? 'serialdan' : 'filmdan'}? Ishora: ${hint}`, a, alts, level, cat: kind === 'serial' ? 'Film' : 'Film', comment, img: `/posters/${id}c.jpg`, img_full: `/posters/${id}f.jpg` })
}
fs.writeFileSync(new URL('../api/_data/questions.json', import.meta.url), JSON.stringify(out))
const st = {}; for (const x of out) st[`${x.type}_${x.level}`] = (st[`${x.type}_${x.level}`] || 0) + 1
console.log('jami', out.length, st)
