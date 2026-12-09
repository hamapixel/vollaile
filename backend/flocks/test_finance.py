import json
from uuid import uuid4
from datetime import timedelta
from django.test import TestCase
from django.contrib.auth import get_user_model
from django.utils import timezone
from accounts.models import Exploitation
from .models import Farm, House, Flock, Sale, SalePayment, Expense, DailyRecord


class FinanceTests(TestCase):
    def setUp(self):
        user=get_user_model().objects.create_user(username="finance-owner")
        self.client.force_login(user)
        self.e=Exploitation.objects.create(owner=user,name="A",activities=["pondeuses","chair"])
        h=House.objects.create(farm=Farm.objects.create(exploitation=self.e,name="F"),name="P",capacity=200)
        self.day=timezone.localdate()
        self.lot=Flock.objects.create(house=h,kind="pondeuses",arrival_date=self.day-timedelta(days=2),initial_count=100,living_count=100)
        self.payload={"lot_id":self.lot.pk,"request_id":str(uuid4()),"product":"bird","unit":"unit","quantity":10,"unit_price":2500,"initial_paid":25000,"initial_method":"cash"}
    def post(self,path,data):
        return self.client.post("/api/v1/flocks/"+path+"/",json.dumps(data),content_type="application/json")
    def sell(self,**kw):
        return self.post("finance/sales",{**self.payload,**kw})
    def daily(self,**kw):
        return self.post("daily/save",{"lot_id":self.lot.pk,"day":str(self.day),"version":0,**kw})
    def test_bird_sale_and_retry(self):
        self.assertEqual(self.sell().status_code,201)
        self.assertEqual(self.sell().status_code,200)
        self.lot.refresh_from_db()
        self.assertEqual(self.lot.living_count,90)
        self.assertEqual(Sale.objects.count(),1)
    def test_stock_limit(self):
        self.assertEqual(self.sell(quantity=101,initial_paid=0,customer="Client").status_code,409)
        self.assertFalse(Sale.objects.exists())
    def test_weight_sale(self):
        r=self.sell(unit="kg",quantity=2,weight_grams=4200,unit_price=2500,initial_paid=10500)
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json()["total"],10500)
    def test_egg_sale_and_correction(self):
        self.assertEqual(self.daily(eggs=100,broken=10).status_code,201)
        r=self.sell(product="egg",unit="plateau",pack_size=30,quantity=2,unit_price=2000,initial_paid=4000)
        self.assertEqual(r.status_code,201)
        self.assertEqual(self.client.get("/api/v1/flocks/stock/").json()["eggs_available"],30)
        self.assertEqual(self.daily(version=1,eggs=50).status_code,409)
        self.assertEqual(DailyRecord.objects.get().eggs,100)
    def test_egg_overstock(self):
        self.assertEqual(self.sell(product="egg",quantity=1,unit_price=100,initial_paid=100).status_code,409)
    def test_daily_after_sale(self):
        self.sell()
        r=self.daily(losses=2)
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json()["sold_count"],10)
        self.assertEqual(r.json()["end_count"],88)
        self.lot.refresh_from_db()
        self.assertEqual(self.lot.living_count,88)
    def test_credit_requires_customer(self):
        self.assertEqual(self.sell(initial_paid=0).status_code,400)
    def test_payment_and_retry(self):
        s=self.sell(initial_paid=10000,customer="Client").json()
        payload={"sale_id":s["id"],"request_id":str(uuid4()),"amount":5000,"method":"orange"}
        r=self.post("finance/payments",payload)
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json()["due"],10000)
        self.assertEqual(self.post("finance/payments",payload).status_code,200)
        self.assertEqual(SalePayment.objects.count(),1)
        self.assertEqual(self.post("finance/payments",{**payload,"request_id":str(uuid4()),"amount":10001}).status_code,409)
    def test_expense_and_summary(self):
        self.sell()
        data={"request_id":str(uuid4()),"category":"feed","description":"Aliment","amount":5000,"method":"cash","lot_id":self.lot.pk}
        self.assertEqual(self.post("finance/expenses",data).status_code,201)
        self.assertEqual(self.post("finance/expenses",data).status_code,200)
        self.assertEqual(Expense.objects.count(),1)
        r=self.client.get("/api/v1/flocks/finance/").json()
        self.assertEqual(r["today"],{"revenue":25000,"received":25000,"expenses":5000})
    def test_isolation(self):
        s=self.sell().json()
        u=get_user_model().objects.create_user(username="finance-other")
        Exploitation.objects.create(owner=u,name="B",activities=["chair"])
        self.client.force_login(u)
        self.assertEqual(self.sell().status_code,404)
        self.assertEqual(self.post("finance/payments",{"sale_id":s["id"]}).status_code,404)
        self.assertEqual(self.client.get("/api/v1/flocks/finance/").json()["sales"],[])

    def test_report_period_and_payment_date(self):
        sale=self.sell(initial_paid=10000,customer="Client").json()
        Sale.objects.filter(pk=sale["id"]).update(day=self.day-timedelta(days=1))
        self.post("finance/payments",{"sale_id":sale["id"],"request_id":str(uuid4()),"amount":5000,"method":"cash"})
        self.post("finance/expenses",{"request_id":str(uuid4()),"category":"feed","description":"Aliment","amount":1000,"method":"cash","lot_id":self.lot.pk})
        result=self.client.get("/api/v1/flocks/finance/report/",{"start":str(self.day),"end":str(self.day)})
        self.assertEqual(result.status_code,200)
        r=result.json()
        self.assertEqual((r["revenue"],r["received"],r["expenses"],r["net"]),(0,5000,1000,4000))
        self.assertEqual(r["days"][0]["received"],5000)
        self.assertEqual(r["lots"][0]["expenses"],1000)

    def test_report_rejects_invalid_range(self):
        path="/api/v1/flocks/finance/report/"
        self.assertEqual(self.client.get(path,{"start":"invalid","end":str(self.day)}).status_code,400)
        self.assertEqual(self.client.get(path,{"start":str(self.day),"end":str(self.day+timedelta(days=1))}).status_code,400)
        self.assertEqual(self.client.get(path,{"start":str(self.day-timedelta(days=366)),"end":str(self.day)}).status_code,400)

    def test_report_isolation(self):
        self.sell()
        u=get_user_model().objects.create_user(username="report-other")
        Exploitation.objects.create(owner=u,name="B")
        self.client.force_login(u)
        r=self.client.get("/api/v1/flocks/finance/report/",{"start":str(self.day),"end":str(self.day)}).json()
        self.assertEqual(r["revenue"],0)
        self.assertEqual(r["lots"],[])

    def test_chick_carton_and_unit_ledger(self):
        self.lot.kind="poussins"
        self.lot.strain="Sasso"
        self.lot.save()
        result=self.sell(unit="carton",quantity=2,pack_size=30,unit_price=12000,initial_paid=24000)
        self.assertEqual(result.status_code,201)
        self.assertEqual(result.json()["strain"],"Sasso")
        self.assertEqual(self.sell(unit="carton",quantity=2,pack_size=30,unit_price=12000,initial_paid=24000).status_code,200)
        self.assertEqual(self.sell(request_id=str(uuid4()),quantity=5,unit_price=500,initial_paid=2500).status_code,201)
        record=self.daily(losses=2)
        self.assertEqual(record.status_code,201)
        self.assertEqual(record.json()["sold_count"],65)
        self.assertEqual(record.json()["end_count"],33)
        self.lot.refresh_from_db()
        self.assertEqual(self.lot.living_count,33)
        lot=self.client.get("/api/v1/flocks/finance/").json()["lots"][0]
        self.assertEqual((lot["sold_count"],lot["losses"],lot["living_count"]),(65,2,33))
    def test_chick_carton_stock_limit_and_kind(self):
        p=dict(unit="carton",quantity=2,pack_size=60,unit_price=1000,initial_paid=2000)
        self.assertEqual(self.sell(**p).status_code,400)
        self.lot.kind="poussins"
        self.lot.strain="Cobb 500"
        self.lot.save()
        self.assertEqual(self.sell(**p).status_code,409)
        self.assertFalse(Sale.objects.exists())
    def test_chick_carton_report_counts_individuals(self):
        self.lot.kind="poussins"
        self.lot.strain="Cobb 500"
        self.lot.save()
        self.assertEqual(self.sell(unit="carton",quantity=2,pack_size=20,unit_price=5000,initial_paid=10000).status_code,201)
        from .finance import sold_birds
        self.assertEqual(sold_birds(self.lot),40)
        self.assertEqual(self.daily(losses=1).json()["end_count"],59)
        report=self.client.get("/api/v1/flocks/reports/production/",{"start":str(self.day),"end":str(self.day)}).json()
        self.assertEqual(report["totals"]["sold"],40)
        self.assertEqual(report["totals"]["closing"],59)
        self.assertEqual(report["days"][0]["sold"],40)
