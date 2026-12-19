// Deform the existing embroidered silk on a small grid. The static SVG and CSS
// curtains remain available during setup, context loss and software rendering.
(() => {
    const loader = document.querySelector('.winter-loader');
    const canvas = document.createElement('canvas');
    const silk = new Image();
    silk.src = new URL('curtain.svg', document.currentScript.src).href;

    const vertex = `
        attribute vec3 point;
        uniform vec4 pull;
        uniform float side;
        varying vec2 uv;
        varying float light;

        void main() {
            uv = point.xy;
            float u = uv.x, v = uv.y;
            // A quadratic drape joins the leading rail to the trailing hem.
            float t = mix(mix(pull.x, pull.y, v), mix(pull.y, pull.z, v), v);
            float swing = pull.w * v;
            float wave = sin(8.0 * u - 4.5 * v + 3.0 * t + side * 0.23);
            float fold = point.z + 0.52 * wave * swing;
            float depth = 0.5 - 0.5 * cos(fold);
            float tension = 4.0 * t * (1.0 - t);

            // Compress the pleats against the jamb. Neighbouring creases
            // bunch at different rates and the loose hem lifts under load.
            float width = 1.0 - 0.77 * t;
            float x = u * width - 0.28 * t * t * t;
            x += width * (0.008 * sin(point.z) * tension + 0.036 * u * wave * swing);
            x += 0.032 * swing * sin(5.6 * v + 0.3 * side) * u;
            float y = v - v * v * tension * (0.014 * depth + 0.022 * u);
            float z = depth * (0.04 + 0.12 * t);
            light = 1.0 + tension * (0.32 * sin(fold) + 0.28 * depth - 0.22)
                        + 0.13 * wave * swing;
            gl_Position = vec4(side * (1.0 - 1.002 * x), 1.0 - 2.0 * y, z, 1.0);
        }`;
    const fragment = `
        precision mediump float;
        varying vec2 uv;
        varying float light;
        uniform sampler2D silk;
        void main() {
            gl_FragColor = vec4(texture2D(silk, uv).rgb * light, 1.0);
        }`;

    function buildMesh(gl, program) {
        // Match the seven irregular pleat widths and the gold trim in curtain.svg.
        const edges = [0, 83, 167, 294, 369, 475, 570, 684, 700];
        const steps = 16, rows = 28, columns = (edges.length - 1) * steps;
        const points = [], indices = [];
        for (let j = 0; j <= rows; j++) {
            for (let i = 0; i <= columns; i++) {
                const k = Math.min(Math.floor(i / steps), edges.length - 2);
                const x = edges[k] + (edges[k + 1] - edges[k]) * (i / steps - k);
                points.push(x / 700, j / rows, Math.min(i / steps, 7) * 2 * Math.PI);
                if (j === rows || i === columns) continue;
                const a = j * (columns + 1) + i, b = a + columns + 1;
                indices.push(a, b, a + 1, b, b + 1, a + 1);
            }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
        const point = gl.getAttribLocation(program, 'point');
        gl.enableVertexAttribArray(point);
        gl.vertexAttribPointer(point, 3, gl.FLOAT, false, 0, 0);
        return indices.length;
    }

    function setup(gl, mipmaps) {
        const program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
            gl.deleteShader(shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
        gl.useProgram(program);
        const count = buildMesh(gl, program);
        const pull = gl.getUniformLocation(program, 'pull');
        const side = gl.getUniformLocation(program, 'side');
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, silk);
        // Blend between resolutions so thin gold stitching doesn't flicker
        // as pleats compress. WebGL 1 needs a power-of-two texture for this.
        if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER,
            mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);

        const pose = new Float32Array(4);
        const from = new Float32Array(4);
        function ease(t) {
            t = Math.min(1, Math.max(0, t));
            return t * t * (3 - 2 * t);
        }

        return {
            start(opening, reversing) {
                const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(1800000 / (innerWidth * innerHeight)));
                const w = Math.round(innerWidth * scale), h = Math.round(innerHeight * scale);
                if (canvas.width !== w || canvas.height !== h) {
                    canvas.width = w;
                    canvas.height = h;
                    gl.viewport(0, 0, w, h);
                }
                if (reversing) from.set(pose);
                else from.set(opening ? [0, 0, 0, 0] : [1, 1, 1, 0]);
            },
            draw(t, opening) {
                const end = opening ? 1 : 0;
                // The hem follows the rail, with a smaller reflected wave.
                pose[0] = from[0] + (end - from[0]) * ease(t / 0.78);
                pose[1] = from[1] + (end - from[1]) * ease((t - 0.08) / 0.77);
                pose[2] = from[2] + (end - from[2]) * ease((t - 0.24) / 0.76);
                pose[3] = from[3] * (1 - ease(t)) +
                    (end - from[2]) * Math.sin(t * Math.PI) * Math.sin(t * 2.7 * Math.PI);
                gl.clear(gl.COLOR_BUFFER_BIT);
                gl.uniform4fv(pull, pose);
                for (const direction of [-1, 1]) {
                    gl.uniform1f(side, direction);
                    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
                }
            }
        };
    }

    async function prepare() {
        if (document.documentElement.dataset.motion === 'off') return;
        document.removeEventListener('motionchange', prepare);
        try {
            await silk.decode();
            const options = {
                depth: false, stencil: false, antialias: false, failIfMajorPerformanceCaveat: true
            };
            const gl2 = canvas.getContext('webgl2', options);
            const gl = gl2 || canvas.getContext('webgl', options);
            if (!gl) return;
            const renderer = setup(gl, !!gl2);
            if (!renderer) return;
            canvas.className = 'curtain-fabric';
            loader.prepend(canvas);
            window.curtains.fabric = renderer;
            canvas.addEventListener('webglcontextlost', () => {
                window.curtains.fabric = null;
                loader.classList.remove('use-fabric');
            });
        } catch {
            // The CSS transition works independently if texture upload fails.
        }
    }
    document.addEventListener('motionchange', prepare);
    window.curtains.ready = prepare();
})();
