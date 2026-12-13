/* sechan study — 인터랙티브 시각화
 * 각 시각화는 window.VIZ[key] = { init(el) } 형태. init은 정리(cleanup) 함수를 반환합니다.
 */
(function () {
  const TAU = Math.PI * 2;
  const color = (a) => `rgba(99,91,255,${a})`;
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  function mkCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.style.width = '100%';
    c.style.height = 'auto';
    return c;
  }
  function ctx2d(c) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const g = c.getContext('2d');
    c.width = c.clientWidth ? c.clientWidth * dpr : c.width * dpr;
    c.height = c.width * (c.dataset.ratio ? parseFloat(c.dataset.ratio) : 1);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return g;
  }
  function ink() { return css('--ink') || '#1b1d22'; }
  function muted() { return css('--muted') || '#71767f'; }
  function line() { return css('--line') || '#e3e3dd'; }
  function panelBg() { return css('--panel-2') || '#fbfbf9'; }

  function ctrl(labelText, attrs) {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl';
    const label = document.createElement('label');
    const b = document.createElement('b');
    const input = document.createElement('input');
    input.type = 'range';
    Object.entries(attrs || {}).forEach(([k, v]) => input.setAttribute(k, v));
    label.innerHTML = `<span>${labelText}</span>`;
    b.textContent = fmtVal(input.value, attrs && attrs.step);
    label.appendChild(b);
    wrap.appendChild(label);
    wrap.appendChild(input);
    return { wrap, input, b };
  }
  function fmtVal(v, step) {
    const n = parseFloat(v);
    if (Math.abs(n) >= 1000) return n.toLocaleString('ko-KR');
    return String(Math.round(n * 100) / 100);
  }
  function chipRow(items, active, onPick) {
    const row = document.createElement('div');
    row.className = 'ctrl-row';
    const btns = [];
    items.forEach((it, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (i === active ? ' on' : '');
      b.textContent = it;
      b.addEventListener('click', () => {
        btns.forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        onPick(i);
      });
      btns.push(b);
      row.appendChild(b);
    });
    return row;
  }

  /* ══════════════════════════ 1. Attention 히트맵 ══════════════════════════ */
  const TOKENS = ['그', '로봇', '은', '상자', '를', '빠르게', '든다', '.'];
  const FEAT = [
    [0.90, 0.10, 0.00, 0.10, 0.20, 0.00], // 그
    [0.80, 0.05, 0.05, 0.10, 0.00, 0.00], // 로봇
    [0.20, 0.95, 0.00, 0.05, 0.05, 0.00], // 은
    [0.60, 0.00, 0.95, 0.05, 0.00, 0.00], // 상자
    [0.15, 0.95, 0.00, 0.10, 0.05, 0.00], // 를
    [0.00, 0.00, 0.10, 0.85, 0.60, 0.00], // 빠르게
    [0.55, 0.00, 0.10, 0.80, 0.00, 0.00], // 든다
    [0.00, 0.00, 0.00, 0.00, 0.00, 1.00]  // .
  ];
  function seededMatrix(seed, d, scale) {
    let s = seed;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
    const M = [];
    for (let i = 0; i < d; i++) {
      const row = [];
      for (let j = 0; j < d; j++) row.push((i === j ? 2.2 : 0) + (rnd() - 0.5) * scale);
      M.push(row);
    }
    return M;
  }
  function mv(M, v) {
    return M.map((row) => row.reduce((s, x, j) => s + x * v[j], 0));
  }
  function dot(a, b) { return a.reduce((s, x, i) => s + x * b[i], 0); }
  function toHeads(n) {
    const dim = FEAT[0].length;
    return [0, 1, 2].map((h) => {
      const Wq = seededMatrix(1234 + h * 77, dim, 0.5);
      const Wk = seededMatrix(9876 + h * 131, dim, 0.5);
      return FEAT.map((x) => mv(Wq, x)).map((q, i) => ({ q, k: mv(Wk, FEAT[i]) }));
    });
  }

  const VIZ = {};
  VIZ.attention = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const canvasWrap = document.createElement('div');
      canvasWrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(520, 520);
      canvas.dataset.ratio = '1';
      canvasWrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.appendChild(canvasWrap);
      grid.appendChild(right);
      el.appendChild(grid);

      const state = { tau: 1, scaled: true, causal: false, head: 0, sel: [6, 3] };
      const heads = toHeads();

      const headChips = chipRow(['head 1', 'head 2', 'head 3'], 0, (i) => { state.head = i; draw(); });
      const scaleBtn = document.createElement('button');
      scaleBtn.type = 'button'; scaleBtn.className = 'chip on'; scaleBtn.textContent = '÷√d_k 켜짐';
      scaleBtn.addEventListener('click', () => {
        state.scaled = !state.scaled;
        scaleBtn.classList.toggle('on', state.scaled);
        scaleBtn.textContent = state.scaled ? '÷√d_k 켜짐' : '÷√d_k 꺼짐 (스케일 없음)';
        draw();
      });
      const maskBtn = document.createElement('button');
      maskBtn.type = 'button'; maskBtn.className = 'chip'; maskBtn.textContent = 'causal mask 꺼짐';
      maskBtn.addEventListener('click', () => {
        state.causal = !state.causal;
        maskBtn.classList.toggle('on', state.causal);
        maskBtn.textContent = state.causal ? 'causal mask 켜짐' : 'causal mask 꺼짐';
        draw();
      });
      const tau = ctrl('온도 τ (1 = 그대로)', { min: 0.2, max: 3, step: 0.05, value: 1 });
      tau.input.addEventListener('input', () => { state.tau = parseFloat(tau.input.value); tau.b.textContent = state.tau.toFixed(2); draw(); });

      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      note.textContent = '칸을 누르면 그 (질의, 키) 쌍의 q·k, logit, 가중치를 볼 수 있습니다. 행이 질의(무엇을 보는가), 열이 키(무엇을 보이는가)입니다.';

      const lab = document.createElement('div');
      lab.className = 'ctrl';
      lab.innerHTML = '<label><span>헤드 (서로 다른 Q·K 투영)</span></label>';
      const lab2 = document.createElement('div');
      lab2.className = 'ctrl';
      lab2.innerHTML = '<label><span>마스크 · 스케일</span></label>';

      right.append(lab, headChips, lab2, ...[]);
      const row2 = document.createElement('div');
      row2.className = 'ctrl-row';
      row2.append(scaleBtn, maskBtn);
      right.append(row2, tau.wrap, readout, note);

      function compute() {
        const d = FEAT[0].length;
        const Hs = heads[state.head];
        const S = [];
        for (let i = 0; i < Hs.length; i++) {
          const row = [];
          for (let j = 0; j < Hs.length; j++) {
            const raw = dot(Hs[i].q, Hs[j].k);
            const scaled = state.scaled ? raw / Math.sqrt(d) : raw;
            row.push(scaled / state.tau);
          }
          S.push(row);
        }
        const A = S.map((row, i) => {
          const masked = row.map((v, j) => (state.causal && j > i ? -1e9 : v));
          const mx = Math.max(...masked);
          const ex = masked.map((v) => Math.exp(v - mx));
          const sum = ex.reduce((a, b) => a + b, 0);
          return ex.map((v) => v / sum);
        });
        return { S, A };
      }

      function draw() {
        const { S, A } = compute();
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        const padL = W * 0.135, padT = H * 0.10, padR = W * 0.04, padB = H * 0.10;
        const cw = (W - padL - padR) / TOKENS.length;
        const ch = (H - padT - padB) / TOKENS.length;
        g.font = `${Math.round(W * 0.028)}px -apple-system, sans-serif`;
        g.textBaseline = 'middle';

        // 열(키) 라벨
        g.fillStyle = muted();
        g.textAlign = 'center';
        TOKENS.forEach((t, j) => g.fillText(t, padL + cw * (j + 0.5), padT - H * 0.045));
        // 행(질의) 라벨
        g.textAlign = 'right';
        TOKENS.forEach((t, i) => g.fillText(t, padL - W * 0.015, padT + ch * (i + 0.5)));

        for (let i = 0; i < TOKENS.length; i++) {
          for (let j = 0; j < TOKENS.length; j++) {
            const w = A[i][j];
            const x = padL + cw * j, y = padT + ch * i;
            g.fillStyle = color(Math.pow(w, 0.75) * 0.95);
            g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
            const txt = (w * 100).toFixed(0);
            if (w > 0.14) {
              g.fillStyle = w > 0.5 ? '#fff' : ink();
              g.textAlign = 'center';
              g.fillText(txt, x + cw / 2, y + ch / 2);
            }
          }
        }
        // 선택 셀 테두리
        const [si, sj] = state.sel;
        g.strokeStyle = '#f59e0b';
        g.lineWidth = 2.5;
        g.strokeRect(padL + cw * sj + 1, padT + ch * si + 1, cw - 2, ch - 2);

        canvas._hit = { padL, padT, cw, ch };

        // readout
        const d = FEAT[0].length;
        const Hs = heads[state.head];
        const qk = dot(Hs[si].q, Hs[sj].k);
        const scaledLogit = S[si][sj];
        const top = A[si].map((v, j) => ({ v, j })).sort((a, b) => b.v - a.v).slice(0, 3)
          .map((o) => `  ${TOKENS[o.j]} ${(o.v * 100).toFixed(1)}%`).join('\n');
        readout.textContent =
          `질의 "${TOKENS[si]}"  →  키 "${TOKENS[sj]}"\n` +
          `q·k = ${qk.toFixed(3)}   d_k = ${d}   ${state.scaled ? `÷√d_k = ${(qk / Math.sqrt(d)).toFixed(3)}` : '스케일 없음'}\n` +
          `logit(/τ=${state.tau.toFixed(2)}) = ${scaledLogit.toFixed(3)}\n` +
          `가중치 = ${(A[si][sj] * 100).toFixed(1)}%\n` +
          `이 질의의 상위 참조:\n${top}`;
      }

      function onClick(e) {
        const r = canvas.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width * canvas.width;
        const y = (e.clientY - r.top) / r.height * canvas.height;
        const h = canvas._hit;
        if (!h) return;
        const j = Math.floor((x - h.padL) / h.cw);
        const i = Math.floor((y - h.padT) / h.ch);
        if (i >= 0 && i < TOKENS.length && j >= 0 && j < TOKENS.length) {
          state.sel = [i, j];
          draw();
        }
      }
      canvas.addEventListener('click', onClick);

      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => { window.removeEventListener('resize', onResize); canvas.removeEventListener('click', onClick); };
    }
  };

  /* ══════════════════════════ 2. Softmax 포화 ══════════════════════════ */
  VIZ.softmax = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(560, 340);
      canvas.dataset.ratio = '0.61';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const state = { gap: 4, dk: 64, scaled: true };
      const gap = ctrl('원래 logit 차이 g', { min: 0, max: 20, step: 0.5, value: 4 });
      const dk = ctrl('차원 d_k', { min: 2, max: 256, step: 2, value: 64 });
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'chip on'; btn.textContent = '÷√d_k 켜짐';
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      note.textContent = '두 logit의 차이가 벌어질수록 최대 확률은 1에 붙고, softmax의 기울기 p(1−p)는 0으로 사라집니다. 스케일을 끄면 d_k가 클수록 이 현상이 급격해집니다.';
      const row = document.createElement('div'); row.className = 'ctrl-row'; row.appendChild(btn);
      right.append(gap.wrap, dk.wrap, row, readout, note);

      const update = () => {
        state.gap = parseFloat(gap.input.value);
        state.dk = parseFloat(dk.input.value);
        gap.b.textContent = state.gap.toFixed(1);
        dk.b.textContent = state.dk.toFixed(0);
        draw();
      };
      gap.input.addEventListener('input', update);
      dk.input.addEventListener('input', update);
      btn.addEventListener('click', () => {
        state.scaled = !state.scaled;
        btn.classList.toggle('on', state.scaled);
        btn.textContent = state.scaled ? '÷√d_k 켜짐' : '÷√d_k 꺼짐 (스케일 없음)';
        draw();
      });

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        const padL = 52, padR = 20, padT = 24, padB = 42;
        const plotW = W - padL - padR, plotH = H - padT - padB;
        const dkScale = state.scaled ? Math.sqrt(state.dk) : 1;
        const eff = state.gap / dkScale;
        const xMax = 12;
        const X = (v) => padL + Math.min(v, xMax) / xMax * plotW;
        const Y = (v) => padT + (1 - v) * plotH;

        g.strokeStyle = line();
        g.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
          const y = padT + plotH * i / 4;
          g.beginPath(); g.moveTo(padL, y); g.lineTo(W - padR, y); g.stroke();
          g.fillStyle = muted(); g.font = '11px -apple-system,sans-serif'; g.textAlign = 'right';
          g.fillText((1 - i / 4).toFixed(2), padL - 8, y + 4);
        }
        for (let i = 0; i <= 6; i++) {
          const x = padL + plotW * i / 6;
          g.beginPath(); g.moveTo(x, padT); g.lineTo(x, H - padB); g.strokeStyle = line(); g.stroke();
          g.fillStyle = muted(); g.textAlign = 'center';
          g.fillText((xMax * i / 6).toFixed(0), x, H - padB + 16);
        }
        g.fillStyle = muted(); g.textAlign = 'center';
        g.fillText('logit 차이 Δ (스케일 적용 후)', padL + plotW / 2, H - 10);

        // p_max curve
        const drawCurve = (fn, col, width, dash) => {
          g.beginPath();
          for (let px = 0; px <= plotW; px += 2) {
            const d = px / plotW * xMax;
            const v = fn(d);
            const x = padL + px, y = Y(v);
            if (px === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.strokeStyle = col; g.lineWidth = width;
          g.setLineDash(dash || []);
          g.stroke();
          g.setLineDash([]);
        };
        drawCurve((d) => 1 / (1 + Math.exp(-d)), '#4f46e5', 2.5);       // p_max
        drawCurve((d) => { const p = 1 / (1 + Math.exp(-d)); return p * (1 - p) * 4; }, '#0f9d72', 2.5, [5, 4]); // 기울기 ×4

        // marker
        const pm = 1 / (1 + Math.exp(-eff));
        const xm = X(eff), ym = Y(pm);
        g.strokeStyle = '#f59e0b'; g.lineWidth = 1.5; g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(xm, padT); g.lineTo(xm, H - padB); g.stroke();
        g.setLineDash([]);
        g.beginPath(); g.arc(xm, ym, 5, 0, TAU); g.fillStyle = '#f59e0b'; g.fill();
        g.beginPath(); g.arc(xm, Y(pm * (1 - pm) * 4), 4, 0, TAU); g.fillStyle = '#0f9d72'; g.fill();

        g.font = '11.5px -apple-system,sans-serif'; g.textAlign = 'left';
        g.fillStyle = '#4f46e5'; g.fillText('p_max (최대 확률)', padL + 8, padT + 14);
        g.fillStyle = '#0f9d72'; g.fillText('gradient ×4', padL + 140, padT + 14);

        readout.textContent =
          `g = ${state.gap.toFixed(1)}   d_k = ${state.dk}\n` +
          `Δ = g / ${state.scaled ? `√d_k = ${state.gap.toFixed(1)} / ${Math.sqrt(state.dk).toFixed(1)}` : '1 (스케일 없음)'} = ${eff.toFixed(2)}\n` +
          `최대 확률 ≈ ${(pm * 100).toFixed(1)}%\n` +
          `softmax 기울기 p(1−p) ≈ ${(pm * (1 - pm)).toFixed(4)}` +
          (pm * (1 - pm) < 0.02 ? '   ← 포화: 학습 신호가 거의 0' : '');
      }
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  /* ══════════════════════════ 3. 3D 투영 ══════════════════════════ */
  const CUBE = [];
  for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) CUBE.push([x, y, z]);
  const EDGES = [[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
  const rotX = (a) => [[1,0,0],[0,Math.cos(a),-Math.sin(a)],[0,Math.sin(a),Math.cos(a)]];
  const rotY = (a) => [[Math.cos(a),0,Math.sin(a)],[0,1,0],[-Math.sin(a),0,Math.cos(a)]];
  const rotZ = (a) => [[Math.cos(a),-Math.sin(a),0],[Math.sin(a),Math.cos(a),0],[0,0,1]];
  const mm = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
  const apply = (M, p) => M.map((r) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);

  VIZ.projection = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(760, 400);
      canvas.dataset.ratio = '0.526';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const st = { yaw: 25, pitch: -15, roll: 0, dist: 3.0, f: 600 };
      const yaw = ctrl('yaw (Z축)', { min: -180, max: 180, step: 1, value: 25 });
      const pitch = ctrl('pitch (Y축)', { min: -90, max: 90, step: 1, value: -15 });
      const roll = ctrl('roll (X축)', { min: -180, max: 180, step: 1, value: 0 });
      const dist = ctrl('카메라 거리 Z', { min: 1.2, max: 8, step: 0.1, value: 3 });
      const f = ctrl('초점거리 f (px)', { min: 200, max: 1400, step: 10, value: 600 });
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const warn = document.createElement('p');
      warn.className = 'vz-note';
      right.append(yaw.wrap, pitch.wrap, roll.wrap, dist.wrap, f.wrap, warn, readout);

      const sync = () => {
        st.yaw = parseFloat(yaw.input.value); st.pitch = parseFloat(pitch.input.value);
        st.roll = parseFloat(roll.input.value); st.dist = parseFloat(dist.input.value);
        st.f = parseFloat(f.input.value);
        yaw.b.textContent = st.yaw + '°'; pitch.b.textContent = st.pitch + '°';
        roll.b.textContent = st.roll + '°'; dist.b.textContent = st.dist.toFixed(1);
        f.b.textContent = st.f;
        draw();
      };
      [yaw, pitch, roll, dist, f].forEach((c) => c.input.addEventListener('input', sync));

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        const R = mm(mm(rotZ(st.yaw * Math.PI / 180), rotY(st.pitch * Math.PI / 180)), rotX(st.roll * Math.PI / 180));
        const cam = [W * 0.30, H * 0.52];     // 3D 뷰 중심
        const imgC = [W * 0.76, H * 0.52];    // 이미지 뷰 중심
        const imgW = W * 0.40, imgH = imgW * 0.6;

        // ── 3D 뷰 (등각 투영)
        const iso = (p) => [cam[0] + (p[0] - p[1]) * 62, cam[1] + (p[2] - (p[0] + p[1]) * 0.45) * 62];
        const ax = (v) => { const q = iso(v); return q; };
        // 바닥 격자
        g.strokeStyle = line(); g.lineWidth = 1;
        for (let i = -2; i <= 2; i++) {
          let a1 = ax([i * 0.5, -1, -0.5]), a2 = ax([i * 0.5, 1, -0.5]);
          g.beginPath(); g.moveTo(a1[0], a1[1]); g.lineTo(a2[0], a2[1]); g.stroke();
          let b1 = ax([-1, i * 0.5, -0.5]), b2 = ax([1, i * 0.5, -0.5]);
          g.beginPath(); g.moveTo(b1[0], b1[1]); g.lineTo(b2[0], b2[1]); g.stroke();
        }
        // 축
        const axes = [[[0.9,0,0],'#ef4444','x'], [[0,0.9,0],'#22c55e','y'], [[0,0,0.9],'#3b82f6','z']];
        axes.forEach(([v, c, n]) => {
          const o = ax([0,0,0]), e = ax(v);
          g.strokeStyle = c; g.lineWidth = 2;
          g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(e[0], e[1]); g.stroke();
          g.fillStyle = c; g.font = 'bold 11px -apple-system'; g.fillText(n, e[0] + 4, e[1] - 4);
        });
        // 회전된 큐브
        const rp = CUBE.map((p) => apply(R, p));
        g.strokeStyle = '#4f46e5'; g.lineWidth = 2;
        EDGES.forEach(([a, b]) => {
          const p1 = ax(rp[a]), p2 = ax(rp[b]);
          g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke();
        });
        g.fillStyle = 'rgba(99,91,255,.16)';
        rp.forEach((p) => { const q = ax(p); g.beginPath(); g.arc(q[0], q[1], 2.5, 0, TAU); g.fill(); });
        g.fillStyle = muted(); g.font = '13px -apple-system'; g.textAlign = 'center';
        g.fillText('월드 뷰 (등각)', cam[0], H - 14);

        // ── 이미지 뷰
        g.strokeStyle = line(); g.lineWidth = 1.5;
        g.fillStyle = panelBg();
        g.fillRect(imgC[0] - imgW / 2, imgC[1] - imgH / 2, imgW, imgH);
        g.strokeRect(imgC[0] - imgW / 2, imgC[1] - imgH / 2, imgW, imgH);
        const cx = imgW / 2, cy = imgH / 2;
        // 주점
        g.strokeStyle = '#cbd5e1';
        g.beginPath(); g.moveTo(imgC[0] - 8, imgC[1]); g.lineTo(imgC[0] + 8, imgC[1]);
        g.moveTo(imgC[0], imgC[1] - 8); g.lineTo(imgC[0], imgC[1] + 8); g.stroke();

        const fpx = st.f * (imgW / 640) * 0.62;  // 640px 기준 초점거리를 표시 크기에 맞춤
        const project = (p) => {
          const pc = [p[0], p[1], p[2] + st.dist];
          if (pc[2] <= 0.05) return null;
          return [imgC[0] + fpx * pc[0] / pc[2], imgC[1] + fpx * pc[1] / pc[2]];
        };
        const imgPts = rp.map(project);
        g.strokeStyle = '#4f46e5'; g.lineWidth = 1.8;
        EDGES.forEach(([a, b]) => {
          if (!imgPts[a] || !imgPts[b]) return;
          g.beginPath(); g.moveTo(imgPts[a][0], imgPts[a][1]); g.lineTo(imgPts[b][0], imgPts[b][1]); g.stroke();
        });
        g.fillStyle = '#4f46e5';
        imgPts.forEach((p) => { if (p) { g.beginPath(); g.arc(p[0], p[1], 2, 0, TAU); g.fill(); } });
        g.fillStyle = muted(); g.textAlign = 'center';
        g.fillText('이미지 평면 (핀홀 투영)', imgC[0], H - 14);

        // 수치
        const p0 = rp[0], pc0 = [p0[0], p0[1], p0[2] + st.dist];
        const uv0 = pc0[2] > 0.05 ? [st.f * pc0[0] / pc0[2] + 320, st.f * pc0[1] / pc0[2] + 240] : null;
        const det = R[0][0] * (R[1][1] * R[2][2] - R[1][2] * R[2][1])
          - R[0][1] * (R[1][0] * R[2][2] - R[1][2] * R[2][0])
          + R[0][2] * (R[1][0] * R[2][1] - R[1][1] * R[2][0]);
        readout.textContent =
          `R (yaw·pitch·roll)\n` +
          R.map((r) => '  [' + r.map((v) => v.toFixed(2).padStart(6)).join(' ') + ' ]').join('\n') +
          `\n\ndet(R) = ${det.toFixed(3)}  (1이면 정상 회전)\n` +
          `꼭짓점0 카메라좌표 = (${pc0.map((v) => v.toFixed(2)).join(', ')})\n` +
          (uv0 ? `픽셀 = (${uv0.map((v) => v.toFixed(1)).join(', ')})` : `픽셀 = 정의되지 않음 (Z ≤ 0)`);
        const locked = Math.abs(st.pitch) >= 89;
        warn.textContent = locked
          ? '⚠️ pitch가 ±90°에 도달해 yaw축과 roll축이 겹칩니다 — 짐벌락. 두 축이 같은 방향으로 접히는 것을 3D 뷰에서 확인하세요.'
          : '카메라는 z축 앞(+z)을 보고, 큐브는 카메라에서 거리만큼 떨어져 있습니다. f를 키우면 망원처럼 확대됩니다.';
      }
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  /* ══════════════════════════ 4. 좌표계 사슬 ══════════════════════════ */
  VIZ.frames = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(560, 400);
      canvas.dataset.ratio = '0.71';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const st = { cx: 0.2, cy: 0.4, yaw: 30, px: 1.1, py: 1.0, f: 500 };
      const cx = ctrl('카메라 x', { min: -1, max: 1, step: 0.05, value: 0.2 });
      const cy = ctrl('카메라 y', { min: 0, max: 2, step: 0.05, value: 0.4 });
      const yaw = ctrl('카메라 yaw', { min: -180, max: 180, step: 1, value: 30 });
      const px = ctrl('점 x', { min: -1.5, max: 2.5, step: 0.05, value: 1.1 });
      const py = ctrl('점 y', { min: -1.5, max: 2.5, step: 0.05, value: 1.0 });
      const f = ctrl('초점 f (px)', { min: 200, max: 1000, step: 10, value: 500 });
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      note.textContent = '위에서 본 평면입니다. 카메라는 yaw 방향을 바라보고, 그 방향이 카메라 좌표의 +z(깊이)입니다. 점이 카메라 뒤에 있으면 투영되지 않습니다.';
      right.append(cx.wrap, cy.wrap, yaw.wrap, px.wrap, py.wrap, f.wrap, readout, note);

      const sync = () => {
        st.cx = +cx.input.value; st.cy = +cy.input.value; st.yaw = +yaw.input.value;
        st.px = +px.input.value; st.py = +py.input.value; st.f = +f.input.value;
        cx.b.textContent = st.cx.toFixed(2); cy.b.textContent = st.cy.toFixed(2);
        yaw.b.textContent = st.yaw + '°'; px.b.textContent = st.px.toFixed(2); py.b.textContent = st.py.toFixed(2);
        draw();
      };
      [cx, cy, yaw, px, py, f].forEach((c) => c.input.addEventListener('input', sync));

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        const pad = 44;
        const s = Math.min((W - pad * 2) / 4, (H - pad * 2) / 4);
        const ox = W / 2 - 0.5 * s, oy = H - pad;
        const toS = (x, y) => [ox + x * s, oy - y * s];

        // 격자
        g.strokeStyle = line(); g.lineWidth = 1;
        for (let i = -2; i <= 2; i++) {
          const a = toS(i * 0.5, -2), b = toS(i * 0.5, 2);
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
          const c2 = toS(-2, i * 0.5), d2 = toS(2, i * 0.5);
          g.beginPath(); g.moveTo(c2[0], c2[1]); g.lineTo(d2[0], d2[1]); g.stroke();
        }
        // 월드 축
        const O = toS(0, 0);
        g.lineWidth = 2.2;
        g.strokeStyle = '#ef4444'; g.beginPath(); g.moveTo(O[0], O[1]); g.lineTo(...toS(0.8, 0)); g.stroke();
        g.strokeStyle = '#22c55e'; g.beginPath(); g.moveTo(O[0], O[1]); g.lineTo(...toS(0, 0.8)); g.stroke();
        g.fillStyle = muted(); g.font = '11px -apple-system'; g.textAlign = 'left';
        g.fillText('x', ...toS(0.85, -0.1)); g.fillText('y', ...toS(-0.12, 0.9));

        // 카메라
        const C = toS(st.cx, st.cy);
        const a = st.yaw * Math.PI / 180;
        const fwd = [Math.cos(a), Math.sin(a)], rightv = [Math.sin(a), -Math.cos(a)];
        g.fillStyle = '#0f9d72';
        g.beginPath(); g.arc(C[0], C[1], 6, 0, TAU); g.fill();
        // 화각(약 60도)
        const fl = 1.4 * s;
        g.strokeStyle = 'rgba(15,157,114,.55)'; g.lineWidth = 1.4;
        [-30, 30].forEach((deg) => {
          const th = a + deg * Math.PI / 180;
          g.beginPath(); g.moveTo(C[0], C[1]);
          g.lineTo(C[0] + Math.cos(th) * fl, C[1] - Math.sin(th) * fl); g.stroke();
        });
        // 카메라 축
        g.strokeStyle = '#0f9d72'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(C[0], C[1]); g.lineTo(C[0] + fwd[0] * 0.7 * s, C[1] - fwd[1] * 0.7 * s); g.stroke();
        g.strokeStyle = '#94a3b8';
        g.beginPath(); g.moveTo(C[0], C[1]); g.lineTo(C[0] + rightv[0] * 0.5 * s, C[1] - rightv[1] * 0.5 * s); g.stroke();
        g.fillStyle = '#0f9d72'; g.fillText('+z(cam)', C[0] + fwd[0] * 0.75 * s + 3, C[1] - fwd[1] * 0.75 * s);

        // 점
        const P = toS(st.px, st.py);
        g.fillStyle = '#f59e0b';
        g.beginPath(); g.arc(P[0], P[1], 6, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(245,158,11,.5)'; g.setLineDash([4, 4]);
        g.beginPath(); g.moveTo(C[0], C[1]); g.lineTo(P[0], P[1]); g.stroke(); g.setLineDash([]);

        // 좌표 계산
        const dx = st.px - st.cx, dy = st.py - st.cy;
        const Xc = dx * rightv[0] + dy * rightv[1];
        const Zc = dx * fwd[0] + dy * fwd[1];
        const u = Zc > 1e-6 ? st.f * Xc / Zc + 320 : null;
        const v = 240;

        readout.textContent =
          `월드 P = (${st.px.toFixed(2)}, ${st.py.toFixed(2)}, 0)\n` +
          `카메라 C = (${st.cx.toFixed(2)}, ${st.cy.toFixed(2)})\n` +
          `P − C = (${dx.toFixed(2)}, ${dy.toFixed(2)})\n` +
          `카메라 좌표: X = ${Xc.toFixed(3)}  (오른쪽),  Z = ${Zc.toFixed(3)}  (앞)\n` +
          (u === null
            ? `→ Z ≤ 0: 카메라 뒤/평면 위. 투영되지 않습니다.`
            : `픽셀 u = ${u.toFixed(1)}, v = ${v}  (640×480, c=(320,240))`);
      }
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  /* ══════════════════════════ 5. 입법 타임라인 ══════════════════════════ */
  VIZ.billflow = {
    init(el) {
      el.innerHTML = '';
      const stages = [
        { t: '발의', w: '국회의원 10인 이상 찬성 · 정부 제출 · 위원장 제안', d: '법률안은 의원 10인 이상의 찬성으로 발의합니다(국회법 제79조). 정부는 부처 입안 → 법제처 심사 → 국무회의를 거쳐 제출합니다. 발의되면 의장이 소관 상임위원회에 회부합니다.' },
        { t: '소관위원회 심사', w: '전문위원 검토 → 소위 → 전체회의 의결', d: '실질적인 내용 심사가 일어나는 곳입니다. 원안·수정안·대안으로 갈리며, 여기서 결론이 나지 않으면 계류됩니다. 임기 종료와 함께 자동 폐기됩니다.' },
        { t: '법제사법위원회', w: '체계·자구 심사, 본회의 부의 여부 결정', d: '다른 법과의 충돌, 용어의 일관성 등 형식적 심사(국회법 제86조). 본회의에 부의하지 않기로 결정할 수 있어 정치적 관문으로 불립니다.' },
        { t: '본회의 의결', w: '재적 과반수 출석 + 출석 과반수 찬성', d: '헌법 제49조. 정원 300명이면 151명 출석, 76명 찬성이면 통과입니다. 수정안이 있으면 수정안을 먼저 표결합니다. 여기서 "본회의 통과"가 됩니다 — 아직 법률은 아닙니다.' },
        { t: '정부 이송 · 국무회의', w: '의결 후 지체 없이 이송, 국무회의 심의', d: '국회가 의결한 법률안을 정부로 보냅니다. 국무회의에서 심의한 뒤 대통령에게 상정됩니다.' },
        { t: '공포 (또는 거부권)', w: '이송 후 15일 이내 공포', d: '대통령이 15일 안에 공포합니다. 공포하지도, 재의를 요구하지도 않으면 법률로 확정됩니다(헌법 제53조). 거부권을 쓰면 이의서를 붙여 국회로 환부하고, 국회는 재적 과반수 출석 + 출석 3분의 2 찬성으로 재의결해야 확정됩니다.' },
        { t: '시행', w: '부칙이 정한 날 (원칙: 공포 후 20일)', d: '공포와 효력은 다릅니다. 부칙에서 "공포 후 6개월"처럼 따로 정하면 그날부터 시행됩니다. "대통령령으로 정하는" 위임 조항이 있으면 시행령이 나와야 실제로 작동합니다.' }
      ];
      let idx = 3;
      const path = document.createElement('div');
      path.className = 'ctrl-row';
      path.style.marginBottom = '12px';
      const chips = ['의원 발의', '정부 제출'].map((label, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'chip' + (i === 0 ? ' on' : ''); b.textContent = label;
        b.addEventListener('click', () => {
          chips.forEach((c) => c.classList.remove('on')); b.classList.add('on');
          detail.innerHTML = i === 0
            ? '<b>의원 발의 경로</b> — 의원 10인 이상 찬성 → 의장 보고 → 소관위 회부. 여야 공동 발의가 많고, 통과율은 10% 내외입니다.'
            : '<b>정부 제출 경로</b> — 부처 입안 → 입법예고 → 법제처 심사 → 국무회의 의결 → 국회 제출. 사전 절차가 길지만 정부 입장이 반영되어 있습니다.';
        });
        path.appendChild(b);
        return b;
      });
      const timeline = document.createElement('div');
      timeline.style.cssText = 'display:flex;flex-direction:column;gap:2px;margin-bottom:12px';
      const detail = document.createElement('div');
      detail.className = 'vz-readout';
      detail.style.maxHeight = 'none';
      const nav = document.createElement('div');
      nav.className = 'ctrl-row';
      nav.style.marginTop = '10px';
      const prev = document.createElement('button');
      prev.type = 'button'; prev.className = 'btn btn-sm'; prev.textContent = '← 이전 단계';
      const next = document.createElement('button');
      next.type = 'button'; next.className = 'btn btn-sm btn-primary'; next.textContent = '다음 단계 →';
      nav.append(prev, next);
      el.append(path, timeline, detail, nav);

      const render = () => {
        timeline.innerHTML = '';
        stages.forEach((s, i) => {
          const row = document.createElement('button');
          row.type = 'button';
          row.style.cssText = `display:flex;align-items:flex-start;gap:10px;text-align:left;width:100%;border:1px solid ${i === idx ? 'var(--accent)' : 'var(--line)'};background:${i === idx ? 'var(--accent-soft)' : 'var(--panel)'};border-radius:10px;padding:8px 11px;cursor:pointer;font-family:inherit`;
          row.innerHTML = `<span style="flex:0 0 auto;width:20px;height:20px;border-radius:50%;background:${i === idx ? 'var(--accent)' : 'var(--bg-soft)'};color:${i === idx ? '#fff' : 'var(--muted)'};font-size:11px;font-weight:700;display:grid;place-items:center">${i + 1}</span>
            <span style="min-width:0"><b style="font-size:13px;color:var(--ink)">${s.t}</b><br><span style="font-size:11.5px;color:var(--muted)">${s.w}</span></span>`;
          row.addEventListener('click', () => { idx = i; render(); });
          timeline.appendChild(row);
        });
        detail.innerHTML = `<b style="color:var(--ink)">${idx + 1}. ${stages[idx].t}</b><br>${stages[idx].d}`;
        prev.disabled = idx === 0;
        next.disabled = idx === stages.length - 1;
      };
      prev.addEventListener('click', () => { if (idx > 0) { idx--; render(); } });
      next.addEventListener('click', () => { if (idx < stages.length - 1) { idx++; render(); } });
      render();
      return () => {};
    }
  };

  /* ══════════════════════════ 6. 건강보험료 계산기 ══════════════════════════ */
  function factNow(key, fallback) {
    const all = (window.STUDY_FACTS && window.STUDY_FACTS.facts) || {};
    const f = all[key];
    if (!f || !f.values) return fallback;
    const d = new Date();
    const t = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    for (const v of f.values) { if (t >= v.from && (!v.to || t <= v.to)) return v.value; }
    return fallback;
  }

  VIZ.insurance = {
    init(el) {
      el.innerHTML = '';
      const RATE = factNow('health.rate', 7.19) / 100;
      const LTC = factNow('ltc.rate_of_health', 13.14) / 100;
      const HALF = 0.5;
      const floor10 = (x) => Math.floor(x / 10) * 10;
      const state = { pay: 3000000, income: 1800, asset: 2 };
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) minmax(240px,1fr);gap:16px;align-items:start';
      const left = document.createElement('div');
      left.className = 'vz-controls';
      const right = document.createElement('div');
      wrap.append(left, right);
      el.appendChild(wrap);

      const pay = ctrl('보수월액 (세전, 비과세 제외)', { min: 1500000, max: 10000000, step: 10000, value: 3000000 });
      pay.b.textContent = '3,000,000원';
      const barWrap = document.createElement('div');
      barWrap.className = 'vz-canvas-wrap';
      barWrap.style.padding = '14px';
      const out = document.createElement('div');
      out.className = 'vz-readout';
      out.style.maxHeight = 'none';
      const dep = document.createElement('div');
      dep.style.cssText = 'margin-top:14px;border-top:1px solid var(--line);padding-top:12px';
      dep.innerHTML = `<div style="font-size:11.5px;color:var(--muted);margin-bottom:6px;font-weight:700">피부양자 가능성 체크 (간이)</div>`;
      const inc = ctrl('연 소득 (만원)', { min: 0, max: 5000, step: 50, value: 1800 });
      const asset = ctrl('재산 과세표준 (억원)', { min: 0, max: 20, step: 0.5, value: 2 });
      const depOut = document.createElement('div');
      depOut.style.cssText = 'font-size:12px;line-height:1.6;margin-top:8px;color:var(--ink-2)';
      dep.append(inc.wrap, asset.wrap, depOut);
      left.append(pay.wrap, barWrap);
      right.append(out, dep);

      const update = () => {
        state.pay = +pay.input.value;
        state.income = +inc.input.value;
        state.asset = +asset.input.value;
        pay.b.textContent = state.pay.toLocaleString('ko-KR') + '원';
        inc.b.textContent = state.income.toLocaleString('ko-KR');
        asset.b.textContent = state.asset.toFixed(1);

        const healthTotal = floor10(state.pay * RATE);
        const ltcTotal = floor10(healthTotal * LTC);
        const emp = floor10(healthTotal * HALF) + floor10(ltcTotal * HALF);
        const boss = emp;

        out.textContent =
          `요율  건강 ${(RATE * 100).toFixed(2)}% · 요양 ${(LTC * 100).toFixed(2)}%(건보 대비)\n` +
          `건강보험료  전체 ${healthTotal.toLocaleString('ko-KR')}원\n` +
          `             본인 ${floor10(healthTotal * HALF).toLocaleString('ko-KR')}원 · 사업주 ${floor10(healthTotal * (1 - HALF)).toLocaleString('ko-KR')}원\n` +
          `장기요양보험료 전체 ${ltcTotal.toLocaleString('ko-KR')}원\n` +
          `             본인 ${floor10(ltcTotal * HALF).toLocaleString('ko-KR')}원\n` +
          `────────────────────────────\n` +
          `본인 부담 합계  ${emp.toLocaleString('ko-KR')}원  (10원 미만 절사)\n` +
          `세전 대비 ${(emp / state.pay * 100).toFixed(2)}%`;

        // stacked bar
        barWrap.innerHTML = '';
        const canvas = mkCanvas(520, 120);
        canvas.dataset.ratio = '0.23';
        barWrap.appendChild(canvas);
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        const total = state.pay;
        const w1 = (healthTotal * HALF / total) * W * 6; // 표시 배율(보이도록)
        const seg = [
          { v: healthTotal * HALF, c: '#4f46e5', n: '건보 본인' },
          { v: healthTotal * (1 - HALF), c: '#818cf8', n: '건보 사업주' },
          { v: ltcTotal * HALF, c: '#0f9d72', n: '요양 본인' },
          { v: ltcTotal * (1 - HALF), c: '#34d399', n: '요양 사업주' }
        ];
        const sum = seg.reduce((s, x) => s + x.v, 0);
        let x = 0;
        seg.forEach((s) => {
          const w = (s.v / sum) * W;
          g.fillStyle = s.c;
          g.fillRect(x, 0, w, H * 0.55);
          x += w;
        });
        let lx = 8;
        g.font = '11px -apple-system,sans-serif';
        seg.forEach((s) => {
          g.fillStyle = s.c;
          g.fillRect(lx, H * 0.72, 9, 9);
          g.fillStyle = ink();
          const label = s.n + ' ' + Math.round(s.v).toLocaleString('ko-KR');
          g.fillText(label, lx + 13, H * 0.72 + 8.5);
          lx += g.measureText(label).width + 26;
        });

        // 피부양자 간이 판정
        const incomeOk = state.income <= 2000;
        const assetOk = state.asset <= 9;
        let msg;
        if (incomeOk && assetOk) msg = '✅ 소득·재산 요건을 모두 충족하는 것으로 보입니다 → 피부양자 등재 가능성이 있습니다.';
        else if (!incomeOk && !assetOk) msg = '❌ 소득과 재산 모두 기준을 넘습니다 → 지역가입자로 보험료가 부과됩니다.';
        else if (!incomeOk) msg = '⚠️ 연 소득이 2,000만 원을 넘습니다 → 원칙적으로 피부양자에서 제외됩니다.';
        else msg = '⚠️ 재산 과세표준이 9억 원을 넘습니다 → 소득 기준이 더 엄격해집니다.';
        depOut.innerHTML = `${msg}<br><span style="font-size:11px;color:var(--faint)">실제 판정은 소득 종류·재산 구간·연령에 따라 달라집니다. 국민건강보험공단에서 확인하세요.</span>`;
      };
      pay.input.addEventListener('input', update);
      inc.input.addEventListener('input', update);
      asset.input.addEventListener('input', update);
      const onResize = () => update();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(update);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  /* ══════════════════════════ 7. 렌즈 왜곡 k1·k2 ══════════════════════════ */
  VIZ.distortion = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(720, 480);
      canvas.dataset.ratio = '0.667';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const st = { k1: -0.25, k2: 0.03 };
      const k1 = ctrl('k1 (방사 왜곡 1차)', { min: -0.6, max: 0.6, step: 0.01, value: -0.25 });
      const k2 = ctrl('k2 (방사 왜곡 2차)', { min: -0.4, max: 0.4, step: 0.01, value: 0.03 });
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      right.append(k1.wrap, k2.wrap, note, readout);

      const F = 480;               // 픽셀 초점거리(표시용)
      const LIM = 0.62;            // 정규화 좌표 범위
      const model = (x, y) => {
        const r2 = x * x + y * y;
        const f = 1 + st.k1 * r2 + st.k2 * r2 * r2;
        return [x * f, y * f];
      };

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        const cx = W / 2, cy = H / 2;
        g.fillStyle = panelBg();
        g.fillRect(0, 0, W, H);

        // 프레임
        g.strokeStyle = line(); g.lineWidth = 1.2;
        g.strokeRect(cx - F * LIM, cy - F * LIM, F * LIM * 2, F * LIM * 2);

        const N = 12;
        // 이상적 격자 (점선, 회색)
        g.setLineDash([4, 4]); g.strokeStyle = 'rgba(120,120,140,.55)'; g.lineWidth = 1;
        for (let i = 0; i <= N; i++) {
          const t = -LIM + (2 * LIM) * i / N;
          g.beginPath(); g.moveTo(cx + F * t, cy - F * LIM); g.lineTo(cx + F * t, cy + F * LIM); g.stroke();
          g.beginPath(); g.moveTo(cx - F * LIM, cy + F * t); g.lineTo(cx + F * LIM, cy + F * t); g.stroke();
        }
        g.setLineDash([]);

        // 왜곡된 격자 (실선)
        g.strokeStyle = '#4f46e5'; g.lineWidth = 1.6;
        for (let i = 0; i <= N; i++) {
          const t = -LIM + (2 * LIM) * i / N;
          g.beginPath();
          for (let j = 0; j <= N * 2; j++) {
            const s = -LIM + (2 * LIM) * j / (N * 2);
            const d = model(t, s);
            const px = cx + F * d[0], py = cy + F * d[1];
            if (j === 0) g.moveTo(px, py); else g.lineTo(px, py);
          }
          g.stroke();
          g.beginPath();
          for (let j = 0; j <= N * 2; j++) {
            const s = -LIM + (2 * LIM) * j / (N * 2);
            const d = model(s, t);
            const px = cx + F * d[0], py = cy + F * d[1];
            if (j === 0) g.moveTo(px, py); else g.lineTo(px, py);
          }
          g.stroke();
        }

        // 중심·코너 표시
        g.fillStyle = muted(); g.font = '11px -apple-system,sans-serif'; g.textAlign = 'center';
        g.fillText('중심(주점)', cx, cy - 8);
        g.beginPath(); g.arc(cx, cy, 3, 0, TAU); g.fill();
        const corner = model(LIM, LIM);
        g.fillStyle = '#ef4444';
        g.beginPath(); g.arc(cx + F * corner[0], cy + F * corner[1], 4, 0, TAU); g.fill();
        g.fillText('코너', cx + F * corner[0], cy + F * corner[1] - 8);

        const kind = st.k1 < -0.005 ? '술통형(barrel) — 가장자리가 중심 쪽으로 오므라듦'
          : st.k1 > 0.005 ? '실패형/바늘꽂이형(pincushion) — 가장자리가 바깥으로 부풀어 오름'
            : '왜곡 없음 (k1 = 0)';
        const r = Math.hypot(LIM, LIM);
        const disp = (Math.hypot(corner[0], corner[1]) - r) * F;
        readout.textContent =
          `k1 = ${st.k1.toFixed(2)} · k2 = ${st.k2.toFixed(2)}\n` +
          `모양: ${kind}\n` +
          `코너 반경 변화: ${disp >= 0 ? '+' : ''}${disp.toFixed(1)} px  (f=${F}, 정규화 반경 ${r.toFixed(2)})\n` +
          `모델: r² = x²+y²,  x_d = x(1 + k1 r² + k2 r⁴)`;
        note.textContent = '점선이 왜곡 없는 이상 격자, 실선이 실제 렌즈에서 관측되는 격자입니다. k2를 키우면 바깥쪽에서 k1과 반대 방향으로 작용해 모양이 뒤집히는 것을 볼 수 있습니다.';
      }

      const sync = () => {
        st.k1 = parseFloat(k1.input.value);
        st.k2 = parseFloat(k2.input.value);
        k1.b.textContent = st.k1.toFixed(2);
        k2.b.textContent = st.k2.toFixed(2);
        draw();
      };
      k1.input.addEventListener('input', sync);
      k2.input.addEventListener('input', sync);
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };


  /* ══════════════════════════ 8. 터널 퇴화 (SLAM) ══════════════════════════ */
  VIZ.degeneracy = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(760, 360);
      canvas.dataset.ratio = '0.474';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const st = { end: 10, noise: 0.04, prior: 0 };
      const end = ctrl('끝벽 점 수', { min: 0, max: 100, step: 5, value: 10 });
      const noise = ctrl('법선 잡음 (rad)', { min: 0, max: 0.25, step: 0.01, value: 0.04 });
      const prior = ctrl('진행축 prior 세기', { min: 0, max: 100, step: 5, value: 0 });
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      right.append(end.wrap, noise.wrap, prior.wrap, note, readout);

      const rand = (i, seed) => {
        const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
        return x - Math.floor(x);
      };
      function stats() {
        let a = 0, b = 0, c = 0;
        const add = (nx, ny) => { a += nx * nx; b += nx * ny; c += ny * ny; };
        for (let i = 0; i < 150; i++) {
          const t = (rand(i, 1) - 0.5) * 2 * st.noise;
          add(Math.sin(t), Math.cos(t));          // +y 벽
        }
        for (let i = 0; i < 150; i++) {
          const t = (rand(i, 2) - 0.5) * 2 * st.noise;
          add(-Math.sin(t), -Math.cos(t));        // -y 벽
        }
        const ne = Math.round(st.end / 2);
        for (let i = 0; i < ne; i++) {
          const t = (rand(i, 3) - 0.5) * 2 * st.noise;
          add(Math.cos(t), Math.sin(t));          // +x 끝벽
          add(-Math.cos(t), -Math.sin(t));        // -x 끝벽
        }
        a += st.prior;                            // 진행축을 묶는 외부 정보
        const tr = a + c, det = a * c - b * b;
        const disc = Math.max(0, tr * tr / 4 - det);
        const l1 = tr / 2 + Math.sqrt(disc);
        const l2 = tr / 2 - Math.sqrt(disc);
        return { a, b, c, l1, l2, kappa: l2 < 1e-6 ? Infinity : l1 / l2 };
      }

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        const x0 = 70, x1 = W - 20, yTop = 62, yBot = 236, yMid = (yTop + yBot) / 2;
        const s = stats();

        // 터널 본체
        g.fillStyle = panelBg();
        g.fillRect(x0, yTop, x1 - x0, yBot - yTop);
        g.strokeStyle = line(); g.lineWidth = 1.5;
        g.strokeRect(x0, yTop, x1 - x0, yBot - yTop);

        // 옆벽 점 + 법선
        g.fillStyle = '#0891b2';
        for (let i = 0; i < 150; i++) {
          const x = x0 + 12 + (i / 149) * (x1 - x0 - 30);
          const t = (rand(i, 1) - 0.5) * 2 * st.noise;
          [yTop, yBot].forEach((y, k) => {
            const sign = k === 0 ? -1 : 1;
            g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill();
            g.strokeStyle = 'rgba(8,145,178,.55)'; g.lineWidth = 1;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + sign * Math.sin(t) * 22, y + sign * Math.cos(t) * 22); g.stroke();
          });
        }
        // 끝벽
        if (st.end > 0) {
          g.fillStyle = 'rgba(185,28,28,.16)';
          g.fillRect(x1 - 6, yTop, 6, yBot - yTop);
          g.fillStyle = '#b91c1c';
          const ne = Math.round(st.end / 2);
          for (let i = 0; i < ne; i++) {
            const y = yTop + 8 + (i / Math.max(1, ne - 1)) * (yBot - yTop - 16);
            const t = (rand(i, 3) - 0.5) * 2 * st.noise;
            g.beginPath(); g.arc(x1 - 6, y, 3, 0, TAU); g.fill();
            g.strokeStyle = 'rgba(185,28,28,.6)'; g.lineWidth = 1;
            g.beginPath(); g.moveTo(x1 - 6, y); g.lineTo(x1 - 6 - Math.cos(t) * 26, y + Math.sin(t) * 26); g.stroke();
          }
        }

        // 로봇
        g.fillStyle = '#4f46e5'; g.beginPath(); g.arc(x0 + 60, yMid, 9, 0, TAU); g.fill();
        g.strokeStyle = '#4f46e5'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x0 + 60, yMid); g.lineTo(x0 + 60 + 34, yMid); g.stroke();
        g.fillStyle = muted(); g.font = '13px -apple-system'; g.textAlign = 'left';
        g.fillText('로봇', x0 + 48, yMid + 26);
        g.fillText('진행축 x', x0 + 96, yMid - 8);
        g.textAlign = 'center'; g.font = '13px -apple-system';
        g.fillText('옆벽 (법선 ±y)', (x0 + x1) / 2, yTop - 10);
        if (st.end > 0) g.fillText('끝벽 (법선 ±x)', x1 - 40, yBot + 18);

        // 고유값 막대
        const bx = x0, by = 284, bw = W - x0 - 30, bh = 16;
        const vmax = Math.max(s.l1, 1);
        const rows = [
          { label: 'λ 진행', v: s.a, col: '#ef4444' },
          { label: 'λ 횡', v: s.c, col: '#0891b2' }
        ];
        rows.forEach((r, i) => {
          const y = by + i * 30;
          g.fillStyle = muted(); g.textAlign = 'left'; g.font = 'bold 13px -apple-system';
          g.fillText(r.label, bx, y + 13);
          const bx2 = bx + 86, bw2 = bw - 86 - 46;
          g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(bx2, y, bw2, bh);
          g.fillStyle = r.col; g.fillRect(bx2, y, bw2 * Math.min(1, r.v / vmax), bh);
          g.fillStyle = ink(); g.font = '12px -apple-system'; g.textAlign = 'right';
          g.fillText(r.v.toFixed(0), bw2 + bx2 + 42, y + 13);
        });

        const kappa = s.kappa === Infinity ? '∞' : s.kappa.toFixed(2);
        const state = s.l2 < 1e-6 ? '관측 불가 (null space)' : (s.kappa > 20 ? '매우 약함' : (s.kappa > 8 ? '부분 관측' : '충분'));
        readout.textContent =
          `H = [[${s.a.toFixed(1)}, ${s.b.toFixed(1)}], [${s.b.toFixed(1)}, ${s.c.toFixed(1)}]]\n` +
          `λ = (${s.l1.toFixed(1)}, ${s.l2.toFixed(1)})   κ = ${kappa}\n` +
          `진행축 판정: ${state}\n` +
          `끝벽 점 ${st.end}개 · 법선 잡음 ${st.noise.toFixed(2)} rad · prior ${st.prior}`;
        note.textContent = s.l2 < 1e-6
          ? '진행축 고유값이 0입니다. 이 상태에서 ICP는 터널을 따라 얼마든지 미끄러질 수 있습니다. 끝벽 점을 늘리거나 휠·IMU·레이더로 진행축을 묶어야 합니다.'
          : '끝벽 점이 늘수록 진행축 정보가 살아나 조건수가 내려갑니다. prior는 "다른 센서가 진행축을 얼마나 묶어 주는가"를 나타냅니다. 잡음을 키우면 같은 점 수에서도 조건수가 나빠집니다.';
      }

      const sync = () => {
        st.end = parseFloat(end.input.value);
        st.noise = parseFloat(noise.input.value);
        st.prior = parseFloat(prior.input.value);
        end.b.textContent = st.end + '개';
        noise.b.textContent = st.noise.toFixed(2);
        prior.b.textContent = String(st.prior);
        draw();
      };
      [end, noise, prior].forEach((c) => c.input.addEventListener('input', sync));
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  /* ══════════════════════════ 9. 시드 변동 (연구 방법) ══════════════════════════ */
  VIZ.variance = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(760, 360);
      canvas.dataset.ratio = '0.474';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const st = { delta: 0.02, n: 5 };
      const delta = ctrl('실제 효과 크기 Δ (m)', { min: 0, max: 0.08, step: 0.005, value: 0.02 });
      const nseed = ctrl('시드 수 n', { min: 1, max: 30, step: 1, value: 5 });
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      right.append(delta.wrap, nseed.wrap, note, readout);

      const SD = 0.05, MA = 0.30;
      const gaussFactory = (seed) => {
        let s = seed % 4294967296;
        const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
        return () => {
          const u = Math.max(rnd(), 1e-9), v = rnd();
          return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
        };
      };

      function simulate() {
        const g = gaussFactory(20261207);
        let wrong = 0;
        const TRIALS = 200;
        const mA = MA, mB = MA + st.delta;
        for (let t = 0; t < TRIALS; t++) {
          let sa = 0, sb = 0;
          for (let i = 0; i < st.n; i++) { sa += mA + g() * SD; sb += mB + g() * SD; }
          if (sb / st.n < sa / st.n) wrong++;     // B가 더 좋게(낮게) 나온 경우
        }
        return wrong / TRIALS;
      }

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);

        const x0 = 56, x1 = W - 20, y0 = 40, y1 = 250;
        const lo = 0.12, hi = 0.62;
        const X = (v) => x0 + (v - lo) / (hi - lo) * (x1 - x0);
        const pdf = (v, m) => Math.exp(-0.5 * ((v - m) / SD) ** 2);
        const Y = (p) => y1 - p * (y1 - y0);

        // 축
        g.strokeStyle = line(); g.lineWidth = 1;
        g.beginPath(); g.moveTo(x0, y1); g.lineTo(x1, y1); g.stroke();
        g.fillStyle = muted(); g.font = '13px -apple-system'; g.textAlign = 'center';
        for (let v = 0.15; v <= 0.61; v += 0.05) {
          g.strokeStyle = 'rgba(0,0,0,.08)';
          g.beginPath(); g.moveTo(X(v), y0); g.lineTo(X(v), y1); g.stroke();
          g.fillText(v.toFixed(2), X(v), y1 + 16);
        }
        g.fillText('ATE (m) — 낮을수록 좋음', (x0 + x1) / 2, y1 + 34);

        const curves = [
          { m: MA, col: '#4f46e5', label: 'A (실제로 더 좋음)' },
          { m: MA + st.delta, col: '#ef4444', label: 'B' }
        ];
        curves.forEach((c) => {
          g.strokeStyle = c.col; g.lineWidth = 2.2; g.beginPath();
          for (let px = x0; px <= x1; px += 2) {
            const v = lo + (px - x0) / (x1 - x0) * (hi - lo);
            const yy = Y(pdf(v, c.m));
            if (px === x0) g.moveTo(px, yy); else g.lineTo(px, yy);
          }
          g.stroke();
          g.setLineDash([4, 4]); g.lineWidth = 1;
          g.beginPath(); g.moveTo(X(c.m), y1); g.lineTo(X(c.m), Y(1)); g.stroke();
          g.setLineDash([]);
          g.fillStyle = c.col; g.textAlign = 'left';
          g.fillText(c.label, X(c.m) + 4, Y(1) + 12);
        });

        // 한 번의 실험(n개 시드) 표본
        const g2 = gaussFactory(777);
        let sa = 0, sb = 0;
        for (let i = 0; i < st.n; i++) {
          const a = MA + g2() * SD, b = MA + st.delta + g2() * SD;
          sa += a; sb += b;
          g.fillStyle = 'rgba(79,70,229,.55)'; g.beginPath(); g.arc(X(a), 282, 3, 0, TAU); g.fill();
          g.fillStyle = 'rgba(239,68,68,.55)'; g.beginPath(); g.arc(X(b), 300, 3, 0, TAU); g.fill();
        }
        g.fillStyle = muted(); g.textAlign = 'left'; g.font = '11px -apple-system';
        g.fillText('한 번의 실험 표본 (A 위 · B 아래)', x0, 324);

        const wrong = simulate();
        const ci = 1.96 * SD * Math.sqrt(2 / st.n);
        readout.textContent =
          `Δ = ${st.delta.toFixed(3)} m (A가 B보다 ${st.delta.toFixed(3)} m 좋음)\n` +
          `n = ${st.n} 시드 · 95% CI 폭 ≈ ±${ci.toFixed(3)} m\n` +
          `200회 모의실험에서 B가 이긴 비율: ${(wrong * 100).toFixed(0)}%\n` +
          `평균 A ${(sa / st.n).toFixed(3)} · B ${(sb / st.n).toFixed(3)} (이번 표본)`;
        note.textContent = ci > st.delta
          ? '신뢰구간 폭이 실제 효과 크기보다 큽니다. 이 상태에서는 시드 몇 개의 평균으로 우열을 말하기 어렵고, 반복을 늘리거나 더 강한 효과를 만들어야 합니다.'
          : '신뢰구간 폭이 효과 크기보다 작아졌습니다. 그래도 한 번의 실험 표본은 흔들리므로, 평균·분포·반복 수를 함께 보고하세요.';
      }

      const sync = () => {
        st.delta = parseFloat(delta.input.value);
        st.n = parseInt(nseed.input.value, 10);
        delta.b.textContent = st.delta.toFixed(3);
        nseed.b.textContent = st.n + '개';
        draw();
      };
      [delta, nseed].forEach((c) => c.input.addEventListener('input', sync));
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  /* ══════════════════════ 10. 외부보정 오차 (센서) ══════════════════════ */
  VIZ.extrinsic = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(760, 360);
      canvas.dataset.ratio = '0.474';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const st = { yaw: 1.5, pitch: 0.0, tx: 0 };
      const yaw = ctrl('요 오차 (도)', { min: -3, max: 3, step: 0.1, value: 1.5 });
      const pitch = ctrl('피치 오차 (도)', { min: -3, max: 3, step: 0.1, value: 0.0 });
      const tx = ctrl('x 이동 오차 (cm)', { min: -20, max: 20, step: 1, value: 0 });
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      right.append(yaw.wrap, pitch.wrap, tx.wrap, note, readout);

      // 장면 점: 3 m 팔레트, 9 m 선반 (라이다 좌표계)
      const near = [], far = [];
      for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) near.push([-0.75 + 0.25 * i, -0.55 + 0.22 * j, 3.0]);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) far.push([2.6 + 0.32 * i, -0.8 + 0.4 * j, 9.0]);
      const pts = near.concat(far);

      const FX = 620, CX = 380, FY = 620, CY = 176;
      const project = (p) => [FX * p[0] / p[2] + CX, FY * p[1] / p[2] + CY];
      function apply(p) {
        const a = st.yaw * Math.PI / 180, b = st.pitch * Math.PI / 180;
        // 카메라 관례: yaw = y축 둘레(좌우), pitch = x축 둘레(상하)
        let x = p[0], y = p[1], z = p[2];
        const x1 = Math.cos(a) * x + Math.sin(a) * z;
        const z1 = -Math.sin(a) * x + Math.cos(a) * z;
        const y2 = Math.cos(b) * y - Math.sin(b) * z1;
        const z2 = Math.sin(b) * y + Math.cos(b) * z1;
        return [x1 + st.tx / 100, y2, z2];
      }

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);

        g.fillStyle = panelBg();
        g.fillRect(12, 24, W - 24, H - 34);
        g.strokeStyle = line(); g.lineWidth = 1;
        g.strokeRect(12, 24, W - 24, H - 34);
        g.fillStyle = muted(); g.font = '13px -apple-system'; g.textAlign = 'left';
        g.fillText('카메라 영상 (라이다 점을 투영)', 18, 18);

        // 참값 점군의 영역을 점선 상자로 표시
        [[near, 'rgba(8,145,178,.5)', '팔레트 3 m'], [far, 'rgba(124,58,237,.5)', '선반 9 m']].forEach(([arr, col, label]) => {
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
          arr.forEach((p) => { const q = project(p); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
          g.strokeStyle = col; g.lineWidth = 1; g.setLineDash([4, 4]);
          g.strokeRect(x0 - 7, y0 - 7, x1 - x0 + 14, y1 - y0 + 14);
          g.setLineDash([]);
          g.fillStyle = col; g.font = '14px -apple-system'; g.textAlign = 'left';
          g.fillText(label, x0 - 6, y0 - 14);
        });

        let en = 0, ef = 0;
        pts.forEach((p, k) => {
          const a = project(p);
          const b = project(apply(p));
          const isNear = k < near.length;
          g.strokeStyle = isNear ? 'rgba(8,145,178,.55)' : 'rgba(124,58,237,.55)';
          g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
          g.fillStyle = 'rgba(113,118,127,.55)';
          g.beginPath(); g.arc(a[0], a[1], 2.6, 0, TAU); g.fill();
          g.fillStyle = isNear ? '#0891b2' : '#7c3aed';
          g.beginPath();
          g.moveTo(b[0] - 5, b[1]); g.lineTo(b[0] + 5, b[1]);
          g.moveTo(b[0], b[1] - 5); g.lineTo(b[0], b[1] + 5);
          g.strokeStyle = g.fillStyle; g.stroke();
          const e2 = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
          if (isNear) en += e2; else ef += e2;
        });
        const rn = Math.sqrt(en / near.length), rf = Math.sqrt(ef / far.length);

        g.fillStyle = '#0891b2'; g.textAlign = 'left'; g.font = 'bold 12px -apple-system';
        g.fillText('● 3 m 팔레트', 24, H - 8);
        g.fillStyle = '#7c3aed';
        g.fillText('● 9 m 선반', 140, H - 8);
        g.fillStyle = muted(); g.font = '12px -apple-system';
        g.fillText('회색 = 참값, 십자 = 보정값으로 투영', 250, H - 8);

        // 픽셀 오차를 해당 거리의 미터 오차로 환산 (e_m ≈ e_px · z / f)
        const rnCm = rn * 3.0 / FX * 100, rfCm = rf * 9.0 / FX * 100;
        readout.textContent =
          `3 m: ${rn.toFixed(1)} px ≈ ${rnCm.toFixed(1)} cm\n` +
          `9 m: ${rf.toFixed(1)} px ≈ ${rfCm.toFixed(1)} cm\n` +
          `요 ${st.yaw.toFixed(1)}도 → 10 m에서 ${(1000 * Math.tan(Math.abs(st.yaw) * Math.PI / 180)).toFixed(1)} cm\n` +
          `이동 ${st.tx} cm`;
        note.textContent = rfCm > rnCm * 1.5
          ? '거리(m) 기준으로 먼 곳 오차가 훨씬 큽니다. 회전 오차의 특징입니다. 각도는 같으므로 픽셀 오차는 거의 일정하고, 실제 거리 오차만 거리에 비례해 커집니다.'
          : (rn > rf * 1.3
            ? '픽셀 기준으로 가까운 곳 오차가 더 큽니다. 이동(병진) 오차의 특징입니다. f·t/z 이므로 가까울수록 커지고, 거리(m) 오차는 거의 일정합니다.'
            : '두 거리의 오차가 비슷합니다. 회전과 이동이 섞였거나 둘 다 작습니다. 슬라이더를 하나씩 움직여 패턴을 분리해 보세요.');
      }

      const sync = () => {
        st.yaw = parseFloat(yaw.input.value);
        st.pitch = parseFloat(pitch.input.value);
        st.tx = parseFloat(tx.input.value);
        yaw.b.textContent = st.yaw.toFixed(1) + '도';
        pitch.b.textContent = st.pitch.toFixed(1) + '도';
        tx.b.textContent = st.tx + ' cm';
        draw();
      };
      [yaw, pitch, tx].forEach((c) => c.input.addEventListener('input', sync));
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  /* ══════════════════════ 11. 매처 비교 (AI SLAM) ══════════════════════ */
  VIZ.learnmatch = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(760, 360);
      canvas.dataset.ratio = '0.474';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const st = { rot: 30, noise: 0.15, learned: true };
      const rot = ctrl('시점 회전 (도)', { min: 0, max: 90, step: 1, value: 30 });
      const noise = ctrl('조명·잡음', { min: 0, max: 0.5, step: 0.01, value: 0.15 });
      const chips = chipRow(['고전 ORB형', '학습형'], 1, (i) => { st.learned = i === 1; draw(); });
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      right.append(rot.wrap, noise.wrap, chips, note, readout);

      // 고정된 랜드마크: 패널 안의 위치와 텍스처 방향
      let s = 91;
      const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
      const N = 34, BINS = 12, SIG = 6;
      const lm = [];
      for (let i = 0; i < N; i++) {
        const r = 35 + rnd() * 95, a = rnd() * TAU;
        const sig = [];
        for (let k = 0; k < SIG; k++) sig.push(rnd() * 2 - 1);
        lm.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, phi: rnd() * TAU, sig });
      }
      const gauss = (seed) => {
        let t = seed;
        return () => {
          t = (t * 1103515245 + 12345) % 2147483648;
          const u = Math.max(t / 2147483648, 1e-9);
          t = (t * 1103515245 + 12345) % 2147483648;
          return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * (t / 2147483648));
        };
      };

      const desc = (phi, sig, rotOffset, noiseLevel, seed) => {
        const gn = gauss(seed);
        const v = [];
        const idx = ((phi + rotOffset) % TAU + TAU) % TAU / (TAU / BINS);
        for (let b = 0; b < BINS; b++) {
          let d = Math.abs(b - idx);
          d = Math.min(d, BINS - d);   // 원형 거리
          let val = Math.exp(-0.5 * (d / 0.9) ** 2);
          val += gn() * noiseLevel;
          v.push(Math.max(0, val));
        }
        for (let k = 0; k < SIG; k++) v.push(sig[k] + gn() * noiseLevel);
        const n = Math.sqrt(v.reduce((s2, x) => s2 + x * x, 0)) || 1;
        return v.map((x) => x / n);
      };
      const l2 = (a, b) => Math.sqrt(a.reduce((s2, x, i) => s2 + (x - b[i]) ** 2, 0));

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);

        const th = st.rot * Math.PI / 180;
        const ca = (r) => [190 + r.x, 180 + r.y];
        const cb = (r) => [570 + r.x * Math.cos(th) - r.y * Math.sin(th), 180 + r.x * Math.sin(th) + r.y * Math.cos(th)];

        // 두 패널
        [190, 570].forEach((cx) => {
          g.fillStyle = panelBg();
          g.beginPath(); g.arc(cx, 180, 140, 0, TAU); g.fill();
          g.strokeStyle = line(); g.stroke();
        });
        g.fillStyle = muted(); g.font = '14px -apple-system'; g.textAlign = 'center';
        g.fillText('영상 A', 190, 30);
        g.fillText('영상 B (회전)', 570, 30);

        // 기술자 (학습형은 회전 정규화 = phi 그대로, 고전은 회전각이 더해짐)
        const dA = lm.map((r, i) => desc(r.phi, r.sig, 0, st.noise, 11 + i * 7));
        const dB = lm.map((r, i) => desc(r.phi, r.sig, st.learned ? 0 : th, st.noise, 501 + i * 13));

        // 매칭: ratio + 상호 최근접
        const nn1 = [], nn2 = [], back = [];
        dA.forEach((a) => {
          const ds = dB.map((b, j) => [l2(a, b), j]).sort((p, q) => p[0] - q[0]);
          nn1.push(ds[0][1]); nn2.push(ds[1][0]);
        });
        dB.forEach((b) => {
          let best = 0, bd = Infinity;
          dA.forEach((a, i) => { const d = l2(a, b); if (d < bd) { bd = d; best = i; } });
          back.push(best);
        });
        const pairs = [];
        dA.forEach((a, i) => {
          const j = nn1[i];
          if (l2(a, dB[j]) > 0.85 * nn2[i]) return;
          if (back[j] !== i) return;
          pairs.push([i, j]);
        });

        // 2D 유사변환 추정 (회전·이동)
        let sax = 0, say = 0, sbx = 0, sby = 0;
        pairs.forEach(([i, j]) => { const a = ca(lm[i]), b = cb(lm[j]); sax += a[0]; say += a[1]; sbx += b[0]; sby += b[1]; });
        const n = Math.max(1, pairs.length);
        const cax = sax / n, cay = say / n, cbx = sbx / n, cby = sby / n;
        let re = 0, im = 0;
        pairs.forEach(([i, j]) => {
          const a = ca(lm[i]), b = cb(lm[j]);
          const ax = a[0] - cax, ay = a[1] - cay, bx = b[0] - cbx, by = b[1] - cby;
          re += bx * ax + by * ay;
          im += by * ax - bx * ay;
        });
        const thEst = Math.atan2(im, re);
        const trX = cbx - (Math.cos(thEst) * cax - Math.sin(thEst) * cay);
        const trY = cby - (Math.sin(thEst) * cax + Math.cos(thEst) * cay);

        let inl = 0;
        pairs.forEach(([i, j]) => {
          const a = ca(lm[i]), b = cb(lm[j]);
          const px = Math.cos(thEst) * a[0] - Math.sin(thEst) * a[1] + trX;
          const py = Math.sin(thEst) * a[0] + Math.cos(thEst) * a[1] + trY;
          const ok = Math.hypot(px - b[0], py - b[1]) < 4;
          if (ok) inl++;
          g.strokeStyle = ok ? 'rgba(22,163,74,.8)' : 'rgba(220,38,38,.75)';
          g.lineWidth = ok ? 2 : 1.4;
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
        });
        lm.forEach((r) => {
          const a = ca(r);
          g.fillStyle = '#4f46e5'; g.beginPath(); g.arc(a[0], a[1], 4.5, 0, TAU); g.fill();
        });
        lm.forEach((r) => {
          const b = cb(r);
          g.fillStyle = '#0891b2'; g.beginPath(); g.arc(b[0], b[1], 4.5, 0, TAU); g.fill();
        });

        const errDeg = Math.abs((thEst - th) * 180 / Math.PI);
        readout.textContent =
          `남긴 매칭: ${pairs.length} / ${N}\n` +
          `정답(초록): ${inl} · 오답(빨강): ${pairs.length - inl}\n` +
          `추정 회전: ${(thEst * 180 / Math.PI).toFixed(1)}도 (참값 ${st.rot}도, 오차 ${errDeg.toFixed(1)}도)`;
        note.textContent = st.learned
          ? '학습형은 패치의 주 방향으로 기술자를 정규화해 회전에 버팁니다. 다만 잡음이 커지면 이상치가 남으므로 RANSAC·기하 검증이 여전히 필요합니다.'
          : '고전 기술자는 영상이 회전하면 기술자 성분도 함께 돌아가 매칭이 줄어듭니다. 회전이 커질수록 초록(정답)이 줄고, 잡음을 키우면 빨강(오답)도 섞입니다.';
      }

      const sync = () => {
        st.rot = parseFloat(rot.input.value);
        st.noise = parseFloat(noise.input.value);
        rot.b.textContent = st.rot + '도';
        noise.b.textContent = st.noise.toFixed(2);
        draw();
      };
      [rot, noise].forEach((c) => c.input.addEventListener('input', sync));
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  /* ══════════════════════ 12. 개루프 vs 폐루프 (E2E) ══════════════════════ */
  VIZ['e2e-loop'] = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(760, 360);
      canvas.dataset.ratio = '0.474';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const st = { bias: 1.0, noise: 0.10 };
      const bias = ctrl('정책 편향 (도)', { min: 0, max: 2, step: 0.1, value: 1.0 });
      const noise = ctrl('스텝 잡음 (도)', { min: 0, max: 0.6, step: 0.02, value: 0.10 });
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      right.append(bias.wrap, noise.wrap, note, readout);

      const V = 1.5, DT = 0.1, STEPS = 30;
      let s = 17;
      const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
      const noiseSeq = Array.from({ length: STEPS }, () => rnd() - 0.5);

      function closed() {
        let e = 0, head = 0;
        const out = [];
        for (let k = 0; k < STEPS; k++) {
          const b = (st.bias + noiseSeq[k] * st.noise) * Math.PI / 180;
          head += b * V * DT;
          e += V * DT * Math.sin(head);
          out.push(Math.abs(e));
        }
        return out;
      }
      function open() {
        const b = st.bias * Math.PI / 180;
        const one = V * DT * Math.abs(Math.sin(b * V * DT));
        return Array.from({ length: STEPS }, () => one);
      }

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);

        const co = closed(), oo = open();
        const maxY = Math.max(0.02, ...co) * 1.15;
        const x0 = 70, x1 = W - 24, y0 = 40, y1 = 300;
        const X = (k) => x0 + (k / (STEPS - 1)) * (x1 - x0);
        const Y = (v) => y1 - (v / maxY) * (y1 - y0);

        g.strokeStyle = line(); g.lineWidth = 1;
        g.beginPath(); g.moveTo(x0, y1); g.lineTo(x1, y1); g.stroke();
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y1); g.stroke();
        g.fillStyle = muted(); g.font = '13px -apple-system'; g.textAlign = 'center';
        for (let k = 0; k <= STEPS; k += 5) {
          g.fillText((k * DT).toFixed(1) + 's', X(k), y1 + 16);
        }
        g.textAlign = 'right';
        for (let f = 0; f <= 4; f++) {
          const v = maxY * f / 4;
          g.fillText((v * 100).toFixed(0) + ' cm', x0 - 8, Y(v) + 4);
        }
        g.textAlign = 'left';
        g.fillText('시간', (x0 + x1) / 2, y1 + 32);

        const plot = (arr, col) => {
          g.strokeStyle = col; g.lineWidth = 2.6; g.beginPath();
          arr.forEach((v, k) => { const px = X(k), py = Y(v); if (k === 0) g.moveTo(px, py); else g.lineTo(px, py); });
          g.stroke();
        };
        plot(oo, '#16a34a');
        plot(co, '#dc2626');

        g.font = 'bold 13px -apple-system'; g.textAlign = 'left';
        g.fillStyle = '#16a34a'; g.fillText('개루프 (정답 상태에서 한 스텝)', x0 + 12, y0 + 4);
        g.fillStyle = '#dc2626'; g.fillText('폐루프 (자기 상태로 이어감)', x0 + 12, y0 + 24);

        readout.textContent =
          `편향 ${st.bias.toFixed(1)}도 · 잡음 ${st.noise.toFixed(2)}도\n` +
          `개루프 최종 오차: ${(oo[STEPS - 1] * 100).toFixed(2)} cm\n` +
          `폐루프 1 s: ${(co[9] * 100).toFixed(1)} cm · 3 s: ${(co[STEPS - 1] * 100).toFixed(1)} cm`;
        note.textContent = '개루프는 매 스텝 정답 상태에서 출발하므로 편향이 쌓이지 않습니다. 폐루프에서는 같은 편향이 헤딩 오차를 키우고, 그 오차가 다시 횡오차를 키웁니다. 개루프 지표만 보면 이 차이를 볼 수 없습니다.';
      }

      const sync = () => {
        st.bias = parseFloat(bias.input.value);
        st.noise = parseFloat(noise.input.value);
        bias.b.textContent = st.bias.toFixed(1) + '도';
        noise.b.textContent = st.noise.toFixed(2);
        draw();
      };
      [bias, noise].forEach((c) => c.input.addEventListener('input', sync));
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  /* ══════════════════════ 13. 양자화 눈금과 이상치 ══════════════════════ */
  VIZ.quantize = {
    init(el) {
      el.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'vz-grid';
      const wrap = document.createElement('div');
      wrap.className = 'vz-canvas-wrap';
      const canvas = mkCanvas(760, 400);
      canvas.dataset.ratio = '0.526';
      wrap.appendChild(canvas);
      const right = document.createElement('div');
      right.className = 'vz-controls';
      grid.append(wrap, right);
      el.appendChild(grid);

      const st = { bits: 8, outl: 20, clip: 0 };
      const bits = ctrl('비트 폭 b', { min: 2, max: 8, step: 1, value: 8 });
      const outl = ctrl('이상치 크기 (× σ)', { min: 1, max: 20, step: 1, value: 20 });
      const modeRow = chipRow(['max 기준', '상위 0.1% 클리핑'], 0, (i) => { st.clip = i; draw(); });
      const readout = document.createElement('div');
      readout.className = 'vz-readout';
      const note = document.createElement('p');
      note.className = 'vz-note';
      right.append(bits.wrap, outl.wrap, modeRow, note, readout);

      const N = 384, OUT_IDX = 5, SIGMA = 0.05, GMAX = 1.05;
      let seed = 20261213;
      const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
      const gauss = () => {
        const u = Math.max(rnd(), 1e-9), v = rnd();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
      };
      const BASE = Array.from({ length: N }, () => gauss());

      const weights = () => BASE.map((v, i) => (i === OUT_IDX ? SIGMA * st.outl : v * SIGMA));

      function quantize(w) {
        const qmax = Math.pow(2, st.bits - 1) - 1;
        const abs = w.map(Math.abs).sort((a, b) => a - b);
        let ref = abs[abs.length - 1];
        if (st.clip) ref = abs[Math.max(0, Math.floor(abs.length * 0.999) - 1)];
        ref = Math.max(ref, 1e-6);
        const s = ref / qmax;
        const q = w.map((x) => Math.min(qmax, Math.max(-qmax, Math.round(x / s))));
        return { qmax, s, ref, q, dq: q.map((v) => v * s) };
      }

      function metrics(w, dq) {
        let sig = 0, noi = 0, zeros = 0, mx = 0;
        for (let i = 0; i < w.length; i++) {
          const e = w[i] - dq[i];
          sig += w[i] * w[i];
          noi += e * e;
          if (dq[i] === 0) zeros++;
          mx = Math.max(mx, Math.abs(e));
        }
        return {
          rmse: Math.sqrt(noi / w.length),
          snr: noi > 0 ? 10 * Math.log10(sig / noi) : 99,
          zeros: (zeros / w.length) * 100,
          max: mx
        };
      }

      function groupDq(w) {
        const qmax = Math.pow(2, st.bits - 1) - 1, G = 32, dq = [];
        for (let i = 0; i < w.length; i += G) {
          const g = w.slice(i, i + G);
          const s = Math.max(Math.max.apply(null, g.map(Math.abs)) / qmax, 1e-6);
          g.forEach((x) => dq.push(Math.min(qmax, Math.max(-qmax, Math.round(x / s))) * s));
        }
        return dq;
      }
      function withoutOutlier(arr) {
        return arr.filter((v, i) => i !== OUT_IDX);
      }

      function draw() {
        const g = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);

        const w = weights();
        const Q = quantize(w);
        const wNo = withoutOutlier(w), qNo = withoutOutlier(Q.dq);
        const MN = metrics(wNo, qNo);
        const GM = metrics(wNo, withoutOutlier(groupDq(w)));
        const outErr = Math.abs(w[OUT_IDX] - Q.dq[OUT_IDX]);

        /* ── 왼쪽: 분포와 양자화 눈금 ── */
        const x0 = 52, x1 = 372, yTop = 34, yBase = 292;
        const X = (v) => x0 + (v + GMAX) / (2 * GMAX) * (x1 - x0);
        const BINS = 84, BW = (2 * GMAX) / BINS;
        const hist = new Array(BINS).fill(0);
        w.forEach((v) => {
          const b = Math.min(BINS - 1, Math.max(0, Math.floor((v + GMAX) / BW)));
          hist[b]++;
        });
        const hmax = Math.max.apply(null, hist) || 1;

        // 0으로 반올림되는 구간
        g.fillStyle = 'rgba(239,68,68,.13)';
        g.fillRect(X(-Q.s / 2), yTop, Math.max(1, X(Q.s / 2) - X(-Q.s / 2)), yBase - yTop);

        // 히스토그램
        g.fillStyle = 'rgba(113,118,127,.55)';
        hist.forEach((c, i) => {
          if (!c) return;
          const h = Math.max(1.5, (c / hmax) * (yBase - yTop) * 0.82);
          g.fillRect(X(-GMAX + i * BW), yBase - h, Math.max(1, (x1 - x0) / BINS - 0.6), h);
        });

        // 눈금선
        const gap = (Q.s / (2 * GMAX)) * (x1 - x0);
        if (gap >= 6) {
          g.strokeStyle = 'rgba(79,70,229,.5)';
          g.lineWidth = 1;
          const n = Math.ceil(GMAX / Q.s);
          for (let k = -n; k <= n; k++) {
            const v = k * Q.s;
            if (Math.abs(v) > GMAX) continue;
            g.beginPath(); g.moveTo(X(v), yTop); g.lineTo(X(v), yBase); g.stroke();
          }
        } else {
          g.fillStyle = muted(); g.font = '12.5px -apple-system'; g.textAlign = 'left';
          g.fillText('눈금 ' + (2 * Q.qmax + 1) + '개 — 화면에 그리기엔 너무 촘촘합니다', x0, yTop - 12);
        }

        // 잘린 이상치
        if (st.clip) {
          const ov = w[OUT_IDX], sg = ov >= 0 ? 1 : -1;
          if (Math.abs(ov) > Q.ref * 1.02) {
            g.strokeStyle = '#ef4444'; g.setLineDash([3, 3]); g.lineWidth = 1.4;
            g.beginPath(); g.moveTo(X(sg * Q.ref), yTop); g.lineTo(X(sg * Q.ref), yBase); g.stroke();
            g.setLineDash([]);
            g.fillStyle = '#ef4444'; g.font = '12.5px -apple-system'; g.textAlign = 'center';
            g.fillText('잘린 이상치', X(sg * Q.ref), yTop - 4);
          }
        }

        // 축
        g.strokeStyle = line(); g.lineWidth = 1;
        g.beginPath(); g.moveTo(x0, yBase); g.lineTo(x1, yBase); g.stroke();
        g.fillStyle = muted(); g.font = '14px -apple-system'; g.textAlign = 'center';
        [-1, -0.5, 0, 0.5, 1].forEach((v) => g.fillText(v.toFixed(1), X(v), yBase + 16));
        g.fillText('가중치 값 w', (x0 + x1) / 2, yBase + 34);
        g.textAlign = 'left';
        g.fillText('빨간 띠 = 0으로 반올림되는 구간 (|w| < s/2)', x0, yBase + 56);

        /* ── 오른쪽: w → ŵ 사다리 ── */
        const rx0 = 442, rx1 = 734, ry0 = 46, ry1 = 292;
        const RX = (v) => rx0 + (v + GMAX) / (2 * GMAX) * (rx1 - rx0);
        const RY = (v) => ry1 - (v + GMAX) / (2 * GMAX) * (ry1 - ry0);
        g.strokeStyle = line(); g.lineWidth = 1;
        g.beginPath();
        g.moveTo(rx0, ry1); g.lineTo(rx1, ry1);
        g.moveTo(rx0, ry1); g.lineTo(rx0, ry0);
        g.stroke();
        g.setLineDash([4, 4]); g.strokeStyle = 'rgba(0,0,0,.2)';
        g.beginPath(); g.moveTo(RX(-GMAX), RY(-GMAX)); g.lineTo(RX(GMAX), RY(GMAX)); g.stroke();
        g.setLineDash([]);
        g.fillStyle = 'rgba(79,70,229,.5)';
        w.forEach((v, i) => {
          g.beginPath(); g.arc(RX(v), RY(Q.dq[i]), 1.7, 0, TAU); g.fill();
        });
        g.fillStyle = muted(); g.font = '14px -apple-system'; g.textAlign = 'left';
        g.fillText('원래 값 → 양자화 후 값', rx0, ry0 - 20);
        g.fillText('점선 = 완벽한 복원', rx0, ry0 - 6);
        g.textAlign = 'center';
        g.fillText('w', (rx0 + rx1) / 2, ry1 + 18);

        readout.textContent =
          'b = ' + st.bits + 'bit · qmax = ' + Q.qmax + ' · 스케일 s = ' + Q.s.toFixed(4) + '\n' +
          '이상치 제외 SNR ' + MN.snr.toFixed(1) + ' dB · 0으로 뭉갠 비율 ' + MN.zeros.toFixed(1) + '%\n' +
          '이상치 오차 ' + outErr.toFixed(3) + ' (원래 ' + w[OUT_IDX].toFixed(3) + ' → ' + Q.dq[OUT_IDX].toFixed(3) + ')\n' +
          '같은 비트 per-group(32): 이상치 제외 SNR ' + GM.snr.toFixed(1) + ' dB';

        if (!st.clip && MN.zeros > 50) {
          note.textContent = '이상치 하나가 스케일을 키워 절반 이상의 가중치가 0이 되었습니다. 비트를 올리거나, 클리핑·그룹 스케일로 눈금을 나눠야 합니다.';
        } else if (st.clip) {
          note.textContent = '상위 0.1%(사실상 이상치 하나)를 잘라 스케일을 낮췄습니다. 다수는 살아나지만 잘린 이상치는 그만큼의 오차를 감수합니다. 어느 쪽이 과제에 덜 치명적인지는 지표로 확인하세요.';
        } else {
          note.textContent = '눈금이 충분히 촘촘합니다. 실제 모델에서는 여기에 더해 활성 이상치와 채널별 분포 차이가 문제가 되므로, 채널·그룹 단위 스케일과 캘리브레이션을 함께 봐야 합니다.';
        }
      }

      const sync = () => {
        st.bits = parseInt(bits.input.value, 10);
        st.outl = parseFloat(outl.input.value);
        bits.b.textContent = st.bits + 'bit';
        outl.b.textContent = Math.round(st.outl) + 'σ';
        draw();
      };
      [bits, outl].forEach((c) => c.input.addEventListener('input', sync));
      bits.b.textContent = '8bit';
      outl.b.textContent = '20σ';
      const onResize = () => draw();
      window.addEventListener('resize', onResize);
      requestAnimationFrame(draw);
      return () => window.removeEventListener('resize', onResize);
    }
  };

  window.VIZ = VIZ;
})();
