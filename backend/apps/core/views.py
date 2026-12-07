from django.conf import settings
from django.db import connection
from django.http import JsonResponse
from django.shortcuts import render
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


def api_root(request):
    """Serve built React SPA index.html when present, else JSON status."""
    index_file = settings.BASE_DIR.parent / "frontend" / "dist" / "index.html"
    if index_file.exists():
        return render(request, "index.html")
    return JsonResponse({"message": "VolunteerConnect API is running", "status": "ok"})


@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    """Health-check endpoint verifying API, database connectivity, and schema readiness."""
    db_status = "ok"
    counts = {}
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        from apps.core.bootstrap import ensure_database_ready

        ensure_database_ready()
        from apps.accounts.models import User
        from apps.events.models import Event
        from apps.scheduling.models import Shift

        counts = {
            "users": User.objects.count(),
            "events": Event.objects.count(),
            "shifts": Shift.objects.count(),
        }
    except Exception as exc:
        db_status = f"error: {exc.__class__.__name__}: {exc}"

    status_code = 200 if db_status == "ok" else 503
    return Response(
        {
            "status": "ok" if db_status == "ok" else "degraded",
            "database": db_status,
            "engine": connection.vendor,
            "counts": counts,
            "timestamp": timezone.now().isoformat(),
        },
        status=status_code,
    )
