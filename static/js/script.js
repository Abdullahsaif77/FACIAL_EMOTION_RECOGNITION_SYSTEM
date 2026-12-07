const video = document.getElementById("webcam");
const canvas = document.getElementById("canvas");

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");

const status = document.getElementById("status");
const results = document.getElementById("results");

const imageInput = document.getElementById("imageInput");
const imagePreview = document.getElementById("imagePreview");
const analyzeImageBtn = document.getElementById("analyzeImageBtn");
const imageStatus = document.getElementById("imageStatus");
const imageResults = document.getElementById("imageResults");

const imagePreviewContainer = document.getElementById("imagePreviewContainer");
const imageOverlay = document.getElementById("imageOverlay");

const historyList = document.getElementById("historyList");
const historyDetails = document.getElementById("historyDetails");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

const downloadReportBtn = document.getElementById("downloadReportBtn");
const webcamOverlay = document.getElementById("webcamOverlay");
const saveResultBtn = document.getElementById("saveResultBtn");

const imageTab = document.getElementById("imageTab");
const liveTab = document.getElementById("liveTab");

const imageSection = document.getElementById("imageSection");
const liveSection = document.getElementById("liveSection");

let stream = null;
let analysisInterval = null;
let isAnalyzing = false;
let latestWebcamResult = null;
let imagePreviewUrl = null;

async function startCamera() {
    try {
        status.textContent = "Requesting camera access...";

        stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
        });

        video.srcObject = stream;

        await video.play();

        startBtn.disabled = true;
        stopBtn.disabled = false;

        status.textContent = "Camera started. Analyzing...";

        analysisInterval = setInterval(analyzeFrame, 1000);

    } catch (error) {
        console.error("Camera error:", error);

        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            stream = null;
        }

        video.srcObject = null;

        startBtn.disabled = false;
        stopBtn.disabled = true;

        if (error.name === "NotAllowedError") {
            status.textContent = "Camera permission denied. Please allow camera access.";
        } else if (error.name === "NotFoundError") {
            status.textContent = "No camera found on this device.";
        } else if (error.name === "NotReadableError") {
            status.textContent = "Camera is already being used by another application.";
        } else {
            status.textContent = "Unable to start camera. Please try again.";
        }
    }
}

async function analyzeFrame() {
    if (!stream || isAnalyzing) return;

    if (video.readyState !== HTMLMediaElement.HAVE_ENOUGH_DATA) {
        return;
    }

    isAnalyzing = true;

    try {
        const context = canvas.getContext("2d");

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        context.drawImage(video, 0, 0, canvas.width, canvas.height);

        const frame = canvas.toDataURL("image/jpeg", 0.8);

        const response = await fetch("/api/analyze-frame", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ frame })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Frame analysis failed");
        }

        // Mark webcam results so they render in history correctly
        data.source = "webcam";

        displayResults(data);

    } catch (error) {
        console.error("Frame analysis error:", error);
        status.textContent = "Frame analysis failed. Retrying...";
    } finally {
        isAnalyzing = false;
    }
}

function clearWebcamOverlay() {
    const context = webcamOverlay.getContext("2d");

    // Reset canvas transformation
    context.setTransform(1, 0, 0, 1, 0, 0);

    // Clear the entire canvas
    context.clearRect(
        0,
        0,
        webcamOverlay.width,
        webcamOverlay.height
    );
}

function displayResults(data) {
    latestWebcamResult = data;

    saveResultBtn.disabled = data.face_count === 0;

    if (data.face_count === 0) {
        clearWebcamOverlay();

        latestWebcamResult = null;
        saveResultBtn.disabled = true;

        results.textContent = "No face detected.";
        status.textContent = `No face detected | ${data.elapsed}s`;

        return;
    }

    drawWebcamFaceBoxes(data.faces);

    results.innerHTML = data.faces
        .map(face => {
            const scores = Object.entries(face.scores)
                .map(([emotion, score]) => `
                    <div class="flex justify-between py-1">
                        <span class="capitalize">${emotion}</span>
                        <span>${Number(score).toFixed(2)}%</span>
                    </div>
                `)
                .join("");

            return `
                <div class="bg-slate-800 rounded-lg p-4 mb-3">
                    <h3 class="text-lg font-semibold mb-2">
                        Face ${face.face_index + 1}
                    </h3>

                    <p class="text-blue-400 mb-3">
                        Dominant Emotion:
                        <strong class="capitalize">${face.dominant}</strong>
                    </p>

                    ${scores}
                </div>
            `;
        })
        .join("");

    status.textContent =
        `${data.face_count} face(s) detected | ${data.elapsed}s`;
}

// Handle image selection
imageInput.addEventListener("change", () => {
    const file = imageInput.files[0];

    // Reset previous results
    imageResults.innerHTML = "";
    imageStatus.textContent = "";
    imagePreviewContainer.classList.add("hidden");
    analyzeImageBtn.disabled = true;

    // Clear previous image overlay
    const context = imageOverlay.getContext("2d");
    context.clearRect(0, 0, imageOverlay.width, imageOverlay.height);

    // Revoke previous preview URL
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
        imageStatus.textContent = "Unsupported image format.";
        imageInput.value = "";
        return;
    }

    const MAX_FILE_SIZE = 5 * 1024 * 1024;

    if (file.size > MAX_FILE_SIZE) {
        imageStatus.textContent = "File too large. Maximum size is 5 MB.";
        imageInput.value = "";
        return;
    }

    imagePreview.onload = () => {
        imageOverlay.width = imagePreview.naturalWidth;
        imageOverlay.height = imagePreview.naturalHeight;

        const context = imageOverlay.getContext("2d");
        context.clearRect(
            0,
            0,
            imageOverlay.width,
            imageOverlay.height
        );

        imagePreviewContainer.classList.remove("hidden");
        analyzeImageBtn.disabled = false;
        imageStatus.textContent = "Image ready for analysis.";
    };

    imagePreview.onerror = () => {
        imageStatus.textContent = "Unable to load this image.";
        analyzeImageBtn.disabled = true;
        URL.revokeObjectURL(imagePreviewUrl);
        imagePreviewUrl = null;
    };

    imagePreviewUrl = URL.createObjectURL(file);
    imagePreview.src = imagePreviewUrl;
});


// Analyze selected image
analyzeImageBtn.addEventListener("click", async () => {
    const file = imageInput.files[0];

    if (!file) {
        imageStatus.textContent = "Please select an image first.";
        return;
    }

    const formData = new FormData();
    formData.append("image", file);

    analyzeImageBtn.disabled = true;
    imageStatus.textContent = "Analyzing image...";
    imageResults.innerHTML = "";

    const context = imageOverlay.getContext("2d");
    context.clearRect(0, 0, imageOverlay.width, imageOverlay.height);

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

        addToHistory(data);
        drawFaceBoxes(data.faces);

        if (data.face_count === 0) {
            imageStatus.textContent = "Analysis completed. No faces detected.";
            imageResults.textContent = "No faces detected.";
            return;
        }

        imageStatus.textContent =
            `Analysis completed in ${data.elapsed} seconds.`;

        imageResults.innerHTML = data.faces
            .map(face => {
                const scores = Object.entries(face.scores)
                    .map(([emotion, score]) => `
                        <div class="flex justify-between py-2 border-b border-slate-700">
                            <span class="capitalize">${emotion}</span>
                            <span>${Number(score).toFixed(2)}%</span>
                        </div>
                    `)
                    .join("");

                return `
                    <div class="bg-slate-800 rounded-lg p-4 mb-3">
                        <h3 class="text-lg font-semibold mb-2">
                            Face ${face.face_index + 1}
                        </h3>

                        <p class="text-blue-400 mb-3">
                            Dominant Emotion:
                            <strong class="capitalize">${face.dominant}</strong>
                        </p>

                        ${scores}
                    </div>
                `;
            })
            .join("");

    } catch (error) {
        console.error("Image analysis error:", error);
        imageStatus.textContent = error.message;

    } finally {
        analyzeImageBtn.disabled = false;
    }
});

function stopCamera() {
    // Stop the frame analysis interval
    if (analysisInterval) {
        clearInterval(analysisInterval);
        analysisInterval = null;
    }

    // Stop webcam tracks
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }

    // Disconnect webcam
    video.srcObject = null;

    // Reset analysis state
    isAnalyzing = false;
    latestWebcamResult = null;

    // Clear webcam overlay
    clearWebcamOverlay();

    // Reset buttons
    startBtn.disabled = false;
    stopBtn.disabled = true;
    saveResultBtn.disabled = true;
    saveResultBtn.textContent = "Save Result";

    // Reset interface
    status.textContent = "Camera is stopped.";
    results.innerHTML = "Waiting for camera...";
}

startBtn.addEventListener("click", startCamera);
stopBtn.addEventListener("click", stopCamera);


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

        // Draw face rectangle
        context.strokeStyle = "#22c55e";
        context.strokeRect(x, y, w, h);

        // Calculate label position
        const textWidth = context.measureText(label).width;
        const labelHeight = fontSize + 12;

        const labelY = Math.max(labelHeight, y);

        // Draw label background
        context.fillStyle = "#16a34a";
        context.fillRect(
            x,
            labelY - labelHeight,
            textWidth + 16,
            labelHeight
        );

        // Draw label text
        context.fillStyle = "#ffffff";
        context.fillText(
            label,
            x + 8,
            labelY - 8
        );
    });
}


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

// Save a new analysis
function addToHistory(data) {

    const entry = {
        ...data,
        savedAt: new Date().toLocaleString()
    };

    analysisHistory.unshift(entry);

    // Keep only the latest 50 results
    analysisHistory = analysisHistory.slice(0, 50);

    sessionStorage.setItem(
        "analysisHistory",
        JSON.stringify(analysisHistory)
    );

    renderHistory();
}

// Display history list
function renderHistory() {

    if (analysisHistory.length === 0) {
        historyList.innerHTML = `
            <p class="text-slate-400">
                No analysis history available.
            </p>
        `;

        return;
    }

    historyList.innerHTML = analysisHistory.map((item, index) => {

        const dominant = item.faces && item.faces.length
            ? item.faces[0].dominant
            : "No face detected";

        return `
            <button
                data-history-index="${index}"
                class="w-full text-left bg-slate-800 hover:bg-slate-700 rounded-lg p-4"
            >
                <div class="flex justify-between gap-3">

                    <div>
                        <p class="font-medium">
                            ${item.source === "image"
                                ? "Image Analysis"
                                : "Webcam Analysis"}
                        </p>

                        <p class="text-sm text-slate-400 mt-1">
                            ${item.savedAt}
                        </p>
                    </div>

                    <div class="text-right">
                        <p class="text-blue-400 capitalize">
                            ${dominant}
                        </p>

                        <p class="text-xs text-slate-400">
                            ${item.face_count} face(s)
                        </p>
                    </div>

                </div>
            </button>
        `;

    }).join("");
}

// Open an individual history result
function showHistoryDetails(index) {

    const item = analysisHistory[index];

    if (!item) return;

    const facesHTML = (item.faces || []).map(face => {

        const scores = Object.entries(face.scores)
            .map(([emotion, score]) => `
                <div class="flex justify-between py-1">
                    <span class="capitalize">${emotion}</span>
                    <span>${Number(score).toFixed(2)}%</span>
                </div>
            `).join("");

        return `
            <div class="border-t border-slate-700 pt-3 mt-3">

                <h4 class="font-semibold">
                    Face ${face.face_index + 1}
                </h4>

                <p class="text-blue-400 capitalize my-2">
                    ${face.dominant}
                </p>

                ${scores}

            </div>
        `;

    }).join("");

    historyDetails.innerHTML = `
        <div class="flex justify-between items-center mb-3">

            <h3 class="font-semibold text-lg">
                Analysis Details
            </h3>

            <button
                id="closeHistoryDetails"
                class="text-slate-400 hover:text-white"
            >
                Close
            </button>

        </div>

        <p class="text-sm text-slate-400">
            Date: ${item.savedAt}
        </p>

        <p class="text-sm text-slate-400">
            Source: ${item.source}
        </p>

        <p class="text-sm text-slate-400">
            Faces detected: ${item.face_count}
        </p>

        ${facesHTML || `
            <p class="mt-3 text-slate-400">
                No faces detected.
            </p>
        `}
    `;

    historyDetails.classList.remove("hidden");

    document.getElementById("closeHistoryDetails")
        .addEventListener("click", () => {
            historyDetails.classList.add("hidden");
        });
}

// Clear all history
clearHistoryBtn.addEventListener("click", () => {

    if (analysisHistory.length === 0) return;

    const confirmed = confirm(
        "Are you sure you want to clear all analysis history?"
    );

    if (!confirmed) return;

    analysisHistory = [];

    sessionStorage.removeItem("analysisHistory");

    historyDetails.classList.add("hidden");

    renderHistory();
});

// Handle history item clicks
historyList.addEventListener("click", (event) => {

    const button = event.target.closest("[data-history-index]");

    if (!button) return;

    const index = Number(button.dataset.historyIndex);

    showHistoryDetails(index);
});

// Restore history when the page loads
renderHistory();


downloadReportBtn.addEventListener("click", () => {
    if (analysisHistory.length === 0) {
        alert("No analysis history available to generate a report.");
        return;
    }

    const form = document.createElement("form");

    form.method = "POST";
    form.action = "/api/report";

    // Same tab: browser handles the attachment download
    form.target = "_self";

    const input = document.createElement("input");

    input.type = "hidden";
    input.name = "payload";
    input.value = JSON.stringify({
        results: analysisHistory
    });

    form.appendChild(input);
    document.body.appendChild(form);

    form.submit();
    form.remove();
});


function drawWebcamFaceBoxes(faces) {
    const context = webcamOverlay.getContext("2d");

    const rect = webcamOverlay.getBoundingClientRect();
    const containerWidth = rect.width;
    const containerHeight = rect.height;

    if (!containerWidth || !containerHeight) return;

    // Match canvas resolution to its displayed size
    const dpr = window.devicePixelRatio || 1;

    webcamOverlay.width = containerWidth * dpr;
    webcamOverlay.height = containerHeight * dpr;

    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, containerWidth, containerHeight);

    if (!video.videoWidth || !video.videoHeight) return;

    // Calculate how the object-contain video is displayed
    const scale = Math.min(
        containerWidth / video.videoWidth,
        containerHeight / video.videoHeight
    );

    const displayedWidth = video.videoWidth * scale;
    const displayedHeight = video.videoHeight * scale;

    const offsetX = (containerWidth - displayedWidth) / 2;
    const offsetY = (containerHeight - displayedHeight) / 2;

    context.lineWidth = 3;
    context.font = "bold 15px Arial";

    faces.forEach(face => {
        const { x, y, w, h } = face.box;

        const boxX = offsetX + x * scale;
        const boxY = offsetY + y * scale;
        const boxWidth = w * scale;
        const boxHeight = h * scale;

        const label = `Face ${face.face_index + 1}: ${face.dominant.toUpperCase()}`;

        context.strokeStyle = "#22c55e";
        context.strokeRect(boxX, boxY, boxWidth, boxHeight);

        const textWidth = context.measureText(label).width;
        const labelHeight = 28;

        const labelY = Math.max(labelHeight, boxY);

        context.fillStyle = "#16a34a";
        context.fillRect(
            boxX,
            labelY - labelHeight,
            textWidth + 16,
            labelHeight
        );

        context.fillStyle = "#ffffff";
        context.fillText(
            label,
            boxX + 8,
            labelY - 9
        );
    });
}


saveResultBtn.addEventListener("click", () => {
    if (!latestWebcamResult || latestWebcamResult.face_count === 0) {
        return;
    }

    addToHistory(latestWebcamResult);

    saveResultBtn.textContent = "Saved!";

    setTimeout(() => {
        saveResultBtn.textContent = "Save Result";
    }, 1500);
});


function activateTab(tab) {
    const imageActive = tab === "image";

    // Show the selected section
    imageSection.classList.toggle("hidden", !imageActive);
    liveSection.classList.toggle("hidden", imageActive);

    // Image tab styling
    imageTab.classList.toggle("border-blue-500", imageActive);
    imageTab.classList.toggle("text-blue-400", imageActive);
    imageTab.classList.toggle("border-transparent", !imageActive);
    imageTab.classList.toggle("text-slate-400", !imageActive);

    // Live tab styling
    liveTab.classList.toggle("border-blue-500", !imageActive);
    liveTab.classList.toggle("text-blue-400", !imageActive);
    liveTab.classList.toggle("border-transparent", imageActive);
    liveTab.classList.toggle("text-slate-400", imageActive);
}

imageTab.addEventListener("click", () => {
    activateTab("image");
});

liveTab.addEventListener("click", () => {
    activateTab("live");
});

// Default tab
activateTab("image");