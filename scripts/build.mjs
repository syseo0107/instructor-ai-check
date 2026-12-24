// 정적 사이트 만들기: 첫 화면(진단) + 분야별 페이지 + data.json. 실행: npm run build
import { readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises';
import { esc, fieldNames, fieldSources, fieldQuestions, titlePatterns, entityUrl, questionUrl, categoryUrl, platformName } from '../src/diagnose.mjs';

const root = new URL('../', import.meta.url);
const SITE = (process.env.SITE_URL || 'http://localhost:4176').replace(/\/$/, '');
const BASE = (process.env.BASE_PATH || '').replace(/\/$/, '');
const data = JSON.parse(await readFile(new URL('data/genrank.json', root), 'utf8'));
const { fields, categories } = JSON.parse(await readFile(new URL('data/fields.json', root), 'utf8'));
const week = data.questions[0]?.week_start || '';
const totalNames = data.categories.reduce((s, c) => s + c.rankings.length, 0);
// 방문 통계(GA4). ANALYTICS_ID(G-로 시작)가 있을 때만 넣는다. 입력값·주소의 #뒷부분은 보내지 않는다.
const GA_ID = /^G-[A-Z0-9]+$/.test(process.env.ANALYTICS_ID || '') ? process.env.ANALYTICS_ID : '';
const GA = GA_ID ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}', {
  page_location: location.origin + location.pathname + location.search,
  allow_google_signals: false,
  allow_ad_personalization_signals: false
});
</script>` : '';
const fix = html => BASE ? html.replace(/(href|src|action)="\/(?!\/)/g, `$1="${BASE}/`) : html;

const FONT = `<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">`;
// shareTitle: 카카오톡 말풍선은 제목을 38자쯤에서 자르므로 공유용 제목은 30자 안쪽으로 쓴다.
const page = ({ title, shareTitle = '', desc, shareDesc = '', path, body, jsonld = '' }) => fix(`<!DOCTYPE html>
<html lang="ko" data-base="${BASE}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:title" content="${esc(shareTitle || title)}">
<meta property="og:description" content="${esc(shareDesc || desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:site_name" content="강사 AI 노출 진단">
<meta property="og:image" content="${SITE}/og.png?v=4">
<meta property="og:image:secure_url" content="${SITE}/og.png?v=4">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="AI 답에 내 이름은? — ChatGPT, Claude, 네이버 AI탭이 말한 코딩 강사 1위와 비어 있는 내 이름">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${GA}
${FONT}
<link rel="stylesheet" href="/style.css">
${jsonld}
</head>
<body>
<header class="top"><div class="wrap"><a class="brand" href="/">강사 AI 노출 진단</a>
<nav aria-label="주요 메뉴"><a href="/#diag">진단하기</a><a href="/#fields">분야별 AI 추천 지도</a><a href="/#how">어떻게 보나요</a></nav></div></header>
${body}
<footer class="foot"><div class="wrap">
<p>데이터 출처: <a href="https://www.genrank.com/ko-kr" rel="noopener">GenRank.com</a> · AI 서비스 6곳(ChatGPT, 네이버 AI 브리핑, Claude, Gemini, 구글 AI 개요, 네이버 AI탭)에 매주 같은 질문을 하고 받은 답 · ${esc(week)} 주 측정</p>
<p>입력한 이름과 채널 주소는 이 브라우저 안에서만 계산에 쓰고 어디에도 보내지 않습니다.${GA_ID ? ' 사이트 개선을 위해 방문 통계(Google Analytics 4: 어디서 들어왔는지, 어떤 버튼을 눌렀는지)를 수집하며, 입력한 이름·주소는 통계에 보내지 않습니다.' : ''} GenRank.com은 이 진단이나 특정 강사를 보증하지 않습니다.</p>
<p><a href="https://github.com/syseo0107/instructor-ai-check" rel="noopener">GitHub 저장소</a></p>
</div></footer>
</body>
</html>`);

const fieldOptions = sel => fields.map(f => `<option value="${f.id}"${f.id === sel ? ' selected' : ''}>${esc(f.title)}</option>`).join('');
const formHtml = sel => `<form id="diag-form" class="diag" novalidate${sel ? ` data-field="${sel}"` : ''}>
<h2 id="diag">내 이름으로 진단하기</h2>
<label for="f-name">이름 또는 활동명 <span class="req">필수</span></label>
<input id="f-name" name="name" autocomplete="name" placeholder="예: 홍길동, ○○쌤, 채널 이름" required>
<p id="name-err" class="err" hidden>이름이나 활동명을 입력해 주세요.</p>
<label for="f-field">강의 분야</label>
<select id="f-field" name="field">${fieldOptions(sel || fields[0].id)}</select>
<details${sel ? '' : ' open'}><summary>내 채널 주소 (선택)</summary>
<label for="f-blog">블로그</label><input id="f-blog" name="blog" inputmode="url" placeholder="blog.naver.com/아이디">
<label for="f-youtube">유튜브</label><input id="f-youtube" name="youtube" inputmode="url" placeholder="youtube.com/@채널">
<label for="f-brunch">브런치·티스토리 등 글</label><input id="f-brunch" name="brunch" inputmode="url" placeholder="brunch.co.kr/@아이디">
<label for="f-site">홈페이지</label><input id="f-site" name="site" inputmode="url" placeholder="내도메인.com">
<label for="f-class">강의 플랫폼 프로필</label><input id="f-class" name="class" inputmode="url" placeholder="클래스101·인프런 등 강사 페이지">
</details>
<button type="submit" class="btn">진단하기</button>
<p class="small">입력한 내용은 이 브라우저 밖으로 보내지 않습니다.</p>
</form>`;
const resultBox = `<section id="result" class="result" tabindex="-1" aria-live="polite" hidden></section>`;

// ---------- 분야 요약 (정적) ----------
function fieldSummary(f) {
  const names = fieldNames(data, f).slice(0, 10);
  const src = fieldSources(data, f);
  const pats = titlePatterns(src.topPages);
  const qs = fieldQuestions(data, f);
  const maxA = names[0]?.answers || 1, maxP = src.platforms[0]?.answers || 1;
  const bar = (n, m) => `<span class="bar"><i style="width:${Math.max(4, Math.round(n / m * 100))}%"></i></span>`;
  return { names, src, pats, qs, html: `
<div class="cols">
<section class="blk"><h3>AI가 많이 추천한 이름</h3><ol class="rank">${names.map(n => `<li><a href="${entityUrl(n.slug)}" rel="noopener">${esc(n.name)}</a>${bar(n.answers, maxA)}<span class="num">답 ${n.answers}개</span></li>`).join('')}</ol></section>
<section class="blk"><h3>AI가 읽은 곳</h3><ul class="cover">${src.platforms.slice(0, 8).map(p => `<li><span class="pn">${esc(p.name)}</span>${bar(p.answers, maxP)}<span class="num">답 ${p.answers}개</span></li>`).join('')}</ul>
<p class="small">출처가 있는 답에서 각 플랫폼이 인용된 횟수 (답 ${src.answers}개 중 ${src.cited}개가 출처 표시)</p></section>
</div>
<section class="blk"><h3>AI가 인용한 글</h3>${pats.length ? `<p class="tags">${pats.map(p => `<span class="tag" title="${esc(p.tip)}">${esc(p.name)} ${p.count}</span>`).join('')}</p>` : ''}
<ul class="pages">${src.topPages.slice(0, 8).map(p => `<li><a href="${esc(p.url)}" rel="noopener">${esc(p.title)}</a><span class="small">${esc(platformName(p.platform))} · ${esc(p.domain)}</span></li>`).join('')}</ul></section>
<section class="blk"><h3>분석한 질문</h3><ul>${qs.map(q => `<li><a href="${questionUrl(q.slug)}" rel="noopener">${esc(q.text)}</a> <span class="small">AI ${q.responses.length}곳 답변</span></li>`).join('')}</ul></section>` };
}

await rm(new URL('dist/', root), { recursive: true, force: true });
await mkdir(new URL('dist/field/', root), { recursive: true });

for (const f of fields) {
  const s = fieldSummary(f);
  const title = `AI가 추천하는 ${f.title} 강사·플랫폼 — AI 6곳 답 분석`;
  const desc = `${f.title} 강사를 AI에게 물어보면 누가 나올까? ${week} 주 AI 6곳의 답에서 많이 나온 이름 ${s.names.slice(0, 3).map(n => n.name).join(', ')} 등과 AI가 인용한 플랫폼·글을 정리했습니다.`;
  const body = `<main data-field="${f.id}">
<section class="hero sm"><div class="wrap"><p class="crumb"><a href="/">강사 AI 노출 진단</a> · 분야별 AI 추천 지도</p>
<h1>AI에게 ${esc(f.title)} 강사를 물어보면</h1><p class="lead">${esc(f.desc)} 분야 질문 ${s.qs.length}개를 AI 서비스 6곳에 물었을 때의 답을 정리했습니다. ${esc(week)} 주 데이터입니다.</p></div></section>
<div class="wrap page-body">${s.html}
<div class="cta">${formHtml(f.id)}</div>${resultBox}</div>
</main>
<script type="module" src="/app.js"></script>`;
  await mkdir(new URL(`dist/field/${f.id}/`, root), { recursive: true });
  await writeFile(new URL(`dist/field/${f.id}/index.html`, root), page({ title, shareTitle: `AI가 추천하는 ${f.title} 강사·플랫폼`, desc, path: `/field/${f.id}/`, body }));
}

// ---------- 첫 화면 ----------
const ex = data.questions.find(q => q.text.includes('코딩')) || data.questions[0];
const exRows = ex.responses.map(r => `<div class="row"><b>${esc(r.model)}</b><span${r.entities[0] ? '' : ' class="none"'}>${r.entities[0] ? esc(r.entities[0].name) : '이름을 말하지 않음'}</span></div>`).join('');
const index = page({
  title: '강사 AI 노출 진단 — AI에게 강사를 물어보면, 내 이름이 나올까?',
  shareTitle: 'AI에게 강사를 물어보면, 내 이름이 나올까?',
  desc: `ChatGPT·Claude·Gemini·네이버 AI 등 6곳에 강사를 물었을 때 내 이름이 나오는지, AI가 어디를 읽는지 GenRank.com 데이터로 확인하고 4주 실행 계획을 받는 개인 강사용 무료 진단입니다.`,
  shareDesc: 'ChatGPT·네이버 AI 등 6곳의 실제 답에 내 이름이 나오는지 확인하고, AI가 읽는 곳과 4주 실행 계획을 무료로 받아 보세요.',
  path: '/',
  body: `<main>
<section class="hero"><div class="wrap hero-grid">
<div><h1>AI에게 강사를 물어보면,<br><em>내 이름이 나올까?</em></h1>
<p class="lead">수강생은 이제 검색 대신 AI에게 “좋은 강사 추천해 줘”라고 묻습니다. 영업 연락을 돌리지 않아도 문의가 오려면 AI 답에 이름이 나와야 합니다. 지금 내 위치를 확인하고, AI가 읽는 곳에 무엇을 쌓을지 정하세요.</p>
<a class="demo" href="${questionUrl(ex.slug)}" rel="noopener"><p class="dq">“${esc(ex.text)}”</p>${exRows}<p class="note">각 AI가 맨 처음 말한 이름 · ${esc(week)} 주 · 출처 GenRank.com</p></a>
</div>
<div>${formHtml('')}</div>
</div></section>
<div class="wrap page-body">${resultBox}
<section class="band" id="fields"><h2>분야별 AI 추천 지도</h2><p class="lead">분야를 고르면 AI가 많이 추천한 이름, 인용한 플랫폼과 글을 볼 수 있습니다.</p>
<div class="cards">${fields.map(f => { const n = fieldNames(data, f).slice(0, 3); return `<a class="fcard" href="/field/${f.id}/"><span class="t">${esc(f.title)}</span><span class="d">${esc(f.desc)}</span><span class="n">AI가 많이 말한 이름: ${esc(n.map(x => x.name).join(', '))}</span></a>`; }).join('')}</div></section>
<section class="band" id="how"><h2>어떻게 보나요</h2>
<ol class="how">
<li><b>AI 6곳의 실제 답</b>GenRank.com이 매주 ChatGPT, 네이버 AI 브리핑, Claude, Gemini, 구글 AI 개요, 네이버 AI탭에 강사·인강·크리에이터 질문 18개를 똑같이 묻고 받은 답을 씁니다.</li>
<li><b>내 이름 찾기</b>AI 답에 나온 이름 ${totalNames}개(<a href="${categoryUrl(categories[0].key)}" rel="noopener">강사</a>·<a href="${categoryUrl(categories[1].key)}" rel="noopener">인강</a>·<a href="${categoryUrl(categories[2].key)}" rel="noopener">크리에이터</a> 순위)에서 내 이름을 찾고, 어떤 질문에서 어느 AI가 말했는지 보여 줍니다.</li>
<li><b>AI가 읽는 곳</b>AI 답에 붙은 출처를 플랫폼별로 세고, 내 채널이 그 안에 있는지, 내 글이 인용됐는지 확인합니다.</li>
<li><b>4주 실행 계획</b>인용된 글의 제목 형식과 비어 있는 플랫폼을 바탕으로 이름 정리 → 채널 → 글 → 외부 언급 순서로 할 일을 정리합니다. 계산은 정해진 규칙으로 하며 AI가 지어낸 문장은 없습니다.</li>
</ol></section>
</div>
</main>
<script type="module" src="/app.js"></script>`,
  jsonld: `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebApplication', name: '강사 AI 노출 진단', url: SITE + '/', applicationCategory: 'BusinessApplication', inLanguage: 'ko', offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' }, isBasedOn: 'https://www.genrank.com/ko-kr' })}</script>`,
});
await writeFile(new URL('dist/index.html', root), index);

// ---------- 부속 ----------
await writeFile(new URL('dist/data.json', root), JSON.stringify({ data, fields }));
for (const f of ['style.css', 'app.js', 'diagnose.mjs', 'og.png']) await copyFile(new URL(`src/${f}`, root), new URL(`dist/${f}`, root));
await writeFile(new URL('dist/favicon.svg', root), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#10223a"/><circle cx="27" cy="27" r="13" fill="none" stroke="#4fb3e8" stroke-width="6"/><path d="M37 37l12 12" stroke="#ff7a1a" stroke-width="7" stroke-linecap="round"/></svg>`);
const urls = ['/', ...fields.map(f => `/field/${f.id}/`)];
await writeFile(new URL('dist/sitemap.xml', root), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${data.fetched_at.slice(0, 10)}</lastmod></url>`).join('\n')}\n</urlset>\n`);
await writeFile(new URL('dist/robots.txt', root), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
await writeFile(new URL('dist/404.html', root), page({ title: '페이지를 찾을 수 없습니다', desc: '', path: '/404', body: '<main class="wrap page-body"><h2>페이지를 찾을 수 없습니다</h2><p><a href="/">처음으로</a></p></main>' }));
console.log(`빌드 완료: 분야 ${fields.length}개 페이지 + 진단 화면 → dist/`);
