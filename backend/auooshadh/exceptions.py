from rest_framework.views import exception_handler
from rest_framework.exceptions import Throttled


CODE_MAP = {
    400: "VALIDATION_ERROR",
    401: "UNAUTHENTICATED",
    403: "UNAUTHORIZED",
    404: "NOT_FOUND",
    409: "CONFLICT",
    429: "RATE_LIMITED",
    500: "SERVER_ERROR",
}


def standard_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return response

    # Views that already return the {"error": {...}} envelope (e.g. DDI/finalize conflicts) pass through untouched.
    if isinstance(response.data, dict) and "error" in response.data:
        return response

    message = response.data.get("detail") if isinstance(response.data, dict) else None
    if message is None:
        message = response.data if isinstance(response.data, (str, list)) else "An error occurred."

    response.data = {
        "error": {
            "code": CODE_MAP.get(response.status_code, "ERROR"),
            "message": str(message) if not isinstance(message, list) else "; ".join(str(m) for m in message),
            "details": response.data if isinstance(response.data, dict) else {},
        }
    }

    if isinstance(exc, Throttled):
        response["Retry-After"] = str(int(exc.wait)) if exc.wait else "60"

    return response
