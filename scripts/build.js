// node scripts/build.js  ->  api/_data/questions.json
import fs from 'node:fs'
import { CAPITALS, ELEMENTS, BOOKS, INVENTORS, REGIONS, CURRENCIES, CHOICES, YESNO, PROVERBS, ANAGRAMS } from './data.js'
import { LOGIC, EMOJI } from './handwritten.js'
import { ZAKOVAT, ZAKOVAT2 } from './zakovat.js'
import { ZAKOVAT3 } from './zakovat3.js'
import { ZAKOVAT4 } from './zakovat4.js'
import { EXPLAIN } from './explain.js'
import { pictureQuestions } from './pictures.js'
import { QUESTIONS as OLD } from './old_questions.js'

let seed = 42
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
const pickWrong = (pool, right, n) => shuffle([...new Set(pool)].filter(x => x !== right)).slice(0, n)
const cap = s => s.charAt(0).toUpperCase() + s.slice(1)

const Q = []
const explainFor = q => { for (const k in EXPLAIN) if (q.startsWith(k)) return EXPLAIN[k]; return '' }
const text = (q, a, level, cat, alts = [], comment = '', img = null) => Q.push({ type: 'text', q, a, alts, level, cat, comment, img })
const choice = (q, a, wrong, level, cat, comment = '', img = null) => Q.push({ type: 'choice', q, a, options: [a, ...wrong], level, cat, comment, img })
const yesno = (q, yes, level, cat, comment = '') => Q.push({ type: 'yesno', q, a: yes ? 'Ha' : 'Yo\'q', options: ['Ha', 'Yo\'q'], level, cat, comment })

// 1) Eski 40 savol
for (const o of OLD) text(o.q, cap(o.a.toLowerCase()), o.d, o.t, [], o.c)

// 2) Poytaxtlar
const capNames = CAPITALS.map(c => c[1]), countryNames = CAPITALS.map(c => c[0])
CAPITALS.forEach(([country, city, lvl, alts = []], i) => {
  text(`${country}ning poytaxti qaysi shahar?`, city, lvl, 'Poytaxtlar', alts)
  if (i % 2 === 0) choice(`${city} — qaysi davlatning poytaxti?`, country, pickWrong(countryNames, country, 3), Math.min(lvl, 2), 'Poytaxtlar')
  else choice(`${country}ning poytaxtini toping.`, city, pickWrong(capNames, city, 3), Math.min(lvl, 2), 'Poytaxtlar')
  if (i % 3 === 0) {
    const fake = pickWrong(capNames, city, 1)[0]
    const truth = rand() > 0.5
    yesno(`${country}ning poytaxti — ${truth ? city : fake}.`, truth, Math.min(lvl, 2), 'Poytaxtlar', `${country}ning poytaxti — ${city}.`)
  }
})

// 3) Kimyoviy elementlar
const elNames = ELEMENTS.map(e => e[1]), elSyms = ELEMENTS.map(e => e[0])
ELEMENTS.forEach(([sym, name, lvl]) => {
  text(`Mendeleyev jadvalida "${sym}" belgisi bilan qaysi element belgilanadi?`, name, lvl, 'Kimyo')
  choice(`${name}ning kimyoviy belgisi qaysi?`, sym, pickWrong(elSyms, sym, 3), Math.min(lvl, 2), 'Kimyo')
})

// 4) Asarlar va mualliflar
const authors = BOOKS.map(b => b[1])
BOOKS.forEach(([book, author, lvl, alts = []], i) => {
  text(`"${book}" asarining muallifi kim? (familiyasi yoki taxallusi)`, author, lvl, 'Adabiyot', alts)
  choice(`"${book}" asarini kim yozgan?`, author, pickWrong(authors, author, 3), Math.min(lvl, 2), 'Adabiyot')
})

// 5) Ixtirochilar
const invNames = INVENTORS.map(x => x[1])
INVENTORS.forEach(([desc, who, lvl, alts = []]) => {
  text(`${desc} — kim?`, who, lvl, 'Kashfiyotlar', alts)
  choice(`${desc} — kim?`, who, pickWrong(invNames, who, 3), Math.min(lvl, 2), 'Kashfiyotlar')
})

// 6) Viloyat markazlari
const regCenters = REGIONS.map(r => r[1]).concat(['Andijon', 'Namangan', 'Buxoro', 'Samarqand'])
REGIONS.forEach(([reg, center, lvl]) => {
  text(`${reg}ning ma\'muriy markazi qaysi shahar?`, center, lvl, 'O\'zbekiston')
  choice(`${reg} markazi qaysi shahar?`, center, pickWrong(regCenters, center, 3), lvl, 'O\'zbekiston')
})

// 7) Valyutalar
const curNames = [...new Set(CURRENCIES.map(c => c[1]))]
CURRENCIES.forEach(([country, cur, lvl, alts = []]) => {
  text(`${country}ning milliy valyutasi qanday ataladi?`, cur, lvl, 'Iqtisod', alts)
  choice(`${country}da qaysi pul birligi ishlatiladi?`, cur, pickWrong(curNames, cur, 3), Math.min(lvl, 2), 'Iqtisod')
})

// 8) Tayyor variantli savollar
for (const [q, a, wrong, lvl, cat] of CHOICES) choice(q, a, wrong, lvl, cat)

// 9) Ha/Yo'q
for (const [q, yes, c, lvl] of YESNO) yesno(q, yes, lvl, 'Ha yoki yo\'q', c)

// 10) Maqollar
for (const [q, a, lvl, alts = []] of PROVERBS) text(`Maqolni davom ettiring: ${q}`, a, lvl, 'Maqollar', alts)

// 11) Anagrammalar
const tok = w => w.match(/O'|G'|SH|CH|[A-Z]/g)
ANAGRAMS.forEach(([word, cat]) => {
  let mixed
  const t = tok(word)
  for (let k = 0; k < 20; k++) { mixed = shuffle(t).join(''); if (mixed !== word) break }
  text(`Harflar aralashib ketgan: «${mixed}». So\'zni toping (${cat.toLowerCase()}).`, cap(word.toLowerCase()), word.length > 7 ? 3 : 2, 'Anagramma')
})

// 12) Mantiqiy va topishmoqlar
for (const [q, a, lvl, cat, alts, c] of LOGIC) text(q, a, lvl, cat, alts, c || explainFor(q))

// 12b) Zakovat uslubidagi savollar
for (const [q, a, lvl, cat, alts, c] of [...ZAKOVAT, ...ZAKOVAT2, ...ZAKOVAT3, ...ZAKOVAT4]) text(q, a, lvl, cat, alts, c || explainFor(q))

// 13) Emoji-topishmoqlar (rasmli)
for (const [emoji, q, a, lvl, cat, alts] of EMOJI) text(q, a, lvl, cat, alts, '', emoji)

// 14) Sonlar ketma-ketligi
const seqSeen = new Set()
const seq = (arr, ans, lvl, c) => {
  const key = arr.join(',')
  if (seqSeen.has(key)) return
  seqSeen.add(key)
  text(`Ketma-ketlikni davom ettiring: ${arr.join(', ')}, …`, String(ans), lvl, 'Mantiq', [], c)
}
for (let a = 2; a <= 12; a++) for (const d of [3, 4, 6, 7, 9]) if ((a + d) % 3 === 0) seq([a, a + d, a + 2 * d, a + 3 * d], a + 4 * d, 1, `Har safar +${d}.`)
for (const a of [1, 2, 3, 5]) for (const r of [2, 3]) seq([a, a * r, a * r * r, a * r ** 3], a * r ** 4, 2, `Har safar ×${r}.`)
for (const s of [1, 2, 3, 4, 5]) seq([s * s, (s + 1) ** 2, (s + 2) ** 2, (s + 3) ** 2], (s + 4) ** 2, 2, 'Ketma-ket sonlarning kvadratlari.')
for (const s of [1, 2, 3]) seq([s ** 3, (s + 1) ** 3, (s + 2) ** 3], (s + 3) ** 3, 3, 'Sonlarning kublari.')
for (const [x, y] of [[1, 1], [2, 3], [1, 3], [3, 4], [2, 5], [4, 6]]) {
  const f = [x, y]; while (f.length < 6) f.push(f.at(-1) + f.at(-2))
  seq(f.slice(0, 5), f[5], 3, 'Har bir son oldingi ikkitasining yig\'indisi.')
}
for (const s of [1, 2, 3, 4]) {
  const f = [s]; for (let k = 1; k < 6; k++) f.push(f.at(-1) + k + 1)
  seq(f.slice(0, 5), f[5], 3, 'Ayirma har safar 1 ga ortadi.')
}
for (const [up, down, st] of [[5, 2, 10], [4, 1, 3], [6, 3, 20], [7, 2, 1]]) {
  const f = [st]; for (let k = 0; k < 6; k++) f.push(f.at(-1) + (k % 2 === 0 ? up : -down))
  seq(f.slice(0, 6), f[6], 3, `Navbat bilan +${up} va −${down}.`)
}
seq([2, 3, 5, 7, 11], 13, 3, 'Tub sonlar.')
seq([1, 3, 6, 10, 15], 21, 3, 'Uchburchak sonlar.')
seq([2, 6, 12, 20, 30], 42, 3, 'n·(n+1).')
seq([1, 2, 6, 24, 120], 720, 3, 'Faktoriallar: har safar 2, 3, 4, 5, 6 ga ko\'paytiriladi.')
seq([2, 5, 10, 17, 26], 37, 3, 'n² + 1.')
seq([100, 50, 25], 12.5, 3, 'Har safar ikkiga bo\'linadi.')
for (const s of [1, 2, 3]) seq([s, s * 2 + 1, (s * 2 + 1) * 2 + 1, ((s * 2 + 1) * 2 + 1) * 2 + 1], (((s * 2 + 1) * 2 + 1) * 2 + 1) * 2 + 1, 3, '×2 va +1.')

// 15) Rim raqamlari
const roman = n => { const m = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [v, r] of m) while (n >= v) { s += r; n -= v } return s }
const romans = [4, 9, 14, 19, 24, 29, 40, 44, 49, 90, 99, 400, 444, 900, 999, 1453, 1492, 1991, 2024, 1336, 1441, 1966, 1977, 3999, 1000, 500, 50, 1789, 1945, 1961]
for (const n of romans) text(`Rim raqami ${roman(n)} qaysi songa teng?`, String(n), n < 50 ? 2 : 3, 'Matematika')
for (const n of [12, 21, 33, 48, 76, 101, 150, 2000, 1500, 640]) choice(`${n} soni Rim raqamlarida qanday yoziladi?`, roman(n), [roman(n + 1), roman(n + 10), roman(Math.max(1, n - 1))].filter(x => x !== roman(n)), 2, 'Matematika')

// 16) Og'zaki hisob (blits)
seed = 99
const arith = new Set()
while (arith.size < 70) {
  const k = Math.floor(rand() * 4)
  const a = 2 + Math.floor(rand() * 18), b = 2 + Math.floor(rand() * 12)
  let q, ans
  if (k === 0) { q = `${a * 3} + ${b * 4}`; ans = a * 3 + b * 4 }
  if (k === 1) { q = `${a * 5} − ${b}`; ans = a * 5 - b }
  if (k === 2) { q = `${a} × ${b}`; ans = a * b }
  if (k === 3) { q = `${a * b} : ${b}`; ans = a }
  if (arith.has(q)) continue
  arith.add(q)
  const wrong = [...new Set([ans + 1, ans - 1, ans + 10, ans + 2, ans - 10].filter(x => x > 0 && x !== ans))].slice(0, 3)
  choice(`Tez hisoblang: ${q} = ?`, String(ans), wrong.map(String), 1, 'Hisob')
}
// Tub sonlar (ha/yo'q)
const isPrime = n => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true }
for (const n of [2, 9, 11, 15, 17, 21, 23, 27, 29, 33, 37, 39, 41, 49, 51, 53, 57, 59, 61, 63, 67, 71, 77, 79, 83, 87, 89, 91, 97, 1]) {
  yesno(`${n} — tub son.`, isPrime(n), n < 30 ? 1 : 2, 'Hisob', isPrime(n) ? `${n} faqat 1 ga va o\'ziga bo\'linadi.` : (n === 1 ? '1 tub son emas.' : `${n} tub emas: ${[...Array(n).keys()].find(i => i > 1 && n % i === 0)} ga bo\'linadi.`))
}
// Juft/toq, kattaroq son
seed = 7
for (let i = 0; i < 30; i++) {
  const a = 10 + Math.floor(rand() * 90), b = 2 + Math.floor(rand() * 9), c = 10 + Math.floor(rand() * 90), d = 2 + Math.floor(rand() * 9)
  if (a * b === c * d) continue
  yesno(`${a} × ${b} ifodasi ${c} × ${d} dan katta.`, a * b > c * d, 2, 'Hisob', `${a}×${b}=${a * b}, ${c}×${d}=${c * d}.`)
}

// 17) Rasmli savollar
Q.push(...pictureQuestions(pickWrong))

// Tekshiruv va chiqarish
const uniq = new Map()
for (const q of Q) {
  if (q.type !== 'text') q.options = shuffle(q.options)
  if (q.options && !q.options.includes(q.a)) throw new Error('answer not in options: ' + q.q)
  if (q.options && new Set(q.options).size !== q.options.length) throw new Error('dup options: ' + q.q + ' ' + q.options)
  const key = q.type + '|' + q.q + '|' + (q.img || '')
  if (!uniq.has(key)) uniq.set(key, q)
}
const all = [...uniq.values()]
fs.mkdirSync(new URL('../api/_data/', import.meta.url), { recursive: true })
fs.writeFileSync(new URL('../api/_data/questions.json', import.meta.url), JSON.stringify(all))
const stat = {}
for (const q of all) { const k = `${q.type}_${q.level}`; stat[k] = (stat[k] || 0) + 1 }
const cats = new Set(all.map(q => q.cat))
console.log('jami:', all.length, stat, 'mavzular:', cats.size, 'rasmli:', all.filter(q => q.img).length)
