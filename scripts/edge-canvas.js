(() => {
    const canvases = Array.from(document.querySelectorAll(".edge"));
    if (!canvases.length) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const fps = 12;
    const rows = 12;

    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

    function keep(offset, column, row) {
        if (offset < -1.5) return false;
        if (offset >= 1.5) return true;
        return (offset + 1.5) / 3 >= (bayer[(3 & column) + ((3 & row) << 2)] + 0.5) / 16;
    }

    function wave(column, seconds) {
        return 1.4 * Math.sin(0.21 * column + 0.35 * seconds)
            + 0.9 * Math.sin(0.53 * column - 0.6 * seconds)
            + 0.5 * Math.sin(1.37 * column + 0.9 * seconds);
    }

    const items = canvases.map((canvas) => {
        const ctx = canvas.getContext("2d");
        return {
            canvas,
            ctx,
            width: 0,
            height: 0,
            ratio: 1,
            pitch: 6,
            columns: 0,
            color: "#f3f3f3",
            visible: true,
            invert: canvas.classList.contains("edge-bottom")
        };
    }).filter((item) => item.ctx);

    function draw(item, seconds) {
        const { ctx, width, height, pitch, columns, color, invert, ratio } = item;
        if (!width || !height) return;
        ctx.save();
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, width, height);
        if (invert) {
            ctx.translate(0, height);
            ctx.scale(1, -1);
        }
        ctx.fillStyle = color;
        ctx.beginPath();

        for (let column = -1; column <= columns; column += 1) {
            const x = column * pitch;
            const threshold = rows - 7 + wave(column + 173, seconds);
            let solidFrom = height;

            for (let row = 0; row < rows; row += 1) {
                const offset = row - threshold;
                if (offset >= 1.5) {
                    solidFrom = row * pitch;
                    break;
                }
                if (!keep(offset, column, row)) continue;
                const y = (row + 0.5) * pitch;
                ctx.moveTo(x + pitch, y);
                ctx.arc(x + pitch / 2, y, pitch / 2, 0, Math.PI * 2);
            }

            ctx.rect(x - 0.5, solidFrom, pitch + 1, height - solidFrom);
        }

        ctx.fill();
        ctx.restore();
    }

    function resize(item) {
        const rect = item.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const ratio = clamp(window.devicePixelRatio || 1, 1, 2);
        const pixelWidth = Math.round(rect.width * ratio);
        const pixelHeight = Math.round(rect.height * ratio);
        if (item.canvas.width === pixelWidth && item.canvas.height === pixelHeight && item.ratio === ratio) return;

        item.width = rect.width;
        item.height = rect.height;
        item.ratio = ratio;
        item.pitch = item.height / rows;
        item.columns = Math.ceil(item.width / item.pitch) + 2;
        item.canvas.width = pixelWidth;
        item.canvas.height = pixelHeight;
        item.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        item.color = getComputedStyle(document.documentElement).getPropertyValue("--text-color").trim() || item.color;
        draw(item, reducedMotion.matches ? 0 : performance.now() / 1000);
    }

    function resizeAll() {
        for (const item of items) resize(item);
    }

    let lastDraw = 0;
    function loop(now) {
        if (now - lastDraw >= 1000 / fps) {
            lastDraw = now;
            const seconds = now / 1000;
            for (const item of items) {
                if (item.visible) draw(item, seconds);
            }
        }
        requestAnimationFrame(loop);
    }

    for (const item of items) {
        resize(item);
        if (typeof ResizeObserver !== "undefined") {
            new ResizeObserver(() => resize(item)).observe(item.canvas);
        }
        if (typeof IntersectionObserver !== "undefined") {
            new IntersectionObserver(([entry]) => {
                item.visible = entry.isIntersecting;
            }).observe(item.canvas);
        }
    }

    window.addEventListener("resize", resizeAll);

    if (!reducedMotion.matches) requestAnimationFrame(loop);
})();

