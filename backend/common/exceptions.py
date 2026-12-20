import logging
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """Return consistent JSON error envelopes without leaking internal stack traces."""
    response = exception_handler(exc, context)
    if response is not None:
        detail = response.data
        message = "Request failed."
        if isinstance(detail, dict):
            if "detail" in detail:
                message = str(detail["detail"])
            elif detail:
                first_val = next(iter(detail.values()))
                message = str(first_val[0] if isinstance(first_val, list) and first_val else first_val)
        elif isinstance(detail, list) and detail:
            message = str(detail[0])

        response.data = {
            "success": False,
            "error": {
                "code": response.status_code,
                "message": message,
                "details": detail,
            },
        }
        return response

    logger.exception("Unhandled API exception in %s", context.get("view"), exc_info=exc)
    return Response(
        {
            "success": False,
            "error": {
                "code": status.HTTP_500_INTERNAL_SERVER_ERROR,
                "message": "An unexpected internal server error occurred.",
                "details": None,
            },
        },
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
