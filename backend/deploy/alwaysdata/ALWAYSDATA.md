# Alwaysdata ga joylashtirish (24/7, bepul)

Bu yerda sayt sizning kompyuteringizga bog'liq bo'lmaydi. Alwaysdata bepul rejasi
veb-ilovalarni 24/7 ishlatadi, karta talab qilmaydi.

## Muhim cheklovlar

- Bepul rejada faqat `hisob.alwaysdata.net` manzili ishlatiladi. Shuning uchun
  havola: `https://ummat_xazinasi.alwaysdata.net` (agar bu nom bo'sh bo'lsa).
- Disk: 1 GB, RAM: 256 MB, CPU: 1/4. Kutubxona va kichik loyiha uchun yetarli.
- Hisob **har 120 kunda bir marta** admin panelga kirishni talab qiladi; aks holda
  vaqtincha to'xtatiladi. Kirish bilan darhol qayta ishlaydi.
- `chat` WebSocket ishlashi uchun saytning **inactivity time** qiymatini `0` qilish kerak.

> Agar `ummat_xazinasi` nomi qabul qilinmasa (ba'zi panellar `_` o'rniga `-` talab
> qiladi), `ummat-xazinasi` dan foydalaning. Menga qaysi nom bo'lganini ayting,
> shunga moslashtiraman.

## 1-siz bajaradigan ish (5 daqiqa)

1. https://www.alwaysdata.com/en/register/ → email va parol bilan ro'yxatdan o'ting,
   emailni tasdiqlang.
2. https://admin.alwaysdata.com ga kiring.
3. **Subscriptions → Open a new account**:
   - Name: `ummat_xazinasi` (yoki `ummat-xazinasi`)
   - Location: **Public Cloud**
   - Plan: **Free (0 €)**
4.Hisob ochilgach, **Remote access → SSH** bo'limida menga kirish berish uchun
   quyidagi kalitni **SSH keys** ga qo'shing:

```text
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIJFuFnr4GGipoRyjwgWVr/ngkJjmjXMi2CrQFo/Ll4mA bookverse-alwaysdata
```

   Alternativa: SSH parolli kirishni yoqib, vaqtinchalik parolni menga bering
   (kalit tavsiya etiladi).

5. Menga faqat shuni yozing:

```text
Alwaysdata hisob nomi: ummat_xazinasi
SSH kaliti qo'shildi: ha
```

## 2-men bajaradigan ish

- `deploy/alwaysdata/upload.sh` orqali kod, DB, yuklangan kitoblar va `.env` ni yuklayman;
- Alwaysdata dagi Python muhitiga kerakli paketlarni o'rnataman;
- panelda **Web → Sites → Add a site** ni shunday sozlayman:

| Maydon | Qiymat |
|---|---|
| Address | `ummat_xazinasi.alwaysdata.net` |
| Type | **User program** |
| Command | `/home/ummat_xazinasi/www/bookverse/backend/deploy/alwaysdata/run.sh` |
| Working directory | `/home/ummat_xazinasi/www/bookverse/backend` |
| Advanced → Inactivity time | `0` (chat uchun) |

- saytni restart qilib, `/health` va to'liq `test.py` ni ishga tushiraman.

Natijada doimiy havola:

```text
https://ummat_xazinasi.alwaysdata.net
```

## Qo'lda tekshirish

```bash
curl -s https://ummat_xazinasi.alwaysdata.net/health
cd /home/bahodirjon/BOOKVERSE/backend
./venv/bin/python test.py https://ummat_xazinasi.alwaysdata.net https://ummat_xazinasi.alwaysdata.net
```

`35 passed, 0 failed` bo'lishi kerak.

## Loglar

Alwaysdata panel: **Web → Sites → site → Logs**, yoki SSH orqali:

```bash
ls ~/admin/logs/sites/
tail -f ~/admin/logs/sites/<site-id>.log
```
