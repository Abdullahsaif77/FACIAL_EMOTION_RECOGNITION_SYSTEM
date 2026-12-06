
from config import Config


def validate_upload(file):
    """
    Validate an uploaded image.

    Returns:
        (True, "OK") if valid
        (False, error_message) if invalid
    """

    # Check whether a file was provided
    if file is None or not file.filename:
        return False, "No file selected"

    # Extract file extension
    filename = file.filename.lower()

    if "." not in filename:
        return False, "Unsupported file format"

    extension = filename.rsplit(".", 1)[1]

    # Check allowed extensions
    if extension not in Config.ALLOWED_EXTENSIONS:
        return False, "Unsupported format"

    # Check file size
    file.stream.seek(0, 2)
    file_size = file.stream.tell()
    file.stream.seek(0)

    max_size = Config.MAX_UPLOAD_MB * 1024 * 1024

    if file_size > max_size:
        return False, "File too large"

    return True, "OK"
