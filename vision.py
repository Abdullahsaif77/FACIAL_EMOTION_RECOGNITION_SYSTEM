import cv2
import numpy as np


class UnreadableImageError(Exception):
    pass


def decode_image(data: bytes):
    """
    Convert image bytes into an OpenCV BGR image.
    """

    if not data:
        raise UnreadableImageError("Image data is empty")

    image_array = np.frombuffer(data, dtype=np.uint8)

    image = cv2.imdecode(
        image_array,
        cv2.IMREAD_COLOR
    )

    if image is None:
        raise UnreadableImageError("Unable to read image")

    return image


def resize_for_analysis(image, max_side):
    """
    Resize image while preserving its aspect ratio.

    Returns:
        resized_image
        scale_factor
    """

    height, width = image.shape[:2]

    largest_side = max(height, width)

    scale = 1.0

    if largest_side > max_side:

        scale = max_side / largest_side

        new_width = int(width * scale)
        new_height = int(height * scale)

        image = cv2.resize(
            image,
            (new_width, new_height),
            interpolation=cv2.INTER_AREA
        )

    return image, scale
