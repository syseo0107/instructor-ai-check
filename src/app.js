// 진단 화면: 입력 → diagnose() → 결과 그리기. 입력은 이 브라우저 밖으로 보내지 않는다.
import { diagnose, esc, entityUrl, questionUrl, platformName } from './diagnose.mjs';

const $ = id => document.getElementById(id);
const BASE = document.documentElement.dataset.base || '';
// 방문 통계 이벤트. 이름·채널 주소 같은 입력값은 절대 넣지 않는다.
const track = (name, params = {}) => { if (typeof window.gtag === 'function') window.gtag('event', name, params); };
// 만든 사람 소개·문의가 있는 홈. 같은 통계 속성이라 UTM을 붙이면 처음 유입 경로가 덮이므로 maker_click 이벤트로만 센다.
const HOME = 'https://uxdbea.com/';
const form = $('diag-form');
const out = $('result');
let data, fields;

async function load() {
  if (data) return;
  const res = await fetch(`${BASE}/data.json`);
  ({ data, fields } = await res.json());
}

const bar = (n, max) => `<span class="bar"><i style="width:${max ? Math.max(4, Math.round(n / max * 100)) : 0}%"></i></span>`;

function render(r, input) {
  const { me, names, src, coverage, myCites, patterns, plan, field } = r;
  const qn = src.questions, an = src.answers;

  // 1. 내 이름
  let meHtml;
  if (me.hits.length) {
    const h = me.hits[0];
    const byModel = [...new Set(me.mentions.map(m => m.model))];
    meHtml = `<p class="verdict good">AI 답에 <strong>${esc(h.name)}</strong> 이름이 나옵니다.</p>
<ul class="facts">
<li><a href="${entityUrl(h.slug)}" rel="noopener">GenRank.com ${esc(h.category)} 순위 <strong>${h.rank}위</strong></a> (전체 ${h.total}명${h.prev ? `, 지난 측정 ${h.prev}위` : ''})</li>
<li>이번 주 AI ${byModel.length}곳이 답에서 이름을 말했습니다${byModel.length ? `: ${esc(byModel.join(', '))}` : ''}.</li>
</ul>
${me.mentions.length ? `<table><thead><tr><th>질문</th><th>AI</th><th class="c">몇 번째</th><th>함께 나온 이름</th></tr></thead><tbody>${me.mentions.slice(0, 8).map(m => `<tr><td><a href="${questionUrl(m.qslug)}" rel="noopener">${esc(m.question)}</a></td><td>${esc(m.model)}</td><td class="c num">${m.rank}</td><td>${esc(m.others.join(', '))}</td></tr>`).join('')}</tbody></table>` : ''}
${me.hits.length > 1 ? `<p class="small">이름이 비슷한 다른 항목: ${me.hits.slice(1).map(h => `<a href="${entityUrl(h.slug)}" rel="noopener">${esc(h.name)}</a>`).join(', ')}</p>` : ''}`;
  } else {
    meHtml = `<p class="verdict">이번 주 AI 답에는 <strong>${esc(me.query)}</strong> 이름이 아직 나오지 않습니다.</p>
<p>GenRank.com이 강사·인강·크리에이터 질문 18개를 AI 6곳에 물었을 때 나온 이름 ${data.categories.reduce((s, c) => s + c.rankings.length, 0)}개 가운데에 없습니다. 이 분야 AI 답에 나온 이름은 주로 큰 강의 플랫폼과 잘 알려진 강사입니다. 아래에서 AI가 누구를 추천하고 어디를 읽는지 보고, 4주 실행 계획으로 첫 자리를 만들어 보세요.</p>
<p class="small">활동명이나 채널명이 따로 있다면 그 이름으로도 진단해 보세요.</p>`;
  }

  // 2. 분야 추천 지도
  const top = names.slice(0, 10);
  const maxA = top[0]?.answers || 1;
  const namesHtml = `<p>${esc(field.title)} 관련 질문 ${qn}개에 AI가 한 답 ${an}개에서 많이 나온 이름입니다.</p>
<ol class="rank">${top.map(n => `<li><a href="${entityUrl(n.slug)}" rel="noopener">${esc(n.name)}</a>${bar(n.answers, maxA)}<span class="num">답 ${n.answers}개</span></li>`).join('')}</ol>`;

  // 3. AI가 읽는 곳
  const maxP = coverage[0]?.answers || 1;
  const covHtml = `<p>같은 답 ${an}개 가운데 ${src.cited}개가 출처를 보여 줬습니다. 출처가 있는 답에서 각 플랫폼이 인용된 횟수입니다.</p>
<ul class="cover">${coverage.map(p => `<li><span class="pn">${esc(p.name)}</span>${bar(p.answers, maxP)}<span class="num">답 ${p.answers}개</span><span class="mine ${p.mine ? 'yes' : 'no'}">${p.mine ? '내 채널 있음' : '내 채널 없음'}</span></li>`).join('')}</ul>
${r.keys.length ? (myCites.length
    ? `<p class="verdict good">내 채널의 글이 AI 답이나 인용 상위 글에 ${myCites.length}건 들어 있습니다.</p><ul>${myCites.slice(0, 6).map(c => `<li><a href="${esc(c.url)}" rel="noopener">${esc(c.title || c.url)}</a> <span class="small">(${esc(c.question)}${c.model ? ' · ' + esc(c.model) : ''})</span></li>`).join('')}</ul>`
    : `<p>입력한 채널(${esc(r.keys.map(k => k.label).join(', '))})의 글은 이번 주 인용 목록에 없습니다.${r.keys.some(k => k.videoOnly) ? ' 유튜브는 영상 주소로 인용되어 채널과 맞춰 보기 어려워 확인에서 뺐습니다.' : ''}</p>`)
    : '<p class="small">위 입력 칸에 블로그·유튜브·홈페이지 주소를 넣으면 “내 채널 있음/없음”과 내 글이 인용됐는지까지 확인합니다.</p>'}`;

  // 4. 인용된 글
  const pageHtml = `<p>이 분야 AI 답이 출처로 든 글입니다. 제목 형식을 보면 AI가 어떤 글을 가져다 쓰는지 보입니다.</p>
${patterns.length ? `<p class="tags">${patterns.map(p => `<span class="tag" title="${esc(p.tip)}">${esc(p.name)} ${p.count}</span>`).join('')}</p>` : ''}
<ul class="pages">${src.topPages.slice(0, 8).map(p => `<li><a href="${esc(p.url)}" rel="noopener">${esc(p.title)}</a><span class="small">${esc(platformName(p.platform))} · ${esc(p.domain)}</span></li>`).join('')}</ul>`;

  // 5. 실행 계획
  const planHtml = `<ol class="plan">${plan.map(w => `<li><p class="wk"><b>${w.week}</b> ${esc(w.title)}</p><ul>${w.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></li>`).join('')}</ol>
<p class="small">AI 답을 조작하려는 가짜 후기, 대가성 글, 위키 문서 셀프 작성은 권하지 않습니다. 확인할 수 있는 좋은 자료를 AI가 읽는 곳에 꾸준히 쌓는 것이 이 계획의 원칙입니다.</p>`;

  const week = data.questions[0]?.week_start || '';
  out.innerHTML = `
<div class="res-head"><div><p class="kicker">진단 결과 · ${esc(field.title)} · ${esc(week)} 주 데이터</p><h2>${esc(input.name)} 님의 AI 노출 진단</h2></div>
<div class="acts"><button type="button" class="btn ghost" id="copy-link">결과 링크 복사</button><button type="button" class="btn ghost" id="print">진단서 인쇄</button></div></div>
<section class="blk"><h3><span>1</span>AI 답에 내 이름이 나오나</h3>${meHtml}</section>
<section class="blk"><h3><span>2</span>내 분야에서 AI가 추천하는 이름</h3>${namesHtml}</section>
<section class="blk"><h3><span>3</span>AI가 읽는 곳과 내 채널</h3>${covHtml}</section>
<section class="blk"><h3><span>4</span>AI가 인용한 글</h3>${pageHtml}</section>
<section class="blk"><h3><span>5</span>4주 실행 계획</h3>${planHtml}</section>
<p class="src">출처: <a href="https://www.genrank.com/ko-kr" rel="noopener">GenRank.com</a> · AI 서비스 6곳에 매주 같은 질문을 하고 받은 답 · ${esc(week)} 주 측정</p>
<aside class="maker" aria-labelledby="maker-h"><div><p class="kicker">이 진단을 만든 사람</p><h3 id="maker-h">AI 강사 서승연</h3>
<p>기획 실무 10년, 고용노동부 NCS 확인강사. 기업·학교·부트캠프에서 AI 활용을 가르칩니다.</p></div>
<div class="acts"><a class="btn" href="${HOME}#contact" data-maker="contact">강의 문의하기</a><a class="btn ghost" href="${HOME}#about" data-maker="about">강사 소개 보기</a></div></aside>`;
  out.hidden = false;
  out.focus();
  out.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('print').addEventListener('click', () => { track('print_report', { field: input.field }); window.print(); });
  $('copy-link').addEventListener('click', async e => {
    const p = new URLSearchParams({ n: input.name, f: input.field });
    input.channels.forEach(c => p.append('c', c));
    const url = `${location.origin}${location.pathname}#${p.toString()}`;
    track('copy_result_link', { field: input.field });
    try { await navigator.clipboard.writeText(url); e.target.textContent = '복사됨 ✓'; }
    catch { e.target.textContent = '복사하지 못했습니다'; }
    setTimeout(() => { e.target.textContent = '결과 링크 복사'; }, 2000);
  });
}

async function run(input) {
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true; btn.textContent = '진단하는 중…';
  try {
    await load();
    const r = diagnose(data, fields, input);
    render(r, input);
    track('run_diagnosis', { field: r.field.id, channels: input.channels.length, name_found: r.me.hits.length > 0, from_shared_link: !!input.fromLink });
    try { localStorage.setItem('iac-input', JSON.stringify(input)); } catch {}
  } catch (e) {
    out.hidden = false;
    out.innerHTML = `<p class="verdict">데이터를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.</p>`;
  } finally {
    btn.disabled = false; btn.textContent = '진단하기';
  }
}

function readForm() {
  const fd = new FormData(form);
  return {
    name: String(fd.get('name') || '').trim(),
    field: String(fd.get('field') || ''),
    channels: ['blog', 'youtube', 'brunch', 'site', 'class'].map(k => String(fd.get(k) || '').trim()).filter(Boolean),
  };
}
function fill(input) {
  form.elements.name.value = input.name || '';
  if (input.field) form.elements.field.value = input.field;
  const slots = ['blog', 'youtube', 'brunch', 'site', 'class'];
  (input.channels || []).slice(0, 5).forEach((c, i) => { form.elements[slots[i]].value = c; });
}

form.addEventListener('submit', e => {
  e.preventDefault();
  const input = readForm();
  if (!input.name) { form.elements.name.focus(); $('name-err').hidden = false; return; }
  $('name-err').hidden = true;
  run(input);
});

// 공유 링크(#n=…&f=…&c=…)로 열었을 때 바로 진단
const hp = new URLSearchParams(location.hash.slice(1));
if (hp.get('n')) {
  const input = { name: hp.get('n'), field: hp.get('f') || form.elements.field.value, channels: hp.getAll('c'), fromLink: true };
  fill(input); run(input);
} else {
  try { const saved = JSON.parse(localStorage.getItem('iac-input') || 'null'); if (saved && !form.dataset.field) fill(saved); } catch {}
}

// 분야 페이지 조회, 분야 카드 클릭, 만든 사람 링크 클릭, GenRank.com 링크 클릭
const fieldPage = document.querySelector('main[data-field]');
if (fieldPage) track('view_field', { field: fieldPage.dataset.field });
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a) return;
  if (a.classList.contains('fcard')) {
    track('field_card_click', { field: (a.getAttribute('href').match(/field\/([^/]+)/) || [])[1] || '' });
  } else if (a.dataset.maker) {
    track('maker_click', { link_type: a.dataset.maker });
  } else if (/genrank\.com/.test(a.href)) {
    const m = a.href.match(/genrank\.com\/ko-kr\/(e|q|c)\//);
    track('genrank_click', { link_type: m ? { e: 'entity', q: 'question', c: 'category' }[m[1]] : 'home' });
  }
});
