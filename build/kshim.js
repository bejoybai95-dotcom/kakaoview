// =====================================================================
// kshim.js — 카카오 지도·로드뷰 위에 구글 지도(google.maps)와 같은 모양의 함수들을 만들어 둠.
//   구글스트리트뷰서광풍앱의 코드를 거의 그대로 카카오뷰서광풍앱에서 돌리기 위한 연결층.
//   (지도 = kakao.maps.Map, 로드뷰 = kakao.maps.Roadview, 로드뷰 찾기 = RoadviewClient)
//   카카오 SDK가 다 불러와진 뒤(kakao.maps.load 콜백 안)에 KSHIM_INSTALL()을 부르면 window.google.maps 가 생김.
// =====================================================================
function KSHIM_INSTALL() {
  'use strict';
  const K = kakao.maps;
  const num = v => (typeof v === 'function' ? v() : +v);
  // ---------- 좌표 ----------
  class LatLng {
    constructor(a, b) {
      if (a && typeof a === 'object') { b = typeof a.lng === 'function' ? a.lng() : (a.getLng ? a.getLng() : a.lng); a = typeof a.lat === 'function' ? a.lat() : (a.getLat ? a.getLat() : a.lat); }
      this._a = +a; this._o = +b;
    }
    lat() { return this._a; } lng() { return this._o; }
    equals(o) { return !!o && Math.abs(num(o.lat) - this._a) < 1e-10 && Math.abs(num(o.lng) - this._o) < 1e-10; }
    toJSON() { return { lat: this._a, lng: this._o }; } toString() { return `(${this._a}, ${this._o})`; }
  }
  const norm = p => (p instanceof LatLng ? p : new LatLng(p));
  const toK = p => { p = norm(p); return new K.LatLng(p.lat(), p.lng()); };
  const fromK = k => (k ? new LatLng(k.getLat(), k.getLng()) : null);
  class LatLngBounds {
    constructor(a, b) { this._s = Infinity; this._w = Infinity; this._n = -Infinity; this._e = -Infinity; if (a) this.extend(a); if (b) this.extend(b); }
    extend(p) { p = norm(p); this._s = Math.min(this._s, p.lat()); this._n = Math.max(this._n, p.lat()); this._w = Math.min(this._w, p.lng()); this._e = Math.max(this._e, p.lng()); return this; }
    union(b) { if (b && !b.isEmpty()) { this.extend(b.getSouthWest()); this.extend(b.getNorthEast()); } return this; }
    isEmpty() { return !(this._s <= this._n); }
    getSouthWest() { return new LatLng(this._s, this._w); } getNorthEast() { return new LatLng(this._n, this._e); }
    getCenter() { return new LatLng((this._s + this._n) / 2, (this._w + this._e) / 2); }
    contains(p) { p = norm(p); return p.lat() >= this._s && p.lat() <= this._n && p.lng() >= this._w && p.lng() <= this._e; }
    toJSON() { return { south: this._s, west: this._w, north: this._n, east: this._e }; }
  }
  class Size { constructor(w, h) { this.width = w; this.height = h; } }
  class Point { constructor(x, y) { this.x = x; this.y = y; } }
  // ---------- 이벤트 ----------
  class Ev {
    addListener(n, f) {
      const ev = this._ev || (this._ev = {}); (ev[n] = ev[n] || []).push(f);
      if (this._hook) this._hook(n);
      return { remove: () => { ev[n] = (ev[n] || []).filter(x => x !== f); } };
    }
    _fire(n, ...a) { ((this._ev && this._ev[n]) || []).slice().forEach(f => { try { f.apply(this, a); } catch (e) { console.error(e); } }); }
    _has(n) { return !!(this._ev && this._ev[n] && this._ev[n].length); }
  }
  let shapeClkAt = 0, hoverShape = null;   // hoverShape: 마우스가 올라간 선 (카카오 선은 오른쪽 클릭을 따로 못 받아서 지도 오른쪽 클릭으로 대신)   // 선·도형을 누르면 카카오는 지도 클릭도 같이 보냄 → 그 지도 클릭은 버림 (구글처럼)
  const mouseEv = me => ({ latLng: me && me.latLng ? fromK(me.latLng) : null, domEvent: null, stop() {} });
  // ---------- 점 목록 (MVCArray) ----------
  class MVCArray extends Ev {
    constructor(a) { super(); this._a = (a || []).map(norm); this._on = null; }
    getArray() { return this._a; } getAt(i) { return this._a[i]; } getLength() { return this._a.length; }
    forEach(f) { this._a.forEach(f); }
    push(x) { this._a.push(norm(x)); this._ch(); this._fire('insert_at', this._a.length - 1); return this._a.length; }
    pop() { const x = this._a.pop(); this._ch(); this._fire('remove_at', this._a.length, x); return x; }
    insertAt(i, x) { this._a.splice(i, 0, norm(x)); this._ch(); this._fire('insert_at', i); }
    removeAt(i) { const x = this._a.splice(i, 1)[0]; this._ch(); this._fire('remove_at', i, x); return x; }
    setAt(i, x) { const o = this._a[i]; this._a[i] = norm(x); this._ch(); this._fire('set_at', i, o); }
    clear() { while (this._a.length) this.pop(); }
    _ch() { if (this._on) this._on(); }
  }
  const ctlArr = el => ({ _a: [], push(n) { this._a.push(n); el.appendChild(n); return this._a.length; }, getArray() { return this._a; }, getLength() { return this._a.length; },
    clear() { this._a.forEach(n => n.remove()); this._a = []; }, removeAt(i) { const n = this._a.splice(i, 1)[0]; if (n) n.remove(); return n; }, forEach(f) { this._a.forEach(f); } });
  const CP = { TOP_LEFT: 1, TOP_CENTER: 2, TOP: 2, TOP_RIGHT: 3, LEFT_CENTER: 4, LEFT_TOP: 5, LEFT: 5, LEFT_BOTTOM: 6, RIGHT_TOP: 7, RIGHT: 7, RIGHT_CENTER: 8, RIGHT_BOTTOM: 9, BOTTOM_LEFT: 10, BOTTOM_CENTER: 11, BOTTOM: 11, BOTTOM_RIGHT: 12,
    BLOCK_START_INLINE_START: 1, BLOCK_START_INLINE_CENTER: 2, BLOCK_START_INLINE_END: 3, INLINE_START_BLOCK_START: 5, INLINE_START_BLOCK_END: 6, INLINE_END_BLOCK_START: 7, INLINE_END_BLOCK_END: 9, BLOCK_END_INLINE_START: 10, BLOCK_END_INLINE_CENTER: 11, BLOCK_END_INLINE_END: 12 };
  const CPOS = { 1: 'left:0;top:0', 2: 'left:50%;top:0;transform:translateX(-50%)', 3: 'right:0;top:0', 4: 'left:0;top:50%;transform:translateY(-50%)', 5: 'left:0;top:0', 6: 'left:0;bottom:0', 7: 'right:0;top:0',
    8: 'right:0;top:50%;transform:translateY(-50%)', 9: 'right:0;bottom:0', 10: 'left:0;bottom:0', 11: 'left:50%;bottom:0;transform:translateX(-50%)', 12: 'right:0;bottom:0' };
  function makeControls(host, zBase) {
    const out = {}, made = {};
    Object.keys(CPOS).forEach(k => {
      const d = document.createElement('div'); d.className = 'kctl kctl' + k;
      d.style.cssText = `position:absolute;${CPOS[k]};z-index:${zBase + (k == 2 ? 3 : 0)};display:flex;flex-direction:${[2, 11].includes(+k) ? 'column' : 'column'};align-items:${[3, 7, 8, 9, 12].includes(+k) ? 'flex-end' : [2, 11].includes(+k) ? 'center' : 'flex-start'};pointer-events:none`;
      ['mousedown', 'pointerdown', 'touchstart', 'click', 'dblclick', 'wheel', 'contextmenu'].forEach(n => d.addEventListener(n, e => { if (e.target !== d) e.stopPropagation(); }));   // 버튼을 눌러도 지도·로드뷰가 같이 움직이지 않게
      host.appendChild(d); made[k] = ctlArr(d);
    });
    Object.keys(CP).forEach(n => { out[CP[n]] = made[CP[n]]; });
    return out;
  }
  // ---------- 지도 ----------
  const z2l = z => Math.max(1, Math.min(14, Math.round(20 - (z == null ? 17 : z))));
  const l2z = l => 20 - l;
  class GMap extends Ev {
    constructor(div, o = {}) {
      super();
      this._div = div; this._drag = true;
      this._k = new K.Map(div, { center: toK(o.center || { lat: 37.566535, lng: 126.977969 }), level: z2l(o.zoom) });
      if (o.mapTypeControl !== false) this._k.addControl(new K.MapTypeControl(), K.ControlPosition.TOPLEFT);
      this._k.addControl(new K.ZoomControl(), K.ControlPosition.RIGHT);
      this.controls = makeControls(div, 10);
      if (o.fullscreenControl) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'mapBtn kfs'; b.textContent = '⛶'; b.title = '지도 전체화면 / 원래대로';
        b.style.cssText = 'pointer-events:auto;margin:10px 10px 0 0';
        b.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : div.requestFullscreen({ navigationUI: 'hide' })).catch(() => {});
        this.controls[CP.TOP_RIGHT].push(b);
      }
      if (window.ResizeObserver) new ResizeObserver(() => { const c = this._k.getCenter(); this._k.relayout(); this._k.setCenter(c); }).observe(div);
      this.setOptions(o);
    }
    _hook(n) {
      if ((this._hk || (this._hk = {}))[n]) return; this._hk[n] = 1;
      const mouse = { click: 'click', rightclick: 'rightclick', dblclick: 'dblclick', mousemove: 'mousemove' };
      const plain = { zoom_changed: 'zoom_changed', idle: 'idle', dragstart: 'dragstart', drag: 'drag', dragend: 'dragend', center_changed: 'center_changed', bounds_changed: 'bounds_changed', tilesloaded: 'tilesloaded' };
      if (n === 'click' || n === 'rightclick') K.event.addListener(this._k, mouse[n], me => { const ev = mouseEv(me), t0 = Date.now(); setTimeout(() => { if (n === 'rightclick' && hoverShape && hoverShape._map && hoverShape._has('rightclick')) { hoverShape._fire('rightclick', ev); return; } if (shapeClkAt >= t0 - 150) return; this._fire(n, ev); }, 0); });
      else if (mouse[n]) K.event.addListener(this._k, mouse[n], me => this._fire(n, mouseEv(me)));
      else if (plain[n]) K.event.addListener(this._k, plain[n], () => this._fire(n));
    }
    getDiv() { return this._div; }
    getZoom() { return l2z(this._k.getLevel()); } setZoom(z) { this._k.setLevel(z2l(z)); }
    getCenter() { return fromK(this._k.getCenter()); } setCenter(c) { this._k.setCenter(toK(c)); } panTo(c) { this._k.panTo(toK(c)); }
    panBy(x, y) { this._k.panBy(x, y); }
    getBounds() { const b = this._k.getBounds(); return b ? new LatLngBounds(fromK(b.getSouthWest()), fromK(b.getNorthEast())) : null; }
    fitBounds(b, pad) {
      if (!b || b.isEmpty()) return;
      const p = typeof pad === 'number' ? pad : (pad && (pad.top || pad.left)) || 20;
      this._k.setBounds(new K.LatLngBounds(toK(b.getSouthWest()), toK(b.getNorthEast())), p, p, p, p);
    }
    setOptions(o) {
      if (!o) return;
      if ('draggableCursor' in o) this._div.classList.toggle('kcross', o.draggableCursor === 'crosshair');
      if ('draggable' in o) { this._drag = !!o.draggable; this._k.setDraggable(this._drag); }
      if ('gestureHandling' in o) { const on = o.gestureHandling !== 'none'; this._drag = on; this._k.setDraggable(on); this._k.setZoomable(on); }
      if ('center' in o && o.center) this.setCenter(o.center);
      if ('zoom' in o && o.zoom != null) this.setZoom(o.zoom);
    }
    setStreetView() {} getStreetView() { return null; }
    relayout() { this._k.relayout(); }
    _ptToLL(x, y) { try { return fromK(this._k.getProjection().coordsFromContainerPoint(new K.Point(x, y))); } catch (e) { return null; } }
    _llToPt(p) { try { const q = this._k.getProjection().containerPointFromCoords(toK(p)); return { x: q.x, y: q.y }; } catch (e) { return null; } }
    getProjection() { return { fromLatLngToContainerPixel: p => this._llToPt(p), fromContainerPixelToLatLng: q => this._ptToLL(q.x, q.y) }; }
  }
  const kmapOf = m => (m && m._k instanceof K.Map ? m._k : null);
  // ---------- 선 · 도형 (+ 편집 점) ----------
  class Shape extends Ev {
    constructor(o, poly) {
      super();
      this._poly = poly; this._map = null;
      this._o = { strokeColor: '#1a73e8', strokeOpacity: 1, strokeWeight: 3, zIndex: 0, fillColor: '#1a73e8', fillOpacity: 0.3, editable: false, visible: true, clickable: true };
      this._k = poly ? new K.Polygon({ path: [] }) : new K.Polyline({ path: [] });
      this._bindPath(new MVCArray());
      this.setOptions(o || {});
    }
    _bindPath(p) { this._path = p; p._on = () => this._sched(); this._sched(); }
    getPath() { return this._path; }
    getPaths() { const a = new MVCArray(); a._a = [this._path]; return a; }
    setPath(p) { this._bindPath(p instanceof MVCArray ? p : new MVCArray(p || [])); }
    setPaths(p) { this.setPath(Array.isArray(p) && Array.isArray(p[0]) ? p[0] : p); }
    setOptions(o) {
      if ('path' in o || 'paths' in o) this.setPath('path' in o ? o.path : (Array.isArray(o.paths) && Array.isArray(o.paths[0]) ? o.paths[0] : o.paths));
      ['strokeColor', 'strokeOpacity', 'strokeWeight', 'zIndex', 'fillColor', 'fillOpacity', 'editable', 'visible', 'clickable'].forEach(k => { if (k in o && o[k] != null) this._o[k] = o[k]; });
      const ko = { strokeColor: this._o.strokeColor, strokeOpacity: this._o.strokeOpacity, strokeWeight: this._o.strokeWeight, zIndex: this._o.zIndex || 0 };
      if (this._poly) { ko.fillColor = this._o.fillColor; ko.fillOpacity = this._o.fillOpacity; }
      this._k.setOptions(ko); if (this._k.setZIndex) this._k.setZIndex(this._o.zIndex || 0);
      if ('map' in o) this.setMap(o.map); else this._edit();
    }
    get(k) { return this._o[k]; }
    setMap(m) { if (!m && this._map && this._map.getDiv && (hoverShape === this || this._hk)) this._map.getDiv().classList.remove('kptr'); if (!m && hoverShape === this) hoverShape = null; this._map = m || null; this._k.setMap(this._o.visible !== false ? kmapOf(m) : null); this._edit(); }
    getMap() { return this._map; }
    setVisible(v) { this._o.visible = v; this._k.setMap(v ? kmapOf(this._map) : null); this._edit(); } getVisible() { return this._o.visible !== false; }
    setEditable(v) { this._o.editable = !!v; this._edit(); } getEditable() { return !!this._o.editable; }
    _sched() { if (this._q) return; this._q = true; queueMicrotask(() => { this._q = false; this._k.setPath(this._path._a.map(toK)); this._edit(); }); }
    _hook(n) {
      if ((this._hk || (this._hk = {}))[n]) return; this._hk[n] = 1;
      const kn = { click: 'click', mouseover: 'mouseover', mouseout: 'mouseout', mousemove: 'mousemove', mousedown: 'mousedown' }[n];
      if (kn) K.event.addListener(this._k, kn, me => { if (n === 'click') shapeClkAt = Date.now(); this._fire(n, mouseEv(me)); });
      if (n === 'rightclick') { K.event.addListener(this._k, 'mouseover', () => { hoverShape = this; }); K.event.addListener(this._k, 'mouseout', () => { if (hoverShape === this) hoverShape = null; }); }
      if (n === 'click') {   // 누를 수 있는 선 위에 마우스를 올리면 손가락 모양 (구글 지도처럼)
        const div = () => this._map && this._map.getDiv && this._map.getDiv();
        K.event.addListener(this._k, 'mouseover', () => { const d = div(); if (d && this._o.clickable !== false) d.classList.add('kptr'); });
        K.event.addListener(this._k, 'mouseout', () => { const d = div(); if (d) d.classList.remove('kptr'); });
      }
    }
    // 편집 점: 꼭짓점(흰 동그라미) + 점 사이 가운데(흐린 작은 동그라미)
    _edit() {
      const want = this._o.editable && this._map && this._o.visible !== false && kmapOf(this._map);
      (this._hs || []).forEach(h => h.setMap(null)); this._hs = [];
      if (!want) return;
      const km = kmapOf(this._map), a = this._path._a, n = a.length;
      if (n > 2000) return;   // 너무 많으면 점은 안 그림
      const mk = (pos, cls, onDown) => {
        const el = document.createElement('div'); el.className = cls;
        el.addEventListener('pointerdown', onDown); el.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); });
        el.addEventListener('mousedown', e => e.stopPropagation()); el.addEventListener('click', e => e.stopPropagation());
        const ov = new K.CustomOverlay({ content: el, position: toK(pos), xAnchor: 0.5, yAnchor: 0.5, zIndex: (this._o.zIndex || 0) + 1000, clickable: true });
        ov.setMap(km); this._hs.push(ov); ov._el = el; return ov;
      };
      const segs = this._poly ? n : n - 1;
      for (let i = 0; i < segs && n > 1; i++) {
        const p = a[i], q = a[(i + 1) % n];
        const ov = mk(new LatLng((p.lat() + q.lat()) / 2, (p.lng() + q.lng()) / 2), 'kvh kvm', e => this._drag(e, 'm', i, ov));
      }
      a.forEach((p, i) => { const ov = mk(p, 'kvh', e => this._drag(e, 'v', i, ov)); ov._el.addEventListener('contextmenu', () => this._fire('rightclick', { vertex: i, latLng: this._path._a[i], stop() {} })); });
    }
    _drag(e, kind, i, ov) {
      if (e.button === 2) return;
      e.preventDefault(); e.stopPropagation();
      const map = this._map, km = kmapOf(map), r = map.getDiv().getBoundingClientRect(), sx = e.clientX, sy = e.clientY, el = e.currentTarget;
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
      km.setDraggable(false);
      let moved = false; const live = this._path._a.slice(); if (kind === 'm') live.splice(i + 1, 0, null);
      const at = ev => map._ptToLL(ev.clientX - r.left, ev.clientY - r.top);
      const mv = ev => {
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        moved = true; const ll = at(ev); if (!ll) return;
        live[kind === 'v' ? i : i + 1] = ll; this._k.setPath(live.map(toK)); ov.setPosition(toK(ll));
      };
      const up = ev => {
        el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
        try { el.releasePointerCapture(e.pointerId); } catch (er) {}
        km.setDraggable(map._drag !== false);
        if (!moved) {
          if (kind === 'v') this._fire('click', { vertex: i, latLng: this._path._a[i], stop() {} });
          else { const a = this._path._a, p = a[i], q = a[(i + 1) % a.length]; this._path.insertAt(i + 1, new LatLng((p.lat() + q.lat()) / 2, (p.lng() + q.lng()) / 2)); }
          return;
        }
        const ll = at(ev); if (!ll) { this._sched(); return; }
        if (kind === 'v') this._path.setAt(i, ll); else this._path.insertAt(i + 1, ll);
      };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    }
  }
  class Polyline extends Shape { constructor(o) { super(o, false); } }
  class Polygon extends Shape { constructor(o) { super(o, true); } }
  class Circle extends Ev {
    constructor(o = {}) { super(); this._o = {}; this._k = new K.Circle({ center: toK(o.center || { lat: 0, lng: 0 }), radius: o.radius || 1 }); this.setOptions(o); }
    setOptions(o) {
      Object.assign(this._o, o);
      this._k.setOptions({ strokeColor: this._o.strokeColor || '#1a73e8', strokeOpacity: this._o.strokeOpacity ?? 1, strokeWeight: this._o.strokeWeight ?? 1, fillColor: this._o.fillColor || '#1a73e8', fillOpacity: this._o.fillOpacity ?? 0.3, zIndex: this._o.zIndex || 0 });
      if (o.center) this._k.setPosition(toK(o.center)); if (o.radius != null) this._k.setRadius(o.radius);
      if ('map' in o) this.setMap(o.map);
    }
    setCenter(c) { this._k.setPosition(toK(c)); } setRadius(r) { this._k.setRadius(r); }
    setMap(m) { this._map = m; this._k.setMap(kmapOf(m)); } getMap() { return this._map; }
  }
  // ---------- 표시(마커) ----------
  const SP = { CIRCLE: 0, FORWARD_CLOSED_ARROW: 1, FORWARD_OPEN_ARROW: 2, BACKWARD_CLOSED_ARROW: 3, BACKWARD_OPEN_ARROW: 4 };
  function symbolSvg(ic) {
    const sc = ic.scale || 1, sw = ic.strokeWeight ?? 1, fc = ic.fillColor || 'none', fo = ic.fillOpacity ?? (ic.fillColor ? 1 : 0), stc = ic.strokeColor || '#000', so = ic.strokeOpacity ?? 1;
    let d, box;
    if (ic.path === SP.CIRCLE) { const R = sc; box = R + sw + 1; return { w: box * 2, h: box * 2, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${box * 2}" height="${box * 2}"><circle cx="${box}" cy="${box}" r="${R}" fill="${fc}" fill-opacity="${fo}" stroke="${stc}" stroke-opacity="${so}" stroke-width="${sw}"/></svg>` }; }
    if (ic.path === SP.FORWARD_CLOSED_ARROW || ic.path === SP.FORWARD_OPEN_ARROW) d = 'M0,-2.5 L2,1.5 L0,0.5 L-2,1.5 Z';
    else if (ic.path === SP.BACKWARD_CLOSED_ARROW || ic.path === SP.BACKWARD_OPEN_ARROW) d = 'M0,2.5 L2,-1.5 L0,-0.5 L-2,-1.5 Z';
    else d = String(ic.path || '');
    box = Math.max(12, Math.round(sc * 4 + sw * 2 + 4));
    return { w: box * 2, h: box * 2, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${box * 2}" height="${box * 2}" viewBox="${-box} ${-box} ${box * 2} ${box * 2}"><g transform="rotate(${ic.rotation || 0}) scale(${sc})"><path d="${d}" fill="${fc}" fill-opacity="${fo}" stroke="${stc}" stroke-opacity="${so}" stroke-width="${sw / sc}" stroke-linejoin="round"/></g></svg>` };
  }
  const PIN = `<svg xmlns="http://www.w3.org/2000/svg" width="27" height="43" viewBox="0 0 27 43"><path d="M13.5 0C6 0 0 6 0 13.5 0 24 13.5 43 13.5 43S27 24 27 13.5C27 6 21 0 13.5 0z" fill="#ea4335" stroke="#a52714"/><circle cx="13.5" cy="13.5" r="5" fill="#a52714"/></svg>`;
  class Marker extends Ev {
    constructor(o = {}) {
      super();
      this._o = { clickable: true, visible: true }; this._map = null; this._pos = null;
      this._el = document.createElement('div'); this._el.className = 'kmk';
      this._ov = new K.CustomOverlay({ content: this._el, position: new K.LatLng(0, 0), xAnchor: 0.5, yAnchor: 0.5, zIndex: 0, clickable: true });
      ['click', 'mouseover', 'mouseout', 'dblclick'].forEach(n => this._el.addEventListener(n, ev => { if (n === 'click' || n === 'dblclick') ev.stopPropagation(); this._fire(n, { latLng: this._pos, domEvent: ev, stop() {} }); }));
      this._el.addEventListener('mousedown', ev => ev.stopPropagation());
      this.setOptions(o);
    }
    setOptions(o) {
      Object.assign(this._o, o);
      if ('position' in o && o.position) this.setPosition(o.position);
      if ('icon' in o || 'label' in o || !this._drawn) this._render();
      if ('zIndex' in o) this._ov.setZIndex(o.zIndex || 0);
      if ('title' in o) this._el.title = o.title || '';
      if ('clickable' in o) this._el.style.pointerEvents = o.clickable === false ? 'none' : '';
      if ('opacity' in o) this._el.style.opacity = o.opacity;
      if ('map' in o) this.setMap(o.map);
      if ('visible' in o) this.setVisible(o.visible);
    }
    _render() {
      this._drawn = true;
      const ic = this._o.icon, lb = this._o.label; let w = 27, h = 43, ax = 0.5, ay = 1, html = '';
      if (ic == null) html = PIN;
      else if (typeof ic === 'string' || ic.url) {
        const url = typeof ic === 'string' ? ic : ic.url, s = ic.scaledSize || ic.size;
        if (s) { w = s.width; h = s.height; } else { w = 32; h = 32; }
        if (ic.anchor) { ax = ic.anchor.x / w; ay = ic.anchor.y / h; }
        html = `<img src="${url.replace(/"/g, '&quot;')}" width="${w}" height="${h}" draggable="false" style="display:block">`;
      } else { const sv = symbolSvg(ic); w = sv.w; h = sv.h; ax = 0.5; ay = 0.5; html = sv.svg; }
      if (lb) {
        const t = typeof lb === 'string' ? { text: lb } : lb;
        html += `<span class="kmkL" style="font-size:${t.fontSize || '14px'};color:${t.color || '#000'};font-weight:${t.fontWeight || 'normal'}">${String(t.text).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span>`;
      }
      this._el.style.width = w + 'px'; this._el.style.height = h + 'px'; this._el.innerHTML = html;
      this._ov.setContent(this._el);
      if (this._ov.setXAnchor) { this._ov.setXAnchor(ax); this._ov.setYAnchor(ay); } else { this._el.style.transform = `translate(${(0.5 - ax) * w}px, ${(0.5 - ay) * h}px)`; }
    }
    getIcon() { return this._o.icon; } setIcon(ic) { this._o.icon = ic; this._render(); }
    setLabel(l) { this._o.label = l; this._render(); } getLabel() { return this._o.label; }
    setTitle(t) { this._el.title = t || ''; } getTitle() { return this._el.title; }
    setZIndex(z) { this._o.zIndex = z; this._ov.setZIndex(z || 0); } getZIndex() { return this._o.zIndex; }
    setPosition(p) { this._pos = norm(p); this._ov.setPosition(toK(this._pos)); if (this._pos && this._map && this._o.visible !== false && !this._ov.getMap()) this._ov.setMap(kmapOf(this._map)); } getPosition() { return this._pos; }   // 자리 없이 지도에 먼저 올린 표시(내 위치 화살표)도 자리가 생기면 나타나게
    setMap(m) { this._map = m || null; this._ov.setMap(this._o.visible !== false && this._pos ? kmapOf(m) : null); } getMap() { return this._map; }
    setVisible(v) { this._o.visible = v; this._ov.setMap(v && this._pos ? kmapOf(this._map) : null); } getVisible() { return this._o.visible !== false; }
  }
  // ---------- 말풍선 ----------
  class InfoWindow extends Ev {
    constructor(o = {}) {
      super();
      this._o = o; this._map = null; this._pos = o.position ? norm(o.position) : null;
      const w = document.createElement('div'); w.className = 'kiw';
      const x = document.createElement('button'); x.type = 'button'; x.className = 'kiwX'; x.textContent = '×'; x.title = '닫기';
      x.onclick = ev => { ev.stopPropagation(); this.close(); this._fire('closeclick'); };
      const body = document.createElement('div'); body.className = 'kiwB'; if (o.maxWidth) body.style.maxWidth = o.maxWidth + 'px';
      w.append(x, body); ['mousedown', 'click', 'dblclick', 'wheel', 'touchstart', 'pointerdown'].forEach(n => w.addEventListener(n, ev => ev.stopPropagation()));
      this._w = w; this._b = body;
      this._ov = new K.CustomOverlay({ content: w, position: new K.LatLng(0, 0), xAnchor: 0.5, yAnchor: 1, zIndex: 3000, clickable: true });
      if (o.content != null) this.setContent(o.content);
    }
    setContent(c) { this._b.innerHTML = ''; if (typeof c === 'string') this._b.innerHTML = c; else if (c) this._b.appendChild(c); this._c = c; }
    getContent() { return this._c; }
    setPosition(p) { this._pos = norm(p); this._ov.setPosition(toK(this._pos)); } getPosition() { return this._pos; }
    setOptions(o) { if (o.content != null) this.setContent(o.content); if (o.position) this.setPosition(o.position); if (o.maxWidth) this._b.style.maxWidth = o.maxWidth + 'px'; }
    open(a, b) {
      let m = a, anc = b;
      if (a && !(a instanceof GMap) && (a.map || a.anchor)) { m = a.map || (a.anchor && a.anchor.getMap && a.anchor.getMap()); anc = a.anchor; }
      if (anc && anc.getPosition) { this.setPosition(anc.getPosition()); this._w.style.marginBottom = '22px'; } else this._w.style.marginBottom = '6px';
      if (!this._pos || !kmapOf(m)) return;
      this._map = m; this._ov.setPosition(toK(this._pos)); this._ov.setMap(kmapOf(m)); this._fire('domready');
    }
    close() { this._ov.setMap(null); this._map = null; }
    getMap() { return this._map; }
    isOpen() { return !!this._map; }
  }
  // ---------- 로드뷰 (StreetViewPanorama 흉내) ----------
  const RVC = new K.RoadviewClient();
  const GEO = K.services ? new K.services.Geocoder() : null;
  const hints = new Map();   // 로드뷰 번호 → 대략 위치 (setPanoId 에 위치가 필요해서)
  const nearest = (p, r) => new Promise(ok => { try { RVC.getNearestPanoId(toK(p), r, id => ok(id || null)); } catch (e) { ok(null); } setTimeout(() => ok(null), 8000); });
  const dist = (a1, o1, a2, o2) => { const R = 6371000, t = Math.PI / 180, dA = (a2 - a1) * t, dO = (o2 - o1) * t; const x = Math.sin(dA / 2) ** 2 + Math.cos(a1 * t) * Math.cos(a2 * t) * Math.sin(dO / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  function regionOf(lat, lng) {
    return new Promise(ok => {
      if (!GEO) return ok(null);
      let done = false; const fin = v => { if (!done) { done = true; ok(v); } };
      try {
        GEO.coord2Address(lng, lat, (res, st) => {
          if (st !== K.services.Status.OK || !res || !res.length) return fin(null);
          const a = res[0].address || {}, rd = res[0].road_address;
          fin({ r1: a.region_1depth_name || '', r2: a.region_2depth_name || '', r3: a.region_3depth_name || '', road: rd && rd.address_name || '' });
        });
      } catch (e) { fin(null); }
      setTimeout(() => fin(null), 4000);
    });
  }
  class Pano extends Ev {
    constructor(div, o = {}) {
      super();
      this._div = div; this._st = 'LOADING'; this._ready = false; this._pos = null; this._id = null; this._povWait = o.pov || null; this._loc = null; this._locAt = null;
      this._k = new K.Roadview(div);
      // 로드뷰가 그 칸 안을 새로 그리면서 위에 얹은 버튼을 지울 수 있어서, 버튼 칸은 따로 두고 없어지면 다시 붙임
      this._ctlHost = document.createElement('div'); this._ctlHost.className = 'krvCtl';
      this._ctlHost.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;z-index:20';
      this.controls = makeControls(this._ctlHost, 20); this._keepCtl();
      if (window.MutationObserver) new MutationObserver(() => this._keepCtl()).observe(div, { childList: true });
      K.event.addListener(this._k, 'init', () => this._init());
      K.event.addListener(this._k, 'panoid_changed', () => { if (!this._ready) this._init(); const id = this._k.getPanoId(); this._id = id != null ? String(id) : null; this._st = 'OK'; this._fire('pano_changed'); this._keepCtl(); });
      K.event.addListener(this._k, 'position_changed', () => { if (!this._ready) this._init(); else this._onPos(); });
      K.event.addListener(this._k, 'viewpoint_changed', () => this._fire('pov_changed'));
      if (o.position) this.setPosition(o.position);
    }
    _keepCtl() { if (this._ctlHost.parentNode !== this._div || this._div.lastChild !== this._ctlHost) this._div.appendChild(this._ctlHost); }
    _init() {   // 처음 로드뷰가 보이게 된 때 (카카오가 'init'을 안 보낼 때도 있어서 여러 길로 부름)
      if (this._ready) return;
      let p = null; try { p = this._k.getPosition(); } catch (e) {}
      if (!p || !isFinite(p.getLat())) { this._kick(); return; }   // 위치가 아직 없으면 조금 뒤에 다시
      this._ready = true; this._st = 'OK'; this._keepCtl();
      const id = this._k.getPanoId(); this._id = id != null && id !== false ? String(id) : this._id;
      if (this._povWait) { const p = this._povWait; this._povWait = null; this.setPov(p); }
      this._fire('status_changed'); this._fire('pano_changed'); this._onPos();
    }
    _kick() {   // setPanoId 뒤 신호가 안 오면 직접 확인 (처음 10초는 자주, 그 뒤 5분까지 1초마다)
      clearInterval(this._kt); let n = 0;
      const tick = () => {
        n++; let id = null, p = null; try { id = this._k.getPanoId(); p = this._k.getPosition(); } catch (e) {}
        if (p && !(isFinite(p.getLat()) && isFinite(p.getLng()))) p = null;   // 아직 다 안 그려졌으면 위치가 비어 있음
        if (id && p) {
          if (!this._ready) this._init();
          else if (String(id) !== this._id || !this._pos || Math.abs(p.getLat() - this._pos.lat()) > 1e-7 || Math.abs(p.getLng() - this._pos.lng()) > 1e-7) { this._id = String(id); this._fire('pano_changed'); this._onPos(); }
          clearInterval(this._kt);
        } else if (n === 40) { clearInterval(this._kt); this._kt = setInterval(tick, 1000); }
        else if (n > 340) clearInterval(this._kt);
      };
      this._kt = setInterval(tick, 250);
    }
    _onPos() {
      const p = this._k.getPosition(); if (!p || !isFinite(p.getLat()) || !isFinite(p.getLng())) { this._kick(); return; }
      this._pos = fromK(p); if (this._id) hints.set(this._id, this._pos);
      this._fire('position_changed'); this._locSoon();
    }
    _locSoon() {
      clearTimeout(this._lt);
      this._lt = setTimeout(() => { if (this._pos && (!this._locAt || dist(this._locAt.lat(), this._locAt.lng(), this._pos.lat(), this._pos.lng()) > 40)) this.refreshLocation(); }, 600);
    }
    async refreshLocation() {
      const p = this._pos; if (!p) return this.getLocation();
      if (this._locAt && dist(this._locAt.lat(), this._locAt.lng(), p.lat(), p.lng()) < 15 && this._loc) return this.getLocation();
      const r = await regionOf(p.lat(), p.lng());
      if (r) { this._loc = r; this._locAt = p; if (window.__kLocHook) try { window.__kLocHook(); } catch (e) {} }
      return this.getLocation();
    }
    getPosition() { return this._pos; }
    async setPosition(p) {
      p = norm(p); this._want = p;
      let id = await nearest(p, 50); if (!id) id = await nearest(p, 300);
      if (this._want !== p) return;   // 그사이 다른 곳을 눌렀으면 그만
      if (!id) { this._st = 'ZERO_RESULTS'; this._fire('status_changed'); return; }
      hints.set(String(id), p); this._k.setPanoId(id, toK(p)); this._kick();
    }
    getPano() { if (this._id) return this._id; const id = this._ready && this._k.getPanoId && this._k.getPanoId(); return id != null && id !== false ? String(id) : null; }
    setPano(id, hint) {
      if (id == null || id === '') return;
      const p = hint ? norm(hint) : hints.get(String(id)) || this._want || this._pos; if (!p) return;
      this._want = p; const nid = /^\d+$/.test(String(id)) ? +id : id;
      this._k.setPanoId(nid, toK(p)); this._kick();
    }
    getPov() { try { if (!this._ready) return this._povWait || { heading: 0, pitch: 0 }; const v = this._k.getViewpoint(); return { heading: v.pan, pitch: v.tilt, zoom: v.zoom }; } catch (e) { return { heading: 0, pitch: 0 }; } }
    setPov(p) {
      if (!p) return; if (!this._ready) { this._povWait = p; return; }
      const v = this._k.getViewpoint();
      this._k.setViewpoint({ pan: (((p.heading || 0) % 360) + 360) % 360, tilt: p.pitch || 0, zoom: v.zoom });
    }
    getZoom() { try { return this._k.getViewpoint().zoom; } catch (e) { return 0; } } setZoom() {}
    getStatus() { return this._st; } getLinks() { return []; } getVisible() { return true; } setVisible() {} setOptions() {}
    getLocation() {
      if (!this._pos) return null;
      const r = this._loc || {};
      return { latLng: this._pos, pano: this.getPano(), description: [r.r2, r.r1].filter(Boolean).join(', '), full: [r.r1, r.r2, r.r3].filter(Boolean).join(' ') || r.road || '', sido: r.r1 || '', shortDescription: r.r3 || '' };
    }
    relayout() { try { this._k.relayout(); } catch (e) {} }
  }
  class StreetViewService {
    getPanorama(req, cb) {
      const p = norm(req.location || req), r = req.radius || 50;
      const pr = nearest(p, r).then(id => {
        if (!id) { const e = new Error('ZERO_RESULTS'); e.code = 'ZERO_RESULTS'; throw e; }
        hints.set(String(id), p);
        return { data: { location: { pano: String(id), latLng: p, description: '' }, links: [] } };
      });
      if (cb) pr.then(({ data }) => cb(data, 'OK'), () => cb(null, 'ZERO_RESULTS'));
      return pr;
    }
  }
  class StreetViewCoverageLayer { setMap(m) { if (this._m) this._m.removeOverlayMapTypeId(K.MapTypeId.ROADVIEW); this._m = kmapOf(m); if (this._m) this._m.addOverlayMapTypeId(K.MapTypeId.ROADVIEW); } getMap() { return this._m; } }
  class OverlayView { setMap() {} getMap() { return null; } getPanes() { return {}; } getProjection() { return { fromLatLngToDivPixel: () => null }; } }
  class Geocoder { geocode() { return Promise.reject(new Error('카카오 앱에서는 카카오 검색을 씁니다')); } }
  const event = {
    addListener: (o, n, f) => o.addListener(n, f),
    addListenerOnce: (o, n, f) => { const h = o.addListener(n, (...a) => { h.remove(); f(...a); }); return h; },
    removeListener: h => h && h.remove && h.remove(),
    clearListeners: (o, n) => { if (o._ev) o._ev[n] = []; },
    trigger: (o, n, ...a) => { if (!o) return; if (n === 'resize' && o.relayout) { o.relayout(); return; } if (o._fire) o._fire(n, ...a); }
  };
  // ---------- 편집 점·말풍선·표시 모양 ----------
  const css = document.createElement('style');
  css.textContent = `
    .kmk { position: relative; cursor: pointer; user-select: none; }
    .kmk > img, .kmk > svg { display: block; pointer-events: none; }
    .kmkL { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); line-height: 1; pointer-events: none; white-space: nowrap; }
    .kvh { width: 12px; height: 12px; margin: 0; border-radius: 50%; background: #fff; border: 2px solid #1d2433; box-shadow: 0 0 2px rgba(0,0,0,.5); cursor: move; touch-action: none; box-sizing: border-box; }
    .kvh.kvm { width: 9px; height: 9px; opacity: .55; border-width: 1.5px; }
    .kvh:hover { transform: scale(1.3); }
    .kiw { position: relative; background: #fff; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,.35); padding: 10px 12px; font: 13px/1.45 "Malgun Gothic", sans-serif; color: #1d2433; max-width: 340px; }
    .kiw::after { content: ''; position: absolute; left: 50%; bottom: -8px; margin-left: -8px; border: 8px solid transparent; border-bottom: 0; border-top-color: #fff; }
    .kiwX { position: absolute; right: 2px; top: 0; border: 0; background: none; font-size: 18px; line-height: 1; cursor: pointer; color: #667085; padding: 4px 6px; }
    .kiwB { padding-right: 14px; max-height: 60vh; overflow: auto; }
    .kcross, .kcross * { cursor: crosshair !important; }
    .kptr, .kptr * { cursor: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2232%22 height=%2232%22 viewBox=%220 0 32 32%22%3E%3Cpath d=%22M10.6 3.2a2.2 2.2 0 0 1 4.4 0V13.4a1.9 1.9 0 0 1 3.8 0V14.6a1.9 1.9 0 0 1 3.8 0V15.8a1.9 1.9 0 0 1 3.8 0V22.5Q26.4 30.4 19 30.4H15.6Q11.6 30.4 9 26.6L4.6 20.2a2 2 0 0 1 3.1-2.5L10.6 20.6Z%22 fill=%22%23ffd43b%22 stroke=%22%234a3200%22 stroke-width=%221.4%22 stroke-linejoin=%22round%22/%3E%3Cpath d=%22M15 13.4V18M18.8 14.6V18.4M22.6 15.8V18.8%22 stroke=%22%234a3200%22 stroke-width=%221%22 stroke-linecap=%22round%22 fill=%22none%22/%3E%3C/svg%3E") 12 2, pointer !important; }
    .kctl > * { pointer-events: auto; }
  `;
  document.head.appendChild(css);
  window.google = { maps: {
    Map: GMap, LatLng, LatLngBounds, Size, Point, MVCArray, Polyline, Polygon, Circle, Marker, InfoWindow, OverlayView, Geocoder,
    StreetViewPanorama: Pano, StreetViewService, StreetViewCoverageLayer,
    StreetViewPreference: { NEAREST: 'nearest', BEST: 'best' }, StreetViewSource: { OUTDOOR: 'outdoor', DEFAULT: 'default' }, StreetViewStatus: { OK: 'OK', ZERO_RESULTS: 'ZERO_RESULTS' },
    SymbolPath: SP, ControlPosition: CP, event, __kakao: true
  } };
  window.KSHIM = { nearest: (lat, lng, r) => nearest({ lat, lng }, r), regionOf, toK, fromK, hints, RVC, GEO };
}
