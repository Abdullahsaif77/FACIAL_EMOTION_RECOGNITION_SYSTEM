
import math


EMOTIONS = ["happy", "sad", "angry", "fear", "neutral"]


def map_to_five(raw_emotion):
    """
    Map DeepFace's emotion scores to five required categories.

    Returns:
        scores: normalized emotion scores (total = 100)
        dominant: emotion with the highest score
    """

    # Keep only the five required emotions.
    kept = {}

    for emotion in EMOTIONS:
        try:
            value = float(raw_emotion.get(emotion, 0) or 0)
        except (TypeError, ValueError):
            value = 0.0

        if not math.isfinite(value) or value < 0:
            value = 0.0

        kept[emotion] = value

    total = sum(kept.values())

    # Handle the case where all five scores are zero.
    if total == 0:
        scores = {
            emotion: 0.0
            for emotion in EMOTIONS
        }
        scores["neutral"] = 100.0

    else:
        scores = {
            emotion: round((value / total) * 100, 2)
            for emotion, value in kept.items()
        }

        # Correct rounding differences so the total is exactly 100.
        difference = round(100.0 - sum(scores.values()), 2)
        highest_emotion = max(scores, key=scores.get)

        scores[highest_emotion] = round(
            scores[highest_emotion] + difference,
            2
        )

    dominant = max(scores, key=scores.get)

    return scores, dominant
