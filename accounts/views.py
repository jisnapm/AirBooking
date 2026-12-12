from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from accounts.models import User
from accounts.serializers import LoginSerializer, RegisterSerializer, PendingUserSerializer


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
        # todo: send approval email with Celery
        return Response({"message": f"{user.username} approved."})


class RejectUserView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        user.approval_status = "rejected"
        user.save(update_fields=["approval_status"])
        return Response({"message": f"{user.username} rejected."})