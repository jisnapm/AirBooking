from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer
from accounts.models import User


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    password2 = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ("username", "email", "password", "password2")

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs["password2"]:
            raise serializers.ValidationError({"password2": "Passwords do not match."})
        validate_password(attrs["password"])
        return attrs

    def create(self, validated_data):
        validated_data.pop("password2")
        return User.objects.create_user(**validated_data)


class LoginSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        # Checks username + password and sets self.user
        data = super().validate(attrs)

        status = self.user.approval_status
        if status == "pending":
            raise AuthenticationFailed("Your account is awaiting admin approval.")
        if status == "rejected":
            raise AuthenticationFailed("Your registration was rejected.")

        data["username"] = self.user.username
        data["role"] = "admin" if self.user.is_staff else "user"
        data["approval_status"] = status
        return data


class ApprovedTokenRefreshSerializer(TokenRefreshSerializer):
    """Refuse to issue new tokens to users who are no longer approved."""

    def validate(self, attrs):
        data = super().validate(attrs)
        user_id = self.token_class(attrs["refresh"]).payload.get("user_id")
        user = User.objects.filter(pk=user_id).first()
        if user is None or user.approval_status != "approved":
            raise AuthenticationFailed("Your account is not approved.")
        return data
    

class PendingUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "approval_status", "date_joined"]