// GenRank.com API에서 강사 관련 순위·질문·AI 답변·인용 출처를 받아 data/genrank.json에 저장한다.
// 실행: npm run fetch  (.env 의 GENRANK_API_KEY 필요). 순위는 매주 바뀌므로 주 1회.
import { readFile, writeFile } from 'node:fs/promises';

const BASE = 'https://www.genrank.com/api/v2';
const KEY = process.env.GENRANK_API_KEY;
if (!KEY?.startsWith('grk_')) { console.error('GENRANK_API_KEY가 없습니다 (.env).'); process.exit(1); }

let used = 0;
const pause = ms => new Promise(r => setTimeout(r, ms));
async function api(path, params = {}) {
  const url = new URL(BASE + path);
  url.searchParams.set('language', 'ko');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  for (let i = 0; i < 4; i++) {
    await pause(2200); // 분당 30건 한도 안쪽
    const res = await fetch(url, { headers: { Authorization: `Bearer ${KEY}` } });
    used++;
    if (res.status === 429 || res.status === 503) {
      const body = await res.json().catch(() => ({}));
      if (body.code === 'QUOTA_EXCEEDED') throw new Error(body.error);
      await pause(Number(res.headers.get('retry-after') || 20) * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} ${path}: ${await res.text()}`);
    return res.json();
  }
  throw new Error('반복 실패: ' + path);
}

const LABELS = [[/naver.*brief/i, '네이버 AI 브리핑'], [/naver.*tab/i, '네이버 AI탭'], [/google.*overview/i, '구글 AI 개요'], [/gpt|openai/i, 'ChatGPT'], [/claude|anthropic/i, 'Claude'], [/gemini/i, 'Gemini']];
const label = m => (LABELS.find(([re]) => re.test(`${m.name} ${m.provider} ${m.model_id}`)) || [, m.name])[1];

const cfg = JSON.parse(await readFile(new URL('../data/fields.json', import.meta.url), 'utf8'));
const models = (await api('/models')).models.map(m => ({ model_id: m.model_id, name: label(m), model_name: m.name, weight: m.weight }));

const categories = [];
const slugs = [];
for (const c of cfg.categories) {
  // 순위 전체
  const rankings = [];
  let week = null;
  for (let off = 0; ; off += 100) {
    const r = await api(`/categories/${c.key}/rankings`, { limit: 100, offset: off });
    week = r.week_start;
    rankings.push(...r.rankings.map(x => ({ slug: x.slug, name: x.name, rank: x.rank, prev: x.previous_rank })));
    if (off + 100 >= r.total) break;
  }
  // 질문
  const qs = ((await api(`/categories/${c.key}/questions`, { limit: 50 })).questions || [])
    .filter(q => q.status === 'active' && !q.region_id);
  slugs.push(...qs.map(q => q.slug));
  // 인용 출처 (도메인별, 많이 인용된 페이지)
  const cit = await api(`/categories/${c.key}/citations`, { limit: 50, urls: 5 });
  categories.push({
    key: c.key, name: c.name, week, rankings,
    questions: qs.map(q => ({ slug: q.slug, text: q.text })),
    citations: (cit.domains || []).map(d => ({ domain: d.domain, type: d.type, responses: d.responses, models: d.models, urls: (d.urls || []).map(u => ({ url: u.url, title: u.title, responses: u.responses })) })),
    citation_week: cit.week_start,
  });
  console.log(`${c.name}: 순위 ${rankings.length}명, 질문 ${qs.length}개, 인용 도메인 ${(cit.domains || []).length}개`);
}

const results = [];
for (let i = 0; i < slugs.length; i += 50) {
  const r = await api('/questions/results', { slugs: slugs.slice(i, i + 50).join(',') });
  results.push(...(r.results || []));
}
const questions = results.map(r => ({
  slug: r.question.slug, text: r.question.text, week_start: r.week_start, categories: r.question.categories,
  responses: r.responses.filter(x => x.status === 'ok').map(x => ({
    model: label(r.models.find(m => m.model_id === x.model_id) || { name: x.model_id }),
    entities: (x.entities || []).sort((a, b) => a.rank - b.rank).map(e => ({ slug: e.slug, name: e.name, rank: e.rank })),
    citations: (x.citations || []).map(c => ({ url: c.url, domain: c.domain, title: c.title })),
  })),
}));

await writeFile(new URL('../data/genrank.json', import.meta.url), JSON.stringify({ fetched_at: new Date().toISOString(), source: 'GenRank.com', models, categories, questions }, null, 1));
console.log(`완료: 질문 ${questions.length}개, API 요청 ${used}회 → data/genrank.json`);
