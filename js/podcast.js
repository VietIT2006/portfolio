(() => {
    const base = new URL('../assets/music/', document.currentScript.src);
    const tracks = window.portfolioMusic.filter(track => !track.hidden);
    if (!tracks.length) return;
    const editor = document.querySelector('meta[name="music-editor"]');
    const icons = {
        back: '<path fill="currentColor" d="M5 5h2v14H5zm14 0L8 12l11 7z"/>',
        next: '<path fill="currentColor" d="M19 5h-2v14h2zM5 5l11 7-11 7z"/>',
        play: '<path fill="currentColor" d="M7 4.5v15L19 12z"/>',
        pause: '<path fill="currentColor" d="M6 5h4v14H6zm8 0h4v14h-4z"/>',
        volume: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12"/>',
        mute: '<path d="M3 9h4l5-4v14l-5-4H3zM17 10l5 5m0-5-5 5"/>',
        list: '<path d="M3 5h17M3 11h10M3 17h7M18 17V9l4-1"/><circle cx="15.5" cy="17" r="2.5"/>',
        down: '<path d="m6 9 6 6 6-6"/>',
        close: '<path d="m6 6 12 12M6 18 18 6"/>',
        add: '<path d="M12 4v16M4 12h16"/>',
        shuffle: '<path d="M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-3m4-6c2-2 3-3 5-3h2m-3-3 3 3-3 3"/>',
        repeat: '<path d="m15 2 4 4-4 4M19 6H7a4 4 0 0 0-4 4v2m6 10-4-4 4-4m-4 4h12a4 4 0 0 0 4-4v-2"/>',
        headphones: '<path d="M3 15v-3a9 9 0 0 1 18 0v3M3 14h5v7H6q-3 0-3-3zM21 14h-5v7h2q3 0 3-3z"/>'
    };

    function icon(name) {
        return `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
    }

    function button(action, name, label) {
        return `<button type="button" data-action="${action}" aria-label="${label}" title="${label}">${icon(name)}</button>`;
    }

    const player = document.createElement('section');
    player.className = 'podcast';
    player.setAttribute('aria-label', 'Winter Podcast');
    player.innerHTML = `
        <audio preload="none"></audio>
        <div class="pod-bar">
            <div class="pod-info">
                <div class="pod-art" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
                <div class="pod-caption">
                    <strong aria-live="polite"></strong>
                    <span class="pod-status">Winter Podcast</span>
                </div>
            </div>
            <div class="pod-controls">
                ${button('back', 'back', 'Previous track')}
                ${button('play', 'play', 'Play')}
                ${button('next', 'next', 'Next track')}
            </div>
            <div class="pod-timeline">
                <span class="pod-time">0:00</span>
                <input type="range" min="0" step="0.1" value="0" aria-label="Seek">
                <span class="pod-duration"></span>
            </div>
            <div class="pod-volume">
                ${button('mute', 'volume', 'Mute')}
                <input type="range" min="0" max="1" step="0.01" value="0.6" aria-label="Volume">
            </div>
            ${button('list', 'list', 'Playlist')}
            ${button('down', 'down', 'Minimize player')}
        </div>
        <div class="pod-panel" id="pod-panel" hidden>
            <div class="pod-heading">
                <strong>Winter Podcast</strong>
                ${button('shuffle', 'shuffle', 'Shuffle')}
                ${button('repeat', 'repeat', 'Repeat track')}
                ${button('close', 'close', 'Close playlist')}
            </div>
            <div class="pod-tracks"></div>
            ${editor ? `<a class="pod-manage" target="_blank" rel="noopener" href="/music">${icon('add')} Quản lý MP3 ↗</a>` : ''}
        </div>
        ${button('expand', 'headphones', 'Expand music player')}`;
    document.body.appendChild(player);

    const find = selector => player.querySelector(selector);
    const control = action => find(`[data-action="${action}"]`);
    const audio = find('audio');
    const seek = find('.pod-timeline input');
    const volume = find('.pod-volume input');
    const list = find('.pod-tracks');
    const panel = find('.pod-panel');
    const status = find('.pod-status');
    const storageKey = 'winter-podcast-v2';
    const title = find('.pod-caption strong');
    let current = 0;
    let shuffled = false;
    let queue = [];
    let history = [];

    function time(seconds) {
        return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
    }

    function setButton(action, name, label) {
        const el = control(action);
        if (el.title === label) return;
        el.innerHTML = icon(name);
        el.setAttribute('aria-label', label);
        el.title = label;
    }

    function progress(input) {
        input.style.setProperty('--filled', input.valueAsNumber / Number(input.max) * 100 + '%');
    }

    function updateTime() {
        const position = audio.currentTime;
        seek.value = position;
        seek.setAttribute('aria-valuetext', time(position));
        find('.pod-time').textContent = time(position);
        progress(seek);
    }

    function updateDuration(seconds) {
        const duration = Number.isFinite(seconds) ? seconds : 0;
        seek.disabled = !duration;
        seek.max = duration || 1;
        find('.pod-duration').textContent = duration ? time(duration) : '--:--';
        updateTime();
    }

    function updateVolume() {
        const silent = audio.muted || audio.volume === 0;
        volume.value = silent ? 0 : audio.volume;
        volume.setAttribute('aria-valuetext', Math.round(volume.value * 100) + '%');
        progress(volume);
        setButton('mute', silent ? 'mute' : 'volume', silent ? 'Unmute' : 'Mute');
    }

    function updatePlay() {
        const playing = !audio.paused && !audio.ended;
        player.classList.toggle('is-playing', playing);
        setButton('play', playing ? 'pause' : 'play', playing ? 'Pause' : 'Play');
    }

    function showPlaylist(open) {
        panel.hidden = !open;
        control('list').setAttribute('aria-expanded', String(open));
    }

    function drawPlaylist() {
        list.replaceChildren(...tracks.map((track, index) => {
            const row = document.createElement('button');
            row.type = 'button';
            const label = document.createElement('span');
            label.textContent = track.name;
            const length = document.createElement('small');
            length.textContent = track.seconds ? time(track.seconds) : 'MP3';
            row.append(label, length);
            row.title = [track.name, track.artist].filter(Boolean).join(' · ');
            if (index === current) row.setAttribute('aria-current', 'true');
            row.addEventListener('click', () => {
                resetOrder();
                select(index);
                play();
                showPlaylist(false);
                control('list').focus();
            });
            return row;
        }));
    }

    async function play() {
        status.textContent = tracks[current].artist || 'Winter Podcast';
        try {
            await audio.play();
        } catch (error) {
            if (error.name === 'AbortError') return;
            status.textContent = error.name === 'NotAllowedError' ? 'Press play to resume' : 'Track unavailable';
            updatePlay();
        }
    }

    function select(index, position = 0) {
        current = (index + tracks.length) % tracks.length;
        const track = tracks[current];
        audio.src = track.src || new URL(track.file, base).href;
        if (position > 0) audio.currentTime = position;
        player.dataset.art = current % 3;
        title.textContent = track.name;
        title.title = track.name;
        status.textContent = track.artist || 'Winter Podcast';
        updateDuration(track.seconds);
        drawPlaylist();
    }

    function resetOrder() {
        queue = [];
        history = [];
    }

    function skip(direction) {
        if (!shuffled) {
            select(current + direction);
        } else if (direction < 0) {
            if (history.length) {
                queue.push(current);
                select(history.pop());
            } else audio.currentTime = 0;
        } else {
            if (!queue.length) {
                queue = tracks.map((_, index) => index).filter(index => index !== current);
                for (let i = queue.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [queue[i], queue[j]] = [queue[j], queue[i]];
                }
            }
            history.push(current);
            if (history.length > tracks.length) history.shift();
            select(queue.pop() ?? current);
        }
        play();
    }

    audio.addEventListener('play', updatePlay);
    audio.addEventListener('pause', updatePlay);
    audio.addEventListener('ended', () => skip(1));
    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('volumechange', updateVolume);
    audio.addEventListener('loadedmetadata', () => {
        updateDuration(audio.duration);
        if (Number.isFinite(audio.duration)) {
            tracks[current].seconds = audio.duration;
            list.children[current].querySelector('small').textContent = time(audio.duration);
        }
    });
    audio.addEventListener('error', () => {
        status.textContent = 'Track unavailable';
        updatePlay();
    });
    control('shuffle').onclick = () => {
        shuffled = !shuffled;
        resetOrder();
        control('shuffle').setAttribute('aria-pressed', String(shuffled));
    };
    control('repeat').onclick = () => {
        audio.loop = !audio.loop;
        control('repeat').setAttribute('aria-pressed', String(audio.loop));
    };
    control('play').onclick = () => audio.paused ? play() : audio.pause();
    control('back').onclick = () => skip(-1);
    control('next').onclick = () => skip(1);
    seek.oninput = () => {
        audio.currentTime = seek.valueAsNumber;
        updateTime();
    };
    control('mute').onclick = () => {
        if (!audio.volume) {
            audio.volume = .6;
            audio.muted = false;
        } else audio.muted = !audio.muted;
    };
    volume.oninput = () => {
        audio.muted = false;
        audio.volume = volume.valueAsNumber;
        updateVolume();
    };

    control('list').setAttribute('aria-controls', panel.id);
    control('list').onclick = () => showPlaylist(panel.hidden);
    control('close').onclick = () => {
        showPlaylist(false);
        control('list').focus();
    };
    control('down').onclick = () => {
        showPlaylist(false);
        player.classList.add('is-mini');
        control('expand').focus();
    };
    control('expand').onclick = () => {
        player.classList.remove('is-mini');
        control('play').focus();
    };
    function updateTracks(rows) {
        const updated = rows.filter(track => !track.hidden);
        if (!updated.length) return;
        player.hidden = false;
        const selected = updated.findIndex(track => track.file === tracks[current].file);
        if (JSON.stringify(updated) === JSON.stringify(tracks)) return;
        tracks.splice(0, tracks.length, ...updated);
        resetOrder();
        if (selected < 0) {
            audio.pause();
            select(0);
        } else {
            current = selected;
            title.textContent = title.title = tracks[current].name;
            status.textContent = tracks[current].artist || 'Winter Podcast';
            drawPlaylist();
        }
    }

    if (editor && !window.musicCloud) {
        window.addEventListener('storage', async event => {
            if (event.key !== 'winter-library-change') return;
            try {
                const response = await fetch('/api/music', { cache: 'no-store' });
                if (!response.ok) return;
                updateTracks(await response.json());
            } catch { /* The local editor may have stopped. */ }
        });
    }
    document.addEventListener('pointerdown', event => {
        if (!panel.hidden && !player.contains(event.target)) showPlaylist(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        if (!panel.hidden) control('close').click();
    });

    // Keep built-in tracks in sync across the site's separate HTML pages.
    window.addEventListener('pagehide', () => {
        const state = {
            file: tracks[current]?.file,
            position: audio.currentTime,
            volume: audio.volume,
            muted: audio.muted,
            shuffled,
            repeat: audio.loop,
            mini: player.classList.contains('is-mini'),
            playing: !audio.paused && !audio.ended
        };
        try { sessionStorage.setItem(storageKey, JSON.stringify(state)); } catch {}
        audio.pause();
    });

    function restore() {
        let saved;
        try { saved = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
        const index = saved?.file ? tracks.findIndex(track => track.file === saved.file) : -1;
        audio.volume = saved?.volume ?? .6;
        audio.muted = saved?.muted ?? false;
        shuffled = !!saved?.shuffled;
        audio.loop = !!saved?.repeat;
        control('shuffle').setAttribute('aria-pressed', String(shuffled));
        control('repeat').setAttribute('aria-pressed', String(audio.loop));
        resetOrder();
        player.classList.toggle('is-mini', !!saved?.mini);
        showPlaylist(false);
        updateVolume();
        select(Math.max(index, 0), index >= 0 ? saved.position : 0);
        updatePlay();
        if (index >= 0 && saved.playing && document.referrer &&
            new URL(document.referrer).origin === location.origin) play();
    }

    // Reuse the latest playlist during navigation so cloud playback can resume immediately.
    if (window.musicCloud) {
        const key = 'winter-playlist-' + window.musicCloud.url;
        try {
            const cached = JSON.parse(sessionStorage.getItem(key));
            if (cached?.length) tracks.splice(0, tracks.length, ...cached);
        } catch {}
        window.musicCloud.watch(rows => {
            updateTracks(rows);
            try { sessionStorage.setItem(key, JSON.stringify(tracks)); } catch {}
        });
    }
    restore();
    window.addEventListener('pageshow', event => {
        if (event.persisted) restore();
    });
})();
