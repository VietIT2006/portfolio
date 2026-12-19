import home from '../js/home.js?v=20261218-5';
import about from '../js/about.js?v=20261218-5';
import portfolio from '../js/portfolio.js?v=20261218-7';
import blog from '../js/blog.js?v=20261218-5';
import stats from '../js/stats.js?v=1';
import { recordView } from '../js/community.js?v=1';
import game from '../js/game.js?v=1';

const init = {home, about, portfolio, blog, stats, game};
const root = new URL('../', import.meta.url);
const routes = new Map([[root.pathname, 'home']]);
for (const name of Object.keys(init)) {
    routes.set(new URL('container/' + name + '/', root).pathname, name);
}

function route(url) {
    if (url.origin !== root.origin) return;
    return routes.get(url.pathname.replace(/index\.html$/, ''));
}

// Relative links must still work after pushState changes the document URL.
function resolvePaths(scope, url) {
    for (const link of scope.querySelectorAll('a[href], link[rel="stylesheet"]')) {
        link.href = new URL(link.getAttribute('href'), url).href;
    }
    for (const img of scope.querySelectorAll('img[src]')) {
        img.setAttribute('src', new URL(img.getAttribute('src'), url).href);
    }
}

// Load CSS without applying it to the current page.
function loadStyle(href, signal) {
    return new Promise((resolve, reject) => {
        const style = document.createElement('link');
        style.rel = 'stylesheet';
        style.href = href;
        style.media = 'not all';
        function fail() {
            style.remove();
            reject(new Error('Unable to load ' + href));
        }
        style.onerror = fail;
        style.onload = () => {
            signal.removeEventListener('abort', fail);
            resolve(style);
        };
        signal.addEventListener('abort', fail, {once: true});
        document.head.append(style);
    });
}

async function prepare(url, name) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
        const response = await fetch(url, {signal: controller.signal});
        if (!response.ok) throw new Error('HTTP ' + response.status);
        // Parse into an inert template. Never run the incoming document's scripts.
        const template = document.createElement('template');
        template.innerHTML = await response.text();
        const main = template.content.querySelector('main.container');
        const css = template.content.querySelector('link[data-page]');
        const title = template.content.querySelector('title')?.textContent;
        if (!main || !title || css?.dataset.page !== name) throw new Error('Invalid page');
        const href = new URL(css.getAttribute('href'), url);
        if (href.origin !== root.origin) throw new Error('Invalid stylesheet');
        // Resolve paths while the markup is inert to avoid requesting images
        // relative to the page we are leaving.
        resolvePaths(main, url);
        const content = document.importNode(main, true);
        const style = await loadStyle(href.href, controller.signal);
        init[name](content);
        return {content, title, style};
    } finally {
        clearTimeout(timer);
    }
}

resolvePaths(document, location.href);
let current = {
    content: document.querySelector('main.container'),
    style: document.querySelector('link[data-page]'),
    title: document.title
};
const initial = current.style.dataset.page;
// Only count documents and committed navigations, never hover prefetches.
function trackPage() {
    if (new URLSearchParams(location.search).get('preview') !== 'curtain') recordView();
}
trackPage();
document.addEventListener('pagechange', trackPage);
init[initial](current.content);

// One live view per section, including its form controls and event handlers.
const pages = new Map([[initial, Promise.resolve(current)]]);
function getPage(url) {
    const name = route(url);
    if (!pages.has(name)) {
        pages.set(name, prepare(url, name).catch(error => {
            pages.delete(name);
            throw error;
        }));
    }
    return pages.get(name);
}

function destination(event) {
    const link = event.target.closest('nav a[href], .actions a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href);
    if (route(url) && !url.hash && !url.search) return url;
}

function prefetch(event) {
    if (navigator.connection?.saveData) return;
    const url = destination(event);
    if (url) getPage(url).catch(() => {}); // Retry on click if prefetch failed.
}
for (const event of ['pointerover', 'focusin', 'pointerdown']) {
    document.addEventListener(event, prefetch, {passive: true});
}

history.scrollRestoration = 'manual';
let entry = history.state?.entry ?? 0;
history.replaceState({...history.state, entry}, '');
const positions = new Map();
let navigation = 0;

async function navigate(url, backEntry) {
    const id = ++navigation;
    positions.set(entry, scrollY);
    current.content.dispatchEvent(new Event('pageleave'));
    try {
        const [next] = await Promise.all([getPage(url), window.curtains.close()]);
        if (id !== navigation) return;
        if (backEntry === undefined) {
            history.pushState({entry: ++entry}, '', url);
            positions.delete(entry);
        } else {
            entry = backEntry;
        }
        if (next !== current) {
            current.style.media = 'not all';
            next.style.media = 'all';
            current.content.replaceWith(next.content);
            current = next;
        }
        // Both Home URLs share the same view but have distinct document titles.
        document.title = current.title;
        if (route(url) === 'home') {
            document.title = url.pathname.startsWith(root.pathname + 'container/')
                ? 'Home | Mai Sơn Việt' : 'Mai Sơn Việt | Portfolio';
        }
        window.scrollTo(0, positions.get(entry) || 0);
        current.content.tabIndex = -1;
        current.content.focus({preventScroll: true});
        document.dispatchEvent(new Event('pagechange'));
        window.curtains.reveal();
    } catch (error) {
        if (id !== navigation) return;
        console.warn('Using normal page navigation', error);
        window.curtains.cancel();
        if (location.href === url.href) location.reload();
        else location.assign(url.href);
    }
}

document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const url = destination(event);
    if (!url) return;
    event.preventDefault();
    if (url.href === location.href) {
        window.scrollTo(0, 0);
        return;
    }
    navigate(url);
});

window.addEventListener('popstate', event => {
    if (route(location) && event.state?.entry != null) {
        navigate(new URL(location.href), event.state.entry);
    }
});
