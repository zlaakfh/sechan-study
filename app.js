/* sechan study — 앱 본체 (2026-12-05 3차 UX 개편)
 *  - 17개 분야 트리 · 단원 화면(슬라이드/시각화/문제집/코딩)
 *  - Supabase(board_state, id='study') 양방향 동기화: push 직전 원격과 병합
 *  - 홈: 내 공부 흐름 4단계 가이드 · ⭐ 지금 집중할 공부(우선순위) · 3카드 · 내 AI 선생님 방
 *  - ⭐ 우선순위(핀): 분야·단원 별표 → 사이드바 '내 우선순위' + 홈 최상단, data.pins 동기화
 *  - AI 선생님 방: 영어(eng)=제미나이 3곳 / 전공·코딩=클로드 16곳으로 통일
 *  - 오른쪽 패널(4탭): 📝 메모장(기본) · 🔧 앱 요청 · 오답 · 정보
 *      📝 메모장 = 머리줄(📂 분야 › 노트 ▾) 트리 토글 + 풀폭 필기 에디터, data.notes[key] = {text, updatedAt}
 *      ✍️ 오답 = 지금 보는 단원·분야로 먼저 걸러 보여 주고, 상단 분야 선택으로 전체·다른 분야 전환
 *      🔧 앱 요청 = 클피에게 단원 추가·앱 수정을 남기는 채팅방 (data.memo[], tag='req')
 *  - Leitner 5박스 복습, 제도 수치 facts.json 날짜 치환, 보기 셔플, num/cloze 문항
 *  - PIN 잠금, 옵시디언(.md) 내보내기, IELTS 영어 탭(#/ielts) 제미나이 연동
 */
(function () {
  'use strict';

  const CFG = window.SUPABASE_CONFIG || {};
  const SKEY = 'sechan-study-v1';
  const PKEY = 'sechan-study-pin';
  const TKEY = 'sechan-study-theme';
  const DEFAULT_PIN = '0823';

  /* ── 상태 ───────────────────────────────────────────── */
  function defaultData() {
    return { v: 3, progress: {}, answers: {}, wrong: [], memo: [], read: {}, notes: {}, last: null, review: {}, cleared: {}, deferred: {}, pins: {}, noteLast: null, ielts: defaultIelts(), savedAt: null };
  }
  const LEITNER_DAYS = [1, 3, 7, 16, 35];   // 박스1~5 간격(일)
  const state = {
    data: defaultData(),
    unitId: null,
    tab: 'slides',
    slide: 0,
    unitMd: {},          // id → {slides, code}
    vizCleanup: [],
    sync: 'idle',
    dirty: false,
    railTab: 'memo',     // memo(📝 메모장) | req(🔧 앱 요청) | wrong | info — 기본은 항상 메모장
    noteKey: null,       // 열려 있는 노트 키: 's:<분야>' | 'u:<단원>'
    noteAuto: true,      // true면 현재 단원 노트를 따라간다(트리에서 직접 고르면 false)
    noteOpen: {},        // 트리에서 펼친 분야 { 분야id: true/false }
    noteTreeOpen: false, // 머리줄(📂) 트리 패널 펼침 — 기본은 접힘(에디터 풀폭)
    wrongScope: 'auto',  // 오답 필터: auto(현재 단원/분야) | all | 's:<분야id>'
    memoTag: 'req',
    sidebarOpen: false,
    unlocked: false,
    facts: null,
    plan: null,
    recIndex: 0,
    curriculumOpen: false,  // 홈 아래 257단원 로드맵 — 기본 접힘
    treeOpen: false         // 사이드바 전체 커리큘럼 트리 — 기본 접힘
  };

  /* ── 유틸 ───────────────────────────────────────────── */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nowISO = () => new Date().toISOString();
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function isHomeRoute() { const h = location.hash; return !h || h === '#' || h === '#/'; }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.hidden = true; }, 2400);
  }
  function debounce(fn, ms) {
    let h;
    return function () { clearTimeout(h); h = setTimeout(() => fn.apply(this, arguments), ms); };
  }
  function fmtTime(iso) {
    const d = new Date(iso);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function fmtDay(iso) {
    const d = new Date(iso);
    const t = new Date();
    const same = d.toDateString() === t.toDateString();
    if (same) return '오늘';
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  }
  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function addDays(dateStr, n) {
    const d = new Date(dateStr + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function daysBetween(a, b) {
    const A = new Date(a + 'T00:00:00').getTime(), B = new Date(b + 'T00:00:00').getTime();
    return Math.round((B - A) / 86400000);
  }
  function fmtNum(v) {
    if (typeof v !== 'number') return String(v);
    if (Number.isInteger(v)) return v.toLocaleString('ko-KR');
    return String(v);
  }

  /* ── 📝 메모장 노트 (data.notes) ────────────────────
   * 키: 's:<분야id>' = 분야 전체 노트 · 'u:<단원id>' = 단원 노트
   * 값: { text, updatedAt } — updatedAt이 최신인 쪽이 병합에서 이긴다.
   */
  const noteKeyForSubject = (sid) => 's:' + sid;
  const noteKeyForUnit = (uid) => 'u:' + uid;
  function noteEntry(key) {
    const raw = (state.data.notes || {})[key];
    if (raw && typeof raw === 'object') return { key, text: String(raw.text == null ? '' : raw.text), updatedAt: raw.updatedAt || '' };
    if (typeof raw === 'string') return { key, text: raw, updatedAt: '' };
    return { key, text: '', updatedAt: '' };
  }
  function noteText(key) { return noteEntry(key).text; }
  function setNote(key, text) {
    if (!state.data.notes || typeof state.data.notes !== 'object') state.data.notes = {};
    state.data.notes[key] = { text: String(text == null ? '' : text), updatedAt: nowISO() };
  }
  /* 현재 보여 줄 노트 키. 직접 고른 노트가 없으면 '현재 단원 → 그 분야 → 첫 분야' 순서 */
  function currentNoteKey() {
    if (state.noteKey) return state.noteKey;
    if (state.unitId && unitEntry(state.unitId)) return noteKeyForUnit(state.unitId);
    return noteKeyForSubject((window.STUDY.subjects[0] || {}).id || 'math');
  }
  function noteKeyInfo(key) {
    if (!key || !window.STUDY) return null;
    if (key.indexOf('s:') === 0) {
      const sid = key.slice(2);
      const s = window.STUDY.subjects.find((x) => x.id === sid);
      return s ? { kind: 'subject', subject: s, unit: null, group: null, title: s.name + ' · 분야 전체 노트' } : null;
    }
    if (key.indexOf('u:') === 0) {
      const entry = unitEntry(key.slice(2));
      return entry ? { kind: 'unit', subject: entry.subject, unit: entry.unit, group: entry.group, title: entry.unit.title } : null;
    }
    return null;
  }

  /* ── 제도 수치(facts.json) ────────────────────────────── */
  function factValue(key, dateStr) {
    const all = (state.facts && state.facts.facts) || {};
    const f = all[key];
    if (!f || !f.values) return null;
    const t = dateStr || todayStr();
    for (const v of f.values) {
      if (t >= v.from && (!v.to || t <= v.to)) return Object.assign({ key }, f, v);
    }
    return null;
  }
  function substFacts(text, forText) {
    return String(text == null ? '' : text).replace(/\{\{fact:([\w.]+)\}\}/g, (m, k) => {
      const v = factValue(k);
      if (v) return fmtNum(v.value);
      return forText ? '⚠ 값 없음' : '<span class="fact-missing" title="' + esc(k) + '">⚠ 값 없음</span>';
    });
  }
  function factsUsed(keys) {
    return (keys || []).map((k) => ({ key: k, f: factValue(k) })).filter((x) => x.f);
  }
  async function copyText(text, okMsg) {
    try {
      await navigator.clipboard.writeText(text);
      toast(okMsg || '복사했어요');
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast(okMsg || '복사했어요'); return true; }
      catch (e2) { toast('복사가 막혔어요. 직접 선택해 주세요.'); return false; }
      finally { ta.remove(); }
    }
  }

  /* ── 마크다운 → HTML (단원 슬라이드용 최소 파서) ────────── */
  function splitProtected(text) {
    const store = [];
    const put = (html, raw, kind) => {
      const i = store.length;
      store.push({ html, raw, kind });
      return '\u0000' + i + '\u0000';
    };
    let out = text.replace(/`([^`\n]+)`/g, (m, code) => put('<code>' + esc(code) + '</code>', code, 'code'));
    out = out.replace(/\$([^$\n]+?)\$/g, (m, tex) => put('<span class="math-inline">$' + tex + '$</span>', tex, 'math'));
    return { out, store };
  }
  function inline(text) {
    const { out, store } = splitProtected(text);
    let s = esc(out);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => store[+i].html);
    return s;
  }

  function codeBlock(lang, title, code) {
    return `<div class="code-wrap"><div class="code-head"><span class="ch-lang">${esc(lang || 'code')}</span>` +
      `<span class="ch-title">${esc(title || '')}</span>` +
      `<button type="button" data-copy-code="1">복사</button></div>` +
      `<pre class="code"><code data-lang="${esc(lang)}">${esc(code.replace(/\n$/, ''))}</code></pre></div>`;
  }

  function mdToHtml(md) {
    const lines = md.split('\n');
    const html = [];
    let i = 0;
    let para = [];
    const flushPara = () => {
      if (para.length) {
        html.push('<p>' + inline(para.join(' ')) + '</p>');
        para = [];
      }
    };
    while (i < lines.length) {
      let line = lines[i];
      // 코드 펜스
      if (/^\s*```/.test(line)) {
        flushPara();
        const m = line.match(/^\s*```\s*([A-Za-z0-9+#]*)\s*(.*)$/);
        const lang = (m && m[1]) || '';
        let title = (m && m[2]) || '';
        title = title.replace(/^title=/, '').replace(/^"|"$/g, '');
        const buf = [];
        i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) { buf.push(lines[i]); i++; }
        i++;
        html.push(codeBlock(lang, title, buf.join('\n')));
        continue;
      }
      // 표시용 수식 $$ … $$
      if (/^\s*\$\$/.test(line)) {
        flushPara();
        let buf = [line];
        i++;
        const closed = () => {
          const n = (buf.join('\n').match(/\$\$/g) || []).length;
          return n >= 2 && n % 2 === 0;
        };
        while (!closed() && i < lines.length) { buf.push(lines[i]); i++; }
        html.push('<div class="math-block">' + buf.join('\n') + '</div>');
        continue;
      }
      // 제목
      if (/^#{2,4}\s/.test(line)) {
        flushPara();
        const m = line.match(/^(#{2,4})\s+(.*)$/);
        const lv = m[1].length;
        html.push(`<h${lv}>${inline(m[2])}</h${lv}>`);
        i++; continue;
      }
      // 수평선
      if (/^\s*---\s*$/.test(line)) { flushPara(); html.push('<hr>'); i++; continue; }
      // 인용
      if (/^\s*>\s?/.test(line)) {
        flushPara();
        const buf = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          buf.push(lines[i].replace(/^\s*>\s?/, ''));
          i++;
        }
        const txt = buf.join(' ');
        const kind = /주의|경고|함정|실수/.test(txt) ? ' warn' : (/핵심|중요|한 줄|직관/.test(txt) ? ' key' : '');
        html.push(`<blockquote class="${kind.trim()}">${inline(txt)}</blockquote>`);
        continue;
      }
      // 표
      if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|?\s*$/.test(lines[i + 1])) {
        flushPara();
        const parseRow = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
        const head = parseRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(parseRow(lines[i])); i++; }
        html.push('<div class="table-wrap"><table><thead><tr>' + head.map((h) => `<th>${inline(h)}</th>`).join('') + '</tr></thead><tbody>' +
          rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') +
          '</tbody></table></div>');
        continue;
      }
      // 리스트
      if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
        flushPara();
        const items = [];
        while (i < lines.length && (/^\s*([-*]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && lines[i].trim()))) {
          const l = lines[i];
          const m = l.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
          if (m) items.push({ indent: m[1].length, ordered: /\d/.test(m[2]), text: m[3] });
          else if (items.length) items[items.length - 1].text += ' ' + l.trim();
          i++;
        }
        // 중첩: 들여쓰기 깊이별로 스택 구성
        let out = '';
        const stack = [];   // 열려 있는 ul/ol 태그
        let liOpen = false;
        for (const it of items) {
          const depth = Math.min(2, Math.floor(it.indent / 2));
          while (stack.length > depth + 1) {
            if (liOpen) { out += '</li>'; liOpen = false; }
            out += '</' + stack.pop() + '>';
            liOpen = stack.length > 0;
          }
          if (stack.length === depth + 1) {
            if (liOpen) out += '</li>';
            out += '<li>' + inline(it.text);
            liOpen = true;
          } else {
            const tag = it.ordered ? 'ol' : 'ul';
            out += '<' + tag + '><li>' + inline(it.text);
            stack.push(tag);
            liOpen = true;
          }
        }
        while (stack.length) {
          if (liOpen) { out += '</li>'; liOpen = false; }
          out += '</' + stack.pop() + '>';
          liOpen = stack.length > 0;
        }
        html.push(out);
        continue;
      }
      if (!line.trim()) { flushPara(); i++; continue; }
      para.push(line.trim());
      i++;
    }
    flushPara();
    return html.join('\n');
  }

  function parseUnitMd(md) {
    const parts = md.split('<!--slide-->');
    const slides = parts.map((p) => {
      const raw = p.trim();
      const m = raw.match(/^##\s+(.*)$/m);
      const title = m ? m[1] : '슬라이드';
      const body = raw.replace(/^##\s+.*$/m, '').trim();
      return { title, raw, body, html: mdToHtml(body) };
    }).filter((s) => s.body || s.html);
    const code = [];
    const re = /```([A-Za-z0-9+#]+)\s*(?:title=)?"?([^"\n]*)"?\s*\n([\s\S]*?)```/g;
    let m;
    while ((m = re.exec(md))) {
      const lang = m[1] || 'code';
      let title = (m[2] || '').trim();
      if (!title || title === lang) title = '';
      code.push({ lang, title, code: m[3].replace(/\n$/, '') });
    }
    return { slides, code };
  }

  function renderMath(root) {
    if (!window.renderMathInElement) return;
    try {
      window.renderMathInElement(root, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false,
        ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code']
      });
    } catch (e) { /* 수식 렌더 실패는 조용히 넘어감 */ }
  }

  /* ── 저장 · 동기화 ───────────────────────────────────── */
  function loadLocal() {
    try {
      const raw = localStorage.getItem(SKEY);
      if (raw) state.data = migrateData(Object.assign(defaultData(), JSON.parse(raw)));
    } catch (e) { /* ignore */ }
  }
  const saveLocal = debounce(() => {
    try { localStorage.setItem(SKEY, JSON.stringify(state.data)); } catch (e) { }
  }, 200);

  function setSync(s) {
    state.sync = s;
    const b = $('#sync-badge');
    if (!b) return;
    b.dataset.state = s;
    b.textContent = ({ idle: '○', saving: '↻ 저장 중', saved: '✓ 저장됨', error: '! 오프라인', offline: '· 로컬' })[s] || '○';
    b.title = '동기화: ' + s;
  }

  /* 원격 data를 로컬과 병합한다. 규칙
   *  - progress: 단원별로 at이 더 최신인 쪽을 기준으로, slides는 합집합, best/attempts는 최대값
   *  - wrong: (unitId,qid) 키로 합집합, 최신 at 우선
   *  - memo: at+who+text 키로 합집합, 최신 400개
   *  - review: qid별 최신 at 우선 / deferred: 합집합
   *  - answers: 단원 at이 더 최신인 쪽을 기준으로 채움
   *  - notes: 비어 있지 않은 쪽 우선(충돌 시 로컬)
   */
  function mergeData(local, remote) {
    const out = Object.assign(defaultData(), local || {});
    remote = migrateData(Object.assign(defaultData(), remote || {}));
    out.progress = Object.assign({}, (local && local.progress) || {});
    const rp = remote.progress || {};
    Object.keys(rp).forEach((uid) => {
      const l = out.progress[uid], r = rp[uid];
      if (!l) { out.progress[uid] = r; return; }
      const lAt = l.at || '', rAt = r.at || '';
      const base = rAt > lAt ? r : l;
      const merged = Object.assign({}, base);
      merged.slides = Array.from(new Set([].concat(l.slides || [], r.slides || []))).sort((a, b) => a - b);
      merged.best = Math.max(l.best || 0, r.best || 0);
      merged.total = Math.max(l.total || 0, r.total || 0);
      merged.attempts = Math.max(l.attempts || 0, r.attempts || 0);
      merged.done = !!(base.done);
      merged.at = rAt > lAt ? rAt : lAt;
      out.progress[uid] = merged;
    });

    // answers
    out.answers = Object.assign({}, (local && local.answers) || {});
    const ra = remote.answers || {};
    Object.keys(ra).forEach((uid) => {
      const l = out.answers[uid] || {};
      const r = ra[uid] || {};
      const lAt = (out.progress[uid] && out.progress[uid].at) || '';
      const rAt = (rp[uid] && rp[uid].at) || '';
      out.answers[uid] = rAt > lAt ? Object.assign({}, l, r) : Object.assign({}, r, l);
    });

    // wrong
    const wkey = (w) => w.unitId + '::' + w.qid;
    const wmap = {};
    [].concat((local && local.wrong) || [], remote.wrong || []).forEach((w) => {
      if (!w || !w.qid) return;
      const k = wkey(w);
      if (!wmap[k] || (w.at || '') > (wmap[k].at || '')) wmap[k] = w;
    });
    out.cleared = Object.assign({}, remote.cleared || {}, (local && local.cleared) || {});
    Object.keys(out.cleared).forEach((k) => {
      if ((remote.cleared || {})[k] > out.cleared[k]) out.cleared[k] = remote.cleared[k];
    });
    out.wrong = Object.keys(wmap).map((k) => wmap[k])
      .filter((w) => {
        const c = out.cleared[clearedKey(w.unitId, w.qid)];
        return !(c && (w.at || '') <= c);
      })
      .sort((a, b) => ((a.at || '') < (b.at || '') ? -1 : 1)).slice(-300);

    // memo
    const mkey = (m) => (m.at || '') + '|' + (m.who || '') + '|' + (m.text || '');
    const mmap = {};
    [].concat((local && local.memo) || [], remote.memo || []).forEach((m) => { if (m) mmap[mkey(m)] = m; });
    out.memo = Object.keys(mmap).map((k) => mmap[k]).sort((a, b) => ((a.at || '') < (b.at || '') ? -1 : 1)).slice(-400);

    // review (키: unitId::qid)
    out.review = Object.assign({}, remote.review || {});
    Object.keys((local && local.review) || {}).forEach((key) => {
      const l = local.review[key], r = out.review[key];
      out.review[key] = (!r || (l.at || '') >= (r.at || '')) ? l : r;
    });

    // deferred
    out.deferred = Object.assign({}, remote.deferred || {}, (local && local.deferred) || {});

    // pins (키: 's:<분야>' / 'u:<단원>' — at이 최신인 쪽 채택, on=false는 해제 기록)
    out.pins = Object.assign({}, (local && local.pins) || {});
    Object.keys(remote.pins || {}).forEach((k) => {
      const l = out.pins[k], r = remote.pins[k];
      if (!l || (r.at || '') > (l.at || '')) out.pins[k] = r;
    });

    // notes (📝 메모장): 키별 { text, updatedAt } — updatedAt 최신 우선, 동률이면 비어 있지 않은 쪽
    out.notes = {};
    const rnotes = (remote.notes && typeof remote.notes === 'object') ? remote.notes : {};
    const lnotes = (local && local.notes && typeof local.notes === 'object') ? local.notes : {};
    Object.keys(rnotes).forEach((k) => { out.notes[k] = rnotes[k]; });
    Object.keys(lnotes).forEach((k) => {
      const l = lnotes[k], r = out.notes[k];
      if (!r) { out.notes[k] = l; return; }
      const lAt = (l && l.updatedAt) || '', rAt = (r && r.updatedAt) || '';
      if (lAt > rAt) { out.notes[k] = l; return; }
      if (lAt === rAt && (String(l && l.text || '').trim()) && !String(r && r.text || '').trim()) out.notes[k] = l;
    });

    // read / last
    out.read = Object.assign({}, remote.read || {}, (local && local.read) || {});
    Object.keys(out.read).forEach((k) => { if ((remote.read || {})[k] > out.read[k]) out.read[k] = remote.read[k]; });
    const ll = (local && local.last && local.last.at) || '';
    const rl = (remote.last && remote.last.at) || '';
    out.last = rl > ll ? remote.last : (local && local.last) || remote.last || null;

    // ielts: items id 기준 최신 at + done OR(복습 완료 버튼 기록 우선), vocab id 기준, rooms 원격 우선, updatedAt 최신
    out.ielts = mergeIelts(local && local.ielts, remote.ielts);

    out.savedAt = (local && local.savedAt) || remote.savedAt || null;
    return out;
  }

  async function fetchRemote() {
    if (!CFG.url || !CFG.rowId) return null;
    const res = await fetch(`${CFG.url}/rest/v1/${CFG.table}?id=eq.${encodeURIComponent(CFG.rowId)}&select=data,updated_at`, {
      headers: { apikey: CFG.anonKey, Authorization: `Bearer ${CFG.anonKey}` }
    });
    if (!res.ok) throw new Error('http ' + res.status);
    const rows = await res.json();
    if (!rows.length) return null;
    return { data: rows[0].data || {}, updatedAt: rows[0].updated_at };
  }

  async function pull(force) {
    if (!CFG.url || !CFG.rowId) return;
    try {
      const remoteRow = await fetchRemote();
      if (!remoteRow) { setSync('saved'); return; }
      const remote = remoteRow.data;
      const remoteAt = new Date(remote.savedAt || remoteRow.updatedAt).getTime();
      const localAt = new Date(state.data.savedAt || 0).getTime();
      if (force || (!state.dirty && remoteAt > localAt)) {
        const editing = document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
        state.data = migrateData(mergeData(state.data, remote));
        state.data.savedAt = remote.savedAt || remoteRow.updatedAt;
        saveLocal();
        if (!force && !editing) renderAll();
        setSync('saved');
      }
    } catch (e) {
      setSync('error');
    }
  }

  const push = debounce(async () => {
    if (!CFG.url) { setSync('offline'); return; }
    state.dirty = true;
    setSync('saving');
    try {
      // 덮어쓰기 방지: 저장 직전 원격을 읽어 병합한 뒤 올린다.
      let merged = state.data;
      try {
        const remoteRow = await fetchRemote();
        if (remoteRow) merged = mergeData(state.data, remoteRow.data);
      } catch (e) { /* 원격을 못 읽으면 로컬 그대로 저장 */ }
      const at = nowISO();
      const body = { id: CFG.rowId, data: Object.assign({}, merged, { savedAt: at }), updated_at: at };
      const res = await fetch(`${CFG.url}/rest/v1/${CFG.table}`, {
        method: 'POST',
        headers: {
          apikey: CFG.anonKey,
          Authorization: `Bearer ${CFG.anonKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error('http ' + res.status);
      merged.savedAt = at;
      state.data = merged;
      state.dirty = false;
      saveLocal();
      setSync('saved');
    } catch (e) {
      setSync('error');
    }
  }, 900);

  function commit() {
    saveLocal();
    push();
  }

  /* ── 진도 계산 ──────────────────────────────────────── */
  function prog(unitId) {
    return state.data.progress[unitId] || { slides: [], best: 0, total: 0, attempts: 0, done: false };
  }
  /* 쓰기용: 없으면 만들어서 저장 대상으로 */
  function progW(unitId) {
    if (!state.data.progress[unitId]) state.data.progress[unitId] = { slides: [], best: 0, total: 0, attempts: 0, done: false };
    return state.data.progress[unitId];
  }
  function unitTotal(unitId) {
    const meta = window.STUDY_UNITS[unitId];
    return meta && meta.quiz ? meta.quiz.length : 0;
  }
  function subjectStat(subjectId) {
    const s = window.STUDY.subjects.find((x) => x.id === subjectId);
    let ready = 0, done = 0, all = 0;
    s.groups.forEach((g) => g.units.forEach((u) => {
      all++;
      if (u.ready) { ready++; if (prog(u.id).done) done++; }
    }));
    return { ready, done, all, pct: ready ? Math.round(done / ready * 100) : 0 };
  }
  function overallStat() {
    let ready = 0, done = 0;
    window.STUDY.subjects.forEach((s) => s.groups.forEach((g) => g.units.forEach((u) => {
      if (u.ready) { ready++; if (prog(u.id).done) done++; }
    })));
    return { ready, done, total: window.STUDY.total, pct: ready ? Math.round(done / ready * 100) : 0 };
  }
  function wrongFor(unitId) {
    return state.data.wrong.filter((w) => !unitId || w.unitId === unitId).sort((a, b) => (a.at < b.at ? 1 : -1));
  }

  /* ── 단원 해석(통합 별칭 포함) ──────────────────────── */
  function unitEntry(unitId) {
    if (!unitId || !window.STUDY) return null;
    const r = window.STUDY.resolve ? window.STUDY.resolve(unitId) : (window.STUDY.index[unitId] ? { entry: window.STUDY.index[unitId] } : null);
    return r ? r.entry : null;
  }

  /* ── 문항 판정·셔플·수치 진단 ───────────────────────── */
  function normText(v) {
    return String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, '');
  }
  function isCorrect(q, a) {
    if (a == null) return false;
    if (q.type === 'num') return isFinite(Number(a)) && Math.abs(Number(a) - Number(q.answer)) <= (q.tol || 0);
    if (q.type === 'cloze') {
      if (!Array.isArray(a) || a.length !== q.answers.length) return false;
      return q.answers.every((alts, i) => alts.some((x) => normText(x) === normText(a[i])));
    }
    return a === q.answer;
  }
  function chosenText(q, a) {
    if (a == null) return '(없음)';
    if (q.type === 'num') return fmtNum(Number(a)) + (q.unit || '');
    if (q.type === 'cloze') return a.map((x) => x || '(빈칸)').join(' / ');
    return (q.options && q.options[a]) || String(a);
  }
  function answerText(q) {
    if (q.type === 'num') return fmtNum(Number(q.answer)) + (q.unit || '');
    if (q.type === 'cloze') return q.answers.map((alts) => alts[0]).join(' / ');
    return (q.options && q.options[q.answer]) || String(q.answer);
  }
  function permFor(unitId, q) {
    const n = (q.options || []).length;
    const arr = [];
    for (let i = 0; i < n; i++) arr.push(i);
    let seed = 0;
    const key = String(unitId) + '::' + q.id;
    for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) % 2147483647;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }
  function numHint(q, v) {
    if (!isFinite(v) || v === 0) return '';
    const a = Number(q.answer);
    if (Math.abs(v - a) <= (q.tol || 0)) return '';
    const r = v / a;
    if (Math.abs(r - 2) < 0.02) return '두 배가 나왔어요 — 전체 금액과 본인 부담(절반)을 구분했는지 보세요.';
    if (Math.abs(r - 0.5) < 0.02) return '절반만 나왔어요 — 전체 금액에서 절반을 내는 구조인지 확인하세요.';
    if (Math.abs(r - 100) < 1) return '100배예요 — %를 그대로 곱했습니다. 100으로 나눠야 합니다.';
    if (Math.abs(r - 0.01) < 0.0002) return '100분의 1이에요 — %를 이미 소수로 바꾼 값에 또 100을 나눴는지 보세요.';
    if (Math.abs(r - 10) < 0.1) return '10배 차이예요 — 단위(만 원/원)를 확인하세요.';
    if (Math.abs(r - 0.1) < 0.01) return '10분의 1이에요 — 단위(만 원/원)나 % 변환을 확인하세요.';
    if (Math.sign(v) !== Math.sign(a)) return '부호가 반대예요 — 변환 방향(월드→카메라)이나 축을 확인하세요.';
    if (Math.abs(v - a) / Math.abs(a) < 0.01) return '거의 맞아요 — 반올림·절사 차이입니다.';
    return '계산 순서를 다시 확인해 보세요. 각 단계의 단위를 적어 두면 빨리 잡힙니다.';
  }

  /* ── Leitner 5박스 복습 ─────────────────────────────── */
  function reviewKey(unitId, qid) { return unitId + '::' + qid; }
  function clearedKey(unitId, qid) { return unitId + '::' + qid; }
  function migrateData(d) {
    if (!d.review) d.review = {};
    if (!d.cleared) d.cleared = {};
    // 📝 메모장: 예전 문자열(단원 id → 메모)도 { text, updatedAt } 로 바꾼다. 키는 'u:'/'s:' 접두어.
    if (!d.notes || typeof d.notes !== 'object' || Array.isArray(d.notes)) d.notes = {};
    const notes = {};
    Object.keys(d.notes).forEach((k) => {
      const v = d.notes[k];
      const key = k.indexOf(':') > 0 ? k : 'u:' + k;
      const ent = (v && typeof v === 'object')
        ? { text: String(v.text == null ? '' : v.text), updatedAt: v.updatedAt || '' }
        : { text: String(v == null ? '' : v), updatedAt: '' };
      const prev = notes[key];
      if (!prev || (ent.updatedAt || '') > (prev.updatedAt || '')) notes[key] = ent;
    });
    d.notes = notes;
    if (!d.pins || typeof d.pins !== 'object') d.pins = {};
    Object.keys(d.pins).forEach((k) => {
      const p = d.pins[k];
      if (!p || typeof p !== 'object') { delete d.pins[k]; return; }
      if (!p.at) p.at = '';
      p.on = !!p.on;
    });
    if (!Array.isArray(d.memo)) d.memo = [];
    Object.keys(d.review).forEach((k) => {
      const r = d.review[k];
      if (!r) { delete d.review[k]; return; }
      if (k.indexOf('::') < 0) {
        const nk = reviewKey(r.unitId || '', k);
        const prev = d.review[nk];
        if (!prev || (r.at || '') > (prev.at || '')) d.review[nk] = Object.assign({ qid: k }, r);
        delete d.review[k];
      } else if (!r.qid) {
        r.qid = k.split('::').pop();
      }
    });
    d.ielts = normIelts(d.ielts);
    return d;
  }
  function reviewUpsert(unitId, qid, correct) {
    if (!state.data.review) state.data.review = {};
    const key = reviewKey(unitId, qid);
    const r = state.data.review[key] || { unitId, qid, box: 1, due: todayStr(), at: null };
    r.unitId = unitId; r.qid = qid;
    r.box = correct ? Math.min(5, (r.box || 1) + 1) : 1;
    r.due = addDays(todayStr(), LEITNER_DAYS[r.box - 1]);
    r.at = nowISO();
    state.data.review[key] = r;
    return r;
  }
  function dueReviewList() {
    const t = todayStr();
    const out = [];
    Object.keys(state.data.review || {}).forEach((key) => {
      const r = state.data.review[key];
      if (!r || r.due > t) return;
      const qid = r.qid || key.split('::').pop();
      const entry = unitEntry(r.unitId);
      const meta = entry && window.STUDY_UNITS[entry.unit.id];
      const q = meta && (meta.quiz || []).find((x) => x.id === qid);
      if (entry && q) out.push({ q, entry, r, qid, key });
    });
    return out.sort((a, b) => (a.r.due < b.r.due ? -1 : 1));
  }

  /* ── 트리 · 레일 ────────────────────────────────────── */
  function renderTree() {
    const tree = $('#tree');
    const activeSubject = state.unitId && window.STUDY.index[state.unitId] ? window.STUDY.index[state.unitId].subject.id : null;
    tree.innerHTML = window.STUDY.subjects.map((s) => {
      const st = subjectStat(s.id);
      const open = s.id === activeSubject;
      const pin = isPinned('subject', s.id);
      return `<button type="button" class="tree-subj ${open ? 'on' : ''}" data-subject="${s.id}">
          <span class="ico">${s.icon}</span><span class="nm">${esc(s.name)}</span>
          <span class="pin-star sm ${pin ? 'on' : ''}" data-pin-sub="${s.id}" role="button" tabindex="0" aria-pressed="${pin ? 'true' : 'false'}" title="${pin ? '우선순위 해제' : '우선순위로 고정'}">${pin ? '★' : '☆'}</span>
          <span class="cnt">${st.ready ? st.done + '/' + st.ready : st.all}</span>
        </button>
        <div class="tree-units ${open ? 'open' : ''}" data-units="${s.id}">
          ${s.groups.map((g) => `<div class="tree-group">${esc(g.name)}</div>` +
            g.units.map((u) => {
              const p = prog(u.id);
              const on = state.unitId === u.id;
              return `<button type="button" class="tree-unit ${u.ready ? '' : 'planned'} ${on ? 'on' : ''}" data-unit="${u.id}">
                  <span class="st">${u.ready ? (p.done ? '<span class="done">●</span>' : '○') : '·'}</span>
                  <span>${esc(u.title)}</span>
                </button>`;
            }).join('')).join('')}
        </div>`;
    }).join('');
    renderPins();
    syncTreeFold();
  }

  // 사이드바 전체 트리는 기본 접힘 — 홈의 3개 분야·1단원으로 시작하고, 필요할 때만 펼친다.
  function syncTreeFold() {
    const tree = $('#tree'), btn = $('#btn-tree');
    if (!tree || !btn || !window.STUDY) return;
    tree.hidden = !state.treeOpen;
    btn.setAttribute('aria-expanded', state.treeOpen ? 'true' : 'false');
    btn.innerHTML = (state.treeOpen ? '▾ ' : '▸ ') + '전체 커리큘럼 · ' + window.STUDY.subjects.length + '개 분야 <span>' + window.STUDY.total + '단원</span>';
  }

  function renderOverall() {
    const st = overallStat();
    $('#overall').innerHTML = `
      <div class="overall-top"><span>열린 단원 진도</span><b>${st.done} / ${st.ready}</b></div>
      <div class="bar"><i style="width:${st.pct}%"></i></div>
      <div class="overall-top" style="margin-top:9px"><span>전체 로드맵</span><span>${st.total}단원</span></div>`;
    $('#ready-count').textContent = st.ready;
    $('#unit-count').textContent = st.total;
  }

  /* ── ⭐ 우선순위(핀) ──────────────────────────────── */
  function pinKey(kind, id) { return (kind === 'subject' ? 's:' : 'u:') + id; }
  function isPinned(kind, id) {
    const p = (state.data.pins || {})[pinKey(kind, id)];
    return !!(p && p.on);
  }
  function pinnedList(kind) {
    const pins = state.data.pins || {};
    const pre = kind === 'subject' ? 's:' : 'u:';
    return Object.keys(pins)
      .filter((k) => k.indexOf(pre) === 0 && pins[k] && pins[k].on)
      .map((k) => ({ id: k.slice(2), at: pins[k].at || '' }))
      .sort((a, b) => (a.at < b.at ? 1 : -1));
  }
  function togglePin(kind, id) {
    state.data.pins = state.data.pins || {};
    const k = pinKey(kind, id);
    const was = isPinned(kind, id);
    state.data.pins[k] = { at: nowISO(), on: !was };
    commit();
    syncStars();
    renderPins();
    if (isHomeRoute()) $('#main').innerHTML = renderHome();
    toast(was ? '⭐ 우선순위에서 뺐어요' : '⭐ 맨 위에 고정했어요 — 홈 최상단에도 뜹니다');
  }
  function paintStar(el, on) {
    el.classList.toggle('on', on);
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
    el.title = on ? '우선순위 해제' : '우선순위로 고정';
    if (el.classList.contains('pin-big')) el.textContent = on ? '★ 우선순위 해제' : '☆ 우선순위 고정';
    else el.textContent = on ? '★' : '☆';
  }
  function syncStars() {
    $$('[data-pin-unit]').forEach((el) => paintStar(el, isPinned('unit', el.dataset.pinUnit)));
    $$('[data-pin-sub]').forEach((el) => paintStar(el, isPinned('subject', el.dataset.pinSub)));
  }
  function renderPins() {
    const el = $('#pins');
    if (!el) return;
    const units = pinnedList('unit').map((p) => unitEntry(p.id)).filter(Boolean);
    const subs = pinnedList('subject').map((p) => window.STUDY.subjects.find((s) => s.id === p.id)).filter(Boolean);
    const n = units.length + subs.length;
    const head = `<div class="pins-head"><span>⭐ 내 우선순위</span>${n ? `<span class="pins-n">${n}</span>` : ''}</div>`;
    if (!n) {
      el.innerHTML = head + `<p class="pins-empty">분야·단원 옆 <b>☆</b>를 누르면 여기 맨 위에 고정되고, 홈 최상단에도 뜹니다.</p>`;
      return;
    }
    el.innerHTML = head + `<div class="pins-list">` +
      units.map((e) => {
        const p = prog(e.unit.id);
        const tot = unitTotal(e.unit.id);
        const bd = p.done ? '✓' : (tot && p.best ? `${p.best}/${tot}` : '');
        return `<button type="button" class="pin-item ${state.unitId === e.unit.id ? 'on' : ''}" data-unit="${e.unit.id}" title="${esc(e.unit.title)}">
            <span class="pi-ico">${e.subject.icon}</span><span class="pi-nm">${esc(e.unit.title)}</span>${bd ? `<span class="pi-bd">${bd}</span>` : ''}
          </button>`;
      }).join('') +
      subs.map((s) => `<button type="button" class="pin-item subj" data-subject="${s.id}" title="${esc(s.name)} 분야">
            <span class="pi-ico">${s.icon}</span><span class="pi-nm">${esc(s.name)}</span><span class="pi-bd subj">분야</span>
          </button>`).join('') +
      `</div>`;
  }

  function applyRailWidth() {
    const layout = document.querySelector('.layout');
    if (!layout) return;
    layout.classList.toggle('rail-wide', state.railTab === 'memo');
  }

  function setRailTab(tab) {
    state.railTab = tab;
    if (tab === 'req') {
      state.data.read.memo = nowISO();
      saveLocal(); push();
    }
    renderRail();
    applyRailWidth();
  }

  function renderRail() {
    const rail = $('#rail');
    const unread = (state.data.memo || []).some((m) => m.who === 'clpi' && (!state.data.read.memo || m.at > state.data.read.memo));
    const wcount = wrongFor().length;
    const notes = state.data.notes || {};
    const noteCount = Object.keys(notes).filter((k) => String((notes[k] || {}).text || '').trim()).length;
    rail.innerHTML = `
      <div class="rail-tabs" role="tablist">
        <button type="button" role="tab" class="${state.railTab === 'memo' ? 'on' : ''}" data-rail="memo" aria-selected="${state.railTab === 'memo' ? 'true' : 'false'}">📝 메모장${noteCount ? `<span class="rt-n">${noteCount}</span>` : ''}</button>
        <button type="button" role="tab" class="${state.railTab === 'req' ? 'on' : ''}" data-rail="req" aria-selected="${state.railTab === 'req' ? 'true' : 'false'}">🔧 앱 요청${unread ? '<span class="badge"></span>' : ''}</button>
        <button type="button" role="tab" class="${state.railTab === 'wrong' ? 'on' : ''}" data-rail="wrong" aria-selected="${state.railTab === 'wrong' ? 'true' : 'false'}">오답 <span class="rt-n">${wcount}</span></button>
        <button type="button" role="tab" class="${state.railTab === 'info' ? 'on' : ''}" data-rail="info" aria-selected="${state.railTab === 'info' ? 'true' : 'false'}">정보</button>
      </div>`;
    if (state.railTab === 'memo') rail.appendChild(notePane());
    else if (state.railTab === 'req') rail.appendChild(reqPane());
    else if (state.railTab === 'wrong') rail.appendChild(wrongPane());
    else rail.appendChild(infoPane());
    applyRailWidth();
  }

  /* ── 📝 메모장: 머리줄(📂) 트리 토글 + 풀폭 에디터 ──────
   * 평소에는 17개 분야 트리가 접혀 있어 필기 칸(textarea)이 패널 폭 전체를 쓰고,
   * 머리줄 `📂 분야 › 노트 ▾`을 누르면 트리 패널이 에디터 위로 펼쳐진다.
   * 트리에서 노트를 고르면 패널이 자동으로 닫히고 그 노트가 넓게 열린다.
   */
  function noteTreeHtml(curKey) {
    const notes = state.data.notes || {};
    const hasText = (k) => { const v = notes[k]; return !!(v && typeof v === 'object' && String(v.text || '').trim()); };
    const curInfo = noteKeyInfo(curKey);
    return window.STUDY.subjects.map((s) => {
      const subKey = noteKeyForSubject(s.id);
      const inThis = curInfo && curInfo.subject && curInfo.subject.id === s.id;
      const open = state.noteOpen[s.id] === undefined ? inThis : !!state.noteOpen[s.id];
      const ready = [];
      s.groups.forEach((g) => g.units.forEach((u) => { if (u.ready) ready.push({ g, u }); }));
      return `<div class="nt-branch ${open ? 'open' : ''}">
        <button type="button" class="nt-sub ${inThis ? 'on' : ''}" data-note-toggle="${s.id}" aria-expanded="${open ? 'true' : 'false'}">
          <span class="nt-caret">${open ? '▾' : '▸'}</span>
          <span class="nt-ico">${s.icon}</span>
          <span class="nt-nm">${esc(s.name)}</span>
          ${hasText(subKey) ? '<span class="nt-dot" title="메모 있음"></span>' : ''}
          <span class="nt-cnt">${ready.length || ''}</span>
        </button>
        ${open ? `<div class="nt-children">
          <button type="button" class="nt-node ${curKey === subKey ? 'on' : ''}" data-note="${subKey}">
            <span class="nt-bul">▤</span><span>분야 전체 노트</span>${hasText(subKey) ? '<span class="nt-dot"></span>' : ''}
          </button>
          ${ready.length ? ready.map((r) => {
            const k = noteKeyForUnit(r.u.id);
            return `<div class="nt-group">${esc(r.g.name)}</div>
              <button type="button" class="nt-node ${curKey === k ? 'on' : ''}" data-note="${k}" title="${esc(r.u.title)}">
                <span class="nt-bul">·</span><span>${esc(r.u.title)}</span>${hasText(k) ? '<span class="nt-dot"></span>' : ''}
              </button>`;
          }).join('') : '<div class="nt-none">아직 열린 단원이 없습니다</div>'}
        </div>` : ''}
      </div>`;
    }).join('');
  }

  /* 지금 보고 있는 분야: #/s/<id> 화면이거나, 단원 화면이면 그 단원의 분야 */
  function currentSubjectId() {
    const m = /^#\/s\/([^/]+)/.exec(location.hash);
    if (m) {
      const s = window.STUDY.subjects.find((x) => x.id === m[1]);
      if (s) return s.id;
    }
    const e = state.unitId ? unitEntry(state.unitId) : null;
    return e ? e.subject.id : null;
  }

  /* 머리줄: 📂 <분야 아이콘·이름> › <노트 이름> ▾ */
  function noteHeadHtml(curKey) {
    const info = noteKeyInfo(curKey);
    const ent = noteEntry(curKey);
    const hasDot = !!String(ent.text || '').trim();
    let icon = '📝', subName = '메모', title = '메모';
    if (info) {
      icon = info.subject.icon;
      subName = info.subject.name;
      title = info.kind === 'subject' ? '분야 전체 노트' : info.unit.title;
    }
    return `<button type="button" class="nh-bar ${state.noteTreeOpen ? 'open' : ''}" data-note-tree-toggle aria-expanded="${state.noteTreeOpen ? 'true' : 'false'}" title="📂 17개 분야 트리 — 눌러서 과목·단원 노트 고르기">
        <span class="nh-folder" aria-hidden="true">📂</span>
        <span class="nh-txt">
          <span class="nh-sub">${icon} ${esc(subName)}</span>
          <span class="nh-sep">›</span>
          <span class="nh-title">${esc(title)}${hasDot ? '<span class="nh-dot" title="메모 있음"></span>' : ''}</span>
        </span>
        <span class="nh-caret" aria-hidden="true">▾</span>
      </button>`;
  }

  function noteJumpHtml() {
    const ok = !!noteJumpTarget();
    const cur = !!(state.unitId && noteJumpTarget() && currentNoteKey() === noteKeyForUnit(state.unitId));
    return `<button type="button" class="np-jump ${ok ? '' : 'off'} ${cur ? 'on' : ''}" id="btn-note-now" ${ok ? '' : 'disabled'} title="${ok ? (cur ? '지금 이 단원의 메모를 쓰고 있습니다' : '지금 보고 있는 단원의 메모로 이동') : '단원을 열면 그 단원 메모로 바로 갈 수 있습니다'}"><span class="npj-pin">📍</span><span class="npj-txt">단원 메모</span></button>`;
  }

  function noteEditorHtml(curKey) {
    const info = noteKeyInfo(curKey);
    const ent = noteEntry(curKey);
    const when = ent.updatedAt ? `${fmtDay(ent.updatedAt)} ${fmtTime(ent.updatedAt)}` : '아직 없음';
    return `
      <textarea id="note-area" class="ne-area" spellcheck="false" placeholder="${info && info.kind === 'unit'
        ? '이 단원을 공부하며 든 생각 · 헷갈린 부분 · 다시 볼 것 · 예제 계산 (자동 저장)'
        : '이 분야 전체에 걸치는 메모 · 앞으로 볼 것 · 큰 그림 (자동 저장)'}">${esc(ent.text)}</textarea>
      <div class="ne-foot">
        <span class="ne-state" id="note-state"></span>
        <span class="ne-meta" id="note-meta">${ent.text.length.toLocaleString('ko-KR')}자 · 저장 ${when}</span>
      </div>
      ${info && info.kind === 'unit' ? `<div class="ne-actions">
        <a class="ne-open" href="#/u/${info.unit.id}/slides">이 단원 열기 ↗</a>
        <button type="button" class="ne-open" data-note-tone="${info.subject.id}">같은 분야 노트로</button>
      </div>` : ''}`;
  }

  function noteJumpTarget() {
    const e = state.unitId ? unitEntry(state.unitId) : null;
    return e && e.unit.ready ? e.unit.id : null;
  }

  function notePane() {
    const pane = document.createElement('div');
    pane.className = 'rail-pane note-pane';
    const curKey = currentNoteKey();
    pane.innerHTML = `
      <div class="rail-pane-head note-head" id="note-head">${noteHeadHtml(curKey)}${noteJumpHtml()}</div>
      <div class="note-body">
        <div class="note-editor" id="note-editor">${noteEditorHtml(curKey)}</div>
        <div class="note-pop" id="note-pop" ${state.noteTreeOpen ? '' : 'hidden'}>
          <div class="note-pop-head">
            <span>📂 17개 분야 · 노트 고르기</span>
            <button type="button" class="npop-x" data-note-tree-close aria-label="트리 닫기">✕</button>
          </div>
          <nav class="note-tree" id="note-tree" aria-label="17개 분야 메모 트리">${noteTreeHtml(curKey)}</nav>
        </div>
      </div>`;
    const area = $('#note-area', pane);
    if (area) {
      area.addEventListener('input', () => onNoteInput(area));
      area.addEventListener('blur', () => flushNote());
    }
    return pane;
  }

  function toggleNoteTree(force) {
    state.noteTreeOpen = force === undefined ? !state.noteTreeOpen : !!force;
    if (state.noteTreeOpen) {
      const info = noteKeyInfo(currentNoteKey());
      if (info) state.noteOpen[info.subject.id] = true;
    }
    const pop = $('#note-pop');
    if (pop) {
      pop.hidden = !state.noteTreeOpen;
      if (state.noteTreeOpen) {
        const tree = $('#note-tree');
        if (tree) tree.innerHTML = noteTreeHtml(currentNoteKey());
        const on = $('#note-tree .nt-node.on');
        if (on) setTimeout(() => { try { on.scrollIntoView({ block: 'nearest' }); } catch (e) { } }, 0);
      }
    }
    const bar = $('.nh-bar');
    if (bar) { bar.classList.toggle('open', state.noteTreeOpen); bar.setAttribute('aria-expanded', state.noteTreeOpen ? 'true' : 'false'); }
  }

  /* 입력은 즉시 데이터에 반영하고, 저장 표시·동기화만 0.4초 디바운스 */
  let noteTimer = null;
  function onNoteInput(area) {
    const key = currentNoteKey();
    setNote(key, area.value);
    const st = $('#note-state');
    if (st) { st.textContent = '저장 중…'; st.className = 'ne-state saving'; }
    const meta = $('#note-meta');
    if (meta) meta.textContent = `${area.value.length.toLocaleString('ko-KR')}자 · 저장 중`;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      noteTimer = null;
      commit();
      const s2 = $('#note-state');
      const ent = noteEntry(key);
      if (s2) { s2.textContent = '저장됨'; s2.className = 'ne-state saved'; }
      const m2 = $('#note-meta');
      if (m2) m2.textContent = `${ent.text.length.toLocaleString('ko-KR')}자 · 저장 ${fmtDay(ent.updatedAt)} ${fmtTime(ent.updatedAt)}`;
      // 머리줄의 '메모 있음' 점과 트리 점 표시만 조용히 갱신
      const head = $('#note-head');
      if (head) head.innerHTML = noteHeadHtml(currentNoteKey()) + noteJumpHtml();
      const tree = $('#note-tree');
      if (tree) tree.innerHTML = noteTreeHtml(currentNoteKey());
    }, 400);
  }
  function flushNote() {
    if (!noteTimer) return;
    clearTimeout(noteTimer);
    noteTimer = null;
    commit();
    const s2 = $('#note-state');
    if (s2) { s2.textContent = '저장됨'; s2.className = 'ne-state saved'; }
  }

  function selectNote(key) {
    flushNote();
    const info = noteKeyInfo(key);
    if (!info) return;
    state.noteKey = key;
    state.noteAuto = false;
    state.noteOpen[info.subject.id] = true;
    state.noteTreeOpen = false;       // 고르면 트리는 자동으로 닫힌다
    paintNotePane();
    const area = $('#note-area');
    if (area) { try { area.focus(); area.setSelectionRange(area.value.length, area.value.length); } catch (e) { } }
  }

  function paintNotePane() {
    const curKey = currentNoteKey();
    const head = $('#note-head');
    if (head) head.innerHTML = noteHeadHtml(curKey) + noteJumpHtml();
    const editing = !!(document.activeElement && document.activeElement.id === 'note-area');
    const editor = $('#note-editor');
    if (editor) editor.innerHTML = noteEditorHtml(curKey);
    const tree = $('#note-tree');
    if (tree) tree.innerHTML = noteTreeHtml(curKey);
    const pop = $('#note-pop');
    if (pop) pop.hidden = !state.noteTreeOpen;
    const area = $('#note-area');
    if (area) {
      area.addEventListener('input', () => onNoteInput(area));
      area.addEventListener('blur', () => flushNote());
      if (editing) { area.focus(); try { area.setSelectionRange(area.value.length, area.value.length); } catch (e) { } }
    }
  }

  /* ── 🔧 앱 요청: 클피에게 단원 추가·앱 수정을 남기는 채팅방 ── */
  function reqPane() {
    const pane = document.createElement('div');
    pane.className = 'rail-pane';
    const list = (state.data.memo || []).slice(-80);
    let lastDay = '';
    const chatHtml = list.length ? list.map((m) => {
      const day = fmtDay(m.at);
      const sep = day !== lastDay ? `<div class="chat-day">${day}</div>` : '';
      lastDay = day;
      const isMe = m.who !== 'clpi';
      const tag = !isMe ? '' : (m.tag === 'note' ? '<span class="msg-tag note">📝 공부 메모</span>' : '<span class="msg-tag req">🔧 앱 요청</span>');
      return `${sep}<div class="msg ${isMe ? 'me' : 'clpi'}">
        <span class="av">${isMe ? '나' : '클'}</span>
        <div>${tag}<div class="bubble">${linkify(esc(m.text))}</div><div class="tm">${fmtTime(m.at)}</div></div>
      </div>`;
    }).join('') : `<div class="chat-empty">아직 남긴 요청이 없습니다.<br><b>이 단원 추가해 줘</b>, <b>시각화를 이렇게 바꿔 줘</b>처럼<br>앱에 바랐던 것을 적으면 클피가 클로드에게 전달합니다.</div>`;

    const entryNow = state.unitId && window.STUDY.index[state.unitId] ? window.STUDY.index[state.unitId] : null;
    const subj = entryNow ? entryNow.subject : null;
    let roomBtn = '';
    if (subj && subj.id === 'eng') roomBtn = `<a class="mg-room" href="#/ielts">🇦🇺 제미나이 IELTS 공부방 열기 →</a>`;
    else if (subj && claudeRoom(subj.id)) roomBtn = `<a class="mg-room" href="${claudeRoom(subj.id).url}" target="_blank" rel="noopener">💬 ${esc(subj.name)} 클로드 공부방 열기 ↗</a>`;

    pane.innerHTML = `
      <div class="rail-pane-head"><span>🔧 앱 요청</span><span class="rph-sub">클피 → 클로드</span></div>
      <div class="memo-guide">
        <p class="mg-body">클피에게 <b>단원 추가·앱 수정 요청</b>을 남기는 채팅방입니다. <b>공부 필기는 <a href="#" data-rail="memo">📝 메모장</a> 탭</b>, <b>공부 질문은 클로드·제미나이 방</b>에!</p>
        ${roomBtn}
      </div>
      <div class="chat" id="chat">${chatHtml}</div>
      <form class="rail-form" id="memo-form">
        <textarea id="memo-input" placeholder="예: 이 단원 추가해 줘 / 시각화를 이렇게 바꿔 줘 / 메모장 글씨를 더 크게 (클피가 클로드에게 전달)"></textarea>
        <div class="rf-row">
          <span class="hint" id="memo-hint">🔧 앱 요청 · 클피가 클로드에게 전달</span>
          <button type="submit" class="btn btn-sm btn-primary">남기기</button>
        </div>
      </form>`;
    requestAnimationFrame(() => {
      const chat = $('#chat', pane);
      if (chat) chat.scrollTop = chat.scrollHeight;
    });
    return pane;
  }

  function linkify(s) {
    return s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  }

  /* ── ✍️ 오답: 지금 보는 단원·분야로 먼저 걸러 보여 주고, 분야를 골라 바꿀 수 있다
   * state.wrongScope: 'auto'(현재 단원/분야) | 'all'(전체) | 's:<분야id>'(그 분야만)
   */
  function wrongSubjectOf(w) {
    const e = unitEntry(w.unitId);
    return e ? e.subject.id : null;
  }
  function wrongCountIn(sid) {
    return state.data.wrong.filter((w) => wrongSubjectOf(w) === sid).length;
  }
  function wrongUnitIdNow() {
    return state.unitId && unitEntry(state.unitId) ? state.unitId : null;
  }
  function wrongSelectValue() {
    const sc = state.wrongScope || 'auto';
    if (sc.indexOf('s:') === 0) {
      const sid = sc.slice(2);
      if (window.STUDY.subjects.some((s) => s.id === sid)) return sc;
      return 'all';
    }
    if (sc === 'auto' && !wrongUnitIdNow() && !currentSubjectId()) return 'all';
    return sc === 'auto' || sc === 'all' ? sc : 'all';
  }
  function wrongFiltered() {
    const all = wrongFor();
    const sc = wrongSelectValue();
    const uid = wrongUnitIdNow();
    const sid = currentSubjectId();
    if (sc === 'auto') {
      if (uid) return all.filter((w) => w.unitId === uid);
      if (sid) return all.filter((w) => wrongSubjectOf(w) === sid);
      return all;
    }
    if (sc.indexOf('s:') === 0) {
      const s = sc.slice(2);
      return all.filter((w) => wrongSubjectOf(w) === s);
    }
    return all;
  }
  function wrongOptionsHtml() {
    const all = wrongFor();
    const cur = wrongSelectValue();
    const opts = [];
    const uid = wrongUnitIdNow();
    const sid = currentSubjectId();
    if (uid) {
      const e = unitEntry(uid);
      const n = all.filter((w) => w.unitId === uid).length;
      opts.push({ v: 'auto', label: `📍 현재 단원 · ${e.unit.title} (${n})` });
    } else if (sid) {
      const s = window.STUDY.subjects.find((x) => x.id === sid);
      opts.push({ v: 'auto', label: `📍 현재 분야 · ${s.icon} ${s.name} (${wrongCountIn(sid)})` });
    }
    opts.push({ v: 'all', label: `전체 오답 (${all.length})` });
    window.STUDY.subjects.forEach((s) => {
      opts.push({ v: 's:' + s.id, label: `${s.icon} ${s.name} (${wrongCountIn(s.id)})` });
    });
    return opts.map((o) => `<option value="${esc(o.v)}"${o.v === cur ? ' selected' : ''}>${esc(o.label)}</option>`).join('');
  }
  function wrongListHtml(items) {
    if (!items.length) {
      const any = wrongFor().length;
      return `<div class="empty-note">${any
        ? '지금 고른 범위에는 오답이 없습니다.<br>위에서 다른 분야나 <b>전체 오답</b>을 골라 보세요.'
        : '아직 오답이 없습니다.<br>문제를 틀리면 자동으로 여기에 쌓이고,<br>클피가 다음에 함께 봅니다.'}</div>`;
    }
    return `<div class="wrong-list">${items.map((w) => {
      const idx = unitEntry(w.unitId);
      const title = idx ? idx.unit.title : w.unitId;
      return `<div class="wrong-item">
        <div class="wi-top">
          <span class="wi-sub">${idx ? `${idx.subject.icon} ${esc(idx.subject.name)} · ${esc(title)}` : esc(title)}</span>
          <span style="margin-left:auto">${fmtDay(w.at)}</span>
        </div>
        <div class="wi-q">${esc(w.q)}</div>
        <div class="wi-a">내 답 <span class="wi-x">${esc(w.chosenText)}</span> · 정답 <b>${esc(w.answerText)}</b></div>
        ${idx ? `<div class="wi-acts"><button type="button" class="wi-open" data-wrong-unit="${esc(w.unitId)}">이 단원 문제 다시 풀기 →</button></div>` : ''}
      </div>`;
    }).join('')}</div>`;
  }
  function wrongBodyHtml() {
    const items = wrongFiltered();
    const total = wrongFor().length;
    const sc = wrongSelectValue();
    const filtered = sc !== 'all';
    return `<div class="wrong-filter">
        <label class="wf-lb" for="wrong-filter">분야</label>
        <select id="wrong-filter" aria-label="오답 분야 선택">${wrongOptionsHtml()}</select>
      </div>
      ${filtered ? `<div class="wrong-scope-note">전체 ${total}건 중 <b>${items.length}건</b>${sc === 'auto' ? ' · 지금 보는 화면 기준' : ''}</div>` : ''}
      ${wrongListHtml(items)}`;
  }
  function wrongPane() {
    const pane = document.createElement('div');
    pane.className = 'rail-pane';
    const items = wrongFiltered();
    const total = wrongFor().length;
    pane.innerHTML = `<div class="rail-pane-head"><span>✍️ 오답노트</span><span class="rph-sub" id="wrong-count" style="font-weight:400;color:var(--faint);font-size:10px">${items.length !== total ? `${items.length} / ${total}건` : `${total}건`}</span></div>
      <div id="wrong-body">${wrongBodyHtml()}</div>`;
    return pane;
  }
  function paintWrongPane() {
    const body = $('#wrong-body');
    if (!body) return;
    body.innerHTML = wrongBodyHtml();
    const cnt = $('#wrong-count');
    if (cnt) {
      const items = wrongFiltered();
      const total = wrongFor().length;
      cnt.textContent = items.length !== total ? `${items.length} / ${total}건` : `${total}건`;
    }
  }

  function infoPane() {
    const pane = document.createElement('div');
    pane.className = 'rail-pane';
    const meta = state.unitId ? window.STUDY_UNITS[state.unitId] : null;
    const entryNow = state.unitId ? unitEntry(state.unitId) : null;
    const unit = entryNow ? entryNow.unit : null;
    if (!meta) {
      pane.innerHTML = `<div class="rail-pane-head"><span>정보</span></div><div class="empty-note">단원을 열면 진도·참고자료가 표시됩니다.</div>`;
      return pane;
    }
    const p = prog(state.unitId);
    const score = p.total ? `${p.best} / ${p.total}` : '-';
    pane.innerHTML = `
      <div class="rail-pane-head"><span>📌 이 단원</span><span style="font-weight:400;color:var(--faint);font-size:10px">${esc(unit.level)}</span></div>
      <div class="rail-stat">
        <div class="rs-row"><span>개념 슬라이드</span><b>${(p.slides || []).length} / ${state.unitMd[state.unitId] ? state.unitMd[state.unitId].slides.length : '?'}</b></div>
        <div class="rs-row"><span>문제 최고 점수</span><b>${score}</b></div>
        <div class="rs-row"><span>완료 표시</span><b>${p.done ? '완료' : '학습 중'}</b></div>
        <div class="rs-sep"></div>
        <div class="rs-row"><span>오답</span><b>${wrongFor(state.unitId).length}건</b></div>
        <div class="rs-sep"></div>
        <div style="font-size:11px;color:var(--faint);line-height:1.6">참고자료</div>
        ${(meta.refs || []).map((r) => `<a href="${esc(r.url)}" target="_blank" rel="noopener" style="font-size:11.5px;line-height:1.5">· ${esc(r.title)}</a>`).join('')}
        ${meta.facts && meta.facts.length ? `<div class="rs-sep"></div>
        <div style="font-size:11px;color:var(--faint);line-height:1.6">제도 수치 · 확인일 ${esc((state.facts && state.facts.checked) || '-')}</div>
        ${factsUsed(meta.facts).map((x) => `<div class="fact-row"><span>${esc(x.f.label)}</span><b>${fmtNum(x.f.value)}${esc(x.f.unit || '')}</b><em>${esc(x.f.note || '')}</em>${x.f.source && x.f.source.url ? `<a href="${esc(x.f.source.url)}" target="_blank" rel="noopener">출처</a>` : ''}</div>`).join('')}
        ${meta.validUntil ? `<div class="fact-note ${meta.validUntil < todayStr() ? 'bad' : ''}">${meta.validUntil < todayStr() ? '⚠ 유효기간이 지났습니다. 새 고시를 확인하세요.' : `이 값들은 ${esc(meta.validUntil)}까지 유효합니다.`}</div>` : ''}` : ''}
      </div>
      <div class="rail-foot">진도·오답·메모는 Supabase에 저장되어 폰·노트북이 함께 동기화됩니다.</div>`;
    return pane;
  }

  /* ── 홈 ─────────────────────────────────────────────── */
  function planCandidates() {
    const items = (state.plan && state.plan.items) || [];
    const t = todayStr();
    const inRange = items.filter((it) => t >= it.from && t <= it.to);
    const future = items.filter((it) => it.from > t);
    const past = items.filter((it) => it.to < t).slice(-1);
    return inRange.concat(future, past).map((it) => it.unitId).filter((id) => id && unitEntry(id));
  }
  function recommendEntry() {
    let cand = planCandidates();
    // 계획에 없으면 아직 안 끝난 열린 단원 순서대로
    if (!cand.length) {
      cand = [];
      window.STUDY.subjects.forEach((s) => s.groups.forEach((g) => g.units.forEach((u) => {
        if (u.ready && !prog(u.id).done) cand.push(u.id);
      })));
    }
    const deferred = state.data.deferred || {};
    const t = todayStr();
    const fresh = cand.filter((id) => {
      const d = deferred[id];
      return !d || daysBetween(d, t) > 7;
    });
    const list = fresh.length ? fresh : cand;
    if (!list.length) return null;
    const idx = (state.recIndex || 0) % list.length;
    const entry = unitEntry(list[idx]);
    const item = ((state.plan && state.plan.items) || []).find((it) => it.unitId === list[idx]) || null;
    return { entry, item };
  }

  /* ── 홈: 내 공부 흐름 4단계 ────────────────────── */
  function flowGuide() {
    // 기본은 접힘 — 홈에서 '오늘 이어서 할 1개'가 먼저 보이게. 사용자가 펼친 적이 있으면 그 선택을 따른다.
    let closed = true;
    try {
      const pref = localStorage.getItem('study-guide');
      if (pref === 'open') closed = false;
    } catch (e) { }
    return `<section class="flow-guide ${closed ? 'closed' : ''}" id="flow-guide">
      <button type="button" class="fg-head" data-guide="toggle" aria-expanded="${closed ? 'false' : 'true'}">
        <span class="fg-title">📖 내 공부 흐름 — 이 앱은 이렇게 씁니다</span>
        <span class="fg-tog">${closed ? '4단계 보기 ▸' : '접기 ▴'}</span>
      </button>
      <ol class="fg-steps">
        <li><span class="fg-no">①</span><div><b>⭐ 우선순위 단원 열기</b><small>왼쪽 <b>내 우선순위</b>·홈 맨 위에서 바로</small></div></li>
        <li><span class="fg-no">②</span><div><b>💬 막히면 AI 선생님 방에서 바로 질문</b><small>영어 = 제미나이 3곳 · 전공·코딩 = 클로드 16곳</small></div></li>
        <li><span class="fg-no">③</span><div><b>📝 오른쪽 메모장에 필기</b><small>머리줄 📂를 누르면 17개 분야·단원 트리가 펼쳐지고, 고르면 바로 닫혀 필기 칸이 넓게 열립니다</small></div></li>
        <li><span class="fg-no">④</span><div><b>🌙 매일 밤 11:30 자동 정리</b><small>메모장 필기는 옵시디언으로, 🔧 앱 요청은 클로드에게</small></div></li>
      </ol>
    </section>`;
  }

  /* ── 홈: ⭐ 지금 집중할 공부 ─────────────────────── */
  function focusCard() {
    const units = pinnedList('unit').map((p) => unitEntry(p.id)).filter(Boolean).slice(0, 8);
    const subs = pinnedList('subject').map((p) => window.STUDY.subjects.find((s) => s.id === p.id)).filter(Boolean);
    const head = `<div class="fc-head"><span class="fc-label">⭐ 지금 집중할 공부</span><span class="fc-sub">별표한 순서대로 — 누르면 바로 열립니다</span></div>`;
    // 고정한 게 없으면 카드를 띄우지 않는다 — 홈은 '오늘 이어서 1개'부터 시작(중복 추천 방지).
    if (!units.length && !subs.length) return '';
    return `<section class="focus-card">
      ${head}
      <div class="fc-list">
        ${units.map((e) => {
          const p = prog(e.unit.id);
          const tot = unitTotal(e.unit.id);
          const bd = p.done ? '✓ 완료' : (tot ? `${p.best || 0}/${tot}` : (e.unit.ready ? '열기 →' : '예정'));
          return `<a class="fc-item" href="#/u/${e.unit.id}/slides">
            <span class="fc-ico">${e.subject.icon}</span>
            <span class="fc-body"><b>${esc(e.unit.title)}</b><small>${esc(e.subject.name)} · ${esc(e.group.name)} · ${esc(e.unit.level)}</small></span>
            <span class="fc-bd ${p.done ? 'done' : ''}">${bd}</span>
            <span class="pin-star ${isPinned('unit', e.unit.id) ? 'on' : ''}" data-pin-unit="${e.unit.id}" role="button" tabindex="0" aria-pressed="true" title="우선순위 해제">★</span>
          </a>`;
        }).join('')}
      </div>
      ${subs.length ? `<div class="fc-subs"><span class="fc-subs-lb">고정한 분야</span>${subs.map((s) => `<a class="fc-sub" href="#/s/${s.id}">${s.icon} ${esc(s.name)}<span class="pin-star sm on" data-pin-sub="${s.id}" role="button" tabindex="0" aria-pressed="true" title="우선순위 해제">★</span></a>`).join('')}</div>` : ''}
    </section>`;
  }

  /* ── 홈 (2026-12-06 v23): 오늘 이어서 1개 + 콘텐츠 있는 분야 3개 + 나머지 접힘 ── */
  function readySubjects() {
    return window.STUDY.subjects.map((s) => {
      const units = [];
      s.groups.forEach((g) => g.units.forEach((u) => { if (u.ready) units.push({ u, g }); }));
      return { s, units, st: subjectStat(s.id) };
    }).filter((x) => x.units.length);
  }
  function planWhen(item) {
    if (!item) return '';
    const t = todayStr();
    const f = String(item.from || '').slice(5).replace('-', '/');
    const to = String(item.to || '').slice(5).replace('-', '/');
    if (t < item.from) return `${f} 시작 · ${f}~${to}`;
    if (t > item.to) return `${f}~${to} 지난 주`;
    return `이번 주 ${f}~${to}`;
  }
  function startCardHTML() {
    // recommendEntry = 6주 계획의 이번/다음 항목부터. '다른 단원·나중에' 버튼도 그대로 동작한다.
    const rec = recommendEntry();
    if (!rec || !rec.entry) return '';
    const e = rec.entry, u = e.unit;
    const p = prog(u.id);
    const tot = unitTotal(u.id);
    const ready = !!u.ready;
    const lastTab = state.data.last && state.data.last.unitId === u.id ? state.data.last.tab : 'slides';
    const bd = p.done ? '✓ 완료' : (tot ? `${p.best || 0}/${tot} 문제` : (ready ? '아직 시작 전' : '예정'));
    const t = todayStr();
    const when = !rec.item ? '' : (t < rec.item.from ? '다음에 이어서 할 단원' : '오늘 이어서 할 단원');
    return `<section class="start-card ${ready ? '' : 'planned'}">
      <div class="sc-eyebrow"><span class="sc-badge">6주 계획</span><span>${esc(planWhen(rec.item))}</span></div>
      <h1>${when} <span class="sc-one">1개</span></h1>
      <div class="sc-unit">
        <span class="sc-uico">${e.subject.icon}</span>
        <div class="sc-ubody">
          <b>${esc(u.title)}</b>
          <small>${esc(e.subject.name)} · ${esc(e.group.name)} · ${esc(u.level)}${u.mins ? ` · 약 ${u.mins}분` : ''}</small>
        </div>
        <span class="sc-bd ${p.done ? 'done' : ''}">${bd}</span>
      </div>
      <div class="sc-actions">
        <a class="btn btn-primary" href="#/u/${u.id}/${lastTab || 'slides'}">${ready ? '이어서 열기 →' : '개설 요청'}</a>
        <button type="button" class="btn" data-rec="next">다른 단원 보기</button>
        <button type="button" class="btn" data-rec="later">나중에</button>
      </div>
      <p class="sc-hint">${esc(rec.item ? rec.item.label : '')}${rec.item && rec.item.weekend ? ` · 주말: ${esc(rec.item.weekend)}` : ''}</p>
    </section>`;
  }
  function readySubjectCards() {
    const list = readySubjects();
    if (!list.length) return '';
    return `<div class="sec-title"><h2>지금 열려 있는 ${list.length}개 분야</h2><span>콘텐츠가 있는 곳부터 — 나머지는 아래 '전체 커리큘럼'에</span></div>
      <div class="ready-grid">
      ${list.map(({ s, units, st }) => `<a class="ready-subject" href="#/s/${s.id}" style="--sub:${s.color}">
        <span class="rs-head"><span class="rs-ico">${s.icon}</span><span class="rs-name">${esc(s.name)}</span><span class="tag-ready">준비됨 ${units.length}</span></span>
        <span class="rs-units">${units.map(({ u }) => esc(u.title)).join(' · ')}</span>
        <span class="rs-foot"><span class="bar sub"><i style="width:${st.pct}%;--sub:${s.color}"></i></span><em>${st.done}/${st.ready} 완료</em></span>
      </a>`).join('')}
      </div>`;
  }
  function curriculumFold() {
    const st = overallStat();
    const open = !!state.curriculumOpen;
    return `<section class="curriculum-fold">
      <button type="button" class="cf-head" data-curriculum-toggle aria-expanded="${open ? 'true' : 'false'}" aria-controls="curriculum-body">
        <span><b>전체 커리큘럼 보기</b><small>17개 분야 · ${st.total}단원 — 지금은 접어 둡니다</small></span>
        <em>${open ? '접기 ▴' : '펼치기 ▾'}</em>
      </button>
      <div class="cf-body" id="curriculum-body" ${open ? '' : 'hidden'}>
        <p class="cf-hint">분야를 고르면 단원 목록이 열립니다. 콘텐츠가 없는 단원은 '예정'으로 표시되고, 단원 화면에서 개설을 요청할 수 있어요.</p>
        <div class="subjects">
          ${window.STUDY.subjects.map((s) => {
            const ss = subjectStat(s.id);
            const pin = isPinned('subject', s.id);
            return `<button type="button" class="subject-card" data-subject="${s.id}" style="--sub:${s.color}">
              <div class="sc-head"><span class="sc-ico">${s.icon}</span><span class="sc-name">${esc(s.name)}</span>
                <span class="pin-star sm ${pin ? 'on' : ''}" data-pin-sub="${s.id}" role="button" tabindex="0" aria-pressed="${pin ? 'true' : 'false'}" title="${pin ? '우선순위 해제' : '우선순위로 고정'}">${pin ? '★' : '☆'}</span></div>
              <div class="sc-desc">${esc(s.desc)}</div>
              <div class="bar sub"><i style="width:${ss.pct}%;--sub:${s.color}"></i></div>
              <div class="sc-foot"><span>${ss.all}단원 · 열림 ${ss.ready}</span>${ss.ready ? `<span class="tag-ready">${ss.done}/${ss.ready} 완료</span>` : '<span class="tag soon">준비 중</span>'}</div>
            </button>`;
          }).join('')}
        </div>
      </div>
    </section>`;
  }
  function renderHome() {
    const st = overallStat();
    const hour = new Date().getHours();
    const greet = hour < 5 ? '새벽 공부' : hour < 12 ? '아침 공부' : hour < 18 ? '오후 공부' : '저녁 공부';
    const recentWrong = wrongFor().slice(0, 3);
    const due = dueReviewList();

    return `
      ${flowGuide()}
      ${focusCard()}
      <div class="home-lead"><span class="hero-eyebrow">${greet} · ${todayStr()}</span><span>열린 ${st.ready}단원 · 완료 ${st.done} · 오답 ${wrongFor().length}</span></div>
      ${startCardHTML()}
      ${readySubjectCards()}

      <div class="home-quick">
        <a class="quick-row ${due.length ? 'has-due' : ''}" href="#/review">
          <span class="qr-ico">🔁</span>
          <span class="qr-body"><b>오늘의 복습 ${due.length ? due.length + '문항' : '없음'}</b><small>${due.length ? 'Leitner 1·3·7·16·35일 · 가장 오래된 것부터' : '틀린 문제가 생기면 자동으로 여기 쌓입니다'}</small></span>
          <span class="qr-go">${due.length ? '시작 →' : '규칙 →'}</span>
        </a>
      </div>

      ${aiRoomsCard()}
      ${curriculumFold()}

      ${recentWrong.length ? `<div class="sec-title"><h2>최근 오답</h2><span>틀린 문제는 자동으로 복습 카드가 됩니다</span></div>
      <div class="card pad">
        ${recentWrong.map((w) => `<div style="padding:6px 0;border-bottom:1px solid var(--line);font-size:12.5px;color:var(--ink-2)"><b style="color:var(--muted);font-weight:600">${esc(unitEntry(w.unitId) ? unitEntry(w.unitId).unit.title : '')}</b> — ${esc(w.q)}</div>`).join('')}
      </div>` : ''}`;
  }

  /* ── 복습 페이지 (Leitner) ──────────────────────────── */
  function renderReviewPage() {
    const due = dueReviewList();
    const all = Object.keys(state.data.review || {}).length;
    $('#main').innerHTML = `
      <section class="review-hero">
        <div class="hero-eyebrow">오늘의 복습 · ${todayStr()}</div>
        <h1>${due.length ? `오늘 볼 문항 ${due.length}개` : '오늘 볼 복습이 없습니다'}</h1>
        <p>틀린 문항은 <b>박스1(1일)</b>에서 시작해 맞히면 <b>3·7·16·35일</b>로 간격이 늘어납니다. 틀리면 다시 박스1로 돌아갑니다. 카드 ${all}장이 대기 중입니다.</p>
        <div class="review-legend">${LEITNER_DAYS.map((d, i) => `<span class="rl-box">박스${i + 1}<b>${d}일</b></span>`).join('')}</div>
      </section>
      <div id="review-list"></div>`;
    const list = $('#review-list');
    if (!due.length) {
      list.innerHTML = `<div class="card pad">복습할 문항이 없습니다. 문제를 틀리면 자동으로 카드가 생깁니다.<br><a href="#/">홈으로</a></div>`;
      state.unitId = null;
      renderTree(); renderOverall(); renderRail();
      return;
    }
    due.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'q-card review-card';
      list.appendChild(card);
      const meta = window.STUDY_UNITS[item.entry.unit.id] || {};
      const qi = (meta.quiz || []).findIndex((x) => x.id === item.qid);
      renderQuestion(card, item.entry.unit.id, item.q, {
        mode: 'review',
        label: `${item.entry.subject.icon} ${item.entry.unit.title} · Q${qi + 1} · 박스${item.r.box}`
      });
    });
    state.unitId = null;
    renderTree(); renderOverall(); renderRail();
  }

  /* ── 과목 페이지 ─────────────────────────────────────── */
  function renderSubject(subjectId) {
    const s = window.STUDY.subjects.find((x) => x.id === subjectId);
    if (!s) return renderHome();
    const ss = subjectStat(s.id);
    const pin = isPinned('subject', s.id);
    const isEng = s.id === 'eng';
    return `
      <section class="subj-hero" style="--sub:${s.color}">
        <div class="sh-top"><span class="sh-ico">${s.icon}</span><h1>${esc(s.name)}</h1>
          <button type="button" class="btn btn-sm pin-big ${pin ? 'on' : ''}" data-pin-sub="${s.id}" aria-pressed="${pin ? 'true' : 'false'}">${pin ? '★ 우선순위 해제' : '☆ 우선순위 고정'}</button>
        </div>
        <p>${esc(s.desc)}</p>
        ${isEng ? englishRoomsBlock() : (claudeRoom(s.id) ? `<a class="btn btn-primary subj-claude" href="${claudeRoom(s.id).url}" target="_blank" rel="noopener">💬 ${esc(s.name)} 클로드 공부방에서 질문하기 ↗</a>` : '')}
        <div style="display:flex;align-items:center;gap:12px;margin-top:14px">
          <div class="bar" style="flex:1;--sub:${s.color}"><i style="width:${ss.pct}%;background:${s.color}"></i></div>
          <span style="font-size:11.5px;color:var(--muted);white-space:nowrap">${ss.all}단원 · 완료 ${ss.done}/${ss.ready}</span>
        </div>
      </section>
      <div class="subj-groups">
        ${s.groups.map((g) => `
          <div>
            <h3 class="group-title">${esc(g.name)}</h3>
            <div class="unit-rows">
              ${g.units.map((u) => {
                const p = prog(u.id);
                const up = isPinned('unit', u.id);
                return `<button type="button" class="unit-row ${u.ready ? '' : 'planned'}" data-unit="${u.id}" style="--sub:${s.color}">
                  <div class="ur-main">
                    <div class="ur-title">${esc(u.title)} <span class="tag lv-${esc(u.level)}">${esc(u.level)}</span>
                      ${u.ready ? '<span class="tag ready">열림</span>' : '<span class="tag soon">예정</span>'}</div>
                    <div class="ur-desc">${esc(u.desc)}</div>
                  </div>
                  <div class="ur-right">
                    <span class="pin-star ${up ? 'on' : ''}" data-pin-unit="${u.id}" role="button" tabindex="0" aria-pressed="${up ? 'true' : 'false'}" title="${up ? '우선순위 해제' : '우선순위로 고정'}">${up ? '★' : '☆'}</span>
                    ${u.ready ? `<div class="ring" style="--p:${p.done || (p.best && unitTotal(u.id) ? Math.round(p.best / unitTotal(u.id) * 100) : 0)}"><span>${p.done ? '✓' : (p.best || 0) + '/' + unitTotal(u.id)}</span></div>` : ''}
                    <span style="color:var(--faint)">›</span>
                  </div>
                </button>`;
              }).join('')}
            </div>
          </div>`).join('')}
      </div>`;
  }

  /* ── 단원 페이지 ─────────────────────────────────────── */
  async function ensureMd(unitId) {
    if (state.unitMd[unitId]) return state.unitMd[unitId];
    try {
      const res = await fetch(`content/units/${unitId}.md`, { cache: 'no-cache' });
      if (!res.ok) throw new Error('md ' + res.status);
      const text = await res.text();
      state.unitMd[unitId] = parseUnitMd(text);
    } catch (e) {
      state.unitMd[unitId] = { slides: [], code: [], error: true };
    }
    return state.unitMd[unitId];
  }

  function cleanupViz() {
    state.vizCleanup.forEach((fn) => { try { fn(); } catch (e) { } });
    state.vizCleanup = [];
  }

  function quizRoomBtn(unitId) {
    const e = unitEntry(unitId);
    if (!e) return '';
    if (e.subject.id === 'eng') return `<a class="btn btn-sm btn-primary" href="#/ielts">💬 제미나이 IELTS 방에서 오답 질문 →</a>`;
    const r = claudeRoom(e.subject.id);
    if (!r) return '';
    return `<a class="btn btn-sm btn-primary" href="${r.url}" target="_blank" rel="noopener">💬 클로드 공부방에서 오답 질문 ↗</a>`;
  }

  function unitRoomBtns(subject) {
    if (subject.id === 'eng') {
      return `<span class="uh-rooms"><span class="uh-rooms-lb">💬 제미나이 IELTS 공부방</span>${ielRoomLinks('all', true)}<a class="btn btn-sm btn-primary" href="#/ielts">🇦🇺 IELTS 탭 →</a></span>`;
    }
    const r = claudeRoom(subject.id);
    if (!r) return '';
    return `<a class="btn btn-sm btn-primary" id="btn-claude-room" href="${r.url}" target="_blank" rel="noopener">💬 ${esc(subject.name)} 클로드 공부방에서 바로 질문 ↗</a>`;
  }

  async function renderUnit(unitId, tab) {
    const entry = unitEntry(unitId);
    if (!entry) return renderHome();
    const unit = entry.unit;
    if (state.unitId !== unitId) { state.unitId = unitId; if (state.noteAuto) state.noteKey = null; }
    state.tab = tab || 'slides';
    cleanupViz();

    if (!unit.ready) {
      const s = entry.subject;
      $('#main').innerHTML = `
        <div class="crumb" style="margin-bottom:12px"><a href="#/s/${s.id}">${s.icon} ${esc(s.name)}</a> · ${esc(entry.group.name)}</div>
        <div class="soon-card">
          <div class="soon-ico">${s.icon}</div>
          <div style="display:flex;gap:6px;justify-content:center;margin-top:8px"><span class="tag lv-${esc(unit.level)}">${esc(unit.level)}</span><span class="tag soon">예정 단원</span></div>
          <h2>${esc(unit.title)}</h2>
          <p>${esc(unit.desc)}</p>
          <div class="soon-actions">
            ${s.id === 'eng' ? englishRoomsBlock(true) : (claudeRoom(s.id) ? `<a class="btn btn-primary" href="${claudeRoom(s.id).url}" target="_blank" rel="noopener">💬 ${esc(s.name)} 클로드 공부방에서 먼저 물어보기 ↗</a>` : '')}
            <button type="button" class="btn pin-big" data-pin-unit="${unit.id}">${isPinned('unit', unit.id) ? '★ 우선순위 해제' : '☆ 우선순위 고정'}</button>
            <button type="button" class="btn" id="btn-request">🔧 이 단원 개설 요청 남기기 (클피에게)</button>
          </div>
        </div>`;
      $('#btn-request').addEventListener('click', () => {
        requestUnit(entry, unit);
      });
      renderRail();
      return;
    }

    const md = await ensureMd(unitId);
    const meta = window.STUDY_UNITS[unitId] || {};
    const p = prog(unitId);

    if (state.slide >= md.slides.length) state.slide = 0;
    if (!p.slides) p.slides = [];

    $('#main').innerHTML = `
      <div class="unit-head">
        <div class="uh-meta">
          <a href="#/s/${entry.subject.id}" class="tag" style="background:var(--bg-soft);color:var(--muted)">${entry.subject.icon} ${esc(entry.subject.name)}</a>
          <span class="tag lv-${esc(unit.level)}">${esc(unit.level)}</span>
          <span class="tag soon">${esc(entry.group.name)}</span>
          ${unit.mins ? `<span class="tag">약 ${unit.mins}분</span>` : ''}
          ${meta.validUntil ? `<span class="tag ${meta.validUntil < todayStr() ? 'tag-warn' : ''}" title="제도 수치 유효기간">수치 유효 ~${esc(meta.validUntil)}</span>` : ''}
          ${p.done ? '<span class="tag ready">완료</span>' : ''}
        </div>
        <h1>${esc(unit.title)}</h1>
        <p class="uh-sub">${esc(unit.desc)}</p>
        <div class="uh-foot">
          ${unitRoomBtns(entry.subject)}
          <button type="button" class="btn btn-sm pin-big ${isPinned('unit', unitId) ? 'on' : ''}" data-pin-unit="${unitId}" aria-pressed="${isPinned('unit', unitId) ? 'true' : 'false'}">${isPinned('unit', unitId) ? '★ 우선순위 해제' : '☆ 우선순위 고정'}</button>
          <button type="button" class="btn btn-sm" id="btn-export">⬇️ 옵시디언(.md) 내보내기</button>
          <button type="button" class="btn btn-sm" id="btn-done">${p.done ? '↩︎ 완료 취소' : '✅ 학습 완료 표시'}</button>
          <span class="uh-progress" id="uh-progress"></span>
        </div>
        ${meta.objectives ? `<div class="objectives"><h4>이 단원을 끝내면</h4><ul>${meta.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div>` : ''}
      </div>

      <div class="tabs" role="tablist">
        ${[
          ['slides', '📖 개념'],
          ['viz', '🎛️ 시각화'],
          ['quiz', '✍️ 문제'],
          ['code', '⌨️ 코딩']
        ].map(([k, label]) => `<button type="button" class="tab ${state.tab === k ? 'on' : ''}" data-tab="${k}">${label}${k === 'quiz' && p.total ? ` <span style="color:var(--faint);font-weight:600">${p.best}/${p.total}</span>` : ''}</button>`).join('')}
      </div>
      <div id="tab-body"></div>`;

    const setProgressLine = () => {
      const el = $('#uh-progress');
      if (!el) return;
      const total = md.slides.length;
      el.textContent = `개념 ${p.slides.length}/${total} · 문제 ${p.best}/${unitTotal(unitId)}`;
    };
    setProgressLine();

    $('#btn-export').addEventListener('click', () => exportUnit(unit, entry, md));
    $('#btn-done').addEventListener('click', () => {
      const pp = progW(unitId);
      pp.done = !pp.done;
      pp.at = nowISO();
      commit();
      renderUnit(unitId, state.tab);
      toast(pp.done ? '완료로 표시했어요' : '완료 표시를 취소했어요');
    });

    $$('.tab', $('#main')).forEach((b) => b.addEventListener('click', () => {
      location.hash = `#/u/${unitId}/${b.dataset.tab}`;
    }));

    // 현재 탭 내용
    const body = $('#tab-body');
    if (state.tab === 'slides') renderSlides(body, md, p, unitId);
    else if (state.tab === 'viz') renderViz(body, meta, unit);
    else if (state.tab === 'quiz') renderQuiz(body, unitId, unit, meta);
    else renderCode(body, md, unitId, unit);

    state.data.last = { unitId, tab: state.tab, at: nowISO() };
    saveLocal();
    renderTree(); renderOverall(); renderRail();
  }

  function renderSlides(body, md, p, unitId) {
    if (!md.slides.length) {
      body.innerHTML = `<div class="card pad">슬라이드를 불러오지 못했습니다. 새로고침해 주세요.</div>`;
      return;
    }
    const pw = progW(unitId);
    const idx = Math.min(state.slide, md.slides.length - 1);
    state.slide = idx;
    const s = md.slides[idx];
    const read = pw.slides || [];
    if (!read.includes(idx)) { read.push(idx); pw.slides = read; pw.at = nowISO(); saveLocal(); push(); }

    body.innerHTML = `
      <div class="slide-card">
        <div class="slide-top">
          <span class="st-no">${String(idx + 1).padStart(2, '0')}</span>
          <span class="st-title">${esc(s.title)}</span>
          <div class="slide-dots">
            ${md.slides.map((_, i) => `<button type="button" class="${i === idx ? 'on' : (read.includes(i) ? 'read' : '')}" data-slide="${i}" aria-label="${i + 1}번 슬라이드"></button>`).join('')}
          </div>
        </div>
        <div class="slide-body prose enter">${substFacts(s.html)}</div>
        <div class="slide-foot">
          <button type="button" class="btn btn-sm" id="slide-prev" ${idx === 0 ? 'disabled' : ''}>← 이전</button>
          <span class="sf-mid">${idx + 1} / ${md.slides.length}</span>
          <button type="button" class="btn btn-sm btn-primary" id="slide-next">${idx === md.slides.length - 1 ? '문제 풀기 →' : '다음 →'}</button>
        </div>
      </div>`;

    renderMath($('.slide-body', body));

    $('#slide-prev').addEventListener('click', () => { if (state.slide > 0) { state.slide--; renderUnit(unitId, 'slides'); } });
    $('#slide-next').addEventListener('click', () => {
      if (state.slide < md.slides.length - 1) { state.slide++; renderUnit(unitId, 'slides'); }
      else location.hash = `#/u/${unitId}/quiz`;
    });
    $$('.slide-dots button', body).forEach((b) => b.addEventListener('click', () => {
      state.slide = +b.dataset.slide; renderUnit(unitId, 'slides');
    }));
    $$('[data-copy-code]', body).forEach((b) => b.addEventListener('click', () => {
      const pre = b.closest('.code-wrap').querySelector('code');
      copyText(pre.textContent, '코드를 복사했어요');
    }));

    // 모바일 스와이프 (표·코드는 가로 스크롤이므로 제외)
    const card = $('.slide-card', body);
    let tx = 0, ty = 0, tracking = false;
    card.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      if (e.target.closest('.table-wrap, .code-wrap, pre, input, textarea')) { tracking = false; return; }
      tx = e.touches[0].clientX; ty = e.touches[0].clientY; tracking = true;
    }, { passive: true });
    card.addEventListener('touchend', (e) => {
      if (!tracking) return;
      tracking = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - tx, dy = t.clientY - ty;
      if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      if (dx < 0) { const n = $('#slide-next'); if (n) n.click(); }
      else { const p = $('#slide-prev'); if (p && !p.disabled) p.click(); }
    }, { passive: true });
  }

  function renderViz(body, meta, unit) {
    if (!meta.viz || !meta.viz.length) {
      body.innerHTML = `<div class="card pad">이 단원에는 아직 시각화가 없습니다.</div>`;
      return;
    }
    body.innerHTML = '';
    meta.viz.forEach((v) => {
      const card = document.createElement('div');
      card.className = 'viz-card';
      card.innerHTML = `<h3>${esc(v.title)}</h3><p class="vz-desc">${esc(v.desc)}</p><div class="vz-host"></div>`;
      body.appendChild(card);
      const host = card.querySelector('.vz-host');
      const impl = window.VIZ && window.VIZ[v.key];
      if (impl) {
        const cleanup = impl.init(host);
        if (typeof cleanup === 'function') state.vizCleanup.push(cleanup);
      } else {
        host.innerHTML = '<div class="empty-note">시각화를 불러오지 못했습니다.</div>';
      }
    });
  }

  function addWrong(unitId, q, value) {
    if (state.data.cleared) delete state.data.cleared[clearedKey(unitId, q.id)];
    state.data.wrong = state.data.wrong.filter((w) => !(w.unitId === unitId && w.qid === q.id));
    state.data.wrong.push({
      id: uid(), unitId, qid: q.id, q: q.q,
      chosenText: chosenText(q, value), answerText: answerText(q),
      at: nowISO()
    });
    state.data.wrong = state.data.wrong.slice(-300);
  }
  function removeWrong(unitId, qid) {
    state.data.wrong = state.data.wrong.filter((w) => !(w.unitId === unitId && w.qid === qid));
    if (!state.data.cleared) state.data.cleared = {};
    state.data.cleared[clearedKey(unitId, qid)] = nowISO();
  }

  function clozeHtml(text, value, q) {
    const parts = esc(text).split(/\[(\d+)\]/g);
    let out = '';
    for (let i = 0; i < parts.length; i++) {
      if (i % 2 === 0) { out += parts[i]; continue; }
      const bi = Math.floor(i / 2);
      const v = Array.isArray(value) ? (value[bi] || '') : '';
      let cls = '';
      if (Array.isArray(value) && q && q.answers && q.answers[bi]) {
        cls = q.answers[bi].some((x) => normText(x) === normText(v)) ? 'cloze-ok' : 'cloze-bad';
      }
      out += `<input type="text" class="cloze-input ${cls}" data-bi="${bi}" value="${esc(v)}" ${value ? 'disabled' : ''} autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="빈칸 ${parts[i]}">`;
    }
    return out;
  }

  /* 한 문항 카드 렌더. opts.mode: 'quiz' | 'review'
   * opts.result: {value, ok} — 이미 푼 복습 카드를 결과 상태로 그릴 때 */
  function renderQuestion(card, unitId, q, opts) {
    opts = opts || {};
    const quizAnswers = state.data.answers[unitId] || {};
    const quizAnswered = opts.mode === 'quiz' && quizAnswers[q.id] != null;
    const shown = opts.result || (quizAnswered ? { value: quizAnswers[q.id], ok: isCorrect(q, quizAnswers[q.id]) } : null);
    const level = q.level || '기초';
    const label = opts.label || ('Q' + ((opts.qIndex || 0) + 1));

    let top = `<div class="q-top"><span class="q-no">${esc(label)}</span><span class="tag lv-${esc(level)}">${esc(level)}</span>`;
    if (shown) top += shown.ok ? '<span class="q-res ok">정답</span>' : '<span class="q-res bad">오답</span>';
    top += '</div>';

    let bodyHtml = '';
    if (q.type === 'num') {
      bodyHtml = `<div class="q-text">${esc(q.q)}</div>
        <div class="q-num">
          <input type="number" step="any" inputmode="decimal" class="num-input" value="${shown ? esc(String(shown.value)) : ''}" ${shown ? 'disabled' : ''} aria-label="답 입력">
          <span class="num-unit">${esc(q.unit || '')}</span>
          <button type="button" class="btn btn-sm btn-primary num-check" ${shown ? 'disabled' : ''}>확인</button>
        </div>`;
    } else if (q.type === 'cloze') {
      bodyHtml = `<div class="q-text q-cloze">${clozeHtml(q.q, shown ? shown.value : null, q)}</div>
        <div class="q-num"><button type="button" class="btn btn-sm btn-primary cloze-check" ${shown ? 'disabled' : ''}>확인</button></div>`;
    } else {
      const order = permFor(unitId, q);
      bodyHtml = `<div class="q-text">${esc(q.q)}</div>
        <div class="q-opts">${order.map((oi) => {
          let cls = '';
          if (shown) cls = (oi === q.answer) ? 'correct' : (oi === shown.value ? 'wrong' : '');
          return `<button type="button" class="q-opt ${cls}" data-o="${oi}" ${shown ? 'disabled' : ''}>
            <span class="oi">${'①②③④⑤'[order.indexOf(oi)] || ''}</span><span>${esc(q.options[oi])}</span></button>`;
        }).join('')}</div>`;
    }

    let explain = '';
    if (shown) {
      if (shown.ok) {
        const box = state.data.review[reviewKey(unitId, q.id)];
        explain = `<div class="q-explain ok"><b>정답</b> — ${esc(q.explain)}${box ? `<div class="review-next">다음 복습 ${esc(box.due)} · 박스 ${box.box}</div>` : ''}</div>`;
      } else {
        const hint = q.type === 'num' ? numHint(q, Number(shown.value)) : '';
        explain = `<div class="q-explain bad"><b>내 답</b> ${esc(chosenText(q, shown.value))} · <b>정답</b> ${esc(answerText(q))}
          ${hint ? `<div class="num-hint">${esc(hint)}</div>` : ''}
          <div class="review-next">해설 — ${esc(q.explain)}</div></div>`;
      }
    }
    card.innerHTML = top + bodyHtml + explain;

    if (shown) return;

    const finish = (value) => {
      const ok = isCorrect(q, value);
      if (opts.mode === 'review') {
        reviewUpsert(unitId, q.id, ok);
        if (ok) removeWrong(unitId, q.id); else addWrong(unitId, q, value);
        commit();
        renderQuestion(card, unitId, q, Object.assign({}, opts, { result: { value, ok } }));
        renderRail();
        return;
      }
      // quiz mode
      state.data.answers[unitId] = state.data.answers[unitId] || {};
      state.data.answers[unitId][q.id] = value;
      const pp = progW(unitId);
      const quiz = (window.STUDY_UNITS[unitId] || {}).quiz || [];
      pp.attempts = (pp.attempts || 0) + 1;
      pp.total = quiz.length;
      const correctCount = quiz.reduce((n, qq) => n + (isCorrect(qq, state.data.answers[unitId][qq.id]) ? 1 : 0), 0);
      if (correctCount > (pp.best || 0)) pp.best = correctCount;
      pp.at = nowISO();
      if (quiz.length && correctCount / quiz.length >= 0.8) pp.done = true;
      if (ok) {
        removeWrong(unitId, q.id);
        if (state.data.review[reviewKey(unitId, q.id)]) reviewUpsert(unitId, q.id, true);
      } else {
        addWrong(unitId, q, value);
        reviewUpsert(unitId, q.id, false);
      }
      commit();
      if (opts.onDone) opts.onDone(ok);
    };

    if (q.type === 'num') {
      const input = $('.num-input', card);
      const check = $('.num-check', card);
      const run = () => {
        const raw = input.value.trim();
        if (!raw) { toast('답을 입력해 주세요'); input.focus(); return; }
        finish(Number(raw.replace(/,/g, '')));
      };
      check.addEventListener('click', run);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
      input.focus();
    } else if (q.type === 'cloze') {
      const inputs = $$('.cloze-input', card);
      $('.cloze-check', card).addEventListener('click', () => {
        const vals = inputs.map((el) => el.value.trim());
        if (vals.some((v) => !v)) { toast('빈칸을 모두 채워 주세요'); return; }
        finish(vals);
      });
      inputs.forEach((el, i) => el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); if (i < inputs.length - 1) inputs[i + 1].focus(); else $('.cloze-check', card).click(); }
      }));
    } else {
      $$('.q-opt', card).forEach((btn) => btn.addEventListener('click', () => finish(Number(btn.dataset.o))));
    }
  }

  function renderQuiz(body, unitId, unit, meta) {
    const quiz = (meta && meta.quiz) || [];
    const answers = state.data.answers[unitId] || {};
    const correct = quiz.reduce((n, q) => n + (isCorrect(q, answers[q.id]) ? 1 : 0), 0);
    const answered = quiz.filter((q) => answers[q.id] != null).length;

    body.innerHTML = `
      <div class="quiz-head">
        <h3>문제집 <span style="color:var(--faint);font-weight:500;font-size:12px">${quiz.length}문항 · 즉시 채점 · 보기 순서 섞임</span></h3>
        <span class="quiz-score">정답 <b>${correct}</b> / ${quiz.length} · 푼 문항 ${answered}</span>
      </div>
      <div id="quiz-list"></div>
      <div class="quiz-done">
        <b>${correct} / ${quiz.length}</b><br>
        ${correct === quiz.length ? '전부 맞았습니다. 이 단원은 졸업입니다 🎓' : correct / quiz.length >= 0.8 ? '80%를 넘었습니다. 완료로 표시해도 좋습니다.' : '틀린 문제는 오른쪽 오답노트에 쌓이고, 복습 카드(박스1)로 들어갑니다.'}
        <div style="margin-top:12px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn btn-sm" id="quiz-reset">처음부터 다시 풀기</button>
          <button type="button" class="btn btn-sm" id="quiz-review">오늘의 복습 보기</button>
          ${quizRoomBtn(unitId)}
        </div>
      </div>`;

    const list = $('#quiz-list', body);
    quiz.forEach((q, qi) => {
      const card = document.createElement('div');
      card.className = 'q-card';
      list.appendChild(card);
      renderQuestion(card, unitId, q, {
        mode: 'quiz', qIndex: qi,
        onDone: () => {
          renderQuiz(body, unitId, unit, meta);
          renderRail();
          const lp = $('#uh-progress');
          if (lp) lp.textContent = `개념 ${prog(unitId).slides.length}/${(state.unitMd[unitId] || { slides: [] }).slides.length} 문제 ${prog(unitId).best}/${quiz.length}`;
        }
      });
    });

    $('#quiz-reset', body).addEventListener('click', () => {
      state.data.answers[unitId] = {};
      commit();
      renderQuiz(body, unitId, unit, meta);
      toast('처음부터 다시 풀 수 있습니다');
    });
    $('#quiz-review', body).addEventListener('click', () => { location.hash = '#/review'; });
  }

  function renderCode(body, md, unitId, unit) {
    const code = md.code || [];
    if (!code.length) {
      body.innerHTML = `<div class="card pad">이 단원에는 실습 코드가 없습니다.</div>`;
      return;
    }
    const note = noteText(noteKeyForUnit(unitId));
    body.innerHTML = `
      <p class="code-intro">각 언어 탭을 눌러 코드를 확인하고 <b>복사</b>해 노트북에서 실행해 보세요. 아래 메모는 단원 단위로 저장되고, 내보내기(.md)에도 함께 들어갑니다.</p>
      <div class="code-tabs" id="code-tabs">
        ${code.map((c, i) => `<button type="button" class="chip ${i === 0 ? 'on' : ''}" data-code="${i}">${esc(c.lang)}${c.title ? ' · ' + esc(c.title.split('—')[0].trim()) : ''}</button>`).join('')}
      </div>
      <div id="code-host"></div>
      <div class="code-note">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
          <b style="font-size:12.5px">✏️ 내 실습 메모</b>
          <span style="font-size:11px;color:var(--faint)">자동 저장</span>
          <span id="note-state" style="margin-left:auto;font-size:11px;color:var(--ok)"></span>
        </div>
        <textarea id="note-input" placeholder="예: causal mask에서 -inf 대신 -1e9 써야 nan이 안 난다. 다음엔 padding mask도 붙여보기.">${esc(note)}</textarea>
      </div>`;

    const host = $('#code-host', body);
    const show = (i) => {
      const c = code[i];
      host.innerHTML = codeBlock(c.lang, c.title, c.code);
      $('[data-copy-code]', host).addEventListener('click', () => copyText(c.code, '코드를 복사했어요'));
    };
    $$('#code-tabs .chip', body).forEach((b) => b.addEventListener('click', () => {
      $$('#code-tabs .chip', body).forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      show(+b.dataset.code);
    }));
    show(0);

    const saveNote = debounce(() => {
      setNote(noteKeyForUnit(unitId), $('#note-input', body).value);
      commit();
      const st = $('#note-state', body);
      if (st) { st.textContent = '저장됨'; setTimeout(() => { if (st) st.textContent = ''; }, 1200); }
      if (state.railTab === 'memo') paintNotePane();
    }, 600);
    $('#note-input', body).addEventListener('input', saveNote);
  }

  /* ── 질문 · 내보내기 ─────────────────────────────────── */
  function requestUnit(entry, unit) {
    const text = `[🔧 앱 요청] 단원 개설 — ${entry.subject.name} · ${unit.title} (${unit.level}) — ${unit.desc}`;
    state.data.memo = state.data.memo || [];
    state.data.memo.push({ who: 'me', text, at: nowISO(), tag: 'req' });
    commit();
    setRailTab('req');
    toast('개설 요청을 남겼어요 — 클피가 클로드에게 전달합니다');
  }

  function stripMd(md) {
    return md
      .replace(/```[\s\S]*?```/g, '')
      .replace(/^>\s?/gm, '')
      .replace(/\$\$[\s\S]*?\$\$/g, (m) => '\n```\n' + m.replace(/\$\$/g, '').trim() + '\n```\n')
      .replace(/^#{2,4}\s+/gm, '### ');
  }

  function exportUnit(unit, entry, md) {
    const meta = window.STUDY_UNITS[unit.id] || {};
    const p = prog(unit.id);
    const quiz = meta.quiz || [];
    const answers = state.data.answers[unit.id] || {};
    const correct = quiz.reduce((n, q) => n + (answers[q.id] === q.answer ? 1 : 0), 0);
    const note = noteText(noteKeyForUnit(unit.id));
    const wrongs = wrongFor(unit.id);
    const tags = ['sechan-study', entry.subject.id, unit.id, unit.level];

    const fm = [
      '---',
      `title: "${unit.title.replace(/"/g, "'")}"`,
      `subject: "${entry.subject.name}"`,
      `unit_id: ${unit.id}`,
      `group: "${entry.group.name}"`,
      `level: ${unit.level}`,
      `tags: [${tags.join(', ')}]`,
      `progress: "${correct} / ${quiz.length}"`,
      `status: ${p.done ? 'done' : 'studying'}`,
      `updated: ${todayStr()}`,
      `source: https://zlaakfh.github.io/sechan-study/#/u/${unit.id}`,
      '---',
      ''
    ].join('\n');

    const body = [
      `# ${unit.title}`,
      '',
      `> ${unit.desc}`,
      '',
      '## 학습 목표',
      ...(meta.objectives || []).map((o) => `- ${o}`),
      '',
      '## 개념 정리',
      '',
      md.slides.map((s, i) => `### ${String(i + 1).padStart(2, '0')}. ${s.title}\n\n${stripMd(s.body)}\n`).join('\n'),
      '',
      '## 오답노트',
      wrongs.length ? wrongs.map((w) => `- **${w.q}**\n  - 내 답: ${w.chosenText}\n  - 정답: ${w.answerText}\n  - 시각: ${w.at.slice(0, 16).replace('T', ' ')}`).join('\n') : '- (아직 없음)',
      '',
      '## 실습 메모',
      note ? '```\n' + note + '\n```' : '- (아직 없음)',
      '',
      '## 참고자료',
      ...(meta.refs || []).map((r) => `- [${r.title}](${r.url}) — ${r.note}`),
      '',
      '## 클피에게 남긴 질문',
      (state.data.memo || []).slice(-5).map((m) => `- ${m.who === 'clpi' ? '클피' : '나'} (${m.at.slice(5, 16).replace('T', ' ')}): ${m.text}`).join('\n') || '- (없음)',
      ''
    ].join('\n');

    const text = substFacts(fm + body, true);
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sechan-study_${unit.id}_${todayStr()}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('옵시디언 노트(.md)를 내려받았어요');
  }

  /* ── IELTS 영어 (제미나이 공부방 연동) ─────────────────── */
  const IELTS_AREAS = [
    { key: 'listening', label: '리스닝', en: 'Listening', icon: '🎧' },
    { key: 'speaking', label: '스피킹', en: 'Speaking', icon: '🗣️' },
    { key: 'reading', label: '리딩', en: 'Reading', icon: '📖' },
    { key: 'writing', label: '라이팅', en: 'Writing', icon: '✍️' }
  ];
  const IELTS_AREA_KEYS = IELTS_AREAS.map((a) => a.key);
  const IELTS_AREA_ALIAS = {
    l: 'listening', s: 'speaking', r: 'reading', w: 'writing',
    '리스닝': 'listening', '듣기': 'listening', '스피킹': 'speaking', '말하기': 'speaking',
    '리딩': 'reading', '읽기': 'reading', '라이팅': 'writing', '쓰기': 'writing'
  };
  const IELTS_KINDS = { wrong: '오답', correction: '첨삭', feedback: '피드백', note: '메모' };
  const IELTS_GOAL = '목표: 호주 이민 — 리스닝·리딩·라이팅·스피킹 네 영역을 고르게 목표 밴드까지 끌어올리기';
  const IELTS_DEFAULT_ROOMS = [
    { id: 'gemini-ls', area: 'listening,speaking', title: '리스닝·스피킹', url: 'https://gemini.google.com/app/62731dc305e22794' },
    { id: 'gemini-r', area: 'reading', title: '리딩', url: 'https://gemini.google.com/app/5f16ee8f957a8c1c' },
    { id: 'gemini-w', area: 'writing', title: 'Writing', url: 'https://gemini.google.com/app/a56d7c099499bde9' }
  ];
  const IELTS_MAX_ITEMS = 1000;
  const IELTS_MAX_VOCAB = 2000;
  const IELTS_TASKS = {
    listening: [
      '1) Write a short IELTS Listening Section 3-style transcript (about 200 words: two students and a tutor) and give me 5 questions (form completion + multiple choice).',
      '2) Do not show the answers until I reply. Then mark my answers and explain each mistake (distractors, paraphrase, spelling, plural -s).',
      '3) Reuse at least 3 of my vocabulary words in the transcript.',
      '4) Finish with 2 follow-up questions that target my weak points above.'
    ],
    speaking: [
      '1) Act as an IELTS examiner. Ask me 3 Speaking Part 1 questions one at a time, then one Part 2 cue card, then 2 Part 3 questions.',
      '2) After each answer, give short feedback on Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, with an estimated band.',
      '3) Show a Band 7+ version of my answer and highlight the upgraded phrases.',
      '4) Make me use at least 3 of my vocabulary words.'
    ],
    reading: [
      '1) Give me an academic-style passage (about 350 words) on a topic such as the Australian environment, health or technology.',
      '2) Add 6 questions: 3 True/False/Not Given and 3 matching headings or sentence completion.',
      '3) Wait for my answers, then mark them and quote the exact sentence that proves each answer (show the paraphrase pairs).',
      '4) Explain my wrong answers above the same way and give me 2 similar questions.'
    ],
    writing: [
      '1) Ask me first whether I am taking Academic or General Training, then give me one Writing Task 2 prompt (Task 1 if I ask).',
      '2) After I write, estimate my band for Task Response, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy.',
      '3) Rewrite my weakest paragraph to Band 7+ and list every change as before → after.',
      '4) Check whether I repeated the mistakes listed above.'
    ]
  };

  function defaultIelts() {
    return { updatedAt: null, rooms: [], items: [], vocab: [] };
  }
  function ielStr(v) { return v == null ? '' : String(v); }
  function ielHash(s) {
    const str = String(s);
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function ielArea(a) {
    const k = ielStr(a).trim().toLowerCase();
    if (IELTS_AREA_KEYS.includes(k)) return k;
    return IELTS_AREA_ALIAS[k] || 'general';
  }
  /* 시각 비교: '+09:00'과 'Z'가 섞여도 실제 시간으로 비교 (파싱 불가면 문자열 비교) */
  function ielCmp(a, b) {
    const x = Date.parse(a || ''), y = Date.parse(b || '');
    if (!isNaN(x) && !isNaN(y)) return x - y;
    if (isNaN(x) !== isNaN(y)) return isNaN(x) ? -1 : 1;
    return (a || '') < (b || '') ? -1 : ((a || '') > (b || '') ? 1 : 0);
  }
  function ielTags(v) {
    const arr = Array.isArray(v) ? v : (typeof v === 'string' ? v.split(',') : []);
    return arr.map((t) => ielStr(t).trim().replace(/^#/, '')).filter(Boolean);
  }
  function normIelItem(it) {
    const area = ielArea(it.area);
    const kind = IELTS_KINDS[it.kind] ? it.kind : 'note';
    const at = ielStr(it.at);
    const id = ielStr(it.id).trim() || 'iel-' + ielHash([area, kind, it.title, it.q, it.mine, at].map(ielStr).join('|'));
    return Object.assign({}, it, {
      id, area, kind,
      title: ielStr(it.title), q: ielStr(it.q), mine: ielStr(it.mine), correct: ielStr(it.correct), explain: ielStr(it.explain),
      tags: ielTags(it.tags), at, done: !!it.done, source: ielStr(it.source)
    });
  }
  function normIelVocab(v) {
    const area = ielArea(v.area);
    const word = ielStr(v.word).trim();
    const id = ielStr(v.id).trim() || 'voc-' + ielHash(area + '|' + word.toLowerCase());
    return Object.assign({}, v, { id, word, meaning: ielStr(v.meaning), example: ielStr(v.example), area, at: ielStr(v.at) });
  }
  function normIelRoom(r) {
    const url = ielStr(r.url).trim();
    return Object.assign({}, r, {
      id: ielStr(r.id).trim() || 'room-' + ielHash(url),
      area: ielStr(r.area), title: ielStr(r.title) || '공부방',
      url: /^https?:\/\//i.test(url) ? url : ''
    });
  }
  /* l=로컬 쪽, r=원격 쪽. 내용은 at 최신(동률이면 원격), done은 OR.
   * 단 '복습 완료' 버튼을 누른 기록(doneAt)이 있으면 그 쪽이 이김(양쪽 다 있으면 더 최근) → 완료 취소도 동기화됨 */
  function pickIelItem(l, r) {
    if (!l) return r;
    if (!r) return l;
    const out = Object.assign({}, ielCmp(l.at, r.at) > 0 ? l : r);
    let w = null;
    if (l.doneAt && r.doneAt) w = ielCmp(l.doneAt, r.doneAt) >= 0 ? l : r;
    else if (l.doneAt) w = l;
    else if (r.doneAt) w = r;
    if (w) { out.done = !!w.done; out.doneAt = w.doneAt; }
    else { out.done = !!(l.done || r.done); delete out.doneAt; }
    return out;
  }
  function pickIelVocab(l, r) {
    if (!l) return r;
    if (!r) return l;
    return ielCmp(l.at, r.at) > 0 ? l : r;
  }
  function mergeIelById(a, b, pick) {
    const map = {};
    [].concat(a || [], b || []).forEach((x) => {
      if (!x || !x.id) return;
      map[x.id] = map[x.id] ? pick(map[x.id], x) : x;
    });
    return Object.keys(map).map((k) => map[k]).sort((p, q) => ielCmp(p.at, q.at));
  }
  function normIelts(x) {
    const src = (x && typeof x === 'object' && !Array.isArray(x)) ? x : {};
    const isObj = (v) => v && typeof v === 'object';
    const items = mergeIelById((Array.isArray(src.items) ? src.items : []).filter(isObj).map(normIelItem), [], pickIelItem).slice(-IELTS_MAX_ITEMS);
    const vocab = mergeIelById((Array.isArray(src.vocab) ? src.vocab : []).filter(isObj).map(normIelVocab).filter((v) => v.word), [], pickIelVocab).slice(-IELTS_MAX_VOCAB);
    const seen = {};
    const rooms = (Array.isArray(src.rooms) ? src.rooms : []).filter(isObj).map(normIelRoom)
      .filter((r) => r.url && !seen[r.id] && (seen[r.id] = true));
    return Object.assign({}, src, { updatedAt: src.updatedAt ? String(src.updatedAt) : null, rooms, items, vocab });
  }
  /* 병합: items id 기준(위 pickIelItem) · vocab id 기준 최신 at · rooms 원격 우선(비어 있으면 로컬) · updatedAt 최신 */
  function mergeIelts(local, remote) {
    const l = normIelts(local), r = normIelts(remote);
    return Object.assign({}, l, r, {
      updatedAt: ielCmp(l.updatedAt, r.updatedAt) > 0 ? l.updatedAt : (r.updatedAt || l.updatedAt || null),
      rooms: r.rooms.length ? r.rooms : l.rooms,
      items: mergeIelById(l.items, r.items, pickIelItem).slice(-IELTS_MAX_ITEMS),
      vocab: mergeIelById(l.vocab, r.vocab, pickIelVocab).slice(-IELTS_MAX_VOCAB)
    });
  }

  function ielData() {
    const d = state.data.ielts;
    if (!d || !Array.isArray(d.items) || !Array.isArray(d.vocab) || !Array.isArray(d.rooms)) state.data.ielts = normIelts(d);
    return state.data.ielts;
  }
  function ielRooms() {
    const d = ielData();
    return d.rooms.length ? d.rooms : IELTS_DEFAULT_ROOMS;
  }
  function ielAreaMeta(k) {
    return IELTS_AREAS.find((a) => a.key === k) || { key: 'general', label: '공통', en: 'General', icon: '🌏' };
  }
  function ielRoomAreas(r) {
    return ielStr(r.area).toLowerCase().split(/[\s,+/·]+/).map(ielArea).filter((a) => a !== 'general');
  }
  function ielDay(at) {
    if (!at) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(at)) return at;
    const d = new Date(at);
    if (isNaN(d.getTime())) return String(at).slice(0, 10);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function ielWhen(at) {
    if (!at) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(at)) return fmtDay(at + 'T00:00:00');
    const d = new Date(at);
    if (isNaN(d.getTime())) return String(at);
    return fmtDay(at) + ' ' + fmtTime(at);
  }
  function ielByNewest(a, b) { return ielCmp(b.at, a.at); }
  function ielCut(s, n) {
    const t = ielStr(s).replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n - 1) + '…' : t;
  }
  function ielStats(area) {
    const d = ielData();
    const inArea = (x) => area === 'all' || x.area === area;
    const items = d.items.filter(inArea);
    const c = (k) => items.filter((it) => it.kind === k).length;
    return {
      wrong: c('wrong'), correction: c('correction'), feedback: c('feedback'), note: c('note'),
      vocab: d.vocab.filter(inArea).length,
      open: items.filter((it) => !it.done).length,
      total: items.length
    };
  }
  function setIeltsNav(on) {
    const b = $('#btn-ielts');
    if (!b) return;
    b.classList.toggle('on', !!on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }

  function ielRoomLinks(area, small) {
    return ielRooms().map((r, i) => {
      const on = area !== 'all' && ielRoomAreas(r).includes(area);
      return `<a class="iel-room ${on ? 'on' : ''} ${small ? 'sm' : ''}" href="${esc(r.url)}" target="_blank" rel="noopener">` +
        `<span class="iel-room-no">${'①②③④⑤⑥'[i] || '·'}</span><span>${esc(r.title)}</span><span class="iel-room-go">↗</span></a>`;
    }).join('');
  }

  /* ── 클로드 분야별 공부방 (claude.ai 1:1 튜터 채팅방 16곳) ──── */
  const CLAUDE_ROOMS = {
    math: { title: '∫ 수학 기초', url: 'https://claude.ai/chat/0975cf4e-4021-480e-a4b4-577a25a3960e' },
    ai: { title: '🧠 AI 원론', url: 'https://claude.ai/chat/19a2a36b-2d5c-4f04-a14e-d7045433c9a1' },
    cv3d: { title: '🖼️ 비전·3D', url: 'https://claude.ai/chat/3593210d-1381-47b5-9e2d-f4e79f6e00fb' },
    robot: { title: '🤖 로봇 공학', url: 'https://claude.ai/chat/4bb1df1d-5c8f-4c6f-9a25-965a8d7d94ac' },
    ee: { title: '⚡ 전자·전기', url: 'https://claude.ai/chat/f1c2b9d0-1414-45d3-b16a-33d54ff01abd' },
    mech: { title: '⚙️ 기계 공학', url: 'https://claude.ai/chat/53beee88-56c5-4317-8c17-ed5a7ac0f3f5' },
    hw: { title: '🔌 임베디드', url: 'https://claude.ai/chat/b70a346b-263d-4174-8f9a-13ebd984121a' },
    cs: { title: '💻 소프트웨어·CS', url: 'https://claude.ai/chat/c2c14d6d-9a49-4ef9-93ed-221f08db2fa1' },
    code: { title: '⌨️ 코딩 실습', url: 'https://claude.ai/chat/bf51e868-9261-4781-bcad-a7e2df909cb5' },
    civic: { title: '🏛️ 시민 교양', url: 'https://claude.ai/chat/e1f59f00-a4fe-4ad0-8e39-ed8787a4e225' },
    mle: { title: '🗄️ ML·데이터', url: 'https://claude.ai/chat/32aa37da-a0db-4445-9dfb-fd2ee4ea25a7' },
    au: { title: '🦘 호주 교양', url: 'https://claude.ai/chat/eec9815f-5dde-4b58-92c4-77cb763de6af' },
    econ: { title: '📈 경제·금융', url: 'https://claude.ai/chat/d90750ac-fea9-4a70-ae00-0dbe560c4947' },
    sys: { title: '🛡️ 시스템·안전', url: 'https://claude.ai/chat/85535035-4898-4704-9078-d2c0b4a5d2bc' },
    prod: { title: '🚀 1인 제품', url: 'https://claude.ai/chat/5241b4ed-288f-479a-ab4a-44209dfa7a72' },
    sci: { title: '🔭 과학사', url: 'https://claude.ai/chat/f87678d9-742d-4a57-a009-0f0f4e641b47' }
  };

  function claudeRoom(subjectId) {
    return CLAUDE_ROOMS[subjectId] || null;
  }

  /* ── 내 AI 선생님 방: 영어=제미나이 3곳 / 전공·코딩=클로드 16곳 ── */
  function englishRoomsBlock(compact) {
    return `<div class="eng-rooms ${compact ? 'sm' : ''}">
        <div class="eng-gt">🌏 영어는 <b>제미나이 IELTS 공부방 3곳</b>에서 공부합니다</div>
        <div class="ih-rooms">${ielRoomLinks('all', true)}</div>
        <div class="eng-foot">
          <a class="btn btn-sm btn-primary" href="#/ielts">🇦🇺 IELTS 탭 열기 →</a>
          <span class="ar-note">오답·첨삭·어휘 기록은 IELTS 탭에 쌓입니다.</span>
        </div>
      </div>`;
  }

  function aiRoomsCard() {
    const d = ielData();
    const st = ielStats('all');
    const t = todayStr();
    const fresh = d.items.filter((it) => ielDay(it.at) === t).length;
    const title = st.open ? `오늘 볼 IELTS ${st.open}개` : (st.total ? '오늘 볼 IELTS 없음 · 모두 복습 완료' : '아직 동기화된 IELTS 기록 없음');
    const subs = window.STUDY.subjects.filter((s) => CLAUDE_ROOMS[s.id]);
    return `<section class="ai-rooms">
        <div class="ar-head">
          <span class="ar-label">💬 내 AI 선생님 방</span>
          <span class="ar-sub">공부 질문은 여기서! 영어는 <b>제미나이 3곳</b>, 전공·코딩은 <b>클로드 ${subs.length}곳</b></span>
        </div>
        <div class="ar-grp">
          <div class="ar-gt"><span class="ar-no">①</span> 🇦🇺 영어 · IELTS <span class="ar-tag gem">제미나이 3곳</span></div>
          <div class="ih-rooms">${ielRoomLinks('all', true)}</div>
          <div class="ar-foot">
            <a class="ar-open" href="#/ielts">🇦🇺 IELTS 탭 열기 →</a>
            <span class="ar-note">${title} · 오늘 새 기록 ${fresh} · 오답 ${st.wrong} · 첨삭 ${st.correction} · 어휘 ${st.vocab}${d.updatedAt ? ' · 동기화 ' + esc(ielWhen(d.updatedAt)) : ''}</span>
          </div>
        </div>
        <div class="ar-grp">
          <div class="ar-gt"><span class="ar-no">②</span> 🎓 전공·코딩 <span class="ar-tag cl">클로드 ${subs.length}곳</span></div>
          <div class="ch-grid">
            ${subs.map((s) => `<a class="ch-item" href="${CLAUDE_ROOMS[s.id].url}" target="_blank" rel="noopener" style="--sub:${s.color}"><span class="ch-ico">${s.icon}</span><span class="ch-name">${esc(s.name)}</span><span class="ch-go">↗</span></a>`).join('')}
          </div>
          <p class="ar-note">각 방은 클로드에 만들어 둔 분야별 1:1 튜터 채팅방입니다. 기초부터 일상 예시로 설명하고, 답 끝에 이해도 체크를 붙입니다.</p>
        </div>
      </section>`;
  }

  function ielItemHtml(it) {
    const a = ielAreaMeta(it.area);
    const kindLabel = IELTS_KINDS[it.kind] || '메모';
    const field = (label, text) => (text ? `<div class="iel-field"><span class="iel-fl">${label}</span><div class="iel-fv">${esc(text)}</div></div>` : '');
    let body = '';
    if (it.kind === 'wrong') {
      body = field('문제', it.q) +
        (it.mine || it.correct ? `<div class="iel-ans">내 답 <span class="iel-x">${esc(it.mine || '(없음)')}</span> · 정답 <b>${esc(it.correct || '-')}</b></div>` : '') +
        field('해설', it.explain);
    } else if (it.kind === 'correction') {
      body = field('과제', it.q) +
        `<div class="iel-diff">
          <div class="iel-before"><span class="iel-fl">Before</span><div class="iel-fv">${esc(it.mine || '-')}</div></div>
          <div class="iel-arrow">→</div>
          <div class="iel-after"><span class="iel-fl">After</span><div class="iel-fv">${esc(it.correct || '-')}</div></div>
        </div>` +
        field('코멘트', it.explain);
    } else {
      body = field(it.kind === 'feedback' ? '상황' : '내용', it.q) +
        field(it.kind === 'feedback' ? '피드백' : '메모', it.explain) +
        field('내 답', it.mine) + field('제안', it.correct);
    }
    const title = it.title || ielCut(it.q, 70);
    const src = it.source ? (/^https?:\/\//i.test(it.source) ? `<a href="${esc(it.source)}" target="_blank" rel="noopener">출처 ↗</a>` : esc(it.source)) : '';
    return `<article class="iel-item k-${it.kind} ${it.done ? 'done' : ''}">
        <div class="iel-top">
          <span class="iel-badge">${a.icon} ${esc(a.label)}</span>
          <span class="iel-kind k-${it.kind}">${kindLabel}</span>
          <span class="iel-when">${esc(ielWhen(it.at))}</span>
          <button type="button" class="iel-done ${it.done ? 'on' : ''}" data-iel-done="${esc(it.id)}" aria-pressed="${it.done ? 'true' : 'false'}">${it.done ? '✓ 복습 완료' : '복습 완료'}</button>
        </div>
        ${title ? `<div class="iel-title">${esc(title)}</div>` : ''}
        ${body}
        ${it.tags.length || src ? `<div class="iel-foot">${it.tags.map((t) => `<span class="iel-tag">#${esc(t)}</span>`).join('')}${src ? `<span class="iel-src">${src}</span>` : ''}</div>` : ''}
      </article>`;
  }

  function renderIeltsPage(area) {
    const d = ielData();
    const inArea = (x) => area === 'all' || x.area === area;
    const items = d.items.filter(inArea).slice().sort(ielByNewest);
    const vocab = d.vocab.filter(inArea).slice().sort(ielByNewest);
    const empty = !d.items.length && !d.vocab.length;
    const st = ielStats(area);
    const areasShown = area === 'all' ? IELTS_AREAS : IELTS_AREAS.filter((a) => a.key === area);
    const tabs = [{ key: 'all', label: '전체', icon: '🇦🇺' }].concat(IELTS_AREAS);

    $('#main').innerHTML = `
      <section class="ielts-hero">
        <div class="hero-eyebrow">IELTS · ${todayStr()}${d.updatedAt ? ' · 마지막 동기화 ' + esc(ielWhen(d.updatedAt)) : ''}</div>
        <h1>IELTS 영어 · 제미나이 공부방 연동</h1>
        <p>${esc(IELTS_GOAL)}</p>
        <div class="iel-rooms">${ielRoomLinks(area, false)}</div>
      </section>

      <div class="iel-tabs" role="tablist">
        ${tabs.map((t) => {
          const s = ielStats(t.key);
          const on = area === t.key;
          return `<a role="tab" class="iel-tab ${on ? 'on' : ''}" aria-selected="${on ? 'true' : 'false'}" href="#/ielts${t.key === 'all' ? '' : '/' + t.key}">${t.icon} ${esc(t.label)}${s.open ? ` <span class="iel-tab-n">${s.open}</span>` : ''}</a>`;
        }).join('')}
      </div>

      <div class="iel-summary">
        ${areasShown.map((a) => {
          const s = ielStats(a.key);
          return `<div class="iel-sum">
            <div class="iel-sum-head"><span>${a.icon} ${esc(a.label)}</span><span class="iel-sum-en">${a.en}</span></div>
            <div class="iel-sum-nums">오답 <b>${s.wrong}</b> · 교정 <b>${s.correction}</b> · 어휘 <b>${s.vocab}</b> · 피드백 <b>${s.feedback}</b></div>
            ${ielAreaRoomBtn(a)}
          </div>`;
        }).join('')}
      </div>

      <div class="iel-toolbar">
        <span class="iel-count">${area === 'all' ? '전체' : esc(ielAreaMeta(area).label)} 기록 ${items.length}건 · 미완료 ${st.open} · 어휘 ${vocab.length}</span>
        <button type="button" class="btn btn-sm" id="iel-export">⬇️ 옵시디언 IELTS 노트 내보내기(.md)</button>
      </div>

      ${empty ? `<div class="card pad iel-empty">아직 제미나이 공부방에서 동기화된 기록이 없습니다. 공부방에서 학습하면 매일 밤 클피가 이 화면으로 옮겨 옵니다.</div>` : `
      <div class="sec-title"><h2>학습 기록</h2><span>오답 · 첨삭 · 피드백 · 메모</span></div>
      <div class="iel-items" id="iel-items">
        ${items.length ? items.map(ielItemHtml).join('') : `<div class="card pad empty-note">이 영역에는 아직 기록이 없습니다.</div>`}
      </div>
      <div class="sec-title"><h2>어휘</h2><span>${vocab.length}개</span></div>
      ${vocab.length ? `<div class="table-wrap iel-vocab"><table>
        <thead><tr><th>단어</th><th>뜻</th><th>예문</th></tr></thead>
        <tbody>${vocab.map((v) => `<tr>
          <td><b>${esc(v.word)}</b>${area === 'all' ? `<div class="iel-vocab-area">${ielAreaMeta(v.area).icon} ${esc(ielAreaMeta(v.area).label)}</div>` : ''}</td>
          <td>${esc(v.meaning)}</td>
          <td class="iel-ex">${esc(v.example)}</td>
        </tr>`).join('')}</tbody>
      </table></div>` : `<div class="card pad empty-note">이 영역에는 아직 어휘가 없습니다.</div>`}`}`;

    const main = $('#main');
    $('#iel-export', main).addEventListener('click', () => exportIelts(area));
    const list = $('#iel-items', main);
    if (list) list.addEventListener('click', (e) => {
      const b = e.target.closest('[data-iel-done]');
      if (!b) return;
      const it = ielData().items.find((x) => x.id === b.dataset.ielDone);
      if (!it) return;
      it.done = !it.done;
      it.doneAt = nowISO();
      commit();
      const y = window.scrollY;
      renderIeltsPage(area);
      window.scrollTo(0, y);
      toast(it.done ? '복습 완료로 표시했어요' : '복습 완료를 취소했어요');
    });

    state.unitId = null;
    renderTree(); renderOverall(); renderRail();
  }

  function ielAreaRoomBtn(a) {
    const rooms = ielRooms();
    const r = rooms.find((x) => ielRoomAreas(x).includes(a.key)) || rooms[0];
    if (!r) return '';
    return `<a class="btn btn-sm" href="${esc(r.url)}" target="_blank" rel="noopener">💬 ${esc(r.title)} 공부방 열기 ↗</a>`;
  }

  function exportIelts(area) {
    const d = ielData();
    const st = ielStats(area);
    const keys = area === 'all' ? IELTS_AREA_KEYS.concat('general') : [area];
    const label = area === 'all' ? '' : ' · ' + ielAreaMeta(area).en;
    const mdText = (s) => ielStr(s).replace(/\r/g, '').trim().replace(/\n/g, '\n    ');
    const cell = (s) => ielStr(s).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ').trim();
    const tagMd = (tags) => tags.map((t) => '#' + t.replace(/\s+/g, '-')).join(' ');
    const when = (at) => (at && !isNaN(Date.parse(at)) && !/^\d{4}-\d{2}-\d{2}$/.test(at) ? ielDay(at) + ' ' + fmtTime(at) : ielStr(at));

    const fm = [
      '---',
      `title: "IELTS 영어 노트${label}"`,
      `area: ${area}`,
      `tags: [sechan-study, ielts${area === 'all' ? '' : ', ' + area}]`,
      `items: ${st.total}`,
      `open: ${st.open}`,
      `vocab: ${st.vocab}`,
      `synced: "${d.updatedAt || ''}"`,
      `updated: ${todayStr()}`,
      `source: https://zlaakfh.github.io/sechan-study/#/ielts${area === 'all' ? '' : '/' + area}`,
      '---',
      ''
    ].join('\n');

    const out = [`# IELTS 영어 노트${label}`, '', `> ${IELTS_GOAL}`, '', '## 제미나이 공부방'];
    ielRooms().forEach((r) => out.push(`- [${r.title}](${r.url})`));
    out.push('');

    keys.forEach((k) => {
      const meta = ielAreaMeta(k);
      const its = d.items.filter((it) => it.area === k).sort(ielByNewest);
      const voc = d.vocab.filter((v) => v.area === k).sort(ielByNewest);
      if (k === 'general' && !its.length && !voc.length) return;
      out.push(`## ${meta.icon} ${meta.label} (${meta.en})`, '');

      const head = (it) => `- [${it.done ? 'x' : ' '}] **${cell(it.title || ielCut(it.q, 80) || IELTS_KINDS[it.kind])}**`;
      const qLine = (it, lbl) => (it.q && (it.title || it.q.length > 80 || it.q.indexOf('\n') >= 0) ? `  - ${lbl}: ${mdText(it.q)}` : '');
      const tail = (it) => [
        it.tags.length ? `  - 태그: ${tagMd(it.tags)}` : '',
        it.at ? `  - 시각: ${when(it.at)}` : '',
        it.source ? `  - 출처: ${it.source}` : ''
      ];
      const sec = (title, kind, fmt, skipEmpty) => {
        const list = its.filter((it) => it.kind === kind);
        if (skipEmpty && !list.length) return;
        out.push(`### ${title}`);
        out.push(list.length ? list.map((it) => fmt(it).concat(tail(it)).filter(Boolean).join('\n')).join('\n') : '- (아직 없음)');
        out.push('');
      };

      sec('오답', 'wrong', (it) => [head(it), qLine(it, '문제'),
        `  - 내 답: ${mdText(it.mine) || '(없음)'}`, `  - 정답: ${mdText(it.correct) || '-'}`,
        it.explain ? `  - 해설: ${mdText(it.explain)}` : '']);
      sec('첨삭', 'correction', (it) => [head(it), qLine(it, '과제'),
        `  - Before: ${mdText(it.mine) || '-'}`, `  - After: ${mdText(it.correct) || '-'}`,
        it.explain ? `  - 코멘트: ${mdText(it.explain)}` : '']);

      out.push('### 어휘');
      if (voc.length) {
        out.push('| 단어 | 뜻 | 예문 |', '| --- | --- | --- |');
        voc.forEach((v) => out.push(`| ${cell(v.word)} | ${cell(v.meaning)} | ${cell(v.example)} |`));
      } else {
        out.push('- (아직 없음)');
      }
      out.push('');

      sec('피드백', 'feedback', (it) => [head(it), qLine(it, '상황'),
        it.explain ? `  - 피드백: ${mdText(it.explain)}` : '',
        it.mine ? `  - 내 답: ${mdText(it.mine)}` : '', it.correct ? `  - 제안: ${mdText(it.correct)}` : '']);
      sec('메모', 'note', (it) => [head(it), qLine(it, '내용'),
        it.explain ? `  - 메모: ${mdText(it.explain)}` : ''], true);
    });

    const text = fm + out.join('\n') + '\n';
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sechan-study_ielts_${area}_${todayStr()}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('옵시디언 IELTS 노트(.md)를 내려받았어요');
  }

  /* ── 라우팅 ─────────────────────────────────────────── */
  async function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const parts = h.split('/').filter(Boolean);
    cleanupViz();
    setIeltsNav(parts[0] === 'ielts');
    if (parts[0] === 'ielts') {
      state.unitId = null;
      const area = IELTS_AREA_KEYS.includes(parts[1]) ? parts[1] : 'all';
      if (parts[1] && area === 'all') { location.replace('#/ielts'); return; }
      renderIeltsPage(area);
      $('#crumb').innerHTML = area === 'all'
        ? '<a href="#/">홈</a><span>›</span><b>🇦🇺 IELTS</b>'
        : `<a href="#/">홈</a><span>›</span><a href="#/ielts">🇦🇺 IELTS</a><span>›</span><b>${esc(ielAreaMeta(area).label)}</b>`;
      window.scrollTo({ top: 0 });
      return;
    }
    if (parts.length === 0) {
      state.unitId = null;
      $('#main').innerHTML = renderHome();
      $('#crumb').innerHTML = '<b>홈</b>';
      renderTree(); renderOverall(); renderRail();
      window.scrollTo({ top: 0 });
      return;
    }
    if (parts[0] === 'review') {
      state.unitId = null;
      renderReviewPage();
      $('#crumb').innerHTML = '<a href="#/">홈</a><span>›</span><b>오늘의 복습</b>';
      window.scrollTo({ top: 0 });
      return;
    }
    if (parts[0] === 's' && parts[1]) {
      const s = window.STUDY.subjects.find((x) => x.id === parts[1]);
      state.unitId = null;
      $('#main').innerHTML = renderSubject(parts[1]);
      $('#crumb').innerHTML = `<a href="#/">홈</a><span>›</span><b>${s ? s.icon + ' ' + esc(s.name) : ''}</b>`;
      renderTree(); renderOverall(); renderRail();
      window.scrollTo({ top: 0 });
      return;
    }
    if (parts[0] === 'u' && parts[1]) {
      let unitId = parts[1];
      const tab = parts[2] || 'slides';
      const resolved = window.STUDY.resolve ? window.STUDY.resolve(unitId) : null;
      if (!resolved) { toast('없는 단원입니다'); location.hash = '#/'; return; }
      if (resolved.merged) {
        toast(`'${unitId}' 단원은 '${resolved.entry.unit.title}'(으)로 통합되었습니다`);
        location.replace(`#/u/${resolved.entry.unit.id}/${tab}`);
        return;
      }
      if (state.unitId !== unitId) { state.slide = 0; state.unitId = unitId; }
      const entry = window.STUDY.index[unitId];
      await renderUnit(unitId, tab);
      if (entry) {
        $('#crumb').innerHTML = `<a href="#/">홈</a><span>›</span><a href="#/s/${entry.subject.id}">${entry.subject.icon} ${esc(entry.subject.name)}</a><span>›</span><b>${esc(entry.unit.title)}</b>`;
      }
      window.scrollTo({ top: 0 });
      return;
    }
    location.hash = '#/';
  }

  function renderAll() {
    renderTree(); renderOverall(); renderRail();
    route();
  }

  /* ── PIN ───────────────────────────────────────────── */
  function pinValue() { return localStorage.getItem(PKEY) || DEFAULT_PIN; }

  function showLock() {
    state.unlocked = false;
    sessionStorage.removeItem('study-unlocked');
    $('#app').hidden = true;
    $('#lock-screen').hidden = false;
    lockBuf = '';
    drawDots();
  }
  let lockBuf = '';
  function drawDots() {
    $$('#pin-dots span').forEach((s, i) => s.classList.toggle('on', i < lockBuf.length));
  }
  function tryPin() {
    if (lockBuf.length < 4) return;
    if (lockBuf === pinValue()) {
      state.unlocked = true;
      sessionStorage.setItem('study-unlocked', '1');
      $('#lock-screen').hidden = true;
      $('#app').hidden = false;
      $('#lock-error').textContent = '';
      lockBuf = '';
      renderAll();
    } else {
      $('#lock-error').textContent = '비밀번호가 맞지 않습니다';
      lockBuf = '';
      drawDots();
    }
  }
  function initLock() {
    $('#keypad').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-key]');
      if (!b) return;
      const k = b.dataset.key;
      if (k === 'clear') lockBuf = '';
      else if (k === 'back') lockBuf = lockBuf.slice(0, -1);
      else if (lockBuf.length < 4) lockBuf += k;
      drawDots();
      if (lockBuf.length === 4) setTimeout(tryPin, 120);
    });
    document.addEventListener('keydown', (e) => {
      if (!$('#lock-screen').hidden) {
        if (/^\d$/.test(e.key) && lockBuf.length < 4) { lockBuf += e.key; drawDots(); if (lockBuf.length === 4) setTimeout(tryPin, 100); }
        else if (e.key === 'Backspace') { lockBuf = lockBuf.slice(0, -1); drawDots(); }
      }
    });
    if (sessionStorage.getItem('study-unlocked') === '1') {
      state.unlocked = true;
      $('#lock-screen').hidden = true;
      $('#app').hidden = false;
    } else {
      showLock();
    }
  }

  /* ── 초기화 ─────────────────────────────────────────── */
  function initTheme() {
    const saved = localStorage.getItem(TKEY) || 'light';
    document.documentElement.dataset.theme = saved;
    const btn = $('#btn-theme');
    btn.textContent = saved === 'dark' ? '☀️' : '🌙';
    btn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      localStorage.setItem(TKEY, next);
      btn.textContent = next === 'dark' ? '☀️' : '🌙';
      const tb = document.querySelector('meta[name=theme-color]');
      if (tb) tb.setAttribute('content', next === 'dark' ? '#0f1115' : '#f6f6f3');
      route();
    });
  }

  function initGlobalHandlers() {
    $('#btn-lock').addEventListener('click', showLock);
    $('#btn-tree').addEventListener('click', () => {
      state.treeOpen = !state.treeOpen;
      syncTreeFold();
    });
    $('#btn-menu').addEventListener('click', () => {
      $('#sidebar').classList.add('open');
      $('#scrim').hidden = false;
    });
    $('#btn-sidebar-close').addEventListener('click', closeSidebar);
    $('#scrim').addEventListener('click', closeSidebar);
    function closeSidebar() {
      $('#sidebar').classList.remove('open');
      $('#scrim').hidden = true;
    }
    document.addEventListener('click', (e) => {
      // ⭐ 우선순위 별표 (다른 클릭보다 먼저 잡아 이동을 막는다)
      const pinUnit = e.target.closest('[data-pin-unit]');
      if (pinUnit) { e.preventDefault(); e.stopPropagation(); togglePin('unit', pinUnit.dataset.pinUnit); return; }
      const pinSub = e.target.closest('[data-pin-sub]');
      if (pinSub) { e.preventDefault(); e.stopPropagation(); togglePin('subject', pinSub.dataset.pinSub); return; }
      // 전체 커리큘럼 접기/펼치기 — 기본 접힘
      const cf = e.target.closest('[data-curriculum-toggle]');
      if (cf) {
        state.curriculumOpen = !state.curriculumOpen;
        const body = $('#curriculum-body');
        if (body) body.hidden = !state.curriculumOpen;
        cf.setAttribute('aria-expanded', state.curriculumOpen ? 'true' : 'false');
        const em = $('em', cf);
        if (em) em.textContent = state.curriculumOpen ? '접기 ▴' : '펼치기 ▾';
        return;
      }
      // 📖 내 공부 흐름 가이드 접기/펼치기
      const guide = e.target.closest('[data-guide]');
      if (guide) {
        const sec = $('#flow-guide');
        if (sec) {
          const closed = sec.classList.toggle('closed');
          try { localStorage.setItem('study-guide', closed ? 'closed' : 'open'); } catch (err) { }
          const tg = $('.fg-tog', sec);
          if (tg) tg.textContent = closed ? '4단계 보기 ▸' : '접기 ▴';
          guide.setAttribute('aria-expanded', closed ? 'false' : 'true');
        }
        return;
      }
      // 📝 메모 태그 핸들러(옛 태그 토글 버튼이 남아 있어도 깨지지 않게 유지)
      const tagBtn = e.target.closest('[data-memo-tag]');
      if (tagBtn) {
        state.memoTag = tagBtn.dataset.memoTag === 'req' ? 'req' : 'note';
        $$('.tag-btn').forEach((b) => b.classList.toggle('on', b.dataset.memoTag === state.memoTag));
        const ta = $('#memo-input');
        if (ta) ta.placeholder = state.memoTag === 'req'
          ? '예: 이 단원 추가해 줘 / 시각화를 이렇게 바꿔 줘 (클피가 클로드에게 전달)'
          : '예: 오늘 배운 것 한 줄 정리, 헷갈린 부분, 나중에 다시 볼 것';
        const hint = $('#memo-hint');
        if (hint) hint.textContent = state.memoTag === 'req' ? '앱 요청 · 클피가 클로드에게 전달' : '공부 메모 · 밤 11:30 옵시디언에 저장';
        return;
      }
      const subj = e.target.closest('[data-subject]');
      if (subj) {
        const id = subj.dataset.subject;
        // 트리: 이미 열려 있으면 단원 목록 토글
        if (subj.classList.contains('tree-subj')) {
          const box = $(`[data-units="${id}"]`);
          const wasOpen = box && box.classList.contains('open');
          $$('.tree-units').forEach((b) => b.classList.remove('open'));
          if (box && !wasOpen) box.classList.add('open');
          location.hash = `#/s/${id}`;
        } else {
          location.hash = `#/s/${id}`;
        }
        closeSidebar();
        return;
      }
      const unit = e.target.closest('[data-unit]');
      if (unit) {
        location.hash = `#/u/${unit.dataset.unit}/slides`;
        closeSidebar();
        return;
      }
      const railBtn = e.target.closest('[data-rail]');
      if (railBtn) { e.preventDefault(); setRailTab(railBtn.dataset.rail); return; }
      // 📝 메모장 머리줄: 트리 패널 열기/닫기
      const noteTreeBtn = e.target.closest('[data-note-tree-toggle]');
      if (noteTreeBtn) { toggleNoteTree(); return; }
      const noteTreeClose = e.target.closest('[data-note-tree-close]');
      if (noteTreeClose) { toggleNoteTree(false); return; }
      // ✍️ 오답 → 그 단원 문제 다시 풀기
      const wrongGo = e.target.closest('[data-wrong-unit]');
      if (wrongGo) { state.railTab = 'wrong'; location.hash = `#/u/${wrongGo.dataset.wrongUnit}/quiz`; return; }
      // 📝 메모장 트리: 분야 펼치기/접기
      const noteTog = e.target.closest('[data-note-toggle]');
      if (noteTog) {
        const sid = noteTog.dataset.noteToggle;
        const cur = state.noteOpen[sid];
        const curInfo = noteKeyInfo(currentNoteKey());
        const auto = cur === undefined ? !!(curInfo && curInfo.subject && curInfo.subject.id === sid) : !!cur;
        state.noteOpen[sid] = !auto;
        paintNotePane();
        return;
      }
      // 📝 메모장 트리: 노트 열기
      const noteBtn = e.target.closest('[data-note]');
      if (noteBtn) { selectNote(noteBtn.dataset.note); return; }
      const noteSub = e.target.closest('[data-note-tone]');
      if (noteSub) { selectNote(noteKeyForSubject(noteSub.dataset.noteTone)); return; }
      if (e.target.closest('#btn-note-now')) {
        const uid = noteJumpTarget();
        if (!uid) { toast('단원을 먼저 열어 주세요'); return; }
        state.noteAuto = true;
        state.noteKey = null;
        const info = noteKeyInfo(currentNoteKey());
        if (info) state.noteOpen[info.subject.id] = true;
        paintNotePane();
        const area = $('#note-area');
        if (area) { area.focus(); area.setSelectionRange(area.value.length, area.value.length); }
        return;
      }
      const recBtn = e.target.closest('[data-rec]');
      if (recBtn) {
        const kind = recBtn.dataset.rec;
        if (kind === 'later') {
          const r = recommendEntry();
          if (r) { state.data.deferred[r.entry.unit.id] = todayStr(); commit(); toast('나중에로 미뤘습니다 — 7일간 추천에서 빠집니다'); }
        }
        state.recIndex = (state.recIndex || 0) + 1;
        if (!location.hash || location.hash === '#/' || location.hash === '#') {
          $('#main').innerHTML = renderHome();
          $('#crumb').innerHTML = '<b>홈</b>';
          renderTree(); renderOverall(); renderRail();
        } else {
          location.hash = '#/';
        }
        return;
      }
    });

    // ✍️ 오답 탭: 분야 필터 선택
    document.addEventListener('change', (e) => {
      if (e.target.id !== 'wrong-filter') return;
      state.wrongScope = e.target.value || 'all';
      paintWrongPane();
    });

    // 🔧 앱 요청 남기기 (이제 요청 전용 — 태그는 항상 'req')
    document.addEventListener('submit', (e) => {
      if (e.target.id !== 'memo-form') return;
      e.preventDefault();
      const input = $('#memo-input');
      const text = input.value.trim();
      if (!text) return;
      state.data.memo = state.data.memo || [];
      state.data.memo.push({ who: 'me', text, at: nowISO(), tag: 'req' });
      state.data.memo = state.data.memo.slice(-400);
      input.value = '';
      commit();
      renderRail();
      toast('🔧 앱 요청을 남겼어요 — 클피가 클로드에게 전달합니다');
    });

    document.addEventListener('keydown', (e) => {
      if (!$('#lock-screen').hidden) return;
      if (e.key === 'Escape' && state.noteTreeOpen) { toggleNoteTree(false); return; }
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (state.tab === 'slides' && state.unitId) {
        if (e.key === 'ArrowRight') { e.preventDefault(); if ($('#slide-next')) $('#slide-next').click(); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); if ($('#slide-prev') && !$('#slide-prev').disabled) $('#slide-prev').click(); }
      }
    });

    window.addEventListener('hashchange', route);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) pull(false);
    });
    setInterval(() => { if (!document.hidden) pull(false); }, 15000);
  }

  async function loadJSON(url) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error('http ' + res.status);
      return await res.json();
    } catch (e) { return null; }
  }

  async function boot() {
    loadLocal();
    initTheme();
    initLock();
    initGlobalHandlers();
    const [facts, plan] = await Promise.all([loadJSON('data/facts.json'), loadJSON('data/plan.json')]);
    state.facts = facts; state.plan = plan;
    window.STUDY_FACTS = facts;
    renderTree(); renderOverall(); renderRail();
    if (state.unlocked) await route();
    await pull(false);
    if (!state.unlocked) { /* 잠금 화면 상태 유지 */ }
    renderTree(); renderOverall();
    if (state.unlocked) route();
    setSync('saved');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
