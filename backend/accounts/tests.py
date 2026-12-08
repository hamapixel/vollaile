import json
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase
from .models import Exploitation


class AuthTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client(enforce_csrf_checks=True)
        self.data = {"name": "Mamadou", "phone": "70123456", "password": "Poules!vert4827", "farm": "Ferme A", "activities": ["pondeuses"]}
        self.token = self.client.get("/api/v1/auth/session/").json()["csrfToken"]

    def post(self, path, data, client=None, token=None):
        return (client or self.client).post("/api/v1/auth/" + path + "/", json.dumps(data), content_type="application/json", HTTP_X_CSRFTOKEN=token or self.token)

    def test_registration(self):
        response = self.post("register", self.data)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["user"]["phone"], "+22370123456")
        self.assertEqual(Exploitation.objects.count(), 1)
        self.assertTrue(get_user_model().objects.get().check_password(self.data["password"]))

    def test_duplicate(self):
        self.assertEqual(self.post("register", self.data).status_code, 201)
        other = Client(enforce_csrf_checks=True)
        token = other.get("/api/v1/auth/session/").json()["csrfToken"]
        self.assertEqual(self.post("register", self.data, other, token).status_code, 409)
        self.assertEqual(Exploitation.objects.count(), 1)

    def test_invalid_activity_and_phone(self):
        self.assertEqual(self.post("register", {**self.data, "activities": ["other"]}).status_code, 400)
        self.assertEqual(self.post("register", {**self.data, "phone": "123"}).status_code, 400)
        self.assertEqual(Exploitation.objects.count(), 0)

    def test_weak_password(self):
        self.assertEqual(self.post("register", {**self.data, "password": "123456"}).status_code, 400)

    def test_session_and_logout(self):
        response = self.post("register", self.data)
        self.assertEqual(self.client.get("/api/v1/auth/profile/").status_code, 200)
        self.assertEqual(self.post("logout", {}, token=response.json()["csrfToken"]).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/auth/profile/").status_code, 401)

    def test_login(self):
        self.post("register", self.data)
        other = Client(enforce_csrf_checks=True)
        token = other.get("/api/v1/auth/session/").json()["csrfToken"]
        self.assertEqual(self.post("login", {"phone": self.data["phone"], "password": "wrong"}, other, token).status_code, 401)
        self.assertEqual(self.post("login", self.data, other, token).status_code, 200)

    def test_csrf(self):
        self.assertEqual(self.client.post("/api/v1/auth/register/", json.dumps(self.data), content_type="application/json").status_code, 403)

    def test_isolation(self):
        a = self.post("register", self.data).json()["user"]["exploitation"]
        other = Client(enforce_csrf_checks=True)
        token = other.get("/api/v1/auth/session/").json()["csrfToken"]
        b = self.post("register", {**self.data, "phone": "70123457", "farm": "Ferme B"}, other, token).json()["user"]["exploitation"]
        self.assertNotEqual(a["id"], b["id"])
        self.assertEqual(other.get(f"/api/v1/auth/profile/?exploitation={a['id']}").json()["exploitation"], b)
        self.assertEqual(self.client.get("/api/v1/auth/profile/").json()["exploitation"], a)

    def test_throttle(self):
        for _ in range(10):
            self.assertEqual(self.post("login", {"phone": self.data["phone"], "password": "wrong"}).status_code, 401)
        self.assertEqual(self.post("login", self.data).status_code, 429)
