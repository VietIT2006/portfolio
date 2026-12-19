export const maxGifSize = 2 * 1024 * 1024;
export const reactions = ['love','haha','yay','cool','wow','wave','sparkle','thanks'];

export function checkGif(bytes) {
    if (bytes.length > maxGifSize) throw new Error('size');
    if (bytes.length < 35 || !/^GIF8[79]a$/.test(String.fromCharCode(...bytes.subarray(0,6))) ||
        bytes.at(-1) !== 59) throw new Error('format');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const w = view.getUint16(6,true), h = view.getUint16(8,true);
    if (!w || !h || w > 1600 || h > 1600) throw new Error('dimensions');
}

// Only the author contacts the image host. Readers receive a copy from Supabase.
export function gifLink(value) {
    let url;
    try { url = new URL(value.trim()); } catch { throw new Error('link'); }
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !/^(?:media\d*\.giphy\.com|i\.giphy\.com|media\d*\.tenor\.com|i\.imgur\.com)$/.test(url.hostname) ||
        !/\.gif$/i.test(url.pathname)) throw new Error('link');
    return url;
}

export async function downloadGif(url) {
    const response = await fetch(url, {signal: AbortSignal.timeout(12000), credentials:'omit',
        referrerPolicy:'no-referrer', redirect:'error'});
    if (!response.ok || !response.body) throw new Error('download');
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
        const {done,value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxGifSize) {
            await reader.cancel();
            throw new Error('size');
        }
        chunks.push(value);
    }
    return new Blob(chunks, {type:'image/gif'});
}
