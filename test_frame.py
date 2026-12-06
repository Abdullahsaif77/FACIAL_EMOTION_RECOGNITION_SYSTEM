
import base64
import requests

# Replace this with the actual path of your image
image_path = r"D:\Family Pics and videos\Me\Mee.jpg"

# Read the image and convert it into base64
with open(image_path, "rb") as file:
    encoded_image = base64.b64encode(file.read()).decode("utf-8")

# Send the image to our webcam frame endpoint
response = requests.post(
    "http://127.0.0.1:5000/api/analyze-frame",
    json={"frame": encoded_image}
)

print("Status:", response.status_code)
print(response.json())
