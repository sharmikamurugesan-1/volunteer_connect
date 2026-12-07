from django.contrib import admin
from django.urls import include, path, re_path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from apps.core.views import api_root

urlpatterns = [
    path("", api_root, name="api-root"),
    path("admin/", admin.site.urls),
    path("api/v1/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path("api/v1/docs/", SpectacularSwaggerView.as_view(url_name="api-schema"), name="api-docs"),
    path("api/v1/", include("apps.core.urls")),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/volunteers/", include("apps.volunteers.urls")),
    path("api/v1/events/", include("apps.events.urls")),
    path("api/v1/zones/", include("apps.zones.urls")),
    path("api/v1/shifts/", include("apps.scheduling.urls")),
    path("api/v1/signups/", include("apps.signups.urls")),
    path("api/v1/attendance/", include("apps.attendance.urls")),
    path("api/v1/", include("apps.notifications.urls")),
    path("api/v1/audit-logs/", include("apps.audit.urls")),
    path("api/v1/analytics/", include("apps.analytics.urls")),
    re_path(r"^(?!api/|admin/|static/|media/|ws/).*$", api_root, name="spa-fallback"),
]
