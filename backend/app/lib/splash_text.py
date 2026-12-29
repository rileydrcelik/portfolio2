"""Turns the w_notes note behind the splash text into a list of lines.

Kept free of FastAPI and HTTP so it can be tested on its own.
"""

import html
import re
from typing import Optional

# The note is found by name, so it can be recreated without touching config.
NOTE_TITLE = "splashText"
NOTE_FOLDER = "lists"

# Where one line of the note ends and the next begins.
_LINE_BREAK = re.compile(r"</?(?:p|br|hr|li|ul|ol|h[1-6]|blockquote|pre|div)\b[^>]*>", re.IGNORECASE)
_TAG = re.compile(r"<[^>]+>")


def _same(a: Optional[str], b: str) -> bool:
    return (a or "").strip().casefold() == b.casefold()


def is_splash_note(title: Optional[str], folder: Optional[str]) -> bool:
    return _same(title, NOTE_TITLE) and _same(folder, NOTE_FOLDER)


def lines_from_html(body: str) -> list[str]:
    """Every non-empty line of a note body, as plain text."""
    text = _TAG.sub("", _LINE_BREAK.sub("\n", body or ""))
    lines = (" ".join(line.split()) for line in html.unescape(text).split("\n"))
    return [line for line in lines if line]
