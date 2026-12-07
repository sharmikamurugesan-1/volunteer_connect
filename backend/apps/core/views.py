from django.db import connection
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


@api_view(["GET"])
@permission_classes([AllowAny])
def api_root(request):
    """Root API status endpoint."""
    return Response({"message": "VolunteerConnect API is running", "status": "ok"})


@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    """Health-check endpoint verifying API & database connectivity."""
    db_status = "ok"
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except Exception as exc:
        db_status = f"error: {exc.__class__.__name__}"

    status_code = 200 if db_status == "ok" else 503
    return Response(
        {
            "status": "ok" if db_status == "ok" else "degraded",
            "database": db_status,
            "engine": connection.vendor,
            "timestamp": timezone.now().isoformat(),
        },
        status=status_code,
    )
