from django.contrib.auth import authenticate, login, logout
from django.db import transaction
from django.middleware.csrf import get_token
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.services import record_audit
from apps.volunteers.models import Volunteer
from .models import ApprovalStatus, User, UserRole
from .permissions import IsAdministrator
from .serializers import (
    LoginSerializer,
    RegisterSerializer,
    RoleApprovalSerializer,
    UserSerializer,
    UserStatusSerializer,
)


class CsrfTokenView(APIView):
    """Issues a CSRF cookie for the SPA before state-changing requests."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"csrfToken": get_token(request)})


class RegisterView(APIView):
    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        requested_role = data["requested_role"]

        if requested_role == UserRole.ADMINISTRATOR:
            record_audit(
                actor=None,
                actor_role="ANONYMOUS",
                action="REGISTER_ADMIN_BLOCKED",
                target_model="User",
                target_id=data["email"],
                old_state=None,
                new_state={"requested_role": requested_role},
                result="REJECTED_FORBIDDEN",
                reason="Self-registration as ADMINISTRATOR is forbidden.",
            )
            return Response(
                {
                    "error": {
                        "code": "FORBIDDEN_ROLE",
                        "message": "Administrator accounts cannot be self-registered.",
                        "details": {},
                    }
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        approval_status = (
            ApprovalStatus.APPROVED if requested_role == UserRole.VOLUNTEER else ApprovalStatus.PENDING
        )

        user = User.objects.create_user(
            username=data["username"],
            email=data["email"],
            password=data["password"],
            full_name=data["full_name"],
            role=requested_role,
            approval_status=approval_status,
        )

        volunteer_profile = None
        if requested_role == UserRole.VOLUNTEER:
            volunteer_profile = Volunteer.objects.create(user=user)

        record_audit(
            actor=user,
            actor_role=user.role,
            action="USER_REGISTERED",
            target_model="User",
            target_id=str(user.id),
            old_state=None,
            new_state={"user_code": user.user_code, "role": user.role, "approval_status": user.approval_status},
            result="SUCCESS",
        )

        return Response(
            {
                "user": UserSerializer(user).data,
                "volunteer_code": volunteer_profile.volunteer_code if volunteer_profile else None,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        identifier = serializer.validated_data["email"].strip()
        password = serializer.validated_data["password"]

        # Allow login by email or username
        lookup_email = identifier.lower()
        if "@" not in identifier:
            matched = User.objects.filter(username__iexact=identifier).first()
            if matched:
                lookup_email = matched.email

        user = authenticate(request, username=lookup_email, password=password)
        if user is None:
            # Check if account exists but is inactive (authenticate returns None for inactive users)
            existing = User.objects.filter(email__iexact=lookup_email).first()
            if existing and not existing.is_active and existing.check_password(password):
                return Response(
                    {
                        "error": {
                            "code": "ACCOUNT_DISABLED",
                            "message": "This account has been deactivated. Contact an administrator.",
                            "details": {},
                        }
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            return Response(
                {
                    "error": {
                        "code": "INVALID_CREDENTIALS",
                        "message": "Invalid email/username or password.",
                        "details": {},
                    }
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if user.approval_status == ApprovalStatus.SUSPENDED:
            return Response(
                {
                    "error": {
                        "code": "ACCOUNT_SUSPENDED",
                        "message": "Your account is currently suspended.",
                        "details": {},
                    }
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        login(request, user)
        return Response({"user": UserSerializer(user).data}, status=status.HTTP_200_OK)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        volunteer_data = None
        if hasattr(user, "volunteer_profile"):
            vp = user.volunteer_profile
            volunteer_data = {
                "id": str(vp.id),
                "volunteer_code": vp.volunteer_code,
                "skills_summary": vp.skills_summary,
                "availability_notes": vp.availability_notes,
            }
        return Response(
            {
                "user": UserSerializer(user).data,
                "volunteer_profile": volunteer_data,
            }
        )


class AdminUserListView(generics.ListCreateAPIView):
    """Admin-only user directory with server-side search, filtering, and user creation."""

    permission_classes = [IsAdministrator]
    serializer_class = UserSerializer
    queryset = User.objects.all().order_by("created_at")
    filterset_fields = ["role", "approval_status", "is_active"]
    search_fields = ["user_code", "username", "email", "full_name"]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        role = data.get("requested_role", UserRole.VOLUNTEER)
        user = User.objects.create_user(
            username=data["username"],
            email=data["email"],
            full_name=data["full_name"],
            password=data["password"],
            role=role,
            approval_status=ApprovalStatus.APPROVED,
            is_staff=(role == UserRole.ADMINISTRATOR),
        )
        if role == UserRole.VOLUNTEER:
            Volunteer.objects.get_or_create(user=user)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class AdminApproveRoleView(APIView):
    permission_classes = [IsAdministrator]

    @transaction.atomic
    def post(self, request, pk):
        target = generics.get_object_or_404(User, pk=pk)
        serializer = RoleApprovalSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        old_state = {"role": target.role, "approval_status": target.approval_status}
        target.role = serializer.validated_data["role"]
        target.approval_status = serializer.validated_data["approval_status"]
        target.save(update_fields=["role", "approval_status", "updated_at"])

        if target.role == UserRole.VOLUNTEER and not hasattr(target, "volunteer_profile"):
            Volunteer.objects.create(user=target)

        record_audit(
            actor=request.user,
            actor_role=request.user.role,
            action="ROLE_APPROVE",
            target_model="User",
            target_id=str(target.id),
            old_state=old_state,
            new_state={"role": target.role, "approval_status": target.approval_status},
            result="SUCCESS",
            reason=serializer.validated_data.get("reason", ""),
        )
        return Response(UserSerializer(target).data)


class AdminUserStatusView(APIView):
    permission_classes = [IsAdministrator]

    @transaction.atomic
    def patch(self, request, pk):
        target = generics.get_object_or_404(User, pk=pk)
        serializer = UserStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        old_state = {"is_active": target.is_active}
        target.is_active = serializer.validated_data["is_active"]
        target.save(update_fields=["is_active", "updated_at"])

        record_audit(
            actor=request.user,
            actor_role=request.user.role,
            action="USER_STATUS_CHANGE",
            target_model="User",
            target_id=str(target.id),
            old_state=old_state,
            new_state={"is_active": target.is_active},
            result="SUCCESS",
            reason=serializer.validated_data.get("reason", ""),
        )
        return Response(UserSerializer(target).data)
