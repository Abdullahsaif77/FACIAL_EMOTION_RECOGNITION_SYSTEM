
from datetime import datetime

from mapper import map_to_five


def build_response(faces, source, elapsed, scale=1.0):
    """
    Build the final JSON-compatible analysis response.

    Args:
        faces: Raw face results returned by DeepFace.
        source: "image" or "webcam".
        elapsed: Analysis duration in seconds.
        scale: Image resize scale factor from vision.py.

    Returns:
        A dictionary ready to be returned as JSON by Flask.
    """

    if scale <= 0:
        raise ValueError("Scale factor must be greater than zero")

    processed_faces = []

    for index, face in enumerate(faces):

        raw_emotion = face.get("emotion", {})
        region = face.get("region", {})

        scores, dominant = map_to_five(raw_emotion)

        # Convert coordinates back to original image dimensions.
        box = {
            "x": round(region.get("x", 0) / scale),
            "y": round(region.get("y", 0) / scale),
            "w": round(region.get("w", 0) / scale),
            "h": round(region.get("h", 0) / scale),
        }

        processed_faces.append({
            "face_index": index,
            "box": box,
            "dominant": dominant,
            "scores": scores,
        })

    return {
        "success": True,
        "timestamp": datetime.now().astimezone().isoformat(timespec="seconds"),
        "source": source,
        "face_count": len(processed_faces),
        "faces": processed_faces,
        "elapsed": round(elapsed, 3),
    }
