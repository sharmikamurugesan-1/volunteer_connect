from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from .models import ApprovalStatus, User, UserRole


class UserSerializer(serializers.ModelSerializer):
    redirect_portal = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "user_code",
            "username",
            "email",
            "full_name",
            "role",
            "approval_status",
            "is_active",
            "redirect_portal",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class RegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    full_name = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, min_length=8)
    requested_role = serializers.ChoiceField(
        choices=[UserRole.VOLUNTEER, UserRole.ORGANIZER, UserRole.ZONE_LEAD, UserRole.ADMINISTRATOR],
        default=UserRole.VOLUNTEER,
    )

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("A user with this username already exists.")
        return value

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value.lower()

    def validate_password(self, value):
        validate_password(value)
        return value


class LoginSerializer(serializers.Serializer):
    email = serializers.CharField()
    password = serializers.CharField(write_only=True)


class RoleApprovalSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=UserRole.choices)
    approval_status = serializers.ChoiceField(choices=ApprovalStatus.choices)
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class UserStatusSerializer(serializers.Serializer):
    is_active = serializers.BooleanField()
    reason = serializers.CharField(required=False, allow_blank=True, default="")
