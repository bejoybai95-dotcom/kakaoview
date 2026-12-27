#!/usr/bin/env python3
"""구글스트리트뷰서광풍앱(나만의 스트리트뷰.html) → 카카오뷰서광풍앱 만들기.
   python3 build.py <구글 앱 html> <카카오 앱 html 출력>
   - kshim.js : 카카오 지도·로드뷰 위의 google.maps 흉내
   - kover.js : 카카오 전용 함수(자동 전진·검색·시도 폴더·경계 GPX 등)
"""
import re, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
src_path, out_path = sys.argv[1], sys.argv[2]
s = open(src_path, encoding='utf-8').read()

def R(a, b, n=1):
    global s
    c = s.count(a)
    assert c == n, f'찾는 글이 {c}번 있음 (기대 {n}): {a[:90]!r}'
    s = s.replace(a, b)

def remove_fn(name):
    """맨 바깥의 function name(...) {...} 하나를 지움 (async 포함). 이 앱은 맨 바깥 함수가 줄 맨 앞 '}'로 끝남"""
    global s
    m = re.search(r'\n(async )?function ' + re.escape(name) + r'\(', s)
    assert m, f'함수 없음: {name}'
    le = s.index('\n', m.end()); line = s[m.start() + 1:le]
    if line.rstrip().endswith('}') and line.count('{') == line.count('}'):
        s = s[:m.start()] + s[le:]; return
    j = s.index('\n}\n', m.end())
    assert s.find('\nfunction ', m.end(), j) < 0 and s.find('\nasync function ', m.end(), j) < 0, f'함수 끝을 못 찾음: {name}'
    s = s[:m.start()] + '\n' + s[j + 3:]

# ---------- 1. 이름·주소 ----------
R('<title>구글스트리트뷰서광풍앱</title>', '<title>카카오뷰서광풍앱</title>')
s = s.replace("encodeURIComponent('나만의 스트리트뷰.html')", "encodeURIComponent('카카오뷰서광풍앱.html')")
R("const webViewerUrl = sh => 'https://bejoybai95-dotcom.github.io/streetview/' + myViewerQ(sh);",
  "const webViewerUrl = sh => 'https://bejoybai95-dotcom.github.io/kakaoview/' + myViewerQ(sh);")
# 카카오 키는 등록한 인터넷 주소에서만 → 앨범의 '앱에서 열기'도 인터넷 주소로
R("const myViewerUrl = (sh, up = 2) => '../'.repeat(up) + encodeURIComponent('카카오뷰서광풍앱.html') + myViewerQ(sh);",
  "const myViewerUrl = (sh, up = 2) => webViewerUrl(sh);")
m = re.search(r"const gmapsPanoUrl = sh => sh\.pano\n.*?\n.*?;\n", s)
assert m, 'gmapsPanoUrl'
s = s[:m.start()] + "const gmapsPanoUrl = sh => `https://map.kakao.com/link/roadview/${sh.lat.toFixed(6)},${sh.lng.toFixed(6)}`;\n" + s[m.end():]
R("const capGroupOf = sh => fsSafe(sh.grp || ctyOf(sh.lat, sh.lng));", "const capGroupOf = sh => capGroupOfK(sh);")
s = s.replace("'Imagery © Google'", "'Roadview © Kakao'")

# ---------- 2. 저장 공간: 구글 앱과 섞이지 않게 (GitHub 토큰·저장소는 같이 씀) ----------
s = s.replace("'svt_gh_tok'", "'__GH_TOK__'").replace("'svt_gh_repo'", "'__GH_REPO__'")
s = re.sub(r"(['\"`])svt_", r"\1kvt_", s)
s = s.replace("'__GH_TOK__'", "'svt_gh_tok'").replace("'__GH_REPO__'", "'svt_gh_repo'")
R("indexedDB.open('svt', 2)", "indexedDB.open('kvt', 2)")
R("new BroadcastChannel('svt-float')", "new BroadcastChannel('kvt-float')")
s = s.replace("'svtFloatMap'", "'kvtFloatMap'").replace("'svtWebLink'", "'kvtWebLink'").replace("'svtGmPlace'", "'kvtGmPlace'")
# GitHub 맞추기: 카카오 앱은 저장소 안 kakao/ 폴더
n0 = s.count('contents/sync/')
s = s.replace('contents/sync/', 'contents/kakao/sync/')
R('const path = `sync/photos/${photoId(sh)}.jpg`;', 'const path = `kakao/sync/photos/${photoId(sh)}.jpg`;')
assert n0 >= 5, n0

# ---------- 3. 처음 화면: 카카오 JavaScript 키 ----------
R("""    <h1>🌏 구글스트리트뷰서광풍앱</h1>
    <p>처음 한 번만 구글 지도 <b>API 키</b>를 넣어 주세요. 키는 이 기기의 브라우저 안에만 저장되고, 다른 곳으로 보내지지 않습니다.</p>
    <div class="err" id="setupErr"></div>
    <input id="keyIn" placeholder="AIza로 시작하는 API 키를 붙여 넣으세요" autocomplete="off" spellcheck="false">
    <div class="row"><button class="primary" id="keySave">시작하기</button></div>
    <small>키 발급 방법은 같은 폴더의 <b>설명서.txt</b>를 보세요.</small>""",
"""    <h1>🗺️ 카카오뷰서광풍앱</h1>
    <p>처음 한 번만 카카오 개발자 사이트의 <b>JavaScript 키</b>를 넣어 주세요. 키는 이 기기의 브라우저 안에만 저장되고, 다른 곳으로 보내지지 않습니다.</p>
    <div class="err" id="setupErr"></div>
    <input id="keyIn" placeholder="카카오 JavaScript 키 (영문·숫자 32자리)" autocomplete="off" spellcheck="false">
    <div class="row"><button class="primary" id="keySave">시작하기</button></div>
    <small>키 발급 방법은 카카오뷰서광풍앱 폴더의 <b>설명서.txt</b>를 보세요. 카카오 개발자 사이트의 [JavaScript SDK 도메인]에 이 주소가 등록돼 있어야 합니다.</small>""")
R("""  if (!/^AIza[\\w-]{20,}$/.test(k)) { $('setupErr').textContent = 'API 키 형식이 아닙니다. AIza로 시작하는 문자열 전체를 붙여 넣어 주세요.'; $('setupErr').style.display = 'block'; return; }""",
  """  if (!/^[0-9a-f]{32}$/i.test(k)) { $('setupErr').textContent = '카카오 JavaScript 키 형식이 아닙니다. 영문·숫자 32자리 키 전체를 붙여 넣어 주세요. (REST API 키가 아니라 JavaScript 키)'; $('setupErr').style.display = 'block'; return; }""")
m = re.search(r"window\.gm_authFailure = .*?\n", s); assert m
s = s[:m.start()] + s[m.end():]
R("""  const s = document.createElement('script');
  s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&language=ko&region=KR&callback=initApp&loading=async`;
  s.async = true;
  s.onerror = () => showSetup('구글 지도를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.');
  document.head.appendChild(s);""",
"""  const s = document.createElement('script');
  s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(apiKey)}&autoload=false&libraries=services`;
  const fail = () => showSetup('카카오 지도를 불러오지 못했습니다. ① JavaScript 키가 맞는지 ② 카카오 개발자 사이트에서 [카카오맵] 사용 설정이 ON인지 ③ JavaScript SDK 도메인에 이 주소(' + location.origin + ')가 등록돼 있는지 확인해 주세요.');
  s.onerror = fail;
  s.onload = () => {
    if (!window.kakao || !kakao.maps || !kakao.maps.load) { fail(); return; }
    const t = setTimeout(fail, 10000);
    kakao.maps.load(() => { clearTimeout(t); try { KSHIM_INSTALL(); window.initApp(); } catch (err) { console.error(err); fail(); } });
  };
  document.head.appendChild(s);""")
s = s.replace("const START = { lat:", "const START_G = { lat:", 1) if False else s

# ---------- 4. 카카오에 없는 것 감추기 · 있는 것 더하기 ----------
# 🏷 구글 장소 로고 카드 (카카오 지도에는 누를 수 있는 가게 로고가 없음)
R("  box.append(bMe, bSv, bGo, bFl, bI, bC, bP, bR, bNt, bLb);", "  box.append(bMe, bSv, bGo, bFl, bC, bP, bR, bNt, bLb); bI.style.display = 'none';")
R("  box2.append(bMe2, bD, bE, bU, bB, bI, bC, bP, bMu, bR2, bN2, bLb2, bX); map.controls[google.maps.ControlPosition.LEFT_BOTTOM].push(box2); initBoxSelect();",
  "  box2.append(bMe2, bD, bE, bU, bB, bC, bP, bMu, bR2, bN2, bLb2, bX); map.controls[google.maps.ControlPosition.LEFT_BOTTOM].push(box2); initBoxSelect();")
# 자전거 길(카카오 지도) 보기
R("""        <label><input type="checkbox" id="oCover"> 스트리트뷰가 있는 길(파란 선) 보기</label>""",
  """        <label><input type="checkbox" id="oCover"> 스트리트뷰가 있는 길(파란 선) 보기</label>
        <label><input type="checkbox" id="oBike"> 🚲 자전거 길 보기</label>""")
# 🗺 경계 GPX 겹쳐 보기 (카카오 앱에만 있던 기능)
R("""        <div id="rList"></div>
      </details>""", """        <div id="rList"></div>
        <div class="row" style="margin-top:8px">
          <button id="bBndIn" title="GPX 안의 노선을 하나하나 따로, 이름표와 함께 지도에 겹쳐 봅니다 (공원 경계 등)">🗺 경계 GPX 겹쳐 보기</button>
          <button id="bBndClr">✖ 경계 지우기</button>
          <label style="align-self:center"><input type="checkbox" id="oBndLbl" checked> 이름표</label>
          <select id="bndSel" style="max-width:220px;display:none"><option value="">공원으로 이동…</option></select>
          <input type="file" id="bndIn" accept=".gpx,application/gpx+xml,application/xml,text/xml" hidden>
        </div>
        <div class="keys">🗺 경계 GPX: 노선(trk)마다 따로 그려 이름표를 붙입니다. 경계를 누르면 그 공원의 설명(면적 등)이 나옵니다. (레이어에는 넣지 않고 보기만)</div>
      </details>""")
# 이름표를 카카오 지도 위에 (위치는 카카오가 잡음)
R("  .shotMemo { position: absolute; transform: translateY(-50%);", "  .shotMemo.kmemo { position: static; transform: translateX(16px); }\n  .shotMemo { position: absolute; transform: translateY(-50%);")

# ---------- 4b. 🌍 국가 → 🏙 지역(지자체: 시도_시군구) 보기 ----------
R("const AREA_ALL = '모든 나라', AREA_NONE = '나라 미정';", "const AREA_ALL = '모든 지역', AREA_NONE = '지역 미정';")
R("function areaOf(lat, lng) { return ctyOf(lat, lng); }", "function areaOf(lat, lng) { return areaOfK(lat, lng); }")
R("function routeArea(r) { return r.country || (r.pts && r.pts.length ? ctyOf(+r.pts[0][0], +r.pts[0][1]) : '나라 미정'); }",
  "function routeArea(r) { return r.pts && r.pts.length ? areaOfK(+r.pts[0][0], +r.pts[0][1]) : AREA_NONE; }")
m = re.search(r'<label for="rCty" title="[^"]*">🌍 국가</label>', s); assert m, 'rCty label'
s = s[:m.start()] + '<label for="rCty" title="고른 지자체(시도_시군구) 안의 선·📷·영상 점만 지도에 보이고, 지도는 그 지역에 맞춰 크게 보입니다 (레이어 파일은 그대로)">🏙 지역</label>' + s[m.end():]

# 🎵 음악여행: 보기 글을 국내 노래로
R("(예: 몰다우 · 블타바 강)", "(예: 가고파 · 마산 앞바다)")
R("(예: 스메타나 · 여러 명이면", "(예: 김동진 · 여러 명이면")

# ---------- 5. 카카오 전용 함수로 바꾸기 ----------
for fn in ['memoLabel', 'pxToLL', 'step', 'doSearch', 'capGroupNow']:
    remove_fn(fn)
kover = open(os.path.join(HERE, 'kover.js'), encoding='utf-8').read()
kshim = open(os.path.join(HERE, 'kshim.js'), encoding='utf-8').read()
i = s.rindex('</script>')
s = s[:i] + kover + '\n' + s[i:]
R('<script>', '<script>\n' + kshim + '\n</script>\n<script>')

# ---------- 6. 글자: 스트리트뷰 → 로드뷰, 구글 → 카카오 ----------
s = s.replace('구글스트리트뷰서광풍앱', '카카오뷰서광풍앱')
s = s.replace('나만의 스트리트뷰에서 열기', '카카오뷰서광풍앱에서 열기')
s = s.replace('구글 지도에서 이 장면 열기', '카카오맵 로드뷰에서 이 장면 열기').replace('구글 지도에서 열기', '카카오맵에서 열기').replace('구글 지도에서', '카카오맵에서')
s = s.replace('스트리트뷰', '로드뷰')
s = s.replace('구글 지도', '카카오 지도')
s = s.replace("encodeURIComponent('나만의 로드뷰.html')", "encodeURIComponent('카카오뷰서광풍앱.html')")
s = s.replace('나만의 로드뷰.html', '카카오뷰서광풍앱.html').replace('나만의 로드뷰', '카카오뷰서광풍앱')
open(out_path, 'w', encoding='utf-8').write(s)
print('OK', out_path, len(s))
