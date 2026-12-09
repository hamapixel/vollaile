import json
from datetime import timedelta
from django.contrib.auth import get_user_model
from django.test import TestCase,Client
from django.utils import timezone
from .models import Exploitation, SubscriptionDeposit

class PlatformApiTests(TestCase):
    def setUp(self):
        U=get_user_model()
        self.owner=U.objects.create_user(username="+22370000001")
        self.admin=U.objects.create_superuser(username="platform-api",password="Secure!Platform457")
        self.e=Exploitation.objects.create(owner=self.owner,name="Ferme")
        self.client.force_login(self.admin)
    def post(self,path,data):
        return self.client.post("/api/v1/platform/"+path+"/",json.dumps(data),content_type="application/json")
    def test_owner_denied(self):
        self.client.force_login(self.owner)
        self.assertEqual(self.client.get("/api/v1/platform/overview/").status_code,403)
        self.assertEqual(self.post("plans/update",{"code":"monthly","price":1000}).status_code,403)
    def test_create_company(self):
        r=self.post("companies/create",{"name":"Nouvelle ferme","owner":"Test","phone":"70000002","locality":"Bamako","password":"Secure!NewFarm457","activities":["chair"]})
        self.assertEqual(r.status_code,201)
        self.assertTrue(Exploitation.objects.get(name="Nouvelle ferme").owner.check_password("Secure!NewFarm457"))
    def test_price_public(self):
        self.assertEqual(self.post("plans/update",{"code":"monthly","price":5000}).status_code,200)
        self.client.logout()
        self.assertEqual(self.client.get("/api/v1/platform/plans/").json()["plans"][0]["price"],5000)
    def test_deposit_and_duplicate(self):
        p={"action":"deposit","plan":"monthly","until":str(timezone.localdate()+timedelta(days=30)),"amount":5000,"method":"orange","reference":"TX-123","confirmed":True}
        path=f"companies/{self.e.pk}/access"
        self.assertEqual(self.post(path,p).status_code,200)
        self.assertEqual(self.post(path,p).status_code,409)
        self.e.refresh_from_db()
        self.assertEqual(self.e.subscription_plan,"monthly")
        self.assertEqual(SubscriptionDeposit.objects.count(),1)
    def test_csrf_and_confirmation(self):
        c=Client(enforce_csrf_checks=True);c.force_login(self.admin)
        self.assertEqual(c.post("/api/v1/platform/plans/update/","{}",content_type="application/json").status_code,403)
        p={"action":"deposit","plan":"annual","until":str(timezone.localdate()+timedelta(days=365)),"amount":5000,"method":"cash","reference":"A"}
        self.assertEqual(self.post(f"companies/{self.e.pk}/access",p).status_code,400)

    def test_grant_is_not_a_deposit(self):
        p={"action":"grant","plan":"monthly","until":str(timezone.localdate()+timedelta(days=30))}
        self.assertEqual(self.post(f"companies/{self.e.pk}/access",p).status_code,200)
        self.assertEqual(SubscriptionDeposit.objects.count(),0)
        self.assertEqual(self.post(f"companies/{self.e.pk}/access",{"action":"suspend"}).status_code,200)
        self.e.refresh_from_db()
        self.assertTrue(self.e.suspended)
    def test_admin_session_and_owner_login_denied(self):
        self.owner.set_password("Secure!Owner457");self.owner.save()
        self.client.logout()
        self.assertEqual(self.post("login",{"username":self.owner.username,"password":"Secure!Owner457"}).status_code,401)
        self.assertEqual(self.post("login",{"username":self.admin.username,"password":"Secure!Platform457"}).status_code,200)
        self.assertEqual(self.client.get("/api/v1/platform/session/").json()["admin"],self.admin.username)

    def test_company_detail_is_private(self):
        url=f"/api/v1/platform/companies/{self.e.pk}/"
        self.client.force_login(self.owner)
        self.assertEqual(self.client.get(url).status_code,403)
        self.client.logout()
        self.assertEqual(self.client.get(url).status_code,403)
        self.client.force_login(self.admin)
        self.assertEqual(self.client.get("/api/v1/platform/companies/999999/").status_code,404)
    def test_company_detail_deposits_are_scoped(self):
        other=get_user_model().objects.create_user(username="+22370000009")
        b=Exploitation.objects.create(owner=other,name="Other")
        for e,amount,ref in [(self.e,5000,"TEST-A"),(b,8000,"TEST-B")]:
            SubscriptionDeposit.objects.create(exploitation=e,operator=self.admin,plan="monthly",amount=amount,method="cash",reference=ref,access_until=timezone.localdate())
        r=self.client.get(f"/api/v1/platform/companies/{self.e.pk}/")
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.json()["received"],5000)
        self.assertEqual(r.json()["count"],1)
        self.assertEqual([d["reference"] for d in r.json()["deposits"]],["TEST-A"])

    def test_pro_offer_names(self):
        self.client.logout()
        plans=self.client.get("/api/v1/platform/plans/").json()["plans"]
        self.assertEqual([(p["code"],p["name"]) for p in plans],[("monthly","PRO Mensuel"),("annual","PRO Annuel")])
