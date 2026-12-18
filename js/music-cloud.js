(() => {
    const url = 'https://oaxvqnwnmxvcabrjbqbe.supabase.co';
    const key = 'sb_publishable_7DmYGWo0PhXlgqUTfiQ9iw_P4PYBEdD';
    if (!url || !key) return;

    const sdk = new URL('vendor/supabase-2.120.1.js', document.currentScript.src);
    const local = new URL('../assets/music/', document.currentScript.src);
    const table = 'portfolio_tracks';
    const bucket = 'portfolio-mp3';
    const ready = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = sdk.href;
        script.onload = () => resolve(window.supabase.createClient(url, key, {
            auth: {persistSession: false, detectSessionInUrl: false, storageKey: 'portfolio-mp3'}
        }));
        script.onerror = () => reject(new Error('Không tải được thư viện Supabase.'));
        document.head.appendChild(script);
    });

    async function read() {
        const client = await ready;
        const {data, error} = await client.from(table)
            .select('file,name,artist,seconds,hidden,builtin').order('id');
        if (error) throw error;
        return data.map(track => ({
            ...track,
            src: track.builtin ? new URL(track.file, local).href :
                client.storage.from(bucket).getPublicUrl(track.file).data.publicUrl
        }));
    }

    function watch(refresh) {
        let channel;
        let running = false;
        let pending = false;
        async function sync() {
            if (running) { pending = true; return; }
            running = true;
            try { refresh(await read()); }
            catch (error) { console.warn('Playlist unavailable', error.message); }
            finally {
                running = false;
                if (pending) { pending = false; sync(); }
            }
        }
        async function start() {
            const client = await ready;
            channel = client.channel('portfolio-playlist')
                .on('postgres_changes', {event: '*', schema: 'public', table}, sync)
                .subscribe(status => { if (status === 'SUBSCRIBED') sync(); });
        }
        sync();
        start().catch(() => {});
        window.addEventListener('pagehide', () => channel?.unsubscribe());
        window.addEventListener('pageshow', e => { if (e.persisted) start().catch(() => {}); });
        document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
        setInterval(() => { if (!document.hidden && channel?.state !== 'joined') sync(); }, 30000);
    }
    window.musicCloud = {url, ready, read, watch, table, bucket};
})();
