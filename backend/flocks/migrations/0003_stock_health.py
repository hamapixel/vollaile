from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [("flocks", "0002_dailyrecord_dailyrevision")]
    operations = [
        migrations.CreateModel(
            name="StockItem",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=100)),
                ("category", models.CharField(choices=[("feed","Aliment"),("vaccine","Vaccin"),("medicine","Médicament"),("other","Autre")], max_length=16)),
                ("balance", models.PositiveBigIntegerField(default=0)),
                ("threshold", models.PositiveBigIntegerField(default=0)),
                ("exploitation", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="stock_items", to="accounts.exploitation")),
            ],
            options={"constraints":[models.UniqueConstraint(fields=("exploitation","name"), name="unique_stock_item_name")]},
        ),
        migrations.CreateModel(
            name="StockMovement",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("delta", models.BigIntegerField()),
                ("source", models.CharField(max_length=120)),
                ("notes", models.CharField(blank=True,max_length=200)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("item", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="movements", to="flocks.stockitem")),
            ],
            options={"constraints":[models.UniqueConstraint(fields=("item","source"),name="unique_stock_movement_source"),models.CheckConstraint(condition=~models.Q(delta=0),name="stock_movement_nonzero")]},
        ),
        migrations.CreateModel(
            name="HealthTask",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=120)),
                ("due_date", models.DateField()),
                ("completed_date", models.DateField(blank=True,null=True)),
                ("notes", models.CharField(blank=True,max_length=500)),
                ("quantity", models.PositiveBigIntegerField(default=0)),
                ("flock", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT,related_name="health_tasks",to="flocks.flock")),
                ("item", models.ForeignKey(blank=True,null=True,on_delete=django.db.models.deletion.PROTECT,to="flocks.stockitem")),
            ],
            options={"constraints":[models.UniqueConstraint(fields=("flock","title","due_date"),name="unique_health_task")]},
        ),
        migrations.AddField(model_name="dailyrecord",name="feed_item",field=models.ForeignKey(blank=True,null=True,on_delete=django.db.models.deletion.PROTECT,related_name="daily_records",to="flocks.stockitem")),
    ]
