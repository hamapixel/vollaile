import json
from datetime import timedelta
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from accounts.models import Exploitation
from .models import Farm, House, Flock, DailyRecord, DailyRevision


class ProductionTests(TestCase):
    def setUp(self):
        user = get_user_model().objects.create_user(username="production")
        self.client.force_login(user)
        self.exploitation = Exploitation.objects.create(owner=user, name="Test", activities=["chair","pondeuses"])
        self.farm = Farm.objects.create(exploitation=self.exploitation, name="F1")
        self.house = House.objects.create(farm=self.farm, name="P1", capacity=100)
        self.day = timezone.localdate()
        self.lot = Flock.objects.create(house=self.house, kind="pondeuses", arrival_date=self.day-timedelta(days=3), initial_count=100, living_count=100)
        self.payload = {"lot_id":self.lot.pk,"day":self.day.isoformat(),"version":0,"eggs":85,"broken":5,"feed_grams":12000,"losses":2}

    def save(self, **kwargs):
        return self.client.post("/api/v1/flocks/daily/save/",json.dumps({**self.payload,**kwargs}),content_type="application/json")

    def living(self):
        self.lot.refresh_from_db()
        return self.lot.living_count

    def test_create(self):
        r=self.save()
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json()["saleable_eggs"],80)
        self.assertEqual(r.json()["laying_rate"],85)
        self.assertEqual(self.living(),98)

    def test_repeat(self):
        self.save()
        self.assertEqual(self.save().status_code,200)
        self.assertEqual(DailyRecord.objects.count(),1)
        self.assertEqual(DailyRevision.objects.count(),1)
        self.assertEqual(self.living(),98)

    def test_correction(self):
        self.save()
        self.assertEqual(self.save(version=1,losses=1).status_code,200)
        self.assertEqual(self.living(),99)
        self.assertEqual(DailyRevision.objects.count(),2)

    def test_stale_version(self):
        self.save()
        self.assertEqual(self.save(losses=3).status_code,409)
        self.assertEqual(self.living(),98)

    def test_cumulative_losses(self):
        self.save()
        self.assertEqual(self.save(day=(self.day-timedelta(days=1)).isoformat(),losses=99).status_code,400)

    def test_broken(self):
        self.assertEqual(self.save(broken=86).status_code,400)

    def test_future(self):
        self.assertEqual(self.save(day=(self.day+timedelta(days=1)).isoformat()).status_code,400)

    def test_before_arrival(self):
        self.assertEqual(self.save(day=(self.day-timedelta(days=4)).isoformat()).status_code,400)

    def test_chair(self):
        self.lot.kind="chair"
        self.lot.save()
        self.assertEqual(self.save().status_code,400)
        r=self.save(eggs=0,broken=0,weighed_count=10,weighed_grams=21000)
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json()["average_weight_grams"],2100)

    def test_weighing(self):
        self.assertEqual(self.save(weighed_count=5).status_code,400)
        self.assertEqual(self.save(weighed_count=101,weighed_grams=1000).status_code,400)

    def test_read_and_summary(self):
        self.save()
        r=self.client.get("/api/v1/flocks/daily/",{"lot_id":self.lot.pk,"day":self.day.isoformat()})
        self.assertEqual(r.json()["record"]["version"],1)
        self.assertEqual(len(r.json()["history"]),1)
        overview=self.client.get("/api/v1/flocks/overview/").json()
        self.assertEqual(overview["today"]["saleable_eggs"],80)
        self.assertEqual(overview["today"]["feed_grams"],12000)
        self.assertEqual(overview["living_count"],98)

    def test_isolation(self):
        user=get_user_model().objects.create_user(username="other-production")
        Exploitation.objects.create(owner=user,name="B")
        self.client.force_login(user)
        self.assertEqual(self.save().status_code,404)
        self.assertEqual(self.client.get("/api/v1/flocks/daily/",{"lot_id":self.lot.pk,"day":self.day.isoformat()}).status_code,404)

    def test_capacity_on_correction(self):
        self.save()
        Flock.objects.create(house=self.house,kind="chair",arrival_date=self.day,initial_count=2,living_count=2)
        self.assertEqual(self.save(version=1,losses=0).status_code,409)

    def test_historical_weighing(self):
        self.save(weighed_count=100,weighed_grams=200000)
        self.assertEqual(self.save(day=(self.day-timedelta(days=1)).isoformat(),losses=1).status_code,409)

    def test_worker_daily_only_and_author(self):
        from accounts.models import FarmWorker
        user=get_user_model().objects.create_user(username="worker")
        FarmWorker.objects.create(user=user,exploitation=self.exploitation)
        self.client.force_login(user)
        self.assertEqual(self.client.get("/api/v1/flocks/overview/").status_code,403)
        self.assertEqual(self.client.get("/api/v1/flocks/finance/").status_code,403)
        self.assertEqual(self.client.get("/api/v1/flocks/daily/context/").status_code,200)
        self.assertNotIn("purchase_cost",self.client.get("/api/v1/flocks/daily/context/").json()["lots"][0])
        response=self.save()
        self.assertEqual(response.status_code,201)
        self.assertEqual(DailyRevision.objects.get().actor,user)
        self.assertEqual(response.json()["author"],"worker")
        self.assertEqual(self.client.get("/api/v1/flocks/daily/summary/",{"day":str(self.day)}).json()["rows"][0]["version"],1)
        self.assertEqual(self.client.post("/api/v1/flocks/farms/",json.dumps({"name":"Interdit"}),content_type="application/json").status_code,403)
    def test_daily_summary_distinguishes_missing_day(self):
        self.save()
        yesterday=self.day-timedelta(days=1)
        response=self.client.get("/api/v1/flocks/daily/summary/",{"day":str(yesterday)})
        self.assertEqual(response.status_code,200)
        self.assertEqual(response.json()["rows"][0]["version"],0)
        self.assertEqual(response.json()["rows"][0]["start_count"],100)
    def test_disabled_worker_and_foreign_lot(self):
        from accounts.models import FarmWorker
        user=get_user_model().objects.create_user(username="worker2")
        worker=FarmWorker.objects.create(user=user,exploitation=self.exploitation)
        self.client.force_login(user)
        other=get_user_model().objects.create_user(username="other-worker-test")
        e=Exploitation.objects.create(owner=other,name="Other")
        f=Farm.objects.create(exploitation=e,name="F2")
        h=House.objects.create(farm=f,name="P2",capacity=100)
        l=Flock.objects.create(house=h,kind="chair",arrival_date=self.day,initial_count=10,living_count=10)
        self.assertEqual(self.save(lot_id=l.pk).status_code,404)
        worker.active=False
        worker.save()
        self.assertEqual(self.save().status_code,403)

    def test_worker_assignment_limits_all_daily_endpoints(self):
        from accounts.models import FarmWorker
        u=get_user_model().objects.create_user(username="assigned-worker")
        other=House.objects.create(farm=self.farm,name="P2",capacity=100)
        w=FarmWorker.objects.create(user=u,exploitation=self.exploitation,house=other)
        self.client.force_login(u)
        base="/api/v1/flocks/daily/"
        self.assertEqual(self.client.get(base+"context/").json()["lots"],[])
        self.assertEqual(self.client.get(base+"summary/",{"day":str(self.day)}).json()["rows"],[])
        self.assertEqual(self.client.get(base,{"lot_id":self.lot.pk,"day":str(self.day)}).status_code,404)
        self.assertEqual(self.save().status_code,404)
        w.house=None
        w.farm=self.farm
        w.save()
        self.assertEqual(self.client.get(base+"context/").json()["lots"][0]["id"],self.lot.pk)
        self.assertEqual(self.save().status_code,201)
