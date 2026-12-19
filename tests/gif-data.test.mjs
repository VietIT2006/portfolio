import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkGif, reactions, gifLink, maxGifSize } from '../js/gif-data.js';
import { searchGifs } from '../js/gif-search.js';

test('search matches Vietnamese with or without accents, English and local reactions', () => {
    const all = searchGifs('');
    assert.ok(all.length >= 130);
    assert.equal(new Set(all.map(item => item.url)).size, all.length);
    assert.deepEqual(searchGifs('MÈO'), searchGifs('meo'));
    assert.ok(searchGifs('meo choi dan').length);
    assert.ok(searchGifs('cat').length >= 10);
    assert.ok(searchGifs('vui').length >= 12);
    assert.equal(searchGifs('pixel').length, reactions.length);
    assert.equal(searchGifs('zyx-no-match').length, 0);
});

const image = name => readFileSync(new URL('../assets/reactions/' + name + '.gif', import.meta.url));

test('the library contains animated GIFs within the upload limits', () => {
    for (const name of reactions) {
        const data = image(name);
        checkGif(data);
        assert.ok(data.includes('NETSCAPE2.0'));
    }
});

test('reject oversized, renamed, truncated and oversized canvas files', () => {
    assert.throws(() => checkGif(new Uint8Array(maxGifSize + 1)), /size/);
    assert.throws(() => checkGif(new Uint8Array(120)), /format/);
    assert.throws(() => checkGif(image('love').subarray(0, 20)), /format/);
    const gif = image('yay');
    gif.writeUInt16LE(1601,6);
    assert.throws(() => checkGif(gif), /dimensions/);
});

test('accept direct links from supported GIF CDNs only', () => {
    for (const domain of ['media.giphy.com','media2.giphy.com','media.tenor.com','i.imgur.com']) {
        assert.equal(gifLink('https://' + domain + '/asset.gif?width=100').hostname, domain);
    }
    for (const value of ['http://i.imgur.com/a.gif','data:text/plain,hi','https://media.tenor.com.example.org/a.gif',
        'https://i.imgur.com@localhost/a.gif','https://media.giphy.com/page','https://127.0.0.1/photo.gif']) {
        assert.throws(() => gifLink(value), /link/);
    }
});
