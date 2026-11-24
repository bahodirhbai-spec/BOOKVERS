# VPS ga joylashtirish

Maqsar: sayt sizning kompyuteringiz o'chganida ham ishlaydi.

## Kerakli narsalar

1. Ubuntu/Debian VPS (SSH kirish huquqi, root yoki `sudo`).
2. Tailscale hisobidan **auth key**:
   - Tailscale admin panel → **Settings → Keys → Generate auth key**
   - "Reusable" va "Ephemeral" o'chirilgan bo'lishi kerak.
   - Kalit faqat bir marta ko'rinadi.

## Avtomatik o'rnatish

`deploy/deploy.sh` skripti hamma narsani qiladi:

- Python, venv va kerakli paketlarni o'rnatadi;
- `bookverse` foydalanuvchisini yaratadi;
- loyihani `/opt/bookverse` ga ko'chiradi;
- systemd xizmatini yoqadi (server qayta ishga tushganda ham avtomatik);
- VPS ni Tailscale tarmog'iga qo'shadi va Funnel orqali HTTPS link ochadi;
- `.env` dagi `BASE_URL` ni yangi link bilan yangilaydi;
- `/health` ni tekshiradi.

VPS da, root sifatida:

```bash
export TAILSCALE_AUTH_KEY="tskey-..."
./deploy/deploy.sh /path/to/BOOKVERSE
```

Loyihani VPS ga avval ko'chirgan bo'lsangiz, `SRC` ni moslashtiring.

## Joylashtirgandan keyin

```bash
cd /opt/bookverse/backend
./venv/bin/python test.py https://BOOKVERSE-DNS.ts.net https://BOOKVERSE-DNS.ts.net
```

Natija: `35 passed, 0 failed` bo'lishi kerak.

Asosiy link endi sizning kompyuteringizga bog'liq emas:

```text
https://bookverse.<tailnet>.ts.net
```

## Xizmatni boshqarish

```bash
systemctl status bookverse
systemctl restart bookverse
tailscale funnel status
journalctl -u bookverse -n 80 --no-pager
```

## E'tibor

- `.env` va `bookverse.db` git ga kirmaydi (`.gitignore`); ularning to'liq zaxirasi
  `backups/` papkasida saqlanadi.
- Yangi VPS linki eski `.ts.net` linkini almashtiradi. Eski linkni o'chirish uchun
  mahalliy kompyuterdagi `bookverse.service` va `bookverse-tunnel.service` ni
  to'xtatish mumkin.
