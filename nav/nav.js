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

    // Minimal winter loading overlay
    const loader = document.createElement('div');
    loader.className = 'winter-loader';
    loader.innerHTML = `
        <div class="winter-loader__spinner">
            <span class="winter-loader__dot"></span>
        </div>
    `;
    document.body.appendChild(loader);

    setTimeout(() => {
        loader.classList.add('is-hidden');
        setTimeout(() => loader.remove(), 400);
    }, 450);

    // Subtle falling snow particles
    const snowContainer = document.createElement('div');
    snowContainer.className = 'winter-snow-container';
    document.body.appendChild(snowContainer);

    const flakeCount = 32;
    for (let i = 0; i < flakeCount; i++) {
        const flake = document.createElement('span');
        const size = 2 + Math.random() * 4;
        flake.className = 'snowflake';
        flake.style.width = `${size}px`;
        flake.style.height = `${size}px`;
        flake.style.left = `${Math.random() * 100}%`;
        flake.style.opacity = `${0.2 + Math.random() * 0.5}`;
        if (size > 4.5) {
            flake.style.filter = 'blur(1px)';
        }
        flake.style.animationDuration = `${7 + Math.random() * 9}s`;
        flake.style.animationDelay = `${-Math.random() * 12}s`;
        snowContainer.appendChild(flake);
    }
});
