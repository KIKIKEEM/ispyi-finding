import { MBTI_AXES, MBTI_QUESTIONS, MBTI_TYPES } from './data/mbti-data.js';
import { TCI_LIKERT, TCI_QUESTIONS, TCI_DIMENSIONS, TCI_ORDER, tciLevel } from './data/tci-data.js';

/* ============================================================= *
 *  상태 (localStorage 영속)
 * ============================================================= */
const STORE_KEY = 'sdl_state_v1';
const store = loadStore();
let aiInfo = { aiEnabled: false, model: '' };

function loadStore() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; }
  catch { return {}; }
}
function saveStore() { localStorage.setItem(STORE_KEY, JSON.stringify(store)); }

/* ============================================================= *
 *  유틸
 * ============================================================= */
const app = document.getElementById('app');
const navEl = document.getElementById('siteNav');

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function mdLite(s) {
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}
function scrollTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }

/* ============================================================= *
 *  채점
 * ============================================================= */
function scoreMbti(answers) {
  const counts = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
  MBTI_QUESTIONS.forEach((q, i) => {
    const pick = answers[i] === 'a' ? q.a.p : q.b.p;
    counts[pick]++;
  });
  const axes = Object.entries(MBTI_AXES).map(([key, ax]) => {
    const leftN = counts[ax.left];
    const rightN = counts[ax.right];
    const total = leftN + rightN;
    const pick = leftN >= rightN ? ax.left : ax.right;
    const pickedCount = Math.max(leftN, rightN);
    const r = total ? pickedCount / total : 0.5;
    const strengthLabel = r >= 0.85 ? '뚜렷한 편' : r >= 0.64 ? '분명한 편' : '살짝 기운 정도';
    return { key, label: ax.label, left: ax.left, right: ax.right, leftN, rightN, total, pick, pickedCount, strengthLabel };
  });
  const type = axes.map((a) => a.pick).join('');
  return { type, axes };
}

function scoreTci(answers) {
  const sums = {}; const counts = {};
  TCI_QUESTIONS.forEach((q, i) => {
    const raw = answers[i];
    const val = q.reverse ? 6 - raw : raw;
    sums[q.dim] = (sums[q.dim] || 0) + val;
    counts[q.dim] = (counts[q.dim] || 0) + 1;
  });
  const dimensions = TCI_ORDER.map((key) => {
    const meta = TCI_DIMENSIONS[key];
    const n = counts[key];
    const sum = sums[key];
    const percent = Math.round(((sum - n) / (n * 4)) * 100); // 1~5 → 0~100
    const level = tciLevel(percent);
    return {
      key, name: meta.name, en: meta.en, kind: meta.kind, color: meta.color,
      subscales: meta.subscales, percent, sum, level,
      levelLabel: meta[level].label, levelText: meta[level].text,
    };
  });
  return { dimensions };
}

/* ============================================================= *
 *  네비게이션 / 라우팅
 * ============================================================= */
let current = 'home';

function renderNav() {
  const hasResult = store.mbti || store.tci;
  const items = [
    { id: 'home', label: '홈' },
    { id: 'results', label: '결과', show: hasResult },
    { id: 'interview', label: 'AI 인터뷰' },
  ];
  navEl.innerHTML = items
    .filter((i) => i.show !== false)
    .map((i) => `<button data-nav="${i.id}" class="${current === i.id ? 'active' : ''}">${i.label}</button>`)
    .join('');
}

function navigate(screen) {
  current = screen;
  renderNav();
  scrollTop();
  if (screen === 'home') return renderHome();
  if (screen === 'mbti') return renderQuiz('mbti');
  if (screen === 'tci') return renderQuiz('tci');
  if (screen === 'results') return renderResults();
  if (screen === 'interview') return renderInterview();
}

document.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav]');
  if (nav) { e.preventDefault(); navigate(nav.dataset.nav); }
});

/* ============================================================= *
 *  화면: 홈
 * ============================================================= */
function renderHome() {
  const mbtiDone = Boolean(store.mbti);
  const tciDone = Boolean(store.tci);
  const anyDone = mbtiDone || tciDone;

  app.innerHTML = `
    <section class="hero">
      <span class="eyebrow">학생을 위한 자기이해 도구</span>
      <h1><span class="hl">나</span>를 알아가는 <br/>두 번의 걸음</h1>
      <p class="lead">먼저 심리검사로 나의 경향을 살펴보고, 그다음 AI와 대화하며 “나는 어떤 사람인가”를 스스로 발견해요.</p>
    </section>

    <div class="steps">
      <div class="card step-card step1">
        <div class="step-no">1</div>
        <h2>심리검사로 살펴보기</h2>
        <p class="desc">MBTI 유형 검사와 TCI 기질·성격 검사로 나의 경향을 그려봐요. 정답은 없어요.</p>
        <div class="test-row">
          <div class="test-pill">
            <div class="meta"><strong>MBTI 유형 검사</strong><span>28문항 · 약 4분</span></div>
            <div style="display:flex;gap:10px;align-items:center">
              <span class="status ${mbtiDone ? 'done' : 'todo'}">${mbtiDone ? '완료 · ' + store.mbti.type : '시작 전'}</span>
              <button class="btn soft" data-nav="mbti">${mbtiDone ? '다시' : '검사'}</button>
            </div>
          </div>
          <div class="test-pill">
            <div class="meta"><strong>TCI 기질·성격 검사</strong><span>35문항 · 약 5분</span></div>
            <div style="display:flex;gap:10px;align-items:center">
              <span class="status ${tciDone ? 'done' : 'todo'}">${tciDone ? '완료' : '시작 전'}</span>
              <button class="btn soft" data-nav="tci">${tciDone ? '다시' : '검사'}</button>
            </div>
          </div>
        </div>
        ${anyDone ? `<div style="margin-top:16px"><button class="btn ghost" data-nav="results">📊 내 결과 보기 →</button></div>` : ''}
      </div>

      <div class="card step-card step2">
        <div class="step-no">2</div>
        <h2>AI와 자기탐색 인터뷰</h2>
        <p class="desc">검사 결과를 출발점 삼아, AI가 다정하게 질문을 건네요. 내 경험과 생각을 이야기하며 나를 더 깊이 이해해요.</p>
        <div style="flex:1"></div>
        <div style="margin-top:18px">
          <button class="btn lg" data-nav="interview" style="width:100%">💬 인터뷰 시작하기</button>
        </div>
        ${anyDone
          ? `<div class="lock-note">✅ 검사 결과가 인터뷰에 반영돼요. 더 깊은 대화를 위해 두 검사를 모두 해두면 좋아요.</div>`
          : `<div class="lock-note">💡 먼저 1단계 검사를 마치면, 결과를 바탕으로 더 풍부한 인터뷰를 할 수 있어요. (검사 없이 시작도 가능)</div>`}
      </div>
    </div>
  `;
}

/* ============================================================= *
 *  화면: 검사 (MBTI / TCI 공용 엔진)
 * ============================================================= */
function renderQuiz(kind) {
  const isMbti = kind === 'mbti';
  const questions = isMbti ? MBTI_QUESTIONS : TCI_QUESTIONS;
  const title = isMbti ? 'MBTI 유형 검사' : 'TCI 기질·성격 검사';
  const answers = new Array(questions.length).fill(null);
  let idx = 0;

  function paint() {
    const q = questions[idx];
    const answered = answers.filter((a) => a !== null).length;
    const pct = Math.round((idx / questions.length) * 100);

    let body;
    if (isMbti) {
      const ax = MBTI_AXES[q.axis];
      body = `
        <div class="q-axis-tag">${ax.label}</div>
        <p class="question">${esc('나는…')}</p>
        <div class="choices">
          <button class="choice ${answers[idx] === 'a' ? 'selected' : ''}" data-pick="a">
            <span class="key">A</span><span>${esc(q.a.t)}</span>
          </button>
          <button class="choice ${answers[idx] === 'b' ? 'selected' : ''}" data-pick="b">
            <span class="key">B</span><span>${esc(q.b.t)}</span>
          </button>
        </div>`;
    } else {
      body = `
        <p class="question">${esc(q.t)}</p>
        <div class="likert">
          ${TCI_LIKERT.map((opt) => `
            <button class="likert-btn ${answers[idx] === opt.v ? 'selected' : ''}" data-pick="${opt.v}">
              <span class="likert-dot"></span><span>${esc(opt.label)}</span>
            </button>`).join('')}
        </div>`;
    }

    app.innerHTML = `
      <a class="back-link" data-nav="home">← 홈으로</a>
      <div class="card">
        <div class="quiz-head">
          <h2>${title}</h2>
          <span class="muted tiny">${idx + 1} / ${questions.length}</span>
        </div>
        <div class="progress-wrap">
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div class="progress-label">${answered}문항 응답 완료</div>
        </div>
        ${body}
        <div class="quiz-nav">
          <button class="btn ghost" id="prevBtn" ${idx === 0 ? 'disabled' : ''}>← 이전</button>
          <span class="muted tiny">선택하면 자동으로 넘어가요</span>
          <button class="btn soft" id="nextBtn" ${answers[idx] === null ? 'disabled' : ''}>${idx === questions.length - 1 ? '결과 보기' : '다음 →'}</button>
        </div>
      </div>
    `;

    app.querySelectorAll('[data-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        const v = b.dataset.pick;
        answers[idx] = isMbti ? v : Number(v);
        if (idx < questions.length - 1) {
          setTimeout(() => { idx++; paint(); }, 180);
        } else {
          paint();
        }
      });
    });
    document.getElementById('prevBtn').addEventListener('click', () => { if (idx > 0) { idx--; paint(); } });
    document.getElementById('nextBtn').addEventListener('click', () => {
      if (answers[idx] === null) return;
      if (idx < questions.length - 1) { idx++; paint(); }
      else finish();
    });
  }

  function finish() {
    if (answers.some((a) => a === null)) { alert('아직 응답하지 않은 문항이 있어요.'); return; }
    if (isMbti) store.mbti = scoreMbti(answers);
    else store.tci = scoreTci(answers);
    saveStore();
    navigate('results');
  }

  paint();
}

/* ============================================================= *
 *  화면: 결과
 * ============================================================= */
function renderResults() {
  const parts = [];

  // ----- MBTI -----
  if (store.mbti) {
    const { type, axes } = store.mbti;
    const info = MBTI_TYPES[type] || {};
    const axisBars = axes.map((a) => {
      const leftPicked = a.pick === a.left;
      const fillW = Math.round((a.pickedCount / a.total) * 100);
      const fillStyle = leftPicked ? `left:0;width:${fillW}%` : `right:0;width:${fillW}%`;
      return `
        <div class="axis-row">
          <span class="axis-name">${esc(a.label)} · ${esc(a.strengthLabel)}</span>
          <div class="axis-track">
            <span class="axis-fill" style="${fillStyle}"></span>
            <span class="lbl ${leftPicked ? 'picked' : ''}">${esc(MBTI_AXES[a.key].poles[a.left])}</span>
            <span class="lbl ${!leftPicked ? 'picked' : ''}">${esc(MBTI_AXES[a.key].poles[a.right])}</span>
          </div>
        </div>`;
    }).join('');

    parts.push(`
      <div class="card result-section">
        <h2>🧩 나의 MBTI 경향</h2>
        <div class="mbti-hero">
          <div class="mbti-badge">
            <div class="type">${esc(type)}</div>
            <div class="nick">${esc(info.nickname || '')}</div>
          </div>
          <p class="sum">${esc(info.summary || '')}</p>
        </div>
        <div class="axis-bars">${axisBars}</div>
        <div class="detail-grid">
          ${detailBox('💪 강점', info.strengths)}
          ${detailBox('🌱 성장 포인트', info.growth)}
          ${detailBox('📚 공부할 때 팁', info.study)}
          ${majorsBox('🎯 어울릴 수 있는 분야', info.majors)}
        </div>
      </div>`);
  }

  // ----- TCI -----
  if (store.tci) {
    const items = store.tci.dimensions.map((d) => `
      <div class="tci-item">
        <div class="tci-top">
          <div>
            <span class="tci-name">${esc(d.name)}<span class="en">${esc(d.en)}</span></span>
            <span class="tci-kind">${esc(d.kind)}</span>
          </div>
          <span class="tci-level-chip lvl-${d.level}">${esc(d.levelLabel)} · ${d.percent}</span>
        </div>
        <div class="tci-bar"><div class="tci-fill" style="width:${Math.max(4, d.percent)}%;background:${d.color}"></div></div>
        <p class="tci-desc">${esc(d.levelText)}</p>
        <div class="tci-subs">하위요소: ${d.subscales.map(esc).join(' · ')}</div>
      </div>`).join('');

    parts.push(`
      <div class="card result-section">
        <h2>🌡️ 나의 기질·성격 (TCI)</h2>
        <p class="muted tiny" style="margin-top:-4px">기질(타고난 경향) 4가지 + 성격(살면서 다듬어지는) 3가지예요. 높고 낮음에 좋고 나쁨은 없어요.</p>
        <div class="tci-list" style="margin-top:14px">${items}</div>
      </div>`);
  }

  if (parts.length === 0) {
    app.innerHTML = `
      <a class="back-link" data-nav="home">← 홈으로</a>
      <div class="card todo-prompt">
        <p>아직 완료한 검사가 없어요. 먼저 검사를 해볼까요?</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button class="btn" data-nav="mbti">MBTI 검사</button>
          <button class="btn soft" data-nav="tci">TCI 검사</button>
        </div>
      </div>`;
    return;
  }

  const missing = [];
  if (!store.mbti) missing.push(`<button class="btn soft" data-nav="mbti">MBTI 검사하기</button>`);
  if (!store.tci) missing.push(`<button class="btn soft" data-nav="tci">TCI 검사하기</button>`);

  app.innerHTML = `
    <a class="back-link" data-nav="home">← 홈으로</a>
    <div class="stack">
      ${parts.join('')}
      <div class="card center">
        <h3 style="margin-top:0">이제 2단계, 나를 더 깊이 만나볼까요?</h3>
        <p class="muted">이 결과를 출발점으로, AI와 대화하며 “나는 어떤 사람인지” 스스로 발견해봐요.</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px">
          <button class="btn lg" data-nav="interview">💬 AI 인터뷰 시작하기</button>
          ${missing.join('')}
        </div>
        <div style="margin-top:14px"><button class="btn ghost tiny" id="resetBtn">검사 결과 초기화</button></div>
      </div>
    </div>`;

  document.getElementById('resetBtn').addEventListener('click', () => {
    if (confirm('검사 결과를 모두 지울까요?')) { delete store.mbti; delete store.tci; saveStore(); navigate('home'); }
  });
}

function detailBox(title, arr) {
  if (!arr || !arr.length) return '';
  return `<div class="detail-box"><h4>${title}</h4><ul>${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
}
function majorsBox(title, arr) {
  if (!arr || !arr.length) return '';
  return `<div class="detail-box"><h4>${title}</h4><div class="chip-row">${arr.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div></div>`;
}

/* ============================================================= *
 *  화면: AI 인터뷰
 * ============================================================= */
function buildProfile() {
  const p = {};
  if (store.mbti) {
    const info = MBTI_TYPES[store.mbti.type] || {};
    p.mbti = {
      type: store.mbti.type,
      nickname: info.nickname,
      axes: store.mbti.axes.map((a) => ({
        label: a.label,
        pick: MBTI_AXES[a.key].poles[a.pick],
        strength: a.strengthLabel,
      })),
    };
  }
  if (store.tci) {
    p.tci = { dimensions: store.tci.dimensions.map((d) => ({ name: d.name, levelLabel: d.levelLabel })) };
  }
  return p;
}

let chat = [];          // {role, content, hidden?}
let streaming = false;

function renderInterview() {
  const profile = buildProfile();
  const hasProfile = Boolean(profile.mbti || profile.tci);

  const intro = aiInfo.aiEnabled
    ? `<div class="chat-intro">💬 검사 결과는 ‘참고’일 뿐이에요. 정답은 당신 안에 있어요. 떠오르는 대로 편하게 이야기해 주세요.${hasProfile ? '' : ' (검사를 안 했어도 괜찮아요!)'}</div>`
    : `<div class="chat-intro warn">⚠️ AI 인터뷰가 아직 켜지지 않았어요. 서버에 <strong>ANTHROPIC_API_KEY</strong>를 설정하면 대화를 시작할 수 있어요. (README 참고)</div>`;

  app.innerHTML = `
    <a class="back-link" data-nav="home">← 홈으로</a>
    ${intro}
    <div class="chat-wrap">
      <div class="chat-log" id="chatLog"></div>
      ${aiInfo.aiEnabled ? `
      <div class="chat-input">
        <textarea id="chatText" rows="1" placeholder="여기에 답을 적어보세요…"></textarea>
        <button class="chat-send" id="sendBtn" title="보내기">➤</button>
      </div>
      <div class="chat-tools">
        <button class="btn ghost tiny" id="summaryBtn">📝 내 자기이해 요약 만들기</button>
        <button class="btn ghost tiny" id="restartBtn">↺ 처음부터</button>
      </div>` : `
      <div style="text-align:center;padding:20px"><button class="btn soft" data-nav="results">대신 검사 결과 보기 →</button></div>`}
    </div>
  `;

  if (!aiInfo.aiEnabled) return;

  const log = document.getElementById('chatLog');
  const text = document.getElementById('chatText');
  const sendBtn = document.getElementById('sendBtn');

  function renderLog() {
    log.innerHTML = chat
      .filter((m) => !m.hidden)
      .map((m) => bubbleHtml(m.role, m.content))
      .join('');
    if (streaming && chat[chat.length - 1]?.role === 'assistant' && chat[chat.length - 1].content === '') {
      log.insertAdjacentHTML('beforeend', `<div class="msg bot"><div class="avatar">🤖</div><div class="bubble"><span class="typing-dots"><span></span><span></span><span></span></span></div></div>`);
    }
    log.scrollTop = log.scrollHeight;
  }

  function bubbleHtml(role, content) {
    const me = role === 'user';
    return `<div class="msg ${me ? 'me' : 'bot'}"><div class="avatar">${me ? '🙂' : '🤖'}</div><div class="bubble">${mdLite(content)}</div></div>`;
  }

  async function runTurn() {
    streaming = true;
    setControls();
    // 보낼 메시지는 placeholder(빈 assistant)를 넣기 전에 확정 — 빈 assistant를 보내면
    // assistant prefill 로 취급돼 일부 모델에서 400 에러가 납니다.
    const payloadMessages = chat
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content !== '')
      .map((m) => ({ role: m.role, content: m.content }));
    chat.push({ role: 'assistant', content: '' });
    renderLog();
    const aMsg = chat[chat.length - 1];

    try {
      const res = await fetch('/api/interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: payloadMessages, profile }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        aMsg.content = '⚠️ ' + (j.error || '응답을 받지 못했어요.');
        streaming = false; renderLog(); setControls(); return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
          const line = chunk.split('\n').find((l) => l.startsWith('data:'));
          if (!line) continue;
          let data; try { data = JSON.parse(line.slice(5).trim()); } catch { continue; }
          if (data.type === 'delta') { aMsg.content += data.text; renderLog(); }
          else if (data.type === 'error') { aMsg.content += '\n⚠️ ' + data.message; }
        }
      }
      if (!aMsg.content) aMsg.content = '…';
    } catch (err) {
      aMsg.content = '⚠️ 연결에 문제가 생겼어요. 잠시 후 다시 시도해 주세요.';
    } finally {
      streaming = false; renderLog(); setControls();
    }
  }

  function setControls() {
    sendBtn.disabled = streaming;
    text.disabled = streaming;
    const sb = document.getElementById('summaryBtn');
    if (sb) sb.disabled = streaming || chat.filter((m) => m.role === 'user' && !m.hidden).length === 0;
  }

  function send() {
    const v = text.value.trim();
    if (!v || streaming) return;
    chat.push({ role: 'user', content: v });
    text.value = ''; autoGrow();
    renderLog();
    runTurn();
  }

  function autoGrow() { text.style.height = 'auto'; text.style.height = Math.min(text.scrollHeight, 140) + 'px'; }

  text.addEventListener('input', autoGrow);
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  });
  sendBtn.addEventListener('click', send);

  document.getElementById('summaryBtn').addEventListener('click', () => {
    if (streaming) return;
    chat.push({
      role: 'user', hidden: true,
      content: '지금까지 나눈 대화를 바탕으로, 제가 어떤 사람인지 따뜻하게 정리해 주세요. ① 핵심 강점 ② 소중히 여기는 가치 ③ 더 키우면 좋을 점 ④ 앞으로의 작은 제안, 이렇게 네 부분으로 부드럽게 적어주세요. 검사 결과가 아니라 제 이야기를 중심으로요.',
    });
    renderLog();
    runTurn();
  });
  document.getElementById('restartBtn').addEventListener('click', () => {
    if (streaming) return;
    if (confirm('대화를 처음부터 다시 시작할까요?')) startConversation(profile);
  });

  // 시작
  if (chat.length === 0) startConversation(profile);
  else { renderLog(); setControls(); }

  function startConversation(profile) {
    chat = [{
      role: 'user', hidden: true,
      content: hasProfile
        ? '인터뷰를 시작해 주세요. 따뜻하게 맞아주고, 검사 결과는 참고일 뿐이라고 짧게 말한 뒤, 가벼운 첫 질문 하나를 건네주세요.'
        : '인터뷰를 시작해 주세요. 따뜻하게 맞아주고, 가벼운 첫 질문 하나를 건네주세요.',
    }];
    renderLog();
    runTurn();
  }
}

/* ============================================================= *
 *  부트스트랩
 * ============================================================= */
async function init() {
  renderNav();
  navigate('home');
  try {
    const r = await fetch('/api/health');
    aiInfo = await r.json();
  } catch { aiInfo = { aiEnabled: false }; }
}
init();
