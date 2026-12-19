import { rpc } from './community.js?v=1';
import { checkGif, downloadGif, gifLink, maxGifSize } from './gif-data.js?v=1';
import { gifSearch } from './gif-search.js?v=1';

const prefix = 'data:image/gif;base64,';

async function storedGif(id, reply) {
    const data = await rpc('portfolio_review_gif', {p_review_id:id, p_reply:reply});
    if (!data) throw new Error('download');
    return data.replace(/\s/g, '');
}

// A page can have 20 reviews plus replies. Never load all 40 attachments up front.
class ReviewGif extends HTMLElement {
    connectedCallback() {
        if (this.childElementCount) return;
        if (!window.IntersectionObserver) return this.load();
        this.observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) this.load();
        }, {rootMargin:'180px'});
        this.observer.observe(this);
    }
    disconnectedCallback() {
        this.observer?.disconnect();
    }
    async load() {
        this.observer?.disconnect();
        this.textContent = 'GIF…';
        try {
            const img = new Image();
            img.alt = this.reply ? 'Admin GIF' : 'GIF';
            img.src = prefix + await storedGif(this.reviewId, this.reply);
            await img.decode();
            this.replaceChildren(img);
        } catch {
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.textContent = this.vi ? 'Tải lại GIF' : 'Retry GIF';
            retry.onclick = () => this.load();
            this.replaceChildren(retry);
        }
    }
}
customElements.define('review-gif', ReviewGif);

export function showGif(paragraph, row, reply = false, vi = false) {
    if (paragraph.nextElementSibling?.matches('review-gif')) paragraph.nextElementSibling.remove();
    if (!(reply ? row.reply_has_gif : row.has_gif)) return;
    const gif = document.createElement('review-gif');
    Object.assign(gif, {reviewId:row.id, reply, vi});
    paragraph.after(gif);
}

async function readGif(blob) {
    if (blob.size > maxGifSize) throw new Error('size');
    checkGif(new Uint8Array(await blob.arrayBuffer()));
    const reader = new FileReader();
    const result = new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = () => reject(new Error('format'));
    });
    reader.readAsDataURL(blob);
    return result;
}

export function gifPicker(input, vi = false) {
    const t = (en,vn) => vi ? vn : en;
    const messages = {
        size:t('Choose a GIF up to 2 MB.', 'Hãy chọn GIF tối đa 2 MB.'),
        dimensions:t('GIFs must be at most 1600 × 1600 px.', 'Kích thước GIF tối đa 1600 × 1600 px.'),
        format:t('Please choose a valid GIF.', 'Tệp GIF không hợp lệ.'),
        link:t('Paste a direct .gif link from GIPHY, Tenor or Imgur.', 'Dán link .gif trực tiếp từ GIPHY, Tenor hoặc Imgur.'),
        download:t('Could not load this GIF. Try uploading the file.', 'Không tải được GIF. Hãy thử chọn tệp từ máy.')
    };
    const root = document.createElement('div');
    root.className = 'gif-picker';
    root.innerHTML = `
        <div class="gif-tools">
            <button type="button" class="gif-open" aria-expanded="false"><b>GIF</b> ${t('Library','Thư viện')}</button>
            <button type="button" class="gif-upload"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 16V3m-6 6 6-6 6 6M4 15v5h16v-5"/></svg>${t('Upload GIF','Tải GIF lên')}</button>
            <button type="button" class="gif-link" aria-expanded="false">${t('Link','Liên kết')}</button>
            <span>2 MB</span>
        </div>
        <input hidden type="file" accept="image/gif,.gif">
        <div class="gif-library" hidden></div>
        <div class="gif-address" hidden>
            <small>${messages.link}</small>
            <input type="url" aria-label="${t('GIF link','Link GIF')}" placeholder="https://media.giphy.com/…/giphy.gif" autocomplete="off" disabled>
            <button type="button">${t('Attach','Đính kèm')}</button>
        </div>
        <div class="gif-preview" hidden><img alt="${t('GIF preview','Xem trước GIF')}"><button type="button" aria-label="${t('Remove GIF','Gỡ GIF')}">×</button></div>
        <small role="status"></small>`;
    input.after(root);
    const get = selector => root.querySelector(selector);
    const file = get('[type=file]'), library = get('.gif-library'), address = get('.gif-address');
    const url = get('[type=url]'), open = get('.gif-open'), link = get('.gif-link');
    const preview = get('.gif-preview'), img = get('img'), message = get('[role=status]');
    let data = null, pending = false, frozen = false, version = 0, failedEdit = false;
    let search;

    function toggle(panel) {
        library.hidden = panel !== library;
        address.hidden = panel !== address;
        open.setAttribute('aria-expanded', String(!library.hidden));
        link.setAttribute('aria-expanded', String(!address.hidden));
        url.disabled = address.hidden || pending || frozen;
        if (library.hidden) search?.clear();
        else search.open();
        if (!address.hidden) url.focus();
        message.textContent = '';
    }
    function disable() {
        for (const button of root.querySelectorAll('button')) button.disabled = pending || frozen;
        library.inert = pending || frozen;
        url.disabled = address.hidden || pending || frozen;
    }
    async function select(source, editing = false) {
        if (pending || frozen) return;
        const current = ++version;
        pending = true;
        disable();
        message.textContent = t('Loading GIF…','Đang tải GIF…');
        try {
            const value = await source();
            const test = new Image();
            test.src = prefix + value;
            await test.decode();
            if (current !== version) return;
            data = value;
            failedEdit = false;
            img.src = test.src;
            preview.hidden = false;
            url.value = '';
            toggle();
        } catch (error) {
            if (current !== version) return;
            if (editing) failedEdit = true;
            message.textContent = editing ? 'Không đọc được GIF cũ. Hãy hủy và mở lại hoặc chọn GIF thay thế.'
                : messages[error.message] || (error.name === 'EncodingError' ? messages.format : messages.download);
        } finally {
            if (current === version) {
                pending = false;
                disable();
            }
        }
    }
    function reset() {
        version++;
        pending = failedEdit = false;
        data = null;
        preview.hidden = true;
        img.removeAttribute('src');
        url.value = file.value = '';
        toggle();
        disable();
    }
    open.onclick = () => {
        search ??= gifSearch(library, src => select(async () => readGif(await downloadGif(src))),
            () => { toggle(); open.focus(); });
        toggle(library.hidden ? library : null);
    };
    link.onclick = () => toggle(address.hidden ? address : null);
    get('.gif-upload').onclick = () => file.click();
    file.onchange = () => {
        const chosen = file.files[0];
        file.value = '';
        if (chosen) select(() => readGif(chosen));
    };
    const attach = () => select(async () => readGif(await downloadGif(gifLink(url.value))));
    get('.gif-address button').onclick = attach;
    url.onkeydown = event => {
        if (event.key === 'Enter') { event.preventDefault(); attach(); }
    };
    input.addEventListener('paste', event => {
        const gif = Array.from(event.clipboardData?.files || []).find(f => f.type === 'image/gif');
        if (gif && !frozen) { event.preventDefault(); select(() => readGif(gif)); }
    });
    get('.gif-preview button').onclick = () => { reset(); open.focus(); };
    return {
        get value() { return data; },
        ready() {
            if (pending || failedEdit) return false;
            if (!address.hidden && url.value.trim()) { attach(); return false; }
            return true;
        },
        lock(value) { frozen = value; disable(); },
        edit(row) {
            reset();
            if (row.reply_has_gif) select(() => storedGif(row.id,true),true);
        },
        reset
    };
}
