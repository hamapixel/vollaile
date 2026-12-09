from django.db import migrations, models

class Migration(migrations.Migration):
    dependencies = [("flocks", "0007_dailyrevision_actor")]
    operations = [migrations.AddField(model_name="flock", name="name", field=models.CharField(blank=True, default="", max_length=100))]
