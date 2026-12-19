import { reactions } from './gif-data.js?v=1';
import { collection } from './gif-catalog.js?v=1';

const labels = ['yêu thích tim','vui cười hài','ăn mừng vui','ngầu','bất ngờ ngạc nhiên','xin chào hi','lấp lánh đẹp','cảm ơn'];
const local = reactions.map((name,i) => ({
    name, tags:'pixel mèo cat ' + labels[i], ratio:4/3,
    url:new URL('../assets/reactions/' + name + '.gif',import.meta.url).href
}));
const aliases = [
    ['mèo','cat kitty cute dễ thương'], ['chó','dog puppy'], ['cười','haha hihi lol laugh funny hài'],
    ['vui','happy yay funny'],['yêu','love heart tim thương'],['nhảy','dance dancing'],
    ['buồn','sad khóc cry'],['bất ngờ','wow omg shock surprised ngạc nhiên sốc'],
    ['đồng ý','oke ok yes like'],['xin chào','hi hello wave'],['vỗ tay','clap chúc mừng'],
    ['cảm ơn','thanks thank you'],['ngầu','cool'],['hoạt hình','cartoon anime'],['tức giận','angry']
];

const clean = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replaceAll('đ','d').replace(/[-_]+/g,' ').trim();
const all = [...collection,...local].map(item => {
    const words = aliases.filter(([tag]) => item.tags.includes(tag)).map(([,terms]) => terms);
    const search = clean([item.name,item.tags, ...words, item.tags.startsWith('pixel') ? '' : 'meme'].join(' '));
    return {...item, search};
});

export function searchGifs(query) {
    const tokens = clean(query).split(/\s+/);
    return all.filter(item => tokens.every(word => item.search.includes(word)));
}

export function gifSearch(panel, choose, close) {
    panel.innerHTML = `
        <div class="gif-query">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
            <input type="search" maxlength="60" placeholder="Tìm kiếm ảnh GIF" aria-label="Tìm kiếm ảnh GIF" autocomplete="off">
        </div>
        <div class="gif-filters"></div>
        <div class="gif-scroll">
            <div class="gif-columns"><div></div><div></div></div>
            <p hidden>Không tìm thấy GIF. Hãy thử từ khác.</p>
            <button type="button" class="gif-more">Xem thêm GIF</button>
        </div>`;
    const input = panel.querySelector('input');
    const filters = panel.querySelector('.gif-filters');
    const scroll = panel.querySelector('.gif-scroll');
    const [left,right] = panel.querySelector('.gif-columns').children;
    const more = panel.querySelector('.gif-more');
    const empty = panel.querySelector('p');
    const failed = new Set();
    let results, cursor, heights, timer;
    // Native lazy loading alone can fetch the entire scrollable panel.
    const observer = window.IntersectionObserver && new IntersectionObserver(entries => {
        for (const {target, isIntersecting} of entries) {
            if (!isIntersecting || !scroll.contains(target)) continue;
            observer.unobserve(target);
            target.src = target.dataset.src;
        }
    }, {root:scroll,rootMargin:'60px'});
    function append() {
        for (const entry of results.slice(cursor,cursor+12)) {
            const button = document.createElement('button');
            button.type = 'button';
            const image = new Image();
            image.alt = entry.tags;
            image.loading = 'lazy';
            image.decoding = 'async';
            image.referrerPolicy = 'no-referrer';
            image.crossOrigin = 'anonymous';
            image.onerror = () => {
                if (!scroll.contains(button)) return;
                failed.add(entry.url);
                button.remove();
                if (left.children.length + right.children.length === 0 && !panel.hidden) refresh();
            };
            image.dataset.src = entry.url;
            button.style.aspectRatio = String(entry.ratio);
            button.onclick = () => choose(entry.url);
            button.append(image);
            const col = heights[0] <= heights[1] ? 0 : 1;
            heights[col] += 1 / entry.ratio;
            (col ? right : left).append(button);
            if (observer) observer.observe(image);
            else image.src = entry.url;
            cursor++;
        }
        more.hidden = cursor >= results.length;
    }
    function refresh() {
        clearTimeout(timer);
        observer?.disconnect();
        results = searchGifs(input.value).filter(item => !failed.has(item.url));
        for (const button of filters.children) {
            button.setAttribute('aria-pressed',String(clean(button.value) === clean(input.value)));
        }
        left.replaceChildren();
        right.replaceChildren();
        cursor = 0;
        heights = [0,0];
        scroll.scrollTop = 0;
        empty.hidden = results.length > 0;
        append();
    }
    for (const word of ['','Mèo','Vui','Yêu','Buồn','Pixel']) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.value = word;
        chip.textContent = word || 'Tất cả';
        chip.onclick = () => { input.value = word; refresh(); };
        filters.append(chip);
    }
    input.oninput = () => { clearTimeout(timer); timer = setTimeout(refresh,150); };
    input.onkeydown = event => {
        if (event.key === 'Enter') { event.preventDefault(); refresh(); }
        if (event.key === 'Escape') { event.preventDefault(); close(); }
    };
    more.onclick = append;
    return {
        open() {
            if (!left.children.length && !right.children.length) refresh();
            if (matchMedia('(pointer: fine) and (min-width: 700px)').matches) {
                input.focus({preventScroll:true});
            }
            panel.scrollIntoView({block:'center',behavior:'instant'});
        },
        clear() {
            clearTimeout(timer);
            observer?.disconnect();
            left.replaceChildren();
            right.replaceChildren();
            input.value = '';
        }
    };
}
