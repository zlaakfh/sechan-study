/* sechan study — 열린 단원의 상세 정보(목표·문제집·참고자료·시각화)
 * 슬라이드 본문은 content/units/{id}.md 에서 불러옵니다.
 */
(function () {
  window.STUDY_UNITS = {
    /* ───────────────────────────── AI 원론 ───────────────────────────── */
    'ai-attention': {
      id: 'ai-attention',
      objectives: [
        'Self-Attention을 Q·K·V 행렬 곱으로 직접 손 계산할 수 있다',
        '√d_k 스케일링이 왜 필요한지 분산 관점에서 설명할 수 있다',
        'causal mask와 padding mask가 각각 무엇을 막는지 구분한다',
        'softmax의 야코비안을 거쳐 ∂L/∂Q, ∂L/∂K, ∂L/∂V까지 유도한다',
        'KV cache·FlashAttention이 어떤 비용을 줄이는지 안다'
      ],
      viz: [
        { key: 'attention', title: 'Attention 가중치 히트맵', desc: '토큰 임베딩에서 Q·K를 만들어 실제 softmax(QKᵀ/√d_k)를 계산합니다. 온도·스케일·마스크를 바꾸며 분포가 어떻게 변하는지, 그리고 선택한 토큰이 어디를 보는지 확인하세요.' },
        { key: 'softmax', title: 'Softmax 포화와 √d_k', desc: 'logit 크기를 키우면 최대 확률이 1에 붙고, softmax의 미분(야코비안 대각)은 0으로 사라집니다. 스케일을 나누는 이유가 눈으로 보입니다.' }
      ],
      refs: [
        { title: 'Vaswani et al., Attention Is All You Need (2017)', url: 'https://arxiv.org/abs/1706.03762', note: '원논문. 3.2절 Scaled Dot-Product Attention부터 읽기.' },
        { title: 'The Annotated Transformer (Harvard NLP)', url: 'https://nlp.seas.harvard.edu/annotated-transformer/', note: '논문을 PyTorch 코드로 한 줄씩 옮긴 글.' },
        { title: 'Jay Alammar, The Illustrated Transformer', url: 'https://jalammar.github.io/illustrated-transformer/', note: '그림으로 처음 잡을 때.' },
        { title: 'Dao et al., FlashAttention (2022)', url: 'https://arxiv.org/abs/2205.14135', note: '메모리 IO 관점의 attention 최적화.' },
        { title: 'Su et al., RoPE (2021)', url: 'https://arxiv.org/abs/2104.09864', note: '회전 위치 인코딩.' }
      ],
      quiz: [
        {
          id: 'q1', level: '기초',
          q: 'Self-Attention에서 "지금 이 토큰이 무엇을 찾고 있는가"를 담는 벡터는?',
          options: ['Query (Q)', 'Key (K)', 'Value (V)', 'Positional Encoding'],
          answer: 0,
          explain: 'Q는 질의, K는 각 토큰의 색인, V는 실제로 가져올 내용입니다. q·k 유사도로 가중치를 만들고 그 가중치로 V를 섞습니다.'
        },
        {
          id: 'q2', level: '전공',
          q: 'logit을 √d_k로 나누는 이유로 가장 정확한 것은?',
          options: [
            '계산량을 d_k배 줄이기 위해',
            'q·k 내적의 분산이 d_k에 비례해 커지면 softmax가 포화되어 기울기가 사라지기 때문에',
            'Q와 K의 차원을 맞추기 위해',
            'attention 가중치의 합을 1로 만들기 위해'
          ],
          answer: 1,
          explain: '성분이 독립이고 분산 1이면 내적의 분산은 d_k입니다. √d_k로 나누면 분산이 1로 돌아와 softmax가 적당히 퍼진 상태를 유지하고, 야코비안이 0에 붙지 않습니다.'
        },
        {
          id: 'q3', level: '전공',
          q: '디코더의 self-attention에서 causal mask를 빼면 생기는 문제는?',
          options: [
            '학습이 느려진다',
            '미래 토큰을 보고 다음 토큰을 맞히는 누설이 생겨, 추론 시 조건과 달라진다',
            '파라미터 수가 두 배가 된다',
            'softmax가 정의되지 않는다'
          ],
          answer: 1,
          explain: '학습 때는 정답 문장 전체가 입력되므로 mask가 없으면 위치 i가 i+1 이후를 참조합니다. 추론에서는 미래가 없으니 분포가 어긋납니다(teacher forcing 누설).'
        },
        {
          id: 'q4', level: '전공',
          q: '헤드 수 h를 늘릴 때 d_k = d_model / h 로 두는 이유는?',
          options: [
            '각 헤드가 서로 다른 차원을 보게 하려고',
            '총 연산량과 파라미터를 단일 헤드와 비슷하게 유지하려고',
            '정규화를 피하려고',
            'softmax를 선형으로 바꾸려고'
          ],
          answer: 1,
          explain: 'd_model×d_k 짜리 투영을 h개 쓰면 총 폭이 d_model로 유지됩니다. 표현력은 부분공간을 나눠 얻고, 비용은 거의 그대로입니다.'
        },
        {
          id: 'q5', level: '기초',
          q: '시퀀스 길이 n, 차원 d일 때 표준 self-attention의 시간복잡도는?',
          options: ['O(n·d)', 'O(n·d²)', 'O(n²·d)', 'O(n log n)'],
          answer: 2,
          explain: 'QKᵀ가 n×n을 만들고 각 원소가 d번의 곱셈이라 O(n²d)입니다. Q·K·V 투영까지 넣으면 O(n²d + nd²)이지만, 긴 문맥에서는 n²d 항이 지배합니다. 긴 문맥에서 비용이 급증하는 이유입니다.'
        },
        {
          id: 'q6', level: '기초',
          q: '위치 인코딩이 반드시 필요한 이유는?',
          options: [
            'attention이 토큰 순서에 대해 등변(permutation equivariant)이라 순서 정보가 없기 때문',
            'softmax가 순서를 섞기 때문',
            '임베딩 차원이 부족하기 때문',
            '역전파가 위치를 모르기 때문'
          ],
          answer: 0,
          explain: '토큰을 섞어도 attention 출력이 같은 순서로 섞일 뿐이라, 순서를 넣어주지 않으면 "dog bites man"과 "man bites dog"를 같은 표현으로 봅니다. 한국어로 "개가 사람을"·"사람이 개를"을 예로 들면 조사(가/를) 때문에 토큰 자체가 달라져 예시가 성립하지 않습니다.'
        },
        {
          id: 'q7', level: '전공',
          q: 'p = softmax([0, 0]) 일 때 ∂p₁/∂z₁ 값은?',
          options: ['0', '0.25', '0.5', '1'],
          answer: 1,
          explain: 'p = [0.5, 0.5]이고 softmax 야코비안은 diag(p) − ppᵀ 이므로 대각 원소는 p₁(1−p₁) = 0.5×0.5 = 0.25 입니다.'
        },
        {
          id: 'q8', level: '대학원',
          q: 'O = A V 에서 ∂L/∂V 를 옳게 쓴 것은? (A는 attention 가중치 행렬)',
          options: ['A ∂L/∂O', 'Aᵀ ∂L/∂O', '∂L/∂O Aᵀ', '(AᵀA)⁻¹ ∂L/∂O'],
          answer: 1,
          explain: '행렬 곱의 역전파는 전치를 곱합니다. ∂L/∂V = Aᵀ (∂L/∂O), ∂L/∂A = (∂L/∂O) Vᵀ 입니다.'
        },
        {
          id: 'q9', level: '대학원',
          q: 'Pre-LN 구조가 Post-LN보다 깊은 모델에서 학습이 안정적인 이유로 가장 알맞은 것은?',
          options: [
            '잔차 경로가 정규화를 거치지 않는 항등 경로에 가까워 기울기가 잘 흐르기 때문',
            '파라미터 수가 적기 때문',
            'attention을 쓰지 않기 때문',
            '학습률을 크게 쓸 수 없기 때문'
          ],
          answer: 0,
          explain: 'Pre-LN은 x + f(LN(x)) 형태라 잔차 스트림이 정규화되지 않은 채로 층을 통과합니다. 그래서 깊은 층에서도 gradient가 항등에 가깝게 전달되고 warmup 의존이 줄어듭니다.'
        },
        {
          id: 'q10', level: '전공',
          q: 'KV cache가 줄여주는 것은?',
          options: [
            '이전 토큰의 K·V 재계산 (대신 메모리 사용이 늘어난다)',
            'attention의 O(n²) 복잡도 자체',
            'softmax 계산',
            '임베딩 테이블 크기'
          ],
          answer: 0,
          explain: '자기회귀 생성에서 매 스텝 모든 토큰의 K·V를 다시 만들지 않고 저장해 둡니다. 연산은 줄지만 메모리는 2·n·L·h·d_k = 2nLd (n 토큰, L 층, d 모델 차원) 만큼 듭니다. h·d_k를 따로 세면 헤드와 차원을 두 번 곱하는 실수가 됩니다.'
        },
        {
          id: 'q11', level: '전공', type: 'num',
          q: 'q·k의 각 성분이 독립이고 분산 1일 때, d_k = 64 인 내적 q·k 의 표준편차는? (스케일링 전)',
          answer: 8, tol: 0.1, unit: '',
          explain: '내적의 분산은 d_k = 64 이므로 표준편차는 √64 = 8 입니다. √d_k로 나누면 표준편차가 1로 돌아와 softmax가 포화되지 않습니다.'
        },
        {
          id: 'q12', level: '전공', type: 'cloze',
          q: '디코더의 self-attention에서 미래 토큰을 가리는 마스크를 [1] mask, 배치 안의 채움 토큰을 무시하는 마스크를 [2] mask 라고 합니다.',
          answers: [['causal'], ['padding']],
          explain: 'causal mask는 softmax 전에 −∞를 더해 미래 가중치를 0으로 만들고, padding mask는 <pad> 토큰을 attention과 손실 양쪽에서 뺍니다. cross-attention에는 인코더 쪽 padding mask가 필요합니다.'
        }
      ]
    },

    'ai-research-method': {
      id: 'ai-research-method',
      objectives: [
        'FINER 기준으로 연구 질문을 평가하고, 조건·비교·지표가 들어간 가설로 바꾼다',
        '3-pass로 논문을 읽고 가정·데이터·지표·베이스라인의 한계를 표로 정리한다',
        '주장-증거 지도와 공정한 ablation 표를 설계한다',
        '시드 변동을 고려해 평균·신뢰구간·쌍체 비교로 결론을 쓴다',
        '오차 분석 그림 3장(궤적·조건별 오차·ablation)을 설계한다',
        '1장 Research Proposal과 8문장 교수 컨택 메일을 쓴다',
        '호주 MPhil의 자격·RTP 장학금·지원 일정을 설명한다'
      ],
      viz: [
        { key: 'variance', title: '시드 몇 개면 결론을 믿을 수 있나', desc: '실제 효과 크기와 시드 수를 바꾸며, 한 번의 비교가 반대 결론을 주는 비율과 95% 신뢰구간 폭을 확인합니다. 분산이 개선폭보다 크면 표는 결론이 아니라 표본입니다.' }
      ],
      refs: [
        { title: 'Keshav, How to Read a Paper (ACM SIGCOMM CCR, 2007)', url: 'https://dl.acm.org/doi/10.1145/1273445.1273458', note: '3-pass 읽기법의 원문. 1-pass·2-pass·3-pass를 구분해 읽는 이유.' },
        { title: 'Whitesides, Whitesides\' Group: Writing a Paper (2004)', url: 'https://onlinelibrary.wiley.com/doi/10.1002/adma.200400767', note: '그림과 개요를 먼저 잡고 쓰는 실무 조언.' },
        { title: 'Gopen & Swan, The Science of Scientific Writing (1990)', url: 'https://www.americanscientist.org/article/the-science-of-scientific-writing', note: '독자가 아는 정보에서 새 정보로 이어가는 문장 구조.' },
        { title: 'Dodge et al., Show Your Work: Improved Reporting of Experimental Results (EMNLP 2019)', url: 'https://arxiv.org/abs/1909.03004', note: '예산을 맞춘 비교와 expected validation performance.' },
        { title: 'Bouthillier et al., Accounting for Variance in Machine Learning Benchmarks (MLSys 2021)', url: 'https://proceedings.mlsys.org/paper_files/paper/2021/file/0184b0cd3cfb185989f858a1d9f5c1eb-Paper.pdf', note: '시드·데이터 분할·하이퍼파라미터 변동과 P(A>B) 기준.' },
        { title: 'Pineau et al., Improving Reproducibility in ML Research (JMLR 2021)', url: 'https://jmlr.org/papers/v22/20-303.html', note: 'NeurIPS 재현성 체크리스트의 근거.' },
        { title: 'Henderson et al., Deep Reinforcement Learning That Matters (AAAI 2018)', url: 'https://arxiv.org/abs/1709.06560', note: '시드·코드베이스가 결과를 얼마나 바꾸는지 보여 준 사례.' },
        { title: 'Australian Government, Research Training Program (RTP)', url: 'https://www.education.gov.au/research-block-grants/research-training-program', note: '2026년 기본 스티펜드 AUD 34,315, 연구 석사 최대 2년 지원.' },
        { title: 'Macquarie University, Master of Philosophy', url: 'https://www.mq.edu.au/research/phd-and-research-degrees/explore-research-degrees/master-of-philosophy', note: '2년 과정, 논문 최대 5만 단어, 입학 요건 예시.' },
        { title: 'ANU, Postgraduate research application', url: 'https://study.anu.edu.au/apply/postgraduate-research', note: '슈퍼바이저 확보 우선, 제안서·추천인 요건.' }
      ],
      quiz: [
        {
          id: 'q1', level: '기초',
          q: '논문을 이루는 세 요소로 가장 알맞은 것은?',
          options: ['주장 · 증거 · 재현', '서론 · 방법 · 결론', '데이터 · 코드 · 그림', '질문 · 답 · 인용'],
          answer: 0,
          explain: '주장(무엇을 새롭게 말하는가), 증거(공정한 비교와 반복), 재현(다른 사람이 다시 할 수 있는 기록)이 논문의 뼈대입니다. 서론·방법·결론은 형식이고, 데이터·코드는 증거의 수단입니다.'
        },
        {
          id: 'q2', level: '기초',
          q: 'FINER 기준의 F가 뜻하는 것은?',
          options: ['Feasible (실현 가능)', 'Famous (유명한)', 'Fast (빠른)', 'Formal (형식적인)'],
          answer: 0,
          explain: 'Feasible·Interesting·Novel·Ethical·Relevant. 2년 안에 있는 장비와 데이터로 끝낼 수 있는지가 첫 관문입니다.'
        },
        {
          id: 'q3', level: '전공',
          q: '좋은 연구 질문의 형식으로 가장 알맞은 것은?',
          options: [
            '조건·비교 대상·평가지표가 들어간 문장',
            '관심 분야를 넓게 소개하는 문장',
            '최신 기술의 이름을 나열한 문장',
            '결론을 미리 정해 둔 문장'
          ],
          answer: 0,
          explain: '"조건 X에서 방법 A가 기준 B보다 지표 M을 얼마나 개선하는가"처럼 조건·비교·지표가 있어야 검증할 수 있습니다. 결론을 미리 정하면 반증 가능성이 사라집니다.'
        },
        {
          id: 'q4', level: '전공',
          q: '3-pass 읽기에서 1-pass(5분)에 보는 것은?',
          options: [
            '제목·초록·그림·결론으로 주장과 지표 파악',
            '수식을 한 줄씩 유도',
            '코드를 재구현',
            '참고문헌 전체를 정독'
          ],
          answer: 0,
          explain: '1-pass는 무엇을 주장하는지 지도를 그리는 단계입니다. 수식 유도와 재현은 3-pass에서 합니다.'
        },
        {
          id: 'q5', level: '전공',
          q: '갭 문장(gap statement)의 올바른 순서는?',
          options: [
            '기존 가정 → 그 가정이 깨지는 조건 → 우리 방법 → 검증 계획',
            '우리 방법 → 기존 가정 → 결론 → 인용',
            '데이터 소개 → 결과 → 방법 → 가정',
            '관련연구 나열 → 우리 방법 → 결과'
          ],
          answer: 0,
          explain: '독자가 "왜 지금 이 연구가 필요한가"를 따라가려면 가정과 실패 조건이 먼저입니다. 그다음 제안과 검증이 옵니다.'
        },
        {
          id: 'q6', level: '전공',
          q: 'Ablation study의 주된 목적은?',
          options: [
            '각 구성요소의 기여를 분리해 작동 원리를 보이기 위해',
            '가장 높은 점수를 골라 내기 위해',
            '파라미터 수를 줄이기 위해',
            '데이터를 늘리기 위해'
          ],
          answer: 0,
          explain: 'Ablation은 "무엇을 넣었더니 올랐다"가 아니라 "무엇이 없으면 왜 무너지는가"를 보여 주는 실험입니다. 점수 자랑이 아니라 원리 증명입니다.'
        },
        {
          id: 'q7', level: '대학원',
          q: 'Ablation에서 계산량(예산)을 맞춰야 하는 이유로 가장 정확한 것은?',
          options: [
            '구성요소를 빼면 연산량도 줄어, 성능 변화의 원인을 혼동하기 때문',
            '계산량이 같아야 그래프가 예뻐지기 때문',
            '계산량은 성능과 무관하기 때문',
            'GPU를 아끼기 위해서'
          ],
          answer: 0,
          explain: '요소 제거는 파라미터·연산·학습 시간도 바꿉니다. 예산을 맞추지 않으면 "그 요소 덕분"인지 "연산이 더 많아서"인지 구분할 수 없습니다. Dodge et al.의 예산 일치 비교가 이 문제를 다룹니다.'
        },
        {
          id: 'q8', level: '대학원',
          q: '시드 1개로 두 방법을 비교할 때의 가장 큰 위험은?',
          options: [
            '변동이 개선폭보다 크면 반대 결론이 나올 수 있다',
            '항상 A가 이긴다',
            '계산량이 두 배가 된다',
            'p값이 자동으로 0이 된다'
          ],
          answer: 0,
          explain: '시드·데이터 분할·하이퍼파라미터 변동이 논문의 개선폭과 비슷한 크기일 수 있습니다. 실제로 A가 더 좋아도 한 번의 실행에서 B가 이기는 일이 흔합니다.'
        },
        {
          id: 'q9', level: '전공',
          q: '같은 시드·같은 데이터 분할로 비교할 때 쌍체(paired) 비교가 더 민감한 이유는?',
          options: [
            '공통 변동을 빼고 차이만 보므로',
            '표본 수가 자동으로 늘어나므로',
            '분산을 무시하므로',
            '정규분포를 가정하지 않으므로'
          ],
          answer: 0,
          explain: '쌍체 차이는 시드·분할에서 오는 공통 변동을 상쇄합니다. 그래서 같은 데이터로 여러 방법을 돌렸다면 평균끼리 비교하기보다 쌍체 차이의 평균과 신뢰구간을 보는 편이 좋습니다.'
        },
        {
          id: 'q10', level: '기초',
          q: '좋은 그림의 원칙으로 가장 알맞은 것은?',
          options: [
            '한 장에 메시지 하나, 축·단위·불확실성을 표시',
            '많은 정보를 한 장에 모두 넣기',
            '평균만 표시하고 분포는 숨기기',
            '색을 최대한 많이 쓰기'
          ],
          answer: 0,
          explain: '그림은 한 가지 결론을 위해 존재합니다. 축 이름·단위, 반복의 분포나 신뢰구간, 실패 사례를 함께 보여 주어야 독자가 결론을 검증할 수 있습니다.'
        },
        {
          id: 'q11', level: '전공', type: 'num',
          q: '표준편차 0.05 m, 반복 25회일 때 평균의 표준오차(SE)는? (m)',
          answer: 0.01, tol: 0.001, unit: 'm',
          explain: 'SE = s/√n = 0.05/√25 = 0.05/5 = 0.01 m입니다. 95% 신뢰구간은 대략 ±1.96×SE ≈ ±0.02 m가 됩니다.'
        },
        {
          id: 'q12', level: '대학원', type: 'cloze',
          q: '실험에서는 [1] 연구로 각 구성요소의 기여를 분리하고, [2] 구간으로 반복 실행의 불확실성을 함께 보고한다.',
          answers: [['ablation', '어블레이션'], ['신뢰', 'confidence']],
          explain: 'Ablation은 요소별 기여를, 신뢰구간(또는 표준편차)은 반복의 불확실성을 보여 줍니다. 둘 다 있어야 "얼마나, 왜" 개선됐는지를 말할 수 있습니다.'
        }
      ]
    },

    'ai-quantization': {
      id: 'ai-quantization',
      objectives: [
        'FP32·FP16·BF16·FP8·INT8·INT4(NF4)의 비트 배치와 표현 범위·정밀도 차이를 설명하고, 파라미터 수에서 모델 용량(GB)을 계산한다',
        '대칭·비대칭 양자화의 스케일과 제로포인트를 손으로 구하고, 오차 한계가 s/2인 이유를 안다',
        '이상치 하나가 스케일을 키워 작은 가중치를 0으로 뭉개는 과정을 수치로 보이고, 클리핑·채널·그룹 스케일로 완화한다',
        'PTQ와 QAT를 캘리브레이션 데이터·학습 예산·정확도 회복 관점에서 비교해 고른다',
        'GPTQ·AWQ·SmoothQuant·LLM.int8()·QLoRA·KV cache 양자화가 각각 무엇을 줄이고 무엇을 지불하는지 구분한다',
        '지연이 메모리 대역폭 병목인지 연산 병목인지 판단해, 양자화가 실제로 빨라지는 조건을 설명한다',
        '온보드(Jetson)에서 양자화가 역효과를 내는 조건과 수치·과제·모달·행동 5단계 검증 게이트를 설계한다'
      ],
      viz: [
        { key: 'quantize', title: '양자화 눈금과 이상치', desc: '가중치 분포에 이상치 하나를 넣고 비트 폭·이상치 크기·스케일 기준(max vs 상위 0.1% 클리핑)을 바꿔 봅니다. 눈금이 성겨지며 작은 가중치가 0으로 뭉개지는 구간과, 그때 SNR·RMSE가 어떻게 무너지는지 확인하세요.' }
      ],
      refs: [
        { title: 'Jacob et al., Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference (CVPR 2018)', url: 'https://arxiv.org/abs/1712.05877', note: '대칭·비대칭 affine 양자화와 fake quant의 원형. s·z 정의가 여기서 굳어졌습니다.' },
        { title: 'Nagel et al., A White Paper on Neural Network Quantization (2021)', url: 'https://arxiv.org/abs/2106.08295', note: 'PTQ 파이프라인(범위 설정·편향 보정·ADA)과 QAT를 한 번에 정리한 입문 백서.' },
        { title: 'Frantar et al., GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers (ICLR 2023)', url: 'https://arxiv.org/abs/2210.17323', note: '레이어별 2차 근사로 양자화 오차를 보상하는 W4A16 PTQ. 175B를 수 시간에 처리.' },
        { title: 'Lin et al., AWQ: Activation-aware Weight Quantization (MLSys 2024)', url: 'https://arxiv.org/abs/2306.00978', note: '활성 크기로 중요한 채널을 골라 스케일로 보호. W4A16에서 정확도 손실을 크게 줄임.' },
        { title: 'Xiao et al., SmoothQuant (ICML 2023)', url: 'https://arxiv.org/abs/2211.10438', note: '활성 이상치를 가중치로 옮겨 W8A8을 가능하게 만드는 채널별 스무딩.' },
        { title: 'Dettmers et al., LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale (NeurIPS 2022)', url: 'https://arxiv.org/abs/2208.07339', note: '이상치 차원만 fp16으로 분리하는 혼합 정밀도 분해.' },
        { title: 'Dettmers et al., QLoRA: Efficient Finetuning of Quantized LLMs (NeurIPS 2023)', url: 'https://arxiv.org/abs/2305.14314', note: 'NF4(정규분포 분위 격자)와 이중 양자화. 추론 가속이 아니라 파인튜닝용 메모리 절감.' },
        { title: 'Liu et al., KIVI: A Tuning-Free Asymmetric 2bit Quantization for KV Cache (ICML 2024)', url: 'https://arxiv.org/abs/2402.02750', note: 'key는 채널 단위, value는 토큰 단위로 나눠 KV cache를 2bit까지.' },
        { title: 'NVIDIA TensorRT Developer Guide — Working with INT8 / Q/DQ layers', url: 'https://docs.nvidia.com/deeplearning/tensorrt/developer-guide/index.html', note: 'per-channel 가중치 스케일, 캘리브레이터, explicit/implicit quantization, 레이어 폴백.' },
        { title: 'Böhm, GemNav — Fully On-Board: Real-Time Multimodal VLA Navigation on Embedded Hardware (arXiv:2612.12066)', url: 'https://arxiv.org/abs/2612.12066', note: 'Jetson Thor 261 ms·Orin 398 ms 배포 사례. INT4가 지연 +42~138%·비전 타워 붕괴, 블라인드 게이트 검증.' },
        { title: 'Wang et al., BitNet b1.58 (2024)', url: 'https://arxiv.org/abs/2402.17764', note: '가중치를 {-1,0,1} 삼진으로 학습하는 극단. 양자화를 학습 안에 넣는 방향.' }
      ],
      quiz: [
        {
          id: 'q1', level: '기초',
          q: '모델 양자화를 가장 정확하게 설명한 것은?',
          options: [
            '가중치·활성을 유한한 정밀도 격자로 근사해 메모리·대역폭·연산을 줄이고, 그 오차를 과제 성능 안에 가두는 일',
            '모델의 파라미터를 삭제해 구조를 단순화하는 일',
            '학습률을 낮춰 가중치를 작게 만드는 일',
            '데이터를 압축해 학습 시간을 줄이는 일'
          ],
          answer: 0,
          explain: '핵심은 "연속 실수를 성긴 격자로 근사"입니다. 파라미터 삭제는 프루닝, 데이터 압축은 다른 문제입니다. 양자화는 압축이 아니라 정밀도 교환입니다.'
        },
        {
          id: 'q2', level: '기초',
          q: 'BF16이 FP16보다 학습에서 선호되는 이유로 가장 알맞은 것은?',
          options: [
            '지수 비트를 FP32와 같게(8비트) 두어 표현 범위가 넓고, 작은 값도 언더플로되지 않기 때문',
            '가수 비트가 더 많아 정밀도가 높기 때문',
            '메모리를 절반으로 줄이기 때문',
            '정수 연산을 지원하기 때문'
          ],
          answer: 0,
          explain: 'FP16은 지수 5비트(범위 ±65,504)에 가수 10비트, BF16은 지수 8비트에 가수 7비트입니다. BF16은 범위가 FP32와 같아 overflow/underflow에 안전하고, 대신 정밀도는 FP16보다 낮습니다.'
        },
        {
          id: 'q3', level: '전공',
          q: 'Int8 대칭 양자화에서 s = max|w|/127 로 스케일을 정할 때, 양자화 오차의 한계는?',
          options: ['|w − ŵ| ≤ s/2', '|w − ŵ| ≤ s', '|w − ŵ| ≤ 127·s', '|w − ŵ| ≤ max|w|'],
          answer: 0,
          explain: '반올림으로 가장 가까운 정수 격자에 붙으므로 오차는 반 칸, 즉 s/2를 넘지 않습니다. 그래서 스케일이 커지면 오차 상한도 같이 커집니다.'
        },
        {
          id: 'q4', level: '전공',
          q: '가중치에 큰 이상치가 하나 있을 때 Int4 per-tensor 양자화에서 생기는 가장 큰 문제는?',
          options: [
            '스케일이 이상치에 맞춰 커져, 작은 가중치들이 0으로 반올림되어 정보가 사라진다',
            '격자 수가 늘어나 연산이 느려진다',
            '이상치만 오차가 크고 나머지는 영향이 없다',
            '스케일이 작아져 표현 범위가 좁아진다'
          ],
          answer: 0,
          explain: 'Int4 대칭은 qmax=7이라 s=max|w|/7입니다. max|w|=1.0, 대부분 |w|<0.05라면 s=0.143, 반 칸 0.071 이하가 모두 0이 됩니다. 상대오차는 신호보다 커지고 SNR은 음수가 됩니다.'
        },
        {
          id: 'q5', level: '전공',
          q: 'per-channel(또는 그룹) 스케일이 오차를 줄이는 이유는?',
          options: [
            '채널마다 분포 폭이 달라도 각자 자기 범위에 맞는 격자를 쓰므로, 전체 최대값 하나에 끌려가지 않는다',
            '비트 수가 자동으로 늘어나기 때문',
            '가중치 값 자체를 학습으로 바꾸기 때문',
            '연산량이 줄어들기 때문'
          ],
          answer: 0,
          explain: '분포가 좁은 채널은 촘촘한 격자를, 넓은 채널은 넓은 격자를 씁니다. 대신 스케일 메타데이터가 늘고, 커널이 그 단위를 지원하지 않으면 이득이 사라집니다.'
        },
        {
          id: 'q6', level: '전공',
          q: 'PTQ와 QAT의 선택 기준으로 가장 알맞은 것은?',
          options: [
            '8bit는 PTQ로 충분한 경우가 많고, 4bit 이하·도메인 이동이 큰 경우는 QAT나 정교한 PTQ(GPTQ·AWQ)를 검토한다',
            '항상 QAT가 정확도가 높으므로 비트와 무관하게 QAT를 쓴다',
            'PTQ는 학습 데이터가 필요 없으므로 어떤 경우에도 안전하다',
            'QAT는 데이터가 필요 없고 PTQ는 대량의 라벨이 필요하다'
          ],
          answer: 0,
          explain: 'PTQ는 캘리브레이션 데이터가 배포 분포를 대표한다는 가정 위에 섭니다. 4bit 이하나 분포 차이가 크면 그 가정이 깨지므로 QAT(또는 오차 보상 PTQ)가 필요해집니다.'
        },
        {
          id: 'q7', level: '전공',
          q: 'GPTQ의 핵심 아이디어는?',
          options: [
            '레이어별로 2차 근사(헤시안)를 써서, 앞에서 생긴 양자화 오차를 뒤 가중치로 보상하며 4bit로 내린다',
            '가중치를 학습 가능한 LoRA 행렬로 대체한다',
            '활성 이상치를 가중치로 옮겨 8bit 정수 연산을 가능하게 한다',
            '가중치를 {-1,0,1}로 처음부터 다시 학습한다'
          ],
          answer: 0,
          explain: 'GPTQ는 OBQ 계보의 layer-wise 오차 보상 PTQ입니다. 학습은 하지 않고, 각 레이어의 출력 오차를 최소화하도록 순서대로 양자화합니다. LoRA는 QLoRA, 활성 이동은 SmoothQuant, 삼진 학습은 BitNet입니다.'
        },
        {
          id: 'q8', level: '대학원',
          q: 'AWQ가 보호하는 대상과 방법을 바르게 짝지은 것은?',
          options: [
            '활성값이 큰 소수 채널 — 그 채널의 가중치를 스케일로 키워 상대적 양자화 오차를 줄인다',
            '가중치가 큰 채널 — 그 채널을 fp32로 남긴다',
            '모든 채널 — 비트 폭을 8로 올린다',
            '이상치 채널 — 그 채널을 0으로 만든다'
          ],
          answer: 0,
          explain: 'AWQ는 "모든 가중치가 똑같이 중요하지 않다"에서 출발합니다. 활성이 큰 약 1% 채널이 출력에 크게 기여하므로, 그 채널을 스케일로 키워 양자화 후에도 상대오차가 작게 남도록 합니다(W4A16).'
        },
        {
          id: 'q9', level: '대학원',
          q: 'SmoothQuant가 푸는 문제는?',
          options: [
            '활성값의 큰 이상치 때문에 W8A8(활성까지 8bit)이 어려운 것 — 채널별 스케일로 난이도를 가중치 쪽으로 옮긴다',
            'KV cache가 너무 커지는 것 — 토큰을 버린다',
            '가중치 분포가 정규분포가 아닌 것 — NF4로 바꾼다',
            '레이어 수가 많은 것 — 레이어를 합친다'
          ],
          answer: 0,
          explain: '활성은 토큰마다 튀는 값이 있어 per-tensor 8bit로는 범위가 망가집니다. SmoothQuant는 수학적으로 등가인 채널 스케일 s를 곱해 활성을 누르고 가중치를 키워, 둘 다 8bit로 표현되게 합니다.'
        },
        {
          id: 'q10', level: '대학원',
          q: 'LLM 디코드 단계에서 가중치 4bit가 빨라지려면 전제가 필요한 이유로 가장 정확한 것은?',
          options: [
            '토큰마다 모든 가중치를 읽는 대역폭 병목이라 바이트 수가 줄면 유리하지만, 4bit를 네이티브로 곱하지 못하면 역양자화(dequant) 비용이 그 이득을 먹는다',
            '4bit는 어떤 하드웨어에서도 항상 4배 빠르다',
            '디코드는 연산 병목이므로 비트 수와 무관하다',
            '가중치를 줄이면 attention 길이가 짧아진다'
          ],
          answer: 0,
          explain: '디코드는 batch가 작을 때 메모리 대역폭이 한계입니다(예: 7B FP16 14GB/token). 4bit면 3.5GB로 줄어 이론상 4배지만, 커널이 dequant 후 fp16/bf16으로 곱하면 읽기·변환·재포맷 비용이 더해져 오히려 느려질 수 있습니다.'
        },
        {
          id: 'q11', level: '대학원',
          q: 'GemNav(arXiv:2612.12066)의 Jetson 측정에서 INT4 가중치가 만든 결과로 가장 알맞은 것은?',
          options: [
            '피크 메모리는 약 30% 줄었지만 역양자화 오버헤드로 지연이 42~138% 늘고, 비전 타워 양자화가 허위 정지를 유발했다',
            '메모리와 지연이 모두 4배 좋아졌다',
            'INT4가 INT8보다 항상 정확도가 높았다',
            '지연은 그대로이고 전력만 줄었다'
          ],
          answer: 0,
          explain: '10.0 GiB → 6.9~7.7 GiB(약 30%)로 줄었지만 활성·미양자화 모듈이 남아 4배가 되지 않았고, 지연 +42~138%·에너지 +38~149%였습니다. 비전 타워만 4bit로 내리자 이미지 목표 주행의 77%가 허위 정지했습니다.'
        },
        {
          id: 'q12', level: '전공', type: 'num',
          q: '70억(7B) 파라미터를 4bit로 저장할 때 이론 용량은? (GB, 소수 첫째 자리)',
          answer: 3.5, tol: 0.2, unit: 'GB',
          explain: '7e9 × 4bit / 8 = 3.5e9 byte ≈ 3.5 GB입니다(FP16은 14 GB). 실제 프로세스 메모리는 활성·workspace·미양자화 모듈 때문에 이보다 큽니다.'
        },
        {
          id: 'q13', level: '대학원', type: 'cloze',
          q: '학습 없이 [1] 데이터로 범위를 정하는 방식을 PTQ, 학습 중 가짜 양자화(fake quant)와 [2] 추정량(STE)으로 오차를 보정하는 방식을 QAT라고 합니다.',
          answers: [['캘리브레이션', 'calibration', '보정'], ['기울기', '그래디언트', 'gradient', 'straight-through']],
          explain: 'PTQ는 대표 표본(수백~수천 장)으로 스케일을 정하고, QAT는 순전파에서 반올림을 흉내 내되 역전파에서는 기울기를 그대로 통과시켜(STE) 학습이 가능하게 합니다.'
        }
      ]
    },

    /* ───────────────────────────── 비전 · 3D ───────────────────────────── */
    'cv-3d-transform': {
      id: 'cv-3d-transform',
      objectives: [
        '동차변환 T = [R|t]로 회전·이동을 한 번의 행렬 곱으로 합성한다',
        '회전행렬의 직교성과 역변환 공식을 유도해 쓴다',
        '오일러각의 짐벌락과 쿼터니언의 필요성을 설명한다',
        '핀홀 모델로 3D 점을 픽셀 좌표로 투영하고 역투영한다',
        'OpenCV·ROS·광학 좌표계의 축 관례 차이를 구분해 디버깅한다'
      ],
      viz: [
        { key: 'projection', title: '3D 큐브 → 카메라 투영', desc: 'yaw·pitch·roll과 초점거리·거리를 바꾸며 정육면체가 이미지 평면에 어떻게 맺히는지 봅니다. pitch ±90°에서 yaw·roll 두 축이 겹치는 순간도 직접 만들어 보세요.' },
        { key: 'distortion', title: '렌즈 왜곡 k1·k2 슬라이더', desc: 'k1을 음수(술통형)에서 양수(실패형)로 움직이며 격자가 어떻게 휘는지 봅니다. k2를 키우면 바깥쪽에서 반대 방향으로 작용하는 것도 확인하세요.' },
        { key: 'frames', title: '좌표계 변환 사슬', desc: '월드 → 카메라 → 픽셀 변환을 단계별로 켜고 끄며 한 점이 어느 좌표계에 있는지 추적합니다.' }
      ],
      refs: [
        { title: 'Szeliski, Computer Vision: Algorithms and Applications (2nd ed.)', url: 'https://szeliski.org/Book/', note: '2장(이미지 형성)과 7장(구조로부터의 운동) 무료 공개.' },
        { title: 'Hartley & Zisserman, Multiple View Geometry', url: 'https://www.robots.ox.ac.uk/~vgg/hzbook/', note: '에피폴라 기하의 표준 교재.' },
        { title: 'OpenCV camera calibration 문서', url: 'https://docs.opencv.org/4.x/dc/dbb/tutorial_py_calibration.html', note: '왜곡 계수 k1,k2,p1,p2,k3의 실제 정의.' },
        { title: 'ROS REP-103 (좌표계 관례)', url: 'https://www.ros.org/reps/rep-0103.html', note: 'x forward, y left, z up. 카메라 optical frame과 다릅니다.' },
        { title: 'Eigen: Space transformations', url: 'https://eigen.tuxfamily.org/dox/group__TutorialGeometry.html', note: 'C++에서 Isometry3d·Quaterniond 쓰는 법.' }
      ],
      quiz: [
        {
          id: 'q1', level: '기초',
          q: '회전행렬 R ∈ SO(3)의 역행렬은?',
          options: ['R', 'Rᵀ', '−R', 'R²'],
          answer: 1,
          explain: '직교행렬이라 RᵀR = I 입니다. 역회전은 전치 하나로 끝나고, 수치적으로도 안정적입니다.'
        },
        {
          id: 'q2', level: '전공',
          q: 'T = [[R, t], [0, 1]] 의 역행렬 T⁻¹의 이동 성분은?',
          options: ['−t', 'Rᵀt', '−Rᵀt', '−Rt'],
          answer: 2,
          explain: 'T⁻¹ = [[Rᵀ, −Rᵀt], [0,1]]. 회전을 되돌린 뒤 이동을 되돌리므로 Rᵀ를 곱한 형태입니다. 손으로 유도해 두면 디버깅이 빨라집니다.'
        },
        {
          id: 'q3', level: '기초',
          q: '회전행렬이 만족해야 하는 조건 두 가지는?',
          options: [
            'RᵀR = I, det(R) = 1',
            'RᵀR = I, det(R) = 0',
            'R = Rᵀ, det(R) = −1',
            'R² = I, det(R) = 1'
          ],
          answer: 0,
          explain: '직교성과 det = +1(반사 제외)이 SO(3)의 정의입니다. det = −1이면 거울 반사가 섞입니다.'
        },
        {
          id: 'q4', level: '전공',
          q: '핀홀 모델에서 fx를 2배로 키우면 같은 3D 점의 이미지 위치는?',
          options: [
            '이미지 중심 쪽으로 가까워진다',
            '중심에서 멀어진다(확대된다)',
            '변하지 않는다',
            '세로로만 움직인다'
          ],
          answer: 1,
          explain: 'u = fx·X/Z + cx 이므로 fx가 커지면 중심에서의 거리가 비례해 커집니다. 망원 렌즈처럼 화각이 좁아지고 물체가 크게 보입니다.'
        },
        {
          id: 'q5', level: '전공',
          q: '카메라 좌표계에서 Z = 0 인 점을 투영하면?',
          options: [
            '픽셀 (cx, cy)에 맺힌다',
            '0으로 나누게 되어 정의되지 않는다(무한대)',
            '항상 화면 밖으로 나간다',
            '음수 픽셀이 된다'
          ],
          answer: 1,
          explain: 'u = fx·X/Z + cx 에서 Z=0이면 나눗셈이 불가능합니다. Z<0(카메라 뒤)이면 수식은 계산되지만 그럴듯한 픽셀 좌표가 나옵니다 — 뒤집힌 점이 화면에 찍힌 것처럼 보이는 것이 더 위험합니다. 코드에서는 Z > near 로 반드시 걸러야 합니다.'
        },
        {
          id: 'q6', level: '전공',
          q: '오일러각(yaw-pitch-roll)에서 짐벌락이 생기는 조건은?',
          options: [
            'pitch가 ±90°에 가까워져 yaw축과 roll축이 정렬될 때',
            'yaw가 0일 때',
            'roll이 180°일 때',
            '세 각이 모두 45°일 때'
          ],
          answer: 0,
          explain: 'pitch ±90°에서 두 회전축이 겹쳐 한 자유도가 사라집니다. 그래서 자세 표현과 보간에는 쿼터니언(또는 회전벡터)을 씁니다.'
        },
        {
          id: 'q7', level: '기초',
          q: 'OpenCV 카메라 좌표계의 축 방향은?',
          options: [
            'x 오른쪽, y 위, z 앞',
            'x 오른쪽, y 아래, z 앞(광축)',
            'x 앞, y 왼쪽, z 위',
            'x 앞, y 오른쪽, z 아래'
          ],
          answer: 1,
          explain: 'OpenCV는 이미지 좌표(u 오른쪽, v 아래)와 맞추기 위해 x right, y down, z forward를 씁니다. ROS REP-103(x forward, y left, z up)과 다르므로 변환이 필요합니다.'
        },
        {
          id: 'q8', level: '기초',
          q: '픽셀 (u,v)와 깊이 Z가 주어졌을 때 3D 점의 X 좌표는? (K의 fx, cx 사용)',
          options: [
            'X = (u − cx)·Z / fx',
            'X = (u − cx)·fx / Z',
            'X = (u − cx) / Z',
            'X = fx·Z / (u − cx)'
          ],
          answer: 0,
          explain: 'u = fx·X/Z + cx 를 X에 대해 풀면 X = (u − cx)·Z/fx 입니다. 역투영의 기본 식이고, Y도 같은 형태입니다.'
        },
        {
          id: 'q9', level: '전공',
          q: '쿼터니언을 계속 곱할 때 정규화(norm = 1)가 필요한 이유는?',
          options: [
            '수치 오차로 크기가 변하면 회전이 아닌 스케일 변환이 섞이기 때문',
            '곱셈 속도가 빨라지기 때문',
            '부호가 바뀌기 때문',
            '오일러각으로 변환이 안 되기 때문'
          ],
          answer: 0,
          explain: '단위 쿼터니언만 순수 회전입니다. 반복 곱셈에서 크기가 1에서 벗어나면 벡터가 늘거나 줄어듭니다. q와 −q는 같은 회전이라는 점도 함께 기억하세요.'
        },
        {
          id: 'q10', level: '대학원',
          q: '월드 좌표 P_w를 카메라 좌표로 옮기는 식은? (카메라 중심 C)',
          options: [
            'P_c = R·P_w + t  (t = −R·C)',
            'P_c = Rᵀ·P_w + C',
            'P_c = R·(P_w + C)',
            'P_c = Rᵀ·(P_w − C)'
          ],
          answer: 0,
          explain: 'P_c = R(P_w − C) = R·P_w − R·C 이므로 t = −R·C 입니다. extrinsic [R|t]의 t가 카메라 위치가 아니라 −R·C라는 점이 실무에서 자주 틀리는 부분입니다.'
        },
        {
          id: 'q11', level: '전공', type: 'num',
          q: 'fx = 615, cx = 320, 카메라 좌표 X = 0.2 m, Z = 2.0 m 일 때 픽셀 u 는? (u = fx·X/Z + cx)',
          answer: 381.5, tol: 1.5, unit: 'px',
          explain: '615 × 0.2 / 2.0 = 61.5 이므로 u = 61.5 + 320 = 381.5 px 입니다. fx를 2배로 하면 443 px가 되어 중심에서 더 멀어집니다.'
        },
        {
          id: 'q12', level: '전공', type: 'cloze',
          q: 'Eigen의 Quaterniond는 내부 저장 순서가 ([1],x,y,z)이고, ROS의 geometry_msgs/Quaternion 메시지와 scipy는 (x,y,z,[1]) 순서입니다. (같은 말)',
          answers: [['w'], ['w']],
          explain: 'Eigen은 w를 앞에 두고(coeffs()로 꺼내면 x,y,z,w 로 바뀝니다), ROS 메시지·scipy는 w를 뒤에 둡니다. 순서를 섞으면 회전이 조용히 틀어지므로 경계에서 항상 확인해야 합니다.'
        }
      ]
    },

    /* ───────────────────────────── 어른 · 시민 교양 ───────────────────────────── */
    'civic-law-health': {
      id: 'civic-law-health',
      validUntil: '2026-12-31',
      facts: ['health.rate', 'health.employee_share', 'ltc.rate_of_income', 'ltc.rate_of_health', 'pension.rate', 'pension.employee_share', 'local.score_won', 'meal.nontaxable', 'special.cancer', 'special.rare'],
      objectives: [
        '법률안이 발의되어 법이 되기까지의 단계를 순서대로 말할 수 있다',
        '본회의 의결 정족수와 "통과" 이후 남은 절차를 구분한다',
        '대통령 거부권과 재의결 요건을 안다',
        '뉴스의 "국회 본회의 통과"가 지금 어느 단계인지 판단한다',
        '2026년 건강보험료율로 내 급여에서 빠지는 건보료·장기요양료·국민연금을 계산한다'
      ],
      viz: [
        { key: 'billflow', title: '법률안 입법 과정 타임라인', desc: '발의부터 공포·시행까지 단계를 눌러 확인합니다. 의원 발의와 정부 제출 경로 차이, 본회의 의결 정족수, 거부권 이후 재의결까지 한 화면에.' },
        { key: 'insurance', title: '건강보험료 계산기 (연도 자동)', desc: '보수월액을 움직여 건강보험료·장기요양보험료의 본인·사업주 부담을 확인합니다. 요율은 facts.json의 오늘 날짜 값을 쓰고, 고지서처럼 10원 미만을 버립니다. 피부양자 가능성도 함께 체크합니다.' }
      ],
      refs: [
        { title: '대한민국 헌법 제49조 · 제53조', url: 'https://www.law.go.kr/법령/대한민국헌법', note: '의결 정족수와 법률의 공포·재의결 조항 원문.' },
        { title: '국회법 (법률안 심사 절차)', url: 'https://www.law.go.kr/법령/국회법', note: '제79조(발의), 제86조(체계·자구 심사) 등.' },
        { title: '국회 의안정보시스템', url: 'https://likms.assembly.go.kr/bill/main.do', note: '실제 법률안의 심사 단계·회의록을 추적할 수 있습니다.' },
        { title: '보건복지부, 2026년 건강보험료율 7.19% 결정 (2025-08-28)', url: 'https://www.mohw.go.kr/board.es?act=view&bid=0027&list_no=1487279&mid=a10503000000', note: '건정심 의결 보도자료.' },
        { title: '보건복지부, 2026년도 장기요양보험료율 0.9448% (2025-11-04)', url: 'https://www.mohw.go.kr/board.es?act=view&bid=0027&list_no=1487817&mid=a10503010100', note: '건강보험료 대비 13.14%.' },
        { title: '국민건강보험공단', url: 'https://www.nhis.or.kr', note: '내 보험료 조회·피부양자 기준 확인.' }
      ],
      quiz: [
        {
          id: 'q1', level: '기초',
          q: '국회의원이 법률안을 발의할 때 필요한 요건은?',
          options: ['의원 1인', '의원 10인 이상의 찬성', '의원 30인 이상', '소속 정당의 승인'],
          answer: 1,
          explain: '국회법상 의원 10인 이상의 찬성으로 발의합니다. 위원장이 제안하거나 정부가 제출하는 경로도 있습니다.'
        },
        {
          id: 'q2', level: '전공',
          q: '법률안을 의결하는 본회의의 정족수는? (헌법 제49조)',
          options: [
            '재적의원 과반수 출석 + 출석의원 과반수 찬성',
            '재적의원 3분의 2 출석 + 3분의 2 찬성',
            '출석의원 과반수 찬성만 있으면 된다',
            '재적의원 전원 출석 + 전원 찬성'
          ],
          answer: 0,
          explain: '헌법은 특별한 규정이 없는 한 재적 과반수 출석과 출석 과반수 찬성으로 의결한다고 정합니다. 헌법개정안·대통령 거부권 재의결은 더 높은 요건입니다.'
        },
        {
          id: 'q3', level: '기초',
          q: '뉴스에서 "국회 본회의를 통과했다"고 할 때, 그 직후 상태는?',
          options: [
            '즉시 법으로 효력이 발생한다',
            '국회의 의결만 끝난 것이고, 정부 이송 → 공포 절차가 남아 있다',
            '대통령이 서명하면 그때부터 국회 심의가 시작된다',
            '시행령을 만들면 자동으로 폐기된다'
          ],
          answer: 1,
          explain: '국회 통과는 의결 완료입니다. 정부로 이송되어 국무회의 심의를 거쳐 대통령이 공포하고, 특별 규정이 없으면 공포 후 20일이 지나 효력이 생깁니다.'
        },
        {
          id: 'q4', level: '전공',
          q: '대통령이 법률안에 거부권을 행사한 뒤, 국회가 재의결로 확정하려면?',
          options: [
            '재적의원 과반수 출석 + 출석의원 3분의 2 이상 찬성',
            '재적의원 과반수 찬성',
            '출석의원 과반수 찬성',
            '재적의원 3분의 1 찬성'
          ],
          answer: 0,
          explain: '헌법 제53조. 거부권이 있어도 재적 과반수 출석과 출석 3분의 2가 찬성하면 그대로 확정됩니다. 그래서 여소야대 구도에서 숫자 싸움이 됩니다.'
        },
        {
          id: 'q5', level: '전공',
          q: '2026년 10월 시행 국회법 기준으로, 법제사법위원회가 소관위를 거친 법률안에 대해 할 수 있는 일은?',
          options: [
            '정책 타당성을 다시 따져 내용을 고칠 수 있다',
            '60일 안에 심사를 못 마치면 자동 폐기된다',
            '체계·자구를 심사하며 그 범위를 벗어난 심사는 할 수 없다',
            '본회의 부의 거부 결정은 법사위만 할 수 있다'
          ],
          answer: 2,
          explain: '제86조①의 체계·자구 심사가 원칙이고, 2026-10-02 시행 개정(제86조⑤)으로 그 범위를 벗어난 심사는 할 수 없게 되었습니다. 기한을 넘겨도 자동 폐기는 아니고 소관위원장이 본회의 부의를 요구할 수 있습니다(제86조③). 부의 거부 결정은 법사위를 포함한 모든 위원회가 할 수 있습니다(제87조①).'
        },
        {
          id: 'q6', level: '기초',
          q: '법률의 효력 발생 시점으로 원칙은? (특별한 규정이 없을 때)',
          options: ['공포한 날', '공포 후 20일 경과', '국회 통과일', '시행령 공포일'],
          answer: 1,
          explain: '헌법 제53조 제2항. 부칙에서 "공포한 날부터 시행"처럼 따로 정하면 그에 따릅니다. 그래서 같은 날 통과된 법도 시행일이 제각각입니다.'
        },
        {
          id: 'q7', level: '기초',
          q: '2026년 직장가입자 건강보험료율은?',
          options: ['6.99%', '7.09%', '7.19%', '7.29%'],
          answer: 2,
          explain: '2025년 7.09%에서 0.1%p 인상된 7.19%입니다(2025-08-28 건강보험정책심의위원회 의결). 2027년에도 7.19%로 동결되었습니다. 가입자와 사업주가 절반씩 부담합니다.'
        },
        {
          id: 'q8', level: '전공', type: 'num',
          q: '월 보수 300만 원인 직장가입자가 급여에서 내는 건강보험료(본인 부담)는 몇 원? (2026년, 원 단위)',
          answer: 107850, tol: 60, unit: '원',
          explain: '300만 × 7.19% = 215,700원이 전체 보험료이고, 가입자와 사업주가 절반씩이므로 본인은 107,850원입니다. 여기에 장기요양보험료 본인분 14,170원이 더해져 합계 122,020원이 됩니다.'
        },
        {
          id: 'q9', level: '전공',
          q: '2026년 장기요양보험료를 건강보험료로 계산하는 방식은?',
          options: [
            '건강보험료의 12.95%',
            '건강보험료의 13.14%',
            '보수월액의 13.14%',
            '소득의 1%'
          ],
          answer: 1,
          explain: '2026년 장기요양보험료율은 소득 대비 0.9448%이고, 건강보험료 대비로는 13.14%입니다(2025년 12.95%, 2027년 13.90%). 보험료 고지서에서 두 줄로 나뉘어 보이는 이유입니다.'
        },
        {
          id: 'q10', level: '전공',
          q: '직장가입자의 피부양자로 등재되면?',
          options: [
            '건강보험료를 절반만 낸다',
            '소득·재산 요건을 충족하면 별도 보험료 없이 급여를 받는다',
            '장기요양보험료만 낸다',
            '보험료가 두 배가 된다'
          ],
          answer: 1,
          explain: '소득(연 2,000만 원 이하 등)과 재산 요건을 충족하면 직장가입자에 얹혀 보험료 없이 가입됩니다. 요건을 넘으면 지역가입자로 전환되어 보험료가 부과됩니다.'
        },
        {
          id: 'q11', level: '전공', type: 'num',
          q: '월 보수 300만 원인 사업장가입자가 2026년에 급여에서 내는 국민연금 보험료는 몇 원? (본인 부담, 원 단위)',
          answer: 142500, tol: 60, unit: '원',
          explain: '2026년 국민연금 보험료율은 전체 9.5%(2025년 9.0%)입니다. 사업장가입자는 절반인 4.75%를 부담하므로 300만 × 4.75% = 142,500원입니다. 2027년은 전체 10%, 본인 5%로 150,000원이 됩니다. 2033년 13%까지 매년 0.5%p(본인 0.25%p)씩 오릅니다.'
        },
        {
          id: 'q12', level: '기초', type: 'cloze',
          q: '법제사법위원회는 소관위를 통과한 법률안의 [1]·[2] 심사를 합니다. (괄호에 들어갈 두 말)',
          answers: [['체계'], ['자구']],
          explain: '체계는 다른 법과 충돌하지 않는지·용어가 일관적인지, 자구는 문장 표현이 정확한지를 봅니다. 2026년 10월 개정으로 법사위는 이 범위를 벗어나 심사할 수 없습니다(국회법 제86조⑤).'
        }
      ]
    },
    /* ───────────────────────────── 로봇 공학 ───────────────────────────── */
    'rb-extreme-slam': {
      id: 'rb-extreme-slam',
      objectives: [
        '광산·터널에서 센서별 실패 모드를 조건과 함께 설명한다',
        '점-평면 ICP의 헤시안과 조건수로 퇴화 방향을 진단한다',
        '퇴화 방향을 IMU·휠·레이더 도플러로 보완하는 구조를 설계한다',
        '분진 전처리와 안전 검출(재현율)의 trade-off를 설명한다',
        '시간동기·외부보정 오차가 퇴화에서 증폭되는 이유를 안다',
        'ablation으로 각 센서·모듈의 기여를 수치화한다'
      ],
      viz: [
        { key: 'degeneracy', title: '터널 퇴화와 조건수', desc: '끝벽 점 수·법선 잡음·휠 prior를 바꾸며 점-평면 ICP 헤시안의 고유값과 조건수를 봅니다. 옆벽만 있으면 진행축 고유값이 0이 되어 해가 미끄러지고, 끝벽이나 prior가 그 방향을 묶습니다.' }
      ],
      refs: [
        { title: 'Zhang, On Degeneracy of Optimization-based State Estimation Problems (ICRA 2016)', url: 'https://ieeexplore.ieee.org/document/7487276', note: '조건수와 퇴화 부분공간으로 관측 불가 방향을 판정한 고전.' },
        { title: 'Tuna et al., X-ICP: Localizability-Aware LiDAR Registration (T-RO 2024)', url: 'https://arxiv.org/abs/2211.16335', note: '아이겐공간에서 방향별 full/partial/none 판정, 제약된 ICP.' },
        { title: 'Forster et al., IMU Preintegration on Manifold (RSS 2015)', url: 'https://arxiv.org/abs/1512.02363', note: '사전적분과 공분산 전파의 표준 유도.' },
        { title: 'Hu et al., FIRE-LIVWO: Failure-Immune mmWave Radar-Enhanced Odometry (2026)', url: 'https://arxiv.org/abs/2609.05325', note: '4D 레이더 도플러·휠 NHC·퇴화 감지를 광산에서 결합한 사례.' },
        { title: 'Hu et al., DURAL: LiDAR-Inertial-UWB-Wheel Fusion for Coal Mine Robots (2026)', url: 'https://doi.org/10.1002/rob.70200', note: 'UWB 절대 기준과 휠 결합, 광산 실험 수치.' },
        { title: 'Hao et al., Multimodal SLAM for global mapping of underground coal mines (Scientific Reports, 2025)', url: 'https://www.nature.com/articles/s41598-025-21053-y', note: '라이다-관성-휠 전방과 구형 타깃 기반 백엔드.' },
        { title: 'Ceres Solver, Loss Functions', url: 'https://ceres-solver.org/nnls_modeling.html#lossfunction', note: 'Huber·Cauchy 등 강건 커널의 실제 정의와 사용법.' },
        { title: 'DARPA Subterranean Challenge', url: 'https://www.darpa.mil/program/darpa-subterranean-challenge', note: '지하 터널·광산·도시 지하 환경의 대표 벤치마크.' }
      ],
      quiz: [
        {
          id: 'q1', level: '기초',
          q: '긴 직선 갱도에서 GNSS 대신 지도의 절대 기준을 잡아 주는 것으로 가장 알맞은 것은?',
          options: ['UWB 앵커·측량 타깃', '더 높은 해상도의 카메라', '더 빠른 IMU', '더 큰 배터리'],
          answer: 0,
          explain: '긴 갱도에는 닫을 루프가 없어 상대 오차가 계속 쌓입니다. UWB·구형 타깃·토탈스테이션 측량점이 절대 위치 제약을 제공합니다.'
        },
        {
          id: 'q2', level: '전공',
          q: '곧은 터널에서 옆벽만 보일 때 점-평면 ICP 이동 헤시안 H = Σ n nᵀ 의 rank는? (3차원)',
          options: ['3', '2', '1', '0'],
          answer: 1,
          explain: '벽 법선이 단면 평면(y,z)에만 있으면 진행축 x 성분이 0이라 rank가 2가 됩니다. x 방향 고유값이 0이 되어 그 방향으로 해가 자유롭게 미끄러집니다.'
        },
        {
          id: 'q3', level: '전공',
          q: '조건수 κ = λmax/λmin 이 무한대에 가까워질 때의 의미로 가장 정확한 것은?',
          options: [
            '특정 방향의 정보가 없어 해가 그 방향으로 미끄러진다',
            '모든 방향이 골고루 관측된다',
            '계산이 빨라진다',
            '측정 잡음이 0이 된다'
          ],
          answer: 0,
          explain: '최소 고유값이 0에 가까우면 그 고유벡터 방향으로 비용이 평평해집니다. 최적화기는 그 방향을 결정하지 못하고 예측값 주변을 떠돌거나 미끄러집니다.'
        },
        {
          id: 'q4', level: '전공',
          q: '퇴화 방향에 강건 커널(Huber 등)만으로는 대응하기 어려운 이유는?',
          options: [
            '퇴화 방향은 잔차가 크지 않아 가중을 줄일 신호가 없기 때문',
            '강건 커널은 계산이 너무 느리기 때문',
            '강건 커널은 회전을 다루지 못하기 때문',
            '퇴화에서는 잔차가 항상 무한대이기 때문'
          ],
          answer: 0,
          explain: '이상치는 잔차가 커서 downweight할 수 있지만, 퇴화는 비용이 평평해 잔차가 작습니다. 그래서 헤시안 고유값으로 따로 감지하고, 관측 불가 방향의 업데이트를 제한하거나 다른 센서로 채워야 합니다.'
        },
        {
          id: 'q5', level: '기초',
          q: '분진이 라이다에 만드는 주된 문제는?',
          options: [
            '허공에 거짓 점이 생겨 가짜 구조가 지도에 쌓인다',
            '라이다가 자동으로 꺼진다',
            '거리 값이 항상 0이 된다',
            '색 정보가 사라진다'
          ],
          answer: 0,
          explain: '빔이 입자에 반사되면 실제 벽보다 가까운 곳에 점이 찍힙니다. 이것이 지도에 쌓이면 벽이 앞으로 밀리고 정합이 옆으로 끌립니다.'
        },
        {
          id: 'q6', level: '전공',
          q: '회전형 라이다의 deskew(모션 보정)가 필요한 이유는?',
          options: [
            '한 스캔 안에서도 점마다 취득 시각이 달라 이동 중 형상이 번지기 때문',
            '점의 색을 맞추기 위해',
            '거리 단위를 바꾸기 위해',
            '반사율을 보정하기 위해'
          ],
          answer: 0,
          explain: '회전형 라이다는 한 바퀴 도는 동안 점을 순서대로 얻습니다. IMU·오도메트리로 점을 같은 시각의 좌표계로 옮기지 않으면 빠른 주행에서 벽이 대각선으로 번집니다.'
        },
        {
          id: 'q7', level: '전공',
          q: '4D 레이더의 도플러가 터널에서 특히 유용한 이유는?',
          options: [
            '형상과 무관하게 시선 방향 속도를 직접 주기 때문',
            '점이 라이다보다 촘촘하기 때문',
            '색을 측정하기 때문',
            '중력 방향을 알려 주기 때문'
          ],
          answer: 0,
          explain: '도플러는 물체 형상이 아니라 상대 속도에 반응합니다. 매끈한 터널 벽에서도 정지 물체의 상대 속도를 측정해 진행축 속도 제약으로 쓸 수 있습니다.'
        },
        {
          id: 'q8', level: '전공',
          q: '휠 오도메트리를 자세 인자 대신 속도 인자로 넣는 이유로 가장 알맞은 것은?',
          options: [
            '자세로 다시 적분하면 오차가 이중으로 쌓이기 때문',
            '속도가 항상 정확하기 때문',
            '자세 인자는 계산이 불가능하기 때문',
            'IMU와 충돌하기 때문'
          ],
          answer: 0,
          explain: '휠 속도를 적분해 자세를 만들고 그것을 다시 인자로 넣으면 같은 오차가 두 번 들어갑니다. 속도 제약(NHC 포함)으로 넣고 IMU 사전적분과 함께 푸는 편이 안정적입니다.'
        },
        {
          id: 'q9', level: '대학원',
          q: 'Zhang(2016)과 X-ICP(2024)의 공통 아이디어로 가장 알맞은 것은?',
          options: [
            '헤시안을 고유분해해 관측 가능한 방향과 아닌 방향을 나누고 업데이트를 제한한다',
            '라이다 점 수를 무조건 늘린다',
            '카메라만 사용한다',
            '루프 클로저를 항상 끈다'
          ],
          answer: 0,
          explain: '두 방법 모두 정합 문제의 헤시안(정보행렬)을 아이겐공간에서 분석해 퇴화 방향을 판정하고, 그 방향의 업데이트를 제한하거나 다른 오도메트리에 맡깁니다.'
        },
        {
          id: 'q10', level: '대학원',
          q: '광산 SLAM에서 구형 타깃·UWB를 쓰는 이유로 가장 알맞은 것은?',
          options: [
            '긴 갱도에 기하학적 루프가 없어 절대 기준이 필요하기 때문',
            '라이다를 대체하기 위해',
            '계산 속도를 높이기 위해',
            '분진을 제거하기 위해'
          ],
          answer: 0,
          explain: '왕복하지 않는 긴 갱도에서는 루프 클로저를 기대하기 어렵습니다. 구형 타깃·UWB·측량점이 누적 오차를 끊는 절대 기준 역할을 합니다.'
        },
        {
          id: 'q11', level: '전공', type: 'num',
          q: '옆벽 300점(법선 ±y), 끝벽 100점(법선 ±x)일 때 H = Σ n nᵀ 의 조건수 κ는?',
          answer: 3, tol: 0.05, unit: '',
          explain: 'λx = 100, λy = 300 이므로 κ = 300/100 = 3입니다. 끝벽 점이 10개라면 κ = 30이 되어 진행축 정보가 10배 약해집니다.'
        },
        {
          id: 'q12', level: '전공', type: 'cloze',
          q: '터널에서 점-평면 ICP의 [1] 행렬 최소 고유값이 0에 가까워지면 [2] 축 방향이 관측 불가능해진다.',
          answers: [['헤시안', '정보'], ['진행', '터널']],
          explain: '헤시안(정보행렬)의 최소 고유값이 0에 가까우면 그 고유벡터 방향으로 비용이 평평해집니다. 곧은 터널에서는 진행축이 대표적인 관측 불가 방향입니다.'
        }
      ]
    },
    'cv-extrinsic-calib': {
      id: 'cv-extrinsic-calib',
      objectives: [
        '내부·외부·시간·레버암 보정을 증상으로 구분하고 순서를 정한다',
        'SE(3) 표기와 센서 좌표계 관례를 혼동 없이 읽고 합성한다',
        '타겟 PnP·평면 교차로 초기값을 만들고 최적화로 다듬는 절차를 설명한다',
        'Hand-Eye AX=XB의 관측 조건(서로 다른 회전축 2개)을 이해한다',
        '시간 오프셋을 회전 실험으로 추정하고 residual의 S자로 진단한다',
        '지게차의 레버암·진동·온도로 보정이 틀어지는 경로를 진단한다'
      ],
      viz: [
        { key: 'extrinsic', title: '외부보정 오차와 거리별 residual', desc: '요·피치·이동 오차를 바꾸며 라이다 점을 영상에 투영합니다. 가까운 팔레트와 먼 선반의 어긋남이 다르게 커지는 것을 보고, 남은 오차가 회전인지 이동인지 판별하세요.' }
      ],
      refs: [
        { title: 'Levinson & Thrun, Automatic Online Calibration of Cameras and Lasers (RSS 2013)', url: 'https://www.roboticsproceedings.org/rss09/p29.pdf', note: '에지 정합 기반 온라인 보정의 고전.' },
        { title: 'Pandey et al., Automatic Extrinsic Calibration of Vision and Lidar by Maximizing Mutual Information (JFR 2015)', url: 'https://onlinelibrary.wiley.com/doi/10.1002/rob.21542', note: '상호정보량으로 조명 변화에 강한 보정.' },
        { title: 'Furgale, Rehder, Siegwart, Unified Temporal and Spatial Calibration for Multi-Sensor Systems (IROS 2013)', url: 'https://ieeexplore.ieee.org/document/6696480', note: '시간 오프셋과 외부보정을 함께 추정하는 연속시간 프레임워크(Kalibr의 바탕).' },
        { title: 'Park & Martin, Robot Sensor Calibration: Solving AX=XB on the Euclidean Group (IEEE T-RA 1994)', url: 'https://ieeexplore.ieee.org/document/326928', note: 'Hand-Eye 보정의 표준 해법.' },
        { title: 'OpenCV, Camera Calibration and PnP', url: 'https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html', note: 'solvePnP·calibrateCamera의 실제 API와 좌표 규약.' },
        { title: 'IEEE 1588 Precision Time Protocol', url: 'https://standards.ieee.org/ieee/1588/6825/', note: 'PTP·gPTP로 센서 시계를 묶는 표준.' },
        { title: 'ROS 2 tf2 and REP 103 (Standard Units and Coordinate Conventions)', url: 'https://ros.org/reps/rep-0103.html', note: '좌표축 관례를 팀에서 합의할 때.' }
      ],
      quiz: [
        {
          id: 'q1', level: '기초',
          q: '카메라로 본 팔레트와 라이다로 잰 팔레트를 같은 좌표로 합치려면 가장 먼저 필요한 것은?',
          options: ['두 센서 사이의 회전·이동(외부 파라미터)', '더 높은 해상도의 카메라', '더 빠른 네트워크', '배터리 용량'],
          answer: 0,
          explain: '두 센서는 각자 자기 좌표계로 말합니다. 그 사이의 R·t(SE(3))를 알아야 한 점을 다른 좌표계로 옮길 수 있습니다.'
        },
        {
          id: 'q2', level: '기초',
          q: '시간 오프셋이 있다는 사실이 가장 뚜렷하게 드러나는 주행 상황은?',
          options: ['제자리에서 회전할 때', '완전히 정지해 있을 때', '직선으로 일정 속도로 갈 때', '센서 전원을 끄고 켤 때'],
          answer: 0,
          explain: '시각 차이는 각속도와 곱해져 가짜 회전·가짜 이동을 만듭니다. 정지나 직진에서는 거의 보이지 않고, 회전할 때 residual이 커집니다.'
        },
        {
          id: 'q3', level: '전공',
          q: 'T(C←L)의 의미로 가장 정확한 것은?',
          options: ['라이다 좌표계의 점을 카메라 좌표계로 옮기는 변환', '카메라 점을 라이다로 옮기는 변환', '카메라 내부 파라미터', '시간 오프셋'],
          answer: 0,
          explain: '표기는 오른쪽 아래에서 왼쪽 위로 읽습니다. p_C = R p_L + t 이므로 라이다→카메라 변환입니다.'
        },
        {
          id: 'q4', level: '전공',
          q: '라이다가 보드의 평면만 관측했을 때 결정할 수 없는 자유도는?',
          options: ['평면 법선 축 둘레의 회전', '평면까지의 거리', '법선 방향', '보드의 크기'],
          answer: 0,
          explain: '평면은 그 법선 둘레로 회전해도 같은 평면입니다. 그래서 태그 패턴·모서리 같은 비대칭 특징이 필요합니다.'
        },
        {
          id: 'q5', level: '전공',
          q: 'Hand-Eye AX=XB 보정이 실패하는 대표적인 운동은?',
          options: ['한 축으로만 회전하는 평면 주행', '서로 다른 두 축으로 회전', '직진과 회전을 섞은 주행', '여러 번 왕복한 주행'],
          answer: 0,
          explain: '회전축이 모두 평행하면 그 축 방향 성분이 관측되지 않습니다. 서로 다른 축의 회전이 최소 두 개 필요합니다.'
        },
        {
          id: 'q6', level: '전공',
          q: '재투영 residual이 아주 작은데도 보정이 틀렸을 수 있는 경우는?',
          options: ['모든 점을 한 평면에만 모아 맞춘 경우', '잡음이 0인 경우', '카메라 해상도가 높은 경우', '렌즈 왜곡을 보정한 경우'],
          answer: 0,
          explain: '한 평면에 수직인 방향의 오차는 residual에 나타나지 않습니다. 자세 다양성이 없으면 작은 residual이 거짓 보증이 됩니다.'
        },
        {
          id: 'q7', level: '대학원',
          q: '보드 기준 자세 T(C←B)와 T(L←B)로 T(C←L)을 구하는 식은?',
          options: ['T(C←B)·(T(L←B))⁻¹', 'T(L←B)·(T(C←B))⁻¹', 'T(C←B)+T(L←B)', 'T(C←B)·T(L←B)'],
          answer: 0,
          explain: '카메라→보드→라이다 순으로 이어 붙이되, 보드→라이다는 역변환입니다. T_CL = T_CB · T_BL, T_BL = (T_LB)^-1 입니다.'
        },
        {
          id: 'q8', level: '대학원',
          q: '카메라-라이다 정합에 상호정보량(MI)을 쓰는 이유로 가장 알맞은 것은?',
          options: ['밝기와 반사율의 비선형 관계를 조명 변화에 비교적 강하게 잡기 때문', '계산이 항상 더 빠르기 때문', '카메라 내부보정을 대신하기 때문', '시간 오프셋을 자동으로 없애기 때문'],
          answer: 0,
          explain: '두 센서의 물리량이 달라 선형 상관이 없지만 통계적 의존은 있습니다. MI는 그 의존을 재고, 조명 변화에 상대적으로 강합니다.'
        },
        {
          id: 'q9', level: '전공', type: 'num',
          q: '1.5 m/s로 직진하는 로봇에서 시각 오프셋이 10 ms이면, 진행 방향으로 생기는 가짜 이동은 몇 cm인가?',
          answer: 1.5, tol: 0.05, unit: 'cm',
          explain: '1.5 m/s × 0.010 s = 0.015 m = 1.5 cm입니다. 회전이 없으면 이 이동은 자세 오차로 드러나지 않습니다.'
        },
        {
          id: 'q10', level: '전공', type: 'num',
          q: '요 오차 0.5도가 있을 때 9 m 앞 물체가 영상에서 횡방향으로 어긋나는 거리는 약 몇 cm인가?',
          answer: 7.9, tol: 0.3, unit: 'cm',
          explain: '9 m × tan(0.5°) = 9 × 0.00873 ≈ 0.0785 m = 7.9 cm입니다. 각도 오차의 거리 오차는 거리에 비례합니다.'
        },
        {
          id: 'q11', level: '전공', type: 'cloze',
          q: '카메라-라이다 외부보정은 두 좌표계 사이의 [1](3자유도)과 [2](3자유도)를 구하는 일이다.',
          answers: [['회전', '자세'], ['이동', '병진']],
          explain: '회전 R(3)과 이동 t(3)을 합쳐 6자유도 SE(3)입니다. 여기에 시간 오프셋 1자유도가 별도로 붙습니다.'
        },
        {
          id: 'q12', level: '대학원', type: 'cloze',
          q: 'Hand-Eye AX=XB에서 로봇이 한 축으로만 회전하면 그 축 방향 성분을 [1]할 수 없어, 최소 [2]개의 서로 다른 회전축이 필요하다.',
          answers: [['관측', '추정'], ['2', '두']],
          explain: '회전축이 평행하면 R_X의 그 축 둘레 성분이 해에 영향을 주지 않습니다. 축이 다른 회전을 두 번 이상 넣어야 3자유도가 결정됩니다.'
        }
      ]
    },
    'rb-ai-slam': {
      id: 'rb-ai-slam',
      objectives: [
        '전통 SLAM과 학습 SLAM의 스펙트럼을 부품별로 구분한다',
        'SuperPoint·SuperGlue·LightGlue가 각각 무엇을 학습하는지 설명한다',
        '학습 루프 클로저의 false positive 위험과 기하 검증의 역할을 안다',
        'DROID-SLAM과 NeRF·3DGS SLAM의 원리와 비용을 비교한다',
        '젯슨에서 지연 예산을 세우고 병목을 줄이는 방법을 안다',
        '하이브리드 구조로 학습이 죽어도 시스템이 살아남게 설계한다'
      ],
      viz: [
        { key: 'learnmatch', title: '고전 매처 vs 학습 매처', desc: '회전과 조명 잡음을 키우며 두 매처의 대응을 비교합니다. 고전 기술자는 회전에 무너지고, 학습형은 상대적으로 버티지만 이상치는 남습니다. 초록이 정답, 빨강이 오답입니다.' }
      ],
      refs: [
        { title: 'DeTone et al., SuperPoint: Self-Supervised Interest Point Detection and Description (CVPRW 2018)', url: 'https://arxiv.org/abs/1712.07629', note: '히트맵+기술자, 호모그래피 자기지도.' },
        { title: 'Sarlin et al., SuperGlue: Learning Feature Matching with Graph Neural Networks (CVPR 2020)', url: 'https://arxiv.org/abs/1911.11763', note: 'attention + 최적 수송(Sinkhorn).' },
        { title: 'Lindenberger et al., LightGlue: Local Feature Matching at Light Speed (ICCV 2023)', url: 'https://arxiv.org/abs/2306.13643', note: '적응적 깊이로 속도를 크게 줄인 매처.' },
        { title: 'Arandjelovic et al., NetVLAD (CVPR 2016)', url: 'https://arxiv.org/abs/1511.07247', note: '학습 장소 인식의 출발점.' },
        { title: 'Teed & Deng, DROID-SLAM (NeurIPS 2021)', url: 'https://arxiv.org/abs/2108.10869', note: 'dense flow + 미분 가능 BA의 반복 갱신.' },
        { title: 'Kerbl et al., 3D Gaussian Splatting for Real-Time Radiance Field Rendering (SIGGRAPH 2023)', url: 'https://arxiv.org/abs/2308.04079', note: '가우시안 표현과 타일 기반 래스터화.' },
        { title: 'Keetha et al., SplaTAM: Splat, Track & Map 3D Gaussians for Dense RGB-D SLAM (CVPR 2024)', url: 'https://arxiv.org/abs/2312.02126', note: '렌더링 손실로 자세를 갱신하는 3DGS SLAM.' },
        { title: 'Mildenhall et al., NeRF (ECCV 2020)', url: 'https://arxiv.org/abs/2003.08934', note: '볼류메트릭 표현의 원논문.' },
        { title: 'OpenLORIS-Scene Dataset', url: 'https://github.com/openloris/OpenLORIS-Scene', note: '조명·물체 변화가 있는 장기 SLAM 벤치마크.' }
      ],
      quiz: [
        {
          id: 'q1', level: '기초',
          q: 'SuperPoint의 검출 헤드가 출력하는 것은?',
          options: ['각 픽셀이 코너일 확률(히트맵)', '객체의 경계 상자', '카메라 자세', '깊이 맵'],
          answer: 0,
          explain: '검출 헤드는 코너 확률 히트맵을, 기술자 헤드는 256차원 벡터를 냅니다. 두 헤드를 같은 인코더에서 뽑습니다.'
        },
        {
          id: 'q2', level: '기초',
          q: '3D Gaussian Splatting이 장면을 표현하는 기본 단위는?',
          options: ['가우시안(위치·공분산·불투명도·색)', '삼각형 메시', '복셀 격자', '점 하나'],
          answer: 0,
          explain: '수백만 개의 3D 가우시안을 화면에 투영해 깊이 순으로 알파 합성합니다. 메시 없이도 실시간 렌더가 가능합니다.'
        },
        {
          id: 'q3', level: '전공',
          q: 'LightGlue가 SuperGlue보다 빠른 핵심 이유는?',
          options: ['장면 난이도에 따라 층·폭을 줄이는 적응적 계산', '기술자를 8비트로 줄여서', '카메라를 한 대만 써서', '최적화를 쓰지 않아서'],
          answer: 0,
          explain: '쉬운 쌍은 적은 층에서 일찍 끝내고, 어려운 쌍만 깊게 갑니다. 정확도를 크게 잃지 않고 속도를 얻습니다.'
        },
        {
          id: 'q4', level: '전공',
          q: 'DROID-SLAM의 핵심 구성으로 가장 알맞은 것은?',
          options: ['dense 광류와 미분 가능한 BA 층의 반복 갱신', 'ORB 특징과 BoW 루프', 'IMU 사전적분만', '점유격자와 A*'],
          answer: 0,
          explain: '모든 픽셀의 flow를 예측하고, BA 층이 기하 일관성을 계산하며, GRU가 그 오차를 보고 다시 갱신합니다.'
        },
        {
          id: 'q5', level: '전공',
          q: '학습 매처를 써도 RANSAC·기하 검증이 필요한 이유는?',
          options: ['학습 매처도 잘못된 대응(이상치)을 내기 때문', '학습 매처는 항상 느리기 때문', '기하 검증이 조명을 보정하기 때문', 'RANSAC이 특징을 검출하기 때문'],
          answer: 0,
          explain: '학습은 좋은 후보를 더 많이 줄 뿐, 틀린 후보를 0으로 만들지 않습니다. 정밀도는 기하 검증이 만듭니다.'
        },
        {
          id: 'q6', level: '전공',
          q: '루프 클로저의 false positive가 특히 위험한 이유는?',
          options: ['잘못된 제약 하나가 지도 전체를 휘게 하기 때문', '계산이 느려지기 때문', '카메라가 꺼지기 때문', '루프를 찾으면 배터리가 빨리 닳기 때문'],
          answer: 0,
          explain: 'SLAM은 누적 시스템입니다. 잘못된 루프가 백엔드에 들어가면 모든 자세와 지도가 그 오차에 맞춰 변형됩니다.'
        },
        {
          id: 'q7', level: '대학원',
          q: 'SplaTAM이 자세를 추정하는 방식은?',
          options: ['현재 지도를 렌더링해 실제 영상과 비교하고 그 차이로 자세를 갱신', 'IMU만 적분', '체커보드 PnP', 'GPS와 결합'],
          answer: 0,
          explain: '렌더링이 미분 가능하므로, 영상 손실의 그래디언트로 카메라 자세를 직접 갱신합니다. 지도는 가우시안을 추가하며 키웁니다.'
        },
        {
          id: 'q8', level: '대학원',
          q: '3DGS 렌더링에서 깊이 정렬이 중요한 이유는?',
          options: ['알파 합성은 앞에서 뒤로 그려야 올바른 가림이 만들어지기 때문', '색을 압축하기 위해', '가우시안 수를 줄이기 위해', '카메라 왜곡을 보정하기 위해'],
          answer: 0,
          explain: '겹치는 가우시안을 뒤에서 앞으로 그리면 가까운 것이 가려져 색이 달라집니다. 실제 구현은 타일별로 깊이 정렬을 합니다.'
        },
        {
          id: 'q9', level: '대학원',
          q: '단안 깊이를 SLAM에 그대로 쓰기 어려운 이유로 가장 알맞은 것은?',
          options: ['절대 스케일이 없거나 학습 도메인에서 벗어나면 스케일이 틀어지기 때문', '깊이가 항상 0이기 때문', '색 정보가 없기 때문', '계산이 불가능하기 때문'],
          answer: 0,
          explain: '단안 영상만으로는 미터 단위 스케일을 알 수 없습니다. metric 모델도 도메인 밖에서는 스케일이 흔들리므로 기하·IMU로 스케일을 잡아야 합니다.'
        },
        {
          id: 'q10', level: '전공', type: 'num',
          q: '30 Hz로 동작해야 하는 SLAM에서 한 프레임에 쓸 수 있는 시간 예산은 몇 ms인가?',
          answer: 33.3, tol: 0.5, unit: 'ms',
          explain: '1/30 s = 33.3 ms입니다. 여기서 취득·전처리·통신까지 포함해 나눠야 실제 알고리즘 예산은 더 작아집니다.'
        },
        {
          id: 'q11', level: '전공', type: 'num',
          q: '정밀도가 90%인 매처가 200개의 매칭을 남겼다면, 그중 정답은 기대값으로 몇 개인가?',
          answer: 180, tol: 1, unit: '개',
          explain: '200 × 0.9 = 180개입니다. 나머지 20개는 이상치이므로 기하 검증에서 걸러야 합니다.'
        },
        {
          id: 'q12', level: '대학원', type: 'cloze',
          q: '학습 기반 SLAM은 기하 최적화를 대체하기보다 [1] 부품을 학습으로 바꾸고, 잘못된 루프는 [2] 검증으로 거른다.',
          answers: [['인지', '특징', '매칭'], ['기하', '기하학']],
          explain: '특징·매칭·깊이·지도 표현이 학습으로 바뀌고, 자세를 푸는 백엔드와 루프 확정은 기하가 맡는 하이브리드가 실무의 기본입니다.'
        }
      ]
    },
    'rb-e2e-ad': {
      id: 'rb-e2e-ad',
      objectives: [
        '모듈형 스택의 정보 손실·목적 불일치·오차 누적을 설명한다',
        'UniAD·FSD 스타일 E2E의 구조와 BEV·Occupancy 표현을 이해한다',
        '모방학습의 분포 편향과 인과 혼동을 구분한다',
        '월드 모델로 폐루프 검증하는 원리와 순환 평가의 위험을 안다',
        '개루프 지표가 왜 낙관적인지 수치로 보인다',
        '지게차·실내에 E2E를 넣을 때의 안전층·감시층 구조를 설계한다'
      ],
      viz: [
        { key: 'e2e-loop', title: '개루프 vs 폐루프 오차 누적', desc: '정책 편향과 잡음을 키우며 개루프(정답 상태에서 한 스텝)와 폐루프(자기 상태로 이어감)의 궤적을 비교합니다. 개루프 오차는 작게 보이지만 폐루프는 빠르게 벌어집니다.' }
      ],
      refs: [
        { title: 'Hu et al., Planning-oriented Autonomous Driving (UniAD, CVPR 2023)', url: 'https://arxiv.org/abs/2212.10156', note: 'track·occ·map·plan query를 한 트랜스포머로 잇는 계획 지향 구조.' },
        { title: 'Philion & Fidler, Lift, Splat, Shoot (ECCV 2020)', url: 'https://arxiv.org/abs/2008.05711', note: '깊이 분포로 카메라 특징을 BEV로 올리는 LSS.' },
        { title: 'Li et al., BEVFormer (ECCV 2022)', url: 'https://arxiv.org/abs/2203.17270', note: 'BEV query와 공간 교차 attention.' },
        { title: 'Wayve, GAIA-1: A Generative World Model for Autonomous Driving (2023)', url: 'https://arxiv.org/abs/2309.17080', note: '행동·텍스트 조건으로 주행 영상을 생성하는 월드 모델.' },
        { title: 'Codevilla et al., Exploring the Limitations of Behavior Cloning for Autonomous Driving (ICCV 2019)', url: 'https://arxiv.org/abs/1904.08980', note: '모방학습의 분포 편향·일반화 한계 실험.' },
        { title: 'Tesla AI', url: 'https://www.tesla.com/AI', note: 'FSD의 데이터 엔진·신경망 방향을 회사가 공개한 범위에서.' },
        { title: 'ISO 3691-4:2023, Driverless industrial trucks and their systems', url: 'https://www.iso.org/standard/70660.html', note: '산업차량 안전 요구사항 — 안전층을 학습과 분리하는 근거.' },
        { title: 'CARLA Simulator', url: 'https://carla.org/', note: '폐루프 자율주행 평가에 널리 쓰이는 오픈소스 시뮬레이터.' }
      ],
      quiz: [
        {
          id: 'q1', level: '기초',
          q: '모듈형 자율주행 스택의 일반적인 흐름은?',
          options: ['인지 → 예측 → 계획 → 제어', '계획 → 인지 → 제어 → 예측', '제어 → 계획 → 예측 → 인지', '예측 → 제어 → 인지 → 계획'],
          answer: 0,
          explain: '센서에서 객체를 인지하고, 그 객체의 미래를 예측하고, 경로를 계획하고, 조향·가속으로 제어합니다. 각 경계에서 정보가 요약됩니다.'
        },
        {
          id: 'q2', level: '기초',
          q: 'E2E 자율주행이 신경망에서 직접 내는 출력의 예로 가장 알맞은 것은?',
          options: ['조향각·가속도(또는 궤적)', '객체의 정답 상자만', '지도 파일', '배터리 잔량'],
          answer: 0,
          explain: '카메라 영상에서 주행 명령(조향·가속)이나 미래 궤적을 직접 냅니다. 중간 객체 목록을 사람이 정하지 않습니다.'
        },
        {
          id: 'q3', level: '전공',
          q: '모듈형 스택의 ‘정보 병목’을 가장 잘 설명한 것은?',
          options: ['객체 목록으로 요약하면서 의도·불확실성 같은 정보가 사라진다', '센서 데이터가 너무 많아서 느려진다', '네트워크 대역폭이 부족하다', '지도가 너무 정확하다'],
          answer: 0,
          explain: '계획에 필요한 것은 위치뿐 아니라 의도·확률·맥락입니다. 사람이 정한 인터페이스로 요약하면 그 정보가 전달되지 않습니다.'
        },
        {
          id: 'q4', level: '전공',
          q: '개루프 L2 지표가 실제 주행 성능을 과대평가하는 이유는?',
          options: ['매 스텝 정답 상태에서 예측해 오차 누적을 반영하지 못한다', '항상 충돌을 0으로 계산한다', '속도를 무시한다', '카메라를 쓰지 않는다'],
          answer: 0,
          explain: 'teacher forcing으로 자기 실수를 되돌릴 기회가 없습니다. 작은 편향이 쌓이는 폐루프에서는 결과가 크게 달라집니다.'
        },
        {
          id: 'q5', level: '전공',
          q: 'Occupancy(점유) 표현이 객체 검출보다 유리한 점은?',
          options: ['목록에 없는 미지·비정형 물체도 공간으로 잡는다', '색을 정확히 복원한다', '계산이 항상 빠르다', 'GPS 없이도 된다'],
          answer: 0,
          explain: '점유 격자는 ‘비었는가/찼는가’를 3D로 표현하므로, 학습 목록에 없는 적재물·팔·떨어진 상자도 장애물로 보입니다.'
        },
        {
          id: 'q6', level: '전공',
          q: '월드 모델로 정책을 학습·평가할 때 가장 큰 위험은?',
          options: ['모델이 실제보다 낙관적이면 정책이 그 오차를 이용한다', '모델이 항상 느리다', '영상 해상도가 낮다', '라이다가 필요 없다'],
          answer: 0,
          explain: '월드 모델은 실제의 근사입니다. 모델이 충돌을 놓치면 정책은 그 허점을 최적화해 실제에서 실패합니다(reward hacking).' 
        },
        {
          id: 'q7', level: '대학원',
          q: 'UniAD에서 계획 query의 역할로 가장 알맞은 것은?',
          options: ['앞 단계의 추적·점유·지도 query를 attention으로 참조해 계획을 만든다', '객체를 검출해 상자만 그린다', '카메라 내부보정을 한다', 'GPS를 대체한다'],
          answer: 0,
          explain: '계획 query가 앞 단계 표현을 직접 보도록 연결해, 인터페이스 병목 없이 최종 손실로 전체를 학습합니다.'
        },
        {
          id: 'q8', level: '대학원',
          q: '모방학습의 ‘인과 혼동’ 사례로 가장 알맞은 것은?',
          options: ['앞차 브레이크등과 감속의 상관을 원인으로 배우는 것', '비가 와서 속도를 줄이는 것', '차선을 보고 조향하는 것', '보행자를 보고 멈추는 것'],
          answer: 0,
          explain: '브레이크등은 감속의 결과이거나 상관일 뿐입니다. 모델이 상관을 인과로 배우면, 브레이크등만 보고 엉뚱하게 감속합니다.'
        },
        {
          id: 'q9', level: '대학원',
          q: 'E2E 시스템의 기능안전 인증이 어려운 핵심 이유는?',
          options: ['전체 신경망의 동작을 조건별로 보장·증명하기 어렵기 때문', '카메라가 비싸기 때문', '지도가 필요 없기 때문', '속도가 느리기 때문'],
          answer: 0,
          explain: '인증은 ‘어떤 조건에서 어떤 보장이 있는가’를 요구합니다. 블랙박스 전체에 그 보장을 문서화하기 어려워, 안전층을 분리합니다.'
        },
        {
          id: 'q10', level: '전공', type: 'num',
          q: '36 km/h(10 m/s)로 달리는 차가 100 ms 지연 동안 이동하는 거리는 몇 m인가?',
          answer: 1.0, tol: 0.05, unit: 'm',
          explain: '10 m/s × 0.1 s = 1 m입니다. 모듈 파이프라인의 지연 합이 곧 제동 거리의 일부가 됩니다.'
        },
        {
          id: 'q11', level: '전공', type: 'num',
          q: '60 km/h(약 16.7 m/s)로 달리는 차가 100 ms 지연 동안 이동하는 거리는 약 몇 m인가?',
          answer: 1.67, tol: 0.05, unit: 'm',
          explain: '16.7 m/s × 0.1 s ≈ 1.67 m입니다. 같은 100 ms라도 속도가 두 배면 거리도 두 배가 됩니다.'
        },
        {
          id: 'q12', level: '대학원', type: 'cloze',
          q: '모듈형은 중간 표현에서 의도와 [1]이 사라지고, E2E는 최종 주행 [2]로 전체 파이프라인을 학습한다.',
          answers: [['불확실성', '확률'], ['손실', '목표']],
          explain: '정보 병목은 확률·의도가 객체 목록에서 빠지는 문제이고, E2E의 핵심은 최종 주행 손실로 중간 표현까지 함께 최적화하는 것입니다.'
        }
      ]
    }
  };
})();
