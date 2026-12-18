export default function initAbout(content) {
    const tabs = content.querySelectorAll('.skills-tabs button');
    const skills = content.querySelector('.skills-grid');
    const groups = [
        [
            ['react', 'React & RN'], ['typescript', 'TypeScript'], ['javascript', 'JavaScript'],
            ['tailwindcss', 'Tailwind CSS'], ['java', 'Java'], ['spring', 'Spring Boot'],
            ['go', 'Go'], ['nodejs', 'Node.js'], ['electron', 'Electron'], ['mysql', 'MySQL'],
            ['mongodb', 'MongoDB'], ['supabase', 'Supabase']
        ],
        [
            ['git', 'Git'], ['github', 'GitHub'], ['linux', 'Linux VPS'], ['nginx', 'Nginx'],
            ['androidstudio', 'Android Studio'], ['vscode', 'VS Code'], ['npm', 'NPM']
        ]
    ];

    function showSkills(index) {
        tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', i === index));
        skills.innerHTML = groups[index].map(([id, name]) => {
            const icon = id === 'npm' ? 'original-wordmark' : 'original';
            return `<div class="skill-card surface">
                <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/${id}/${id}-${icon}.svg"
                    alt="" ${id === 'github' ? 'style="filter: invert(1)"' : ''}>
                <p>${name}</p>
            </div>`;
        }).join('');
    }

    tabs.forEach((tab, i) => tab.addEventListener('click', () => {
        if (tab.getAttribute('aria-pressed') !== 'true') showSkills(i);
    }));
    showSkills(0);
}
