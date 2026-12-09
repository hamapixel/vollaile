from django.db import migrations, models

class Migration(migrations.Migration):
    dependencies=[("flocks","0005_finance")]
    operations=[migrations.AddField(model_name="flock",name="sale_age",field=models.PositiveIntegerField(null=True,blank=True))]
