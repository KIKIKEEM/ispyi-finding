# 자기이해 연구소 (Self-Discovery Lab)

학생이 **자신이 어떤 사람인지** 스스로 알아가도록 돕는 웹앱입니다.

- **1단계 — 심리검사**: MBTI 유형 검사(28문항) + TCI 기질·성격 검사(35문항)
- **2단계 — AI 자기탐색 인터뷰**: 검사 결과를 출발점으로, Claude AI가 다정하게 질문을 건네며 학생이 자기 경험과 생각을 말로 풀어내도록 돕습니다.

> ⚠️ 이 검사들은 정식 MBTI® / TCI® 검사나 진단 도구가 아니라, 각 이론을 참고해 **자기이해용으로 자체 제작한 약식 검사**입니다.
> MMPI는 임상 진단용·저작권 보호 도구라 의도적으로 제외했습니다.

---

## 빠른 시작

### 1. 의존성 설치
```bash
npm install
```

### 2. (선택) AI 인터뷰용 API 키 설정
2단계 AI 인터뷰는 Claude API를 사용합니다. 키가 없으면 1단계 검사·결과는 모두 정상 동작하고, 인터뷰만 비활성화됩니다.

```bash
# .env 파일 생성
cp .env.example .env
```
`.env`를 열어 [Anthropic Console](https://console.anthropic.com/)에서 발급한 키를 넣으세요:
```
ANTHROPIC_API_KEY=sk-ant-...
```

PowerShell에서 임시로만 설정하려면:
```powershell
$env:ANTHROPIC_API_KEY = "sk-ant-..."
```

### 3. 서버 실행
```bash
npm start
```
브라우저에서 **http://localhost:3000** 접속.

개발 중 자동 재시작이 필요하면 `npm run dev`.

---

## 사용 흐름

1. **홈**에서 MBTI / TCI 검사를 하나씩 진행해요. (결과는 브라우저에 저장됩니다)
2. **결과** 화면에서 MBTI 유형 카드와 TCI 7차원 프로필을 확인해요.
3. **AI 인터뷰**에서 검사 결과를 바탕으로 AI와 대화하며 자신을 더 깊이 탐색해요.
   대화 마지막에 **「📝 내 자기이해 요약 만들기」** 버튼으로 정리를 받을 수 있어요.

---

## 프로젝트 구조

```
kiki_bot/
├─ server.js              # Express 서버 + /api/interview (Claude API SSE 스트리밍 프록시)
├─ package.json
├─ .env.example           # 환경변수 예시 (ANTHROPIC_API_KEY, PORT, ANTHROPIC_MODEL)
└─ public/
   ├─ index.html          # SPA 셸
   ├─ styles.css
   ├─ app.js              # 라우터 · 상태 · 채점 · 검사/결과/인터뷰 화면
   └─ data/
      ├─ mbti-data.js     # MBTI 28문항 + 16유형 설명
      └─ tci-data.js      # TCI 35문항 + 7차원 설명
```

## 환경변수

| 변수 | 기본값 | 설명 |
|---|---|---|
| `ANTHROPIC_API_KEY` | (없음) | 설정 시 AI 인터뷰 활성화 |
| `PORT` | `3000` | 서버 포트 |
| `ANTHROPIC_MODEL` | `claude-opus-4-8` | 사용 모델 (비용↓ 원하면 `claude-sonnet-4-6`) |

---

## 설계 메모

- **MBTI**: 융(Jung)의 4가지 양극 차원(E/I·S/N·T/F·J/P)을 양자택일 문항으로 측정해 16유형으로 매핑.
- **TCI**: Cloninger의 7차원 모델 — 기질 4개(자극추구·위험회피·사회적 민감성·인내력) + 성격 3개(자율성·연대감·자기초월). 리커트 5점 척도, 일부 역채점 문항 포함.
- **AI 인터뷰**: 검사 결과를 시스템 프롬프트에 배경 정보로만 넣고, 라벨로 단정짓지 않으며, 학생 본인의 말과 경험을 중심에 둡니다. 한 번에 한 질문, 공감 후 다음 질문으로 이어가는 소크라테스식 대화. 위기 신호 시 신뢰할 수 있는 어른·전문 상담을 권하는 안전 가이드 포함.

## 한계 / 주의

- 검사 결과는 자기이해의 출발점일 뿐, 사람을 규정하지 않습니다.
- AI 인터뷰는 심리 상담·진단이 아닙니다.
- 검사 결과는 서버가 아니라 사용자의 브라우저(localStorage)에만 저장됩니다.
