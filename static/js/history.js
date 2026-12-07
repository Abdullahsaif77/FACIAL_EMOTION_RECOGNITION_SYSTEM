
document.addEventListener("DOMContentLoaded", () => {
    const historyList = document.getElementById("historyList");
    const historyDetails = document.getElementById("historyDetails");
    const clearButton = document.getElementById("clearHistory");
    const downloadButton = document.getElementById("downloadHistoryReport");

    const HISTORY_KEY = "analysisHistory";

    const emotionColors = {
        happy: "#22C55E",
        sad: "#3B82F6",
        angry: "#EF4444",
        fear: "#A78BFA",
        neutral: "#94A3B8"
    };

    function getHistory() {
        try {
            return JSON.parse(sessionStorage.getItem(HISTORY_KEY)) || [];
        } catch {
            return [];
        }
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function renderHistory() {
        const history = getHistory();

        if (!history.length) {
            historyList.innerHTML = `
                <div class="history-empty">
                    <h3>No analyses yet</h3>
                    <p>Your completed analyses will appear here.</p>
                </div>
            `;

            historyDetails.innerHTML = `
                <div class="history-placeholder">
                    <div>
                        <h3>No results available</h3>
                        <p>Complete an image or live analysis first.</p>
                    </div>
                </div>
            `;

            downloadButton.disabled = true;
            return;
        }

        downloadButton.disabled = false;

        historyList.innerHTML = history.map((item, index) => {
            const date = item.timestamp
                ? new Date(item.timestamp).toLocaleString()
                : `Analysis ${index + 1}`;

            return `
                <button class="history-item" data-index="${index}">
                    <div class="history-item-top">
                        <strong>Analysis ${history.length - index}</strong>
                        <small>${escapeHTML(date)}</small>
                    </div>
                    <p>${Number(item.face_count) || 0} face(s) detected</p>
                </button>
            `;
        }).join("");

        historyList.querySelectorAll(".history-item").forEach(button => {
            button.addEventListener("click", () => {
                const index = Number(button.dataset.index);

                historyList.querySelectorAll(".history-item")
                    .forEach(item => item.classList.remove("active"));

                button.classList.add("active");
                showDetails(history[index]);
            });
        });

        historyList.querySelector(".history-item")?.click();
    }

    function showDetails(analysis) {
        if (!analysis) return;

        const faces = analysis.faces || [];

        let html = `
            <div class="history-details">
                <h3>Analysis Results</h3>
                <p class="summary">
                    ${Number(analysis.face_count) || 0} face(s) detected
                    ${analysis.elapsed != null
                        ? ` · ${Number(analysis.elapsed).toFixed(2)} seconds`
                        : ""}
                </p>
        `;

        if (!faces.length) {
            html += `<p>No face details were recorded for this analysis.</p>`;
        }

        faces.forEach((face, index) => {
            const dominant = String(face.dominant || "Unknown");
            const scores = face.scores || {};

            html += `
                <div class="history-face">
                    <h4>Face ${face.face_index ?? index + 1}</h4>
                    <p style="margin-bottom:14px;">
                        Dominant emotion:
                        <strong style="color:${emotionColors[dominant.toLowerCase()] || "#94A3B8"}">
                            ${escapeHTML(dominant)}
                        </strong>
                    </p>
            `;

            Object.entries(scores).forEach(([emotion, score]) => {
                const value = Math.max(0, Math.min(100, Number(score) || 0));
                const color = emotionColors[emotion.toLowerCase()] || "#64748B";

                html += `
                    <div class="emotion-score">
                        <div class="emotion-score-label">
                            <span>${escapeHTML(emotion)}</span>
                            <strong>${value.toFixed(1)}%</strong>
                        </div>
                        <div class="emotion-track">
                            <div class="emotion-fill"
                                 style="width:${value}%; background:${color};">
                            </div>
                        </div>
                    </div>
                `;
            });

            html += `</div>`;
        });

        html += `</div>`;
        historyDetails.innerHTML = html;
    }

    clearButton.addEventListener("click", () => {
        const history = getHistory();

        if (!history.length) return;

        if (confirm("Are you sure you want to clear your analysis history?")) {
            sessionStorage.removeItem(HISTORY_KEY);
            renderHistory();
        }
    });

    downloadButton.addEventListener("click", async () => {
        const history = getHistory();

        if (!history.length) return;

        try {
            const response = await fetch("/api/report", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body: new URLSearchParams({
                    payload: JSON.stringify({ results: history })
                })
            });

            if (!response.ok) {
                throw new Error("Unable to generate report.");
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = "emotionai-history-report.pdf";
            link.click();

            URL.revokeObjectURL(url);

        } catch (error) {
            alert(error.message);
        }
    });

    renderHistory();
});
