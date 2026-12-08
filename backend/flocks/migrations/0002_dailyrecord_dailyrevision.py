from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [("flocks", "0001_initial")]
    operations = [
        migrations.CreateModel(
            name="DailyRecord",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("day", models.DateField()),
                ("eggs", models.PositiveIntegerField(default=0)),
                ("broken", models.PositiveIntegerField(default=0)),
                ("feed_grams", models.PositiveBigIntegerField(default=0)),
                ("losses", models.PositiveIntegerField(default=0)),
                ("weighed_count", models.PositiveIntegerField(default=0)),
                ("weighed_grams", models.PositiveBigIntegerField(default=0)),
                ("notes", models.CharField(blank=True, max_length=500)),
                ("version", models.PositiveIntegerField(default=1)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("flock", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="daily_records", to="flocks.flock")),
            ],
            options={"constraints": [
                models.UniqueConstraint(fields=("flock", "day"), name="unique_flock_day"),
                models.CheckConstraint(condition=models.Q(broken__lte=models.F("eggs")), name="daily_broken_within_eggs"),
                models.CheckConstraint(condition=models.Q(weighed_count=0, weighed_grams=0) | models.Q(weighed_count__gt=0, weighed_grams__gt=0), name="daily_weighing_consistent"),
            ]},
        ),
        migrations.CreateModel(
            name="DailyRevision",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("version", models.PositiveIntegerField()),
                ("snapshot", models.JSONField()),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("record", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="revisions", to="flocks.dailyrecord")),
            ],
            options={"constraints": [models.UniqueConstraint(fields=("record", "version"), name="unique_daily_revision")]},
        ),
    ]
