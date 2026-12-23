(() => {
    try {
        const s = localStorage.getItem("auth.zar.mx.theme");
        const t =
            s === "light" || s === "dark"
                ? s
                : window.matchMedia("(prefers-color-scheme: light)").matches
                  ? "light"
                  : "dark";
        document.documentElement.dataset.theme = t;
        const m = document.querySelector('meta[name="theme-color"]');
        if (m) m.setAttribute("content", t === "light" ? "#f5f6f8" : "#000000");
    } catch {}
})();
