import { rpc } from './community.js?v=1';

const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' });

function reviewCard(row) {
    const card = document.createElement('article');
    card.className = 'admin-review';
    card.innerHTML = `
        <div class="review-meta"><strong></strong><span></span><small></small></div>
        <p class="review-text"></p>
        <div class="published" hidden><small></small><p></p></div>
        <button class="answer" type="button" aria-expanded="false"></button>
        <form hidden>
            <label>Phản hồi công khai
                <textarea rows="4" maxlength="1200" required placeholder="Nhập câu trả lời của bạn…"></textarea>
            </label>
            <button type="submit">Gửi trả lời</button>
            <button class="secondary" type="button">Hủy</button>
        </form>
        <p role="status"></p>`;
    const find = selector => card.querySelector(selector);
    const published = find('.published');
    const answer = find('.answer');
    const form = find('form');
    const input = find('textarea');
    const submit = find('[type="submit"]');
    const cancel = find('.secondary');
    const status = find('[role="status"]');
    find('strong').textContent = row.name;
    find('.review-meta span').textContent = '★'.repeat(row.rating) + '☆'.repeat(5 - row.rating);
    find('.review-meta small').textContent = date.format(new Date(row.created_at));
    find('.review-text').textContent = row.comment || 'Chỉ đánh giá sao';
    input.setAttribute('aria-label', 'Trả lời ' + row.name);

    function display() {
        published.hidden = !row.reply;
        if (row.reply) {
            find('.published small').textContent = 'Admin · ' + date.format(new Date(row.replied_at));
            find('.published p').textContent = row.reply;
        }
        answer.textContent = row.reply ? 'Sửa trả lời' : 'Trả lời';
        answer.setAttribute('aria-expanded', 'false');
        answer.hidden = false;
        form.hidden = true;
    }
    display();
    answer.onclick = () => {
        input.value = row.reply || '';
        submit.textContent = row.reply ? 'Lưu thay đổi' : 'Gửi trả lời';
        status.textContent = '';
        answer.hidden = true;
        answer.setAttribute('aria-expanded', 'true');
        form.hidden = false;
        input.focus();
    };
    cancel.onclick = () => {
        status.textContent = '';
        display();
        answer.focus();
    };
    form.onsubmit = async event => {
        event.preventDefault();
        const body = input.value.trim();
        if (submit.disabled) return;
        if (!body) {
            status.textContent = 'Hãy nhập nội dung trả lời.';
            input.focus();
            return;
        }
        input.readOnly = submit.disabled = cancel.disabled = true;
        status.textContent = 'Đang lưu…';
        try {
            const [saved] = await rpc('portfolio_reply_save', {p_review_id: row.id, p_body: body});
            row.reply = saved.reply;
            row.replied_at = saved.replied_at;
            display();
            answer.focus();
            status.textContent = 'Đã lưu trả lời trên portfolio.';
        } catch (error) {
            status.textContent = error.code === '42501' || error.code === 'PGRST303'
                ? 'Không có quyền trả lời hoặc đánh giá đã bị ẩn. Hãy kiểm tra tài khoản quản trị.'
                : 'Chưa xác nhận được phản hồi. Hãy kiểm tra kết nối và thử lại.';
        } finally {
            input.readOnly = submit.disabled = cancel.disabled = false;
        }
    };
    return card;
}

export function enableReviewAdmin() {
    const tabs = document.querySelector('#admin-tabs');
    const panel = document.querySelector('#reply-panel');
    const music = document.querySelector('#music-panel');
    const list = panel.querySelector('.admin-reviews');
    const notice = panel.querySelector('[role="status"]');
    const more = panel.querySelector('.load-more');
    const refresh = panel.querySelector('.reload-reviews');
    let cursor = null;
    let loaded = false;

    async function load(append) {
        if (refresh.disabled) return;
        if (!append && list.querySelector('form:not([hidden])')) {
            notice.textContent = 'Hãy lưu hoặc hủy trả lời đang soạn trước khi làm mới.';
            return;
        }
        refresh.disabled = more.disabled = true;
        notice.textContent = 'Đang tải đánh giá…';
        try {
            const rows = await rpc('portfolio_review_threads', {p_before: append ? cursor : null});
            if (!append) list.replaceChildren();
            list.append(...rows.map(reviewCard));
            cursor = rows.at(-1)?.id;
            more.hidden = rows.length < 20;
            loaded = true;
            notice.textContent = list.children.length ? '' : 'Chưa có đánh giá nào.';
        } catch {
            notice.textContent = 'Chưa tải được bình luận. Hãy thử lại.';
        } finally {
            refresh.disabled = more.disabled = false;
        }
    }
    more.onclick = () => load(true);
    refresh.onclick = () => load(false);
    tabs.hidden = false;
    tabs.onclick = event => {
        const selected = event.target.closest('button');
        if (!selected) return;
        for (const tab of tabs.querySelectorAll('button')) {
            tab.setAttribute('aria-pressed', String(tab === selected));
        }
        panel.hidden = selected.getAttribute('aria-controls') !== panel.id;
        music.hidden = !panel.hidden;
        if (!panel.hidden) {
            music.querySelector('audio').pause();
            if (!loaded) load(false);
        }
    };
}
