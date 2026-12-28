import io
import json
import os
import tempfile
import unittest
import uuid
from unittest.mock import patch

import config


class ListApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp_dir = tempfile.TemporaryDirectory()
        config.DATA_DIR = cls.temp_dir.name
        config.DB_PATH = os.path.join(cls.temp_dir.name, "test.db")
        from main import create_app
        cls.app = create_app()
        cls.app.config.update(TESTING=True)

    @classmethod
    def tearDownClass(cls):
        cls.temp_dir.cleanup()

    def setUp(self):
        from database import execute
        token = uuid.uuid4().hex[:12]
        with self.app.app_context():
            self.user_id = execute(
                "INSERT INTO users(username, email) VALUES(?, ?)",
                (f"tester_{token}", f"{token}@example.test"),
            )
        self.client = self.app.test_client()
        with self.client.session_transaction() as session:
            session["user_id"] = self.user_id

    def test_save_rejects_malformed_episode_progress(self):
        response = self.client.post("/api/list/save", json={
            "mal_id": 123,
            "title": "Sample Anime",
            "current_episode": "not-a-number",
        })

        self.assertEqual(response.status_code, 400)
        self.assertIn("whole number", response.json["error"])

    def test_list_mutations_reject_non_object_payloads_and_invalid_ids(self):
        for endpoint in ("/api/list/save", "/api/list/progress",
                         "/api/list/favorite", "/api/list/delete"):
            with self.subTest(endpoint=endpoint):
                response = self.client.post(endpoint, json=["unexpected"])
                self.assertEqual(response.status_code, 400)

        response = self.client.post("/api/list/save", json={
            "mal_id": -3,
            "title": "Sample Anime",
        })
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json["error"], "Invalid anime id.")

    def test_valid_entry_can_be_saved_and_progressed(self):
        saved = self.client.post("/api/list/save", json={
            "mal_id": 123,
            "title": "Sample Anime",
            "episodes": 12,
            "status": "watching",
            "current_episode": 4,
        })

        self.assertEqual(saved.status_code, 200)
        self.assertTrue(saved.json["ok"])
        self.assertEqual(saved.json["entry"]["current_episode"], 4)

        progressed = self.client.post("/api/list/progress", json={
            "mal_id": 123,
            "delta": 1,
        })
        self.assertEqual(progressed.status_code, 200)
        self.assertEqual(progressed.json["entry"]["current_episode"], 5)

    def test_cache_clear_removes_discovery_cache(self):
        from database import execute, query_one
        with self.app.app_context():
            execute(
                "INSERT INTO discovery_cache(section, data, fetched_at, expires_at) "
                "VALUES(?, ?, ?, ?)",
                ("trending", "[]", 1, 2),
            )

        response = self.client.post("/api/cache/clear")
        self.assertEqual(response.status_code, 200)
        with self.app.app_context():
            self.assertIsNone(query_one(
                "SELECT section FROM discovery_cache WHERE section='trending'"
            ))

    def test_importing_app_does_not_start_scheduler(self):
        from services import scheduler
        self.assertIsNone(scheduler._thread)

    def test_scheduler_refresh_runs_with_flask_database_context(self):
        from flask import has_app_context
        from services import scheduler
        observed_context = []

        def refresh():
            observed_context.append(has_app_context())

        with patch.object(scheduler, "refresh_all_discovery", side_effect=refresh):
            with patch.object(scheduler.time, "sleep", side_effect=SystemExit):
                with self.assertRaises(SystemExit):
                    scheduler._loop(self.app)

        self.assertEqual(observed_context, [True])

    def test_collection_lifecycle_uses_library_entries(self):
        created = self.client.post("/api/collections", json={"name": "Weekend picks"})
        self.assertEqual(created.status_code, 201)
        list_id = created.json["id"]

        duplicate = self.client.post("/api/collections", json={"name": "weekend PICKS"})
        self.assertEqual(duplicate.status_code, 409)

        saved = self.client.post("/api/list/save", json={
            "mal_id": 321,
            "title": "Weekend Anime",
            "episodes": 10,
        })
        self.assertEqual(saved.status_code, 200)

        added = self.client.post(f"/api/collections/{list_id}/items", json={"mal_id": 321})
        self.assertEqual(added.status_code, 200)
        page = self.client.get(f"/collections/{list_id}")
        self.assertEqual(page.status_code, 200)
        self.assertIn(b"Weekend Anime", page.data)
        renamed = self.client.post(
            f"/api/collections/{list_id}/rename", json={"name": "Weekly picks"})
        self.assertEqual(renamed.status_code, 200)
        self.assertEqual(renamed.json["name"], "Weekly picks")
        exported = self.client.get("/profile/export").json
        self.assertEqual(exported["collections"][0]["anime_ids"], [321])

        removed = self.client.delete(f"/api/collections/{list_id}/items/321")
        self.assertEqual(removed.status_code, 200)
        deleted = self.client.delete(f"/api/collections/{list_id}")
        self.assertEqual(deleted.status_code, 200)
        self.assertEqual(self.client.get(f"/collections/{list_id}").status_code, 404)

    def test_collection_export_import_round_trip(self):
        self.client.post("/api/list/save", json={
            "mal_id": 654,
            "title": "Imported Anime",
            "episodes": 8,
        })
        created = self.client.post("/api/collections", json={"name": "On repeat"})
        list_id = created.json["id"]
        self.client.post(f"/api/collections/{list_id}/items", json={"mal_id": 654})
        exported = self.client.get("/profile/export").json

        from database import execute, query_one
        token = uuid.uuid4().hex[:12]
        with self.app.app_context():
            other_user_id = execute(
                "INSERT INTO users(username, email) VALUES(?, ?)",
                (f"importer_{token}", f"{token}@example.test"),
            )
        other_client = self.app.test_client()
        with other_client.session_transaction() as session:
            session["user_id"] = other_user_id
        imported = other_client.post(
            "/profile/import",
            data={"file": (io.BytesIO(json.dumps(exported).encode()), "anilog.json")},
            content_type="multipart/form-data",
        )

        self.assertEqual(imported.status_code, 200)
        self.assertEqual(imported.json["collections_added"], 1)
        with self.app.app_context():
            imported_list = query_one(
                "SELECT id FROM custom_lists WHERE user_id=? AND name='On repeat'",
                (other_user_id,))
        self.assertIsNotNone(imported_list)
        page = other_client.get(f"/collections/{imported_list['id']}")
        self.assertIn(b"Imported Anime", page.data)
        self.assertEqual(other_client.get(f"/collections/{list_id}").status_code, 404)

    def test_home_dashboard_renders_personalized_summary(self):
        from routes import home
        with patch.object(home, "_week_schedule", return_value=[]):
            page = self.client.get("/")

        self.assertEqual(page.status_code, 200)
        self.assertIn(b"Your anime, all in one place", page.data)
        self.assertIn(b"tester_", page.data)
        self.assertIn(b"Episodes watched", page.data)


if __name__ == "__main__":
    unittest.main()
