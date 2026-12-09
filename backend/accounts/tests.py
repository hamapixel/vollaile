from datetime import timedelta
from django.utils import timezone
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

    def test_public_registration_cannot_grant_paid_access(self):
        payload = {**self.data, "plan": "annual", "subscription_plan": "annual", "access_until": "2099-12-31", "suspended": False, "is_superuser": True}
        response = self.post("register", payload)
        self.assertEqual(response.status_code, 201)
        farm = Exploitation.objects.get()
        self.assertEqual(farm.subscription_plan, "trial")
        self.assertEqual(farm.access_until, timezone.localdate() + timedelta(days=13))
        self.assertFalse(farm.owner.is_superuser)
        self.assertEqual(response.json()["user"]["exploitation"]["subscription"]["status"], "trial")
        self.assertEqual(self.client.post(f"/api/v1/platform/companies/{farm.pk}/access/", json.dumps({"action": "grant", "plan": "annual", "until": "2099-12-31"}), content_type="application/json", HTTP_X_CSRFTOKEN=response.json()["csrfToken"]).status_code, 403)
        farm.refresh_from_db()
        self.assertEqual(farm.subscription_plan, "trial")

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

    def test_worker_account_lifecycle(self):
        response=self.post("register",self.data)
        token=response.json()["csrfToken"]
        worker={"name":"Fermier A","phone":"70012345","password":"Suivi!Bamako4827"}
        r=self.post("workers/create",worker,token=token)
        self.assertEqual(r.status_code,201)
        wid=r.json()["id"]
        other=Client(enforce_csrf_checks=True)
        csrf=other.get("/api/v1/auth/session/").json()["csrfToken"]
        login=self.post("login",{"phone":worker["phone"],"password":worker["password"]},other,csrf)
        self.assertEqual(login.status_code,200)
        self.assertEqual(login.json()["user"]["role"],"worker")
        self.assertEqual(other.get("/api/v1/auth/workers/").status_code,403)
        self.assertEqual(self.post("workers/change",{"id":wid,"action":"disable"},token=token).status_code,200)
        self.assertIsNone(other.get("/api/v1/auth/session/").json()["user"])
        self.assertEqual(self.post("workers/change",{"id":wid,"action":"reset","password":"Nouveau!Suivi9342"},token=token).status_code,200)
        self.assertIsNone(other.get("/api/v1/auth/session/").json()["user"])

    def test_worker_assignment_validated_by_owner(self):
        from flocks.models import Farm, House
        r=self.post("register",self.data)
        token=r.json()["csrfToken"]
        e=Exploitation.objects.get()
        farm=Farm.objects.create(exploitation=e,name="F1")
        house=House.objects.create(farm=farm,name="P1",capacity=100)
        data={"name":"Fermier","phone":"70012345","password":"Suivi!Bamako4827","scope":f"house:{house.pk}"}
        r=self.post("workers/create",data,token=token)
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json()["scope"],data["scope"])
        wid=r.json()["id"]
        other=Exploitation.objects.create(owner=get_user_model().objects.create_user(username="foreign"),name="Foreign")
        foreign=Farm.objects.create(exploitation=other,name="F2")
        self.assertEqual(self.post("workers/change",{"id":wid,"action":"assign","scope":f"farm:{foreign.pk}"},token=token).status_code,400)
        self.assertEqual(self.post("workers/change",{"id":wid,"action":"assign","scope":"all"},token=token).json()["scope"],"all")


    def test_client_password_change_keeps_session_and_invalidates_old_password(self):
        r = self.post("register", self.data)
        token = r.json()["csrfToken"]
        farm = Exploitation.objects.get()
        farm.access_until = timezone.localdate() - timedelta(days=1)
        farm.save(update_fields=["access_until"])
        other = Client(enforce_csrf_checks=True)
        csrf = other.get("/api/v1/auth/session/").json()["csrfToken"]
        self.assertEqual(self.post("login", self.data, other, csrf).status_code, 200)
        data = {"current_password": self.data["password"], "new_password": "R8!xQ2zV"}
        self.assertEqual(self.post("change-password", {**data, "current_password": "wrong"}, token=token).status_code, 400)
        self.assertEqual(self.post("change-password", {**data, "new_password": "12345678"}, token=token).status_code, 400)
        self.assertEqual(self.post("change-password", {**data, "new_password": "Q7!xZ2a"}, token=token).status_code, 400)
        self.assertEqual(self.client.post("/api/v1/auth/change-password/", json.dumps(data), content_type="application/json").status_code, 403)
        self.assertEqual(self.post("change-password", data, token=token).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/auth/profile/").status_code, 200)
        self.assertEqual(other.get("/api/v1/auth/profile/").status_code, 401)
        farm.owner.refresh_from_db()
        self.assertTrue(farm.owner.check_password(data["new_password"]))
        self.assertFalse(farm.owner.check_password(self.data["password"]))
        self.assertEqual(farm.subscription_plan, "trial")

    def test_worker_can_change_own_password(self):
        r = self.post("register", self.data)
        token = r.json()["csrfToken"]
        worker = {"name":"Fermier B","phone":"70012345","password":"J7!mW3sR"}
        self.assertEqual(self.post("workers/create", worker, token=token).status_code, 201)
        other = Client(enforce_csrf_checks=True)
        csrf = other.get("/api/v1/auth/session/").json()["csrfToken"]
        r = self.post("login", worker, other, csrf)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.post("change-password", {"current_password":worker["password"],"new_password":"U5!nQ8vT","user_id":Exploitation.objects.get().owner_id}, other, r.json()["csrfToken"]).status_code, 200)
        self.assertTrue(Exploitation.objects.get().owner.check_password(self.data["password"]))
        self.assertTrue(get_user_model().objects.get(username="+22370012345").check_password("U5!nQ8vT"))

    def test_anonymous_password_change_denied(self):
        self.assertEqual(self.post("change-password", {"current_password":"test","new_password":"R8!xQ2zV"}).status_code,401)
