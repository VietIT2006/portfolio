(() => {
    const root = document.documentElement;
    const nav = document.querySelector('nav');
    const clock = document.getElementById('nav-clock');
    const motionButton = document.querySelector('.motion-toggle');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
    document.querySelector('.copyright-year').textContent = new Date().getFullYear();

    function setMotion(enabled) {
        root.dataset.motion = enabled ? 'on' : 'off';
        if (!enabled) {
            document.querySelectorAll('.arrive').forEach(el => el.classList.remove('arrive'));
        }
        const label = enabled ? 'Pause animations' : 'Play animations';
        motionButton.title = label;
        motionButton.setAttribute('aria-label', label);
        document.dispatchEvent(new Event('motionchange'));
    }

    let preference;
    try { preference = localStorage.getItem('portfolio-motion'); } catch {}
    setMotion(preference ? preference === 'on' : !reduced.matches);
    reduced.addEventListener('change', () => setMotion(!reduced.matches));
    motionButton.addEventListener('click', () => {
        root.classList.add('motion-changed');
        setMotion(root.dataset.motion === 'off');
        try { localStorage.setItem('portfolio-motion', root.dataset.motion); } catch {}
    });

    function updateClock() { clock.textContent = new Date().toTimeString().slice(0, 8); }
    updateClock();
    setInterval(updateClock, 1000);

    const links = [...nav.querySelectorAll('.nav-link a')];
    function highlightPage() {
        const current = location.pathname.replace(/index\.html$/, '');
        const active = links.find(a => a.pathname.replace(/index\.html$/, '') === current);
        links.forEach(a => a.removeAttribute('aria-current'));
        (active || links[0]).setAttribute('aria-current', 'page');
        updateScroll();
    }
    highlightPage();
    document.addEventListener('pagechange', highlightPage);

    function updateScroll() {
        const distance = root.scrollHeight - innerHeight;
        nav.style.setProperty('--progress', distance > 0 ? Math.min(1, Math.max(0, scrollY / distance)) : 0);
        nav.classList.toggle('scrolled', scrollY > 8);
    }
    window.addEventListener('scroll', updateScroll, { passive: true });
    new ResizeObserver(updateScroll).observe(document.body);

    const winter = document.createElement('div');
    winter.className = 'winter';
    winter.setAttribute('aria-hidden', 'true');
    winter.innerHTML = '<div class="snow"></div><span class="meteor"></span><span class="meteor"></span>';
    document.body.prepend(winter);
    const snow = winter.querySelector('.snow');
    for (let i = 0; i < Math.min(42, Math.ceil(innerWidth / 28)); i++) {
        const flake = document.createElement('i');
        const size = 1 + Math.random() ** 2 * 3.6;
        const duration = 24 - size * 3 + Math.random() * 4;
        flake.className = 'flake';
        flake.style.cssText = `
            width: ${size}px; height: ${size}px;
            left: ${Math.random() * 102}%;
            opacity: ${.18 + Math.random() * .5};
            animation-duration: ${duration}s;
            animation-delay: ${-Math.random() * duration}s;`;
        if (size > 3.4) flake.style.background = 'radial-gradient(#edf6ff, transparent 75%)';
        snow.appendChild(flake);
    }

    // Observe new cards too, including fetched posts and swapped skill tabs.
    if (!('IntersectionObserver' in window)) return;
    const reveal = new IntersectionObserver(entries => {
        let index = 0;
        for (const {target, isIntersecting} of entries) {
            if (!isIntersecting) continue;
            reveal.unobserve(target);
            target.classList.remove('waiting');
            if (root.dataset.motion === 'off') continue;
            target.style.setProperty('--delay', Math.min(index++, 5) * 45 + 'ms');
            target.classList.add('arrive');
            target.addEventListener('animationend', () => target.classList.remove('arrive'), {once: true});
        }
    });
    const selector = '.surface, .reveal';
    function watch(el) {
        if (root.dataset.motion === 'off') return;
        el.classList.add('waiting');
        reveal.observe(el);
    }
    const changes = new MutationObserver(records => {
        for (const record of records) {
            for (const el of record.addedNodes) {
                if (el.nodeType === 1 && el.matches(selector)) watch(el);
            }
            for (const el of record.removedNodes) {
                if (el.nodeType === 1) reveal.unobserve(el);
            }
        }
    });
    function watchPage() {
        changes.disconnect();
        reveal.disconnect();
        const content = document.querySelector('.container');
        content.querySelectorAll(selector).forEach(watch);
        changes.observe(content, {childList: true, subtree: true});
    }
    watchPage();
    document.addEventListener('pagechange', watchPage);

    document.addEventListener('pointermove', event => {
        if (!finePointer.matches || root.dataset.motion === 'off') return;
        const card = event.target.closest('.surface');
        if (!card) return;
        const bounds = card.getBoundingClientRect();
        card.style.setProperty('--x', event.clientX - bounds.left + 'px');
        card.style.setProperty('--y', event.clientY - bounds.top + 'px');
    });
})();
