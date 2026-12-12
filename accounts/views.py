from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from accounts.models import User
from accounts.serializers import LoginSerializer, RegisterSerializer, PendingUserSerializer, ApprovedTokenRefreshSerializer

import logging
from accounts.tasks import send_approval_email

logger = logging.getLogger(__name__)

class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"message": "Registration successful. Awaiting admin approval."}, status=201)


class PendingUserView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        pending_users = User.objects.filter(approval_status="pending").order_by("date_joined")
        return Response(PendingUserSerializer(pending_users, many=True).data)


class ApproveUserView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        if user.approval_status == "approved":
            return Response(
                {"message": f"{user.username} is already approved."},
                status=status.HTTP_200_OK,
            )
        user.approval_status = "approved"
        user.save(update_fields=["approval_status"])
        try:
            send_approval_email.delay(user.id)
        except Exception:
            logger.exception("Could not send approval email to user %s", user.id)
        return Response({"message": f"{user.username} approved."})


class RejectUserView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        user.approval_status = "rejected"
        user.save(update_fields=["approval_status"])
        return Response({"message": f"{user.username} rejected."})


class LogoutView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        refresh = request.data.get("refresh")
        if not refresh:
            return Response({"error": "Refresh token is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            RefreshToken(refresh).blacklist()
        except TokenError:
            return Response({"error": "Invalid or expired token."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"message": "Logged out."}, status=status.HTTP_200_OK)


class RefreshView(TokenRefreshView):
    serializer_class = ApprovedTokenRefreshSerializer