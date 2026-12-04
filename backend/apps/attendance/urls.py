from django.urls import path
from .views import AttendanceListView, AttendanceQRScanView, AttendanceQRView, AttendanceUpdateView

urlpatterns = [
    path("", AttendanceListView.as_view(), name="attendance-list"),
    path("qr-scan/", AttendanceQRScanView.as_view(), name="attendance-qr-scan"),
    path("<uuid:pk>/", AttendanceUpdateView.as_view(), name="attendance-detail"),
    path("<uuid:pk>/qr/", AttendanceQRView.as_view(), name="attendance-qr"),
]
