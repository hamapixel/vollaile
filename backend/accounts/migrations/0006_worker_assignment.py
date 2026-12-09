from django.db import migrations, models
import django.db.models.deletion

class Migration(migrations.Migration):
    dependencies=[("accounts","0005_farmworker"),("flocks","0007_dailyrevision_actor")]
    operations=[
        migrations.AddField(model_name="farmworker",name="farm",field=models.ForeignKey(null=True,blank=True,on_delete=django.db.models.deletion.PROTECT,related_name="assigned_workers",to="flocks.farm")),
        migrations.AddField(model_name="farmworker",name="house",field=models.ForeignKey(null=True,blank=True,on_delete=django.db.models.deletion.PROTECT,related_name="assigned_workers",to="flocks.house")),
    ]
