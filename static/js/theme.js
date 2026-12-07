
document.addEventListener("DOMContentLoaded", () => {
    const themeToggle = document.getElementById("themeToggle");

    if (!themeToggle) return;

    const root = document.documentElement;

    function updateTheme(theme) {
        root.dataset.theme = theme;

        try {
            localStorage.setItem("emotionai-theme", theme);
        } catch (error) {
            console.warn("Unable to save theme preference.");
        }

        const nextTheme = theme === "dark" ? "light" : "dark";

        themeToggle.setAttribute(
            "aria-label",
            `Switch to ${nextTheme} theme`
        );
    }

    // Initialize toggle from the already applied theme
    updateTheme(
        root.dataset.theme === "light" ? "light" : "dark"
    );

    // Switch between themes
    themeToggle.addEventListener("click", () => {
        const currentTheme = root.dataset.theme;

        const newTheme =
            currentTheme === "dark" ? "light" : "dark";

        updateTheme(newTheme);
    });
});
