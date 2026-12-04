# 📚 sechan study — 세찬님 공부방

세찬님의 **17개 분야 자기계발·전문가 공부 전용 웹앱**입니다.
정적 HTML/CSS/JS 한 벌로 GitHub Pages에 올라가고, 진도·오답·메모·복습 카드는 Supabase 한 행(`board_state.id = 'study'`)으로 폰·노트북이 동기화됩니다.

- 배포 주소: **https://zlaakfh.github.io/sechan-study/**
- 잠금: 4자리 PIN **0823** (화면 잠금용, 저장소는 공개)
- 세찬 보드(`id='main'`)와 같은 Supabase 프로젝트를 쓰지만 **데이터는 완전히 분리**되어 있습니다.

## 17개 분야

| # | 분야 | 범위 |
|---|---|---|
| 0 | ∫ 수학 기초 | 미적분 복습·다변수·선형대수·최소제곱·베이즈 필터·비선형 최소제곱·인자 그래프·리군 SO(3)/SE(3)·ODE/PDE·푸리에·강체역학·기하광학·전자기·수치 |
| 1 | 🧠 AI 원론 | 신경망·역전파·Attention·최적화·생성모델·파운데이션 모델·월드모델 |
| 2 | 🖼️ 비전 · 3D | 전통 CV·영상 복원·2D 검출·MOT·VFM·센서 융합·라이다-카메라 보정·BEV·NeRF·3DGS·SLAM·그래픽스 |
| 3 | 🤖 로봇 공학 | 기구학·동역학·SLAM·계획·MPC·RL·VLA·Sim2Real·Isaac Sim·ROS 2 |
| 4 | ⚡ 전자 · 전기 | 회로·전자회로·신호·제어·상태추정·모터(FOC)·전력전자·전원·EMC |
| 5 | ⚙️ 기계 공학 | 정역학·동역학·재료·열유체·기구학·진동·설계·FEA |
| 6 | 🔌 하드웨어 · 임베디드 | MCU·인터럽트·DMA·CAN/I2C/SPI·MQTT·PTP 시간동기화·RTOS·Jetson·PCB |
| 7 | 💻 소프트웨어 · CS | 자료구조·알고리즘·OS·컴퓨터구조·네트워크·동시성·분산·DB·CUDA |
| 8 | ⌨️ 코딩 실습 | **Python 위주** + 로보틱스·임베디드 맥락의 C++ + git·디버깅·CMake·CI/Docker |
| 9 | 🏛️ 어른 · 시민 교양 | 법·국회·세금·건보료·연금·부동산·노동·통계 |
| 10 | 🗄️ ML · 데이터 엔지니어링 | 파이프라인·라벨링·레이크하우스·피처 스토어·실험관리·서빙·드리프트 |
| 11 | 🌏 영어 · 해외 커리어 | IELTS·스피킹·기술 문서·호주식 이력서·면접·이주 서류 |
| 12 | 🇦🇺 호주 어른 교양 | TFN·소득세·GST·슈퍼·Medicare·임대·비자·면허·노동권 |
| 13 | 📈 경제 · 금융 원론 | 수요공급·금리·물가·환율·경기 사이클·주식/채권·부동산·행동경제 |
| 14 | 🛡️ 시스템 엔지니어링 · 안전 | 요구사항·V모델·FMEA·기능안전(ISO 26262)·무인 산업차량(ISO 3691-4)·검증 |
| 15 | 🚀 1인 제품 · 창업 | 문제 정의·MVP·가격·출시·유입·법인·운영 |
| 16 | 🔭 과학사 | 뉴턴·전자기·열역학·양자·상대성·컴퓨팅·AI 역사 |

## 열린 단원(시범 3개 + 2차 패치)

1. `ai-attention` — Transformer Self-Attention과 역전파 (슬라이드 11 · 시각화 2 · 문제 12 · 코드 3)
2. `cv-3d-transform` — 3D 좌표변환과 카메라 투영 (슬라이드 11 · 시각화 3 · 문제 12 · 코드 2, Python + Eigen C++)
3. `civic-law-health` — 법이 되는 과정 + 건강보험료의 구조 (슬라이드 13 · 시각화 2 · 문제 12 · 코드 2)

나머지 단원은 `예정`으로 트리에 표시되고, 단원 화면에서 **[이 단원 개설 요청]** 을 누르면 클피에게 요청 메모가 남습니다.

## 2026-12-05 2차 업그레이드에서 한 일

- **시범 3단원 오류 45건 패치**: 국민연금 2026 본인 4.75%, 국회법 제86조(체계·자구)·제87조(모든 위원회), 산정특례(암 5%·희귀 10%), 식대 2023년, 좌표 관례(T_cw/T_wc)·역투영 `RᵀK⁻¹p`·왜곡 용어(술통형 k1<0)·쿼터니언 순서·ROS tf 방향, fp16 NaN 원인, KV cache `2nLd`, 한국어 예시 교체 등.
- **`data/facts.json`**: 제도 수치를 날짜 구간으로 외부화. 오늘 날짜 값으로 `{{fact:키}}` 를 자동 치환하고, 2027-01-01부터 장기요양 0.9994%·국민연금 10%·건보 7.19% 동결 값으로 자동 전환. 출처·확인일 표기, 값이 없으면 `⚠ 값 없음`.
- **수학 기초(0번) 독립 분야** 승격 + **현업 직결 단원**(2D 검출·mAP, MOT, CLIP/DINOv2/SAM, MQTT, CUDA, PTP, 라이다-카메라 외보정, ISO 3691-4) + **신규 분야 7개** + **중복 12건 통합**(`mergedInto` 별칭으로 옛 링크 유지) + **Rust 전면 제거**.
- **홈 3카드**: `이어서 학습` / `오늘의 복습 N` / `오늘의 추천 1개`(+`나중에`, `다른 거 보기`). 전체 로드맵은 아래·사이드바에서 그대로 탐색.
- **Leitner 5박스 복습**(1·3·7·16·35일): 오답 자동 편입, `#/review` 페이지, 정답이면 박스 상승·오답이면 박스1.
- **문항 확장**: 보기 셔플(단원+문항 id 시드), 수치 입력(`num`, 허용오차·진단 피드백), 빈칸(`cloze`).
- **모바일**: 슬라이드 좌우 스와이프, 진행 점 확대·모바일 표시, 표 가로 스크롤 래퍼.
- **Supabase 병합 저장**: `push()` 직전 원격을 읽어 단원별 최신 진도(`at`)·slides 합집합·`wrong`/`memo` 합집합·`review` 최신으로 병합.
- **CI**: `.github/workflows/validate.yml` + `scripts/validate.py` — JS 문법, JSON, 커리큘럼/문항 무결성, Python 코드 블록 컴파일·실행(무거운 의존성 제외), facts 토큰 검증.

## 화면 구성

- **좌측**: 17개 분야 트리 + 전체 진도
- **중앙**: 홈 3카드 → 단원 헤더(목표·진도·수치 유효기간) → 탭 `개념 / 시각화 / 문제 / 코딩`
- **우측**: `클피`(대화형 메모) · `오답`(자동 저장) · `정보`(진도·참고자료·제도 수치)
- 모바일(390px): 좌측 트리는 ☰ 드로어, 우측 패널은 본문 아래로, 슬라이드는 스와이프
- 슬라이드는 ← → 키로도 이동, PIN은 🔒 버튼으로 다시 잠급니다.

## 파일 구조

```
index.html
style.css            # 라이트/다크 테마, 3단 레이아웃
config.js            # Supabase 공개 키 + 행 id
app.js               # 라우팅·동기화(병합)·슬라이드/문제·복습·내보내기
viz.js               # 인터랙티브 시각화 7종(왜곡 슬라이더 포함)
data/curriculum.js   # 17개 분야 · 그룹 · 단원 트리(약 257단원) + mergedInto 별칭
data/units.js        # 열린 단원의 목표·문제·참고자료·시각화
data/facts.json      # 제도 수치(날짜 구간·출처·확인일)
data/plan.json       # 6주 학습 계획(오늘의 추천 소스)
content/units/*.md   # 단원 슬라이드 원고(마크다운 + $TeX$ + 코드펜스)
scripts/study.sh     # 클피용 읽기/쓰기 CLI
scripts/validate.py  # CI 검증
.github/workflows/validate.yml
```

## 클피용 CLI

```sh
./scripts/study.sh get          # data + updated_at
./scripts/study.sh data         # data만
./scripts/study.sh progress     # 단원별 진도
./scripts/study.sh wrong        # 오답노트
./scripts/study.sh memo "설명..."    # 클피 답장 추가
./scripts/study.sh put FILE.json     # data 통째 저장 (읽고 고친 뒤)
```

`put`은 행 전체를 덮어쓰므로 반드시 `get`으로 현재 값을 읽고 필요한 부분만 고쳐서 저장합니다. (앱의 `push()`는 원격과 병합하지만 CLI `put`은 병합하지 않습니다.)

## 저장 데이터 구조

```json
{
  "v": 2,
  "progress": { "ai-attention": { "slides": [0,1,2], "best": 8, "total": 12, "attempts": 14, "done": true, "at": "ISO" } },
  "answers": { "ai-attention": { "q1": 0, "q2": 1, "q11": 8 } },
  "wrong": [ { "unitId": "ai-attention", "qid": "q2", "q": "...", "chosenText": "...", "answerText": "...", "at": "ISO" } ],
  "review": { "q2": { "unitId": "ai-attention", "box": 2, "due": "2026-12-08", "at": "ISO" } },
  "deferred": { "cv-lidar": "2026-12-05" },
  "notes": { "ai-attention": "실습 메모" },
  "memo": [ { "who": "me|clpi", "text": "...", "at": "ISO" } ],
  "read": { "memo": "ISO" },
  "last": { "unitId": "ai-attention", "tab": "slides" },
  "savedAt": "ISO"
}
```

## 새 단원 추가하기

1. `data/curriculum.js`의 해당 그룹에 단원을 추가하고 `ready: true` 로 표시
2. `data/units.js`에 목표·문제·참고자료·시각화 키 추가 (`type: 'num'` 은 `answer`·`tol`·`unit`, `type: 'cloze'` 는 `answers: [['정답'], ...]`)
3. `content/units/<id>.md` 작성 — `## 제목`으로 시작하는 슬라이드를 `<!--slide-->` 로 구분, 코드는 ` ```python title="..." ` 펜스
4. 수치가 제도에 걸린 단원이면 `data/facts.json` 에 날짜 구간을 넣고 본문에 `{{fact:키}}` 사용
5. `index.html`의 `?v=` 캐시 버전을 올려 배포

## 검증

```sh
python3 scripts/validate.py    # 로컬(esprima 있으면 문항 AST까지)
```
CI는 main push마다 `node --check` + 위 스크립트를 돌립니다.

## 배포 방식

- GitHub Pages가 `gh-pages` 브랜치를 바라보고 있습니다(브랜치 push로 자동 활성화).
- 내용을 고칠 때: `git push origin main` 후 `git push origin main:gh-pages` (두 브랜치를 맞춰야 사이트에 반영).
- 정적 파일만 쓰므로 빌드 단계가 없습니다. `index.html`의 `?v=` 캐시 버전을 올리면 폰에 남은 옛 화면을 피할 수 있습니다.
- 정적 HTML은 GitHub Pages가 약 10분 캐시하므로, 배포 직후에는 새로고침을 한 번 해야 최신 화면이 보일 수 있습니다.

## 주의

- 저장소가 공개이므로 PIN은 **화면 잠금**일 뿐입니다. 이메일 로그인·RLS는 다음 단계로 미뤘습니다(2차 범위 밖).
- 계좌번호·전화번호·상세 주소·생년월일 같은 민감정보는 넣지 않습니다.
- 제도 수치는 `data/facts.json`의 확인일 기준이며, 매년 바뀝니다. 유효기간이 지나면 단원 헤더에 표시됩니다.
