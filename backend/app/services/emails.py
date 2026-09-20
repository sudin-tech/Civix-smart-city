"""Transactional email delivery.

Emails are sent over SMTP via the standard library. When email is not
configured (EMAIL_ENABLED=False, the default for demo/CI), sending is
skipped and the message is logged instead, so the app stays fully
functional offline.
"""

from __future__ import annotations

import asyncio
import logging
import smtplib
from email.message import EmailMessage

from app.core.config import settings

logger = logging.getLogger("civicos.email")


def _send_sync(to_email: str, subject: str, body: str) -> bool:
    if not settings.EMAIL_ENABLED:
        logger.info(
            "Email disabled — would send to <%s>: %s | %s", to_email, subject, body
        )
        return False

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.SMTP_FROM
    message["To"] = to_email
    message.set_content(body)

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
        if settings.SMTP_STARTTLS:
            server.starttls()
        if settings.SMTP_USER:
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(message)
    return True


async def send_email(to_email: str, subject: str, body: str) -> bool:
    """Send a plain-text email, never blocking the event loop."""
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(None, _send_sync, to_email, subject, body)