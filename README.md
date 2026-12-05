# Zakovat — Telegram Mini App (@zakovat_ruletka_bot)

- **Ruletka**: 15 sektor, Siz vs Bot, 8 ballgacha, darajalar (oson/o'rta/qiyin/aralash), javob o'z klaviaturangizda yoziladi.
- **Blits**: 10 ta tezkor savol (variantli, ha/yo'q, rasmli), 12 soniyadan.
- Ro'yxatdan o'tish (faqat ism), reyting, admin panel (ADMIN_IDS).

Tuzilma:
- `src/` — React (Vite) frontend
- `api/app.js` — o'yin API (Telegram initData tekshiruvi, Supabase RPC orqali)
- `api/bot.js` — bot webhook (/start), `api/setup.js` — bir martalik sozlash (savollarni yuklash, webhook)
- `scripts/` — savollar bazasi generatori: `node scripts/build.js` → `api/_data/questions.json`
- Supabase jadvallari: `zk_users`, `zk_questions`, `zk_seen`, `zk_games` (faqat `zk_*` RPC funksiyalari orqali)

Env: SUPABASE_URL, SUPABASE_ANON, ZK_KEY, BOT_TOKEN, ADMIN_IDS, APP_URL
