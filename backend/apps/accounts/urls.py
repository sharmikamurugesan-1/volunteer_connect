from django.urls import path
from .views import (
    AdminApproveRoleView,
    AdminUserListView,
    AdminUserStatusView,
    CsrfTokenView,
    LoginView,
    LogoutView,
    MeView,
    RegisterView,
)

urlpatterns = [
    path("csrf/", CsrfTokenView.as_view(), name="auth-csrf"),
    path("register/", RegisterView.as_view(), name="auth-register"),
    path("login/", LoginView.as_view(), name="auth-login"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("me/", MeView.as_view(), name="auth-me"),
    path("users/", AdminUserListView.as_view(), name="admin-user-list"),
    path("users/<uuid:pk>/approve-role/", AdminApproveRoleView.as_view(), name="admin-approve-role"),
    path("users/<uuid:pk>/status/", AdminUserStatusView.as_view(), name="admin-user-status"),
]
