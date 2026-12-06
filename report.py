
from io import BytesIO
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)


def generate_report(results):
    """
    Generate a PDF report from a list of analysis results.

    Returns:
        PDF file as bytes.
    """

    if not results:
        raise ValueError("No analysis results available for the report")

    buffer = BytesIO()

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Title"],
        alignment=TA_CENTER,
        textColor=colors.HexColor("#1e40af"),
        spaceAfter=10,
    )

    section_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        textColor=colors.HexColor("#1e40af"),
        spaceBefore=12,
        spaceAfter=8,
    )

    story = []

    # Report title
    story.append(
        Paragraph(
            "AI-Based Facial Emotion Analysis Report",
            title_style
        )
    )

    # Generation timestamp
    generated_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    story.append(
        Paragraph(
            f"<b>Generated:</b> {generated_at}",
            styles["Normal"]
        )
    )

    story.append(Spacer(1, 15))

    # Disclaimer
    disclaimer = (
        "<b>Disclaimer:</b> Emotion scores are estimates based on "
        "visible facial expressions. They do not represent a person's "
        "true feelings and are not a psychological or medical assessment."
    )

    story.append(
        Paragraph(disclaimer, styles["Normal"])
    )

    story.append(Spacer(1, 15))

    # Each analysis result
    for result_index, result in enumerate(results, start=1):

        story.append(
            Paragraph(
                f"Analysis {result_index}",
                section_style
            )
        )

        summary_data = [
            ["Timestamp", str(result.get("timestamp", "N/A"))],
            ["Source", str(result.get("source", "N/A"))],
            ["Face Count", str(result.get("face_count", 0))],
        ]

        summary_table = Table(
            summary_data,
            colWidths=[40 * mm, 120 * mm]
        )

        summary_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#eff6ff")),
            ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#1e293b")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
            ("PADDING", (0, 0), (-1, -1), 7),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]))

        story.append(summary_table)
        story.append(Spacer(1, 10))

        # Face details
        faces = result.get("faces", [])

        for face in faces:
            face_index = face.get("face_index", "N/A")
            dominant = face.get("dominant", "N/A")
            scores = face.get("scores", {})

            story.append(
                Paragraph(
                    f"<b>Face {face_index}</b> — "
                    f"Dominant Emotion: {dominant.capitalize()}",
                    styles["Normal"]
                )
            )

            emotion_data = [
                ["Emotion", "Score (%)"],
                ["Happy", scores.get("happy", 0)],
                ["Sad", scores.get("sad", 0)],
                ["Angry", scores.get("angry", 0)],
                ["Fear", scores.get("fear", 0)],
                ["Neutral", scores.get("neutral", 0)],
            ]

            emotion_table = Table(
                emotion_data,
                colWidths=[80 * mm, 80 * mm]
            )

            emotion_table.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e40af")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("PADDING", (0, 0), (-1, -1), 6),
                ("ALIGN", (1, 1), (1, -1), "CENTER"),
            ]))

            story.append(emotion_table)
            story.append(Spacer(1, 12))

        if not faces:
            story.append(
                Paragraph(
                    "No faces detected in this analysis.",
                    styles["Italic"]
                )
            )

    document.build(story)

    pdf_bytes = buffer.getvalue()
    buffer.close()

    return pdf_bytes
