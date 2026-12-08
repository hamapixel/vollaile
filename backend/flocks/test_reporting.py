from datetime import timedelta
from uuid import uuid4
from django.test import TestCase
from django.contrib.auth import get_user_model
from django.utils import timezone
from accounts.models import Exploitation
from .models import Farm,House,Flock,DailyRecord,Sale,SalePayment,StockItem,HealthTask


class ReportsTests(TestCase):
    def setUp(self):
        self.user=get_user_model().objects.create_user(username="reports")
        self.client.force_login(self.user)
        self.e=Exploitation.objects.create(owner=self.user,name="A",activities=["pondeuses"])
        h=House.objects.create(farm=Farm.objects.create(exploitation=self.e,name="F"),name="P",capacity=500)
        self.day=timezone.localdate()
        self.lot=Flock.objects.create(house=h,kind="pondeuses",arrival_date=self.day-timedelta(days=3),initial_count=100,living_count=85)
        DailyRecord.objects.create(flock=self.lot,day=self.day-timedelta(days=1),eggs=20,broken=2,losses=3)
        DailyRecord.objects.create(flock=self.lot,day=self.day,eggs=30,broken=2,losses=2,feed_grams=5000)
        self.sale=Sale.objects.create(flock=self.lot,request_id=uuid4(),day=self.day,product="bird",unit="unit",quantity=10,unit_price=100,total=1000,initial_paid=200,initial_method="cash",customer="Client")
    def report(self,**kw):
        return self.client.get("/api/v1/flocks/reports/production/",{"start":str(self.day),"end":str(self.day),**kw})
    def test_period_balances(self):
        r=self.report().json()["totals"]
        self.assertEqual((r["opening"],r["arrivals"],r["closing"],r["sold"],r["losses"],r["saleable_eggs"]),(97,0,85,10,2,28))
    def test_arrival_in_period(self):
        r=self.report(start=str(self.day-timedelta(days=3))).json()["totals"]
        self.assertEqual((r["opening"],r["arrivals"],r["closing"]),(0,100,85))
    def test_invalid_range(self):
        self.assertEqual(self.report(start="bad").status_code,400)
        self.assertEqual(self.report(end=str(self.day+timedelta(days=1))).status_code,400)
    def test_filter(self):
        self.assertEqual(len(self.report(lot_id=self.lot.pk).json()["lots"]),1)
        self.assertEqual(self.report(lot_id=999999).status_code,404)
    def test_alerts(self):
        StockItem.objects.create(exploitation=self.e,name="Aliment",category="feed",balance=0)
        HealthTask.objects.create(flock=self.lot,title="Vaccin",due_date=self.day-timedelta(days=1))
        r=self.client.get("/api/v1/flocks/notifications/").json()
        self.assertEqual(r["count"],3)
        self.assertEqual(r["urgent"],2)
        self.assertEqual({x["kind"] for x in r["items"]},{"stock","health","credit"})
    def test_resolved_alerts(self):
        SalePayment.objects.create(sale=self.sale,request_id=uuid4(),day=self.day,amount=800,method="cash")
        HealthTask.objects.create(flock=self.lot,title="Vaccin",due_date=self.day,completed_date=self.day)
        self.assertEqual(self.client.get("/api/v1/flocks/notifications/").json()["count"],0)
    def test_isolation(self):
        other=get_user_model().objects.create_user(username="reports-other")
        Exploitation.objects.create(owner=other,name="B")
        self.client.force_login(other)
        self.assertEqual(self.report().json()["totals"]["eggs"],0)
        self.assertEqual(self.report(lot_id=self.lot.pk).status_code,404)
        self.assertEqual(self.client.get("/api/v1/flocks/notifications/").json()["count"],0)
