import json
from datetime import timedelta
from django.contrib.auth import get_user_model
from django.test import TestCase, Client
from django.utils import timezone
from accounts.models import Exploitation
from .models import Farm, House, Flock


class FlockTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.owner = User.objects.create_user(username="+22370000001", password="testing-password")
        self.other = User.objects.create_user(username="+22370000002", password="testing-password")
        self.exploitation = Exploitation.objects.create(owner=self.owner,name="A",activities=["chair","pondeuses"])
        self.other_exploitation = Exploitation.objects.create(owner=self.other,name="B",activities=["chair"])
        self.client.force_login(self.owner)
        self.farm = Farm.objects.create(exploitation=self.exploitation,name="Ferme A")
        self.house = House.objects.create(farm=self.farm,name="Poulailler 1",capacity=100)
        self.foreign_farm = Farm.objects.create(exploitation=self.other_exploitation,name="Ferme B")
        self.foreign_house = House.objects.create(farm=self.foreign_farm,name="Poulailler B",capacity=100)
        self.lot = {"house_id":self.house.pk,"kind":"pondeuses","initial_count":60,"arrival_age":3,
                    "arrival_date":(timezone.localdate()-timedelta(days=5)).isoformat()}

    def post(self, path, data):
        return self.client.post("/api/v1/flocks/"+path+"/", json.dumps(data),content_type="application/json")

    def test_create_farm(self):
        r=self.post("farms",{"name":"Ferme 2","locality":"Bamako"})
        self.assertEqual(r.status_code,201)
        self.assertEqual(Farm.objects.get(pk=r.json()["id"]).exploitation,self.exploitation)

    def test_create_house(self):
        self.assertEqual(self.post("houses",{"farm_id":self.farm.pk,"name":"P2","capacity":200}).status_code,201)

    def test_create_lot_and_age(self):
        r=self.post("lots",self.lot)
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json()["age_days"],8)
        self.assertEqual(r.json()["living_count"],60)
        self.assertTrue(r.json()["reference"].startswith("LOT-"))

    def test_capacity_cumulative(self):
        self.assertEqual(self.post("lots",self.lot).status_code,201)
        self.assertEqual(self.post("lots",self.lot).status_code,409)
        self.assertEqual(Flock.objects.count(),1)

    def test_cross_tenant_house(self):
        self.assertEqual(self.post("lots",{**self.lot,"house_id":self.foreign_house.pk}).status_code,404)

    def test_cross_tenant_farm(self):
        self.assertEqual(self.post("houses",{"farm_id":self.foreign_farm.pk,"name":"P2","capacity":20}).status_code,404)

    def test_overview(self):
        self.post("lots",self.lot)
        r=self.client.get("/api/v1/flocks/overview/?exploitation="+str(self.other_exploitation.pk)).json()
        self.assertEqual(r["living_count"],60)
        self.assertEqual([x["id"] for x in r["farms"]],[self.farm.pk])
        self.assertEqual(r["houses"][0]["occupied"],60)

    def test_anonymous(self):
        self.client.logout()
        self.assertEqual(self.client.get("/api/v1/flocks/overview/").status_code,401)

    def test_future_date(self):
        self.assertEqual(self.post("lots",{**self.lot,"arrival_date":(timezone.localdate()+timedelta(days=1)).isoformat()}).status_code,400)

    def test_invalid_quantity(self):
        for quantity in [0,-1,1.2,True]:
            self.assertEqual(self.post("lots",{**self.lot,"initial_count":quantity}).status_code,400)

    def test_invalid_activity(self):
        self.assertEqual(self.post("lots",{**self.lot,"kind":"couvoir"}).status_code,400)

    def test_csrf(self):
        c=Client(enforce_csrf_checks=True)
        c.force_login(self.owner)
        self.assertEqual(c.post("/api/v1/flocks/farms/",json.dumps({"name":"X"}),content_type="application/json").status_code,403)
