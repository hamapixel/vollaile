from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion

class Migration(migrations.Migration):
    dependencies=[("accounts","0004_commercial_management"),migrations.swappable_dependency(settings.AUTH_USER_MODEL)]
    operations=[migrations.CreateModel(name="FarmWorker",fields=[
        ("id",models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name="ID")),
        ("active",models.BooleanField(default=True)),
        ("created_at",models.DateTimeField(auto_now_add=True)),
        ("exploitation",models.ForeignKey(on_delete=django.db.models.deletion.PROTECT,related_name="workers",to="accounts.exploitation")),
        ("user",models.OneToOneField(on_delete=django.db.models.deletion.PROTECT,related_name="farm_worker",to=settings.AUTH_USER_MODEL)),
    ])]
