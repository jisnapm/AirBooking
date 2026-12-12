from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication


class ApprovedJWTAuthentication(JWTAuthentication):
    """Requires the account to be approved on every request."""

    def get_user(self, validated_token):
        user = super().get_user(validated_token)
        if user.approval_status != "approved":
            raise AuthenticationFailed("Your account is not approved.", code="not_approved")
        return user