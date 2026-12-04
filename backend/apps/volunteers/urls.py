from django.urls import path
from .views import VolunteerDetailView, VolunteerEngagementView, VolunteerListView, VolunteerMeView

urlpatterns = [
    path("me/", VolunteerMeView.as_view(), name="volunteer-me"),
    path("me/engagement/", VolunteerEngagementView.as_view(), name="volunteer-engagement"),
    path("", VolunteerListView.as_view(), name="volunteer-list"),
    path("<uuid:pk>/", VolunteerDetailView.as_view(), name="volunteer-detail"),
]
