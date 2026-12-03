(() => {
  const KEY = "the-museum-artworks-v1";
  const config = window.MUSEUM_CONFIG || {};
  const configured = Boolean(config.supabaseUrl && config.supabaseAnonKey);
  const base = (config.supabaseUrl || "").replace(/\/$/, "");
  const headers = {
    apikey: config.supabaseAnonKey || "",
    Authorization: `Bearer ${config.supabaseAnonKey || ""}`,
    "Content-Type": "application/json"
  };

  const tipElement = document.getElementById("publish-tip");
  if (tipElement) {
    const publishTips = [
      "Make sure you publish before switching — your work isn't saved automatically.",
      "A little drawing can make someone's day.",
      "Take your time. Your note doesn't need to be perfect.",
      "Pick a color, make a mark, and leave something behind."
    ];
    let tipIndex = 0;
    window.setInterval(() => {
      tipElement.classList.add("fading");
      window.setTimeout(() => {
        tipIndex = (tipIndex + 1) % publishTips.length;
        tipElement.textContent = publishTips[tipIndex];
        tipElement.classList.remove("fading");
      }, 350);
    }, 4500);
  }

  window.Museum = {
    key: KEY,
    isShared: configured,
    getLocalArtworks() {
      try { return JSON.parse(localStorage.getItem(KEY) || "[]"); }
      catch { return []; }
    },
    async getArtworks() {
      if (!configured) return this.getLocalArtworks();
      const response = await fetch(`${base}/rest/v1/artworks?select=id,username,image,created_at&order=created_at.desc`, {
        headers: { apikey: headers.apikey, Authorization: headers.Authorization }
      });
      if (!response.ok) throw new Error(`Museum could not load (${response.status})`);
      return (await response.json()).map(row => ({
        id: row.id, username: row.username, image: row.image, createdAt: row.created_at
      }));
    },
    async saveArtwork(item) {
      if (configured) {
        const response = await fetch(`${base}/rest/v1/artworks`, {
          method: "POST",
          headers: { ...headers, Prefer: "return=minimal" },
          body: JSON.stringify({ username: item.username, image: item.image })
        });
        if (!response.ok) throw new Error(`Could not publish (${response.status}): ${await response.text()}`);
        return;
      }
      const items = this.getLocalArtworks();
      items.unshift(item);
      localStorage.setItem(KEY, JSON.stringify(items));
    },
    formatDate(iso) {
      return new Intl.DateTimeFormat(undefined, {
        year: "numeric", month: "long", day: "numeric",
        hour: "numeric", minute: "2-digit", second: "2-digit"
      }).format(new Date(iso));
    }
  };
})();
