import json
from uuid import uuid4
from django.test import TestCase
from django.contrib.auth import get_user_model
from django.utils import timezone
from accounts.models import Exploitation
from .models import Farm, House, Flock, StockItem, StockMovement, DailyRecord


class InventoryTests(TestCase):
    def setUp(self):
        user=get_user_model().objects.create_user(username="stock-owner")
        self.client.force_login(user)
        self.e=Exploitation.objects.create(owner=user,name="A",activities=["pondeuses"])
        farm=Farm.objects.create(exploitation=self.e,name="F")
        house=House.objects.create(farm=farm,name="P",capacity=100)
        self.lot=Flock.objects.create(house=house,kind="pondeuses",arrival_date=timezone.localdate(),initial_count=100,living_count=100)
        self.item=StockItem.objects.create(exploitation=self.e,name="Aliment",category="feed")
        self.day=timezone.localdate().isoformat()
        self.move={"item_id":self.item.pk,"delta":50000,"request_id":str(uuid4()),"notes":"Achat"}
    def post(self,path,data):
        return self.client.post("/api/v1/flocks/"+path+"/",json.dumps(data),content_type="application/json")
    def balance(self,item=None):
        item=item or self.item
        item.refresh_from_db()
        return item.balance
    def daily(self,**kw):
        return self.post("daily/save",{"lot_id":self.lot.pk,"day":self.day,"version":0,"feed_item_id":self.item.pk,"feed_grams":12000,**kw})
    def test_create(self):
        self.assertEqual(self.post("stock/items",{"name":"Vaccin","category":"vaccine","threshold":5}).status_code,201)
    def test_move_repeat(self):
        self.assertEqual(self.post("stock/move",self.move).status_code,201)
        self.assertEqual(self.post("stock/move",self.move).status_code,200)
        self.assertEqual(self.balance(),50000)
        self.assertEqual(StockMovement.objects.count(),1)
    def test_negative(self):
        self.assertEqual(self.post("stock/move",{**self.move,"delta":-1}).status_code,400)
        self.assertEqual(self.balance(),0)
    def test_daily_and_correction(self):
        self.post("stock/move",self.move)
        self.assertEqual(self.daily().status_code,201)
        self.assertEqual(self.balance(),38000)
        self.assertEqual(self.daily().status_code,200)
        self.assertEqual(self.daily(version=1,feed_grams=10000).status_code,200)
        self.assertEqual(self.balance(),40000)
        self.assertEqual(StockMovement.objects.count(),3)
    def test_daily_insufficient_atomic(self):
        self.assertEqual(self.daily(losses=2).status_code,400)
        self.assertFalse(DailyRecord.objects.exists())
        self.lot.refresh_from_db()
        self.assertEqual(self.lot.living_count,100)
    def test_daily_switch(self):
        self.post("stock/move",self.move)
        other=StockItem.objects.create(exploitation=self.e,name="Croissance",category="feed",balance=30000)
        self.daily()
        self.assertEqual(self.daily(version=1,feed_item_id=other.pk).status_code,200)
        self.assertEqual(self.balance(),50000)
        self.assertEqual(self.balance(other),18000)
    def test_health_completion(self):
        task=self.post("health/tasks",{"lot_id":self.lot.pk,"title":"Vaccination","due_date":self.day}).json()
        vaccine=StockItem.objects.create(exploitation=self.e,name="Vaccin",category="vaccine",balance=100)
        data={"task_id":task["id"],"item_id":vaccine.pk,"quantity":20}
        self.assertEqual(self.post("health/complete",data).json()["status"],"done")
        self.assertEqual(self.post("health/complete",data).status_code,200)
        self.assertEqual(self.balance(vaccine),80)
    def test_isolation(self):
        user=get_user_model().objects.create_user(username="stock-other")
        Exploitation.objects.create(owner=user,name="B")
        self.client.force_login(user)
        self.assertEqual(self.post("stock/move",self.move).status_code,404)
        self.assertEqual(self.client.get("/api/v1/flocks/stock/").json()["items"],[])
        self.assertEqual(self.post("health/tasks",{"lot_id":self.lot.pk,"title":"Vaccination","due_date":self.day}).status_code,404)
    def test_eggs(self):
        self.daily(feed_item_id=0,feed_grams=0,eggs=50,broken=3)
        self.assertEqual(self.client.get("/api/v1/flocks/stock/").json()["eggs_produced"],47)
