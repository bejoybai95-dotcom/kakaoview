# 카카오뷰서광풍앱 만들기

카카오 앱(index.html)은 구글 앱(streetview 저장소의 index.html = 나만의 스트리트뷰.html)에서 자동으로 만듭니다.

    python3 build/build.py <구글 앱 html> index.html

- `kshim.js` — 카카오 지도·로드뷰 위에 google.maps 와 같은 모양의 함수를 만들어 둠 (지도, 선·도형과 편집 점, 표시, 말풍선, 로드뷰, 로드뷰 찾기)
- `kover.js` — 카카오에만 맞는 부분: 자동 전진(앞쪽 가장 가까운 로드뷰), 카카오 장소 검색, 캡처 시·도 폴더, 🗺 경계 GPX 겹쳐 보기, 🚲 자전거 길
- `kmock.js` — 시험용 가짜 카카오 SDK
- 저장 공간은 구글 앱과 따로(IndexedDB `kvt`, localStorage `kvt_…`), GitHub 맞추기는 같은 저장소의 `kakao/sync/` 폴더 (토큰은 구글 앱과 같이 씀)
