document.addEventListener('DOMContentLoaded', () => {
    function updateClock() {
        const clockEl = document.getElementById('nav-clock');
        if (clockEl) {
            const now = new Date();
            const hours = String(now.getHours()).padStart(2, '0');
            const minutes = String(now.getMinutes()).padStart(2, '0');
            const seconds = String(now.getSeconds()).padStart(2, '0');
            clockEl.textContent = `${hours}:${minutes}:${seconds}`;
        }
    }
    
    updateClock();
    setInterval(updateClock, 1000);

    // Highlight active nav link
    const navLinks = document.querySelectorAll('.nav-link a');
    const currentURL = window.location.href.split('?')[0].split('#')[0];
    
    navLinks.forEach(link => {
        if (link.href === currentURL) {
            link.parentElement.classList.add('active');
        }
    });

    // Winter loading overlay
    const loader = document.createElement('div');
    loader.className = 'winter-loader';
    loader.innerHTML = `
        <div class="winter-loader__ring">
            <span class="winter-loader__flake">❄</span>
        </div>
        <div class="winter-loader__text">Loading Winter...</div>
        <div class="winter-loader__bar">
            <div class="winter-loader__progress"></div>
        </div>
    `;
    document.body.appendChild(loader);

    setTimeout(() => {
        loader.classList.add('is-hidden');
        setTimeout(() => loader.remove(), 500);
    }, 700);

    // Ambient falling snowflakes
    const snowContainer = document.createElement('div');
    snowContainer.className = 'winter-snow-container';
    document.body.appendChild(snowContainer);

    const flakeSymbols = ['❄', '❅', '❆', '•'];
    const flakeCount = 28;
    for (let i = 0; i < flakeCount; i++) {
        const flake = document.createElement('span');
        flake.className = 'snowflake';
        flake.textContent = flakeSymbols[i % flakeSymbols.length];
        flake.style.left = `${Math.random() * 100}%`;
        flake.style.fontSize = `${10 + Math.random() * 14}px`;
        flake.style.opacity = `${0.25 + Math.random() * 0.55}`;
        flake.style.animationDuration = `${6 + Math.random() * 8}s`;
        flake.style.animationDelay = `${-Math.random() * 10}s`;
        snowContainer.appendChild(flake);
    }
});
