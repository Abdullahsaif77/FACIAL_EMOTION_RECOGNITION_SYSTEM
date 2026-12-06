import os


class Config:
    # Application settings
    SECRET_KEY = os.getenv("SECRET_KEY", "development-secret-key")

    # Image upload settings
    MAX_UPLOAD_MB = 5
    MAX_CONTENT_LENGTH = MAX_UPLOAD_MB * 1024 * 1024

    ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}

    # Image processing settings
    MAX_IMAGE_SIDE = 640

    # Emotion detection settings
    DETECTOR_BACKEND = "opencv"

    # Webcam settings
    FRAME_INTERVAL_MS = 1000
