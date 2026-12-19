import { advance, columns, directions, newRound, rows, speeds, steer } from './snake.js?v=1';

const keys = {
    arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
    arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right'
};

function drawApple(ctx, [x,y]) {
    ctx.save();
    ctx.translate(x + .5, y + .5);
    const glow = ctx.createRadialGradient(0, 0, .15, 0, 0, 1.45);
    glow.addColorStop(0, '#ff8e6177');
    glow.addColorStop(1, '#f6525d00');
    ctx.fillStyle = glow;
    ctx.fillRect(-1.5, -1.5, 3, 3);
    ctx.strokeStyle = '#ffd096';
    ctx.lineWidth = .07;
    ctx.beginPath();
    ctx.moveTo(0, -.14);
    ctx.quadraticCurveTo(.04, -.4, -.12, -.54);
    ctx.stroke();
    ctx.fillStyle = '#a7f686';
    ctx.beginPath();
    ctx.ellipse(.15, -.42, .19, .088, -.55, 0, 2 * Math.PI);
    ctx.fill();
    const skin = ctx.createLinearGradient(-.16, -.33, .22, .47);
    skin.addColorStop(0, '#ffb078');
    skin.addColorStop(.35, '#ff6259');
    skin.addColorStop(1, '#db2145');
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(0, -.23);
    ctx.bezierCurveTo(-.56, -.55, -.53, .32, -.18, .43);
    ctx.quadraticCurveTo(0, .38, .18, .43);
    ctx.bezierCurveTo(.53, .32, .56, -.55, 0, -.23);
    ctx.fill();
    ctx.fillStyle = '#fff6cd';
    ctx.beginPath();
    ctx.ellipse(-.22, -.1, .045, .087, .4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
}

function drawHead(ctx, [x,y], direction) {
    const [dx,dy] = directions[direction];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.strokeStyle = '#ff8380';
    ctx.lineWidth = .063;
    ctx.beginPath();
    ctx.moveTo(.38, 0);
    ctx.lineTo(.66, 0);
    ctx.lineTo(.79, -.098);
    ctx.moveTo(.66, 0);
    ctx.lineTo(.79, .098);
    ctx.stroke();
    const scales = ctx.createRadialGradient(-.15, -.18, 0, 0, 0, .55);
    scales.addColorStop(0, '#b9ffe0');
    scales.addColorStop(.72, '#57efbb');
    scales.addColorStop(1, '#1cb995');
    ctx.fillStyle = scales;
    ctx.beginPath();
    ctx.roundRect(-.53, -.52, 1.09, 1.04, .41);
    ctx.fill();
    for (const side of [-1, 1]) {
        for (const [cx,cy,r,color] of [[.13,.295,.17,'#f4fffa'],[.18,.295,.103,'#06213a'],[.21,.255,.032,'white'],[.41,.09,.032,'#168c78']]) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(cx, side * cy, r, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}

function paint(ctx, game, progress) {
    const {body, food, oldTail, direction} = game;
    const scale = ctx.canvas.width / columns;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, columns, rows);
    if (food) drawApple(ctx, food);

    // Slide the two ends along the path while the bends stay on the grid.
    const points = body.map(([x, y]) => [x + .5, y + .5]);
    const lerp = (a, b) => a + (b - a) * progress;
    points[0] = points[0].map((v, i) => lerp(points[1][i], v));
    if (oldTail && progress < 1) points.push(oldTail.map((v, i) => lerp(v + .5, points.at(-1)[i])));
    const path = new Path2D();
    path.moveTo(...points[0]);
    for (let i = 1; i < points.length - 1; i++) {
        const [x,y] = points[i], [a,b] = points[i+1];
        path.quadraticCurveTo(x, y, (x+a)/2, (y+b)/2);
    }
    path.lineTo(...points.at(-1));
    ctx.lineCap = ctx.lineJoin = 'round';
    const scales = ctx.createLinearGradient(...points.at(-1), ...points[0]);
    scales.addColorStop(0, '#24b8c1');
    scales.addColorStop(.65, '#39e3bf');
    scales.addColorStop(1, '#74faca');
    for (const [color,width,offset] of [['#03122299',.94,.1],['#138f91',.86,.04],[scales,.8,-.02],['#c0ffea3d',.36,-.145]]) {
        ctx.save();
        ctx.translate(0,offset);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke(path);
        ctx.restore();
    }
    drawHead(ctx, points[0], direction);
}

export default function initGame(content) {
    const find = selector => content.querySelector(selector);
    const board = find('canvas');
    const ctx = board.getContext('2d');
    const toggle = find('.game-toggle');
    const notice = find('.game-notice');
    const choices = content.querySelectorAll('[data-speed]');
    const storageKey = 'portfolio-snow-snake-best';
    let best = 0;
    try { best = Number(localStorage.getItem(storageKey)) || 0; } catch {}
    let game = newRound();
    let speed = 'classic';
    let frame, lastStep, swipe;
    const points = n => String(n).padStart(3, '0');
    const delay = () => Math.max(75, speeds[speed] - Math.floor(game.score / 30) * 7);

    function scores() {
        if (game.score > best) {
            best = game.score;
            try { localStorage.setItem(storageKey, best); } catch {}
        }
        find('#snake-score').textContent = points(game.score);
        find('#snake-best').textContent = points(best);
    }

    function update() {
        const state = game.state;
        content.dataset.state = state;
        const labels = {ready: 'Start game', running: 'Pause', paused: 'Resume', over: 'Play again', won: 'Play again'};
        toggle.querySelector('span').textContent = labels[state];
        choices.forEach(btn => {
            btn.disabled = state === 'running' || state === 'paused';
            btn.setAttribute('aria-pressed', btn.dataset.speed === speed);
        });
        notice.hidden = state === 'running' || state === 'ready';
        if (!notice.hidden) {
            notice.querySelector('strong').textContent = {paused:'Paused', over:'Game over', won:'You win!'}[state];
            notice.querySelector('span').textContent = state === 'paused' ? 'Tap to resume' : game.score + ' points · Tap to play again';
        }
        scores();
        paint(ctx, game, 1);
    }

    function tick(now) {
        if (!content.isConnected || document.hidden) return pause();
        const smooth = document.documentElement.dataset.motion !== 'off';
        const interval = delay();
        if (now - lastStep >= interval) {
            // Cap catch-up after a slow frame so the player never misses turns.
            lastStep = Math.max(lastStep + interval, now - interval * .5);
            const before = game.score;
            advance(game);
            if (game.state !== 'running') return update();
            if (before !== game.score) scores();
            if (!smooth) paint(ctx, game, 1);
        }
        const progress = Math.max(0, Math.min(1, (now - lastStep) / interval));
        if (smooth) paint(ctx, game, progress);
        frame = requestAnimationFrame(tick);
    }

    function play(direction) {
        if (game.state === 'over' || game.state === 'won') game = newRound();
        if (direction) steer(game, direction);
        board.focus({preventScroll: true});
        game.state = 'running';
        update();
        lastStep = performance.now() - delay();
        frame = requestAnimationFrame(tick);
    }

    function pause() {
        if (game.state !== 'running') return;
        cancelAnimationFrame(frame);
        game.state = 'paused';
        update();
    }

    function action() {
        if (game.state === 'running') pause();
        else play();
    }

    function turn(direction) {
        if (game.state === 'running') steer(game, direction);
        else if (game.state === 'ready' || game.state === 'paused') play(direction);
    }

    toggle.onclick = action;
    find('.game-reset').onclick = () => {
        cancelAnimationFrame(frame);
        game = newRound();
        update();
        toggle.focus({preventScroll: true});
    };
    choices.forEach(btn => btn.onclick = () => {
        speed = btn.dataset.speed;
        if (btn.matches(':focus:not(:focus-visible)')) board.focus({preventScroll: true});
        update();
    });
    content.querySelectorAll('[data-dir]').forEach(btn => btn.onclick = () => turn(btn.dataset.dir));

    document.addEventListener('keydown', event => {
        if (!content.isConnected || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey ||
            event.target.closest('input, textarea, select, [contenteditable], .podcast')) return;
        const direction = keys[event.key.toLowerCase()];
        if (direction) {
            event.preventDefault();
            if (!event.repeat) {
                if (game.state === 'running' && event.target !== board) board.focus({preventScroll: true});
                turn(direction);
            }
        } else if (event.key === ' ' && !event.target.closest('button, a')) {
            event.preventDefault();
            if (!event.repeat) action();
        } else if (event.key === 'Escape') pause();
    });

    board.onpointerdown = event => {
        if (!event.isPrimary || event.button !== 0) return;
        board.setPointerCapture(event.pointerId);
        swipe = {x: event.clientX, y: event.clientY, moved: false};
    };
    board.onpointermove = event => {
        if (!swipe || !event.isPrimary) return;
        const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
        turn(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'));
        swipe = {x: event.clientX, y: event.clientY, moved: true};
    };
    board.onpointerup = event => {
        if (!event.isPrimary) return;
        if (swipe && !swipe.moved && game.state !== 'running') play();
        swipe = null;
    };
    board.onpointercancel = () => { swipe = null; };
    content.addEventListener('pageleave', pause);
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    window.addEventListener('pagehide', pause);
    window.addEventListener('blur', pause);
    update();
}
