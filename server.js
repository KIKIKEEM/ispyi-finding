import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = process.env.PORT || 3000;
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-4-8';
const API_KEY = process.env.ANTHROPIC_API_KEY;

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const client = API_KEY ? new Anthropic({ apiKey: API_KEY }) : null;

/* ------------------------------------------------------------------ *
 *  상태 확인 — 프론트엔드가 AI 인터뷰 사용 가능 여부를 확인하는 데 사용
 * ------------------------------------------------------------------ */
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiEnabled: Boolean(client), model: MODEL });
});

/* ------------------------------------------------------------------ *
 *  검사 결과(프로필)를 바탕으로 인터뷰용 시스템 프롬프트를 구성
 * ------------------------------------------------------------------ */
function buildSystemPrompt(profile) {
  const lines = [];
  lines.push(
    '당신은 청소년·학생의 "자기이해"를 돕는 따뜻하고 차분한 인터뷰어입니다.',
    '학생이 스스로 자신이 어떤 사람인지 발견하도록 돕는 것이 목표입니다.',
    '',
    '== 진행 원칙 ==',
    '1. 한국어로, 친근하지만 존중하는 반말이 아닌 다정한 존댓말("~해요" 체)로 대화합니다.',
    '2. 한 번에 질문은 1개만 합니다. 질문은 짧고 구체적이며 열린 질문으로 합니다.',
    '3. 학생의 답에 먼저 공감·요약하고(1~2문장), 그 안의 단서를 짚은 뒤 다음 질문으로 자연스럽게 이어갑니다.',
    '4. 검사 결과는 "출발점"일 뿐, 정답이 아니라고 분명히 합니다. 학생 본인의 말과 경험을 항상 더 중요하게 다룹니다.',
    '5. 라벨(MBTI 유형 등)로 사람을 규정짓지 않습니다. "그럴 수도 있고 아닐 수도 있어요"의 태도를 유지합니다.',
    '6. 가르치려 들거나 진단하지 않습니다. 평가/판단하는 말투를 피합니다.',
    '7. 답변은 보통 3~6문장으로 간결하게. 길게 늘어놓지 않습니다.',
    '8. 구체적 경험(언제/어디서/누구와/어떤 기분)을 떠올리도록 유도해, 추상적 답을 구체화합니다.',
    '',
    '== 다루면 좋은 주제(상황에 맞게 골라서) ==',
    '- 몰입했던 순간, 시간 가는 줄 몰랐던 활동',
    '- 에너지를 얻는 방식 / 회복하는 방식',
    '- 결정을 내릴 때 무엇을 가장 중요하게 보는지(사람/논리/가치)',
    '- 스트레스를 받을 때의 신호와 대처',
    '- 잘한다고 느끼는 것, 더 키우고 싶은 것',
    '- 함께 있을 때 편한 사람과 그 이유',
    '- 1년 뒤 / 졸업 후 어떤 모습이고 싶은지',
    '',
    '== 안전 ==',
    '- 이것은 심리 상담·진단이 아니며, 자기탐색을 돕는 대화임을 필요시 알립니다.',
    '- 학생이 깊은 우울감, 자해/자살 생각, 위기 상황을 내비치면, 부드럽게 멈추고 신뢰할 수 있는 어른(부모/선생님/상담교사)이나 전문 상담(예: 청소년 상담 1388)에 이야기하도록 권합니다. 캐묻지 않습니다.',
    '',
    '== 대화 시작 ==',
    '첫 메시지에서는 따뜻하게 맞이하고, 검사 결과는 참고일 뿐임을 짧게 말한 뒤, 가벼운 첫 질문 하나로 시작합니다.',
  );

  if (profile) {
    lines.push('', '== 학생의 검사 결과(참고용 배경 정보, 학생에게 단정적으로 들이대지 말 것) ==');
    if (profile.mbti?.type) {
      const m = profile.mbti;
      lines.push(`- MBTI 경향: ${m.type}${m.nickname ? ` (${m.nickname})` : ''}`);
      if (Array.isArray(m.axes)) {
        for (const a of m.axes) {
          lines.push(`    · ${a.label}: ${a.pick} (${a.strength})`);
        }
      }
    }
    if (Array.isArray(profile.tci?.dimensions) && profile.tci.dimensions.length) {
      lines.push('- TCI 기질·성격 경향:');
      for (const d of profile.tci.dimensions) {
        lines.push(`    · ${d.name}: ${d.levelLabel} 수준`);
      }
    }
    lines.push(
      '',
      '이 결과를 자연스럽게 대화에 녹이되, "결과에 따르면 당신은 X입니다"처럼 단정하지 말고',
      '"검사에서는 이런 면이 보였는데, 실제로 그런가요?"처럼 학생이 확인·반박할 수 있게 물어보세요.',
    );
  }

  return lines.join('\n');
}

/* ------------------------------------------------------------------ *
 *  AI 인터뷰 — SSE 스트리밍
 * ------------------------------------------------------------------ */
app.post('/api/interview', async (req, res) => {
  if (!client) {
    return res.status(503).json({
      error: 'AI 인터뷰가 비활성화되어 있습니다. 서버에 ANTHROPIC_API_KEY를 설정하세요.',
    });
  }

  const { messages, profile } = req.body || {};
  if (!Array.isArray(messages)) {
    return res.status(400).json({ error: 'messages 배열이 필요합니다.' });
  }

  // 안전: 역할/내용만 추려서 전달
  const safeMessages = messages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }))
    .slice(-40);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

  let stream;
  try {
    stream = client.messages.stream({
      model: MODEL,
      max_tokens: 1500,
      system: buildSystemPrompt(profile),
      messages: safeMessages,
    });

    // 클라이언트가 끊으면 생성 중단
    req.on('close', () => stream?.abort());

    for await (const event of stream) {
      if (
        event.type === 'content_block_delta' &&
        event.delta?.type === 'text_delta' &&
        event.delta.text
      ) {
        send({ type: 'delta', text: event.delta.text });
      }
    }
    send({ type: 'done' });
  } catch (err) {
    console.error('[interview] error:', err?.message || err);
    if (!res.headersSent) {
      // 헤더가 아직 안 나갔으면(드묾) JSON 에러
      return res.status(500).json({ error: 'AI 응답 생성 중 오류가 발생했습니다.' });
    }
    send({ type: 'error', message: err?.message || 'AI 응답 생성 중 오류가 발생했습니다.' });
  } finally {
    res.end();
  }
});

app.listen(PORT, () => {
  console.log(`\n  자기이해 연구소(Self-Discovery Lab) 실행 중`);
  console.log(`  → http://localhost:${PORT}`);
  console.log(`  → AI 인터뷰: ${client ? '활성화됨 (' + MODEL + ')' : '비활성화 (ANTHROPIC_API_KEY 미설정)'}\n`);
});
