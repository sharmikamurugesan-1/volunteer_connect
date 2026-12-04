from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import AnnouncementViewSet, NotificationListView, NotificationMarkReadView

router = DefaultRouter()
router.register("announcements", AnnouncementViewSet, basename="announcement")

urlpatterns = [
    path("", include(router.urls)),
    path("notifications/", NotificationListView.as_view(), name="notification-list"),
    path("notifications/<uuid:pk>/read/", NotificationMarkReadView.as_view(), name="notification-read"),
]
