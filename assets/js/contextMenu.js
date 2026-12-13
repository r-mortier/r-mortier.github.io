(() => {
  const menu = document.createElement("div");
  menu.id = "custom-context-menu";
  menu.className = "custom-context-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", "Quick actions");
  menu.hidden = true;
  document.body.append(menu);

  const toast = document.createElement("div");
  toast.className = "context-menu-toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  document.body.append(toast);

  let focusReturn = null;
  let selectedAtOpen = "";
  let toastTimer = 0;

  const addHeading = (label) => {
    const heading = document.createElement("div");
    heading.className = "context-menu-heading";
    heading.setAttribute("role", "presentation");
    heading.textContent = label;
    menu.append(heading);
  };
  const addSeparator = () => {
    const separator = document.createElement("div");
    separator.className = "context-menu-separator";
    separator.setAttribute("role", "separator");
    menu.append(separator);
  };
  const addButton = (label, action, value = "") => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "context-menu-item";
    button.setAttribute("role", "menuitem");
    button.dataset.action = action;
    button.dataset.value = value;
    button.textContent = label;
    menu.append(button);
    return button;
  };
  const addLink = (label, href) => {
    const link = document.createElement("a");
    link.className = "context-menu-item";
    link.setAttribute("role", "menuitem");
    link.href = href;
    link.textContent = label;
    menu.append(link);
  };
  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 1800);
  }
  async function copyText(value, label) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        const field = document.createElement("textarea");
        field.value = value;
        field.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
        document.body.append(field);
        field.select();
        const copied = document.execCommand("copy");
        field.remove();
        if (!copied) throw new Error("Clipboard unavailable");
      }
      showToast(`${label} copied`);
    } catch (error) {
      console.warn("Could not copy to clipboard:", error);
      showToast("Copy was blocked by the browser");
    }
  }
  function closeMenu(restoreFocus = false) {
    if (menu.hidden) return;
    menu.hidden = true;
    if (restoreFocus && focusReturn?.isConnected && typeof focusReturn.focus === "function") {
      focusReturn.focus({ preventScroll: true });
    }
    focusReturn = null;
  }
  function openMenu(x, y, target) {
    const element = target instanceof Element ? target : null;
    if (element?.closest("input, textarea, select, [contenteditable='true']")) return;
    if (element && menu.contains(element)) return;

    const selection = window.getSelection?.();
    selectedAtOpen = selection && !selection.isCollapsed ? selection.toString().trim() : "";
    const sourceLink = element?.closest("a[href]");
    const linkUrl = sourceLink?.href || "";
    const canOpenLink = /^https?:\/\//i.test(linkUrl) && linkUrl !== window.location.href;
    focusReturn = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    menu.replaceChildren();
    const title = document.createElement("div");
    title.className = "context-menu-title";
    title.setAttribute("role", "presentation");
    title.textContent = "R. / QUICK MENU";
    menu.append(title);

    addHeading("Navigate");
    [["Home", "home"], ["Terminal", "terminal"], ["Projects", "projects"], ["Circle", "friends"]]
      .forEach(([label, id]) => addLink(label, `#${id}`));

    addSeparator();
    addHeading("Quick actions");
    if (selectedAtOpen) addButton("Copy selected text", "copy-selection");
    if (canOpenLink) addButton("Open link in new tab", "open-link", linkUrl);
    if (linkUrl) addButton("Copy link address", "copy-link", linkUrl);
    addButton("Copy page address", "copy-page");

    const playButton = document.getElementById("play-pause");
    const nextButton = document.getElementById("next");
    if (playButton || nextButton) {
      addSeparator();
      addHeading("Music");
      if (playButton) {
        const playLabel = playButton.getAttribute("aria-label") || "Play mix";
        addButton(playLabel, "toggle-music");
      }
      if (nextButton) addButton("Skip to next track", "next-track");
    }

    menu.hidden = false;
    menu.style.visibility = "hidden";
    menu.style.left = "0px";
    menu.style.top = "0px";
    const bounds = menu.getBoundingClientRect();
    const left = Math.max(8, Math.min(x, window.innerWidth - bounds.width - 8));
    const top = Math.max(8, Math.min(y, window.innerHeight - bounds.height - 8));
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    menu.style.visibility = "visible";
    menu.querySelector("[role='menuitem']")?.focus({ preventScroll: true });
  }

  document.addEventListener("contextmenu", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target && menu.contains(target)) {
      event.preventDefault();
      return;
    }
    if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
    event.preventDefault();
    openMenu(event.clientX, event.clientY, target);
  });
  document.addEventListener("keydown", (event) => {
    const target = document.activeElement instanceof Element ? document.activeElement : null;
    if (event.key === "Escape" && !menu.hidden) {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if ((event.key === "F10" && event.shiftKey) || event.key === "ContextMenu") {
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      const rect = target ? target.getBoundingClientRect() : { left: 12, bottom: 12 };
      openMenu(rect.left + 12, rect.bottom + 6, target);
    }
  });
  menu.addEventListener("keydown", (event) => {
    const items = [...menu.querySelectorAll("[role='menuitem']")];
    const current = items.indexOf(document.activeElement);
    let next = current;
    if (event.key === "ArrowDown") next = (current + 1) % items.length;
    else if (event.key === "ArrowUp") next = (current - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else if (event.key === "Tab") {
      closeMenu(false);
      return;
    } else return;
    event.preventDefault();
    items[next]?.focus();
  });
  menu.addEventListener("click", (event) => {
    const item = event.target instanceof Element ? event.target.closest("[role='menuitem']") : null;
    if (!item || !menu.contains(item)) return;
    if (item instanceof HTMLAnchorElement) {
      closeMenu(false);
      return;
    }

    const { action, value } = item.dataset;
    closeMenu(false);
    if (action === "copy-selection") copyText(selectedAtOpen, "Selected text");
    else if (action === "copy-link") copyText(value, "Link address");
    else if (action === "copy-page") copyText(window.location.href, "Page address");
    else if (action === "open-link") window.open(value, "_blank", "noopener,noreferrer");
    else if (action === "toggle-music") document.getElementById("play-pause")?.click();
    else if (action === "next-track") document.getElementById("next")?.click();
  });
  document.addEventListener("pointerdown", (event) => {
    if (!menu.hidden && !menu.contains(event.target)) closeMenu(false);
  });
  window.addEventListener("resize", () => closeMenu(false));
  window.addEventListener("scroll", () => closeMenu(false), { passive: true });
})();
