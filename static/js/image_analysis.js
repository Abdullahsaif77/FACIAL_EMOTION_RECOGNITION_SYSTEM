
document.addEventListener("DOMContentLoaded", () => {
    const imageInput = document.getElementById("imageInput");
    const imagePreview = document.getElementById("imagePreview");
    const analyzeImageBtn = document.getElementById("analyzeImageBtn");
    const imageStatus = document.getElementById("imageStatus");
    const imageResults = document.getElementById("imageResults");
    const imagePreviewContainer = document.getElementById("imagePreviewContainer");
    const imageOverlay = document.getElementById("imageOverlay");
    const downloadReportBtn = document.getElementById("downloadReportBtn");
    const clearImageBtn = document.getElementById("clearImageBtn");
    const uploadArea = document.getElementById("uploadArea");
    const resultsPlaceholder = document.getElementById("imageResultsPlaceholder");

    if (!imageInput || !imagePreview || !analyzeImageBtn ||
        !imageStatus || !imageResults || !imageOverlay) {
        return;
    }

    let imagePreviewUrl = null;
    let latestImageResult = null;

    // Restore history shared with the webcam page
    let analysisHistory = [];

    try {
        analysisHistory = JSON.parse(
            sessionStorage.getItem("analysisHistory") || "[]"
        );

        if (!Array.isArray(analysisHistory)) {
            analysisHistory = [];
        }
    } catch {
        analysisHistory = [];
    }

    function saveToHistory(data) {
        const entry = {
            ...data,
            savedAt: new Date().toLocaleString()
        };

        analysisHistory.unshift(entry);
        analysisHistory = analysisHistory.slice(0, 50);

        sessionStorage.setItem(
            "analysisHistory",
            JSON.stringify(analysisHistory)
        );
    }

    function clearImageOverlay() {
        const context = imageOverlay.getContext("2d");

        context.clearRect(
            0,
            0,
            imageOverlay.width,
            imageOverlay.height
        );
    }

    // Draw detected face boxes
    function drawFaceBoxes(faces) {
        const context = imageOverlay.getContext("2d");

        const width = imageOverlay.width;
        const height = imageOverlay.height;

        context.clearRect(0, 0, width, height);

        const lineWidth = Math.max(3, width / 400);
        const fontSize = Math.max(16, width / 35);

        context.lineWidth = lineWidth;
        context.font = `bold ${fontSize}px Arial`;

        faces.forEach(face => {
            const { x, y, w, h } = face.box;

            const label =
                `Face ${face.face_index + 1}: ${face.dominant.toUpperCase()}`;

            context.strokeStyle = "#22c55e";
            context.strokeRect(x, y, w, h);

            const textWidth = context.measureText(label).width;
            const labelHeight = fontSize + 12;
            const labelY = Math.max(labelHeight, y);

            context.fillStyle = "#16a34a";
            context.fillRect(
                x,
                labelY - labelHeight,
                textWidth + 16,
                labelHeight
            );

            context.fillStyle = "#ffffff";
            context.fillText(label, x + 8, labelY - 8);
        });
    }

    // Render analysis results
    function renderResults(data) {
        if (resultsPlaceholder) {
            resultsPlaceholder.style.display = "none";
        }

        if (data.face_count === 0) {
            imageResults.innerHTML = `
                <div class="p-4 rounded-xl"
                     style="background:var(--bg-primary); color:var(--text-secondary)">
                    No faces detected in this image.
                </div>
            `;
            return;
        }

        imageResults.innerHTML = data.faces.map(face => {
            const scores = Object.entries(face.scores)
                .map(([emotion, score]) => `
                    <div class="flex justify-between py-2 border-b"
                         style="border-color:var(--border-primary)">
                        <span class="capitalize"
                              style="color:var(--text-secondary)">
                            ${emotion}
                        </span>

                        <strong style="color:var(--text-primary)">
                            ${Number(score).toFixed(2)}%
                        </strong>
                    </div>
                `)
                .join("");

            return `
                <div class="p-4 rounded-xl mb-3"
                     style="background:var(--bg-primary);
                            border:1px solid var(--border-primary)">

                    <h3 class="text-base font-bold mb-3"
                        style="color:var(--text-primary)">
                        Face ${face.face_index + 1}
                    </h3>

                    <p class="mb-3 capitalize"
                       style="color:var(--color-accent)">
                        Dominant Emotion:
                        <strong>${face.dominant}</strong>
                    </p>

                    ${scores}
                </div>
            `;
        }).join("");
    }

    // Select image
    imageInput.addEventListener("change", () => {
        const file = imageInput.files[0];

        imageResults.innerHTML = "";
        latestImageResult = null;

        imageStatus.style.display = "none";
        analyzeImageBtn.disabled = true;

        if (resultsPlaceholder) {
            resultsPlaceholder.style.display = "flex";
        }

        if (downloadReportBtn) {
            downloadReportBtn.style.display = "none";
        }

        imagePreviewContainer.style.display = "none";
        clearImageOverlay();

        if (imagePreviewUrl) {
            URL.revokeObjectURL(imagePreviewUrl);
            imagePreviewUrl = null;
        }

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            showStatus("Unsupported image format.");
            imageInput.value = "";
            return;
        }

        const MAX_FILE_SIZE = 5 * 1024 * 1024;

        if (file.size > MAX_FILE_SIZE) {
            showStatus("File too large. Maximum size is 5 MB.");
            imageInput.value = "";
            return;
        }

        imagePreview.onload = () => {
            imageOverlay.width = imagePreview.naturalWidth;
            imageOverlay.height = imagePreview.naturalHeight;

            clearImageOverlay();

            imagePreviewContainer.style.display = "block";
            analyzeImageBtn.disabled = false;

            showStatus("Image ready for analysis.");
        };

        imagePreview.onerror = () => {
            showStatus("Unable to load this image.");
            analyzeImageBtn.disabled = true;

            if (imagePreviewUrl) {
                URL.revokeObjectURL(imagePreviewUrl);
                imagePreviewUrl = null;
            }
        };

        imagePreviewUrl = URL.createObjectURL(file);
        imagePreview.src = imagePreviewUrl;
    });

    function showStatus(message) {
        imageStatus.textContent = message;
        imageStatus.style.display = "block";
    }

    // Analyze selected image
    analyzeImageBtn.addEventListener("click", async () => {
        const file = imageInput.files[0];

        if (!file) {
            showStatus("Please select an image first.");
            return;
        }

        const formData = new FormData();
        formData.append("image", file);

        analyzeImageBtn.disabled = true;

        if (downloadReportBtn) {
            downloadReportBtn.style.display = "none";
        }

        showStatus("Analyzing image...");

        imageResults.innerHTML = "";
        latestImageResult = null;
        clearImageOverlay();

        try {
            const response = await fetch("/api/analyze-image", {
                method: "POST",
                body: formData
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || data.message || "Image analysis failed."
                );
            }

            data.source = "image";

            latestImageResult = data;

            saveToHistory(data);

            drawFaceBoxes(data.faces);
            renderResults(data);

            if (data.face_count === 0) {
                showStatus(
                    "Analysis completed. No faces detected."
                );
            } else {
                showStatus(
                    `Analysis completed in ${data.elapsed} seconds.`
                );
            }

            if (downloadReportBtn) {
                downloadReportBtn.style.display = "flex";
            }

        } catch (error) {
            console.error("Image analysis error:", error);
            showStatus(error.message);

        } finally {
            analyzeImageBtn.disabled = false;
        }
    });

    // Clear selected image and results
    if (clearImageBtn) {
        clearImageBtn.addEventListener("click", () => {
            imageInput.value = "";
            imagePreview.src = "";

            if (imagePreviewUrl) {
                URL.revokeObjectURL(imagePreviewUrl);
                imagePreviewUrl = null;
            }

            imagePreviewContainer.style.display = "none";
            imageResults.innerHTML = "";

            latestImageResult = null;

            analyzeImageBtn.disabled = true;

            clearImageOverlay();

            if (resultsPlaceholder) {
                resultsPlaceholder.style.display = "flex";
            }

            if (downloadReportBtn) {
                downloadReportBtn.style.display = "none";
            }

            showStatus("Image cleared. Upload another image.");
        });
    }

    // Drag and drop
    if (uploadArea) {
        uploadArea.addEventListener("dragover", event => {
            event.preventDefault();
            uploadArea.classList.add("drag-over");
        });

        uploadArea.addEventListener("dragleave", () => {
            uploadArea.classList.remove("drag-over");
        });

        uploadArea.addEventListener("drop", event => {
            event.preventDefault();
            uploadArea.classList.remove("drag-over");

            const file = event.dataTransfer.files[0];

            if (!file) return;

            const transfer = new DataTransfer();
            transfer.items.add(file);

            imageInput.files = transfer.files;

            imageInput.dispatchEvent(
                new Event("change", { bubbles: true })
            );
        });
    }

    // Generate PDF report using existing Flask API
    if (downloadReportBtn) {
        downloadReportBtn.addEventListener("click", () => {
            if (!latestImageResult) {
                showStatus("Analyze an image before downloading a report.");
                return;
            }

            const form = document.createElement("form");

            form.method = "POST";
            form.action = "/api/report";
            form.target = "_self";

            const input = document.createElement("input");

            input.type = "hidden";
            input.name = "payload";
            input.value = JSON.stringify({
                results: [latestImageResult]
            });

            form.appendChild(input);
            document.body.appendChild(form);

            form.submit();
            form.remove();
        });
    }
});
