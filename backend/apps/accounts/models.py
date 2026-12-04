from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from apps.core.models import TimeStampedModel, generate_next_code


class UserRole(models.TextChoices):
    VOLUNTEER = "VOLUNTEER", "Volunteer"
    ORGANIZER = "ORGANIZER", "Organizer"
    ZONE_LEAD = "ZONE_LEAD", "Zone Lead"
    ADMINISTRATOR = "ADMINISTRATOR", "Administrator"


class ApprovalStatus(models.TextChoices):
    PENDING = "PENDING", "Pending"
    APPROVED = "APPROVED", "Approved"
    REJECTED = "REJECTED", "Rejected"
    SUSPENDED = "SUSPENDED", "Suspended"


class UserManager(BaseUserManager):
    """Manager for custom User with UUID PK and predictable user_code."""

    def create_user(self, username: str, email: str, password: str | None = None, **extra_fields):
        if not email:
            raise ValueError("Users must have an email address.")
        if not username:
            raise ValueError("Users must have a username.")
        email = self.normalize_email(email)
        extra_fields.setdefault("role", UserRole.VOLUNTEER)
        extra_fields.setdefault("approval_status", ApprovalStatus.APPROVED)
        user = self.model(username=username, email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, username: str, email: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault("role", UserRole.ADMINISTRATOR)
        extra_fields.setdefault("approval_status", ApprovalStatus.APPROVED)
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)
        extra_fields.setdefault("full_name", username)
        return self.create_user(username, email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin, TimeStampedModel):
    """Custom Django User model supporting 4 mandatory SRS roles."""

    user_code = models.CharField(max_length=20, unique=True, editable=False, db_index=True)
    username = models.CharField(max_length=150, unique=True)
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150)
    role = models.CharField(max_length=20, choices=UserRole.choices, default=UserRole.VOLUNTEER)
    approval_status = models.CharField(
        max_length=20, choices=ApprovalStatus.choices, default=ApprovalStatus.APPROVED
    )
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username", "full_name"]

    class Meta:
        indexes = [
            models.Index(fields=["role", "approval_status"]),
        ]
        ordering = ["created_at"]

    def save(self, *args, **kwargs):
        if not self.user_code:
            self.user_code = generate_next_code(User, "user_code", "USR")
        super().save(*args, **kwargs)

    @property
    def redirect_portal(self) -> str:
        mapping = {
            UserRole.VOLUNTEER: "/app/volunteer",
            UserRole.ORGANIZER: "/app/organizer",
            UserRole.ZONE_LEAD: "/app/zone",
            UserRole.ADMINISTRATOR: "/app/admin",
        }
        return mapping.get(self.role, "/app/volunteer")

    def __str__(self) -> str:
        return f"{self.user_code} ({self.email} - {self.role})"
