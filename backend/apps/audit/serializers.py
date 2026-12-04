from rest_framework import serializers
from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    actor_email = serializers.EmailField(source="actor.email", read_only=True, default=None)
    actor_code = serializers.CharField(source="actor.user_code", read_only=True, default=None)

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "actor",
            "actor_email",
            "actor_code",
            "actor_role",
            "action",
            "target_model",
            "target_id",
            "old_state",
            "new_state",
            "result",
            "reason",
            "created_at",
        ]
        read_only_fields = fields
