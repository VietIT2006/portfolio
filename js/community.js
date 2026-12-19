const key = 'portfolio-visitor-v1';
let visitor;
export function visitorId() {
    if (visitor) return visitor;
    try { visitor = localStorage.getItem(key); } catch {}
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(visitor)) {
        if (crypto.randomUUID) visitor = crypto.randomUUID();
        else {
            // LAN previews over plain HTTP do not expose randomUUID().
            const bytes = crypto.getRandomValues(new Uint8Array(16));
            bytes[6] = (bytes[6] & 15) | 64;
            bytes[8] = (bytes[8] & 63) | 128;
            const hex = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
            visitor = hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
        }
        try { localStorage.setItem(key, visitor); } catch {}
    }
    return visitor;
}

export async function rpc(name, args) {
    const client = await window.musicCloud.ready;
    const { data, error } = await client.rpc(name, args).abortSignal(AbortSignal.timeout(12000));
    if (error) throw error;
    return data;
}

export let latestView = Promise.resolve();
export function recordView() {
    latestView = Promise.resolve().then(() => rpc('portfolio_visit', {p_visitor: visitorId()}))
        .catch(() => console.warn('This page view was not recorded.'));
}

// Prefetched views stay detached until the router actually shows them.
export function onDisplay(content, refresh) {
    function update() {
        if (content.isConnected && !document.hidden) refresh();
    }
    document.addEventListener('pagechange', update);
    document.addEventListener('visibilitychange', update);
    update();
}
