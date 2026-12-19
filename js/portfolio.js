import { rpc, visitorId, onDisplay } from './community.js?v=1';
import { gifPicker, showGif } from './review-gifs.js?v=1';

export default function initPortfolio(content) {
    const form = content.querySelector('#review-form');
    const list = content.querySelector('#reviews-list');
    const submit = form.querySelector('#submit-btn');
    const gif = gifPicker(form.querySelector('#reviewer-comment'));
    const status = form.querySelector('.review-status');
    const summary = content.querySelector('.review-summary');
    const more = content.querySelector('.more-reviews');
    let cursor = null;
    let version = 0;
    let retryAppend = false;

    function card(row) {
        const item = document.createElement('article');
        item.className = 'review-item surface';
        item.dataset.id = row.id;
        item.innerHTML = '<div class="review-header"><span class="review-initial" aria-hidden="true"></span>' +
            '<div><strong class="reviewer-name"></strong><div class="review-stars"></div></div>' +
            '<time></time></div><p class="review-comment"></p>';
        item.querySelector('.review-initial').textContent = Array.from(row.name)[0].toUpperCase();
        item.querySelector('.reviewer-name').textContent = row.name;
        const stars = item.querySelector('.review-stars');
        stars.textContent = '★'.repeat(row.rating) + '☆'.repeat(5 - row.rating);
        stars.setAttribute('aria-label', row.rating + ' out of 5 stars');
        const time = item.querySelector('time');
        time.dateTime = row.created_at;
        time.textContent = new Date(row.created_at).toLocaleDateString('en-GB', {
            day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh'
        });
        item.querySelector('.review-comment').textContent = row.comment;
        showGif(item.querySelector('.review-comment'), row);
        if (row.reply || row.reply_has_gif) {
            const reply = document.createElement('div');
            reply.className = 'admin-reply';
            reply.innerHTML = '<div><strong>Admin</strong><time></time></div><p></p>';
            const stamp = reply.querySelector('time');
            stamp.dateTime = row.replied_at;
            stamp.textContent = new Date(row.replied_at).toLocaleDateString('en-GB', {
                day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh'
            });
            reply.querySelector('p').textContent = row.reply;
            showGif(reply.querySelector('p'), row, true);
            item.append(reply);
        }
        return item;
    }

    async function load(append = false) {
        const request = ++version;
        retryAppend = append;
        more.disabled = true;
        if (!list.children.length) summary.textContent = 'Loading reviews…';
        try {
            const rows = await rpc('portfolio_threads_v2', {p_before: append ? cursor : null});
            if (request !== version) return;
            if (!append) list.replaceChildren();
            list.append(...rows.map(card));
            cursor = rows.at(-1)?.id ?? null;
            more.hidden = rows.length < 20;
            retryAppend = true;
            more.textContent = 'Load more';
            summary.textContent = list.children.length ? 'Recent reviews' : 'Be the first to leave a review.';
        } catch {
            if (request !== version) return;
            summary.textContent = 'Could not load reviews.';
            more.hidden = false;
            more.textContent = 'Try again';
        } finally {
            if (request === version) more.disabled = false;
        }
    }
    more.addEventListener('click', () => load(retryAppend));
    onDisplay(content, () => load());

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (submit.disabled || !gif.ready()) return;
        const name = form.querySelector('#reviewer-name').value.trim();
        const rating = Number(new FormData(form).get('rating'));
        const comment = form.querySelector('#reviewer-comment').value.trim();
        if (!name || !rating) {
            status.textContent = 'Please enter your name and select a star rating.';
            return;
        }
        submit.disabled = true;
        gif.lock(true);
        status.textContent = 'Saving…';
        try {
            const [row] = await rpc('portfolio_review_add_v2', {
                p_visitor: visitorId(), p_name: name, p_rating: rating, p_comment: comment, p_gif: gif.value
            });
            if (!list.querySelector('[data-id="' + row.id + '"]')) list.prepend(card(row));
            summary.textContent = 'Recent reviews';
            status.textContent = 'Thank you! Your review has been published.';
            form.reset();
            gif.reset();
            await load();
        } catch (error) {
            status.textContent = error.code === '23505'
                ? 'You already posted a review today. Please try again tomorrow.'
                : 'Could not confirm your review. Check the list before retrying.';
        } finally {
            submit.disabled = false;
            gif.lock(false);
        }
    });
}
