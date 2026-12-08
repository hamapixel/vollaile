from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [("flocks", "0004_hatch")]
    operations = [
        migrations.CreateModel(name="Sale", fields=[
            ("id",models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name="ID")),
            ("request_id",models.UUIDField(unique=True)),
            ("day",models.DateField()),("product",models.CharField(max_length=10)),
            ("unit",models.CharField(max_length=10)),("quantity",models.PositiveIntegerField()),
            ("pack_size",models.PositiveIntegerField(default=1)),("weight_grams",models.PositiveBigIntegerField(default=0)),
            ("unit_price",models.PositiveBigIntegerField()),("total",models.PositiveBigIntegerField()),
            ("customer",models.CharField(blank=True,max_length=120)),("phone",models.CharField(blank=True,max_length=32)),
            ("initial_paid",models.PositiveBigIntegerField(default=0)),("initial_method",models.CharField(blank=True,max_length=16)),
            ("created_at",models.DateTimeField(auto_now_add=True)),
            ("flock",models.ForeignKey(on_delete=django.db.models.deletion.PROTECT,related_name="sales",to="flocks.flock")),
        ]),
        migrations.CreateModel(name="SalePayment", fields=[
            ("id",models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name="ID")),
            ("request_id",models.UUIDField(unique=True)),("day",models.DateField()),("amount",models.PositiveBigIntegerField()),
            ("method",models.CharField(max_length=16)),
            ("sale",models.ForeignKey(on_delete=django.db.models.deletion.PROTECT,related_name="payments",to="flocks.sale")),
        ]),
        migrations.CreateModel(name="Expense", fields=[
            ("id",models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name="ID")),
            ("request_id",models.UUIDField(unique=True)),("day",models.DateField()),
            ("category",models.CharField(max_length=20)),("description",models.CharField(max_length=200)),
            ("amount",models.PositiveBigIntegerField()),("method",models.CharField(max_length=16)),
            ("exploitation",models.ForeignKey(on_delete=django.db.models.deletion.PROTECT,related_name="expenses",to="accounts.exploitation")),
            ("flock",models.ForeignKey(blank=True,null=True,on_delete=django.db.models.deletion.PROTECT,related_name="expenses",to="flocks.flock")),
        ]),
    ]
