(() => {
  const KEY = "museum-page-direction";
  const main = document.querySelector("main");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const direction = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  if (main && direction && !reduced) {
    main.classList.add(direction === "museum" ? "page-enter-from-right" : "page-enter-from-left");
    requestAnimationFrame(() => requestAnimationFrame(() => main.classList.add("page-enter-active")));
    main.addEventListener("animationend", () => {
      main.classList.remove("page-enter-from-right", "page-enter-from-left", "page-enter-active");
    }, { once: true });
  }

  function navigate(url, destination) {
    if (reduced || !main) { window.location.href = url; return; }
    sessionStorage.setItem(KEY, destination);
    main.classList.remove("page-enter-from-right", "page-enter-from-left", "page-enter-active");
    main.classList.add(destination === "museum" ? "page-exit-to-left" : "page-exit-to-right");
    window.setTimeout(() => { window.location.href = url; }, 360);
  }

  document.querySelectorAll(".center-nav a").forEach(link => {
    const destination = link.getAttribute("href").includes("gallery") ? "museum" : "studio";
    link.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (link.classList.contains("active")) return;
      navigate(link.href, destination);
    });
  });

  window.MuseumNavigate = { toMuseum: () => navigate("gallery.html", "museum") };
})();
