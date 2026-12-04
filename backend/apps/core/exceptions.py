from rest_framework.views import exception_handler


def custom_exception_handler(exc, context):
    """Wrap DRF errors in the approved {error: {code, message, details}} envelope."""
    response = exception_handler(exc, context)
    if response is None:
        return None

    code = getattr(exc, "default_code", "API_ERROR")
    if hasattr(exc, "get_codes"):
        codes = exc.get_codes()
        if isinstance(codes, str):
            code = codes.upper()
        elif isinstance(codes, dict):
            code = "VALIDATION_ERROR"

    message = "Request failed."
    if isinstance(response.data, dict) and "detail" in response.data:
        message = str(response.data["detail"])
    elif response.status_code == 403:
        message = "You do not have permission to perform this action."
    elif response.status_code == 401:
        message = "Authentication credentials were not provided or are invalid."
    elif response.status_code == 400:
        message = "Validation failed for one or more fields."

    response.data = {
        "error": {
            "code": str(code).upper(),
            "message": message,
            "details": response.data,
        }
    }
    return response
