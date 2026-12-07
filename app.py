import time
import base64
import binascii
import json

from flask import Flask, render_template, jsonify, request, Response

from config import Config
from validators import validate_upload
from vision import (
    decode_image,
    resize_for_analysis,
    UnreadableImageError,
)
from emotion_service import analyse_faces, AnalysisFailed
from response_builder import build_response
from report import generate_report


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    # -----------------------------------------
    # HOME
    # -----------------------------------------

    @app.route("/", methods=["GET"])
    def index():
        return render_template("index.html")

    # -----------------------------------------
    # HEALTH CHECK
    # -----------------------------------------

    @app.route("/api/health", methods=["GET"])
    def health():
        return jsonify({
            "success": True,
            "status": "running",
            "message": "Facial Emotion Recognition API is running"
        }), 200

    # -----------------------------------------
    # WEBCAM FRAME ANALYSIS
    # -----------------------------------------

    @app.route("/api/analyze-frame", methods=["POST"])
    def analyze_frame():
        start_time = time.perf_counter()

        try:
            # Receive raw JPEG or JSON base64 frame
            if request.mimetype == "image/jpeg":
                image_bytes = request.get_data()

            else:
                data = request.get_json(silent=True)

                if not data or not isinstance(data.get("frame"), str):
                    return jsonify({
                        "success": False,
                        "error_code": "INVALID_FRAME",
                        "message": "No valid frame provided."
                    }), 400

                frame_data = data["frame"]

                # Handle base64 data URLs
                if frame_data.startswith("data:"):
                    if "," not in frame_data:
                        raise ValueError("Invalid image data URL")

                    frame_data = frame_data.split(",", 1)[1]

                image_bytes = base64.b64decode(
                    frame_data,
                    validate=True
                )

            if not image_bytes:
                return jsonify({
                    "success": False,
                    "error_code": "EMPTY_FRAME",
                    "message": "The received frame is empty."
                }), 400

            # Decode image
            image = decode_image(image_bytes)

            # Resize image
            resized_image, scale = resize_for_analysis(
                image,
                Config.MAX_IMAGE_SIDE
            )

            # Analyze faces
            raw_faces = analyse_faces(resized_image)

            # Build response
            elapsed = time.perf_counter() - start_time

            result = build_response(
                faces=raw_faces,
                source="webcam",
                elapsed=elapsed,
                scale=scale
            )

            return jsonify(result), 200

        except (ValueError, binascii.Error):
            return jsonify({
                "success": False,
                "error_code": "INVALID_FRAME",
                "message": "The received frame is not valid base64 image data."
            }), 400

        except UnreadableImageError:
            return jsonify({
                "success": False,
                "error_code": "UNREADABLE_FRAME",
                "message": "Unable to decode the received frame."
            }), 400

        except AnalysisFailed:
            app.logger.exception("Webcam frame analysis failed")

            return jsonify({
                "success": False,
                "error_code": "ANALYSIS_FAILED",
                "message": "Unable to analyze the webcam frame."
            }), 500

        except Exception:
            app.logger.exception("Unexpected webcam frame error")

            return jsonify({
                "success": False,
                "error_code": "INTERNAL_ERROR",
                "message": "An unexpected error occurred."
            }), 500

    # -----------------------------------------
    # IMAGE UPLOAD ANALYSIS
    # -----------------------------------------

    @app.route("/api/analyze-image", methods=["POST"])
    def analyze_image():
        start_time = time.perf_counter()

        uploaded_file = request.files.get("image")

        is_valid, message = validate_upload(uploaded_file)

        if not is_valid:
            return jsonify({
                "success": False,
                "error_code": "INVALID_IMAGE",
                "message": message
            }), 400

        try:
            # Read and decode image
            image_bytes = uploaded_file.read()
            image = decode_image(image_bytes)

            # Resize image
            resized_image, scale = resize_for_analysis(
                image,
                Config.MAX_IMAGE_SIDE
            )

            # Analyze faces
            raw_faces = analyse_faces(resized_image)

            # Build response
            elapsed = time.perf_counter() - start_time

            result = build_response(
                faces=raw_faces,
                source="image",
                elapsed=elapsed,
                scale=scale
            )

            return jsonify(result), 200

        except UnreadableImageError:
            return jsonify({
                "success": False,
                "error_code": "UNREADABLE_IMAGE",
                "message": "The uploaded file is not a readable image."
            }), 400

        except AnalysisFailed:
            app.logger.exception("Image emotion analysis failed")

            return jsonify({
                "success": False,
                "error_code": "ANALYSIS_FAILED",
                "message": "Unable to analyze the image. Please try another image."
            }), 500

        except Exception:
            app.logger.exception(
                "Unexpected error while analyzing uploaded image"
            )

            return jsonify({
                "success": False,
                "error_code": "INTERNAL_ERROR",
                "message": "An unexpected error occurred while processing the image."
            }), 500

    # -----------------------------------------
    # PDF REPORT GENERATION
    # -----------------------------------------

    @app.route("/api/report", methods=["POST"])
    def create_report():
        try:
            # Support JSON and HTML form submissions
            if request.is_json:
                data = request.get_json(silent=True)

            else:
                payload = request.form.get("payload", "{}")
                data = json.loads(payload)

            # Validate request
            if not data or not isinstance(data.get("results"), list):
                return jsonify({
                    "success": False,
                    "message": "Invalid report data."
                }), 400

            results = data["results"]

            if not results:
                return jsonify({
                    "success": False,
                    "message": "No analysis results available for the report."
                }), 400

            # Generate PDF
            pdf_bytes = generate_report(results)

            print("PDF generated:", len(pdf_bytes), "bytes")

            if not pdf_bytes:
                raise ValueError("Generated PDF is empty")

            # Return downloadable PDF
            return Response(
                pdf_bytes,
                status=200,
                mimetype="application/pdf",
                headers={
                    "Content-Disposition": (
                        'attachment; filename="emotion_analysis_report.pdf"'
                    ),
                    "Content-Length": str(len(pdf_bytes)),
                    "Cache-Control": "no-store"
                }
            )

        except json.JSONDecodeError:
            return jsonify({
                "success": False,
                "message": "Invalid JSON report data."
            }), 400

        except ValueError as error:
            return jsonify({
                "success": False,
                "message": str(error)
            }), 400

        except Exception:
            app.logger.exception("PDF report generation failed")

            return jsonify({
                "success": False,
                "message": "Unable to generate the PDF report."
            }), 500
            
        
    @app.route("/image-analysis", methods=["GET"])
    def image_analysis():
        return render_template("image_analysis.html")

    @app.route("/live-detection", methods=["GET"])
    def live_detection():
        return render_template("live_detection.html")

    @app.route("/history", methods=["GET"])
    def history():
        return render_template("history.html")


    return app


app = create_app()


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
