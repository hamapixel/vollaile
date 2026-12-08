from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [("flocks", "0003_stock_health")]
    operations = [
        migrations.CreateModel(
            name="HatchBatch",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("request_id", models.UUIDField()),
                ("received_date", models.DateField()),
                ("origin", models.CharField(blank=True,max_length=120)),
                ("strain", models.CharField(blank=True,max_length=100)),
                ("received", models.PositiveIntegerField()),
                ("rejected", models.PositiveIntegerField(default=0)),
                ("incubator", models.CharField(blank=True,max_length=100)),
                ("incubated", models.PositiveIntegerField(default=0)),
                ("incubation_date", models.DateField(blank=True,null=True)),
                ("transfer_date", models.DateField(blank=True,null=True)),
                ("expected_date", models.DateField(blank=True,null=True)),
                ("mirage", models.JSONField(blank=True,null=True)),
                ("hatch_date", models.DateField(blank=True,null=True)),
                ("viable", models.PositiveIntegerField(default=0)),
                ("nonviable", models.PositiveIntegerField(default=0)),
                ("unhatched", models.PositiveIntegerField(default=0)),
                ("chick_lot", models.OneToOneField(blank=True,null=True,on_delete=django.db.models.deletion.PROTECT,related_name="hatch_batch",to="flocks.flock")),
                ("exploitation", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT,related_name="hatch_batches",to="accounts.exploitation")),
            ],
            options={"constraints":[
                models.UniqueConstraint(fields=("exploitation","request_id"),name="unique_hatch_request"),
                models.CheckConstraint(condition=models.Q(received__gt=0,rejected__lte=models.F("received")),name="hatch_received_valid"),
                models.CheckConstraint(condition=models.Q(incubated__lte=models.F("received")-models.F("rejected")),name="hatch_incubated_valid"),
                models.CheckConstraint(condition=models.Q(hatch_date__isnull=True)|models.Q(incubated=models.F("viable")+models.F("nonviable")+models.F("unhatched")),name="hatch_final_total"),
            ]},
        ),
        migrations.CreateModel(
            name="HatchReading",
            fields=[
                ("id",models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name="ID")),
                ("day",models.DateField()),
                ("temperature_tenths",models.IntegerField()),
                ("humidity_tenths",models.PositiveIntegerField()),
                ("turned",models.BooleanField(default=False)),
                ("notes",models.CharField(blank=True,max_length=500)),
                ("batch",models.ForeignKey(on_delete=django.db.models.deletion.PROTECT,related_name="readings",to="flocks.hatchbatch")),
            ],
            options={"constraints":[models.UniqueConstraint(fields=("batch","day"),name="unique_hatch_reading_day")]},
        ),
    ]
