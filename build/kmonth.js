
// =====================================================================
// 🗓 좋은 달 (카카오 앱 전용): 가고 싶은 곳을 넣을 때 앱이 좋은 달을 먼저 추천하고, 고르는 것은 사람이
//   저장 = 태그 하나 '좋은달:4·5월 벚꽃' → 레이어·GitHub 맞추기·구글 표(영상·음악 점)에 그대로 실림
//   추천 순서: ① 이름난 곳 표(BM_SPOT) ② 이름·카카오 분류의 낱말(BM_WORD) ③ 그 지역 걷기 좋은 날씨(늘 하나는 나옴)
//   벚꽃·단풍의 지역 차이: 벚꽃 평년 개화일(서귀포 3/24 · 부산 3/28 · 전주 4/3 · 서울 4/8 · 춘천 4/11), 단풍 절정(설악 10월 하순 · 북한산 11월 초 · 내장산·한라산 11월 중순)
// =====================================================================
const BM_TAG = '좋은달:';
const isBmTag = t => t.startsWith(BM_TAG);
function bmOf(sh) {
  const t = tagsOf(sh).find(isBmTag), m = t && /^([\d·]+)월\s*(.*)$/.exec(t.slice(BM_TAG.length)); if (!m) return null;
  const a = [...new Set(m[1].split('·').map(Number))].filter(n => n >= 1 && n <= 12).sort((x, y) => x - y);
  return a.length ? { m: a, why: m[2].trim() } : null;
}
function bmSet(sh, v) {   // v = { m: [달], why } · 비우면 지움
  const why = v && String(v.why || '').replace(/[,，#\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
  setTags(sh, tagsOf(sh).filter(t => !isBmTag(t)).concat(v && v.m.length ? [`${BM_TAG}${v.m.slice().sort((x, y) => x - y).join('·')}월${why ? ' ' + why : ''}`] : []));
}
function bmMon(a) {   // [4,5,10] → '4~5·10월' · [12,1,2] → '12~2월' · 열두 달 → '연중'
  const S = new Set(a); if (S.size >= 12) return '연중'; if (!S.size) return '';
  const pv = n => (n + 10) % 12 + 1, nx = n => n % 12 + 1, out = [];
  for (let n = 1; n <= 12; n++) { if (!S.has(n) || S.has(pv(n))) continue; let e = n, k = 1; while (S.has(nx(e))) { e = nx(e); k++; } out.push(k === 1 ? `${n}` : k === 2 ? `${n}·${e}` : `${n}~${e}`); }
  return out.join('·') + '월';
}
const bmIco = a => a.length >= 12 ? '🗓' : a.some(n => n >= 3 && n <= 5) ? '🌸' : a.some(n => n >= 9 && n <= 11) ? '🍁' : a.some(n => n >= 6 && n <= 8) ? '🌿' : '❄️';
const bmLbl = sh => { const b = bmOf(sh); return b ? `${bmIco(b.m)} ${bmMon(b.m)}` : ''; };
function tagTxt(t) { const b = isBmTag(t) && bmOf({ tags: t }); return b ? `${bmIco(b.m)} ${bmMon(b.m)}${b.why ? ' ' + b.why : ''}` : '#' + t; }

// ---------- 추천 ----------
const bmZone = (lat, lng) => lat < 34 ? 'jeju' : lat < 35.5 ? 'south' : lat > 37 && lng > 127.9 && lng < 128.85 ? 'mount' : 'mid';
const BM_BLOOM = z => z === 'jeju' || z === 'south' ? [3, 4] : [4];
const BM_LEAF = (z, lat) => z === 'mount' ? [10] : z === 'jeju' || lat < 35.9 ? [11] : [10, 11];
const BM_AIR = { jeju: [4, 5, 10], south: [4, 5, 10], mid: [5, 9, 10], mount: [5, 6, 9, 10] };
// 이름난 곳: '이름,이름=달 까닭/달 까닭' (앞의 것이 첫째 추천)
const BM_SPOT = `설악산,한계령,흘림골,주전골,천불동=10 단풍/1·2 눈꽃
오대산,월정사,상원사,선재길=10 단풍/1·2 눈 덮인 전나무 숲
치악산,구룡사=10 단풍/1 눈꽃
내장산,백양사,백암산=11 단풍
지리산,피아골,뱀사골=10·11 단풍/5 철쭉
바래봉=5 철쭉
북한산,도봉산=10·11 단풍/4 진달래
계룡산,갑사=10·11 단풍/4 벚꽃
동학사=4 벚꽃/11 단풍
속리산,법주사,월악산,주왕산,대둔산=10·11 단풍
가야산,해인사=10·11 단풍
팔공산=11 단풍/4 벚꽃
무등산=10·11 억새·단풍/1 눈꽃
한라산,윗세오름,영실=11 단풍/1·2 눈꽃/5·6 철쭉
덕유산,향적봉=1·2 눈꽃/6 철쭉
태백산=1·2 눈꽃/6 철쭉
소백산=5·6 철쭉/1·2 눈꽃
선자령,대관령=1·2 눈꽃/5·6 초원
계방산=1·2 눈꽃
황매산=5 철쭉/10 억새
민둥산,명성산,신불산,간월재,영남알프스,천관산,오서산=10 억새
새별오름,산굼부리,따라비오름=10·11 억새
화왕산=10 억새/4 진달래
영취산,고려산,비슬산,대금산=4 진달래
제암산,일림산,초암산=5 철쭉
마이산=4 벚꽃/10·11 단풍
강천산,선운산,대흥사,두륜산=11 단풍
선운사=9 꽃무릇/11 단풍/4 동백·벚꽃
불갑사,용천사=9 꽃무릇
화담숲,남이섬,아침고요수목원=10·11 단풍/4·5 봄꽃
자라섬=10 가을꽃/5·6 봄꽃
독립기념관=11 단풍
은행나무숲,은행나무길,반계리,용문사=10·11 은행나무 단풍
자작나무숲,자작나무 숲=10 노란 단풍/1 눈 덮인 숲
석촌호수,여의도 윤중로,윤중로,여의서로=4 벚꽃
진해,여좌천,경화역,쌍계사,화개장터,십리벚꽃길,온천천,낙동강벚꽃길=3·4 벚꽃
남산타워,N서울타워=4 벚꽃/10·11 단풍
경복궁,창덕궁,창경궁,덕수궁,창경궁,수원화성,화성행궁=4 봄꽃/10·11 단풍
불국사=4 벚꽃/10·11 단풍
보문호,보문단지,대릉원,월정교=4 벚꽃/10 가을 산책
첨성대=10 핑크뮬리/4 유채·벚꽃
동궁과월지,동궁과 월지,월지=7 연꽃·야경/4 벚꽃·야경
광양매화마을,매화마을,홍쌍리=3 매화
산수유마을,산동면 산수유=3 산수유
화엄사=3 홍매화/10·11 단풍
오동도=2·3 동백/5 섬 산책
지심도,동백섬,카멜리아힐=1·2 동백
가파도=4·5 청보리
학원농장,고창청보리밭,청보리밭=4·5 청보리/9 메밀꽃
청산도=4 유채·청보리
가시리,녹산로=3·4 유채·벚꽃
산방산,성산일출봉,섭지코지=3·4 유채/10 맑은 가을
우도=4·5 유채·맑은 바다/10 맑은 가을
휴애리,사려니숲=6 수국
혼인지,종달리=6 수국
태종대,태종사,장생포,저구항=6·7 수국
외도,해금강,거제 바람의 언덕=4·5 봄꽃/10 맑은 바다
순천만습지,순천만 습지,순천만=10·11 갈대/12·1 철새
순천만국가정원,국가정원=4·5 봄꽃/10 가을꽃
낙안읍성=4·5 봄꽃/10 초가 이엉과 가을
하늘공원=10 억새
신성리 갈대밭,신성리=10·11 갈대
궁남지,세미원,두물머리 연꽃,회산백련지=7 연꽃
두물머리=10 물안개·단풍/7 연꽃
명옥헌=8 배롱나무꽃
병산서원=8 배롱나무꽃/10·11 단풍
소쇄원,죽녹원,담양 대나무숲=5·6 푸른 대숲/10 맑은 가을
메타세쿼이아길,메타세쿼이아 가로수길=11 단풍/6 초록 길
봉평,이효석=9 메밀꽃
안반데기=7·8 고랭지 배추밭·은하수
대관령 양떼목장,양떼목장,삼양목장,하늘목장=5·6 초원/1 설경
보성녹차밭,대한다원,녹차밭=5 새 찻잎/8 초록 차밭
불영계곡,무릉계곡,백담사=10 단풍/7·8 계곡 물놀이
곰배령=5·6 야생화
함백산,만항재=8 야생화/1·2 눈꽃
구봉도,꽃지=9·10 해넘이
신두리,안면도=5·6 해당화·바닷가/9·10 해넘이
천리포수목원=4 목련
울릉도,독도=5·6 잔잔한 뱃길/9·10 맑은 가을
홍도,흑산도=7 원추리/5 섬 산책
정동진,호미곶,간절곶=1 새해 해돋이/10 맑은 해돋이
소양강=1 상고대/10 단풍
화천 산천어,산천어축제=1 얼음낚시
비발디파크,하이원,휘닉스파크,휘닉스 파크,용평리조트,무주리조트,알펜시아=1·2 스키
경포호,경포대=4 벚꽃/10 가을 산책
에버랜드=4 튤립/5·6 장미/10 가을꽃
서울숲=4 벚꽃·튤립/10·11 단풍
주산지=10·11 물안개·단풍
문광저수지=10 은행나무 단풍
임진각=5 신록/9·10 맑은 가을
올림픽공원=10·11 단풍/4·5 봄꽃
하회마을=4 벚꽃/10 가을 풍경
전주한옥마을,전주 한옥마을=4·5 봄 나들이/10 맑은 가을`.split('\n').flatMap(l => { const [n, r] = l.split('='); return n.split(',').map(k => ({ k: k.replace(/\s/g, ''), r: r.split('/').map(x => { const i = x.indexOf(' '); return { m: x.slice(0, i).split('·').map(Number), why: x.slice(i + 1) }; }) })); }).sort((a, b) => b.k.length - a.k.length);   // 긴 이름부터 (대관령 양떼목장 > 대관령)
// 낱말: [찾는 낱말, (지역, 위도) → 추천들]
const BM_WORD = [
  [/벚꽃|벚나무|벚꽃길/, z => [[BM_BLOOM(z), '벚꽃']]], [/겹벚/, () => [[[4], '겹벚꽃']]],
  [/매화(?!동|역)|매실마을/, () => [[[3], '매화']]], [/산수유/, () => [[[3], '산수유']]], [/목련/, () => [[[4], '목련']]],
  [/진달래/, () => [[[4], '진달래']]], [/철쭉/, () => [[[5], '철쭉']]], [/유채/, z => [[z === 'jeju' ? [3, 4] : [4], '유채꽃']]],
  [/튤립/, () => [[[4], '튤립']]], [/청보리|보리밭/, () => [[[4, 5], '청보리']]], [/장미(?!동|역)/, () => [[[5, 6], '장미']]], [/양귀비/, () => [[[5, 6], '양귀비']]],
  [/라벤더/, () => [[[6], '라벤더']]], [/수국(?!사)/, z => [[z === 'jeju' ? [6] : [6, 7], '수국']]], [/연꽃|백련지|연꽃단지/, () => [[[7, 8], '연꽃']]],
  [/해바라기/, () => [[[7, 8, 9], '해바라기']]], [/배롱/, () => [[[8], '배롱나무꽃']]], [/메밀(꽃|밭)/, () => [[[9], '메밀꽃']]], [/꽃무릇|상사화/, () => [[[9], '꽃무릇']]],
  [/코스모스/, () => [[[9, 10], '코스모스']]], [/구절초/, () => [[[10], '구절초']]], [/핑크뮬리/, () => [[[10], '핑크뮬리']]], [/국화(?!도)/, () => [[[10, 11], '국화']]],
  [/억새/, () => [[[10], '억새']]], [/갈대/, () => [[[10, 11], '갈대']]], [/은행나무/, () => [[[10, 11], '은행나무 단풍']]], [/단풍/, (z, la) => [[BM_LEAF(z, la), '단풍']]],
  [/동백(?!동|역)/, z => [[z === 'jeju' ? [12, 1, 2] : [1, 2, 3], '동백']]],
  [/스키장|스키,|눈썰매|스노우?파크/, () => [[[1, 2], '눈·스키']]], [/눈꽃|빙벽|얼음축제|빙어/, () => [[[1], '눈과 얼음']]], [/온천/, () => [[[12, 1, 2], '따뜻한 온천']]],
  [/해수욕장|해변/, z => [[[7, 8], '해수욕'], [z === 'jeju' ? [5, 6, 9] : [5, 6, 9], '한적한 바다 산책']]],
  [/동굴/, () => [[[7, 8], '시원한 동굴']]], [/계곡|폭포|워터파크/, (z, la) => [[[7, 8], '시원한 물놀이'], [BM_LEAF(z, la), '단풍']]],
  [/해돋이|일출|해맞이/, () => [[[1], '새해 해돋이'], [[10], '맑은 해돋이']]],
  [/수목원|식물원|정원|휴양림|숲/, (z, la) => [[[4, 5], '봄꽃과 신록'], [BM_LEAF(z, la), '단풍']]],
  [/박물관|미술관|전시관|기념관|과학관|아쿠아리움|수족관|도서관/, () => [[[1, 2, 7, 8], '덥고 추운 때 실내 구경']]],
  [/(국립|도립|군립)공원|[가-힣]{1,4}산(?=$|\s|\(|정상|둘레길|등산)|산봉우리|관광,명소 > 산(?![가-힣])|오름(?=$|\s)/, (z, la) => [[BM_LEAF(z, la), '단풍'], [z === 'mount' ? [5, 6] : [4, 5], '봄꽃과 신록']], /(부|울|마|군|익|서|아|안|오|논|경|양|일|용|예|괴|금)산(?=$|\s|\(|정상|둘레길)/],
  [/향교|서원|고택|한옥|읍성|산성|고궁|궁(?=$|\s)|사찰|[가-힣]{2}사(?=$|\s|\()|암자/, (z, la) => [[BM_BLOOM(z), '봄꽃'], [BM_LEAF(z, la), '단풍']], /(회|공|본|지|역|행|기|의|교|감|검|판|강|박|천|이|인|식)사(?=$|\s|\()/],
  [/등대|항구|[가-힣]항(?=$|\s)|> 섬|전망대|케이블카|출렁다리/, z => [[z === 'jeju' || z === 'south' ? [4, 5, 10] : [5, 9, 10], '맑은 전망']]]
];
const BM_SHOP = /^(음식점|카페|가정|서비스|의료|교육|금융|숙박|여행 > 숙박)|식당|국수|횟집|펜션|호텔|모텔|민박|카페/;
// name = 적은 이름, info = { name, cat } (카카오 검색에서 온 이름·분류) → { list: [{m, why}], from }
function bmRecs(name, lat, lng, info) {
  const nm = `${name || ''} ${(info && info.name) || ''}`.trim(), cat = (info && info.cat) || '', flat = nm.replace(/\s/g, ''), z = bmZone(+lat, +lng), list = [];
  let from = '';
  const add = (m, why) => { if (!list.some(x => x.why === why || x.m.join() === m.join())) list.push({ m: m.slice(), why }); };
  const sp = BM_SPOT.find(x => flat.includes(x.k));
  if (sp) { sp.r.forEach(r => add(r.m, r.why)); from = `이름난 곳 '${sp.k}'의 제철`; }
  if (!BM_SHOP.test(cat) && !BM_SHOP.test(nm)) for (const [re, f, no] of BM_WORD) {
    const a = no ? nm.replace(new RegExp(no.source, 'g'), ' ') : nm, hit = re.exec(a) || re.exec(cat); if (!hit) continue;
    if (!from) from = `'${hit[0].replace(/^.*> /, '').replace(/,$/, '').trim()}' 종류와 지역`;
    f(z, +lat).forEach(([m, w]) => add(m, w));
  }
  add(BM_AIR[z], '걷기 좋은 날씨');
  return { list: list.slice(0, 4), from: from || '장소의 특징을 알 수 없어 그 지역 날씨로' };
}
// 카카오 검색에서 온 분류 기억 · 없으면 이름으로 근처를 한 번 찾아봄 (2.5초 안에 답이 없으면 분류 없이)
const bmInfo = new Map(), bmKey = (lat, lng) => (+lat).toFixed(5) + ',' + (+lng).toFixed(5);
function bmNote(r) { if (r && r.place_name) bmInfo.set(bmKey(r.y, r.x), { name: r.place_name, cat: r.category_name || '' }); }
function bmFind(name, lat, lng) {
  const k = bmKey(lat, lng); if (bmInfo.has(k)) return Promise.resolve(bmInfo.get(k));
  if (!name || name === '가고 싶은 곳' || /^-?[\d.]+[, ]/.test(name) || !(window.kakao && kakao.maps.services)) return Promise.resolve(null);
  return new Promise(done => {
    const t = setTimeout(() => done(null), 2500), fin = v => { clearTimeout(t); done(v); };
    try {
      const S = kakao.maps.services;
      new S.Places().keywordSearch(name, (res, st) => {
        if (st !== S.Status.OK || !res || !res.length) { if (st === S.Status.ZERO_RESULT) bmInfo.set(k, null); return fin(null); }
        const r = res.find(x => dist(+lat, +lng, +x.y, +x.x) < 3000); const v = r ? { name: r.place_name, cat: r.category_name || '' } : null;
        bmInfo.set(k, v); fin(v);
      }, { location: new kakao.maps.LatLng(+lat, +lng), radius: 3000, size: 5 });
    } catch (e) { fin(null); }
  });
}
// ---------- 고르는 칸 (저장 창·✏️ 정보 고치기에서 같이 씀) ----------
//   cur = 이미 고른 값(없으면 null), pre = true 면 첫째 추천을 미리 골라 둠 · get() = { m, why }
function bmBox(el, rec, cur, pre, onChange) {
  let sel = new Set(cur ? cur.m : pre ? rec.list[0].m : []), last = cur || !pre ? null : rec.list[0];
  el.classList.add('bmBox');
  el.innerHTML = '<div class="bmFrom"></div><div class="bmRec"></div><div class="bmM"></div><input class="bmWhy" maxlength="30" placeholder="좋은 까닭 한 줄 (예: 벚꽃, 단풍)">';
  const q = c => el.querySelector(c), why = q('.bmWhy'); why.value = cur ? cur.why : last ? last.why : '';
  const btn = (box, txt, on, fn, cls) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.className = (cls || '') + (on ? ' on' : ''); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.onclick = fn; box.appendChild(b); };
  const auto = () => !why.value.trim() || (last && why.value.trim() === last.why);   // 까닭을 직접 적었으면 건드리지 않음
  const paint = () => {
    q('.bmFrom').textContent = `💡 앱 추천 (${rec.from} 기준)`;
    const R = q('.bmRec'), M = q('.bmM'); R.innerHTML = ''; M.innerHTML = '';
    rec.list.forEach(r => btn(R, `${bmIco(r.m)} ${bmMon(r.m)} ${r.why}`, r.m.length === sel.size && r.m.every(n => sel.has(n)), () => { const a = auto(); sel = new Set(r.m); if (a) why.value = r.why; last = r; paint(); }));
    for (let n = 1; n <= 12; n++) btn(M, `${n}월`, sel.has(n), () => { sel.has(n) ? sel.delete(n) : sel.add(n); if (last && auto() && !last.m.some(x => sel.has(x))) { why.value = ''; last = null; } paint(); });
    btn(M, '연중 (언제든)', sel.size === 12, () => { const a = auto(); sel = new Set(sel.size === 12 ? [] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]); if (a) why.value = ''; last = null; paint(); }, 'bmAll');
    if (onChange) onChange(sel.size);
  };
  paint();
  return { get: () => ({ m: [...sel].sort((a, b) => a - b), why: why.value.trim() }), setRec: r => { rec = r; paint(); } };
}
// 저장 창: 추천을 먼저 보여 주고, 사람이 그대로 두거나 바꿔서 [저장]을 눌러야 넣음 · 취소 = null
async function bmAsk(name, lat, lng, cur, okTxt) {
  if (bmAsk.busy) return null; bmAsk.busy = true;
  try {
    const rec = bmRecs(name, lat, lng, await bmFind(name, lat, lng));
    return await new Promise(done => {
      const bg = document.createElement('div'); bg.className = 'bmDlg';
      bg.innerHTML = `<div class="bmCard" role="dialog" aria-modal="true"><b>🗓 '${esc(name)}' 가기 좋은 달</b><div class="bmHint">추천한 달을 미리 골라 두었습니다. 그대로 저장하거나, 달을 눌러 바꾸세요.</div><div data-b></div><div class="bmFoot"><button data-no>취소</button><button data-ok></button></div></div>`;
      document.body.appendChild(bg);
      const ok = bg.querySelector('[data-ok]'), box = bmBox(bg.querySelector('[data-b]'), rec, cur, true, n => { ok.disabled = !n; ok.textContent = n ? okTxt || '★ 저장' : '달을 골라 주세요'; });
      const end = v => { bg.remove(); document.removeEventListener('keydown', kd, true); done(v); };
      const kd = e => { if (e.key === 'Escape') { e.stopPropagation(); end(null); } else if (e.key === 'Enter' && !e.isComposing && e.target.classList && e.target.classList.contains('bmWhy') && !ok.disabled) { e.preventDefault(); e.stopPropagation(); end(box.get()); } };
      document.addEventListener('keydown', kd, true);
      ok.onclick = () => end(box.get()); bg.querySelector('[data-no]').onclick = () => end(null);
      setTimeout(() => ok.focus(), 50);
    });
  } finally { bmAsk.busy = false; }
}
// ---------- 이번 달 좋은 곳만 보기 ----------
if (!FLOAT) lsSet('kvt_bmf', '');   // 앱을 새로 열면 늘 모두 보이기
const bmF = () => { const v = lsGet('kvt_bmf'); return v === 'now' ? new Date().getMonth() + 1 : +v || 0; };
const bmPass = sh => { const f = bmF(); if (!f) return true; const b = bmOf(sh); return !!b && b.m.includes(f); };
function bmPaint() {
  const v = lsGet('kvt_bmf') || '', n = new Date().getMonth() + 1, b = $('bmNow'), s = $('bmSel'); if (!b) return;
  b.textContent = `🗓 이번 달(${n}월) 좋은 곳`; b.classList.toggle('on', v === 'now'); b.setAttribute('aria-pressed', v === 'now' ? 'true' : 'false');
  if (!s.options.length) s.innerHTML = '<option value="">다른 달…</option>' + Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i + 1}월</option>`).join('');
  s.value = v === 'now' ? '' : v; s.classList.toggle('on', !!s.value);
}
function bmFilter(v, quiet) {
  lsSet('kvt_bmf', v || ''); bmPaint(); rebuildShotMarkers();
  const f = bmF(); if (quiet) return;
  if (!f) { toast('🗓 모든 달의 점을 다시 보입니다'); return; }
  const a = shots.filter(sh => bmPass(sh) && isFinite(sh.lat) && isFinite(sh.lng) && (!ctyF() || areaOf(sh.lat, sh.lng) === ctyF()));
  if (!a.length) { toast(`🗓 ${f}월이 좋은 달로 적힌 곳이 아직 없습니다 · 한 번 더 누르면 모두 보입니다`); return; }
  const b = map.getBounds && map.getBounds();
  if (b && !a.some(x => b.contains(new google.maps.LatLng(+x.lat, +x.lng)))) fitMiddle(a.map(x => [+x.lat, +x.lng]), `${f}월 좋은 곳`);
  toast(`🗓 ${f}월에 좋은 곳 ${a.length}곳만 보입니다 (꺼 둔 레이어 포함) · 한 번 더 누르면 모두 보입니다`);
}
if ($('bmNow')) {
  $('bmNow').onclick = () => bmFilter(lsGet('kvt_bmf') ? '' : 'now');
  $('bmSel').onchange = () => bmFilter($('bmSel').value);
  $('bmBulk').onclick = () => bmBulk().catch(e => { console.warn(e); toast('🗓 추천 목록을 열지 못했습니다: ' + e.message); });
  bmPaint();
}
if (FLOAT) window.addEventListener('storage', e => { if (e.key === 'kvt_bmf' && window.__fRedraw) window.__fRedraw(); });
// ---------- 이미 넣은 곳: 추천 목록을 먼저 보고, 체크한 것만 저장 ----------
async function bmBulk() {
  const todo = v => shots.filter(sh => (v ? isVid(sh) : sh.want && !isVid(sh)) && !bmOf(sh) && isFinite(sh.lat) && isFinite(sh.lng));
  const A = todo(false), B = todo(true);
  if (!A.length && !B.length) { toast('🗓 좋은 달을 아직 안 적은 곳이 없습니다'); return; }
  const bg = document.createElement('div'); bg.className = 'bmDlg';
  bg.innerHTML = `<div class="bmCard bmWide" role="dialog" aria-modal="true"><b>🗓 저장한 곳의 좋은 달 추천</b><div class="bmHint">아직 아무것도 저장하지 않았습니다. 맞는 것만 체크하고, 다르면 [바꾸기]로 고치세요.</div>
    <div class="bmTop"><label><input type="checkbox" data-all> 모두 고르기</label>${B.length ? `<label><input type="checkbox" data-v${A.length ? '' : ' checked'}> 🎬·🎵 점도 보기 (${B.length}곳)</label>` : ''}</div>
    <div class="bmList"></div><div class="bmFoot"><button data-no>닫기</button><button data-ok disabled>고른 곳 저장</button></div></div>`;
  document.body.appendChild(bg);
  const q = s => bg.querySelector(s), rows = new Map(), box = q('.bmList'); let open = true;
  const shown = () => A.concat(q('[data-v]') && q('[data-v]').checked ? B : []);
  const count = () => { const n = shown().filter(sh => rows.get(sh).ck.checked).length; q('[data-ok]').disabled = !n; q('[data-ok]').textContent = n ? `고른 ${n}곳 저장` : '고른 곳 저장'; q('[data-all]').checked = !!n && n === shown().filter(sh => rows.get(sh).v).length; };
  const queue = [];
  const draw = () => {
    box.innerHTML = '';
    shown().forEach(sh => {
      let r = rows.get(sh);
      if (!r) {
        const d = document.createElement('div'); d.className = 'bmRow';
        d.innerHTML = `<label><input type="checkbox" disabled><span><b>${esc(sh.memo || '이름 없는 곳')}</b><small>찾는 중…</small></span></label><button type="button" disabled>바꾸기</button>`;
        r = { d, ck: d.querySelector('input'), tx: d.querySelector('small'), bt: d.querySelector('button'), v: null }; rows.set(sh, r); queue.push(sh);
        r.ck.onchange = count;
        r.bt.onclick = async () => { const v = await bmAsk(sh.memo || '이름 없는 곳', sh.lat, sh.lng, r.v, '이 달로'); if (!v) return; r.v = v; r.tx.textContent = tagTxt(bmTagOf(v)); r.ck.checked = true; count(); };
      }
      box.appendChild(r.d);
    });
    count(); for (let i = 0; i < 4; i++) work();
  };
  const work = async () => { while (open && queue.length) { const sh = queue.shift(), r = rows.get(sh), x = bmRecs(sh.memo, sh.lat, sh.lng, await bmFind(sh.memo, sh.lat, sh.lng)); r.v = x.list[0]; r.tx.textContent = `${tagTxt(bmTagOf(r.v))}${/^장소의/.test(x.from) ? ' (지역 날씨로만 추천)' : ''}`; r.ck.disabled = r.bt.disabled = false; count(); } };
  const end = () => { open = false; bg.remove(); };
  q('[data-all]').onchange = e => { const on = e.target.checked; shown().forEach(sh => { const r = rows.get(sh); if (r.v) r.ck.checked = on; }); count(); };
  if (q('[data-v]')) q('[data-v]').onchange = draw;
  q('[data-no]').onclick = end;
  q('[data-ok]').onclick = async () => {
    const pick = shown().filter(sh => rows.get(sh).ck.checked && shots.includes(sh)), Ls = new Set(); let vid = false; end();
    pick.forEach(sh => { bmSet(sh, rows.get(sh).v); if (isVid(sh)) { sh.mt = Date.now(); vid = true; } Ls.add((shotLayer(sh) || layers[0]).id); });
    await saveShots(); Ls.forEach(markLayer); if (vid) gsDirty();
    toast(`🗓 ${pick.length}곳에 좋은 달을 넣었습니다`);
  };
  draw();
}
const bmTagOf = v => { const o = {}; bmSet(o, v); return tagsOf(o)[0] || ''; };
