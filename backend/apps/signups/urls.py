from django.urls import path
from .views import (
    ShiftConflictCheckView,
    ShiftSwapListCreateView,
    ShiftSwapReviewView,
    SignupDetailView,
    SignupListCreateView,
    SignupWithdrawView,
    WaitlistCancelView,
    WaitlistListCreateView,
)

urlpatterns = [
    path("", SignupListCreateView.as_view(), name="signup-list-create"),
    path("check-conflict/<uuid:shift_id>/", ShiftConflictCheckView.as_view(), name="signup-check-conflict"),
    path("waitlist/", WaitlistListCreateView.as_view(), name="waitlist-list-create"),
    path("waitlist/<uuid:pk>/cancel/", WaitlistCancelView.as_view(), name="waitlist-cancel"),
    path("swaps/", ShiftSwapListCreateView.as_view(), name="swap-list-create"),
    path("swaps/<uuid:pk>/review/", ShiftSwapReviewView.as_view(), name="swap-review"),
    path("<uuid:pk>/", SignupDetailView.as_view(), name="signup-detail"),
    path("<uuid:pk>/withdraw/", SignupWithdrawView.as_view(), name="signup-withdraw"),
]
