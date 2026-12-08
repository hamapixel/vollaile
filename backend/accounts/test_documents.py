import base64
import io
import json
from PIL import Image
from django.contrib.auth import get_user_model
from django.test import TestCase,Client
from .models import Exploitation

class DocumentSettingsTests(TestCase):
    def setUp(self):
        self.user=get_user_model().objects.create_user(username="docs")
        self.e=Exploitation.objects.create(owner=self.user,name="Ferme A")
        self.client.force_login(self.user)
        self.url="/api/v1/auth/document-settings/"
    def post(self,data):
        return self.client.post(self.url,json.dumps(data),content_type="application/json")
    def test_persist_and_logo(self):
        buf=io.BytesIO()
        Image.new("RGB",(20,20),"green").save(buf,format="PNG")
        logo="data:image/png;base64,"+base64.b64encode(buf.getvalue()).decode()
        r=self.post({"name":"Ferme commerciale","email":"contact@example.com","logo":logo})
        self.assertEqual(r.status_code,200)
        self.e.refresh_from_db()
        self.assertEqual(self.e.document_settings["name"],"Ferme commerciale")
        self.assertTrue(self.e.document_settings["logo"].startswith("data:image/png;base64,"))
    def test_invalid_logo_and_email(self):
        self.assertEqual(self.post({"logo":"data:image/svg+xml;base64,PHN2Zz4="}).status_code,400)
        self.assertEqual(self.post({"logo":"data:image/png;base64,YWJj"}).status_code,400)
        self.assertEqual(self.post({"email":"wrong"}).status_code,400)
    def test_isolation(self):
        other=get_user_model().objects.create_user(username="other-docs")
        b=Exploitation.objects.create(owner=other,name="B")
        self.client.force_login(other)
        self.assertEqual(self.post({"name":"B documents","exploitation_id":self.e.pk}).status_code,200)
        self.e.refresh_from_db();b.refresh_from_db()
        self.assertEqual(self.e.document_settings,{})
        self.assertEqual(b.document_settings["name"],"B documents")
    def test_auth_and_csrf(self):
        self.client.logout()
        self.assertEqual(self.post({}).status_code,401)
        c=Client(enforce_csrf_checks=True)
        c.force_login(self.user)
        self.assertEqual(c.post(self.url,"{}",content_type="application/json").status_code,403)
