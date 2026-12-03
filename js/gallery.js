(() => {
  const grid = document.getElementById("art-grid");
  if (!grid) return;
  const modal = document.getElementById("art-modal");
  const modalImage = document.getElementById("modal-image");
  const modalName = document.getElementById("modal-name");
  const modalDate = document.getElementById("modal-date");
  let loadedIds = new Set();
  let realtimeChannel = null;
  let reloadQueued = false;

  function open(item) {
    modalImage.src = item.image;
    modalName.textContent = item.username;
    modalDate.textContent = Museum.formatDate(item.createdAt);
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }
  function close() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }
  document.getElementById("modal-close").addEventListener("click", close);
  modal.addEventListener("click", e => { if (e.target === modal) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });

  function makeCard(item) {
    const card = document.createElement("article");
    card.className = "art-card";
    card.tabIndex = 0;
    const wrap = document.createElement("div");
    wrap.className = "art-image-wrap";
    const img = document.createElement("img");
    img.src = item.image;
    img.alt = `Artwork by ${item.username}`;
    img.loading = "lazy";
    const time = document.createElement("div");
    time.className = "art-hover-time";
    time.textContent = Museum.formatDate(item.createdAt);
    wrap.append(img, time);
    const info = document.createElement("div");
    info.className = "art-info";
    const name = document.createElement("span");
    name.className = "art-name";
    name.textContent = item.username;
    info.append(name);
    card.append(wrap, info);
    card.addEventListener("click", () => open(item));
    card.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(item); }
    });
    return card;
  }

  async function load({ replace = false } = {}) {
    try {
      const items = await Museum.getArtworks();
      if (replace) {
        grid.replaceChildren();
        loadedIds = new Set();
      }
      items.forEach(item => {
        const key = String(item.id ?? `${item.createdAt}-${item.username}`);
        if (loadedIds.has(key)) return;
        loadedIds.add(key);
        grid.append(makeCard(item));
      });
      delete grid.dataset.error;
    } catch (error) {
      console.error(error);
      grid.dataset.error = "true";
    }
  }

  function enableRealtimeUpdates() {
    const config = window.MUSEUM_CONFIG || {};
    if (!config.supabaseUrl || !config.supabaseAnonKey || !window.supabase?.createClient) return;

    const client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
    realtimeChannel = client
      .channel("museum-artworks-live")
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "artworks"
      }, () => {
        // Re-fetch the ordered list so new submissions appear in the correct position.
        if (reloadQueued) return;
        reloadQueued = true;
        window.setTimeout(async () => {
          reloadQueued = false;
          await load({ replace: true });
        }, 150);
      })
      .subscribe(status => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.warn(`Museum live updates: ${status}. The gallery will still load on refresh.`);
        }
      });
  }

  load({ replace: true });
  enableRealtimeUpdates();
})();
