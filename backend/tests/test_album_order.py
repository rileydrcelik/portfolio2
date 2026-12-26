import os
import unittest
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import get_db
from app.lib import firebase_auth
from app.models.album_order import AlbumOrder
from app.routes import albums

URL = "/api/albums/order/photo"


class AlbumOrderTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
        AlbumOrder.__table__.create(engine)
        self.addCleanup(engine.dispose)
        session = sessionmaker(bind=engine)

        def db():
            with session() as s:
                yield s

        app = FastAPI()
        app.include_router(albums.router)
        app.dependency_overrides[get_db] = db
        self.client = TestClient(app)

    def put(self, order, email="owner@example.com"):
        """Save as `email`, with only owner@example.com allowed."""
        with patch.dict(os.environ, {"FIREBASE_ALLOWED_EMAILS": "owner@example.com"}), \
                patch.object(firebase_auth, "initialize_firebase_app"), \
                patch.object(firebase_auth.auth, "verify_id_token", return_value={"email": email}):
            return self.client.put(URL, json={"albums": order}, headers={"Authorization": "Bearer t"})

    def saved(self):
        return self.client.get(URL).json()["albums"]

    def test_nothing_saved_reads_as_null(self):
        self.assertIsNone(self.saved())

    def test_admin_saves_and_replaces_the_order(self):
        self.assertEqual(self.put(["nyc", "la"]).status_code, 200)
        self.assertEqual(self.saved(), ["nyc", "la"])
        self.put(["la", "nyc", "la"])
        self.assertEqual(self.saved(), ["la", "nyc"])

    def test_other_google_accounts_cannot_reorder(self):
        self.put(["nyc", "la"])
        self.assertEqual(self.put(["la", "nyc"], email="visitor@example.com").status_code, 403)
        self.assertEqual(self.saved(), ["nyc", "la"])

    def test_signed_out_cannot_reorder(self):
        self.assertIn(self.client.put(URL, json={"albums": ["la"]}).status_code, (401, 422))
        self.assertIsNone(self.saved())


if __name__ == "__main__":
    unittest.main()
