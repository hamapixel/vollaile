from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True
    dependencies = [("accounts", "0001_initial")]
    operations = [
        migrations.CreateModel(
            name="Farm",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=100)),
                ("locality", models.CharField(blank=True, max_length=100)),
                ("exploitation", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="farms", to="accounts.exploitation")),
            ],
            options={"constraints": [models.UniqueConstraint(fields=("exploitation", "name"), name="unique_farm_name")]},
        ),
        migrations.CreateModel(
            name="House",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=100)),
                ("capacity", models.PositiveIntegerField()),
                ("farm", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="houses", to="flocks.farm")),
            ],
            options={"constraints": [
                models.UniqueConstraint(fields=("farm", "name"), name="unique_house_name"),
                models.CheckConstraint(condition=models.Q(capacity__gt=0), name="house_capacity_positive"),
            ]},
        ),
        migrations.CreateModel(
            name="Flock",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("kind", models.CharField(choices=[("chair","Poulets de chair"),("pondeuses","Poules pondeuses"),("poussins","Poussins")], max_length=16)),
                ("strain", models.CharField(blank=True, max_length=100)),
                ("arrival_date", models.DateField()),
                ("arrival_age", models.PositiveIntegerField(default=0)),
                ("initial_count", models.PositiveIntegerField()),
                ("living_count", models.PositiveIntegerField()),
                ("origin", models.CharField(blank=True, max_length=120)),
                ("purchase_cost", models.PositiveBigIntegerField(default=0)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("house", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="flocks", to="flocks.house")),
            ],
            options={"constraints": [
                models.CheckConstraint(condition=models.Q(initial_count__gt=0), name="flock_initial_positive"),
                models.CheckConstraint(condition=models.Q(living_count__lte=models.F("initial_count")), name="flock_living_within_initial"),
                models.CheckConstraint(condition=models.Q(kind__in=["chair","pondeuses","poussins"]), name="flock_kind_valid"),
            ]},
        ),
    ]
