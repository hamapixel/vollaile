import json
from uuid import uuid4
from datetime import timedelta
from django.test import TestCase
from django.contrib.auth import get_user_model
from django.utils import timezone
from accounts.models import Exploitation
from .models import Farm, House, Flock, HatchBatch


class HatchTests(TestCase):
    def setUp(self):
        u=get_user_model().objects.create_user(username="hatch-owner")
        self.client.force_login(u)
        self.e=Exploitation.objects.create(owner=u,name="A",activities=["couvoir","chair"])
        self.house=House.objects.create(farm=Farm.objects.create(exploitation=self.e,name="F"),name="P",capacity=100)
        self.today=timezone.localdate()
        self.receive_data={"request_id":str(uuid4()),"received_date":str(self.today-timedelta(days=25)),"received":100,"rejected":10}
    def post(self,action,data):
        return self.client.post("/api/v1/flocks/hatch/"+action+"/",json.dumps(data),content_type="application/json")
    def setup_batch(self):
        b=self.post("receive",self.receive_data).json()
        self.id=b["id"]
        self.inc={"batch_id":self.id,"incubated":90,"incubator":"C1","incubation_date":str(self.today-timedelta(days=21)),"transfer_date":str(self.today-timedelta(days=3)),"expected_date":str(self.today)}
        self.assertEqual(self.post("incubate",self.inc).status_code,200)
        self.final={"batch_id":self.id,"hatch_date":str(self.today),"viable":80,"nonviable":2,"unhatched":8,"house_id":self.house.pk,"kind":"chair"}
    def test_receive_idempotent(self):
        self.assertEqual(self.post("receive",self.receive_data).status_code,201)
        self.assertEqual(self.post("receive",self.receive_data).status_code,200)
        self.assertEqual(HatchBatch.objects.count(),1)
    def test_receive_invalid(self):
        self.assertEqual(self.post("receive",{**self.receive_data,"rejected":101}).status_code,400)
    def test_incubation(self):
        self.setup_batch()
        self.assertEqual(self.post("incubate",self.inc).status_code,200)
        self.assertEqual(self.post("incubate",{**self.inc,"incubated":91}).status_code,400)
    def test_reading(self):
        self.setup_batch()
        data={"batch_id":self.id,"day":str(self.today),"temperature_tenths":375,"humidity_tenths":600,"turned":True}
        self.assertEqual(self.post("reading",data).status_code,200)
        self.assertEqual(len(self.post("reading",data).json()["readings"]),1)
        self.assertEqual(self.post("reading",{**data,"humidity_tenths":700}).status_code,409)
    def test_mirage(self):
        self.setup_batch()
        data={"batch_id":self.id,"day":str(self.today-timedelta(days=7)),"viable":85,"clear":3,"dead":1,"contaminated":1}
        self.assertEqual(self.post("candle",data).status_code,200)
        self.assertEqual(self.post("candle",{**data,"viable":84}).status_code,400)
    def test_hatch_creates_lot_once(self):
        self.setup_batch()
        r=self.post("finish",self.final)
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.json()["hatch_rate"],91.11)
        self.assertEqual(r.json()["viable_rate"],88.89)
        self.assertEqual(Flock.objects.get().living_count,80)
        self.assertEqual(self.post("finish",self.final).status_code,200)
        self.assertEqual(Flock.objects.count(),1)
    def test_capacity(self):
        self.setup_batch()
        self.house.capacity=50
        self.house.save()
        self.assertEqual(self.post("finish",self.final).status_code,409)
        self.assertFalse(Flock.objects.exists())
    def test_invalid_total(self):
        self.setup_batch()
        self.assertEqual(self.post("finish",{**self.final,"viable":81}).status_code,400)
    def test_zero_viable(self):
        self.setup_batch()
        self.assertEqual(self.post("finish",{**self.final,"viable":0,"nonviable":2,"unhatched":88,"house_id":0}).status_code,200)
        self.assertFalse(Flock.objects.exists())
    def test_isolation_and_disabled(self):
        self.setup_batch()
        other=get_user_model().objects.create_user(username="hatch-other")
        e=Exploitation.objects.create(owner=other,name="B",activities=["couvoir"])
        self.client.force_login(other)
        self.assertEqual(self.post("finish",self.final).status_code,404)
        self.assertEqual(self.client.get("/api/v1/flocks/hatch/").json()["batches"],[])
        e.activities=["chair"];e.save()
        self.assertEqual(self.client.get("/api/v1/flocks/hatch/").status_code,403)
