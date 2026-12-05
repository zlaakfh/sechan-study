#!/bin/sh
# sechan-study 진도·오답·메모 읽기/쓰기 도우미 (Supabase board_state, id='study')
#
#   ./scripts/study.sh get                → data + updated_at (JSON)
#   ./scripts/study.sh data               → data만 보기 좋게 (JSON)
#   ./scripts/study.sh put FILE.json      → FILE.json(data 객체)을 그대로 저장
#   ./scripts/study.sh memo "TEXT"        → 클피(who=clpi) 메모 추가
#   ./scripts/study.sh reply             → stdin에서 읽어 클피 메모로 추가
#   ./scripts/study.sh progress           → 단원별 진도 요약(텍스트)
#   ./scripts/study.sh wrong              → 오답노트 요약(텍스트)
#   ./scripts/study.sh ielts-get          → data.ielts만 보기 좋게 (JSON)
#   ./scripts/study.sh ielts FILE.json    → IELTS 항목(items·vocab·rooms)을 id 기준 병합 저장
#
# 접속 정보는 저장소에 올리지 않는 sechan-study/.supabase.json 에서 읽습니다.
set -e
DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
CFG="$DIR/.supabase.json"
[ -f "$CFG" ] || { echo '{"error":"missing .supabase.json"}'; exit 1; }

URL=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['url'])" "$CFG")
KEY=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['publishable_key'])" "$CFG")
ROW=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1])).get('row_id','study'))" "$CFG")

H1="apikey: $KEY"
H2="Authorization: Bearer $KEY"

get_raw() {
  curl -s "$URL/rest/v1/board_state?id=eq.$ROW&select=data,updated_at" -H "$H1" -H "$H2"
}

case "$1" in
  get)
    get_raw
    ;;
  data)
    get_raw | python3 -c "import json,sys; rows=json.load(sys.stdin); print(json.dumps(rows[0]['data'] if rows else {}, ensure_ascii=False, indent=2))"
    ;;
  put)
    SRC="$2"
    [ -f "$SRC" ] || { echo '{"error":"usage: study.sh put FILE.json"}'; exit 1; }
    BODY=$(python3 - "$SRC" "$ROW" <<'PY'
import json, sys, datetime
data = json.load(open(sys.argv[1]))
if not isinstance(data, dict):
    raise SystemExit('{"error":"data must be a JSON object"}')
now = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
data['savedAt'] = now
print(json.dumps({"id": sys.argv[2], "data": data, "updated_at": now}, ensure_ascii=False))
PY
)
    curl -s -o /dev/null -w '{"status":%{http_code}}\n' -X POST "$URL/rest/v1/board_state" \
      -H "$H1" -H "$H2" -H "Content-Type: application/json" \
      -H "Prefer: resolution=merge-duplicates,return=minimal" \
      --data-binary "$BODY"
    ;;
  memo|reply)
    TEXT="$2"
    if [ "$1" = "reply" ] || [ -z "$TEXT" ]; then TEXT=$(cat); fi
    [ -n "$TEXT" ] || { echo '{"error":"empty memo"}'; exit 1; }
    get_raw > "$DIR/scripts/.study_cur.json"
    python3 - "$TEXT" "$ROW" "$DIR/scripts/.study_cur.json" <<'PY' > "$DIR/scripts/.memo_body.json"
import json, sys, datetime
rows = json.load(open(sys.argv[3]))
data = (rows[0]['data'] if rows else {}) or {}
memo = data.get('memo') or []
now = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
memo.append({"who": "clpi", "text": sys.argv[1], "at": now})
data['memo'] = memo[-400:]
data['savedAt'] = now
print(json.dumps({"id": sys.argv[2], "data": data, "updated_at": now}, ensure_ascii=False))
PY
    rm -f "$DIR/scripts/.study_cur.json"
    curl -s -o /dev/null -w '{"status":%{http_code}}\n' -X POST "$URL/rest/v1/board_state" \
      -H "$H1" -H "$H2" -H "Content-Type: application/json" \
      -H "Prefer: resolution=merge-duplicates,return=minimal" \
      --data-binary @"$DIR/scripts/.memo_body.json"
    rm -f "$DIR/scripts/.memo_body.json"
    ;;
  ielts-get)
    get_raw | python3 -c "
import json,sys
rows=json.load(sys.stdin)
d=(rows[0]['data'] if rows else {}) or {}
print(json.dumps(d.get('ielts') or {}, ensure_ascii=False, indent=2))
"
    ;;
  ielts)
    # FILE.json 의 items/vocab/rooms 를 현재 data.ielts 에 id 기준으로 병합해 저장합니다.
    # 기존 progress·wrong·memo 등 다른 필드는 그대로 두고 ielts만 갱신합니다.
    SRC="$2"
    [ -f "$SRC" ] || { echo '{"error":"usage: study.sh ielts FILE.json"}'; exit 1; }
    get_raw > "$DIR/scripts/.study_cur.json"
    python3 - "$SRC" "$ROW" "$DIR/scripts/.study_cur.json" <<'PY' > "$DIR/scripts/.ielts_body.json"
import json, sys, datetime, hashlib
patch = json.load(open(sys.argv[1]))
if not isinstance(patch, dict):
    raise SystemExit('{"error":"ielts patch must be a JSON object"}')
rows = json.load(open(sys.argv[3]))
data = (rows[0]['data'] if rows else {}) or {}
cur = data.get('ielts') or {}
now = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
AREAS = ('listening', 'speaking', 'reading', 'writing')
KINDS = ('wrong', 'correction', 'feedback', 'note')
ALIAS = {'l': 'listening', 's': 'speaking', 'r': 'reading', 'w': 'writing',
         '리스닝': 'listening', '듣기': 'listening', '스피킹': 'speaking', '말하기': 'speaking',
         '리딩': 'reading', '읽기': 'reading', '라이팅': 'writing', '쓰기': 'writing'}

def h(s):
    return hashlib.sha1(s.encode('utf-8')).hexdigest()[:12]

def norm_area(a):
    a = (a or '').strip().lower()
    if a in AREAS:
        return a
    return ALIAS.get(a, 'general')

def ts(v):
    # 'Z'와 '+09:00'이 섞여도 실제 시간으로 비교
    v = v or ''
    try:
        return datetime.datetime.fromisoformat(v.replace('Z', '+00:00')).timestamp()
    except Exception:
        return float('-inf') if not v else 0.0

out = {
    'updatedAt': now,
    'rooms': list(cur.get('rooms') or []),
    'items': list(cur.get('items') or []),
    'vocab': list(cur.get('vocab') or []),
}
for r in patch.get('rooms') or []:
    if not isinstance(r, dict) or not r.get('url'):
        continue
    if not any((x.get('url') or '') == r['url'] for x in out['rooms']):
        out['rooms'].append(r)

def item_id(x):
    if x.get('id'):
        return str(x['id'])
    base = '|'.join([str(x.get('area', '')), str(x.get('kind', '')),
                     str(x.get('q') or x.get('title') or x.get('mine') or ''), str(x.get('at', ''))])
    return 'i-' + h(base)

idx = {str(x.get('id')): i for i, x in enumerate(out['items']) if x.get('id')}
for it in patch.get('items') or []:
    if not isinstance(it, dict):
        continue
    it = dict(it)
    it['id'] = item_id(it)
    it['area'] = norm_area(it.get('area'))
    if it.get('kind') not in KINDS:
        it['kind'] = 'note'
    if 'done' in it:
        it['done'] = bool(it['done'])
    j = idx.get(it['id'])
    if j is None:
        out['items'].append(it)
        idx[it['id']] = len(out['items']) - 1
    else:
        old = out['items'][j]
        base = it if ts(it.get('at')) >= ts(old.get('at')) else old
        merged = dict(base)
        merged['id'] = it['id']
        # done: 앱에서 '복습 완료 취소'를 누르면 doneAt이 남는다. doneAt이 있는 쪽을 따라
        # 취소가 다음 저장에서 되살아나지 않게 한다(양쪽 다 있으면 더 최근). 없으면 OR.
        if old.get('doneAt') and it.get('doneAt'):
            w = old if ts(old['doneAt']) > ts(it['doneAt']) else it
        elif old.get('doneAt'):
            w = old
        elif it.get('doneAt'):
            w = it
        else:
            w = None
        if w is not None:
            merged['done'] = bool(w.get('done'))
            merged['doneAt'] = w.get('doneAt')
        else:
            merged['done'] = bool(old.get('done') or it.get('done'))
            merged.pop('doneAt', None)
        out['items'][j] = merged

def vocab_id(v):
    if v.get('id'):
        return str(v['id'])
    return 'v-' + h(str(v.get('area', '')) + '|' + str(v.get('word', '')).strip().lower())

vidx = {str(x.get('id')): i for i, x in enumerate(out['vocab']) if x.get('id')}
for v in patch.get('vocab') or []:
    if not isinstance(v, dict) or not v.get('word'):
        continue
    v = dict(v)
    v['id'] = vocab_id(v)
    v['area'] = norm_area(v.get('area'))
    k = vidx.get(v['id'])
    if k is None:
        out['vocab'].append(v)
        vidx[v['id']] = len(out['vocab']) - 1
    else:
        old = out['vocab'][k]
        merged = dict(old)
        merged.update({kk: vv for kk, vv in v.items() if vv not in (None, '')})
        out['vocab'][k] = merged

out['items'] = out['items'][-800:]
out['vocab'] = out['vocab'][-800:]
data['ielts'] = out
data['savedAt'] = now
print(json.dumps({"id": sys.argv[2], "data": data, "updated_at": now}, ensure_ascii=False))
PY
    curl -s -o /dev/null -w '{"status":%{http_code}}\n' -X POST "$URL/rest/v1/board_state" \
      -H "$H1" -H "$H2" -H "Content-Type: application/json" \
      -H "Prefer: resolution=merge-duplicates,return=minimal" \
      --data-binary @"$DIR/scripts/.ielts_body.json"
    rm -f "$DIR/scripts/.study_cur.json" "$DIR/scripts/.ielts_body.json"
    ;;
  progress)
    get_raw | python3 -c "
import json,sys
rows=json.load(sys.stdin)
d=(rows[0]['data'] if rows else {}) or {}
p=d.get('progress') or {}
if not p:
    print('아직 학습 기록이 없습니다.')
else:
    for k,v in sorted(p.items(), key=lambda kv: kv[1].get('at',''), reverse=True):
        print(f\"{k}: 개념 {len(v.get('slides',[]))}장 · 문제 {v.get('best',0)}/{v.get('total',0)} · 완료 {bool(v.get('done'))} · {v.get('at','')[:16]}\")
"
    ;;
  wrong)
    get_raw | python3 -c "
import json,sys
rows=json.load(sys.stdin)
d=(rows[0]['data'] if rows else {}) or {}
w=d.get('wrong') or []
if not w:
    print('오답이 없습니다.')
else:
    for x in w[-30:]:
        print(f\"[{x.get('unitId')}] {x.get('q')}\n   내 답: {x.get('chosenText')} / 정답: {x.get('answerText')} ({x.get('at','')[:16]})\")
"
    ;;
  *)
    echo "usage: study.sh get | data | put FILE.json | memo \"TEXT\" | reply < file | progress | wrong | ielts-get | ielts FILE.json"
    exit 1
    ;;
esac
