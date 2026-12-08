from django.db import migrations, models

class Migration(migrations.Migration):
    dependencies = [("accounts","0001_initial")]
    operations = [migrations.AddField(model_name="exploitation",name="document_settings",field=models.JSONField(blank=True,default=dict))]
