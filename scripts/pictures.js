// Rasmli savollar: SVG'da chizilgan bayroqlar, soatlar, chizmacha odamlar va sanash.
const W = 300, H = 200
const wrap = (inner, w = W, h = H) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#fff"/>${inner}<rect width="${w}" height="${h}" fill="none" stroke="#999" stroke-width="2"/></svg>`
const vert = (...c) => wrap(c.map((col, i) => `<rect x="${(W / c.length) * i}" y="0" width="${W / c.length + 0.5}" height="${H}" fill="${col}"/>`).join(''))
const horiz = (...c) => wrap(c.map((col, i) => `<rect x="0" y="${(H / c.length) * i}" width="${W}" height="${H / c.length + 0.5}" fill="${col}"/>`).join(''))
const nordic = (bg, cross, inner) => {
  let s = `<rect width="${W}" height="${H}" fill="${bg}"/>`
  s += `<rect x="80" y="0" width="40" height="${H}" fill="${cross}"/><rect x="0" y="80" width="${W}" height="40" fill="${cross}"/>`
  if (inner) s += `<rect x="90" y="0" width="20" height="${H}" fill="${inner}"/><rect x="0" y="90" width="${W}" height="20" fill="${inner}"/>`
  return wrap(s)
}
const star = (cx, cy, r, fill, rot = -90) => {
  const pts = []
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.4
    const a = (rot + i * 36) * Math.PI / 180
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`)
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`
}

const FLAGS = [
  ['Fransiya', vert('#0055A4', '#FFFFFF', '#EF4135'), 1],
  ['Italiya', vert('#009246', '#FFFFFF', '#CE2B37'), 1],
  ['Belgiya', vert('#000000', '#FDDA24', '#EF3340'), 2],
  ['Irlandiya', vert('#169B62', '#FFFFFF', '#FF883E'), 2],
  ['Ruminiya', vert('#002B7F', '#FCD116', '#CE1126'), 3],
  ['Nigeriya', vert('#008751', '#FFFFFF', '#008751'), 3],
  ['Peru', vert('#D91023', '#FFFFFF', '#D91023'), 3],
  ['Germaniya', horiz('#000000', '#DD0000', '#FFCE00'), 1],
  ['Rossiya', horiz('#FFFFFF', '#0039A6', '#D52B1E'), 1],
  ['Niderlandiya', horiz('#AE1C28', '#FFFFFF', '#21468B'), 2],
  ['Avstriya', horiz('#ED2939', '#FFFFFF', '#ED2939'), 2],
  ['Vengriya', horiz('#CD2A3E', '#FFFFFF', '#436F4D'), 3],
  ['Bolgariya', horiz('#FFFFFF', '#00966E', '#D62612'), 3],
  ['Litva', horiz('#FDB913', '#006A44', '#C1272D'), 3],
  ['Estoniya', horiz('#0072CE', '#000000', '#FFFFFF'), 3],
  ['Armaniston', horiz('#D90012', '#0033A0', '#F2A800'), 2],
  ['Ukraina', horiz('#0057B7', '#FFD700'), 1],
  ['Polsha', horiz('#FFFFFF', '#DC143C'), 2],
  ['Indoneziya', horiz('#CE1126', '#FFFFFF'), 2],
  ['Latviya', wrap(`<rect width="300" height="80" fill="#9E3039"/><rect y="80" width="300" height="40" fill="#fff"/><rect y="120" width="300" height="80" fill="#9E3039"/>`), 3],
  ['Kolumbiya', wrap(`<rect width="300" height="100" fill="#FCD116"/><rect y="100" width="300" height="50" fill="#003893"/><rect y="150" width="300" height="50" fill="#CE1126"/>`), 3],
  ['Tailand', wrap(`<rect width="300" height="200" fill="#A51931"/><rect y="33" width="300" height="134" fill="#F4F5F8"/><rect y="67" width="300" height="66" fill="#2D2A4A"/>`), 3],
  ['Yaponiya', wrap(`<circle cx="150" cy="100" r="60" fill="#BC002D"/>`), 1],
  ['Bangladesh', wrap(`<rect width="300" height="200" fill="#006A4E"/><circle cx="135" cy="100" r="60" fill="#F42A41"/>`), 3],
  ['Shveytsariya', wrap(`<rect width="200" height="200" fill="#DA291C"/><rect x="85" y="40" width="30" height="120" fill="#fff"/><rect x="40" y="85" width="120" height="30" fill="#fff"/>`, 200, 200), 1],
  ['Daniya', nordic('#C8102E', '#FFFFFF'), 2],
  ['Shvetsiya', nordic('#006AA7', '#FECC02'), 2],
  ['Finlyandiya', nordic('#FFFFFF', '#002F6C'), 2],
  ['Norvegiya', nordic('#BA0C2F', '#FFFFFF', '#00205B'), 2],
  ['Islandiya', nordic('#02529C', '#FFFFFF', '#DC1E35'), 3],
  ['Turkiya', wrap(`<rect width="300" height="200" fill="#E30A17"/><circle cx="110" cy="100" r="50" fill="#fff"/><circle cx="123" cy="100" r="40" fill="#E30A17"/>${star(185, 100, 26, '#fff', 0)}`), 1],
  ['Vyetnam', wrap(`<rect width="300" height="200" fill="#DA251D"/>${star(150, 100, 60, '#FFFF00')}`), 2],
  ['Xitoy', wrap(`<rect width="300" height="200" fill="#EE1C25"/>${star(50, 50, 30, '#FFFF00')}${star(100, 20, 10, '#FFFF00', -60)}${star(120, 40, 10, '#FFFF00', -80)}${star(120, 70, 10, '#FFFF00', -100)}${star(100, 90, 10, '#FFFF00', -120)}`), 1],
  ['O\'zbekiston', (() => {
    let s = `<rect width="300" height="200" fill="#fff"/><rect width="300" height="64" fill="#0099B5"/><rect y="136" width="300" height="64" fill="#1EB53A"/>`
    s += `<rect y="64" width="300" height="5" fill="#CE1126"/><rect y="131" width="300" height="5" fill="#CE1126"/>`
    s += `<circle cx="45" cy="32" r="22" fill="#fff"/><circle cx="53" cy="32" r="20" fill="#0099B5"/>`
    const rows = [[3, 12], [4, 28], [5, 44]]
    for (const [n, y] of rows) for (let i = 0; i < n; i++) s += star(140 - i * 16, y + 2, 5, '#fff')
    return wrap(s)
  })(), 1],
  ['Qozog\'iston', wrap(`<rect width="300" height="200" fill="#00AFCA"/>${Array.from({ length: 16 }, (_, i) => { const a = i * 22.5 * Math.PI / 180; return `<line x1="${150 + 34 * Math.cos(a)}" y1="${85 + 34 * Math.sin(a)}" x2="${150 + 48 * Math.cos(a)}" y2="${85 + 48 * Math.sin(a)}" stroke="#FEC50C" stroke-width="5"/>` }).join('')}<circle cx="150" cy="85" r="28" fill="#FEC50C"/><path d="M95 140 Q150 115 205 140 Q150 128 95 140Z" fill="#FEC50C"/><rect x="12" y="0" width="14" height="200" fill="#FEC50C" opacity=".85"/>`), 2],
  ['Gretsiya', (() => {
    let s = ''
    for (let i = 0; i < 9; i++) s += `<rect y="${i * (200 / 9)}" width="300" height="${200 / 9 + .5}" fill="${i % 2 ? '#fff' : '#0D5EAF'}"/>`
    s += `<rect width="111" height="111" fill="#0D5EAF"/><rect x="44" width="22" height="111" fill="#fff"/><rect y="44" width="111" height="22" fill="#fff"/>`
    return wrap(s)
  })(), 2],
  ['AQSh', (() => {
    let s = ''
    for (let i = 0; i < 13; i++) s += `<rect y="${i * (200 / 13)}" width="300" height="${200 / 13 + .5}" fill="${i % 2 ? '#fff' : '#B22234'}"/>`
    s += `<rect width="120" height="${200 / 13 * 7}" fill="#3C3B6E"/>`
    for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) s += `<circle cx="${10 + c * 20 + (r % 2 ? 10 : 0)}" cy="${8 + r * 11.5}" r="3" fill="#fff"/>`
    return wrap(s)
  })(), 1],
]

// Soat
function clock(h, m) {
  const ha = ((h % 12) + m / 60) * 30, ma = m * 6
  const hand = (deg, len, w, col) => {
    const a = (deg - 90) * Math.PI / 180
    return `<line x1="100" y1="100" x2="${(100 + len * Math.cos(a)).toFixed(1)}" y2="${(100 + len * Math.sin(a)).toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`
  }
  let s = `<circle cx="100" cy="100" r="92" fill="#fff" stroke="#222" stroke-width="6"/>`
  for (let i = 1; i <= 12; i++) {
    const a = (i * 30 - 90) * Math.PI / 180
    s += `<text x="${(100 + 72 * Math.cos(a)).toFixed(1)}" y="${(100 + 72 * Math.sin(a) + 6).toFixed(1)}" font-size="18" font-family="Arial" font-weight="700" text-anchor="middle" fill="#222">${i}</text>`
  }
  s += hand(ha, 45, 8, '#222') + hand(ma, 68, 4, '#d22') + `<circle cx="100" cy="100" r="6" fill="#222"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${s}</svg>`
}
const fmt = (h, m) => `${h}:${String(m).padStart(2, '0')}`

// Chizmacha odam (stickman)
const stick = (extra, pose = {}) => {
  const { la = [70, 120], ra = [130, 120], ll = [80, 185], rl = [120, 185], hx = 100, hy = 45 } = pose
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200"><rect width="220" height="200" fill="#fff"/>` +
    `<g stroke="#222" stroke-width="6" stroke-linecap="round" fill="none"><circle cx="${hx}" cy="${hy}" r="18"/><line x1="${hx}" y1="${hy + 18}" x2="100" y2="135"/>` +
    `<line x1="100" y1="85" x2="${la[0]}" y2="${la[1]}"/><line x1="100" y1="85" x2="${ra[0]}" y2="${ra[1]}"/>` +
    `<line x1="100" y1="135" x2="${ll[0]}" y2="${ll[1]}"/><line x1="100" y1="135" x2="${rl[0]}" y2="${rl[1]}"/></g>${extra}</svg>`
}
const SPORTS = [
  ['Futbol', stick(`<circle cx="150" cy="178" r="13" fill="#fff" stroke="#222" stroke-width="4"/><path d="M145 172 l10 0 l3 8 l-8 5 l-8 -5z" fill="#222"/>`, { rl: [140, 172] })],
  ['Basketbol', stick(`<circle cx="160" cy="30" r="14" fill="#E8762B" stroke="#222" stroke-width="3"/><line x1="185" y1="45" x2="215" y2="45" stroke="#d22" stroke-width="5"/><line x1="215" y1="10" x2="215" y2="200" stroke="#555" stroke-width="5"/>`, { ra: [150, 45], la: [65, 60] })],
  ['Og\'ir atletika', stick(`<line x1="30" y1="40" x2="170" y2="40" stroke="#555" stroke-width="7"/><rect x="22" y="20" width="14" height="40" fill="#222"/><rect x="164" y="20" width="14" height="40" fill="#222"/>`, { la: [60, 40], ra: [140, 40], hy: 60 })],
  ['Tennis', stick(`<line x1="138" y1="112" x2="165" y2="80" stroke="#8B5A2B" stroke-width="5"/><ellipse cx="175" cy="65" rx="16" ry="22" fill="none" stroke="#222" stroke-width="4" transform="rotate(35 175 65)"/><circle cx="200" cy="30" r="8" fill="#C8E62B" stroke="#222" stroke-width="2"/>`, { ra: [138, 112] })],
  ['Velosiped sporti', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200"><rect width="220" height="200" fill="#fff"/><g stroke="#222" stroke-width="6" fill="none" stroke-linecap="round"><circle cx="55" cy="155" r="35"/><circle cx="170" cy="155" r="35"/><polyline points="55,155 95,155 140,100 170,155"/><line x1="95" y1="155" x2="85" y2="100"/><line x1="140" y1="100" x2="150" y2="85"/><circle cx="125" cy="35" r="16"/><line x1="120" y1="51" x2="90" y2="100"/><line x1="112" y1="65" x2="148" y2="88"/><line x1="90" y1="100" x2="95" y2="150"/></g></svg>`],
  ['Suzish', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200"><rect width="220" height="200" fill="#fff"/><path d="M0 120 Q27 105 55 120 T110 120 T165 120 T220 120 V200 H0Z" fill="#4BA3E3"/><g stroke="#222" stroke-width="6" fill="none" stroke-linecap="round"><circle cx="160" cy="105" r="15"/><line x1="145" y1="112" x2="60" y2="118"/><line x1="125" y1="113" x2="150" y2="60"/><line x1="60" y1="118" x2="25" y2="108"/></g></svg>`],
  ['Boks', stick(`<circle cx="140" cy="70" r="14" fill="#d22"/><circle cx="125" cy="98" r="14" fill="#d22"/>`, { la: [125, 98], ra: [140, 70] })],
  ['Kamondan otish', stick(`<path d="M150 50 Q185 100 150 150" stroke="#8B5A2B" stroke-width="5" fill="none"/><line x1="150" y1="50" x2="150" y2="150" stroke="#555" stroke-width="2"/><line x1="105" y1="100" x2="210" y2="100" stroke="#222" stroke-width="3"/><polygon points="210,100 198,94 198,106" fill="#222"/>`, { ra: [150, 100], la: [105, 100] })],
]

// Sanash: tasodifiy shakllar
function rng(seed) { let x = seed; return () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648 }
const COLORS = [['qizil', '#E53935'], ['ko\'k', '#1E88E5'], ['yashil', '#43A047'], ['sariq', '#FDD835']]
const SHAPES = [['doira', 'doira'], ['kvadrat', 'kvadrat'], ['uchburchak', 'uchburchak']]
function countPic(seed) {
  const r = rng(seed)
  const items = []
  const cols = 6, rows = 4
  const cells = []
  for (let i = 0; i < cols * rows; i++) cells.push(i)
  cells.sort(() => r() - 0.5)
  const n = 8 + Math.floor(r() * 9)
  let s = ''
  for (let k = 0; k < n; k++) {
    const cell = cells[k]
    const cx = 25 + (cell % cols) * 50, cy = 25 + Math.floor(cell / cols) * 50
    const c = Math.floor(r() * COLORS.length), sh = Math.floor(r() * SHAPES.length)
    items.push([c, sh])
    const f = COLORS[c][1]
    if (sh === 0) s += `<circle cx="${cx}" cy="${cy}" r="17" fill="${f}"/>`
    if (sh === 1) s += `<rect x="${cx - 16}" y="${cy - 16}" width="32" height="32" fill="${f}"/>`
    if (sh === 2) s += `<polygon points="${cx},${cy - 18} ${cx + 18},${cy + 15} ${cx - 18},${cy + 15}" fill="${f}"/>`
  }
  const tc = Math.floor(r() * COLORS.length), ts = Math.floor(r() * SHAPES.length)
  const ans = items.filter(([c, sh]) => c === tc && sh === ts).length
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200"><rect width="300" height="200" fill="#fff"/>${s}</svg>`
  return { svg, q: `Rasmda nechta ${COLORS[tc][0]} ${SHAPES[ts][0]} bor?`, ans }
}

export function pictureQuestions(pickWrong) {
  const out = []
  const names = FLAGS.map(f => f[0])
  for (const [name, svg, lvl] of FLAGS) {
    out.push({ type: 'choice', q: 'Bu qaysi davlat bayrog\'i?', a: name, options: [name, ...pickWrong(names, name, 3)], level: lvl, cat: 'Bayroqlar', img: svg })
  }
  // Soatlar
  const times = [[3, 0], [6, 30], [9, 15], [12, 45], [1, 20], [4, 50], [7, 5], [10, 40], [2, 35], [5, 10], [8, 25], [11, 55], [6, 0], [9, 45], [12, 15], [3, 30], [7, 40], [10, 10], [1, 50], [4, 25], [2, 15], [8, 45], [11, 30], [5, 55]]
  for (const [h, m] of times) {
    const right = fmt(h, m)
    const wrongs = new Set()
    const swapH = Math.round(m / 5) || 12, swapM = (h % 12) * 5
    wrongs.add(fmt(swapH, swapM))
    wrongs.add(fmt((h % 12) + 1, m))
    wrongs.add(fmt(h, (m + 30) % 60))
    wrongs.add(fmt(h === 1 ? 12 : h - 1, m))
    wrongs.delete(right)
    out.push({ type: 'choice', q: 'Soat necha bo\'ldi?', a: right, options: [right, ...[...wrongs].slice(0, 3)], level: 1, cat: 'Soat', img: clock(h, m) })
  }
  // Sport stickman
  const sNames = SPORTS.map(s => s[0])
  for (const [name, svg] of SPORTS) {
    out.push({ type: 'choice', q: 'Rasmdagi odam qaysi sport turi bilan shug\'ullanmoqda?', a: name, options: [name, ...pickWrong(sNames, name, 3)], level: 1, cat: 'Rasm', img: svg })
  }
  // Sanash
  let made = 0, seed = 7
  const seen = new Set()
  while (made < 40) {
    const { svg, q, ans } = countPic(seed++)
    if (ans < 1 || seen.has(svg)) continue
    seen.add(svg)
    const opts = new Set([String(ans)])
    for (const d of [1, -1, 2, 3, -2]) { if (opts.size < 4 && ans + d >= 0) opts.add(String(ans + d)) }
    out.push({ type: 'choice', q, a: String(ans), options: [...opts], level: 1, cat: 'Diqqat', img: svg })
    made++
  }
  return out
}
