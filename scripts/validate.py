#!/usr/bin/env python3
"""sechan-study 자동 검증 (CI + 로컬)

1) data/*.json 문법·구조
2) curriculum.js 단원 id 무결성(중복·별칭·Rust 제거)
3) units.js 문항 무결성(보기 수·정답 범위·num/cloze 형식)
4) content/units/*.md 의 Python 코드 블록 컴파일(가능하면 실행)
5) facts.json 토큰·날짜 커버리지
6) index.html 캐시 버전 일치

의존성 없이 표준 라이브러리만 사용합니다. (esprima는 선택: 있으면 units.js AST 검증)
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
errors = []
warnings = []


def err(msg):
    errors.append(msg)


def warn(msg):
    warnings.append(msg)


def read(path):
    with open(os.path.join(ROOT, path), encoding="utf-8") as f:
        return f.read()


# ── 1. JSON ────────────────────────────────────────────────
def check_json():
    out = {}
    for name in ("data/facts.json", "data/plan.json"):
        try:
            out[name] = json.loads(read(name))
        except Exception as e:
            err(f"{name}: JSON 파싱 실패 — {e}")
    return out


# ── 2. curriculum ──────────────────────────────────────────
def check_curriculum():
    src = read("data/curriculum.js")
    ids = re.findall(r"\bu\('([a-z0-9][a-z0-9-]*)'", src)
    dup = {i for i in ids if ids.count(i) > 1}
    if dup:
        err(f"curriculum.js: 단원 id 중복 — {sorted(dup)}")
    merged = dict(re.findall(r"'([a-z0-9-]+)':\s*'([a-z0-9-]+)'", src.split("mergedInto:")[1].split("},")[0]) if "mergedInto:" in src else [])
    for old, new in merged.items():
        if old in ids:
            err(f"curriculum.js: 통합된 단원 '{old}' 가 트리에 남아 있습니다")
        if new not in ids:
            err(f"curriculum.js: 별칭 '{old}' 의 대상 '{new}' 가 없습니다")
    if len(merged) != 12:
        warn(f"curriculum.js: mergedInto {len(merged)}건 (목표 12건)")
    # Rust 제거
    code_subject = src.split("id: 'cs'")[1].split("id: 'spatial'")[0] if "id: 'cs'" in src else ""
    if re.search(r"Rust|rs-own|rs-error|rs-async|rs-ffi", code_subject, re.I):
        err("curriculum.js: 코딩 실습에 Rust 단원이 남아 있습니다")
    if re.search(r"\bRust\b", src):
        err("curriculum.js: 'Rust' 문자열이 남아 있습니다")
    subjects = re.findall(r"id: '(math|ai|cv3d|robot|ee|mech|hw|cs|spatial|civic|comm|au|sim|sys|prod|sci)'", src)
    if len(subjects) < 16:
        err(f"curriculum.js: 분야 {len(subjects)}개 (목표 16개)")
    if re.search(r"id: 'eng'", src):
        err("curriculum.js: 영어(eng) 분야가 남아 있습니다 — IELTS 전용 앱(sechan-ielts)으로 분리됨")
    return ids, merged, subjects


# ── 3. units.js (esprima 있으면 AST, 없으면 정규식) ────────
def _to_py(node):
    if not isinstance(node, dict):
        return None
    t = node.get("type")
    if t == "Literal":
        return node.get("value")
    if t == "ObjectExpression":
        out = {}
        for pr in node.get("properties", []):
            key = pr.get("key", {})
            k = key.get("name") or key.get("value")
            out[k] = _to_py(pr.get("value"))
        return out
    if t == "ArrayExpression":
        return [_to_py(x) for x in node.get("elements", []) if x is not None]
    if t == "UnaryExpression" and node.get("operator") == "-":
        return -_to_py(node.get("argument"))
    if t == "Identifier":
        return node.get("name")
    return None


def load_units():
    src = read("data/units.js")
    try:
        import esprima  # type: ignore
    except Exception:
        warn("esprima 없음 — units.js 문항은 정규식으로만 확인합니다")
        return None, src
    tree = esprima.parseScript(src)
    found = [None]

    def walk(node):
        if not isinstance(node, dict):
            if isinstance(node, list):
                for x in node:
                    walk(x)
            return
        if node.get("type") == "AssignmentExpression":
            left = node.get("left", {})
            if left.get("type") == "MemberExpression" and left.get("property", {}).get("name") == "STUDY_UNITS":
                found[0] = _to_py(node.get("right"))
        for v in node.values():
            walk(v)

    walk(tree.toDict())
    return found[0], src


def check_units():
    units, src = load_units()
    if units is None:
        if re.search(r"\bRust\b|```rust", src):
            err("units.js: Rust 언급이 남아 있습니다")
        return {}
    for uid, meta in units.items():
        quiz = meta.get("quiz") or []
        seen = set()
        for q in quiz:
            qid = q.get("id")
            if qid in seen:
                err(f"units.js {uid}/{qid}: 문항 id 중복")
            seen.add(qid)
            qt = q.get("type") or "choice"
            if qt == "choice":
                opts = q.get("options") or []
                ans = q.get("answer")
                if not (isinstance(ans, int) and 0 <= ans < len(opts)):
                    err(f"units.js {uid}/{qid}: 정답 index 범위 오류 (answer={ans}, options={len(opts)})")
                if len(opts) < 3:
                    err(f"units.js {uid}/{qid}: 보기가 3개 미만")
            elif qt == "num":
                if not isinstance(q.get("answer"), (int, float)):
                    err(f"units.js {uid}/{qid}: num 문항 answer가 숫자가 아님")
                if not isinstance(q.get("tol"), (int, float)) or q["tol"] < 0:
                    err(f"units.js {uid}/{qid}: num 문항 tol 누락")
            elif qt == "cloze":
                blanks = len(re.findall(r"\[\d+\]", q.get("q") or ""))
                ans = q.get("answers") or []
                if blanks == 0 or blanks != len(ans):
                    err(f"units.js {uid}/{qid}: cloze 빈칸 {blanks}개 / 정답 {len(ans)}개")
            else:
                err(f"units.js {uid}/{qid}: 알 수 없는 문항 type '{qt}'")
            if not (q.get("explain") or "").strip():
                err(f"units.js {uid}/{qid}: 해설 없음")
    if re.search(r"```rust|Rust", src):
        err("units.js: Rust 언급이 남아 있습니다")
    return units


# ── 4. markdown · Python 코드 블록 ─────────────────────────
def check_markdown(units):
    token_ok = set()
    facts = {}
    try:
        facts = json.loads(read("data/facts.json"))["facts"]
        token_ok = set(facts.keys())
    except Exception:
        pass

    files = sorted(os.listdir(os.path.join(ROOT, "content/units")))
    for fn in files:
        if not fn.endswith(".md"):
            continue
        path = "content/units/" + fn
        md = read(path)
        if "<!--slide-->" not in md:
            err(f"{path}: 슬라이드 구분자(<!--slide-->) 없음")
        if re.search(r"```rust", md):
            err(f"{path}: Rust 코드 블록이 남아 있습니다")
        for tok in re.findall(r"\{\{fact:([\w.]+)\}\}", md):
            if facts and tok not in token_ok:
                err(f"{path}: 없는 fact 토큰 '{tok}'")
        for m in re.finditer(r"```python\s*(?:title=\"?([^\"\n]*)\"?)?\s*\n(.*?)```", md, re.S):
            title = (m.group(1) or fn).strip()
            code = m.group(2)
            try:
                compile(code, title, "exec")
            except SyntaxError as e:
                err(f"{path} [{title}]: Python 문법 오류 — {e}")
                continue
            heavy = re.search(r"^\s*(?:import|from)\s+.*\b(torch|numpy|scipy|cv2|eigen)\b", code, re.M)
            if heavy:
                continue  # CI에 무거운 의존성 없음 — 컴파일까지만
            try:
                r = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, timeout=30)
                if r.returncode != 0:
                    err(f"{path} [{title}]: 실행 실패 — {r.stderr.strip().splitlines()[-1] if r.stderr else r.returncode}")
                elif title.startswith("health_premium") and "122020" not in r.stdout.replace(",", ""):
                    err(f"{path} [{title}]: 2026년 본인 합계 122020 이 출력되지 않음 — {r.stdout[:200]}")
            except subprocess.TimeoutExpired:
                warn(f"{path} [{title}]: 실행 30초 초과 — 건너뜀")


# ── 5. facts 날짜 커버리지 ─────────────────────────────────
def check_facts(facts_doc):
    if not facts_doc:
        return
    today = "2026-12-05"
    for key, f in facts_doc.get("facts", {}).items():
        if not f.get("values"):
            err(f"facts.json {key}: values 없음")
            continue
        if not f.get("verified"):
            err(f"facts.json {key}: verified(확인일) 없음")
        hit = [v for v in f["values"] if today >= v["from"] and (not v.get("to") or today <= v["to"])]
        if not hit:
            err(f"facts.json {key}: {today} 기준 값이 없습니다")
        for v in f["values"]:
            if "value" not in v:
                err(f"facts.json {key}: value 없는 구간")


# ── 6. index.html 버전 ─────────────────────────────────────
def check_index():
    html = read("index.html")
    vers = set(re.findall(r"\?v=(\d+)", html))
    if len(vers) > 1:
        err(f"index.html: 캐시 버전이 섞여 있습니다 — {sorted(vers)}")
    if "Rust" in html:
        err("index.html: Rust 언급")


def main():
    facts_doc = check_json()
    ids, merged, subjects = check_curriculum()
    units = check_units()
    check_markdown(units)
    check_facts(facts_doc.get("data/facts.json") if facts_doc else None)
    check_index()

    # 다음 단계 안내
    with open(os.path.join(ROOT, "validate-report.txt"), "w", encoding="utf-8") as f:
        f.write(f"units={len(ids)} subjects={len(subjects)} merged={len(merged)}\n")
        for w in warnings:
            f.write("WARN " + w + "\n")
        for e in errors:
            f.write("ERR  " + e + "\n")

    for w in warnings:
        print("WARN", w)
    for e in errors:
        print("ERR ", e)
    print(f"\n검증: 단원 {len(ids)}개 · 분야 {len(subjects)}개 · 통합 {len(merged)}건 · 오류 {len(errors)} · 경고 {len(warnings)}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
