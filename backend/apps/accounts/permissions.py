from rest_framework import permissions
from .models import ApprovalStatus, UserRole


class IsApprovedUser(permissions.BasePermission):
    """Requires authenticated, active, and approved account."""

    message = "Your account must be active and approved to perform this action."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.approval_status == ApprovalStatus.APPROVED
        )


class IsAdministrator(permissions.BasePermission):
    """Allows access strictly to approved ADMINISTRATOR users."""

    message = "Administrator privileges are required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.approval_status == ApprovalStatus.APPROVED
            and user.role == UserRole.ADMINISTRATOR
        )


class IsOrganizerOrAdmin(permissions.BasePermission):
    """Allows access to approved ORGANIZER or ADMINISTRATOR users."""

    message = "Organizer or Administrator privileges are required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.approval_status == ApprovalStatus.APPROVED
            and user.role in (UserRole.ORGANIZER, UserRole.ADMINISTRATOR)
        )


class IsZoneLeadOrAbove(permissions.BasePermission):
    """Allows access to approved ZONE_LEAD, ORGANIZER, or ADMINISTRATOR users."""

    message = "Zone Lead, Organizer, or Administrator privileges are required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.approval_status == ApprovalStatus.APPROVED
            and user.role in (UserRole.ZONE_LEAD, UserRole.ORGANIZER, UserRole.ADMINISTRATOR)
        )


class IsVolunteer(permissions.BasePermission):
    """Allows access strictly to approved VOLUNTEER users."""

    message = "Approved Volunteer privileges are required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.approval_status == ApprovalStatus.APPROVED
            and user.role == UserRole.VOLUNTEER
        )
