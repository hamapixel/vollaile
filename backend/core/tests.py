from unittest.mock import patch
from django.db import DatabaseError
from django.test import TestCase

class HealthTests(TestCase):
    def test_live(self):
        response = self.client.get("/api/v1/health/live/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_ready(self):
        self.assertEqual(self.client.get("/api/v1/health/ready/").json()["database"], "ok")

    def test_database_unavailable(self):
        with patch("core.views.connection.cursor", side_effect=DatabaseError):
            self.assertEqual(self.client.get("/api/v1/health/ready/").status_code, 503)

    def test_post_not_allowed(self):
        self.assertEqual(self.client.post("/api/v1/health/live/").status_code, 405)
