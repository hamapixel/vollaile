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

    def test_update_house_capacity(self):
        self.assertEqual(self.post("lots",self.lot).status_code,201)
        payload={"house_id":self.house.pk,"name":"P1 modifié","capacity":150}
        self.assertEqual(self.post("houses/update",payload).json()["capacity"],150)
        self.assertEqual(self.post("houses/update",{**payload,"capacity":59}).status_code,409)
        self.house.refresh_from_db()
        self.assertEqual(self.house.capacity,150)
    def test_update_house_cross_tenant(self):
        self.assertEqual(self.post("houses/update",{"house_id":self.foreign_house.pk,"name":"X","capacity":120}).status_code,404)
    def test_chair_cycle_from_day_one(self):
        r=self.post("lots",{**self.lot,"kind":"chair","arrival_age":0,"sale_age":45})
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json()["sale_age"],45)
        self.assertEqual(r.json()["age_days"],5)
        self.assertEqual(self.post("lots/cycle",{"lot_id":r.json()["id"],"kind":"chair","sale_age":50}).json()["sale_age"],50)
    def test_classify_chicks_preserves_lot(self):
        r=self.post("lots",{**self.lot,"kind":"poussins"})
        pk=r.json()["id"]
        updated=self.post("lots/cycle",{"lot_id":pk,"kind":"chair","sale_age":42})
        self.assertEqual(updated.status_code,200)
        self.assertEqual(updated.json()["id"],pk)
        self.assertEqual(updated.json()["living_count"],60)
        self.assertEqual(self.post("lots/cycle",{"lot_id":pk,"kind":"pondeuses","sale_age":None}).status_code,400)
    def test_sale_age_validation(self):
        self.assertEqual(self.post("lots",{**self.lot,"sale_age":45}).status_code,400)
        self.assertEqual(self.post("lots",{**self.lot,"kind":"chair","sale_age":0}).status_code,400)

    def test_chick_only_direct_reception(self):
        u=get_user_model().objects.create_user(username="merchant")
        e=Exploitation.objects.create(owner=u,name="Commerce",activities=["poussins"])
        self.client.force_login(u)
        payload={**self.lot,"house_id":0,"kind":"poussins","strain":"Sasso","initial_count":250}
        self.assertEqual(self.post("lots",{**payload,"strain":""}).status_code,400)
        self.assertFalse(e.farms.exists())
        response=self.post("lots",payload)
        self.assertEqual(response.status_code,201)
        self.assertEqual(response.json()["living_count"],250)
        h=House.objects.get(farm__exploitation=e)
        self.assertEqual(self.post("lots",{**payload,"house_id":h.pk,"strain":"Cobb 500"}).status_code,201)
        self.assertEqual(House.objects.filter(farm__exploitation=e).count(),1)
    def test_direct_reception_restricted_to_merchants(self):
        self.assertEqual(self.post("lots",{**self.lot,"house_id":0}).status_code,400)

    def test_custom_lot_name_preserves_identity(self):
        r=self.post("lots",{**self.lot,"name":"Bande décembre"})
        self.assertEqual(r.status_code,201)
        pk=r.json()["id"]
        reference=r.json()["reference"]
        self.assertEqual(r.json()["name"],"Bande décembre")
        r=self.post("lots/rename",{"lot_id":pk,"name":"  Pondeuses A  "})
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.json()["name"],"Pondeuses A")
        self.assertEqual(r.json()["reference"],reference)
        self.assertEqual(r.json()["living_count"],60)
        self.assertEqual(self.post("lots/rename",{"lot_id":pk,"name":"x"*101}).status_code,400)
        self.assertEqual(self.client.get("/api/v1/flocks/overview/").json()["lots"][0]["name"],"Pondeuses A")
        self.assertEqual(self.post("lots/rename",{"lot_id":pk,"name":""}).json()["name"],"")
    def test_rename_lot_owner_only(self):
        from accounts.models import FarmWorker
        pk=self.post("lots",self.lot).json()["id"]
        self.client.force_login(self.other)
        self.assertEqual(self.post("lots/rename",{"lot_id":pk,"name":"X"}).status_code,404)
        worker=get_user_model().objects.create_user(username="rename-worker")
        FarmWorker.objects.create(user=worker,exploitation=self.exploitation)
        self.client.force_login(worker)
        self.assertEqual(self.post("lots/rename",{"lot_id":pk,"name":"X"}).status_code,403)
