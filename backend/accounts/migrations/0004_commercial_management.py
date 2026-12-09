from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion

class Migration(migrations.Migration):
    dependencies=[("accounts","0003_subscription")]
    operations=[
        migrations.CreateModel(name="CommercialPlan",fields=[("code",models.CharField(max_length=16,primary_key=True,serialize=False)),("price",models.PositiveIntegerField(blank=True,null=True))]),
        migrations.CreateModel(name="SubscriptionDeposit",fields=[("id",models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name="ID")),("plan",models.CharField(max_length=16)),("amount",models.PositiveIntegerField()),("method",models.CharField(max_length=16)),("reference",models.CharField(max_length=100)),("access_until",models.DateField()),("created_at",models.DateTimeField(auto_now_add=True)),("exploitation",models.ForeignKey(on_delete=django.db.models.deletion.PROTECT,related_name="deposits",to="accounts.exploitation")),("operator",models.ForeignKey(on_delete=django.db.models.deletion.PROTECT,to=settings.AUTH_USER_MODEL))],options={"constraints":[models.UniqueConstraint(fields=("method","reference"),name="unique_subscription_deposit_reference")]}),
    ]
