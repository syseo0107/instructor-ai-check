// 강사 AI 노출 진단 규칙. 브라우저와 node(빌드·테스트)에서 함께 쓴다.
// AI를 부르지 않고 GenRank.com 데이터와 정해 둔 규칙으로만 계산한다.

export const GR = 'https://www.genrank.com/ko-kr';
export const entityUrl = slug => `${GR}/e/${encodeURIComponent(slug)}`;
export const questionUrl = slug => `${GR}/q/${encodeURIComponent(slug)}`;
export const categoryUrl = key => `${GR}/c/${encodeURIComponent(key)}`;

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 이름 비교용: 괄호 안 설명, 띄어쓰기, 기호를 뺀다
export const norm = s => String(s || '').toLowerCase().replace(/\([^)]*\)/g, '').replace(/[\s·.,'"!?@#_\-]/g, '');

// ---------- 플랫폼 ----------
export const PLATFORMS = [
  { id: 'naver-blog', name: '네이버 블로그', re: /(^|\.)blog\.naver\.com$|^m\.blog\.naver\.com$/ },
  { id: 'youtube', name: '유튜브', re: /(^|\.)(youtube\.com|youtu\.be)$/ },
  { id: 'brunch', name: '브런치', re: /(^|\.)brunch\.co\.kr$/ },
  { id: 'tistory', name: '티스토리', re: /\.tistory\.com$/ },
  { id: 'wiki', name: '나무위키·위키백과', re: /(^|\.)(namu\.wiki|wikipedia\.org)$/ },
  { id: 'class', name: '강의 플랫폼', re: /(^|\.)(class101\.net|inflearn\.com|taling\.me|fastcampus\.co\.kr|coloso\.co\.kr|udemy\.com|kmooc\.kr|learningspoons\.com|liveklass\.com|kmong\.com|soomgo\.com)$/ },
  { id: 'cafe', name: '카페·커뮤니티', re: /(^|\.)(cafe\.naver\.com|cafe\.daum\.net|kin\.naver\.com|linkareer\.com|a-ha\.io|okky\.kr|clien\.net|dcinside\.com|fmkorea\.com|reddit\.com|velog\.io|disquiet\.io)$/ },
  { id: 'sns', name: '인스타그램·스레드·링크드인', re: /(^|\.)(instagram\.com|threads\.net|threads\.com|linkedin\.com|facebook\.com|x\.com|twitter\.com)$/ },
  { id: 'media', name: '언론·매거진', re: /(news|ilbo|chosun|joongang|donga|hani|khan|yna|newsis|hankyung|mk\.co|mt\.co|edaily|sedaily|forbes|marieclaire|zdnet|etnews|bloter|platum|venturesquare)/ },
  { id: 'public', name: '공공기관', re: /(\.go\.kr|\.or\.kr|\.ac\.kr|\.gov)$/ },
  { id: 'genrank', name: 'GenRank.com', re: /(^|\.)genrank\.com$/ },
];
export const host = u => { try { return new URL(/^https?:\/\//.test(u) ? u : 'https://' + u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
export function platformOf(urlOrDomain) {
  const h = host(urlOrDomain) || String(urlOrDomain).toLowerCase();
  const p = PLATFORMS.find(p => p.re.test(h));
  return p ? p.id : 'site';
}
export const platformName = id => (PLATFORMS.find(p => p.id === id) || { name: '홈페이지·기관 사이트' }).name;

// 내 채널 주소에서 "이 글이 내 것인지" 가릴 수 있는 앞부분을 뽑는다
export function channelKey(url) {
  const raw = String(url || '').trim();
  if (!raw) return null;
  let u;
  try { u = new URL(/^https?:\/\//.test(raw) ? raw : 'https://' + raw); } catch { return null; }
  const h = u.hostname.replace(/^(www|m)\./, '').toLowerCase();
  const seg = u.pathname.split('/').filter(Boolean);
  const p = platformOf(h);
  if (p === 'naver-blog' && seg[0]) return { platform: p, host: 'blog.naver.com', path: seg[0].toLowerCase(), label: `blog.naver.com/${seg[0]}` };
  if (p === 'brunch' && seg[0]) return { platform: p, host: h, path: seg[0].toLowerCase(), label: `brunch.co.kr/${seg[0]}` };
  if (p === 'youtube') return { platform: p, host: h, path: (seg[0] || '').toLowerCase(), label: `youtube.com/${seg[0] || ''}`, videoOnly: true };
  if (['class', 'cafe', 'sns', 'wiki'].includes(p)) return { platform: p, host: h, path: (seg[0] || '').toLowerCase(), label: `${h}/${seg[0] || ''}` };
  return { platform: p, host: h, path: '', label: h };
}
export function isMine(key, citeUrl) {
  if (!key) return false;
  let u;
  try { u = new URL(citeUrl); } catch { return false; }
  const h = u.hostname.replace(/^(www|m)\./, '').toLowerCase();
  if (h !== key.host && !h.endsWith('.' + key.host) && !(key.host.endsWith('.' + h))) return false;
  if (!key.path) return true;
  return u.pathname.toLowerCase().split('/').filter(Boolean)[0] === key.path;
}

// ---------- 분야 ----------
export function fieldQuestions(data, field) {
  return data.questions.filter(q => field.match.some(m => q.text.includes(m)));
}

// 분야 질문들에서 AI가 말한 이름: 몇 개 AI 답에 나왔는지
export function fieldNames(data, field) {
  const map = new Map();
  for (const q of fieldQuestions(data, field)) for (const r of q.responses) for (const e of r.entities) {
    const t = map.get(e.slug) || { slug: e.slug, name: e.name, answers: 0, firsts: 0, questions: new Set() };
    t.answers++; if (e.rank === 1) t.firsts++; t.questions.add(q.text);
    map.set(e.slug, t);
  }
  return [...map.values()].map(t => ({ ...t, questions: [...t.questions] }))
    .sort((a, b) => b.answers - a.answers || b.firsts - a.firsts);
}

// 분야 질문들의 AI 답이 인용한 출처를 플랫폼별로 센다
export function fieldSources(data, field) {
  const qs = fieldQuestions(data, field);
  let answers = 0, cited = 0;
  const byPlat = new Map();
  const pages = new Map();
  for (const q of qs) for (const r of q.responses) {
    answers++;
    if (r.citations.length) cited++;
    const seen = new Set();
    for (const c of r.citations) {
      const p = platformOf(c.domain || c.url);
      if (!seen.has(p)) { byPlat.set(p, (byPlat.get(p) || 0) + 1); seen.add(p); }
      const k = c.url;
      const pg = pages.get(k) || { url: c.url, title: c.title || '', domain: c.domain, platform: p, n: 0 };
      pg.n++; pages.set(k, pg);
    }
  }
  const platforms = [...byPlat.entries()].map(([id, n]) => ({ id, name: platformName(id), answers: n }))
    .filter(p => p.id !== 'genrank').sort((a, b) => b.answers - a.answers);
  const topPages = [...pages.values()].filter(p => p.title && !/^[\w.-]+\.[a-z]{2,}$/i.test(p.title.trim()) && p.platform !== 'genrank').sort((a, b) => b.n - a.n).slice(0, 12);
  return { questions: qs.length, answers, cited, platforms, topPages };
}

// 인용된 글 제목의 형식
export const PATTERNS = [
  { id: 'list', name: '숫자 목록형', re: /\d+\s*(가지|곳|개|선|명|위|選)|top\s*\d+|베스트\s*\d*/i, tip: '“OO 고르는 기준 5가지”처럼 숫자로 정리한 글' },
  { id: 'compare', name: '비교형', re: /\bvs\b|비교|차이|장단점/i, tip: '“A vs B, 무엇이 다를까”처럼 선택지를 나란히 비교한 글' },
  { id: 'recommend', name: '추천·모음형', re: /추천|모음|정리|총정리|리스트/, tip: '“OO 추천 모음”처럼 여러 곳을 묶어 소개한 글' },
  { id: 'year', name: '연도 표기형', re: /20\d\d/, tip: '제목에 연도를 넣어 최신 정보임을 밝힌 글' },
  { id: 'story', name: '경험·후기형', re: /후기|경험|썰|해 보니|해보니|직접|합격|개월/, tip: '실제로 해 본 과정과 결과를 적은 글' },
  { id: 'howto', name: '방법·가이드형', re: /방법|가이드|하는 법|고르는|시작|입문|로드맵/, tip: '처음 하는 사람을 위한 순서·방법 안내' },
];
export function titlePatterns(pages) {
  return PATTERNS.map(p => ({ ...p, count: pages.filter(pg => p.re.test(pg.title)).length }))
    .filter(p => p.count).sort((a, b) => b.count - a.count);
}

// ---------- 내 이름 ----------
export function findMe(data, name) {
  const n = norm(name);
  if (n.length < 2) return { query: name, hits: [], mentions: [] };
  const hits = [];
  for (const c of data.categories) for (const e of c.rankings) {
    const en = norm(e.name);
    if (en === n || (n.length >= 3 && (en.includes(n) || n.includes(en) && en.length >= 3)))
      hits.push({ ...e, category: c.name, categoryKey: c.key, total: c.rankings.length, exact: en === n });
  }
  hits.sort((a, b) => b.exact - a.exact || a.rank - b.rank);
  const slugs = new Set(hits.map(h => h.slug));
  const mentions = [];
  for (const q of data.questions) for (const r of q.responses) {
    const me = r.entities.find(e => slugs.has(e.slug));
    if (me) mentions.push({ question: q.text, qslug: q.slug, model: r.model, rank: me.rank, others: r.entities.filter(e => e.slug !== me.slug).slice(0, 4).map(e => e.name) });
  }
  return { query: name, hits: hits.slice(0, 5), mentions };
}

// ---------- 전체 진단 ----------
export function diagnose(data, fields, input) {
  const field = fields.find(f => f.id === input.field) || fields[0];
  const me = findMe(data, input.name);
  const names = fieldNames(data, field);
  const src = fieldSources(data, field);
  const keys = (input.channels || []).map(channelKey).filter(Boolean);
  const myPlatforms = new Set(keys.map(k => k.platform));
  // 내 글이 인용됐는지: 모든 질문의 인용 + 카테고리 상위 페이지
  const allCites = [
    ...data.questions.flatMap(q => q.responses.flatMap(r => r.citations.map(c => ({ url: c.url, title: c.title, question: q.text, model: r.model })))),
    ...data.categories.flatMap(c => c.citations.flatMap(d => d.urls.map(u => ({ url: u.url, title: u.title, question: `${c.name} 카테고리`, model: '' })))),
  ];
  const myCites = [];
  for (const k of keys) for (const c of allCites) if (isMine(k, c.url) && !myCites.some(x => x.url === c.url)) myCites.push({ ...c, channel: k.label });
  const coverage = src.platforms.slice(0, 6).map(p => ({ ...p, mine: myPlatforms.has(p.id) }));
  const gaps = coverage.filter(p => !p.mine && !['public', 'media', 'wiki', 'genrank'].includes(p.id));
  const patterns = titlePatterns(src.topPages);
  return { field, me, names, src, keys, coverage, gaps, myCites, patterns, plan: makePlan(field, me, gaps, patterns, keys, myCites) };
}

export function makePlan(field, me, gaps, patterns, keys, myCites) {
  const kw = field.keyword;
  const p1 = patterns[0]?.id || 'howto';
  const titleBy = {
    list: `${kw} 강의 고를 때 확인할 5가지`,
    compare: `${kw} 독학 vs 강의, 언제 무엇이 맞을까`,
    recommend: `${kw} 처음 배울 때 볼 만한 자료 모음`,
    year: `${new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0)} ${kw} 배우는 순서 정리`,
    story: `${kw} 수업에서 수강생이 가장 많이 막힌 곳과 해결한 방법`,
    howto: `${kw} 처음 시작하는 방법: 첫 주에 할 일`,
  };
  const t1 = titleBy[p1];
  const t2 = titleBy[patterns[1]?.id || (p1 === 'list' ? 'compare' : 'list')];
  const gapNames = gaps.map(g => g.name);
  return [
    { week: 'Week 1', title: '이름과 분야를 하나로 맞추기', items: [
      `모든 채널 소개 글에 같은 이름과 같은 분야 문장을 씁니다. 예: “${me.query || '이름'}, ${kw} 강사”`,
      '강의 이력, 주제, 연락 방법을 정리한 소개 페이지를 하나 만듭니다(블로그 고정 글이나 홈페이지).',
      keys.length ? `입력한 채널 ${keys.length}곳의 소개 문구가 서로 같은지 확인합니다.` : '운영 중인 채널 주소를 진단에 넣으면 AI가 읽는 곳과 비교해 드립니다.',
    ] },
    { week: 'Week 2', title: 'AI가 읽는 곳에 자리 만들기', items: gapNames.length
      ? [`이 분야 AI 답이 자주 인용한 곳 가운데 아직 없는 곳: ${gapNames.join(', ')}.`, `이 중 한 곳을 골라 계정을 만들고 소개 페이지와 같은 내용을 올립니다.`]
      : ['AI가 자주 인용하는 곳에 이미 채널이 있습니다. 이번 주는 그 채널의 오래된 글을 최신 정보로 고칩니다.'] },
    { week: 'Week 3', title: '인용되는 형식으로 글 2편 쓰기', items: [
      `이 분야에서 인용된 글은 ${patterns.slice(0, 2).map(p => p.name).join('·') || '방법·가이드형'}이 많았습니다.`,
      `제목 예: “${t1}”`,
      `제목 예: “${t2}”`,
      '실제 수업 경험과 확인할 수 있는 정보만 씁니다. 출처와 작성일을 글에 밝힙니다.',
    ] },
    { week: 'Week 4', title: '다른 곳에서 나를 언급하게 하기', items: [
      '강의 플랫폼 강사 프로필, 출강 기관의 행사 안내 페이지에 내 이름과 소개 페이지 주소가 들어가도록 요청합니다.',
      '수강생 후기는 받은 그대로 올리고, 대가를 주고 쓰게 하지 않습니다.',
      '한 주 뒤 이 진단을 다시 해 보고, 다음 GenRank.com 측정 결과와 비교합니다.',
    ] },
  ];
}
