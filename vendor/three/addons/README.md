# Local Three.js addons

GLTFLoader.js and BufferGeometryUtils.js are pinned to upstream Three.js r169,
matching the local three.module.js. They retain the MIT license in ../LICENSE.
Only their bare `three` import was rewritten to `../../three.module.js` so the
same pinned module is used in browser and Node asset tests. No CDN is needed.
