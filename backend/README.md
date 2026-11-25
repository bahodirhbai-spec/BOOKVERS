# BOOKVERSE — onlayn kutubxona platformasi

Kitobxonlar va mualliflarni birlashtiradigan to'liq ishlaydigan veb-platforma:
kitob qidirish/o'qish/saqlash, muallif akkaunti, kitob yuklash, PDF/EPUB o'qish,
xatcho'p va o'qish jarayoni, reyting/izoh, real vaqt chat va admin moderatsiyasi.

## Texnologiyalar
- Backend: Python 3.14, FastAPI, SQLAlchemy 2.x, Pydantic v2, Alembic
- DB: SQLite (default, darhol ishlaydi) / PostgreSQL (`.env` da `DATABASE_URL` almashtirish orqali)
- Auth: JWT httpOnly cookie + Argon2 parol xeshi
- Real-time: WebSocket
- Frontend: HTML5 + CSS3 + vanilla JS, PDF.js / EPUB.js (CDN)
- Fayllar: `uploads/` papkasi, DB da faqat manzil va metadata

## Ishga tushirish

```bash
cd /home/bahodirjon/BOOKVERSE/backend
cp .env.example .env          # ixtiyoriy
./venv/bin/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Brauzerda: **http://127.0.0.1:8000/**
API hujjatlari: **http://127.0.0.1:8000/docs**

Server ishga tushganda jadvallar, 18 ta kategoriya va sinov akkauntlari yaratiladi.
**Namuna kitoblar qo'shilmaydi** — kutubxona faqat ro'yxatdan o'tgan mualliflar yuklagan
haqiqiy kitoblarni ko'rsatadi. Shuning uchun dastlab kutubxonda 0 ta kitob bo'ladi.

### Demo akkauntlar
| Rol | Email | Parol |
|---|---|---|
| Muallif | muallif@example.com | `backend/.env` dagi `DEMO_AUTHOR_PASSWORD` |
| Admin | admin@example.com | `backend/.env` dagi `DEMO_ADMIN_PASSWORD` |

Parollar manba kodida yo'q — faqat `.env` faylida saqlanadi. `test.py` ham
shu fayldan `TEST_EMAIL` / `TEST_PASSWORD` orqali oladi.

Kirishda **email yoki foydalanuvchi nomi (username)** ishlatiladi. Agar allaqachon
kiringan bo'lsangiz, `login.html` sahifasida "Siz allaqachon ... sifatida kiringansiz"
xabari va **Chiqish** tugmasi chiqadi — boshqa akkaunt bilan kirish uchun avval chiqing.

O'zingiz ham `Ro'yxatdan o'tish` sahifasidan akkaunt ochishingiz mumkin.

## Til va kategoriyalar

- Yuqori navigatsiyada **UZ / EN / RU** tugmalari bor. Tanlangan til `localStorage` da
  saqlanadi, shuning uchun sahifalar almashganda ham saqlanib qoladi.
- Til almashganda navigatsiya, bosh sahifa, kutubxona, kitob kartochkalari,
  kategoriya nomlari va kitob tafsilotlari darhol qayta tarjima qilinadi.
- Tarjima lug'ati: `frontend/js/i18n.js` (`BVI18n.t()`, `BVI18n.category()`).
- 18 ta kategoriya: Badiiy adabiyot, Fantastika, Detektiv, Romantika,
  Qissa va novella, She'riyat, Bolalar adabiyoti, Tarix, Biografiya, Fan va ilm,
  Texnologiya, Psixologiya, Iqtisodiyot, Falsafa, Diniy, Sog'liq va turmush,
  Til va adabiyot, San'at.
- Kitob kartochkasidagi **📖 O'qish** tugmasi tafsilotlar sahifasini aylanib o'tib,
  to'g'ridan-to'g'ri o'quvchiga o'tadi.
- Telefonda kitoblar **2 ustunda** ko'rsatiladi; bildirishnoma qo'ng'iroqchasi
  birinchi qatorda menyu tugmasi oldida turadi.
- PDF.js va EPUB.js kutubxonalari `frontend/js/vendor/` ichida mahalliy saqlangan —
  CDN mavjud bo'lmasa ham o'qish ishlaydi.

## Chat: o'qilganlik, online va bloklash

- O'z xabaringiz yonida **✓** (yuborildi) va **✓✓** (o'qildi) ko'rinadi. Qabul qiluvchi
  suhbatni ochganda `POST /conversations/{id}/read` chaqirilib, `read_at` vaqtni yozadi
  va yuboruvchiga WebSocket orqali `read` hodisasini yuboradi — belgi darhol yangilanadi.
- Foydalanuvchi yonida **yashil nuqta + online** yoki **"oxirgi marta ko'rilgan: bugun 14:32"**
  kabi aniq vaqt ko'rinadi. Online holati faol WebSocket ulanishiga qarab, `last_seen` esa
  haqiqiy faoliyatda (throttle: 30 s) yangilanadi. Ulanish uzilganda oxirgi vaqt yoziladi
  va barcha ulangan foydalanuvchilarga `presence` hodisosi tarqatiladi.
- Suhbat boshida **Bloklash / Blokdan chiqarish** tugmasi bor. Bloklangan foydalanuvchilar
  ro'yxati chap paneldagi 🚫 tugmasida. Bloklash ikki tomonlama xabar yuborishni to'xtatadi;
  blokdan chiqarganda yana yozish mumkin.
- Suhbatlar ro'yxatidagi har bir qatorda ham 🗑 (o'chirish) va 🚫/✅ (bloklash /
  blokdan chiqarish) tugmalari bor — suhbat ichiga kirmasdan ham ishlatish mumkin.
  Suhbat ichida 🗑 tugmasi bor: suhbat **faqat o'zingiz uchun** o'chiriladi, ikkinchi
  tomonning suhbati saqlanib qoladi. Bloklangan holatda ham o'chirish ishlaydi. Yangi xabar
  yuborilsa (yoki qayta yozish boshlansa) suhbat ikki tomonda ham qayta ochiladi.
- Suhbatlar ro'yxatida `blocked_by_me` / `blocked_by_other` bayroqlari va o'qilmagan
  xabarlar soni ko'rinadi. Xabar yuborish HTTP yoki WebSocket orqali bo'lishidan qat'i
  nazar, qabul qiluvchiga real vaqtda yetkaziladi. Yuqoridagi barcha imkoniyatlar
  **ikki tarafdagi foydalanuvchilar uchun ham** bir xil ishlaydi.

## Testlar

Barcha sinovlar (HTTP/API, 390px mobil brauzer, login, til tugmalari,
qo'ng'iroqcha, 2 ustunli grid, o'qish tugmasi, PDF va pytest):

```bash
./venv/bin/python test.py
```

Agar asosiy link ishlamasa, boshqa linkni argument sifatida bering:

```bash
./venv/bin/python test.py "$(cat backend/.tunnel-url)"
```

Faqat API unit testlari:

```bash
./venv/bin/python -m pytest tests -q
```

## Papka strukturasi

```
backend/
├── app/
│   ├── main.py              # FastAPI app, routerlar, static fayllar
│   ├── config.py            # .env orqali sozlamalar
│   ├── database.py          # engine, session, Base
│   ├── seed.py              # 18 kategoriya + sinov akkauntlari (namuna kitob yo'q)
│   ├── models/              # SQLAlchemy jadvallari (14 ta model)
│   ├── schemas/             # Pydantic tekshiruvlari
│   ├── routes/              # API endpointlari
│   ├── services/            # biznes logika, fayl yuklash, websocket
│   └── utils/               # xavfsizlik, validatsiya
├── sql/
│   ├── schema.postgresql.sql
│   ├── schema.sqlite.sql
│   └── seed.sql             # PostgreSQL uchun demo INSERTlar
├── alembic/                 # migratsiyalar
├── tests/                   # 11 ta API testi
├── deploy/                  # VPS ga o'rnatish skripti va systemd unit
├── uploads/{covers,books,avatars}/
├── requirements.txt
├── test.py                  # HTTP + mobil brauzer + pytest sinovi
└── .env.example

frontend/
├── index.html, library.html, book-details.html, reader.html
├── login.html, register.html, add-book.html, dashboard.html
├── profile.html, chat.html, 404.html
├── css/, js/, assets/images/design-*.svg  # dizayn maketlari
```

## Asosiy API (barchasi `/api/v1` prefiksi bilan)

| Guruh | Endpointlar |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Foydalanuvchi | `GET /users/{username}`, `PUT /users/me`, `POST /users/{username}/follow`, `GET /users/blocks`, `POST/DELETE /users/{id}/block` |
| Kitoblar | `GET/POST /books`, `GET /books/{slug}`, `PUT/DELETE /books/{id}`, `POST /books/{id}/view` |
| Sevimlilar | `GET /favorites`, `POST /books/{id}/favorite` |
| O'qish | `GET/PUT /reader/progress/{id}`, `POST /books/{id}/bookmarks`, `GET /files/{id}/raw` |
| Baho | `GET/POST /books/{id}/reviews` |
| Chat | `GET/POST /conversations`, `DELETE /conversations/{id}` (faqat o'zim uchun), `GET/POST /conversations/{id}/messages`, `POST /conversations/{id}/read`, `POST /users/{id}/block`, `DELETE /users/{id}/block`, `GET /users/me/blocked`, `WS /ws` (`message`, `read`, `presence`, `ping`) |
| Bildirishnoma | `GET /notifications`, `POST /notifications/read` |
| Dashboard | `GET /dashboard/stats`, `GET /dashboard/activity` |
| Admin | `GET /admin/users`, `GET /admin/books`, `POST /admin/books/{id}/moderate`, `GET /admin/reports` |

To'liq ro'yxat va sinov tugmalari: `/docs`.

## Ma'lumotlar bazasi

`sql/schema.postgresql.sql` — PostgreSQL uchun to'liq jadval va indekslar.
`sql/seed.sql` — 18 ta kategoriya va sinov akkauntlari (xeshlari `.env` dagi yangi kuchli parollarga mos, namuna kitob yo'q).

PostgreSQL ga o'tish uchun:

```bash
# .env ichida
DATABASE_URL=postgresql+psycopg://user:password@localhost:5432/bookverse
./venv/bin/alembic upgrade head
```

Jadvallar: users, categories, books, book_categories, book_images, book_files,
favorites, bookmarks, reading_progress, reviews, conversations, messages,
notifications, follows, reports, **blocked_users**.
`0002_chat_status` migratsiyasi `messages.read_at` ustunini va `blocked_users`
jadvallarini, `0003_conversation_delete` migratsiyasi esa `conversations` jadvaliga
`hidden_for_participant1` / `hidden_for_participant2` ustunlarini qo'shadi (mavjud
bo'lsa o'tkazib yuboradi). Ikkalasi ham mavjud bazada xavfsiz ishlaydi.

## Xavfsizlik
- Parollar Argon2 bilan xeshlangan, JWT httpOnly cookie da saqlanadi.
- Kitobni faqat egasi yoki admin tahrirlaydi/o'chiradi.
- Yuklashda format (PDF/EPUB/TXT/FB2/MOBI, rasmlar) va hajm (100 MB / 10 MB) tekshiriladi.
- Fayl nomi sanitizatsiya qilinadi, saqlash uchun tasodifiy UUID ishlatiladi.
- Pullik kitoblarni faqat egasi/admin yuklab oladi; shikoyatlar admin paneliga tushadi.

## Dizayn maketlari
`frontend/assets/images/` ichida 4 ta maket ham SVG, ham PNG ko'rinishida bor:
`design-home`, `design-reader`, `design-publish`, `design-chat`.
Galereya: **http://127.0.0.1:8000/design.html**
Haqiqiy sahifalar shu maketlar asosida qilingan.

## Istalgan kompyuter va telfondan kirish ✅

### 1-asosiy doimiy link (Tailscale Funnel)

**https://animal.tail6cc46f.ts.net**

- Domen sotib olish va Cloudflare akkaunti kerak emas; bepul.
- Link reboot/qayta ishga tushirishda **o'zgarmaydi**.
- Sayt, API, login, fayl yuklash va WebSocket-chat ishlaydi ( Braunzer sinovdan o'tgan).
- Funnel sozlamasi `tailscaled` ichida saqlanadi, alohida jarayon kerak emas.

```bash
tailscale funnel status                 # holat
tailscale funnel --https=443 off        # vaqtincha o'chirish
sudo tailscale funnel --bg --yes http://127.0.0.1:8000   # qayta yoqish
```

### 2-zaxira link (Cloudflare quick tunnel) — telefon uchun

Agar `.ts.net` manzili qaysidir mobile tarmoqda ochilmasa, zaxira Cloudflare linkini ishlating.

- Istalgan tarmoqda (Wi-Fi yoki mobil internet) ishlaydi, Tailscale akkaunti talab qilmaydi.
- Link `bookverse-tunnel.service` qayta boshlanganda **o'zgaradi**. Joriy manzil:

```bash
cat backend/.tunnel-url
```

`scripts/start-tunnel.sh` yangi linkni shu faylga yozadi va `test.py` uni avtomatik o'qiydi.
Link vaqtincha ishlamasa, `test.py` uni `FAIL` emas, `SKIP` deb belgilaydi (asosiy link
va barcha funksional sinovlar mustaqil tekshiriladi).

Xizmatni boshqarish:

```bash
systemctl --user status bookverse-tunnel.service
systemctl --user restart bookverse-tunnel.service
```

### Server va avtomatik ishga tushirish

Backend systemd user service sifatida ishga tushirilgan (lingering yoqilgan, shuning uchun
chiqarib yuborilganda ham va reboot dan keyin ham ishlaydi):

```bash
systemctl --user status bookverse.service
systemctl --user restart bookverse.service
journalctl --user -u bookverse.service -f
loginctl show-user $USER | grep Linger   # Linger=yes bo'lishi kerak
```

Mahalliy manzillar ham ishlaydi:
`http://127.0.0.1:8000` (shu kompyuter) va `http://192.168.100.152:8000` (bir Wi-Fi).

> Kompyuter o'chirilsa yoki internet uzilsa, shu kompyuterdagi nusxa vaqtincha ishlamaydi.
> Doimiy ishlash uchun `backend/deploy/deploy.sh` skripti VPS ga o'rnatadi: systemd xizmati
> server qayta ishga tushganda ham avtomatik ishlaydi, Tailscale Funnel esa HTTPS link beradi.
> Batafsil: `backend/deploy/DEPLOY.md`.

### Alwaysdata (24/7 va hisobsiz kompyuter)

VPS o'rniga bepul Alwaysdata ham ishlatiladi: `backend/deploy/alwaysdata/ALWAYSDATA.md`.
Bepul rejada havola `https://<hisob-nomi>.alwaysdata.net` ko'rinishida bo'ladi
(masalan `https://ummat_xazinasi.alwaysdata.net`). `upload.sh` kodi, DB va yuklangan
kitoblarni yuklaydi; `run.sh` esa FastAPI ni Alwaysdata bergan `$IP`/`$PORT` da ishga tushiradi.

### O'z domeningiz bilan (ixtiyoriy, kelajak uchun)

Agar keyinchalik `https://bookverse.uz` kabi brendli link xohlasangiz:

1. Domen sotib olib, DNS'ini Cloudflare ga o'tkazing.
2. `cloudflared tunnel login` va `cloudflared tunnel create bookverse`.
3. `~/.cloudflared/config.yml`:
   ```yaml
   tunnel: <tunnel-uuid>
   credentials-file: /home/bahodirjon/.cloudflared/<tunnel-uuid>.json
   ingress:
     - hostname: bookverse.uz
       service: http://127.0.0.1:8000
     - service: http_status:404
   ```
4. `cloudflared tunnel route dns bookverse bookverse.uz`
5. `cloudflared tunnel run bookverse`

U holda `.env` da `COOKIE_SECURE=true` va `BASE_URL=https://bookverse.uz` qilib,
serverni qayta ishga tushuring. Shunda zaxira quick tunnel kerak bo'lmaydi.

## Muammolarni bartaraf etish
- **Port band:** `--port 8001` bilan ishga tushiring.
- **DB xato:** `bookverse.db` ni o'chirib serverni qayta ishga tushiring (kategoriyalar va sinov akkauntlari qayta yaratiladi; namuna kitoblar qo'shilmaydi).
- **Telefonda `.ts.net` ochilmasa:** zaxira Cloudflare linkini sinab ko'ring (yuqoridagi 2-link).
- **Til tugmalari ishlamasa:** brauzerda Ctrl+F5 (eski JS keshi yuklangan bo'lishi mumkin).
- **Fayl ko'rinmayapti:** `uploads/` papkasining mavjudligi va ruxsatlarini tekshiring.
- **Frontend o'zgarmayapti:** brauzerda Ctrl+F5; server `--reload` bilan ishga tushgan bo'lishi kerak.
