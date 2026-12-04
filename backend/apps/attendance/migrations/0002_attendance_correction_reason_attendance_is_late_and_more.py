import uuid
from django.db import migrations, models


def populate_qr_tokens(apps, schema_editor):
    Attendance = apps.get_model("attendance", "Attendance")
    for row in Attendance.objects.all():
        row.qr_token = uuid.uuid4()
        row.save(update_fields=["qr_token"])


class Migration(migrations.Migration):

    dependencies = [
        ("attendance", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="attendance",
            name="correction_reason",
            field=models.TextField(blank=True, default=""),
        ),
        migrations.AddField(
            model_name="attendance",
            name="is_late",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="attendance",
            name="qr_token",
            field=models.UUIDField(null=True, editable=False),
        ),
        migrations.RunPython(populate_qr_tokens, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="attendance",
            name="qr_token",
            field=models.UUIDField(db_index=True, default=uuid.uuid4, editable=False, unique=True),
        ),
    ]
