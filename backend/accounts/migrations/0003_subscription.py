from django.db import migrations, models
import accounts.models

class Migration(migrations.Migration):
    dependencies=[("accounts","0002_document_settings")]
    operations=[
        migrations.AddField(model_name="exploitation",name="subscription_plan",field=models.CharField(choices=[("trial","Essai"),("monthly","Mensuel"),("annual","Annuel")],default="trial",max_length=16)),
        migrations.AddField(model_name="exploitation",name="access_until",field=models.DateField(default=accounts.models.trial_end)),
        migrations.AddField(model_name="exploitation",name="suspended",field=models.BooleanField(default=False)),
    ]
