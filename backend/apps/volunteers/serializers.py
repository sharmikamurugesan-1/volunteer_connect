from rest_framework import serializers
from .models import Volunteer


class VolunteerSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    user_code = serializers.CharField(source="user.user_code", read_only=True)
    approval_status = serializers.CharField(source="user.approval_status", read_only=True)

    class Meta:
        model = Volunteer
        fields = [
            "id",
            "volunteer_code",
            "user_code",
            "full_name",
            "email",
            "approval_status",
            "skills_summary",
            "availability_notes",
            "emergency_contact_label",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "volunteer_code", "user_code", "full_name", "email", "approval_status", "created_at", "updated_at"]
