from deepface import DeepFace

from config import Config


class AnalysisFailed(Exception):
    """Raised when face or emotion analysis fails."""
    pass


def _is_face_not_detected_error(error):
    message = str(error).lower()

    no_face_messages = [
        "face could not be detected",
        "no face detected",
        "face not detected",
    ]

    return any(text in message for text in no_face_messages)


def analyse_faces(image):
    """
    Detect faces and analyse their emotions.

    Returns:
        A list of face dictionaries containing region and emotion scores.
        An empty list if no face is detected.
    """

    try:
        raw_faces = DeepFace.analyze(
            img_path=image,
            actions=["emotion"],
            detector_backend=Config.DETECTOR_BACKEND,
            enforce_detection=True,
            silent=True,
        )

    except Exception as error:
        if _is_face_not_detected_error(error):
            return []

        raise AnalysisFailed("Face analysis failed") from error

    # DeepFace can return either a dictionary or a list.
    if isinstance(raw_faces, dict):
        raw_faces = [raw_faces]

    if not isinstance(raw_faces, list):
        raise AnalysisFailed("Unexpected response from emotion model")

    return raw_faces
