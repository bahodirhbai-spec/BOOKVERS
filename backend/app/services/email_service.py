"""Optional email delivery for password recovery.

The platform works without an email server; password recovery is simply marked
as unavailable until SMTP settings are added to `.env`.
"""

import logging
import smtplib
import ssl
from email.message import EmailMessage

from app.config import settings

logger = logging.getLogger("bookverse.email")


def is_configured() -> bool:
    return bool(settings.SMTP_HOST and (settings.SMTP_FROM or settings.SMTP_USER))


def send_password_reset(to_email: str, reset_url: str, username: str) -> bool:
    """Send the password reset link. Returns True when the message was sent."""
    if not is_configured():
        logger.warning("Password reset requested but SMTP is not configured")
        return False

    sender = settings.SMTP_FROM or settings.SMTP_USER
    message = EmailMessage()
    message["Subject"] = "BOOKVERSE — parolni tiklash"
    message["From"] = sender
    message["To"] = to_email
    message.set_content(
        "Assalomu alaykum, {name}!\n\n"
        "BOOKVERSE hisobingiz parolini tiklash uchun quyidagi havolani oching:\n\n"
        "{url}\n\n"
        "Havola {minutes} daqiqa amal qiladi. Agar bu so'rovni siz yubormagan "
        "bo'lsangiz, ushbu xatni e'tiborsiz qoldiring — parolingiz o'zgarmaydi.\n\n"
        "— BOOKVERSE jamoasi".format(
            name=username, url=reset_url, minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES
        )
    )

    try:
        context = ssl.create_default_context()
        if settings.SMTP_SSL:
            server = smtplib.SMTP_SSL(
                settings.SMTP_HOST, settings.SMTP_PORT, context=context, timeout=20
            )
        else:
            server = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20)
            if settings.SMTP_STARTTLS:
                server.starttls(context=context)
        if settings.SMTP_USER:
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(message)
        server.quit()
        return True
    except Exception:  # pragma: no cover - depends on external SMTP service
        logger.exception("Could not send password reset email")
        return False
