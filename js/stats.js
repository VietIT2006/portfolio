import { rpc, latestView, onDisplay } from './community.js?v=1';

const format = new Intl.NumberFormat('en-US');
const dateLabel = day => new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', timeZone: 'UTC'
});

export default function initStats(content) {
    const get = selector => content.querySelector(selector);
    const plot = get('.plot');
    const grid = get('.grid-lines');
    const bars = get('.bars');
    const dates = get('.dates');
    const slider = get('input');
    const status = get('#stats-status');
    const refresh = get('.refresh');
    let days = 7;
    let metric = 'visitors';
    let data;
    let version = 0;

    function highlight(index) {
        if (!data) return;
        const row = data.daily[index];
        const label = dateLabel(row.day) + '  ·  ' + format.format(row.visitors) +
            (row.visitors === 1 ? ' visitor' : ' visitors') + '  /  ' +
            format.format(row.views) + (row.views === 1 ? ' view' : ' views');
        status.textContent = label;
        slider.value = index;
        slider.setAttribute('aria-valuetext', label);
        bars.querySelector('.selected')?.classList.remove('selected');
        bars.children[index].classList.add('selected');
    }

    function draw() {
        const {daily} = data;
        const step = Math.max(1, Math.ceil(Math.max(...daily.map(d => d[metric])) / 4));
        grid.replaceChildren();
        bars.replaceChildren();
        dates.replaceChildren();
        for (let n = 4; n >= 0; n--) {
            const line = document.createElement('span');
            line.textContent = format.format(n * step);
            grid.append(line);
        }
        daily.forEach(row => {
            const bar = document.createElement('i');
            bar.style.setProperty('--height', (row[metric] / (step * 4) * 100) + '%');
            bars.append(bar);
        });
        const ticks = days === 7 ? 4 : 5;
        for (let i = 0; i < ticks; i++) {
            const tick = document.createElement('span');
            tick.textContent = dateLabel(daily[Math.round(i * (days - 1) / (ticks - 1))].day);
            dates.append(tick);
        }
        plot.dataset.metric = metric;
        slider.max = days - 1;
        plot.hidden = false;
        highlight(days - 1);
    }

    async function load() {
        const request = ++version;
        refresh.disabled = true;
        plot.hidden = true;
        data = null;
        status.textContent = 'Loading visitor data…';
        get('#review-count').textContent = 'All reviews';
        content.querySelectorAll('[data-value]').forEach(el => el.textContent = '—');
        content.querySelectorAll('.period').forEach(el => el.textContent = 'Last ' + days + ' days');
        try {
            await latestView;
            if (request !== version) return;
            const next = await rpc('portfolio_stats', {p_days: days});
            if (request !== version) return;
            data = next;
            for (const key of ['visitors','views','total']) {
                get('[data-value="' + key + '"]').textContent = format.format(data[key]);
            }
            get('[data-value="average"]').textContent = data.average == null ? '—' : Number(data.average).toFixed(1) + ' / 5';
            get('#review-count').textContent = format.format(data.reviews) + (data.reviews === 1 ? ' review' : ' reviews');
            draw();
        } catch {
            if (request === version) status.textContent = 'Visitor data is unavailable. Please try refreshing.';
        } finally {
            if (request === version) refresh.disabled = false;
        }
    }
    content.addEventListener('click', event => {
        const button = event.target.closest('[data-days], [data-metric]');
        if (!button || button.getAttribute('aria-pressed') === 'true') return;
        button.parentNode.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', 'true');
        if (button.dataset.days) {
            days = Number(button.dataset.days);
            load();
        } else {
            metric = button.dataset.metric;
            if (data) draw();
        }
    });
    slider.addEventListener('input', () => highlight(Number(slider.value)));
    function point(event) {
        const rect = slider.getBoundingClientRect();
        const index = Math.floor((event.clientX - rect.left) / rect.width * days);
        highlight(Math.max(0, Math.min(days - 1, index)));
    }
    slider.addEventListener('pointermove', point);
    slider.addEventListener('click', point);
    refresh.addEventListener('click', load);
    onDisplay(content, load);
}
