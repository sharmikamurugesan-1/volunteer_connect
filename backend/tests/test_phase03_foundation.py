import pytest
from django.urls import reverse
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_health_check_endpoint():
    client = APIClient()
    res = client.get("/api/v1/health/")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["database"] == "ok"


@pytest.mark.django_db
def test_openapi_schema_available():
    client = APIClient()
    res = client.get("/api/v1/schema/")
    assert res.status_code == 200
