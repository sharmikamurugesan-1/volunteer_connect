from django.urls import path
from .views import AnalyticsSummaryView, CommandCenterView, OperationsCopilotQueryView

urlpatterns = [
    path("summary/", AnalyticsSummaryView.as_view(), name="analytics-summary"),
    path("command-center/", CommandCenterView.as_view(), name="analytics-command-center"),
    path("copilot/query/", OperationsCopilotQueryView.as_view(), name="analytics-copilot-query"),
]
