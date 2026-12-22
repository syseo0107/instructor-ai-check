// 진단 규칙 확인: npm test
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { diagnose, channelKey, isMine, platformOf, norm, findMe } from '../src/diagnose.mjs';
const data = JSON.parse(await readFile(new URL('../data/genrank.json', import.meta.url), 'utf8'));
const { fields } = JSON.parse(await readFile(new URL('../data/fields.json', import.meta.url), 'utf8'));

assert.equal(platformOf('https://m.blog.naver.com/abc/1'), 'naver-blog');
assert.equal(platformOf('brunch.co.kr'), 'brunch');
assert.equal(platformOf('https://www.inflearn.com/users/1'), 'class');
assert.equal(platformOf('edu.ingang.go.kr'), 'public');
assert.equal(norm('이지영 (사회탐구 강사)'), '이지영');
const k = channelKey('blog.naver.com/MyID');
assert.equal(k.path, 'myid');
assert.ok(isMine(k, 'https://blog.naver.com/myid/2240000'));
assert.ok(!isMine(k, 'https://blog.naver.com/other/2240000'));
assert.equal(findMe(data, '가').hits.length, 0, '한 글자는 찾지 않음');
for (const f of fields) {
  const r = diagnose(data, fields, { name: '테스트강사없음', field: f.id, channels: [] });
  assert.ok(r.src.questions > 0, f.id + ' 질문 있음');
  assert.equal(r.plan.length, 4);
  assert.equal(r.me.hits.length, 0);
}
const top = data.categories[0].rankings[0];
assert.ok(findMe(data, top.name).hits.some(h => h.slug === top.slug), '순위 1위 이름은 찾아야 함');
console.log('통과');
