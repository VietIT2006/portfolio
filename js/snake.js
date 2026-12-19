export const columns = 20;
export const rows = 16;
export const speeds = {chill: 245, classic: 180, rush: 125};
export const directions = {
    up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0]
};

export function newRound() {
    return {
        body: [[11,7],[10,7],[9,7],[9,6],[9,5],[8,5],[7,5],[6,5],[6,6],[6,7],[6,8],[6,9],[5,9],[4,9],[4,8]],
        direction: 'right', turns: [], food: [15,7], score: 0, state: 'ready'
    };
}

export function steer(game, direction) {
    const [dx, dy] = directions[direction];
    const [x, y] = directions[game.turns.at(-1) || game.direction];
    // Perpendicular turns only. Buffer a second turn between simulation ticks.
    if (game.turns.length < 2 && dx * x + dy * y === 0) game.turns.push(direction);
}

function freeCell(body) {
    const occupied = new Set(body.map(([x,y]) => y * columns + x));
    const free = [];
    for (let i = 0; i < columns * rows; i++) {
        if (!occupied.has(i)) free.push(i);
    }
    if (!free.length) return null;
    const cell = free[Math.floor(Math.random() * free.length)];
    return [cell % columns, Math.floor(cell / columns)];
}

export function advance(game) {
    if (game.state !== 'running') return;
    game.direction = game.turns.shift() || game.direction;
    const [dx, dy] = directions[game.direction];
    const [hx, hy] = game.body[0];
    const x = hx + dx, y = hy + dy;
    const eating = x === game.food[0] && y === game.food[1];
    // The last cell becomes free on this tick unless the snake grows.
    const occupied = game.body.length - (eating ? 0 : 1);
    if (x < 0 || x >= columns || y < 0 || y >= rows ||
        game.body.some(([a,b], i) => i < occupied && a === x && b === y)) {
        game.state = 'over';
        return;
    }

    game.body.unshift([x,y]);
    game.oldTail = eating ? null : game.body.pop();
    if (eating) {
        game.score += 10;
        game.food = freeCell(game.body);
        if (!game.food) game.state = 'won';
    }
}
