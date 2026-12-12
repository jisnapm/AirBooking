from django.urls import path
from accounts.views import PendingUserView, ApproveUserView, RejectUserView


urlpatterns = [
    path("users/pending/", PendingUserView.as_view()),
    path("users/<int:pk>/approve/", ApproveUserView.as_view()),
    path("users/<int:pk>/reject/", RejectUserView.as_view()),
]