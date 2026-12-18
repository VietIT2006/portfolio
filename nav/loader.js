(() => {
    const root = document.documentElement;
    let preference;
    try { preference = localStorage.getItem('portfolio-motion'); } catch {}
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    function enabled() {
        const setting = root.dataset.motion || preference;
        return setting ? setting === 'on' : !reduced.matches;
    }
    const internal = document.referrer && new URL(document.referrer).origin === location.origin;
    const loader = document.createElement('div');
    loader.className = 'winter-loader';
    loader.setAttribute('aria-hidden', 'true');
    loader.innerHTML = `
        <div class="curtain" aria-hidden="true"></div>
        <div class="curtain curtain-right" aria-hidden="true"></div>
        <div class="winter-seal" aria-hidden="true">
            <svg viewBox="-48 -48 96 96" fill="none" stroke="currentColor">
                <circle r="46" opacity=".5" stroke-dasharray="1 4"/>
                <circle r="41" fill="#09172d"/>
                <g stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path id="snow-arm" d="M0 -8V-30M-8 -20L0 -13L8 -20M-5 -27L0 -22L5 -27"/>
                    <use href="#snow-arm" transform="rotate(60)"/>
                    <use href="#snow-arm" transform="rotate(120)"/>
                    <use href="#snow-arm" transform="rotate(180)"/>
                    <use href="#snow-arm" transform="rotate(240)"/>
                    <use href="#snow-arm" transform="rotate(300)"/>
                    <path d="M0 -8L7 -4V4L0 8L-7 4V-4Z"/>
                </g>
            </svg>
        </div>`;

    const left = loader.firstElementChild;
    const start = performance.now();

    let phase;
    let timer;
    let finishClose;
    let revealFrame;
    function afterPaint(callback) {
        revealFrame = requestAnimationFrame(() => {
            revealFrame = requestAnimationFrame(callback);
        });
    }

    function setPhase(next) {
        clearTimeout(timer);
        phase = next;
        loader.dataset.phase = next;
        root.classList.toggle('curtain-active', next !== 'idle');
    }

    function complete() {
        if (phase === 'closing') {
            setPhase('waiting');
            finishClose();
            finishClose = null;
        } else if (phase === 'opening' || phase === 'closed') {
            setPhase('idle');
        }
    }

    function open() {
        if (phase !== 'closed' && phase !== 'waiting') return;
        if (!enabled()) return setPhase('idle');
        setPhase('opening');
        timer = setTimeout(complete, 800);
    }

    // The router starts fetching and closing together. Reuse an in-flight
    // transition when Back/Forward changes the destination mid-animation.
    let closing;
    window.curtains = {
        close() {
            cancelAnimationFrame(revealFrame);
            if (phase === 'closing') return closing;
            if (phase === 'waiting' || !enabled()) return;
            loader.classList.remove('first-visit');
            if (phase === 'closed') return setPhase('waiting');
            closing = new Promise(resolve => { finishClose = resolve; });
            setPhase('closing');
            timer = setTimeout(complete, 450);
            return closing;
        },
        reveal() {
            if (phase === 'waiting') afterPaint(open);
        },
        cancel() {
            cancelAnimationFrame(revealFrame);
            complete();
            setPhase('idle');
        }
    };

    document.body.prepend(loader);
    loader.addEventListener('transitionend', event => {
        if (event.target === left && event.propertyName === 'transform') complete();
    });
    if (enabled()) {
        if (!internal) loader.classList.add('first-visit');
        setPhase('closed');
        const startOpening = () => { if (phase === 'closed') open(); };
        timer = setTimeout(startOpening, internal ? 350 : 800);
        document.addEventListener('DOMContentLoaded', async () => {
            const portrait = document.getElementById('profile-picture');
            if (portrait?.decode) await portrait.decode().catch(() => {});
            const remaining = internal ? 0 : 240 - (performance.now() - start);
            setTimeout(() => afterPaint(startOpening), Math.max(0, remaining));
        }, {once: true});
    } else {
        setPhase('idle');
    }

    loader.addEventListener('click', () => {
        if (phase === 'closed') complete();
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' || event.key === 'Tab') complete();
    });
    document.addEventListener('motionchange', () => {
        if (!enabled()) complete();
    });
    window.addEventListener('pageshow', event => {
        if (event.persisted) window.curtains.cancel();
    });
})();
