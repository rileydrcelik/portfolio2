"""The text under the site title, kept as a list in a w_notes note.

Public, unlike the note picker: it can only ever return the lines of the one
note named in ``lib/splash_text``, never any other note.
"""

import asyncio
import logging
import time

import httpx
from fastapi import APIRouter, HTTPException

from app.lib.splash_text import is_splash_note, lines_from_html
from app.routes.notes_ingest import w_notes_client

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/splash", tags=["splash"])

# How long an edit to the note can take to show, and the most often visitors can
# make us call w_notes. Failures wait this long too, so an outage isn't hammered.
CACHE_SECONDS = 60

_lines: list[str] = []
_expires_at = 0.0
_lock = asyncio.Lock()


async def _fetch_lines() -> list[str]:
    async with w_notes_client() as client:
        response = await client.get("/embed/notes")
        response.raise_for_status()
        # Newest first, so a duplicate name resolves to the latest edited.
        note = next(
            (n for n in response.json() if is_splash_note(n.get("title"), n.get("folder"))),
            None,
        )
        if note is None:
            logger.warning("[splash] the splash text note was not found in w_notes")
            return []
        response = await client.get(f"/embed/notes/{note['id']}")
        response.raise_for_status()
        return lines_from_html(response.json().get("body_html") or "")


@router.get("/text")
async def get_splash_text():
    """The splash lines. Keeps the last good ones if w_notes can't be reached."""
    global _lines, _expires_at
    async with _lock:
        if time.monotonic() >= _expires_at:
            try:
                _lines = await _fetch_lines()
            except (httpx.HTTPError, HTTPException, ValueError) as exc:
                logger.warning("[splash] could not read the splash text: %s", exc)
            _expires_at = time.monotonic() + CACHE_SECONDS
        return {"lines": _lines}
