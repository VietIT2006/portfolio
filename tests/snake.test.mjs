import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, columns, newRound, rows, steer } from '../js/snake.js';

const playing = () => ({...newRound(), state: 'running'});

test('the opening apple grows the snake and respawns off its body', () => {
    const game = playing();
    const start = game.body.length;
    for (let i = 0; i < 4; i++) advance(game);
    assert.equal(game.score, 10);
    assert.equal(game.body.length, start + 1);
    const [x, y] = game.food;
    assert.ok(x >= 0 && x < columns && y >= 0 && y < rows);
    assert.ok(!game.body.some(([a, b]) => a === x && b === y));
});

test('two quick corners are buffered and reversals are ignored', () => {
    const game = playing();
    for (const key of ['left','up','down','left','up']) steer(game,key);
    assert.deepEqual(game.turns, ['up','left']);
    advance(game);
    assert.deepEqual(game.body[0], [11,6]);
    advance(game);
    assert.deepEqual(game.body[0], [10,6]);
});

test('a wall or a body hit ends the game, but the departing tail is safe', () => {
    const game = playing();
    game.body = [[columns-1,0],[columns-2,0]];
    advance(game);
    assert.equal(game.state, 'over');
    const loop = playing();
    loop.body = [[1,1],[1,2],[2,2],[2,1]];
    const longer = {...loop, body: [...loop.body,[3,1]]};
    advance(loop);
    advance(longer);
    assert.equal(loop.state, 'running');
    assert.equal(longer.state, 'over');
});

test('non-running states do not advance', () => {
    for (const state of ['ready', 'paused', 'over', 'won']) {
        const game = {...newRound(), state};
        const before = structuredClone(game);
        advance(game);
        assert.deepEqual(game, before);
    }
});

test('filling the last cell wins without trying to place more apples', () => {
    const game = playing();
    game.body = [];
    for (let y = 0; y < rows; y++) {
        for (let i = 0; i < columns; i++) {
            game.body.push([y % 2 ? i : columns-1-i, y]);
        }
    }
    game.food = game.body.shift();
    advance(game);
    assert.equal(game.state, 'won');
    assert.equal(game.food, null);
    assert.equal(game.body.length, columns * rows);
});
