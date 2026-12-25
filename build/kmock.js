// 시험용 가짜 카카오 지도 SDK (진짜 dapi.kakao.com/v2/maps/sdk.js 대신)
(function () {
  const listeners = new WeakMap();
  const on = (t, n, f) => { let m = listeners.get(t); if (!m) listeners.set(t, m = {}); (m[n] = m[n] || []).push(f); };
  const fire = (t, n, a) => { const m = listeners.get(t); ((m && m[n]) || []).slice().forEach(f => f(a)); };
  class LatLng { constructor(a, o) { this.a = +a; this.o = +o; } getLat() { return this.a; } getLng() { return this.o; } }
  class LatLngBounds { constructor(sw, ne) { this.sw = sw; this.ne = ne; } getSouthWest() { return this.sw; } getNorthEast() { return this.ne; } }
  class Point { constructor(x, y) { this.x = x; this.y = y; } }
  const mpp = l => 0.25 * Math.pow(2, l - 1);   // 레벨당 1px 의 m
  class Map {
    constructor(div, o) { this.div = div; this.c = o.center; this.l = o.level || 3; this.ov = []; this.drag = true; window.__kmap = this; div.style.position = div.style.position || 'relative'; div.style.overflow = 'hidden'; }
    getLevel() { return this.l; } setLevel(l) { this.l = l; fire(this, 'zoom_changed'); this._re(); }
    getCenter() { return this.c; } setCenter(c) { this.c = c; fire(this, 'center_changed'); this._re(); } panTo(c) { this.setCenter(c); } panBy() {}
    _sz() { return [this.div.clientWidth || 600, this.div.clientHeight || 400]; }
    _d() { const m = mpp(this.l); return [m / 110540, m / (111320 * Math.cos(this.c.getLat() * Math.PI / 180))]; }
    getBounds() { const [W, H] = this._sz(), [dy, dx] = this._d(); return new LatLngBounds(new LatLng(this.c.getLat() - dy * H / 2, this.c.getLng() - dx * W / 2), new LatLng(this.c.getLat() + dy * H / 2, this.c.getLng() + dx * W / 2)); }
    setBounds(b) { this.c = new LatLng((b.sw.getLat() + b.ne.getLat()) / 2, (b.sw.getLng() + b.ne.getLng()) / 2); window.__kfit = (window.__kfit || 0) + 1; this._re(); }
    relayout() {} addControl() {} addOverlayMapTypeId(t) { (this.ot = this.ot || new Set()).add(t); } removeOverlayMapTypeId(t) { this.ot && this.ot.delete(t); }
    setDraggable(v) { this.drag = v; } setZoomable() {}
    getProjection() { const self = this; return {
      coordsFromContainerPoint(p) { const [W, H] = self._sz(), [dy, dx] = self._d(); return new LatLng(self.c.getLat() - (p.y - H / 2) * dy, self.c.getLng() + (p.x - W / 2) * dx); },
      containerPointFromCoords(ll) { const [W, H] = self._sz(), [dy, dx] = self._d(); return new Point(W / 2 + (ll.getLng() - self.c.getLng()) / dx, H / 2 - (ll.getLat() - self.c.getLat()) / dy); } }; }
    _re() { this.ov.forEach(o => o._place()); }
  }
  class Shape { constructor(o) { this.o = Object.assign({}, o); this.p = o.path || []; this.m = null; (window.__kshapes = window.__kshapes || []).push(this); if (o.map) this.setMap(o.map); }
    setPath(p) { this.p = p; } getPath() { return this.p; } setMap(m) { this.m = m; } getMap() { return this.m; } setOptions(o) { Object.assign(this.o, o); } setZIndex(z) { this.o.zIndex = z; } }
  class Polyline extends Shape {} class Polygon extends Shape {}
  class Circle extends Shape { setPosition() {} setRadius() {} }
  class CustomOverlay {
    constructor(o) { this.o = o || {}; this.c = this.o.content; this.pos = this.o.position; this.m = null; this.z = this.o.zIndex || 0; this.box = document.createElement('div'); this.box.style.cssText = 'position:absolute;'; if (this.o.map) this.setMap(this.o.map); }
    setContent(c) { this.c = c; if (this.m) { this.box.innerHTML = ''; if (typeof c === 'string') this.box.innerHTML = c; else this.box.appendChild(c); this._place(); } }
    getContent() { return this.c; }
    setPosition(p) { this.pos = p; this._place(); } getPosition() { return this.pos; } setZIndex(z) { this.z = z; this.box.style.zIndex = z; }
    setMap(m) {
      if (this.m) { this.m.ov = this.m.ov.filter(x => x !== this); this.box.remove(); }
      this.m = m || null;
      if (m) { m.ov.push(this); this.box.innerHTML = ''; if (typeof this.c === 'string') this.box.innerHTML = this.c; else if (this.c) this.box.appendChild(this.c); m.div.appendChild(this.box); this.box.style.zIndex = this.z; this._place(); }
    }
    getMap() { return this.m; }
    _place() { if (!this.m || !this.pos) return; const q = this.m.getProjection().containerPointFromCoords(this.pos); const w = this.box.offsetWidth, h = this.box.offsetHeight; this.box.style.left = (q.x - w * (this.o.xAnchor ?? 0.5)) + 'px'; this.box.style.top = (q.y - h * (this.o.yAnchor ?? 0.5)) + 'px'; }
  }
  // 로드뷰: 어디든 길이 있다고 보고 약 8m 격자마다 번호
  const pid = (la, lo) => Math.round(la * 14000) * 100000 + Math.round(lo * 11000) % 100000;
  const pPos = id => null;
  class Roadview {
    constructor(div) { this.div = div; this.vp = { pan: 0, tilt: 0, zoom: 0 }; this.id = null; this.pos = null; this.inited = false; window.__krv = this; }
    setPanoId(id, pos) { setTimeout(() => { this.id = id; this.pos = pos; fire(this, 'panoid_changed'); fire(this, 'position_changed'); if (!this.inited) { this.inited = true; fire(this, 'init'); } }, 5); }
    getPanoId() { return this.id; } getPosition() { return this.pos; }
    getViewpoint() { return Object.assign({}, this.vp); } setViewpoint(v) { this.vp = Object.assign({}, v); fire(this, 'viewpoint_changed'); }
    relayout() {}
  }
  class RoadviewClient { getNearestPanoId(ll, r, cb) { window.__knear = (window.__knear || 0) + 1; setTimeout(() => cb(window.__knoRoad ? null : pid(ll.getLat(), ll.getLng())), 1); } }
  const Status = { OK: 'OK', ZERO_RESULT: 'ZERO_RESULT', ERROR: 'ERROR' };
  class Geocoder {
    coord2Address(lng, lat, cb) { window.__kgeo = (window.__kgeo || 0) + 1; setTimeout(() => cb([{ address: { region_1depth_name: lat > 37 ? '서울' : '부산', region_2depth_name: lat > 37 ? '중구' : '해운대구', region_3depth_name: '테스트동' }, road_address: null }], Status.OK), 2); }
    coord2RegionCode(lng, lat, cb) { window.__krg = (window.__krg || 0) + 1; setTimeout(() => cb(lat > 37 ? [{ region_type: 'H', region_1depth_name: '서울특별시', region_2depth_name: '중구' }, { region_type: 'B', region_1depth_name: '서울특별시', region_2depth_name: '중구' }] : lat > 36.3 ? [{ region_type: 'B', region_1depth_name: '대전광역시', region_2depth_name: '대덕구' }] : [{ region_type: 'B', region_1depth_name: '세종특별자치시', region_2depth_name: '' }], Status.OK), 3); }
    addressSearch(q, cb) { setTimeout(() => cb([{ x: '126.97', y: '37.56', address_name: '서울 중구 ' + q }], Status.OK), 2); }
  }
  class Places { keywordSearch(q, cb) { setTimeout(() => cb(q === '없음' ? [] : [{ x: '126.9780', y: '37.5665', place_name: q + ' 1', road_address_name: '서울 중구', address_name: '' }, { x: '129.16', y: '35.16', place_name: q + ' 2', road_address_name: '부산', address_name: '' }], q === '없음' ? Status.ZERO_RESULT : Status.OK), 2); } }
  window.kakao = { maps: {
    load(f) { setTimeout(f, 1); }, LatLng, LatLngBounds, Point, Map, Polyline, Polygon, Circle, CustomOverlay, Roadview, RoadviewClient,
    MapTypeControl: class {}, ZoomControl: class {}, ControlPosition: { TOPLEFT: 1, RIGHT: 2, BOTTOMRIGHT: 3 }, MapTypeId: { ROADVIEW: 'RV', BICYCLE: 'BI' },
    event: { addListener: on, trigger: fire, removeListener() {} },
    services: { Geocoder, Places, Status }
  } };
})();
