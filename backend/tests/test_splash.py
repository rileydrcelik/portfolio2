import os
import unittest
from unittest import mock

import httpx

os.environ.setdefault("DATABASE_URL", "postgresql://nobody:x@127.0.0.1:1/none")

from app.lib.splash_text import is_splash_note, lines_from_html
from app.routes import splash

NOTES = [
    {"id": "other", "title": "splashText", "folder": "drafts"},
    {"id": "private", "title": "diary", "folder": "lists"},
    {"id": "right", "title": "splashText", "folder": "lists"},
]


class LinesTests(unittest.TestCase):
    def test_paragraphs_lists_and_breaks(self):
        body = "<p>one</p>\n<ul data-type=\"checkbox\"><li checked><p>two <b>bold</b></p></li><li>three</li></ul><p>four<br/>five</p><p></p>"
        self.assertEqual(lines_from_html(body), ["one", "two bold", "three", "four", "five"])

    def test_entities_are_decoded_after_tags_are_stripped(self):
        self.assertEqual(lines_from_html("<p>a &amp; b&nbsp;&lt;3</p><p>&nbsp;</p>"), ["a & b <3"])

    def test_plain_text_and_empty(self):
        self.assertEqual(lines_from_html("one\ntwo"), ["one", "two"])
        self.assertEqual(lines_from_html(""), [])

    def test_note_match(self):
        self.assertTrue(is_splash_note(" splashtext ", "Lists"))
        self.assertFalse(is_splash_note("splashText", None))


class RouteTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.calls = []
        self.down = False
        splash._lines, splash._expires_at = [], 0.0
        splash._lock = splash.asyncio.Lock()

        def handler(request):
            self.calls.append(request.url.path)
            if self.down:
                return httpx.Response(500)
            if request.url.path == "/embed/notes":
                return httpx.Response(200, json=NOTES)
            return httpx.Response(200, json={"body_html": f"<p>{request.url.path}</p>"})

        patcher = mock.patch.object(splash, "w_notes_client", lambda: httpx.AsyncClient(
            base_url="https://notes.test", transport=httpx.MockTransport(handler)))
        patcher.start()
        self.addCleanup(patcher.stop)

    async def test_reads_only_the_splash_note_and_caches(self):
        expected = {"lines": ["/embed/notes/right"]}
        self.assertEqual(await splash.get_splash_text(), expected)
        self.assertEqual(await splash.get_splash_text(), expected)
        self.assertEqual(self.calls, ["/embed/notes", "/embed/notes/right"])

    async def test_outage_keeps_last_lines_and_is_not_hammered(self):
        await splash.get_splash_text()
        splash._expires_at = 0.0
        self.down = True
        for _ in range(2):
            self.assertEqual(await splash.get_splash_text(), {"lines": ["/embed/notes/right"]})
        self.assertEqual(len(self.calls), 3)


if __name__ == "__main__":
    unittest.main()
