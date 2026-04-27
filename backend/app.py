from __future__ import annotations

import os
import sys
from io import BytesIO
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, request
from flask_cors import CORS
from PIL import Image

# Keep DeepFace's writable cache inside the project so Windows profile permissions
# do not block imports on this machine.
BACKEND_DIR = Path(__file__).resolve().parent
LOCAL_DEEPFACE_HOME = BACKEND_DIR / ".runtime"
LOCAL_DEEPFACE_HOME.mkdir(parents=True, exist_ok=True)
os.environ.setdefault("DEEPFACE_HOME", str(LOCAL_DEEPFACE_HOME))

IMPORT_ERROR = None
EMOTION_MODEL_FILENAME = "facial_expression_model_weights.h5"
DETECTOR_BACKEND = "opencv"
EMOTION_EXPAND_PERCENTAGE = 8

try:
    import cv2
    import numpy as np
    from deepface import DeepFace
except Exception as exc:  # pragma: no cover - optional runtime dependency path
    cv2 = None
    np = None
    DeepFace = None
    IMPORT_ERROR = str(exc)

app = Flask(__name__)
CORS(app)


def emotion_model_weights_path() -> Path:
    return LOCAL_DEEPFACE_HOME / ".deepface" / "weights" / EMOTION_MODEL_FILENAME


def emotion_model_ready() -> bool:
    return emotion_model_weights_path().is_file()


def is_emotion_model_download_error(exc: Exception) -> bool:
    message = str(exc)
    return (
        EMOTION_MODEL_FILENAME in message
        or "deepface_models/releases/download" in message
        or "An exception occurred while downloading" in message
    )


def missing_emotion_model_message() -> str:
    return (
        "Emotion model weights are not available locally. "
        f"Download {EMOTION_MODEL_FILENAME} into "
        f"{emotion_model_weights_path()} and restart the backend."
    )


def decode_uploaded_image(file_bytes: bytes):
    """Decode an uploaded image into an OpenCV BGR image array."""
    if cv2 is None or np is None:
        raise RuntimeError("Image decoding dependencies are not installed.")

    try:
        pil_image = Image.open(BytesIO(file_bytes)).convert("RGB")
        rgb_array = np.array(pil_image)
        return cv2.cvtColor(rgb_array, cv2.COLOR_RGB2BGR)
    except Exception as exc:  # pragma: no cover - defensive path
        raise ValueError("Invalid image file.") from exc


def extract_emotion_result(
    analysis: Any,
) -> tuple[str, float | None, dict[str, int] | None, dict[str, float]]:
    """Normalize the DeepFace response into emotion, confidence and face region."""
    result = analysis[0] if isinstance(analysis, list) else analysis

    if not isinstance(result, dict):
        return "Unknown", None, None, {}

    emotion = result.get("dominant_emotion", "Unknown")
    emotion_scores = result.get("emotion", {})
    confidence = emotion_scores.get(emotion)
    region = result.get("region")
    normalized_region = None
    normalized_scores: dict[str, float] = {}

    if isinstance(region, dict):
        try:
            normalized_region = {
                "x": int(region.get("x", 0)),
                "y": int(region.get("y", 0)),
                "w": int(region.get("w", 0)),
                "h": int(region.get("h", 0)),
            }
        except (TypeError, ValueError):
            normalized_region = None

    if isinstance(emotion_scores, dict):
        for label, score in emotion_scores.items():
            try:
                normalized_scores[str(label).title()] = float(score)
            except (TypeError, ValueError):
                continue

    if confidence is None:
        return str(emotion).title(), None, normalized_region, normalized_scores

    return str(emotion).title(), float(confidence), normalized_region, normalized_scores


def analyze_emotion(image: Any) -> tuple[Any, str]:
    analysis = DeepFace.analyze(
        img_path=image,
        actions=["emotion"],
        enforce_detection=False,
        detector_backend=DETECTOR_BACKEND,
        align=True,
        expand_percentage=EMOTION_EXPAND_PERCENTAGE,
        silent=True,
    )
    return analysis, DETECTOR_BACKEND


def fallback_emotion_response() -> tuple[str, float]:
    """
    Fallback result when the DeepFace stack is unavailable on the local Python.
    This keeps the frontend/backend integration runnable on unsupported runtimes.
    """
    return "Unavailable", 0.0


def runtime_diagnostics() -> dict[str, Any]:
    return {
        "python_version": sys.version.split(" ", maxsplit=1)[0],
        "deepface_available": DeepFace is not None,
        "emotion_model_ready": emotion_model_ready(),
        "emotion_model_path": str(emotion_model_weights_path()),
        "opencv_available": cv2 is not None,
        "numpy_available": np is not None,
        "import_error": IMPORT_ERROR,
    }


@app.get("/health")
def health_check():
    detector_mode = "deepface" if DeepFace is not None else "fallback"

    return jsonify(
        {
            "status": "ok",
            "detector": detector_mode,
            "runtime": runtime_diagnostics(),
        }
    )


@app.post("/detect-emotion")
def detect_emotion():
    image_file = request.files.get("image")
    if image_file is None:
        return jsonify({"message": "No image file was provided."}), 400

    file_bytes = image_file.read()
    if not file_bytes:
        return jsonify({"message": "The uploaded image is empty."}), 400

    try:
        if DeepFace is None:
            emotion, confidence = fallback_emotion_response()
            return (
                jsonify(
                    {
                        "emotion": emotion,
                        "confidence": confidence,
                        "message": (
                            "Emotion detection is unavailable because the DeepFace stack "
                            "is not installed or cannot run on this Python version."
                        ),
                        "details": IMPORT_ERROR,
                        "runtime": runtime_diagnostics(),
                    }
                ),
                503,
            )

        image = decode_uploaded_image(file_bytes)
        analysis, detector_backend = analyze_emotion(image)
        emotion, confidence, face_region, emotion_scores = extract_emotion_result(analysis)
    except ValueError as exc:
        return jsonify({"message": str(exc)}), 400
    except Exception as exc:  # pragma: no cover - external model/runtime errors
        if is_emotion_model_download_error(exc):
            return (
                jsonify(
                    {
                        "message": missing_emotion_model_message(),
                        "runtime": runtime_diagnostics(),
                    }
                ),
                503,
            )

        return (
            jsonify(
                {
                    "message": "Emotion detection failed while processing the image.",
                    "details": str(exc),
                }
            ),
            500,
        )

    return jsonify(
        {
            "emotion": emotion,
            "confidence": confidence,
            "faceDetected": bool(
                face_region
                and face_region.get("w", 0) > 0
                and face_region.get("h", 0) > 0
            ),
            "faceRegion": face_region,
            "emotionScores": emotion_scores,
            "imageSize": {
                "width": int(image.shape[1]),
                "height": int(image.shape[0]),
            },
            "detectorBackend": detector_backend,
        }
    )


if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=True)
