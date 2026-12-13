/* sechan study — 16개 분야 커리큘럼 트리
 * 분야(subject) → 그룹(group) → 단원(unit). ready:true 인 단원만 콘텐츠가 열려 있고,
 * 나머지는 "예정"으로 표시되어 [개설 요청] 버튼으로 클피·클로드에게 넘길 수 있습니다.
 * 레벨: 기초 → 전공 → 대학원 → 논문
 *
 * 2026-12-05 2차 업그레이드 (수학 0번 분야, 중복 12건 통합, 현업 직결 단원, 신규 분야 7개)
 * 2026-12-06 영어·해외 커리어를 IELTS 전용 앱(sechan-ielts)으로 분리 — 16개 분야
 * 2026-12-13 3차 재편 — 분류 기준을 "질문을 들고 가는 방"으로 통일
 *  - 비전·3D → 인지(무엇인가) / 기하·측위·지도(어디인가)로 재절단, 로봇 공학 → 로봇 제어·계획·학습
 *  - 신규: 기하·측위·지도(spatial), ROS 2·통신·배포(comm, 신규 단원 7), 시뮬레이션·그래픽스(sim)
 *  - 병합: 코딩 실습 → 소프트웨어(cs), ML·데이터 → AI·ML(ai), 경제·금융 → 한국 어른 교양(civic)
 *  - 분야마다 folder(옵시디언 폴더 번호, 고유) · section · order(화면 순서) 필드 추가
 *  - 단원 id는 하나도 바꾸지 않음(진도·오답·메모 그대로)
 * 2026-12-13 4차 — 265단원 전수검토 반영(필수 정리 4건 + 현업 누락 7개 → 270단원)
 *  - 분리: ee-state의 LQR·관측가능성 → 04 제어에 rb-state-space 신설, 09 ee-state는 칼만·센서퓨전만
 *  - 병합: math-em→ee-em, math-rigid→me-dyn, me-rel→sys-reliability (mergedInto 12 → 15)
 *  - 신설: cv-fusion-2d3d(03), rb-state-space(04), hw-embedded-linux(07), cv-imu·sp-gnss·rb-particle-filter(09), comm-urdf·comm-rosbag(11)
 *  - 경계 문구 정리: 푸리에·변환, 강체변환·DH, PCB 레벨 EMI, HIL 3곳, 코덱·광류·PnP 참조
 * 2026-12-13 5차 — 02 AI·ML에 '모델 경량화 · 최적화' 그룹 신설 + ai-quantization(열림)·ai-prune-distill(예정) = 272단원
 *  - 양자화·경량화는 모델 알고리즘·수치 관점이므로 AI·ML, TensorRT 엔진 빌드·캘리브레이터는 07 hw-tensorrt(엔지니어링 절차)
 * 경계 규칙
 *  - 양자화: 정밀도 형식·PTQ/QAT·GPTQ/AWQ의 수치 원리면 AI·ML, TensorRT 엔진 빌드·캘리브레이터·레이어 폴백이면 07 하드웨어
 *  - 인지 vs 기하·측위·지도: 무엇인가(클래스·박스·트랙) vs 어디인가(좌표·자세·변환·거리·지도)
 *  - 통신 vs 임베디드: 상대가 컴퓨터·서버·프로세스면 통신, 센서·MCU·드라이버면 임베디드
 *  - AI·ML vs 배포: 질문의 주어가 모델·데이터면 AI·ML, 컴퓨터·컨테이너·네트워크면 배포
 *  - 카메라: 픽셀 값이 왜 이런가(노출·노이즈·색)면 인지, 프레임이 왜 늦거나 안 오나(캡처·인코딩·대역폭)면 임베디드
 *  - 로봇 학습 vs 시뮬: 정책을 어떻게 학습하나면 로봇, 학습이 도는 세계(씬·물리·센서·랜덤화)면 시뮬
 *  - tf2: 변환 값이 틀리면 기하·측위·지도, 변환이 안 보이거나 늦으면 ROS 2·통신·배포
 */
(function () {
  const u = (id, title, level, desc, extra) => Object.assign({ id, title, level, desc }, extra || {});

  window.STUDY = {
    version: '2026-12-13.4',

    /* 화면 섹션. 분야는 section → order 순으로 표시합니다. */
    sections: [
      { id: 'stack', name: '로봇 스택' },
      { id: 'base', name: '공학·과학 기초' },
      { id: 'life', name: '생활·교양' }
    ],

    /* 옛 단원 id → 통합된 새 단원 id. 옛 링크·북마크가 와도 새 단원으로 보냅니다. */
    mergedInto: {
      'ai-math-la': 'math-linalg',
      'ai-math-prob': 'math-prob',
      'ai-math-opt': 'math-opt',
      'ai-math-num': 'math-num',
      'cv-occupancy': 'rb-map',
      'cv-fusion': 'ee-state',
      'rb-jetson': 'hw-jetson',
      'hw-ros-jetson': 'rb-ros2',
      'rb-rlhf-grpo': 'ai-alignment',
      'cpp-ros2': 'rb-ros2',
      'ee-drive': 'ee-motor',
      'cpp-perf': 'cs-memory',
      'math-em': 'ee-em',
      'math-rigid': 'me-dyn',
      'me-rel': 'sys-reliability'
    },

    subjects: [
      /* ── 01. 수학 기초 ── */
      {
        id: 'math', folder: '01', section: 'base', order: 7,
        icon: '∫', name: '수학 기초', color: '#0d9488',
        desc: '전공을 다시 시작하는 사람을 위한 0번 분야. 중학 수준의 미분·적분에서 출발해 다변수 미적분·최소제곱·베이즈 필터·리군 SO(3)/SE(3)·푸리에까지, 모든 전문 단원이 딛고 서는 바닥.',
        groups: [
          {
            name: '미적분 복습', units: [
              u('math-calc1', '미분·적분 다시 세우기', '기초', '극한·도함수·적분의 정의, 기본 공식, 왜 미분이 "변화율"인지부터.', { mins: 25 }),
              u('math-taylor', '테일러 전개와 근사', '전공', '1차·2차 근사, 오차항, 선형화가 제어·최적화에서 쓰이는 방식.')
            ]
          },
          {
            name: '다변수·벡터 미적분', units: [
              u('math-multivar', '편미분·그래디언트·야코비안', '전공', '다변수 함수의 변화율, 연쇄법칙(행렬 형태), 헤시안과 곡률.', { mins: 30 }),
              u('math-vecintegral', '선적분·면적분·발산·회전', '대학원', '보존장, 그린·가우스·스토크스 정리와 물리적 의미.')
            ]
          },
          {
            name: '선형대수', units: [
              u('math-linalg', '선형대수 for ML·로보틱스', '기초', '벡터공간·기저·사영, 고유값·특이값, SVD와 행렬분해가 신경망·3D에서 하는 일.', { mins: 35 }),
              u('math-lsq', '최소제곱과 정규방정식', '전공', '과결정 문제, 정규방정식, QR·SVD로 푸는 이유, 조건수와 수치 안정성.'),
              u('math-svd-app', 'SVD 정합·Kabsch·PCA', '대학원', '두 점집합의 최적 회전을 SVD로 닫힌 해로 구하기(ICP의 심장), 주성분과 차원축소.')
            ]
          },
          {
            name: '확률·베이즈·정보', units: [
              u('math-prob', '확률·통계 기초', '기초', '확률변수·기대값·분산, 가우시안, 조건부확률과 독립, 표본과 추정.', { mins: 30 }),
              u('math-bayes-filter', '베이즈 정리와 베이즈 필터', '전공', '사후확률 갱신, 마르코프 가정, 예측–보정 두 단계가 칼만필터로 이어지는 구조. 실제 구현(EKF·UKF)은 09 기하·측위·지도.'),
              u('math-info', '정보이론 (엔트로피·KL)', '전공', '엔트로피·교차엔트로피·KL이 손실함수로 바뀌는 과정, perplexity.')
            ]
          },
          {
            name: '최적화', units: [
              u('math-opt', '최적화의 기초', '전공', '볼록성, 경사·헤시안, 제약 최적화와 라그랑주 승수, KKT 조건.', { mins: 30 }),
              u('math-nls', '비선형 최소제곱 (가우스-뉴턴·LM)', '대학원', '잔차 제곱합 최소화, 야코비안 근사, Levenberg–Marquardt의 신뢰영역 감각.'),
              u('math-factor-graph', '인자 그래프 최적화 (pose graph·iSAM)', '대학원', '노드·인자, 희소 야코비안, iSAM·pose graph가 푸는 문제. SLAM 시스템 전체는 09 기하·측위·지도.')
            ]
          },
          {
            name: '리군·미분기하', units: [
              u('math-lie', '리군 SO(3)·SE(3)와 지수사상', '대학원', '회전을 벡터처럼 다루기, exp/log, 왼·오른 섭동과 자코비안(보정·SLAM의 필수).'),
              u('math-manifold', '매니폴드 위의 최적화', '논문', '접공간·리트랙션, 제약을 좌표 대신 구조로 다루는 법.')
            ]
          },
          {
            name: '미분방정식·신호', units: [
              u('math-ode', '상미분방정식과 수치적분', '전공', '1계·2계 ODE, 오일러·RK4, 강성 문제와 시뮬레이션 안정성.'),
              u('math-pde', '편미분방정식 기초', '대학원', '열·파동·라플라스 방정식, 경계조건, 수치해(유한차분).'),
              u('math-fourier', '푸리에·FFT·주파수 관점', '전공', '푸리에 급수·변환, 컨볼루션 정리, 주파수 관점의 신호 분해. 샘플링·필터 설계는 05 디지털 신호처리.')
            ]
          },
          {
            name: '수치·계산', units: [
              u('math-num', '부동소수점과 수치 안정성', '전공', 'float32/bf16, 반올림 오차, 조건수, 언더플로·오버플로, mixed precision이 학습을 망치는 이유.', { mins: 25 })
            ]
          }
        ]
      },

      /* ── 02. AI · ML ── */
      {
        id: 'ai', folder: '02', section: 'base', order: 8,
        icon: '🧠', name: 'AI · ML', color: '#4f46e5',
        desc: '신경망·Attention·생성모델·파운데이션 모델·월드모델의 원리와 연구 방법론, 그리고 모델과 데이터가 계속 돌아가게 하는 MLOps(라벨링·실험·서빙·드리프트)까지. 질문의 주어가 모델·데이터면 이 방.',
        groups: [
          {
            name: '신경망 · 학습 원론', units: [
              u('ai-mlp', '퍼셉트론에서 MLP까지', '기초', '선형 결합 + 비선형성, 표현력(universal approximation), 깊이가 왜 필요한가.'),
              u('ai-backprop', '역전파와 자동미분', '기초', '계산 그래프, 연쇄법칙, 역모드 자동미분, gradient check를 손으로 해 보기.'),
              u('ai-cv-cnn', 'CNN과 귀납적 편향', '전공', '합성곱·풀링·수용영역, 파라미터 공유, CNN이 이미지에서 강한 이유와 한계.'),
              u('ai-train', '학습 안정화: 초기화·정규화·학습률', '전공', 'Xavier/He, BatchNorm/LayerNorm, dropout, warmup, gradient clipping.'),
              u('ai-attention', 'Transformer Self-Attention', '전공', 'Q·K·V, scaled dot-product, √d_k, mask, multi-head, softmax 역전파까지 유도.', { ready: true, mins: 45 }),
              u('ai-optim2', '최적화 심화: SGD·Adam·스케줄링', '전공', '모멘텀·적응적 학습률, AdamW의 weight decay, LR schedule과 일반화의 관계.')
            ]
          },
          {
            name: '생성모델 · 확률모델', units: [
              u('ai-vae', 'VAE와 잠재변수 모델', '대학원', 'ELBO 유도, 재매개화 트릭, posterior collapse.'),
              u('ai-gan', 'GAN과 적대적 학습', '대학원', 'minimax 목적함수, 모드 붕괴, WGAN·스펙트럴 정규화.'),
              u('ai-diffusion', 'Diffusion · Flow Matching', '대학원', '노이즈 스케줄, score matching, DDIM, 확률흐름 ODE.'),
              u('ai-ar-lm', '자기회귀 언어모델', '대학원', '다음 토큰 예측, perplexity, 샘플링(temperature·top-p), 긴 문맥.')
            ]
          },
          {
            name: '파운데이션 모델 · LLM', units: [
              u('ai-pretrain', '사전학습과 스케일링 법칙', '대학원', '데이터·연산·파라미터의 멱법칙, Chinchilla 최적점, 데이터 품질과 커리큘럼.'),
              u('ai-llm-arch', 'LLM 아키텍처 심화', '대학원', 'MoE·GQA/MQA, RoPE·ALiBi, FlashAttention, KV cache와 서빙 비용.'),
              u('ai-alignment', '정렬: SFT · RLHF · DPO · GRPO', '대학원', '보상모델, PPO, DPO의 목적함수, GRPO와 추론모델 학습.'),
              u('ai-multimodal', '멀티모달 (VLM·오디오·비디오)', '대학원', '비전 인코더-LLM 연결, 이미지 토큰화, 크로스모달 정렬과 환각.'),
              u('ai-agents', '에이전트 · 툴 사용 · 추론', '대학원', 'ReAct, 플래닝, 툴 호출, 장기기억, 평가(에이전트 벤치마크).'),
              u('ai-eval', '평가와 벤치마크 설계', '논문', '데이터 오염, 벤치마크 포화, human eval, 통계적 유의성.')
            ]
          },
          {
            name: '모델 경량화 · 최적화', units: [
              u('ai-quantization', '모델 양자화 · 경량화 최적화', '대학원', 'FP32/FP16/BF16/INT8/INT4(NF4) 정밀도, PTQ·QAT·캘리브레이션, 이상치와 채널 단위 스케일, GPTQ·AWQ·SmoothQuant·KV cache 양자화, 그리고 온보드 Jetson에서 INT4가 오히려 느려지고 눈이 머는 역효과와 검증 게이트까지.', { ready: true, mins: 55 }),
              u('ai-prune-distill', '프루닝 · 지식 증류 · 조건부 연산', '대학원', '비구조적·구조적 프루닝, 희소성과 하드웨어 이득의 간극, 증류 손실과 특징 정렬, 조기 종료·MoE 라우팅·토큰 병합으로 계산량 자체를 줄이는 법.')
            ]
          },
          {
            name: 'World Model · 물리 예측', units: [
              u('ai-wm-intro', 'World Model 원론', '대학원', '잠재 상태·전이·관측 모델, 예측 기반 표현학습, model-based RL과의 연결.'),
              u('ai-wm-jepa', 'JEPA 계열 (예측 표현학습)', '논문', '표현공간에서의 예측, 붕괴 방지, I-JEPA·V-JEPA·JEPA4R.'),
              u('ai-wm-video', '비디오 생성 월드모델', '논문', 'Genie·Dreamer·비디오 확산, 시간적 일관성, 상호작용 가능한 세계.'),
              u('ai-wm-physics', '물리·시공간 예측', '논문', '강체·유체 근사, 접촉 예측, 시뮬레이터와의 하이브리드, Sim2Real 갭.')
            ]
          },
          {
            name: '연구 방법론 · 논문', units: [
              u('ai-research-method', '연구 방법론과 논문 작성', '대학원', '연구 질문·가설, 선행연구 한계 찾기, Ablation 설계, 오차 분석, Research Proposal, 교수 컨택과 호주 MPhil 지원.', { ready: true, mins: 55 })
            ]
          },
          {
            name: 'ML 데이터', units: [
              u('mle-pipeline', '데이터 파이프라인 설계', '전공', '수집·정제·검증, 배치와 스트림, 멱등성과 재처리.'),
              u('mle-label', '라벨링 · 데이터 품질', '전공', '가이드라인, 어노테이터 간 일치도, 롱테일과 클래스 불균형.'),
              u('mle-storage', 'Parquet · 레이크하우스', '전공', '컬럼 저장, 파티셔닝, 스키마 진화, 쿼리 비용.'),
              u('mle-feature', '피처 스토어 · 학습/서빙 일관성', '대학원', '오프라인·온라인 피처, 시간 누설(temporal leakage), 백필.')
            ]
          },
          {
            name: 'ML 운영 (MLOps)', units: [
              u('mle-experiment', '실험 관리 · 재현성', '전공', '시드·버전·설정 고정, MLflow/W&B, 데이터 스냅샷.'),
              u('mle-orchestration', '오케스트레이션 (Airflow · Prefect)', '전공', 'DAG, 재시도, 백필, 의존성과 알림.'),
              u('mle-serving', '서빙 · 지연 · 비용', '대학원', '배치/온라인 추론, 배치화, 캐시, GPU 공유, 콜드 스타트.'),
              u('mle-drift', '모니터링 · 드리프트', '대학원', '데이터/개념 드리프트, 성능 저하 감지, 재학습 트리거, 롤백.')
            ]
          }
        ]
      },

      /* ── 03. 인지 (Perception) ── */
      {
        id: 'cv3d', folder: '03', section: 'stack', order: 1,
        icon: '👁️', name: '인지 (Perception)', color: '#0891b2',
        desc: '"이게 무엇인가"에 답하는 방. 영상의 형성과 품질(저조도·분진·HDR), 2D 검출·추적·비전 파운데이션 모델, BEV·3D 검출·6DoF 포즈, 2D↔3D 센서 퓨전까지. 좌표·자세·변환이 나오면 기하·측위·지도로.',
        groups: [
          {
            name: '[2D] 영상 기초', units: [
              u('cv-image', '영상의 형성과 색', '기초', '센서·노출·색공간, 픽셀과 샘플링, 톤과 화이트밸런스.'),
              u('cv-filter', '필터링과 엣지', '기초', '컨볼루션, 가우시안·소벨, Canny, 주파수 관점의 필터.')
            ]
          },
          {
            name: '[2D] 영상 품질 · 극한환경', units: [
              u('cv-restore-intro', '영상 복원 개론', '전공', '노이즈·블러·압축 열화 모델, 역문제와 정규화.'),
              u('cv-denoise', 'Denoising (전통 → 딥러닝)', '전공', 'BM3D, 노이즈 추정, CNN·Transformer denoiser, RAW 도메인.'),
              u('cv-deblur', 'Deblur · Dehaze · 저조도', '대학원', '블러 커널 추정, 비전형 역문제, 저조도 노이즈와 ISP 파이프라인.'),
              u('cv-hdr', 'HDR · 톤매핑 · ISP', '전공', '노출 합성, 톤 커브, 디모자이크·색보정, 실시간 ISP 구조.'),
              u('cv-sr', 'Super-Resolution', '대학원', '업샘플링·역합성곱, 지각 품질(PSNR vs LPIPS), 실제 열화 대응.')
            ]
          },
          {
            name: '[2D] 인식 · 추적', units: [
              u('cv-det2d', '2D 검출과 평가지표 (mAP·PR)', '전공', 'IoU·precision/recall, PR 곡선과 AP, mAP@0.5:0.95, 오검출 유형 분류와 임계값 선택.'),
              u('cv-mot', '다중객체추적 (MOT)', '대학원', '검출-추적 파이프라인, Kalman+Hungarian(SORT), ByteTrack, HOTA·MOTA·IDF1.'),
              u('cv-vfm', '비전 파운데이션 모델 (CLIP·DINOv2·SAM)', '대학원', '대조학습 임베딩, 자기지도 표현, 프롬프트 분할, 특징 재사용과 파인튜닝 전략.')
            ]
          },
          {
            name: '[3D] 인식 · BEV · 포즈', units: [
              u('cv-bev', 'BEV 인식', '대학원', 'BEV 투영(LSS·BEVFormer), 멀티카메라-라이다 통합, 점유 격자.'),
              u('cv-det3d', '3D 객체 검출', '대학원', '앵커·중심점 기반 검출, 포인트 특징, 추적과 융합.'),
              u('cv-pose6d', '6DoF 포즈 추정', '대학원', 'PnP, 특징/학습 기반, 대칭 물체, 손·물체 포즈. PnP의 기하 원리는 09 기하·측위·지도.'),
              u('cv-seg3d', '3D 세그멘테이션 (포인트클라우드 분할)', '대학원', 'PointNet++·MinkUNet·Cylinder3D·PTv3, 포인트/복셀 기반 3D 의미 분할과 2D→3D 투영 대비 장단점.'),
              u('cv-fusion-2d3d', '2D↔3D 센서 퓨전 (세그멘테이션 → 포인트 라벨링)', '대학원', '2D 검출·세그멘테이션을 포인트클라우드에 투영해 3D 라벨·상차 좌표로 바꾸는 파이프라인, 외부보정·시간동기 오차가 좌표에 미치는 영향, 2D/3D 융합 검증.')
            ]
          }
        ]
      },

      /* ── 04. 로봇 제어 · 계획 · 학습 ── */
      {
        id: 'robot', folder: '04', section: 'stack', order: 3,
        icon: '🦾', name: '로봇 제어 · 계획 · 학습', color: '#7c3aed',
        desc: '"어떻게 움직이나"에 답하는 방. 기구학·동역학, 고전·최적 제어, 경로계획과 자율주행 스택, RL·모방학습·VLA로 정책을 학습하는 법까지. 학습이 도는 세계(씬·물리·센서·합성데이터)는 시뮬레이션·그래픽스로.',
        groups: [
          {
            name: '기구학 · 동역학', units: [
              u('rb-transform', '강체변환과 DH 파라미터', '기초', '강체변환의 합성, 동차변환, DH 규약으로 로봇 팔 모델링. 회전·투영 기초는 09 기하·측위·지도.'),
              u('rb-fk', '정기구학', '전공', '관절각→말단 자세, 프레임 체인, 수치 검증.'),
              u('rb-ik', '역기구학', '전공', '해석해 vs 수치해(뉴턴·자코비안), 다중해와 특이점.'),
              u('rb-jacobian', '자코비안과 특이점', '전공', '속도 매핑, 힘 전달, 특이점 근처 거동과 damping.'),
              u('rb-dynamics', '로봇 동역학', '대학원', '라그랑주·뉴턴-오일러, 관성행렬, 중력·코리올리 보상.'),
              u('rb-force', '임피던스 · 힘 제어', '대학원', '힘/토크 제어, 어드미턴스, 접촉 작업과 안전.')
            ]
          },
          {
            name: '제어', units: [
              u('ee-control', '제어공학 (고전)', '전공', '전달함수, 안정도, PID, 보드선도와 실제 튜닝.'),
              u('rb-state-space', '상태공간 · LQR · 관측가능성', '대학원', '상태공간 표현, 가제어·가관측, 극점 배치, LQR·리카티 방정식, 칼만필터와의 쌍대성.'),
              u('rb-mpc', 'MPC · WBC', '대학원', '예측 지평, 제약 최적화, 전신 제어와 접촉 힘 분배.')
            ]
          },
          {
            name: '계획 · 자율주행', units: [
              u('rb-plan', '경로계획 (A* · RRT · OMPL)', '전공', '격자/샘플링 기법, 운동학 제약, 동적 장애물.'),
              u('rb-ad', '자율주행 스택', '대학원', '인지-측위-판단-제어 파이프라인, 안전 설계, 시뮬레이션 검증.'),
              u('rb-e2e-ad', 'End-to-End 자율주행 · 월드 모델', '논문', '모듈형 스택의 정보 손실·오차 누적 vs UniAD·FSD 스타일 멀티카메라→BEV/Occupancy→궤적, 월드 모델 폐루프 검증과 블랙박스 안전성.', { ready: true, mins: 55 })
            ]
          },
          {
            name: '로봇 학습', units: [
              u('rb-rl-basic', 'RL 기초 (MDP · 벨만)', '전공', '상태·행동·보상, 가치함수, 벨만 방정식, 탐험과 이용.'),
              u('rb-rl-pg', '정책경사 (REINFORCE · PPO)', '대학원', '정책 그래디언트 정리, advantage, clip, 연속 행동.'),
              u('rb-rl-off', '오프폴리시 (SAC · TD3)', '대학원', 'Q-learning의 연속 확장, replay, 안정화 트릭.'),
              u('rb-rl-model', '모델기반 RL · 월드모델', '대학원', '학습된 모델로 계획, Dreamer, 모델 오차 누적.'),
              u('rb-il', '모방학습 (ACT · Diffusion Policy)', '대학원', '텔레오퍼레이션 데이터, 행동 청크, 확산 정책.'),
              u('rb-vla', 'VLA (RT-2 · π0 · OpenVLA)', '논문', '비전-언어-행동 모델, 행동 토큰화, 일반화와 안전.')
            ]
          }
        ]
      },

      /* ── 05. 전자 · 전기 ── */
      {
        id: 'ee', folder: '05', section: 'base', order: 9,
        icon: '⚡', name: '전자 · 전기', color: '#d97706',
        desc: '회로이론·전자회로에서 신호와 시스템, 모터 제어(FOC), 전력전자·전원 설계까지 — 하드웨어를 직접 다루는 전기적 기초.',
        groups: [
          {
            name: '회로 · 전자', units: [
              u('ee-circuit', '회로이론 (DC · AC)', '기초', '키르히호프 법칙, 테브난, 과도응답, 페이저와 임피던스.'),
              u('ee-analog', '전자회로 (다이오드·BJT·MOSFET)', '전공', '소신호 모델, 바이어스, 증폭기, 스위칭 소자.'),
              u('ee-opamp', 'OPAMP · 아날로그 설계', '전공', '연산증폭기 응용, 필터, 노이즈, 센서 신호 조정.'),
              u('ee-digital', '디지털 논리 · FPGA', '전공', '조합/순차 논리, 타이밍, HDL, FPGA 구현 흐름. 보드 타이밍·전원은 07 하드웨어·임베디드.'),
              u('ee-em', '전자기학', '전공', '전하·전류·유도 직관에서 맥스웰 방정식·전송선·안테나까지, 접지와 노이즈.')
            ]
          },
          {
            name: '신호 · 구동', units: [
              u('ee-signal', '신호와 시스템 (푸리에·라플라스)', '전공', 'LTI 시스템, 주파수 응답, 변환의 의미와 응용. 샘플링·필터 구현은 디지털 신호처리.'),
              u('ee-dsp', '디지털 신호처리', '전공', '샘플링·에일리어싱, FIR/IIR, FFT, 실시간 필터 구현. 변환의 수학적 바탕은 01 수학 기초.'),
              u('ee-motor', '모터 제어 (FOC · BLDC/PMSM)', '대학원', 'd-q 변환, 전류 루프, 엔코더·홀센서, 토크 리플, 구동계 매칭과 백래시.')
            ]
          },
          {
            name: '전력 · 전원', units: [
              u('ee-power', '전력전자 (컨버터·인버터)', '대학원', '벅·부스트, PWM, 스위칭 손실, 데드타임.'),
              u('ee-smps', 'SMPS · 전원 설계', '전공', '토폴로지 선택, 인덕터·커패시터, 리플, 열 설계.'),
              u('ee-battery', '배터리 · BMS', '전공', '셀 특성, 충방전, SOC/SOH 추정, 보호회로.'),
              u('ee-emc', 'EMC · 접지 · 차폐', '대학원', '방사·전도 노이즈, 그라운드 루프, 케이블 처리 — 현장 배선 기준. PCB 임피던스는 07 신호무결성.')
            ]
          }
        ]
      },

      /* ── 06. 기계 공학 ── */
      {
        id: 'mech', folder: '06', section: 'base', order: 10,
        icon: '⚙️', name: '기계 공학', color: '#0f766e',
        desc: '정역학·동역학·재료에서 기구학·진동, 설계·FEA까지 — 로봇과 기계를 물리적으로 이해하고 계산하는 힘.',
        groups: [
          {
            name: '기초 역학', units: [
              u('me-stat', '정역학', '기초', '힘·모멘트 평형, 트러스·프레임, 마찰, 무게중심.'),
              u('me-dyn', '동역학', '전공', '입자·강체 운동, 관성텐서·각운동량, 뉴턴-오일러, 에너지·운동량, 충돌.'),
              u('me-solid', '재료역학', '전공', '응력·변형률, 굽힘·비틀림, 좌굴, 피로.'),
              u('me-thermo', '열역학', '전공', '상태량, 사이클, 열전달 기초, 발열과 냉각 설계. 소비전력 예산·스로틀은 07 전력·발열 설계.'),
              u('me-fluid', '유체역학 기초', '전공', '베르누이, 점성, 관내 유동, 유압 액추에이터.')
            ]
          },
          {
            name: '기구 · 진동', units: [
              u('me-kine', '기구학 (링크·캠·기어)', '전공', '자유도, 4절 링크, 캠 프로파일, 기어열 설계.'),
              u('me-vib', '기계진동', '대학원', '1·다자유도 진동, 고유진동수, 감쇠, 공진 회피.'),
              u('me-mech-design', '로봇 메커니즘 설계', '대학원', '직렬·병렬 구조, 구동 배치, 백드라이버빌리티, 강성.'),
              u('me-mbd', '멀티바디 동역학', '대학원', '구속 조건, 접촉, 시뮬레이션 안정성 — Isaac·물리엔진 접촉 솔버와 연결.')
            ]
          },
          {
            name: '설계 · 제작', units: [
              u('me-tol', '기계설계 · 공차', '전공', '치수공차·끼워맞춤, GD&T, 조립성과 원가.'),
              u('me-cad', 'CAD · 도면', '기초', '3D 모델링, 2D 도면, BOM, 제작 발주.'),
              u('me-fea', 'FEA (유한요소)', '대학원', '요소·메시, 경계조건, 응력 집중, 해석 결과 읽기.'),
              u('me-material', '재료 · 가공', '전공', '금속·플라스틱 선택, CNC·3D프린팅, 표면처리.')
            ]
          }
        ]
      },

      /* ── 07. 하드웨어 · 임베디드 ── */
      {
        id: 'hw', folder: '07', section: 'stack', order: 6,
        icon: '🔌', name: '하드웨어 · 임베디드', color: '#be123c',
        desc: 'MCU·인터럽트·DMA에서 CAN/I2C/SPI, RTOS와 임베디드 리눅스(Yocto·드라이버), Jetson 엣지 AI, 센서 데이터 파이프라인(GStreamer·코덱·PTP 시간동기), PCB·신호무결성까지 — 코드가 실제로 돌아가는 몸체. 통신 상대가 컴퓨터·서버면 ROS 2·통신·배포로.',
        groups: [
          {
            name: 'MCU 기초', units: [
              u('hw-mcu', 'MCU 아키텍처 · 메모리맵', '기초', '코어·주변장치·플래시, 레지스터, 스타트업 코드.'),
              u('hw-gpio', 'GPIO · 인터럽트', '기초', '풀업/풀다운, 디바운싱, ISR 설계와 우선순위.'),
              u('hw-timer', '타이머 · PWM · ADC', '전공', '프리스케일러, 캡처·비교, PWM 해상도, ADC 노이즈.'),
              u('hw-dma', 'DMA · 링버퍼', '전공', '전송 경로, 캐시 일관성, 더블 버퍼링, CPU 부하 측정.'),
              u('hw-lowpower', '저전력 설계', '전공', '슬립 모드, 전력 예산, 웨이크업 소스.')
            ]
          },
          {
            name: '통신 버스 · IoT', units: [
              u('hw-uart', 'UART · I2C · SPI', '기초', '타이밍, 풀업, 클럭 극성, 디버깅과 노이즈.'),
              u('hw-can', 'CAN · CAN-FD · J1939', '전공', '중재, 프레임 구조, 오류 처리, 차량·로봇 버스 설계.'),
              u('hw-ethercat', 'EtherCAT · 산업용 통신', '대학원', '실시간 사이클, 분산 클럭, 모션 제어 연동.'),
              u('hw-wireless', '무선 (BLE · LoRa · Wi-Fi)', '전공', '링크 버짓, 지연, 페어링, 현장 간섭.'),
              u('hw-debug', '시리얼 디버깅 · 계측', '전공', '로직 분석기, 오실로스코프, 프로토콜 디코딩.')
            ]
          },
          {
            name: 'RTOS · 임베디드 리눅스 · 펌웨어', units: [
              u('hw-rtos', 'RTOS (FreeRTOS · Zephyr)', '전공', '태스크·스케줄링, 뮤텍스, 우선순위 역전, 지연 측정.'),
              u('hw-embedded-linux', '임베디드 리눅스 (Yocto · 디바이스 트리 · 커널 모듈 · V4L2)', '대학원', 'BSP·Yocto 빌드, 디바이스 트리로 카메라·버스 활성화, 커널 모듈, V4L2 캡처와 드라이버 디버깅 — 젯슨 현장의 바닥.'),
              u('hw-boot', '링커 · 부트로더 · OTA', '대학원', '메모리 배치, 리로케이션, A/B 업데이트, 롤백.'),
              u('hw-test', '펌웨어 테스트 · JTAG', '전공', 'HIL(펌웨어·ECU 단위), 유닛 테스트, 브레이크포인트, 폴트 분석. 검증 환경 구축은 14, 합격 기준·증거는 15.'),
              u('hw-cpp', '임베디드 C/C++ 패턴', '전공', 'volatile, 정적 할당, 상태머신, HAL 추상화.')
            ]
          },
          {
            name: '엣지 AI · Jetson', units: [
              u('hw-jetson', 'Jetson 플랫폼 (Orin · JetPack)', '전공', '보드 구성, 전력 모드, 카메라·PCIe, 열 설계, TensorRT 배포.'),
              u('hw-tensorrt', 'TensorRT · 양자화', '대학원', '그래프 최적화, FP16/INT8, 정확도-속도 트레이드오프.'),
              u('hw-thermal', '전력 · 발열 설계', '전공', '소비전력 예산, 방열, 스로틀링 대응.')
            ]
          },
          {
            name: '센서 데이터 파이프라인', units: [
              u('hw-gstreamer', '센서 파이프라인 (GStreamer)', '전공', '카메라 캡처, 인코딩, 지연 최소화, 멀티스트림.'),
              u('cv-codec', '압축 · 코덱 (VVC · AV1)', '대학원', '변환·양자화·엔트로피 코딩, 화질 지표, 비디오 스트리밍. 코덱 내부 원리는 05 신호·DSP.'),
              u('hw-ptp', '센서 시간동기화 (PTP·gPTP)', '대학원', '하드웨어 타임스탬프, 클럭 드리프트와 보정, 카메라·라이다·IMU 동기, 지연 측정.')
            ]
          },
          {
            name: '보드 · 신호', units: [
              u('hw-pcb', 'PCB 설계 · 임피던스', '대학원', '스택업, 차동쌍, 리턴 패스, 레이아웃 리뷰.'),
              u('hw-si', '신호무결성 · EMC', '대학원', '반사·크로스토크, 아이패턴, PCB 레벨 EMI 대책. 케이블·접지·차폐는 05 EMC.'),
              u('hw-power', '전원 시퀀싱 · 보호회로', '전공', 'LDO·DC-DC, 인러시, ESD·과전류 보호.'),
              u('hw-sensor', '센서 인터페이스', '전공', '아날로그·디지털 센서, 캘리브레이션, 노이즈 대책.')
            ]
          }
        ]
      },

      /* ── 08. 소프트웨어 (CS · Python · C++) ── */
      {
        id: 'cs', folder: '08', section: 'base', order: 11,
        icon: '💻', name: '소프트웨어 (CS · Python · C++)', color: '#2563eb',
        desc: '자료구조·알고리즘·컴퓨터구조·OS·동시성 같은 컴공 과목과 Python·로보틱스 C++ 실습, git·디버거 같은 개발 도구까지 — 코드를 쓰는 모든 것. 현장에 올리는 도구(Docker·CI)는 ROS 2·통신·배포로.',
        groups: [
          {
            name: '기초', units: [
              u('cs-ds', '자료구조', '기초', '배열·해시·트리·힙·그래프, 실제 라이브러리 구현과 복잡도.'),
              u('cs-algo', '알고리즘', '전공', '정렬·탐색·DP·그리디·그래프, 증명과 복잡도 분석.'),
              u('cs-discrete', '이산수학', '기초', '논리·집합·관계·귀납법, 확률과 조합.')
            ]
          },
          {
            name: '시스템 · GPU', units: [
              u('cs-arch', '컴퓨터구조', '전공', '파이프라인, 캐시 계층, 명령어 집합, 메모리 모델.'),
              u('cs-os', '운영체제', '전공', '프로세스·스케줄링, 가상메모리, 파일시스템, 시스템 콜.'),
              u('cs-compiler', '컴파일러', '대학원', '어휘·구문 분석, 중간표현, 최적화, 코드 생성.'),
              u('cs-memory', '메모리 · 캐시 · 성능', '전공', '지역성, 캐시 미스, false sharing, 메모리 정렬, SIMD·프로파일링.'),
              u('cs-perf', '성능 프로파일링', '전공', '프로파일러 사용, 병목 찾기, 측정 기반 최적화.'),
              u('cs-cuda', 'CUDA · GPU 프로그래밍', '대학원', 'SIMT, 워프·점유율, 공유메모리, coalescing, 커널 최적화와 프로파일링.')
            ]
          },
          {
            name: '동시성 · 분산 · DB', units: [
              u('cs-concurrency', '동시성 · 병렬', '전공', '락·원자성·메모리 배리어, 스레드 풀, 레이스 디버깅.'),
              u('cs-dist', '분산 시스템', '대학원', '합의(Raft), 복제, 일관성 모델, 장애 허용.'),
              u('cs-db', '데이터베이스', '전공', '정규화, 인덱스, 트랜잭션·격리수준, 쿼리 계획.')
            ]
          },
          {
            name: 'Python', units: [
              u('py-basic', 'Python 기초', '기초', '자료형·함수·클래스, 예외, 가상환경과 패키지.'),
              u('py-numpy', 'NumPy · Pandas', '전공', '벡터화, 브로드캐스팅, 데이터프레임, 성능 함정.'),
              u('py-auto', '스크립트 자동화', '전공', '파일·크롤링·API 호출, 스케줄링, 로그 설계.'),
              u('py-quality', '타입힌트 · 테스트', '전공', 'mypy, pytest, fixture, 리팩터링 안전망.'),
              u('py-async', '비동기 · 동시성 (asyncio)', '대학원', '이벤트 루프, 태스크, 큐, 센서 스트림 처리와 백프레셔.'),
              u('py-cli', 'CLI · 패키징 · 배포', '전공', 'argparse/typer, pyproject, 휠 빌드, 실행 환경 고정.')
            ]
          },
          {
            name: 'C++ (로보틱스 · 임베디드 맥락)', units: [
              u('cpp-basic', 'C++ 기초 문법', '기초', '타입·참조·포인터, 함수, 클래스, 컴파일과 링크.'),
              u('cpp-modern', '모던 C++ (RAII · 스마트포인터)', '전공', '이동 의미론, unique_ptr/shared_ptr, 람다, const 정확성.'),
              u('cpp-stl', 'STL · 템플릿', '전공', '컨테이너·이터레이터·알고리즘, 템플릿과 concepts.'),
              u('cpp-build', 'CMake · 빌드 시스템', '전공', '타깃·의존성, 크로스 컴파일, 디버그/릴리즈 설정.')
            ]
          },
          {
            name: '개발 · 품질', units: [
              u('cs-se', '소프트웨어공학 · 테스트', '전공', '설계 원칙, 리팩터링, 테스트 전략, 코드 리뷰.'),
              u('cs-security', '보안 기초', '전공', '암호 기초, 인증·인가, 취약점 유형, 시크릿 관리.'),
              u('git-basic', 'git · 협업 워크플로', '기초', '브랜치·머지·리베이스, PR 리뷰, 충돌 해결.'),
              u('dbg-basic', '디버깅 (gdb · lldb · pdb)', '전공', '브레이크포인트, 메모리 검사, 코어 덤프 분석.'),
              u('pybind', 'pybind11 · 파이썬-C++ 바인딩', '대학원', 'C++ 성능을 파이썬에서, GIL과 데이터 공유.')
            ]
          }
        ]
      },

      /* ── 09. 기하 · 측위 · 지도 ── */
      {
        id: 'spatial', folder: '09', section: 'stack', order: 2,
        icon: '🧭', name: '기하 · 측위 · 지도', color: '#0369a1',
        desc: '"이게 어디 있나"에 답하는 방. 센서 원리와 카메라 모델, 캘리브레이션·시간동기, 다시점 기하, 상태추정과 SLAM, 지도 표현과 NeRF·3DGS까지 — 측위와 지도는 한 방.',
        groups: [
          {
            name: '센서 원리', units: [
              u('cv-lidar', '라이다 원리와 포인트클라우드', '전공', 'ToF·회전형/솔리드스테이트, 반사율, 왜곡 보정, 클라우드 정렬.'),
              u('cv-radar-event', '레이더 · 이벤트 카메라', '대학원', 'FMCW 레이더, 도플러, 이벤트 센서의 비동기 특성과 재구성.'),
              u('cv-imu', 'IMU 원리 · 바이어스 · 노이즈 모델', '전공', '가속도·자이로 측정 원리, 바이어스·랜덤워크, 알란 분산, 실내 캘리브레이션과 VIO·SLAM에서의 쓰임.'),
              u('sp-gnss', 'GNSS · RTK · 좌표계 (UTM·지오이드)', '전공', '위성 측위 원리, RTK 보정, 위경도↔UTM↔로봇 좌표 변환, 야외·광산 측위와 라이다 지도 정합.')
            ]
          },
          {
            name: '카메라 모델', units: [
              u('math-optics', '기하광학 — 렌즈·수차·조리개', '전공', '굴절·결상, 초점거리와 화각, 구면수차·색수차, 피사계심도.'),
              u('cv-3d-transform', '3D 좌표변환과 카메라 투영', '전공', '회전행렬·쿼터니언·SE(3), 핀홀 투영·왜곡·역투영, 좌표계 관례(Python + Eigen C++).', { ready: true, mins: 45 }),
              u('cv-calib', '카메라 캘리브레이션과 왜곡', '전공', '핀홀 모델, 내부·외부 파라미터, 방사·접선 왜곡, 체커보드 실습.')
            ]
          },
          {
            name: '다중 센서 보정', units: [
              u('cv-lidar-cam-calib', '라이다-카메라 외부보정', '대학원', '체커보드·평면 기반 초기값, 점-투영 최적화, 리군 섭동, 재투영 오차 검증.'),
              u('cv-extrinsic-calib', '이종 센서 · 시간동기 외부보정', '대학원', '카메라-라이다-IMU-휠 사이 R·t(SE(3))와 시간 오프셋, 타겟 PnP·평면 교차 vs 타겟리스 Hand-Eye AX=XB, 상호정보량 정합, 지게차 레버암·진동 틀어짐 진단.', { ready: true, mins: 55 })
            ]
          },
          {
            name: '특징 · 다시점 기하', units: [
              u('cv-feature', '특징점 (SIFT · ORB)', '전공', '스케일공간, 키포인트 검출·기술자, 회전·스케일 불변성.'),
              u('cv-match', '매칭 · 호모그래피 · RANSAC', '전공', '기술자 매칭, 이상치 제거, 호모그래피 추정과 실제 실패 사례.'),
              u('cv-epipolar', '에피폴라 기하 · 삼각측량', '대학원', '기본행렬·본질행렬, 8-point, 삼각측량, 재투영 오차.'),
              u('cv-multiview', '멀티뷰 기하 · 카메라 어레이', '대학원', '어레이 캘리브레이션, 다시점 정합, 라이트필드와 파노라마.'),
              u('cv-sfm', 'SfM과 번들조정', '대학원', '구조와 운동의 동시 추정, BA의 희소 최소제곱, 대규모 재구성.'),
              u('cv-flow', '광류와 스테레오', '전공', 'Lucas-Kanade·Farneback, 밝기 항상성, disparity와 깊이. 광류의 융합 활용은 VIO.')
            ]
          },
          {
            name: '상태추정 · SLAM', units: [
              u('ee-state', '칼만필터 · 센서퓨전 (EKF/UKF)', '대학원', '상태방정식·관측모델, 칼만필터 유도, EKF/UKF, IMU·휠·라이다 융합과 발산 진단, 그래프 최적화와의 결합. LQR·관측가능성은 04 제어.'),
              u('rb-particle-filter', '파티클 필터 · 몬테카를로 위치추정 (AMCL)', '대학원', '입자 표현·재샘플링, 2D 라이다 AMCL, 초기 위치·kidnapped robot, EKF와의 비용·정확도 비교.'),
              u('rb-slam-intro', 'SLAM 기초', '전공', '확률적 상태추정, EKF-SLAM, 그래프 SLAM, 루프 클로저.'),
              u('cv-pcl', '포인트클라우드 처리 · ICP', '전공', 'KD-tree, 법선 추정, ICP/SVD 정합, GICP·NDT.'),
              u('cv-slam', '비주얼 SLAM', '대학원', '특징 기반·직접법, 키프레임, 루프 클로저, 맵 재사용.'),
              u('rb-loam', 'LiDAR SLAM (LOAM 계열)', '대학원', '특징 추출, 스캔 정합, 지도 관리, 반복 이동 로봇.'),
              u('rb-vio', 'VIO · 정밀 측위', '대학원', 'IMU 사전적분, 시각-관성 융합, GNSS 결합.'),
              u('rb-extreme-slam', '극한 환경 멀티모달 SLAM', '대학원', 'GPS 없는 광산·터널에서 라이다·IMU·4D 레이더·휠 융합, 분진 노이즈, 터널 퇴화 감지와 대응.', { ready: true, mins: 55 }),
              u('rb-ai-slam', 'AI SLAM · 뉴럴 SLAM', '대학원', '딥 특징점·매처(SuperPoint·LightGlue), 학습 루프클로저, DROID-SLAM, NeRF·3DGS SLAM의 원리와 젯슨 실시간성·일반화 한계, 하이브리드 구조.', { ready: true, mins: 55 })
            ]
          },
          {
            name: '지도 · 재구성', units: [
              u('rb-map', '지도 표현 (TSDF · 점유격자 · Occupancy)', '전공', '복셀 해상도, 서명거리장 융합, 점유 예측, 내비게이션용 코스트맵.'),
              u('cv-recon', '3D 재구성 (구조광 · MVS)', '대학원', '구조광 원리, 다시점 스테레오, 표면 추출, 텍스처링.'),
              u('cv-nerf', 'NeRF', '대학원', '볼류메트릭 렌더링, 위치 인코딩, 계층 샘플링, 학습 비용.'),
              u('cv-3dgs', '3D Gaussian Splatting', '논문', '가우시안 파라미터, 래스터화, 밀도 제어, 실시간 렌더와 편집.')
            ]
          }
        ]
      },

      /* ── 10. 한국 어른 교양 ── */
      {
        id: 'civic', folder: '10', section: 'life', order: 13,
        icon: '🏛️', name: '한국 어른 교양', color: '#b45309',
        desc: '법·세금·보험·부동산·노동, 그리고 금리·물가·환율·자산 가격 같은 경제 원리까지. 뉴스의 숫자를 내 통장 기준으로 읽는 것. 1인 사업자로서의 세무는 1인 제품·창업으로.',
        groups: [
          {
            name: '법 · 제도', units: [
              u('civic-law-health', '법이 되는 과정 + 건강보험료의 구조', '기초', '발의→위원회→법사위→본회의→공포의 실제 절차와, 급여에서 빠지는 건보료·장기요양료 계산.', { ready: true, mins: 45 }),
              u('civic-constitution', '헌법 · 기본권', '기초', '권력구조, 기본권 제한의 한계, 위헌법률심판.'),
              u('civic-contract', '계약 · 전세 · 월세 법', '전공', '계약 성립·해제, 보증금 보호, 확정일자·전입신고.'),
              u('civic-labor', '근로기준법', '전공', '근로계약, 임금·수당, 해고 제한, 연차와 휴일.'),
              u('civic-criminal', '형사절차 · 경찰', '전공', '수사·기소·재판, 진술권, 변호인 선임.'),
              u('civic-consumer', '소비자 · 개인정보 보호', '기초', '청약철회, 환불 분쟁, 개인정보 수집·이용 동의.')
            ]
          },
          {
            name: '돈과 세금', units: [
              u('civic-tax', '소득세 · 연말정산', '전공', '과세표준·공제, 원천징수, 연말정산 실전 체크.'),
              u('civic-vat', '부가세 · 사업소득', '전공', '부가세 구조, 사업자 유형, 3.3% 원천징수.'),
              u('civic-pension', '국민연금', '기초', '가입·납부, 수급 요건, 추납과 반납, 2026~2033 요율 인상.'),
              u('civic-insurance', '고용 · 산재보험 · 실업급여', '전공', '고용보험료, 수급 자격, 실업급여 계산.'),
              u('civic-save-tax', 'ISA · 연금저축 · IRP 세제', '전공', '세액공제 한도, 과세이연, 중도해지 리스크.'),
              u('civic-credit', '신용 · 대출 · DSR', '전공', '신용점수, 금리 구조, DSR·LTV 규제, 대환.')
            ]
          },
          {
            name: '부동산', units: [
              u('civic-cheongyak', '청약 제도', '전공', '가점·추첨, 특별공급, 자격과 당첨 후 절차.'),
              u('civic-deed', '등기 · 권리분석', '전공', '등기부등본 읽기, 근저당·가압류, 말소기준권리.'),
              u('civic-jeonse', '전세계약 체크리스트', '기초', '시세·보증보험, 특약, 잔금일 확인 사항.'),
              u('civic-redev', '재건축 · 재개발', '대학원', '안전진단, 조합, 분담금, 입주권과 권리가액.'),
              u('civic-holding-tax', '보유세 (재산 · 종부세)', '전공', '공시가격, 공정시장가액비율, 세부담 상한.'),
              u('civic-inherit', '상속 · 증여', '대학원', '상속세·증여세 계산, 공제, 신고 기한과 분쟁.'),
              u('econ-realestate', '부동산과 금리', '전공', 'LTV·DSR, 전세 제도, 공급과 금리의 시차, 집값 사이클.')
            ]
          },
          {
            name: '시민 · 사회', units: [
              u('civic-election', '선거 · 정당', '기초', '선거구·비례대표, 공약 읽기, 정치자금.'),
              u('civic-budget', '정부 조직 · 예산', '전공', '부처 역할, 예산 편성·심의, 추경의 의미.'),
              u('civic-stats', '통계 · 지표 읽기', '전공', 'CPI·실업률·GDP, 지표의 함정과 계절조정.'),
              u('civic-news', '뉴스 · 팩트체크', '기초', '보도자료와 기사의 차이, 1차 자료 찾기.'),
              u('civic-info', '노동권 · 정보공개청구', '전공', '정보공개청구 실습, 권리구제 절차.')
            ]
          },
          {
            name: '경제 기초', units: [
              u('econ-basic', '수요·공급과 가격', '기초', '시장 균형, 탄력성, 가격 통제의 부작용, 기회비용.'),
              u('econ-money', '금리 · 통화 · 중앙은행', '기초', '기준금리, 예대마진, 통화량, 중앙은행의 세 가지 도구.'),
              u('econ-inflation', '물가 · CPI · 인플레이션', '전공', 'CPI 구성, 근원물가, 기대 인플레이션, 임금-물가 되먹임.'),
              u('econ-fx', '환율 · 국제수지', '전공', '원화가 오를 때/내릴 때, 환율이 오르면 수출·수입·달러 자산은 어떻게 되는지.'),
              u('econ-cycle', '경기 사이클과 위기', '전공', '확장·수축, 선행지표, 신용 사이클, 사이드카·서킷브레이커.')
            ]
          },
          {
            name: '금융 · 자산', units: [
              u('econ-asset', '주식·채권 가치평가', '전공', '할인율과 현재가치, PER·PBR, 금리와 주가의 관계, 듀레이션.'),
              u('econ-behavior', '행동경제 · 투자 심리', '기초', '손실 회피, 확증 편향, 군중 심리, 분할 매수의 심리적 이유.')
            ]
          }
        ]
      },

      /* ── 11. ROS 2 · 통신 · 배포 ── */
      {
        id: 'comm', folder: '11', section: 'stack', order: 5,
        icon: '📡', name: 'ROS 2 · 통신 · 배포', color: '#db2777',
        desc: '컴퓨터끼리 연결하고 현장에 올리는 방. ROS 2·DDS·MQTT 메시징, URDF·tf와 rosbag 같은 로봇 모델·데이터 도구, TCP/UDP와 패킷 디버깅, SSH·원격 운영, Docker·CI/CD·Jetson 컨테이너 배포. 통신 상대가 센서·MCU면 하드웨어·임베디드로.',
        groups: [
          {
            name: '메시징 · 미들웨어', units: [
              u('rb-ros2', 'ROS 2 실전 (C++/Python 노드)', '전공', '노드·토픽·서비스·액션, QoS, launch, tf2, 실로봇 통합.'),
              u('comm-dds', 'DDS · QoS · 멀티머신 ROS 2', '전공', 'RMW(Fast DDS·Cyclone), 디스커버리와 ROS_DOMAIN_ID, QoS 호환성(reliability·durability), 젯슨↔PC 토픽이 안 보일 때, 대용량 포인트클라우드 전송.'),
              u('hw-mqtt', 'MQTT · IoT 메시징', '전공', '브로커·토픽·QoS, retained/last-will, 관제 서버로 좌표 보내기, 재연결과 오프라인 버퍼.'),
              u('comm-mqtt-bridge', 'ROS 2 ↔ MQTT 관제 연동', '전공', '토픽→MQTT 페이로드 설계(좌표계·타임스탬프·단위), 브리지 노드, QoS 매핑, 끊김·재전송, 관제 서버와의 인터페이스 정의(ICD).')
            ]
          },
          {
            name: '네트워크', units: [
              u('cs-net', '네트워크 (TCP/IP)', '전공', '계층, 혼잡제어, 지연·손실, 소켓과 실제 튜닝.'),
              u('comm-linux-net', 'UDP · 소켓 · 리눅스 네트워크 설정', '기초', 'IP·서브넷·게이트웨이, ip/ss/nmcli, 방화벽, TCP vs UDP 소켓, 멀티캐스트 — DDS 디스커버리가 안 될 때 확인하는 바닥.'),
              u('comm-pcap', '패킷 디버깅 (Wireshark · tcpdump)', '전공', '캡처 필터, TCP 재전송·지연 읽기, MQTT·RTPS 디섹터, 현장 네트워크 문제를 증거로 남기는 법.')
            ]
          },
          {
            name: '원격 접속', units: [
              u('comm-ssh', 'SSH — 키 인증 · 터널링 · 포트포워딩', '기초', '키 생성·authorized_keys·~/.ssh/config, 점프 호스트(ProxyJump), -L/-R/-D 포워딩으로 현장 젯슨의 웹·ROS 포트 열기, 끊김에 강한 접속.', { mins: 30 }),
              u('comm-remote-ops', '원격 운영 (VPN · tmux · rsync)', '전공', 'WireGuard·Tailscale로 사설망 접근, tmux 세션 유지, rsync로 로그·rosbag 회수, systemd 서비스로 상시 실행.')
            ]
          },
          {
            name: '배포', units: [
              u('code-docker', 'Docker · 재현 가능한 환경', '전공', '이미지·볼륨, GPU 런타임, 의존성 고정과 현장 배포.'),
              u('ci-basic', 'CI/CD · 테스트 자동화', '전공', 'GitHub Actions, 린트·테스트·배포 파이프라인.'),
              u('comm-jetson-container', 'Jetson 컨테이너 · GPU 런타임', '전공', 'L4T 베이스 이미지, NVIDIA Container Toolkit, 카메라·라이다 장치 넘기기, JetPack 버전 맞추기, docker compose로 현장 배포·자동 재시작.')
            ]
          },
          {
            name: '로봇 모델 · 도구', units: [
              u('comm-urdf', 'URDF · xacro · tf 트리', '전공', '링크·조인트·관성 정의, xacro 매크로, robot_state_publisher와 tf 트리 검증, RViz 확인.'),
              u('comm-rosbag', 'rosbag2 · 센서 데이터 기록·재생', '전공', '토픽 선택 기록, 압축·분할, 재생으로 재현 실험, 합성데이터·라벨링 파이프라인 연결.')
            ]
          }
        ]
      },

      /* ── 13. 호주 어른 교양 ── */
      {
        id: 'au', folder: '13', section: 'life', order: 14,
        icon: '🦘', name: '호주 어른 교양', color: '#15803d',
        desc: '이민 가서 처음 1년에 돈이 새는 곳은 대개 제도입니다. 세금·슈퍼·메디케어·임대·비자·면허를 미리 알아 두면 월 수백 달러가 남습니다.',
        groups: [
          {
            name: '돈 · 세금', units: [
              u('au-tax', 'TFN · 소득세 · GST', '기초', '세율 구간, 원천징수, 연말 신고, GST와 ABN.'),
              u('au-super', '슈퍼애뉴에이션', '전공', '고용주 납입률, 펀드 선택, 세제, 인출 조건과 이주 시 처리.'),
              u('au-bank', '은행 · 신용 · 해외송금', '기초', '계좌 개설, BSB, 신용점수, 환전·송금 수수료 비교.')
            ]
          },
          {
            name: '생활 · 제도', units: [
              u('au-medicare', 'Medicare · 민간보험', '기초', 'Medicare 혜택, bulk billing, extras·hospital 보험, 대기 기간.'),
              u('au-rent', '임대 · Bond · RTA', '전공', '임대 신청, bond 보관, inspection, 퇴거 통지와 분쟁.'),
              u('au-visa', '비자 구조 · PR 경로', '전공', '학생·취업·기술이민 비자, 점수제, 후원, 영주권과 시민권.'),
              u('au-license', '운전면허 · 차량', '기초', '한국 면허 전환, 주별 규정, 보험(CTP·comprehensive), 등록.'),
              u('au-work', '현지 노동 · 권리', '전공', '최저임금, award, casual/part-time, 슈퍼 미납 대응, Fair Work.')
            ]
          }
        ]
      },

      /* ── 14. 시뮬레이션 · 그래픽스 ── */
      {
        id: 'sim', folder: '14', section: 'stack', order: 4,
        icon: '🌐', name: '시뮬레이션 · 그래픽스', color: '#65a30d',
        desc: '실차에 올리기 전에 검증이 도는 가상 세계. 현장 스캔으로 디지털 트윈 씬을 세우고, Isaac Sim·Isaac Lab의 물리·센서·도메인 랜덤화와 Sim2Real, ROS 2 기반 SIL·HIL 자동 검증과 Real-to-Sim-to-Real 폐루프까지. 그 밑의 렌더링 파이프라인·PBR, 게임 엔진(Godot) 실전도. 정책 학습 알고리즘은 로봇 제어·계획·학습으로.',
        groups: [
          {
            name: '로봇 시뮬레이션 · 디지털 트윈', units: [
              u('rb-isaac', 'Isaac Sim · Isaac Lab', '전공', 'USD 씬, 물리 시뮬, GPU 병렬 강화학습, 합성데이터.'),
              u('rb-sim2real', 'Sim2Real · 도메인 랜덤화', '논문', '물리·센서·지연 랜덤화, 시스템 식별, 현실 갭 측정.'),
              u('sim-digital-twin', '디지털 트윈 · Real-to-Sim 환경 구축', '대학원', '실제 현장 스캔·3D 맵→USD 시뮬레이션 씬 구성, 물리·센서(LiDAR·카메라) 노이즈 모델링과 동기화.'),
              u('sim-sil-hil', '시뮬레이션 가상 검증 (SIL · HIL · ROS 2)', '대학원', '실차 테스트 전 ROS 2 브리지 기반 SIL·HIL 자동 검증, Real-to-Sim-to-Real 폐루프와 엣지케이스 회귀 시험. 합격 기준·증거는 15.')
            ]
          },
          {
            name: '그래픽스 기초', units: [
              u('gfx-pipeline', '렌더링 파이프라인 기초', '기초', '정점→래스터→프래그먼트, 좌표공간, 깊이와 클리핑.'),
              u('gfx-shader', '셰이더와 GPU 병렬성', '전공', 'GLSL/HLSL, 버텍스·프래그먼트 셰이더, 워크그룹과 메모리.'),
              u('gfx-mesh', '메시 · UV · 법선', '전공', '토폴로지, 노멀맵, LOD, 임포트 파이프라인.'),
              u('gfx-pbr', 'PBR과 조명', '전공', 'BRDF, 에너지 보존, 환경맵, 그림자.'),
              u('gfx-perf', '실시간 렌더 최적화', '대학원', '배칭·인스턴싱, 오클루전 컬링, GPU 프로파일링.')
            ]
          },
          {
            name: '게임 엔진', units: [
              u('gfx-godot', '게임엔진 (Godot) 실전', '전공', '씬·노드, 물리, 스크립트, 익스포트 파이프라인.')
            ]
          }
        ]
      },

      /* ── 15. 시스템 엔지니어링 · 안전 ── */
      {
        id: 'sys', folder: '15', section: 'base', order: 12,
        icon: '🛡️', name: '시스템 엔지니어링 · 안전', color: '#b91c1c',
        desc: '피지컬 AI를 회사에서 제품으로 내보내려면 안전이 문서와 시험으로 증명되어야 합니다. 요구사항·V모델·FMEA·기능안전·산업차량 안전규격까지.',
        groups: [
          {
            name: '설계 · 검증', units: [
              u('sys-req', '요구사항 · V모델', '전공', '요구사항 문장 쓰기, 추적성, 설계-구현-시험의 대응.'),
              u('sys-docs', '설계 문서 · 추적성', '전공', '아키텍처 문서, 인터페이스 정의(ICD), 변경 관리와 리뷰.'),
              u('sys-verification', '시험 · 검증 · HIL', '대학원', '단위·통합·필드 시험, HIL/SIL, 합격 기준과 증거 기록. HIL 환경 구축은 14, 펌웨어 HIL은 07.')
            ]
          },
          {
            name: '안전', units: [
              u('sys-fmea', 'FMEA · 위험분석', '전공', '고장 모드·영향·심각도, RPN, 위험 저감과 잔여 위험.'),
              u('sys-funcsafe', '기능안전 (ISO 26262 · SIL)', '대학원', 'ASIL/SIL 등급, 안전 요구사항, 안전 케이스, 하드웨어 지표.'),
              u('sys-iso3691', '무인 산업차량 안전 (ISO 3691-4)', '대학원', '구역 설정·속도 제한, 인원 감지, 비상 정지, 지게차 자동화의 검사 항목.'),
              u('sys-reliability', '신뢰성 · 수명 · 유지보수', '대학원', 'MTBF, 가속 수명 시험, 부품 고장 모드 추적, 예방 정비 — 기계 부품 고장분석 포함.')
            ]
          }
        ]
      },

      /* ── 16. 1인 제품 · 창업 ── */
      {
        id: 'prod', folder: '16', section: 'life', order: 15,
        icon: '🚀', name: '1인 제품 · 창업', color: '#7e22ce',
        desc: '혼자 만들어 출시하고 돈을 받는 전 과정. 문제 정의부터 MVP, 가격, 출시, 유입, 법인·세무까지.',
        groups: [
          {
            name: '만들기 전', units: [
              u('prod-problem', '문제 정의 · 고객 인터뷰', '기초', '누가 얼마나 아파하는가, 가설과 검증, 만들지 않을 이유 찾기.'),
              u('prod-mvp', 'MVP · 범위 자르기', '전공', '가장 작은 검증 단위, 버릴 기능 정하기, 일정과 품질의 균형.'),
              u('prod-pricing', '가격 · 수익모델', '전공', '원가와 가치, 구독·일회성, 무료 티어, 환불 정책.')
            ]
          },
          {
            name: '내보내기', units: [
              u('prod-launch', '출시 · 배포', '전공', '스토어·웹 배포, 심사, 버전 관리, 롤백과 핫픽스.'),
              u('prod-marketing', '콘텐츠 · 유입', '전공', '채널 선택, 검색·커뮤니티, 랜딩 페이지, 측정 지표.'),
              u('prod-legal', '법인 · 계약 · 세무', '전공', '개인사업자 vs 법인, 계약서 핵심 조항, 부가세와 소득세.'),
              u('prod-ops', '운영 · 고객지원 · 자동화', '전공', '문의 처리, 장애 대응, 결제·환불, 혼자 유지되는 시스템.')
            ]
          }
        ]
      },

      /* ── 17. 과학사 ── */
      {
        id: 'sci', folder: '17', section: 'life', order: 16,
        icon: '🔭', name: '과학사', color: '#4338ca',
        desc: '공식이 어디서 왔는지 알면 공식이 외워집니다. 뉴턴에서 맥스웰, 열역학, 양자, 컴퓨팅, AI까지 — 아이디어가 바뀐 순간들.',
        groups: [
          {
            name: '고전', units: [
              u('sci-newton', '뉴턴과 역학 혁명', '기초', '아리스토텔레스에서 갈릴레오, 뉴턴의 세 법칙과 만유인력.'),
              u('sci-em', '패러데이 · 맥스웰 전자기', '전공', '장(field) 개념의 탄생, 네 방정식이 빛의 속도를 예언한 과정.'),
              u('sci-thermo', '열역학 · 통계역학', '전공', '열소설에서 엔트로피, 볼츠만과 확률적 세계관.')
            ]
          },
          {
            name: '현대', units: [
              u('sci-quantum', '양자혁명', '대학원', '흑체복사·광전효과에서 불확정성·얽힘, 해석 논쟁.'),
              u('sci-relativity', '상대성이론', '대학원', '광속 불변에서 시공간, 일반상대성과 중력.'),
              u('sci-computing', '컴퓨팅 · 튜링', '전공', '튜링 기계, 폰 노이만 구조, 정보이론, 무어의 법칙.'),
              u('sci-ai', 'AI의 역사', '전공', '퍼셉트론 겨울, 전문가 시스템, 딥러닝 르네상스, Transformer 이후.')
            ]
          }
        ]
      }
    ]
  };

  /* 평탄화: 단원 id → {subject, group, unit} 조회용 */
  const index = {};
  let total = 0, ready = 0;
  for (const s of window.STUDY.subjects) {
    for (const g of s.groups) {
      for (const unit of g.units) {
        unit.subjectId = s.id;
        unit.groupName = g.name;
        index[unit.id] = { subject: s, group: g, unit };
        total++;
        if (unit.ready) ready++;
      }
    }
  }
  window.STUDY.index = index;
  window.STUDY.total = total;
  window.STUDY.readyTotal = ready;

  /* 별칭 해석: 옛 id → 새 단원 entry */
  window.STUDY.resolve = function (unitId) {
    if (index[unitId]) return { entry: index[unitId], merged: false };
    const target = (window.STUDY.mergedInto || {})[unitId];
    if (target && index[target]) return { entry: index[target], merged: true, from: unitId };
    return null;
  };
})();
