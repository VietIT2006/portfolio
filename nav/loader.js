(() => {
    const root = document.documentElement;
    let preference;
    try { preference = localStorage.getItem('portfolio-motion'); } catch {}
    if (preference === 'off' || (!preference && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;

    const loader = document.createElement('div');
    loader.className = 'winter-loader';
    loader.setAttribute('role', 'status');
    loader.innerHTML = `
        <img alt="" width="240" height="244" fetchpriority="high">
        <span>Loading</span>
        <div class="frost-track" aria-hidden="true"></div>`;
    loader.querySelector('img').src = new URL('snow-globe.svg', document.currentScript.src);

    // Keep repeat navigation brief. A stalled third-party asset must not trap visitors.
    const internal = document.referrer && new URL(document.referrer).origin === location.origin;
    const minimum = internal ? 320 : 800;
    const start = performance.now();
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let delay;
    const deadline = setTimeout(finish, 1500);

    function finish() {
        listeners.abort();
        clearTimeout(delay);
        clearTimeout(deadline);
        root.classList.remove('is-loading');
        loader.classList.add('is-leaving');
        setTimeout(() => loader.remove(), 200);
    }

    // Only the portrait needs to be ready for the entrance. External icons,
    // review avatars and the portfolio GIF can finish loading independently.
    document.addEventListener('DOMContentLoaded', async () => {
        const portrait = document.getElementById('profile-picture');
        if (portrait?.decode) await portrait.decode().catch(() => {});
        if (listeners.signal.aborted) return;
        delay = setTimeout(finish, Math.max(0, minimum - (performance.now() - start)));
    }, options);
    window.addEventListener('pagehide', finish, options);
    loader.addEventListener('click', finish, options);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' || event.key === 'Tab') finish();
    }, options);
    document.addEventListener('motionchange', () => {
        if (root.dataset.motion === 'off') finish();
    }, options);

    root.classList.add('is-loading');
    document.body.prepend(loader);
})();
