
import requests

url = "http://127.0.0.1:5000/api/report"

sample_results = [
    {
        "timestamp": "2026-12-05T10:00:00+05:00",
        "source": "image",
        "face_count": 1,
        "elapsed": 0.5,
        "faces": [
            {
                "face_index": 0,
                "dominant": "happy",
                "scores": {
                    "happy": 80,
                    "sad": 5,
                    "angry": 5,
                    "fear": 5,
                    "neutral": 5
                }
            }
        ]
    }
]

response = requests.post(
    url,
    json={"results": sample_results}
)

print("Status:", response.status_code)
print("Content-Type:", response.headers.get("Content-Type"))
print("Content-Length:", len(response.content))
print("First 10 bytes:", response.content[:10])

if response.status_code == 200 and response.content:
    with open("test_report.pdf", "wb") as file:
        file.write(response.content)

    print("PDF saved successfully.")
