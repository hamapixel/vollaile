from datetime import timedelta
import json
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from .models import Exploitation

class SubscriptionTests(TestCase):
    def setUp(self):
        self.u=get_user_model().objects.create_user(username="subscriber")
        self.e=Exploitation.objects.create(owner=self.u,name="Ferme")
        self.client.force_login(self.u)
    def post(self):
        return self.client.post("/api/v1/flocks/farms/create/",json.dumps({"name":"F"}),content_type="application/json")
    def test_trial(self):
        self.assertEqual(self.e.access_until,timezone.localdate()+timedelta(days=13))
        self.assertTrue(self.e.can_write)
        self.assertEqual(self.client.get("/api/v1/auth/profile/").json()["exploitation"]["subscription"]["status"],"trial")
    def test_expired_read_only(self):
        self.e.access_until=timezone.localdate()-timedelta(days=1);self.e.save()
        self.assertEqual(self.client.get("/api/v1/flocks/overview/").status_code,200)
        self.assertEqual(self.client.post("/api/v1/flocks/daily/save/","{}",content_type="application/json").status_code,403)
        self.assertEqual(self.client.post("/api/v1/auth/document-settings/","{}",content_type="application/json").status_code,403)
    def test_renewal_and_suspension(self):
        self.e.subscription_plan="monthly";self.e.access_until=timezone.localdate();self.e.save()
        self.assertEqual(self.e.access_status,"active")
        self.e.suspended=True;self.e.save()
        self.assertEqual(self.e.access_status,"suspended")
        self.assertEqual(self.client.post("/api/v1/flocks/daily/save/","{}",content_type="application/json").status_code,403)
    def test_admin_isolation(self):
        self.assertEqual(self.client.get("/administration/").status_code,302)
        admin=get_user_model().objects.create_superuser(username="platform",password="Strong-admin!457")
        self.client.force_login(admin)
        self.assertEqual(self.client.get("/administration/").status_code,200)
        self.assertEqual(self.client.get("/api/v1/flocks/overview/").status_code,403)
