// Artwork source only. Export winter-wide.webp at 1366×768 and winter-tall.webp
// at 520×960 CSS pixels using canvas.toDataURL('image/webp', .91).
function paintLandscape(canvas) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const scale = 1.5;
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    let seed = 7357;
    function random() {
        seed = seed * 16807 % 2147483647;
        return seed / 2147483647;
    }

    for (let i = 0; i < w * h / 2900; i++) {
        const x = random() * w;
        const y = random() * h * .82;
        const size = .35 + random() ** 4 * 1.6;
        ctx.fillStyle = 'rgba(215,233,255,' + (.2 + random() * .65) + ')';
        ctx.fillRect(x, y, size, size);
        if (size > 1.85) {
            ctx.fillRect(x - 2, y + .8, 6, .4);
            ctx.fillRect(x + .8, y - 2, .4, 6);
        }
    }

    const depth = Math.min(w * .38, h * .32);
    const horizon = ctx.createRadialGradient(w * .61, h, 0, w * .61, h, depth * 1.45);
    horizon.addColorStop(0, '#ffa66f82');
    horizon.addColorStop(.55, '#d8887836');
    horizon.addColorStop(1, '#d8887800');
    ctx.fillStyle = horizon;
    ctx.fillRect(0, 0, w, h);

    // Subdivide a ridge into crags, keeping the peaks at fixed positions.
    function ridge(points, roughness) {
        const line = [];
        function segment(x, y, endX, endY) {
            if (endX - x < 2) {
                line.push([x, y]);
                return;
            }
            const mid = (x + endX) / 2;
            const level = (y + endY) / 2 + (random() - .5) * roughness * (endX - x);
            segment(x, y, mid, level);
            segment(mid, level, endX, endY);
        }
        for (let i = 1; i < points.length; i++) {
            const [x, y] = points[i - 1];
            const [endX, endY] = points[i];
            segment(x * w, h - y * depth, endX * w, h - endY * depth);
        }
        line.push([w, h - points.at(-1)[1] * depth]);
        return line;
    }

    function silhouette(line, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (const [x, y] of line) ctx.lineTo(x, y);
        ctx.lineTo(w, h);
        ctx.fill();
    }

    const peaks = ridge([[0,.91],[.07,.65],[.12,.72],[.21,.48],[.28,.61],[.33,.5],
        [.42,.74],[.45,.66],[.49,.83],[.54,.62],[.59,.69],[.65,.5],[.73,.7],
        [.79,.57],[.87,.8],[.91,.71],[.98,1],[1,.96]], .32);
    silhouette(peaks, '#20324a');

    // Break up the snow line with angled, translucent facets.
    for (let i = 1; i < peaks.length; i++) {
        const [x, y] = peaks[i];
        const [prevX, prevY] = peaks[i - 1];
        const lit = peaks[Math.max(i - 7, 0)][1] < y;
        const length = depth * (.025 + random() * .15) * (lit ? 1 : .45);
        ctx.fillStyle = lit ? '#b0bedc39' : '#8aa5ca20';
        ctx.beginPath();
        ctx.moveTo(prevX - .5, prevY);
        ctx.lineTo(x, y);
        ctx.lineTo(x - length * (.45 + random() * .5), y + length);
        ctx.fill();
    }

    function fir(x, y, size, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (const side of [-1, 1]) {
            ctx.moveTo(x, y - size);
            for (let i = 1; i <= 12; i++) {
                const t = i / 12;
                const r = side * size * (t + .12) * (.09 + random() * .09);
                ctx.lineTo(x + r, y - size * (1 - t));
                ctx.lineTo(x + r * .42, y - size * (1 - t + .04));
            }
            ctx.lineTo(x, y + 1);
        }
        ctx.fill();
    }

    function forest(points, color, size) {
        const line = ridge(points, .09);
        silhouette(line, color);
        const height = depth * size;
        for (let i = 0; i < line.length; i += Math.max(1, Math.floor(height / 14))) {
            const [x, y] = line[i];
            fir(x, y + 2, height * (.34 + random() ** 2), color);
        }
    }

    forest([[0,.72],[.22,.28],[.35,.45],[.55,.27],[.71,.54],[.83,.43],[1,.76]], '#172841', .06);
    forest([[0,.46],[.2,.36],[.32,.23],[.52,.37],[.63,.22],[.85,.39],[1,.64]], '#0d1c30', .13);
    forest([[0,.44],[.14,.2],[.26,.27],[.39,.13],[.64,.16],[.8,.28],[.92,.21],[1,.44]], '#081323', .21);
    forest([[0,.19],[.1,.13],[.31,-.06],[.5,-.03],[.74,-.08],[.91,.09],[1,.2]], '#040b15', .28);
    for (const edge of [0, w]) {
        for (let i = 0; i < 22; i++) {
            const distance = random();
            fir(edge + (edge ? -1 : 1) * distance * depth, h, depth * (1 - distance) * (.4 + random() * .55), '#040b15');
        }
    }
}
