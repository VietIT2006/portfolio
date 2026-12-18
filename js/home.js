export default function initHome(content) {
    const portrait = content.querySelector('.portrait');
    const skill = content.querySelector('#skill span');
    const roles = [skill.textContent, 'Software Engineering Student', 'Microservices, Mobile & SaaS'];
    let timer;
    let index = 0;

    const skills = [
        ['Backend', 'M3 4h18v6H3z M3 14h18v6H3z M7 7h1 M7 17h1'],
        ['Frontend', 'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18'],
        ['React Native', 'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Z M10 5h4 M11 19h2'],
        ['DevOps', 'M12 12C8 5 2 5 2 12s6 7 10 0 10-7 10 0-6 7-10 0Z'],
        ['Spring Boot', 'M4 19C-1 8 13 9 19 3c5 12-1 20-15 16Z M3 21l12-10'],
        ['MySQL', 'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6 M4 12a8 3 0 0 0 16 0'],
        ['Microservices', 'M9 3h6v6H9z M3 15h6v6H3z M15 15h6v6h-6z M12 9v3 M6 15v-3h12v3'],
        ['TypeScript', 'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18']
    ];
    const positions = ['top-left', 'top', 'top-right', 'bottom-left', 'bottom', 'bottom-right'];
    const bubble = document.createElement('span');
    bubble.className = 'skill-bubble';
    bubble.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>
        <span></span>`;
    let skillIndex = 0;

    function showSkill() {
        const choices = positions.filter(position => position !== bubble.dataset.position);
        bubble.dataset.position = choices[Math.floor(Math.random() * choices.length)];
        const [name, icon] = skills[skillIndex];
        bubble.querySelector('path').setAttribute('d', icon);
        bubble.querySelector('span').textContent = name;
        skillIndex = (skillIndex + 1) % skills.length;
    }

    // The bubble is invisible between cycles. CSS also pauses it during loading.
    showSkill();
    bubble.addEventListener('animationiteration', showSkill);
    portrait.appendChild(bubble);

    function type(erasing) {
        const role = roles[index];
        const length = skill.textContent.length + (erasing ? -1 : 1);
        skill.textContent = role.slice(0, length);
        if (length === 0) {
            index = (index + 1) % roles.length;
            timer = setTimeout(() => type(false), 160);
        } else if (length === role.length) {
            timer = setTimeout(() => type(true), 3200);
        } else {
            timer = setTimeout(() => type(erasing), erasing ? 22 : 55);
        }
    }

    function tilt(event) {
        if (event.pointerType !== 'mouse') return;
        portrait.style.setProperty('--ry', (event.clientX / innerWidth - .5) * 15 + 'deg');
        portrait.style.setProperty('--rx', (.5 - event.clientY / innerHeight) * 15 + 'deg');
    }

    function resetPortrait() {
        portrait.style.removeProperty('--rx');
        portrait.style.removeProperty('--ry');
    }

    function updateMotion() {
        clearTimeout(timer);
        index = 0;
        skill.textContent = roles[0];
        if (document.documentElement.dataset.motion === 'off' || document.hidden || !portrait.isConnected) {
            window.removeEventListener('pointermove', tilt);
            resetPortrait();
        } else {
            window.addEventListener('pointermove', tilt);
            timer = setTimeout(() => type(true), 3800);
        }
    }

    document.addEventListener('pointerleave', resetPortrait);
    document.addEventListener('visibilitychange', updateMotion);
    document.addEventListener('motionchange', updateMotion);
    document.addEventListener('pagechange', updateMotion);
    updateMotion();
}
