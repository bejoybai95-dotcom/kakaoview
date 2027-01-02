
// =====================================================================
// 카카오뷰서광풍앱 전용 (구글 앱 코드 뒤에 붙음 — 같은 이름 함수는 이것이 씀)
// =====================================================================
// 캡처 폴더·앨범은 시·도별: 캡처화면\서울\…, 캡처화면\서울_앨범(레이어).html
function capGroupNow(lat, lng) {
  const loc = pano && pano.getLocation && pano.getLocation();
  return fsSafe((loc && loc.sido) || '시도 미정');
}
const sidoFromAddr = a => { const parts = String(a || '').split(',').map(x => x.trim()).filter(x => x && x !== '대한민국'); return parts.length ? parts[0].split(/\s+/)[0] : ''; };
function capGroupOfK(sh) { return fsSafe(sh.grp || sidoFromAddr(sh.addr) || '시도 미정'); }
// 지도 위 HTML 이름표(📷 오른쪽 메모)
function memoLabel(lat, lng, text, onClick, note, cls, bm) {   // bm = 🗓 좋은 달 글 (이름이 길어도 잘리지 않게 따로)
  const el = document.createElement('div'); el.className = 'shotMemo kmemo' + (cls ? ' ' + cls : ''); el.textContent = text; el.title = text + (bm ? ' · 좋은 달 ' + bm : '');
  if (bm) { el.classList.add('bm'); el.textContent = ''; const a = document.createElement('span'), b = document.createElement('i'); a.textContent = text; b.textContent = bm; el.append(a, b); }
  el.addEventListener('click', e => { e.stopPropagation(); onClick(); }); el.addEventListener('mousedown', e => e.stopPropagation());
  const ov = new kakao.maps.CustomOverlay({ content: el, position: new kakao.maps.LatLng(lat, lng), xAnchor: 0, yAnchor: 0.5, zIndex: 41, clickable: true });
  ov.setMap(map && map._k);
  return { setMap: m => ov.setMap(m && m._k ? m._k : null), getMap: () => ov.getMap() };
}
// 지도 화면 좌표 → 위도·경도 (카카오 지도 좌표계로 정확히)
function pxToLL(x, y) { const ll = map && map._ptToLL(x, y); return ll ? [ll.lat(), ll.lng()] : null; }

// ---------- 자동 전진 (카카오 로드뷰는 '다음 칸 목록'이 없어서, 앞쪽 몇 지점의 가장 가까운 로드뷰로) ----------
//   10m → 18m → 30m 앞, 각 거리에서 정면·좌우 20°·40°. 정면이 가본 길이면 15m 앞 좌우 60°·90°(옆길)에서 안 가본 길을 찾음
let kStepping = false, kAfterStep = null;
async function step() {
  if (rf) { routeStep(); return; }
  if (!pano || pano.getStatus() !== 'OK' || kStepping || (typeof gapBusy !== 'undefined' && gapBusy)) return;
  kStepping = true;
  try {
    const pos = pano.getPosition(); if (!pos) return;
    const cur = pano.getPano(), h = pano.getPov().heading, lat = pos.lat(), lng = pos.lng();
    const ring = async (d, offs) => (await Promise.all(offs.map(async o => {
      const t = offset(lat, lng, h + o, d);
      const id = await KSHIM.nearest(t.lat, t.lng, Math.max(6, Math.round(d * 0.6)));
      return { o, t, id: id != null ? String(id) : null };
    }))).filter(c => c.id && c.id !== cur && c.id !== lastPanoId);
    let cands = [];
    for (const d of [10, 18, 30]) { cands = await ring(d, [0, -20, 20, -40, 40]); if (cands.length) break; }
    const isVisited = c => !!findVisited(c.t.lat, c.t.lng, false, 7);
    if (!cands.length || isVisited(cands.sort((a, b) => Math.abs(a.o) - Math.abs(b.o))[0])) cands = cands.concat(await ring(15, [-90, -60, 60, 90]));
    const seen = new Map();
    for (const c of cands.sort((a, b) => Math.abs(a.o) - Math.abs(b.o))) if (!seen.has(c.id)) seen.set(c.id, c);
    cands = [...seen.values()];
    if (!driveTimer && !rf) return;   // 찾는 동안 정지했으면 그만
    if (!cands.length) { setTimeout(() => skipGap(pos, h), 0); return; }   // 로드뷰가 끊긴 곳: 앞쪽(최대 1km) 가장 가까운 로드뷰로 건너뛰어 계속
    let pick = cands[0];
    if (cands.length > 1 && isVisited(pick)) { const fresh = cands.find(c => !isVisited(c)); if (fresh) pick = fresh; }
    lastPanoId = cur;
    kAfterStep = { lat, lng };
    pano.setPano(pick.id, { lat: pick.t.lat, lng: pick.t.lng });
  } finally { kStepping = false; }
}
// 로드뷰 준비가 끝난 뒤 덧붙이는 것: 자동 전진 뒤 실제로 간 방향으로 시선 돌리기 · 자전거 길 · 주소가 늦게 오면 📍 표시 다시
window.__appInitHook = () => {
  pano.addListener('position_changed', () => {
    if (!kAfterStep) return;
    const p = pano.getPosition(); if (!p) return;
    const d = dist(kAfterStep.lat, kAfterStep.lng, p.lat(), p.lng());
    if (d > 2) turnTo(bearing(kAfterStep.lat, kAfterStep.lng, p.lat(), p.lng()));
    kAfterStep = null;
  });
  window.__kLocHook = () => { try { updHere(); } catch (e) {} };
  if ($('oBike')) {
    $('oBike').onchange = () => { kBike($('oBike').checked); lsSet('kvt_bike', $('oBike').checked ? '1' : '0'); };
    if (lsGet('kvt_bike') === '1') { $('oBike').checked = true; kBike(true); }
  }
  kBikeWatch();
};
// 🚲 자전거 길: 본 창에서 켜고 끄면 따로 띄운 지도 창도 같이 (같은 저장 칸 kvt_bike 를 봄)
let kBikeOn = false;
function kBike(on) {
  on = !!on; if (!map || !map._k || on === kBikeOn) return; kBikeOn = on;
  try { on ? map._k.addOverlayMapTypeId(kakao.maps.MapTypeId.BICYCLE) : map._k.removeOverlayMapTypeId(kakao.maps.MapTypeId.BICYCLE); } catch (e) {}
}
function kBikeWatch() {
  if (kBikeWatch.done) return; kBikeWatch.done = true;
  window.addEventListener('storage', e => { if (e.key !== 'kvt_bike') return; const on = e.newValue === '1'; kBike(on); if ($('oBike')) $('oBike').checked = on; });
}
window.__floatInitHook = () => { kBike(lsGet('kvt_bike') === '1'); kBikeWatch(); };

// ---------- 검색: 좌표는 바로, 장소·주소는 카카오 장소 검색 → 없으면 주소 검색 ----------
function showResults(list) {
  const box = $('searchRes'); box.innerHTML = '';
  list.slice(0, 10).forEach(r => {
    const d = document.createElement('div'); d.innerHTML = `<span>${esc(r.label)}</span><button class="sw" title="가고 싶은 곳으로 넣기">★</button>`;
    d.onclick = () => goTo(r.lat, r.lng, r.name);
    d.querySelector('.sw').onclick = e => { e.stopPropagation(); wantPlace(r.lat, r.lng, r.name); };
    box.appendChild(d);
  });
  box.style.display = 'block';
}
function doSearch() {
  const q = $('searchIn').value.trim(); if (!q || !map) return;
  const m = q.replace(/[\[\]()]/g, ' ').match(/^\s*(-?\d{1,3}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
  if (m) {
    let la = +m[1], lo = +m[2];
    if (Math.abs(la) > 90 && Math.abs(lo) <= 90) [la, lo] = [lo, la];
    if (Math.abs(la) <= 90 && Math.abs(lo) <= 180) { goTo(la, lo, `${la.toFixed(6)}, ${lo.toFixed(6)}`); return; }
  }
  const dm = typeof parseDMS === 'function' && parseDMS(q); if (dm) { goTo(dm[0], dm[1], `${dm[0].toFixed(6)}, ${dm[1].toFixed(6)}`); return; }   // 도·분·초 좌표
  const S = kakao.maps.services, places = new S.Places();
  places.keywordSearch(q, (res, status) => {
    if (status === S.Status.OK && res.length) {
      res.forEach(bmNote);
      const list = res.map(r => ({ lat: +r.y, lng: +r.x, name: r.place_name, label: `${r.place_name} · ${r.road_address_name || r.address_name}` }));
      if (list.length === 1) goTo(list[0].lat, list[0].lng, list[0].name); else showResults(list);
      return;
    }
    KSHIM.GEO.addressSearch(q, (r2, st2) => {
      if (st2 === S.Status.OK && r2.length) {
        const list = r2.map(r => ({ lat: +r.y, lng: +r.x, name: r.address_name, label: r.address_name }));
        if (list.length === 1) goTo(list[0].lat, list[0].lng, list[0].name); else showResults(list);
      } else toast('검색 결과가 없습니다');
    });
  }, { size: 10 });
}
$('searchGo').onclick = doSearch;

// ---------- 🗺 경계 GPX 겹쳐 보기: trk마다 따로(닫힌 선은 면으로) 그리고 이름표를 붙임. 원래 노선은 건드리지 않음 ----------
let bndItems = [], bndOv = null;
const KLL = (lat, lng) => new kakao.maps.LatLng(lat, lng);
function bndFit(list) { const b = new google.maps.LatLngBounds(); list.forEach(p => b.extend({ lat: p[0], lng: p[1] })); if (!b.isEmpty()) { $('oFollow').checked = false; map.fitBounds(b, 40); } }
function clearBnd() {
  bndItems.forEach(it => { it.shapes.forEach(g => g.setMap(null)); if (it.label) it.label.setMap(null); });
  bndItems = []; const sel = $('bndSel'); sel.innerHTML = '<option value="">공원으로 이동…</option>'; sel.style.display = 'none';
  if (bndOv) bndOv.setMap(null);
}
function bndInfo(it, pos) {
  if (!bndOv) bndOv = new kakao.maps.CustomOverlay({ clickable: true, xAnchor: 0.5, yAnchor: 1.15, zIndex: 100 });
  const box = document.createElement('div');
  box.style.cssText = 'background:#fff;border:1px solid #888;border-radius:8px;padding:8px 10px;font-size:13px;line-height:1.45;max-width:280px;box-shadow:0 2px 6px rgba(0,0,0,.3)';
  const b = document.createElement('b'); b.textContent = it.name; box.appendChild(b);
  if (it.desc) it.desc.split(' / ').forEach(t => { const d = document.createElement('div'); d.textContent = t; box.appendChild(d); });
  const x = document.createElement('div'); x.textContent = '✕ 닫기'; x.style.cssText = 'margin-top:4px;color:#1a73e8;cursor:pointer;text-align:right';
  x.onclick = () => bndOv.setMap(null); box.appendChild(x);
  bndOv.setContent(box); bndOv.setPosition(pos); bndOv.setMap(map._k);
}
$('bBndIn').onclick = () => $('bndIn').click();
$('bBndClr').onclick = () => { clearBnd(); toast('경계를 지웠습니다'); };
$('oBndLbl').onchange = () => bndItems.forEach(it => it.label && it.label.setMap($('oBndLbl').checked ? map._k : null));
$('bndSel').onchange = ev => { const it = bndItems[+ev.target.value]; if (!it) return; bndFit(it.pts); bndInfo(it, it.at); };
$('bndIn').onchange = async ev => {
  const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
  try {
    const doc = new DOMParser().parseFromString(await f.text(), 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('GPX 형식이 아닙니다');
    const own = (el, tag) => { const c = [...el.children].find(x => x.localName === tag); return c ? c.textContent.trim() : ''; };
    const wpts = {}; [...doc.getElementsByTagName('wpt')].forEach(w => { const n = own(w, 'name'); if (n) wpts[n] = [+w.getAttribute('lat'), +w.getAttribute('lon')]; });
    const groups = [...doc.getElementsByTagName('trk')].map(t => ({ el: t, segs: [...t.getElementsByTagName('trkseg')].map(sg => [...sg.getElementsByTagName('trkpt')]) }))
      .concat([...doc.getElementsByTagName('rte')].map(t => ({ el: t, segs: [[...t.getElementsByTagName('rtept')]] })));
    clearBnd();
    const colors = ['#e8590c', '#2b8a3e', '#1971c2', '#c2255c', '#5f3dc4', '#0b7285', '#e67700'];
    groups.forEach((g, gi) => {
      const name = own(g.el, 'name') || `${f.name.replace(/\.gpx$/i, '')} ${gi + 1}`, desc = own(g.el, 'desc');
      const col = colors[gi % colors.length], shapes = [], pts = [];
      g.segs.forEach(sg => {
        const a = sg.map(n => [+n.getAttribute('lat'), +n.getAttribute('lon')]).filter(p => isFinite(p[0]) && isFinite(p[1]));
        if (a.length < 2) return; pts.push(...a);
        const path = a.map(p => KLL(p[0], p[1]));
        const closed = a.length > 3 && dist(a[0][0], a[0][1], a[a.length - 1][0], a[a.length - 1][1]) < 1;
        const shp = closed ? new kakao.maps.Polygon({ map: map._k, path, strokeColor: col, strokeWeight: 3, strokeOpacity: 0.95, fillColor: col, fillOpacity: 0.18, zIndex: 15 })
                           : new kakao.maps.Polyline({ map: map._k, path, strokeColor: col, strokeWeight: 4, strokeOpacity: 0.95, zIndex: 15 });
        shapes.push(shp);
      });
      if (!pts.length) return;
      let at = wpts[name];
      if (!at) { const la = pts.reduce((s2, p) => s2 + p[0], 0) / pts.length, lo = pts.reduce((s2, p) => s2 + p[1], 0) / pts.length; at = [la, lo]; }
      const it = { name, desc, shapes, pts, at: KLL(at[0], at[1]) };
      const lb = document.createElement('div'); lb.textContent = name;
      lb.style.cssText = `background:rgba(255,255,255,.88);border:1px solid ${col};color:#222;border-radius:4px;padding:1px 5px;font-size:12px;font-weight:600;white-space:nowrap;cursor:pointer`;
      lb.onclick = () => bndInfo(it, it.at);
      it.label = new kakao.maps.CustomOverlay({ map: $('oBndLbl').checked ? map._k : null, content: lb, position: it.at, xAnchor: 0.5, yAnchor: 0.5, zIndex: 16, clickable: true });
      shapes.forEach(shp => kakao.maps.event.addListener(shp, 'click', e => bndInfo(it, e.latLng)));
      bndItems.push(it);
    });
    if (!bndItems.length) throw new Error('노선(좌표)이 들어 있지 않습니다');
    const sel = $('bndSel'); bndItems.forEach((it, i) => { const o = document.createElement('option'); o.value = i; o.textContent = it.name; sel.appendChild(o); });
    sel.style.display = '';
    bndFit(bndItems.flatMap(it => [it.pts[0], it.pts[it.pts.length - 1]]));
    $('routeBox').open = true;
    toast(`🗺 경계 ${bndItems.length}개를 겹쳐 그렸습니다 (경계·이름표를 누르면 설명)`);
  } catch (err) { alert('경계 GPX를 읽지 못했습니다: ' + err.message); }
};
// ---------- 🏙 지역(지자체) 보기: 좌표 → '대전광역시_대덕구' (카카오 행정구역, 약 500m 칸마다 한 번 묻고 기억) ----------
const RGN_KEY = 'kvt_rgn', RGN_STEP = 0.005;
let rgnCache = (() => { try { return JSON.parse(localStorage.getItem(RGN_KEY) || '{}') || {}; } catch (e) { return {}; } })();
const rgnQ = [], rgnWait = new Set(); let rgnBusy = 0, rgnRedrawT = null, rgnSaveT = null;
const rgnKey = (lat, lng) => (Math.round(lat / RGN_STEP) * RGN_STEP).toFixed(3) + ',' + (Math.round(lng / RGN_STEP) * RGN_STEP).toFixed(3);
function rgnName(r1, r2) {
  r1 = String(r1 || '').trim(); r2 = String(r2 || '').trim();
  if (!r1) return '';
  return r2 ? `${r1}_${r2.replace(/\s+/g, ' ')}` : r1;   // 세종특별자치시처럼 시군구가 없으면 시도만
}
function rgnPump() {
  const S = window.kakao && kakao.maps && kakao.maps.services;
  if (!S) return;
  const geo = rgnPump.g || (rgnPump.g = new S.Geocoder());
  while (rgnBusy < 4 && rgnQ.length) {
    const k = rgnQ.shift(), [la, lo] = k.split(',').map(Number); rgnBusy++;
    let done = false;
    const fin = name => {
      if (done) return; done = true; rgnBusy--; rgnWait.delete(k);
      if (name !== null) { rgnCache[k] = name; clearTimeout(rgnSaveT); rgnSaveT = setTimeout(() => { try { localStorage.setItem(RGN_KEY, JSON.stringify(rgnCache)); } catch (e) {} }, 800); }
      rgnDirty = true; clearTimeout(rgnRedrawT); rgnRedrawT = setTimeout(rgnRedraw, 600);
      rgnPump();
    };
    try {
      geo.coord2RegionCode(lo, la, (res, st) => {
        if (st === S.Status.ZERO_RESULT) return fin('');   // 바다·나라 밖
        if (st !== S.Status.OK || !res || !res.length) return fin(null);
        const b = res.find(x => x.region_type === 'B') || res[0];
        fin(rgnName(b.region_1depth_name, b.region_2depth_name));
      });
    } catch (e) { fin(null); }
    setTimeout(() => fin(null), 6000);
  }
}
let rgnDirty = false;
function rgnRedraw() {   // 지역 이름을 새로 알면: 지역 목록만 다시 (카드가 닫히지 않게 점은 지역을 고른 때만 다시 그림)
  if (!rgnDirty) return; rgnDirty = false;
  if (document.activeElement && document.activeElement.id === 'rCty') { rgnRedrawT = setTimeout(() => { rgnDirty = true; rgnRedraw(); }, 1500); return; }
  try { renderRoutes(); if (ctyF()) rebuildShotMarkers(); } catch (e) {}
}
function areaOfK(lat, lng) {
  if (!isFinite(lat) || !isFinite(lng)) return AREA_NONE;
  const k = rgnKey(+lat, +lng), v = rgnCache[k];
  if (v !== undefined) return v || AREA_NONE;
  if (!rgnWait.has(k)) { rgnWait.add(k); rgnQ.push(k); setTimeout(rgnPump, 0); }
  return '지역 확인 중';
}
