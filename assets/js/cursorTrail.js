class CursorTrail {
  constructor() {
    this.canvas = document.getElementById("cursor-trail-canvas");
    this.ctx = this.canvas?.getContext("2d");
    this.cursor = document.getElementById("custom-cursor");
    this.points = [];
    this.frame = null;
    this.maxAge = 420;
    this.trackedIframes = new WeakSet();

    if (!matchMedia("(pointer: fine)").matches) return;

    document.documentElement.classList.add("has-custom-cursor");
    const setIframeHover = (isHovering, event) => {
      this.cursor?.classList.toggle("is-over-iframe", isHovering);
      this.cursor?.classList.remove("is-hovering");
      if (isHovering) {
        this.points.length = 0;
        this.ctx?.clearRect(0, 0, window.innerWidth, window.innerHeight);
      } else {
        this.cursor?.style.setProperty("--cursor-x", `${event.clientX}px`);
        this.cursor?.style.setProperty("--cursor-y", `${event.clientY}px`);
      }
    };
    const trackIframe = (iframe) => {
      if (this.trackedIframes.has(iframe)) return;
      this.trackedIframes.add(iframe);
      iframe.addEventListener("pointerenter", (event) => setIframeHover(true, event));
      iframe.addEventListener("pointerleave", (event) => {
        const hoveredFrame = document.elementFromPoint(event.clientX, event.clientY)?.closest("iframe");
        if (hoveredFrame !== iframe) setIframeHover(false, event);
      });
    };
    document.querySelectorAll("iframe").forEach(trackIframe);
    new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach((node) => {
      if (node instanceof HTMLIFrameElement) trackIframe(node);
      else if (node instanceof Element) node.querySelectorAll("iframe").forEach(trackIframe);
    }))).observe(document.documentElement, { childList: true, subtree: true });

    window.addEventListener("pointermove", (event) => {
      this.cursor?.style.setProperty("--cursor-x", `${event.clientX}px`);
      this.cursor?.style.setProperty("--cursor-y", `${event.clientY}px`);
    }, { passive: true });
    document.addEventListener("pointerover", (event) => {
      const isIframe = event.target instanceof HTMLIFrameElement;
      this.cursor?.classList.toggle("is-over-iframe", isIframe);
      this.cursor?.classList.toggle("is-hovering", !isIframe && Boolean(event.target.closest("a, button, [role='button']")));
      if (isIframe) {
        this.points.length = 0;
        this.ctx?.clearRect(0, 0, window.innerWidth, window.innerHeight);
      } else {
        this.cursor?.style.setProperty("--cursor-x", `${event.clientX}px`);
        this.cursor?.style.setProperty("--cursor-y", `${event.clientY}px`);
      }
    });
    window.addEventListener("pointerdown", () => this.cursor?.classList.add("is-pressed"));
    window.addEventListener("pointerup", () => this.cursor?.classList.remove("is-pressed"));
    window.addEventListener("blur", () => this.cursor?.classList.remove("is-pressed", "is-hovering"));

    if (!this.ctx || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    this.resize();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("pointermove", (event) => this.addPoint(event), { passive: true });
    window.addEventListener("pointerleave", () => this.points.length = 0);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.points.length = 0;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    });
  }

  resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(window.innerWidth * ratio);
    this.canvas.height = Math.round(window.innerHeight * ratio);
    this.canvas.style.width = `${window.innerWidth}px`;
    this.canvas.style.height = `${window.innerHeight}px`;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  addPoint(event) {
    const previous = this.points[this.points.length - 1];
    if (previous && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 3) return;

    this.points.push({ x: event.clientX, y: event.clientY, time: performance.now() });
    if (this.points.length > 32) this.points.shift();
    if (!this.frame) this.frame = requestAnimationFrame((time) => this.draw(time));
  }

  draw(time) {
    this.frame = null;
    this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    this.points = this.points.filter((point) => time - point.time < this.maxAge);

    for (let i = 1; i < this.points.length; i++) {
      const start = this.points[i - 1];
      const end = this.points[i];
      const age = time - end.time;
      const opacity = (1 - age / this.maxAge) * 0.28;
      this.ctx.beginPath();
      this.ctx.moveTo(start.x, start.y);
      this.ctx.lineTo(end.x, end.y);
      this.ctx.strokeStyle = `rgba(240, 68, 79, ${opacity})`;
      this.ctx.lineWidth = 1 + opacity * 4;
      this.ctx.lineCap = "round";
      this.ctx.stroke();
    }

    if (this.points.length) {
      const last = this.points[this.points.length - 1];
      const opacity = Math.max(0, (1 - (time - last.time) / this.maxAge) * 0.32);
      this.ctx.beginPath();
      this.ctx.arc(last.x, last.y, 2.5, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(255, 166, 160, ${opacity})`;
      this.ctx.fill();
      this.frame = requestAnimationFrame((nextTime) => this.draw(nextTime));
    }
  }
}

document.addEventListener("DOMContentLoaded", () => new CursorTrail());
