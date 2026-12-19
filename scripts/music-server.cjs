const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const { promisify } = require('node:util');
const run = promisify(require('node:child_process').execFile);

const root = path.resolve(__dirname, '..');
const music = path.join(root, 'assets', 'music');
const manifest = path.join(root, 'data', 'music.js');
const port = Number(process.env.PORT || 4186);
const host = '127.0.0.1:' + port;
const origin = 'http://' + host;
const prefix = 'window.portfolioMusic = ';
const tracks = JSON.parse(fs.readFileSync(manifest, 'utf8').trim().slice(prefix.length, -1));
const hashes = new Map();

function save(next) {
    const temp = manifest + '.tmp';
    fs.writeFileSync(temp, prefix + JSON.stringify(next, null, 2) + ';\n');
    fs.renameSync(temp, manifest);
    tracks.splice(0, tracks.length, ...next);
}

function json(res, code, data) {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
}

async function metadata(file) {
    const {stdout} = await run('ffprobe', [
        '-v', 'error', '-protocol_whitelist', 'file', '-f', 'mp3',
        '-select_streams', 'a:0', '-show_entries', 'stream=codec_name:format=duration:format_tags=artist,title',
        '-of', 'json', file
    ], {windowsHide: true, timeout: 20000});
    const {streams, format} = JSON.parse(stdout);
    if (streams?.[0]?.codec_name !== 'mp3' || !(Number(format?.duration) > 0)) {
        throw new Error('Invalid MP3');
    }
    return { seconds: Math.round(Number(format.duration)), ...format.tags };
}

async function upload(req, res, inspectOnly = false) {
    const name = decodeURIComponent(req.headers['x-music-name'] || '');
    if (!/\.mp3$/i.test(name)) return json(res, 400, {error: 'Vui lòng chọn tệp MP3.'});
    const temp = path.join(music, '.' + randomUUID() + '.part');
    try {
        const hash = createHash('sha256');
        req.on('data', chunk => hash.update(chunk));
        await pipeline(req, fs.createWriteStream(temp, {flags: 'wx'}));
        const id = hash.digest('hex');
        if (hashes.has(id)) return json(res, 409, {error: 'Bài này đã có trong thư viện.'});
        let info;
        try {
            info = await metadata(temp);
        } catch (error) {
            if (error.code === 'ENOENT') throw error;
            return json(res, 400, {error: 'Không đọc được âm thanh MP3 trong tệp.'});
        }
        const stem = path.basename(name).slice(0, -4).trim();
        const slug = stem.toLowerCase().normalize('NFD').replace(/đ/g, 'd')
            .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 54);
        const track = {
            name: info.title?.trim() || stem || 'MP3',
            artist: info.artist?.trim() || '',
            file: (slug || 'track') + '-' + id.slice(0, 12) + '.mp3',
            seconds: info.seconds
        };
        if (inspectOnly) return json(res, 200, {...track, file: id + '.mp3'});
        // No await between the duplicate check and the manifest update.
        if (hashes.has(id)) return json(res, 409, {error: 'Bài này đã có trong thư viện.'});
        const dest = path.join(music, track.file);
        fs.copyFileSync(temp, dest, fs.constants.COPYFILE_EXCL);
        try { save([...tracks, track]); }
        catch (error) {
            fs.unlinkSync(dest);
            throw error;
        }
        hashes.set(id, track.file);
        json(res, 201, track);
    } finally {
        fs.rmSync(temp, {force: true});
    }
}

const types = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.gif': 'image/gif'
};

function serve(req, res, url) {
    const route = url === '/music' ? '/scripts/music-admin.html' : url;
    const relative = (route.endsWith('/') ? route + 'index.html' : route).slice(1);
    const type = types[path.extname(relative).toLowerCase()];
    const allowed = /^(?:index\.html$|(?:container|assets|css|nav|js|data|imgForuser)\/)/.test(relative);
    if ((!allowed && url !== '/music') || !type || relative.includes('..') || relative.includes('\\')) {
        return res.writeHead(404).end();
    }
    const file = path.join(root, relative);
    const stat = fs.statSync(file, {throwIfNoEntry: false});
    if (!stat?.isFile()) return res.writeHead(404).end();
    res.setHeader('Content-Type', type);
    if (type.startsWith('text/html')) {
        const html = fs.readFileSync(file, 'utf8');
        return res.end(html.replace('</head>', '<meta name="music-editor" content="/music"></head>'));
    }
    let start = 0, end = stat.size - 1;
    if (type === 'audio/mpeg') {
        res.setHeader('Accept-Ranges', 'bytes');
        const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
        if (range) {
            start = Number(range[1]);
            if (range[2]) end = Math.min(end, Number(range[2]));
            if (start > end) return res.writeHead(416, {'Content-Range': 'bytes */' + stat.size}).end();
            res.statusCode = 206;
            res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + stat.size);
        }
    }
    res.setHeader('Content-Length', end - start + 1);
    if (req.method === 'HEAD' || !stat.size) return res.end();
    const stream = fs.createReadStream(file, {start, end});
    res.on('close', () => stream.destroy());
    stream.on('error', () => res.destroy());
    stream.pipe(res);
}

const server = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    try {
        if (req.headers.host !== host) return res.writeHead(403).end();
        const url = new URL(req.url, origin).pathname;
        if (req.method === 'GET' || req.method === 'HEAD') {
            if (url === '/api/music/setup') {
                res.setHeader('Content-Type', 'text/plain; charset=utf-8');
                return res.end(fs.readFileSync(path.join(__dirname, 'portfolio-music.sql')));
            }
            if (url === '/api/music') return json(res, 200, tracks);
            return serve(req, res, url);
        }
        if (req.method !== 'POST' || req.headers.origin !== origin || req.headers['x-music-editor'] !== '1') {
            return res.writeHead(403).end();
        }
        if (url === '/api/music/inspect') return await upload(req, res, true);
        if (url === '/api/music') return await upload(req, res);
        if (url === '/api/music/visibility') {
            const file = req.headers['x-music-file'];
            const track = tracks.find(item => item.file === file);
            if (!track) return json(res, 404, {error: 'Không tìm thấy bài nhạc.'});
            if (!track.hidden && tracks.filter(item => !item.hidden).length === 1) {
                return json(res, 400, {error: 'Hãy giữ ít nhất một bài trong danh sách.'});
            }
            save(tracks.map(item => item === track ? {...item, hidden: !item.hidden} : item));
            return json(res, 200, tracks);
        }
        res.writeHead(404).end();
    } catch (error) {
        console.error(error.message);
        if (!res.headersSent) json(res, 500, {error: 'Không lưu được nhạc. Kiểm tra cửa sổ chạy máy chủ.'});
    }
});

async function start() {
    for (const track of tracks) {
        const hash = createHash('sha256');
        for await (const chunk of fs.createReadStream(path.join(music, track.file))) hash.update(chunk);
        hashes.set(hash.digest('hex'), track.file);
    }
    server.listen(port, '127.0.0.1', () => console.log('MP3 manager: ' + origin + '/music'));
}
start().catch(error => { console.error(error); process.exitCode = 1; });
