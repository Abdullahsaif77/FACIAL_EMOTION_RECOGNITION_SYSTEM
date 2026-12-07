
const video = document.getElementById("webcam");
const canvas = document.getElementById("canvas");
const webcamOverlay = document.getElementById("webcamOverlay");

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const saveResultBtn = document.getElementById("saveResultBtn");
const downloadReportBtn = document.getElementById("downloadReportBtn");

const status = document.getElementById("status");
const results = document.getElementById("results");
const historyList = document.getElementById("historyList");
const historyDetails = document.getElementById("historyDetails");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

const cameraPlaceholder = document.getElementById("cameraPlaceholder");
const cameraStatusText = document.getElementById("cameraStatusText");
const cameraStatusDot = document.getElementById("cameraStatusDot");

let stream = null;
let analysisInterval = null;
let isAnalyzing = false;
let latestWebcamResult = null;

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


// -------------------------
// CAMERA
// -------------------------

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

        cameraPlaceholder.classList.add("hidden");
        cameraStatusText.textContent = "Camera active";
        cameraStatusDot.style.background = "#22C55E";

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

        cameraStatusText.textContent = "Camera inactive";
        cameraStatusDot.style.background = "#94A3B8";

        if (error.name === "NotAllowedError") {
            status.textContent =
                "Camera permission denied. Please allow camera access.";
        } else if (error.name === "NotFoundError") {
            status.textContent = "No camera found on this device.";
        } else if (error.name === "NotReadableError") {
            status.textContent =
                "Camera is already being used by another application.";
        } else {
            status.textContent = "Unable to start camera. Please try again.";
        }
    }
}


// -------------------------
// FRAME ANALYSIS
// -------------------------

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

        context.drawImage(
            video,
            0,
            0,
            canvas.width,
            canvas.height
        );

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
            throw new Error(data.error || "Frame analysis failed.");
        }

        data.source = "webcam";

        displayResults(data);

    } catch (error) {
        console.error("Frame analysis error:", error);
        status.textContent = "Frame analysis failed. Retrying...";

    } finally {
        isAnalyzing = false;
    }
}

function getEmotionColor(emotion) {
    const colors = {
        happy: "#22C55E",
        sad: "#3B82F6",
        angry: "#EF4444",
        fear: "#A78BFA",
        neutral: "#94A3B8"
    };

    return colors[emotion.toLowerCase()] || "#64748B";
}


// -------------------------
// DISPLAY RESULTS
// -------------------------

function displayResults(data) {
    latestWebcamResult = data;

    if (data.face_count === 0) {
        clearWebcamOverlay();

        latestWebcamResult = null;
        saveResultBtn.disabled = true;

        results.innerHTML = `
            <div class="results-placeholder">
                <p>No face detected.</p>
                <p class="text-sm">Position your face in front of the camera.</p>
            </div>
        `;

        status.textContent = `No face detected | ${data.elapsed}s`;
        return;
    }

    saveResultBtn.disabled = false;

    drawWebcamFaceBoxes(data.faces);

    results.innerHTML = data.faces.map(face => {
        
const scores = Object.entries(face.scores)
    .map(([emotion, score]) => {
        const percentage = Math.max(
            0,
            Math.min(100, Number(score) || 0)
        );

        const color = getEmotionColor(emotion);

        return `
            <div style="margin-bottom: 16px;">

                <div class="flex justify-between items-center mb-2">

                    <span class="capitalize text-sm"
                          style="color: var(--text-secondary);">
                        ${emotion}
                    </span>

                    <span class="text-sm font-semibold"
                          style="color: ${color};">
                        ${percentage.toFixed(2)}%
                    </span>

                </div>

                <div style="
                    width: 100%;
                    height: 8px;
                    background: var(--border-primary);
                    border-radius: 20px;
                    overflow: hidden;
                ">

                    <div style="
                        width: ${percentage}%;
                        height: 100%;
                        background: ${color};
                        border-radius: 20px;
                        transition: width 0.5s ease;
                    "></div>

                </div>

            </div>
        `;
    })
    .join("");


        return `
            <div class="result-card">
                <h3>Face ${face.face_index + 1}</h3>

                <p style="color: var(--color-accent); margin-bottom: 12px;">
                    Dominant Emotion:
                    <strong class="capitalize">${face.dominant}</strong>
                </p>

                ${scores}
            </div>
        `;
    }).join("");

    status.textContent =
        `${data.face_count} face(s) detected | ${data.elapsed}s`;
}


// -------------------------
// FACE BOUNDING BOXES
// -------------------------

function clearWebcamOverlay() {
    const context = webcamOverlay.getContext("2d");

    context.setTransform(1, 0, 0, 1, 0, 0);

    context.clearRect(
        0,
        0,
        webcamOverlay.width,
        webcamOverlay.height
    );
}


function drawWebcamFaceBoxes(faces) {
    const context = webcamOverlay.getContext("2d");

    const rect = webcamOverlay.getBoundingClientRect();
    const containerWidth = rect.width;
    const containerHeight = rect.height;

    if (!containerWidth || !containerHeight) return;

    const dpr = window.devicePixelRatio || 1;

    webcamOverlay.width = containerWidth * dpr;
    webcamOverlay.height = containerHeight * dpr;

    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, containerWidth, containerHeight);

    if (!video.videoWidth || !video.videoHeight) return;

    const scale = Math.max(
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

        // Mirror the horizontal position to match the mirrored video.
        const originalX = offsetX + x * scale;
        const boxX = containerWidth - (originalX + w * scale);
        const boxY = offsetY + y * scale;

        const boxWidth = w * scale;
        const boxHeight = h * scale;

        const label =
            `Face ${face.face_index + 1}: ${face.dominant.toUpperCase()}`;

        context.strokeStyle = "#22C55E";
        context.strokeRect(boxX, boxY, boxWidth, boxHeight);

        const textWidth = context.measureText(label).width;
        const labelHeight = 28;
        const labelY = Math.max(labelHeight, boxY);

        context.fillStyle = "#16A34A";
        context.fillRect(
            boxX,
            labelY - labelHeight,
            textWidth + 16,
            labelHeight
        );

        context.fillStyle = "#FFFFFF";
        context.fillText(
            label,
            boxX + 8,
            labelY - 9
        );
    });
}



// -------------------------
// STOP CAMERA
// -------------------------

function stopCamera() {
    if (analysisInterval) {
        clearInterval(analysisInterval);
        analysisInterval = null;
    }

    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }

    video.srcObject = null;

    isAnalyzing = false;
    latestWebcamResult = null;

    clearWebcamOverlay();

    startBtn.disabled = false;
    stopBtn.disabled = true;
    saveResultBtn.disabled = true;

    saveResultBtn.textContent = "Save Result";

    cameraPlaceholder.classList.remove("hidden");
    cameraStatusText.textContent = "Camera inactive";
    cameraStatusDot.style.background = "#94A3B8";

    status.textContent = "Camera is stopped.";

    results.innerHTML = `
        <div class="results-placeholder">
            <p>Camera stopped.</p>
            <p class="text-sm">Start your camera to detect emotions.</p>
        </div>
    `;
}

startBtn.addEventListener("click", startCamera);
stopBtn.addEventListener("click", stopCamera);


// -------------------------
// SESSION HISTORY
// -------------------------

function addToHistory(data) {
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

    renderHistory();

    downloadReportBtn.disabled = analysisHistory.length === 0;
}


function renderHistory() {
    downloadReportBtn.disabled = analysisHistory.length === 0;

    if (analysisHistory.length === 0) {
        historyList.innerHTML = `
            <p style="color: var(--text-muted);">
                No analysis history available.
            </p>
        `;

        return;
    }

    historyList.innerHTML = analysisHistory.map((item, index) => {
        const dominant = item.faces?.length
            ? item.faces[0].dominant
            : "No face detected";

        return `
            <button
                data-history-index="${index}"
                class="w-full text-left result-card"
                style="cursor: pointer;"
            >
                <div class="flex justify-between gap-3">

                    <div>
                        <p style="color: var(--text-primary); font-weight: 600;">
                            Webcam Analysis
                        </p>

                        <p class="text-sm mt-1"
                           style="color: var(--text-muted);">
                            ${item.savedAt}
                        </p>
                    </div>

                    <div class="text-right">
                        <p class="capitalize"
                           style="color: var(--color-accent);">
                            ${dominant}
                        </p>

                        <p class="text-xs"
                           style="color: var(--text-muted);">
                            ${item.face_count} face(s)
                        </p>
                    </div>

                </div>
            </button>
        `;
    }).join("");
}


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
            `)
            .join("");

        return `
            <div class="result-card">
                <h3>Face ${face.face_index + 1}</h3>

                <p class="capitalize"
                   style="color: var(--color-accent);">
                    ${face.dominant}
                </p>

                ${scores}
            </div>
        `;
    }).join("");

    historyDetails.innerHTML = `
        <div class="flex justify-between items-center mb-3">
            <h3 style="color: var(--text-primary); font-weight: 700;">
                Analysis Details
            </h3>

            <button id="closeHistoryDetails" class="btn-secondary">
                Close
            </button>
        </div>

        <p class="text-sm mb-2" style="color: var(--text-secondary);">
            Date: ${item.savedAt}
        </p>

        <p class="text-sm mb-2" style="color: var(--text-secondary);">
            Source: ${item.source}
        </p>

        <p class="text-sm mb-3" style="color: var(--text-secondary);">
            Faces detected: ${item.face_count}
        </p>

        ${facesHTML || "<p>No faces detected.</p>"}
    `;

    historyDetails.classList.remove("hidden");

    document.getElementById("closeHistoryDetails")
        .addEventListener("click", () => {
            historyDetails.classList.add("hidden");
        });
}


historyList.addEventListener("click", event => {
    const button = event.target.closest("[data-history-index]");

    if (!button) return;

    showHistoryDetails(Number(button.dataset.historyIndex));
});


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


// -------------------------
// SAVE RESULT
// -------------------------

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


// -------------------------
// PDF REPORT
// -------------------------

downloadReportBtn.addEventListener("click", () => {
    if (analysisHistory.length === 0) {
        alert("No analysis history available to generate a report.");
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
        results: analysisHistory
    });

    form.appendChild(input);
    document.body.appendChild(form);

    form.submit();
    form.remove();
});


// ------------------------
// INITIALIZATION
// -------------------------

renderHistory();

window.addEventListener("beforeunload", () => {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }
});
