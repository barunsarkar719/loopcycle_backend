from django.core.signing import Signer, BadSignature
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from .models import User

_signer = Signer()


def sign_user_id(user_id):
    return _signer.sign(str(user_id))


class SignedUserAuthentication(BaseAuthentication):
    """
    Lightweight signed-token authentication using `Authorization: Bearer <token>`.
    """
    def authenticate(self, request):
        auth_header = request.headers.get('Authorization', '')
        if not auth_header.startswith('Bearer '):
            return None

        token = auth_header.split(' ', 1)[1].strip()
        if not token:
            return None

        try:
            user_id = _signer.unsign(token)
        except BadSignature:
            raise AuthenticationFailed('Invalid authentication token.')

        user = User.objects.filter(id=user_id, is_active=True).first()
        if not user:
            raise AuthenticationFailed('User not found or inactive.')

        return (user, token)
