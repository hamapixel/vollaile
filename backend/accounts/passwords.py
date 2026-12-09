from django.conf import settings
from django.contrib.auth.password_validation import get_password_validators, validate_password

CLIENT_MIN_LENGTH = 8


def validate_client_password(password, user):
    # Keep the platform administrator's default password policy unchanged.
    config = [
        {**item, "OPTIONS": {**item.get("OPTIONS", {}), "min_length": CLIENT_MIN_LENGTH}}
        if item["NAME"].endswith(".MinimumLengthValidator") else item
        for item in settings.AUTH_PASSWORD_VALIDATORS
    ]
    validate_password(password, user, password_validators=get_password_validators(config))
