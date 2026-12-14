/* ==========================================================================
   PHUOTNAV AI ULTRA — 100% OPENSTREETMAP SEGMENT-AWARE SPEED & CAMERA RADAR (v9)
   - Pure OpenStreetMap (Overpass API) — Zero External API Keys Required
   - 1-Tap Instant Camera Pinning (Zero-distraction while driving)
   - OSM Hazard Scanner: Railway Crossings, Schools/Hospitals, Sharp Curves Ahead
   - Daily Trip History Log + Decree 168/2024/ND-CP Penalty Reference
   ========================================================================== */

const VEHICLE_PROFILES = {
  moto: {
    id: 'moto',
    icon: '🛵',
    name: 'Xe máy',
    shortName: 'Xe máy',
    urbanUndividedMax: 50,
    urbanDividedMax: 60,
    nonUrbanUndividedMax: 60,
    nonUrbanDividedMax: 70,
    expresswayAllowed: false,
    minSpeedDefault: 0,
    warnBufferKmh: 3
  },
  car: {
    id: 'car',
    icon: '🚗',
    name: 'Ô tô con (<30 chỗ)',
    shortName: 'Ô tô con',
    urbanUndividedMax: 50,
    urbanDividedMax: 60,
    nonUrbanUndividedMax: 80,
    nonUrbanDividedMax: 90,
    expresswayAllowed: true,
    expresswayMax: 100,
    minSpeedDefault: 60,
    warnBufferKmh: 4
  },
  truck: {
    id: 'truck',
    icon: '🚛',
    name: 'Xe tải / Xe khách',
    shortName: 'Tải / Khách',
    urbanUndividedMax: 50,
    urbanDividedMax: 50,
    nonUrbanUndividedMax: 70,
    nonUrbanDividedMax: 80,
    expresswayAllowed: true,
    expresswayMax: 80,
    minSpeedDefault: 60,
    warnBufferKmh: 3
  }
};

// Danh sách điểm camera cố định mặc định (bổ sung cho node highway=speed_camera trên OSM)
const VN_BUILTIN_CAMERAS = [
  { id: 'cam_1', type: 'camera', lat: 10.8985, lon: 106.7685, name: 'Camera phạt nguội Ngã tư Bình Thung / QL1K', limitMoto: 50, limitCar: 60 },
  { id: 'cam_2', type: 'camera', lat: 10.9462, lon: 106.8643, name: 'Camera giám sát tốc độ Ngã ba Trị An - QL1A', limitMoto: 50, limitCar: 60 },
  { id: 'cam_3', type: 'camera', lat: 10.9589, lon: 107.0715, name: 'Điểm kiểm tra tốc độ Dầu Giây - Đầu QL20', limitMoto: 50, limitCar: 60 },
  { id: 'cam_4', type: 'camera', lat: 11.1636, lon: 107.2564, name: 'Camera khu đông dân cư Cầu La Ngà - QL20', limitMoto: 50, limitCar: 60 },
  { id: 'cam_5', type: 'camera', lat: 11.2781, lon: 107.4328, name: 'Điểm bắn tốc độ TT. Tân Phú - Đồng Nai (QL20)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_6', type: 'camera', lat: 11.4258, lon: 107.6382, name: 'Trạm CSGT Madagui & Camera Đèo Chuối - QL20', limitMoto: 50, limitCar: 60 },
  { id: 'cam_7', type: 'camera', lat: 11.5480, lon: 107.8077, name: 'Camera phạt nguội Trung tâm TP. Bảo Lộc - QL20', limitMoto: 50, limitCar: 60 },
  { id: 'cam_8', type: 'camera', lat: 11.6742, lon: 108.0561, name: 'Điểm bắn tốc độ Di Linh - QL20', limitMoto: 50, limitCar: 60 },
  { id: 'cam_9', type: 'camera', lat: 11.7519, lon: 108.2734, name: 'Camera khu dân cư Đức Trọng - Liên Nghĩa', limitMoto: 50, limitCar: 60 },
  { id: 'cam_10', type: 'camera', lat: 11.8954, lon: 108.4352, name: 'Camera chân đèo Prenn / Mimosa - Cửa ngõ Đà Lạt', limitMoto: 50, limitCar: 50 },
  { id: 'cam_11', type: 'camera', lat: 11.9404, lon: 108.4381, name: 'Camera nút giao Trần Quốc Toản - Hồ Xuân Hương', limitMoto: 40, limitCar: 50 },
  { id: 'cam_12', type: 'camera', lat: 11.8251, lon: 108.5812, name: 'Điểm kiểm soát tốc độ Cầu Đất - Trạm Hành (QL20)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_13', type: 'camera', lat: 11.7124, lon: 108.6651, name: 'Cảnh báo đèo Ngoạn Mục - Giới hạn tốc độ đổ đèo', limitMoto: 40, limitCar: 40 },
  { id: 'cam_14', type: 'camera', lat: 11.5643, lon: 108.9886, name: 'Camera phạt nguội Phan Rang - Tháp Chàm (QL1A)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_15', type: 'camera', lat: 11.3348, lon: 108.8872, name: 'Camera bắn tốc độ Cà Ná - Ninh Thuận (QL1A)', limitMoto: 70, limitCar: 90 },
  { id: 'cam_16', type: 'camera', lat: 11.1842, lon: 108.6915, name: 'Camera Liên Hương - Tuy Phong (QL1A)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_17', type: 'camera', lat: 10.9332, lon: 108.2872, name: 'Điểm kiểm tra tốc độ Mũi Né - Võ Nguyên Giáp', limitMoto: 60, limitCar: 60 },
  { id: 'cam_18', type: 'camera', lat: 10.8921, lon: 108.0543, name: 'Camera Hàm Kiệm - Phan Thiết (QL1A)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_19', type: 'camera', lat: 10.8235, lon: 107.7612, name: 'Camera Hàm Tân - Bình Thuận (QL1A)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_20', type: 'camera', lat: 10.9284, lon: 107.4018, name: 'Camera Xuân Lộc - Đồng Nai (QL1A)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_21', type: 'camera', lat: 10.4285, lon: 106.3682, name: 'Camera phạt nguội Ngã tư Đồng Tâm / QL1A Tiền Giang', limitMoto: 60, limitCar: 60 },
  { id: 'cam_22', type: 'camera', lat: 10.4592, lon: 106.3514, name: 'Camera KCN Tân Hương - Châu Thành (QL1A)', limitMoto: 60, limitCar: 60 },
  { id: 'cam_23', type: 'camera', lat: 10.3912, lon: 106.2145, name: 'Camera Cai Lậy - Tiền Giang (QL1A)', limitMoto: 50, limitCar: 60 }
];

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];

// Cơ sở dữ liệu hành lang tuyến quốc lộ / cao tốc Việt Nam (bổ trợ tức thì khi OSM thiếu tag maxspeed hoặc mất sóng 4G)
const VN_CORRIDOR_PROFILES = [
  { id: 'ql1a_tg_la', name: 'Quốc lộ 1A (Tiền Giang – Long An)', refMatch: /QL\s*1A?|AH\s*1/i, latMin: 10.22, latMax: 10.68, lonMin: 105.85, lonMax: 106.56, divided: true, defaultUrban: false },
  { id: 'ql1a_hcm_binhchanh', name: 'Quốc lộ 1A (Bình Chánh – TP.HCM)', refMatch: /QL\s*1A?|AH\s*1|Kinh Dương Vương|Lê Khả Phiêu/i, latMin: 10.68, latMax: 10.89, lonMin: 106.55, lonMax: 106.82, divided: true, defaultUrban: true },
  { id: 'ql50_tg_hcm', name: 'Quốc lộ 50 (Tiền Giang – Cần Giuộc – TP.HCM)', refMatch: /QL\s*50/i, latMin: 10.30, latMax: 10.74, lonMin: 106.35, lonMax: 106.72, divided: false, defaultUrban: false },
  { id: 'nvl_vvk_hcm', name: 'Đại lộ Nguyễn Văn Linh / Võ Văn Kiệt', refMatch: /Nguyễn Văn Linh|Võ Văn Kiệt|Mai Chí Thọ/i, latMin: 10.70, latMax: 10.81, lonMin: 106.58, lonMax: 106.78, divided: true, defaultUrban: true },
  { id: 'ct01_tlt', name: 'Cao tốc TP.HCM – Trung Lương (CT.01)', refMatch: /CT\.?\s*01|Trung Lương/i, latMin: 10.38, latMax: 10.71, lonMin: 106.32, lonMax: 106.60, divided: true, defaultUrban: false, isMotorway: true },
  { id: 'ql20_dn_ld', name: 'Quốc lộ 20 (Đồng Nai – Lâm Đồng)', refMatch: /QL\s*20/i, latMin: 10.94, latMax: 11.95, lonMin: 107.05, lonMax: 108.50, divided: false, defaultUrban: false },
  { id: 'ql51_dn_brvt', name: 'Quốc lộ 51 (Biên Hòa – Vũng Tàu)', refMatch: /QL\s*51/i, latMin: 10.45, latMax: 10.94, lonMin: 106.88, lonMax: 107.18, divided: true, defaultUrban: false }
];

function matchCorridorByCoordsOrTags(lat, lon, tags) {
  const refStr = tags ? `${tags.ref || ''} ${tags.name || ''} ${tags['alt_name'] || ''}` : '';
  for (const c of VN_CORRIDOR_PROFILES) {
    const inBox = lat >= c.latMin && lat <= c.latMax && lon >= c.lonMin && lon <= c.lonMax;
    if (!inBox) continue;
    if (refStr.trim() && c.refMatch.test(refStr)) return c;
    if (!tags && (c.id === 'ql1a_tg_la' || c.id === 'ql1a_hcm_binhchanh')) return c;
  }
  return null;
}

// Bảng tra cứu mức phạt vượt tốc độ theo Nghị định 168/2024/NĐ-CP (hiệu lực từ 01/01/2025)
const DECREE_168_FINES = {
  moto: [
    { tier: 'Vượt từ 5 đến dưới 10 km/h', fine: '400.000đ – 600.000đ', points: 'Không trừ điểm GPLX', severity: 'warn' },
    { tier: 'Vượt từ 10 đến 20 km/h', fine: '800.000đ – 1.000.000đ', points: 'Không trừ điểm GPLX', severity: 'warn' },
    { tier: 'Vượt trên 20 km/h', fine: '6.000.000đ – 8.000.000đ', points: 'Trừ 04 điểm GPLX', severity: 'danger' },
    { tier: 'Gây tai nạn giao thông', fine: '10.000.000đ – 14.000.000đ', points: 'Trừ 10 điểm GPLX', severity: 'danger' }
  ],
  car: [
    { tier: 'Vượt từ 5 đến dưới 10 km/h', fine: '800.000đ – 1.000.000đ', points: 'Không trừ điểm GPLX', severity: 'warn' },
    { tier: 'Vượt từ 10 đến 20 km/h', fine: '4.000.000đ – 6.000.000đ', points: 'Trừ 02 điểm GPLX', severity: 'warn' },
    { tier: 'Vượt trên 20 đến 35 km/h', fine: '6.000.000đ – 8.000.000đ', points: 'Trừ 04 điểm GPLX', severity: 'danger' },
    { tier: 'Vượt trên 35 km/h', fine: '12.000.000đ – 14.000.000đ', points: 'Trừ 06 điểm GPLX', severity: 'danger' }
  ],
  truck: [
    { tier: 'Vượt từ 5 đến dưới 10 km/h', fine: '800.000đ – 1.000.000đ', points: 'Không trừ điểm GPLX', severity: 'warn' },
    { tier: 'Vượt từ 10 đến 20 km/h', fine: '4.000.000đ – 6.000.000đ', points: 'Trừ 02 điểm GPLX', severity: 'warn' },
    { tier: 'Vượt trên 20 đến 35 km/h', fine: '6.000.000đ – 8.000.000đ', points: 'Trừ 04 điểm GPLX', severity: 'danger' },
    { tier: 'Vượt trên 35 km/h', fine: '12.000.000đ – 14.000.000đ', points: 'Trừ 06 điểm GPLX', severity: 'danger' }
  ]
};

window.RoadRadarEngine = (() => {
  const STORAGE_CFG_KEY = 'phuotnav_osm_radar_cfg_v4';
  const STORAGE_CUSTOM_PINS_KEY = 'phuotnav_custom_road_pins_v1';
  const STORAGE_TRIP_HISTORY_KEY = 'phuotnav_daily_trip_history_v1';

  let cfg = {
    vehicle: 'moto',
    autoZone: true,
    isUrban: true,
    isDividedRoad: false,
    alertDistMeters: 450,
    voiceEnabled: true,
    themeMode: 'auto',   // 'auto' (Ngày 6h-18h sáng / Đêm tối) | 'dark' | 'light'
    hudMirror: false,
    showMiniMap: true,
    simActive: false
  };

  let customPins = [];
  let tripHistory = [];

  let state = {
    roadName: 'Đang khóa đoạn đường trên OpenStreetMap...',
    roadRef: '',
    roadType: 'road',
    wayId: null,
    maxSpeed: 50,
    minSpeed: 0,
    sourceLabel: 'OSM: Đang khởi tạo...',
    roadStructureLabel: 'Chưa xác định kết cấu làn',
    upcomingSpeedLimit: null,
    nearestCamera: null,
    nearestHazard: null,          // { kind: 'railway'|'school'|'curve', title, distMeters }
    activeCustomSignOverride: null,
    osmCameras: [],
    osmHazards: [],
    osmLastStatus: 'ready',
    customZoneOverrideUntil: 0,
    currentCoords: null,
    lastQueryCoords: null,
    lastQueryTime: 0,
    lastSpokenSig: '',
    lastSpokenAt: 0,
    simTimer: null
  };

  let listeners = [];

  function loadCfg() {
    try {
      const raw = localStorage.getItem(STORAGE_CFG_KEY);
      if (raw) cfg = { ...cfg, ...JSON.parse(raw) };
    } catch (e) {}
    try {
      const rawPins = localStorage.getItem(STORAGE_CUSTOM_PINS_KEY);
      if (rawPins) {
        const parsed = JSON.parse(rawPins);
        if (Array.isArray(parsed)) customPins = parsed;
      }
    } catch (e) {}
    try {
      const rawHist = localStorage.getItem(STORAGE_TRIP_HISTORY_KEY);
      if (rawHist) {
        const parsedH = JSON.parse(rawHist);
        if (Array.isArray(parsedH)) tripHistory = parsedH;
      }
    } catch (e) {}
    recomputeLimitsFromTags(null);
  }

  function saveCfg() {
    try { localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
  }

  function saveCustomPins() {
    try { localStorage.setItem(STORAGE_CUSTOM_PINS_KEY, JSON.stringify(customPins)); } catch (e) {}
  }

  function saveTripHistoryList() {
    try { localStorage.setItem(STORAGE_TRIP_HISTORY_KEY, JSON.stringify(tripHistory.slice(0, 40))); } catch (e) {}
  }

  function setConfig(patch) {
    cfg = { ...cfg, ...patch };
    saveCfg();
    recomputeLimitsFromTags(state._lastWayTags || null);
    notify();
  }

  function getConfig() { return { ...cfg }; }
  function getState() { return { ...state }; }
  function getCustomPins() { return [...customPins]; }
  function getAllCamerasForMap() {
    const userCams = customPins.filter(p => p.type === 'camera').map(p => ({ ...p, isUserPin: true }));
    return [...userCams, ...state.osmCameras, ...VN_BUILTIN_CAMERAS];
  }
  function getTripHistory() { return [...tripHistory]; }
  function getDecree168Fines(vehicleId) {
    return DECREE_168_FINES[vehicleId || cfg.vehicle] || DECREE_168_FINES.moto;
  }

  function recordCompletedTrip({ distanceKm, durationSec, maxSpeedKmh, startRoad, endRoad }) {
    if (distanceKm < 0.2 && durationSec < 30) return null;
    const entry = {
      id: 'trip_' + Date.now(),
      dateStr: new Date().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }),
      vehicle: cfg.vehicle,
      distanceKm: Number(distanceKm.toFixed(2)),
      durationSec: Math.round(durationSec),
      maxSpeedKmh: Math.round(maxSpeedKmh),
      routeSummary: `${startRoad || 'Điểm xuất phát'} ➔ ${endRoad || state.roadName || 'Điểm dừng'}`
    };
    tripHistory.unshift(entry);
    saveTripHistoryList();
    notify();
    return entry;
  }

  function clearTripHistory() {
    tripHistory = [];
    saveTripHistoryList();
    notify();
  }

  function subscribe(fn) { listeners.push(fn); }
  function notify() { listeners.forEach(fn => { try { fn(getState(), getConfig()); } catch (e) {} }); }

  function getVehicleProfile() {
    return VEHICLE_PROFILES[cfg.vehicle] || VEHICLE_PROFILES.moto;
  }

  // Lưu nhanh 1 chạm Camera phạt nguội ngay tại vị trí GPS hiện tại (không cần mở form)
  function quickAddInstantCamera() {
    const curLimit = state.maxSpeed > 0 ? state.maxSpeed : 50;
    const motoLim = Math.min(curLimit, 70);
    const carLim = curLimit;
    return addCustomPin({
      type: 'camera',
      name: `Camera ${state.roadName || 'điểm lưu nhanh'} (${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })})`,
      limitMoto: motoLim,
      limitCar: carLim
    });
  }

  function addCustomPin({ type = 'camera', name = '', limitMoto = 50, limitCar = 60, lat = null, lon = null, heading = null }) {
    const useLat = typeof lat === 'number' ? lat : (state.currentCoords ? state.currentCoords.lat : null);
    const useLon = typeof lon === 'number' ? lon : (state.currentCoords ? state.currentCoords.lon : null);
    const useHeading = typeof heading === 'number' ? heading : (state.currentCoords ? state.currentCoords.heading : null);

    if (typeof useLat !== 'number' || typeof useLon !== 'number') {
      return { ok: false, error: 'Chưa khóa được tọa độ GPS hiện tại. Hãy bật Vị trí (GPS) hoặc chạy thử trước!' };
    }

    const defaultNames = {
      camera: `Camera phạt nguội (${state.roadName || 'Điểm đã lưu'})`,
      sign: `Biển báo giới hạn ${limitMoto}/${limitCar} km/h (${state.roadName || 'Đoạn đường'})`,
      urban_in: `Biển R.420 Bắt đầu khu đông dân cư (${state.roadName || ''})`,
      urban_out: `Biển R.421 Hết khu đông dân cư (${state.roadName || ''})`
    };

    const pin = {
      id: 'usr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type,
      lat: Number(useLat.toFixed(6)),
      lon: Number(useLon.toFixed(6)),
      heading: typeof useHeading === 'number' && !isNaN(useHeading) ? Math.round(useHeading) : null,
      name: (name && name.trim()) ? name.trim() : defaultNames[type],
      limitMoto: parseInt(limitMoto, 10) || 50,
      limitCar: parseInt(limitCar, 10) || 60,
      createdAt: new Date().toISOString()
    };

    customPins.unshift(pin);
    saveCustomPins();
    evaluateCustomPinsProximity(useLat, useLon, useHeading);
    notify();
    return { ok: true, pin };
  }

  function removeCustomPin(pinId) {
    customPins = customPins.filter(p => p.id !== pinId);
    saveCustomPins();
    if (state.currentCoords) {
      evaluateCustomPinsProximity(state.currentCoords.lat, state.currentCoords.lon, state.currentCoords.heading);
    }
    notify();
  }

  function importCustomPinsJson(rawJsonText) {
    try {
      const arr = JSON.parse(rawJsonText);
      if (!Array.isArray(arr)) return { ok: false, error: 'Dữ liệu không đúng định dạng mảng JSON.' };
      let added = 0;
      for (const item of arr) {
        if (typeof item.lat === 'number' && typeof item.lon === 'number') {
          customPins.unshift({
            id: item.id || ('usr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
            type: item.type || 'camera',
            lat: item.lat,
            lon: item.lon,
            heading: typeof item.heading === 'number' ? item.heading : null,
            name: item.name || 'Điểm cảnh báo nhập từ tệp',
            limitMoto: parseInt(item.limitMoto, 10) || 50,
            limitCar: parseInt(item.limitCar, 10) || 60,
            createdAt: item.createdAt || new Date().toISOString()
          });
          added++;
        }
      }
      saveCustomPins();
      notify();
      return { ok: true, count: added };
    } catch (e) {
      return { ok: false, error: 'Lỗi đọc cú pháp JSON: ' + e.message };
    }
  }

  function haversineMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function calcBearing(lat1, lon1, lat2, lon2) {
    const y = Math.sin((lon2 - lon1) * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180);
    const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) -
      Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos((lon2 - lon1) * Math.PI / 180);
    return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
  }

  function angleDiff(a, b) {
    const d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
  }

  function pointToSegmentMetrics(pLat, pLon, aLat, aLon, bLat, bLon) {
    const cosLat = Math.cos(pLat * Math.PI / 180);
    const ax = (aLon - pLon) * 111320 * cosLat;
    const ay = (aLat - pLat) * 110540;
    const bx = (bLon - pLon) * 111320 * cosLat;
    const by = (bLat - pLat) * 110540;

    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq > 0 ? -(ax * dx + ay * dy) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));

    const projX = ax + t * dx;
    const projY = ay + t * dy;
    const distMeters = Math.hypot(projX, projY);
    const segBearing = calcBearing(aLat, aLon, bLat, bLon);
    return { distMeters, segBearing };
  }

  function detectDividedStructure(tags) {
    if (!tags) return cfg.isDividedRoad;
    if (tags.dual_carriageway === 'yes' || tags.divider === 'yes' || tags.separation === 'yes' || tags.segregated === 'yes') return true;
    const lanes = parseInt(tags.lanes, 10) || 0;
    if (tags.oneway === 'yes') {
      if (lanes >= 2) return true;
      if (['motorway', 'trunk', 'primary', 'secondary'].includes(tags.highway)) return true;
    }
    if (lanes >= 4 && tags.oneway !== 'yes') return true;
    if (state.currentCoords) {
      const corr = matchCorridorByCoordsOrTags(state.currentCoords.lat, state.currentCoords.lon, tags);
      if (corr && corr.divided && ['trunk', 'primary'].includes(tags.highway)) return true;
    }
    return false;
  }

  function parseSpeedNumber(raw) {
    if (!raw) return null;
    const m = String(raw).match(/^(\d{2,3})/);
    return m ? parseInt(m[1], 10) : null;
  }

  function computeSpeedForWayTags(tags, isUrbanOverride) {
    const vp = getVehicleProfile();
    const urban = typeof isUrbanOverride === 'boolean' ? isUrbanOverride : cfg.isUrban;
    const divided = tags ? detectDividedStructure(tags) : cfg.isDividedRoad;

    if (state.activeCustomSignOverride) {
      const sPin = state.activeCustomSignOverride;
      const customLimit = cfg.vehicle === 'moto' ? sPin.limitMoto : sPin.limitCar;
      return {
        maxSpeed: customLimit,
        minSpeed: 0,
        divided,
        source: `📌 Biển báo bạn đã lưu: ${sPin.name} (${customLimit} km/h)`
      };
    }

    if (!tags) {
      const maxS = divided
        ? (urban ? vp.urbanDividedMax : vp.nonUrbanDividedMax)
        : (urban ? vp.urbanUndividedMax : vp.nonUrbanUndividedMax);
      return {
        maxSpeed: maxS,
        minSpeed: 0,
        divided,
        source: `Quy chuẩn VN (${urban ? 'Khu dân cư' : 'Ngoài đô thị'} · ${divided ? 'Đường đôi' : 'Đường 2 chiều'})`
      };
    }

    if (tags.highway === 'motorway') {
      if (!vp.expresswayAllowed) {
        return {
          maxSpeed: 0,
          minSpeed: 0,
          divided: true,
          source: '⛔ CẤM XE MÁY: Bạn đang ở sát/trên đường cao tốc!'
        };
      }
      const expMax = parseSpeedNumber(tags.maxspeed) || vp.expresswayMax || 100;
      const expMin = parseSpeedNumber(tags.minspeed) || vp.minSpeedDefault || 60;
      return {
        maxSpeed: expMax,
        minSpeed: expMin,
        divided: true,
        source: `OSM Cao tốc (Tối đa ${expMax} / Tối thiểu ${expMin} km/h)`
      };
    }

    let explicitVehicleSpeed = null;
    if (cfg.vehicle === 'moto') {
      explicitVehicleSpeed = parseSpeedNumber(tags['maxspeed:motorcycle']) || parseSpeedNumber(tags['maxspeed:moped']);
    } else if (cfg.vehicle === 'truck') {
      explicitVehicleSpeed = parseSpeedNumber(tags['maxspeed:hgv']) || parseSpeedNumber(tags['maxspeed:bus']);
    } else if (cfg.vehicle === 'car') {
      explicitVehicleSpeed = parseSpeedNumber(tags['maxspeed:motorcar']);
    }

    const explicitGeneralSpeed = parseSpeedNumber(tags.maxspeed);
    const explicitMinSpeed = parseSpeedNumber(tags.minspeed) || 0;

    if (explicitVehicleSpeed) {
      return {
        maxSpeed: explicitVehicleSpeed,
        minSpeed: explicitMinSpeed,
        divided,
        source: `Biển báo OSM riêng cho ${vp.shortName}`
      };
    }

    if (explicitGeneralSpeed) {
      if (explicitGeneralSpeed <= 60) {
        return {
          maxSpeed: explicitGeneralSpeed,
          minSpeed: explicitMinSpeed,
          divided,
          source: `Biển báo đoạn đường OSM (${explicitGeneralSpeed} km/h)`
        };
      }
      if (cfg.vehicle === 'moto') {
        const motoCap = (explicitGeneralSpeed >= 90 || divided) ? 70 : 60;
        return {
          maxSpeed: motoCap,
          minSpeed: explicitMinSpeed,
          divided,
          source: `OSM tuyến ${explicitGeneralSpeed} km/h ➔ Xe máy tối đa ${motoCap} km/h (${divided ? 'có dải phân cách' : 'không dải phân cách'})`
        };
      }
      if (cfg.vehicle === 'truck') {
        const truckCap = (explicitGeneralSpeed >= 90 || divided) ? 80 : 70;
        return {
          maxSpeed: Math.min(explicitGeneralSpeed, truckCap),
          minSpeed: explicitMinSpeed,
          divided,
          source: `OSM tuyến ${explicitGeneralSpeed} km/h ➔ Tải/Khách tối đa ${Math.min(explicitGeneralSpeed, truckCap)} km/h`
        };
      }
      return {
        maxSpeed: explicitGeneralSpeed,
        minSpeed: explicitMinSpeed,
        divided,
        source: `Biển báo đoạn đường OSM (${explicitGeneralSpeed} km/h)`
      };
    }

    const ruleMax = divided
      ? (urban ? vp.urbanDividedMax : vp.nonUrbanDividedMax)
      : (urban ? vp.urbanUndividedMax : vp.nonUrbanUndividedMax);

    return {
      maxSpeed: ruleMax,
      minSpeed: explicitMinSpeed,
      divided,
      source: `OSM ${divided ? 'Đường đôi có dải phân cách' : 'Đường 2 chiều'} · ${urban ? 'Khu dân cư' : 'Ngoài đô thị'}`
    };
  }

  function recomputeLimitsFromTags(tags) {
    const res = computeSpeedForWayTags(tags, cfg.isUrban);
    state.maxSpeed = res.maxSpeed;
    state.minSpeed = res.minSpeed;
    cfg.isDividedRoad = res.divided;
    state.sourceLabel = res.source;
    state.roadStructureLabel = res.divided ? 'Đường đôi / ≥2 làn cùng chiều' : 'Đường 2 chiều không dải phân cách';
  }

  // Phát hiện khúc cua gấp phía trước ngay trên hình học của đoạn đường OSM (nếu góc ngoặt >= 45 độ)
  function detectSharpCurveInWay(wayGeom, lat, lon, heading) {
    if (!Array.isArray(wayGeom) || wayGeom.length < 3) return null;
    for (let i = 1; i < wayGeom.length - 1; i++) {
      const pPrev = wayGeom[i - 1];
      const pCurr = wayGeom[i];
      const pNext = wayGeom[i + 1];

      const distToVertex = Math.round(haversineMeters(lat, lon, pCurr.lat, pCurr.lon));
      if (distToVertex < 45 || distToVertex > 280) continue;

      if (typeof heading === 'number' && !isNaN(heading)) {
        const bearingToVertex = calcBearing(lat, lon, pCurr.lat, pCurr.lon);
        if (angleDiff(heading, bearingToVertex) > 45) continue;
      }

      const b1 = calcBearing(pPrev.lat, pPrev.lon, pCurr.lat, pCurr.lon);
      const b2 = calcBearing(pCurr.lat, pCurr.lon, pNext.lat, pNext.lon);
      const turnAngle = angleDiff(b1, b2);
      if (turnAngle >= 48) {
        return {
          kind: 'curve',
          title: `Khúc cua gấp (${Math.round(turnAngle)}°) phía trước`,
          distMeters: distToVertex
        };
      }
    }
    return null;
  }

  function applyOfflineCorridorFallback(lat, lon) {
    const corr = matchCorridorByCoordsOrTags(lat, lon, null);
    if (!corr) return;
    state.roadName = corr.name;
    state.roadType = corr.isMotorway ? 'motorway' : 'primary';
    if (cfg.autoZone) cfg.isUrban = corr.defaultUrban;
    cfg.isDividedRoad = corr.divided;
    const synthTags = {
      highway: corr.isMotorway ? 'motorway' : 'primary',
      ref: corr.id.toUpperCase(),
      name: corr.name,
      dual_carriageway: corr.divided ? 'yes' : 'no'
    };
    state._lastWayTags = synthTags;
    recomputeLimitsFromTags(synthTags);
  }

  let osmInFlight = false;
  let osmBackoffUntil = 0;
  const osmGridCache = new Map();

  async function fetchOsmSegmentData(lat, lon, heading) {
    const nowTs = Date.now();
    const cellKey = `${lat.toFixed(3)}_${lon.toFixed(3)}`;
    if (osmInFlight) return;
    if (nowTs < osmBackoffUntil && !osmGridCache.has(cellKey)) {
      applyOfflineCorridorFallback(lat, lon);
      return;
    }
    osmInFlight = true;
    state.osmLastStatus = 'fetching';
    try {
    // Truy vấn đồng thời: đoạn đường + camera + vùng dân cư + đường ngang đường sắt + trường học/bệnh viện
    const query = `[out:json][timeout:7];(
      way(around:450,${lat},${lon})["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential)$"];
      node(around:700,${lat},${lon})["highway"="speed_camera"];
      node(around:350,${lat},${lon})["railway"="level_crossing"];
      way(around:260,${lat},${lon})["amenity"~"^(school|hospital)$"];
      node(around:260,${lat},${lon})["amenity"~"^(school|hospital)$"];
      way(around:120,${lat},${lon})["landuse"~"^(residential|commercial|retail|industrial)$"];
      node(around:1200,${lat},${lon})["place"~"^(city|town|suburb)$"];
    );out body geom;`;

    let data = osmGridCache.get(cellKey) || null;
    if (!data) {
      for (const ep of OVERPASS_ENDPOINTS) {
      try {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch(ep, {
          method: 'POST',
          body: 'data=' + encodeURIComponent(query),
          signal: ctrl.signal
        });
        clearTimeout(tid);
        if (res.ok) {
          data = await res.json();
          if (data && Array.isArray(data.elements)) break;
        } else if (res.status === 429 || res.status === 504) {
          osmBackoffUntil = Date.now() + 25000;
        }
      } catch (e) {}
      }
      if (data && Array.isArray(data.elements)) {
        if (osmGridCache.size > 40) {
          const firstKey = osmGridCache.keys().next().value;
          osmGridCache.delete(firstKey);
        }
        osmGridCache.set(cellKey, data);
      }
    }

    if (!data || !Array.isArray(data.elements)) {
      state.osmLastStatus = 'offline';
      applyOfflineCorridorFallback(lat, lon);
      return;
    }
    state.osmLastStatus = 'ok';

    const vp = getVehicleProfile();
    const roadWays = data.elements.filter(el => el.type === 'way' && el.tags && el.tags.highway && Array.isArray(el.geometry));
    const camNodes = data.elements.filter(el => el.type === 'node' && el.tags && el.tags.highway === 'speed_camera');
    const railNodes = data.elements.filter(el => el.type === 'node' && el.tags && el.tags.railway === 'level_crossing');
    const sensitiveZones = data.elements.filter(el => el.tags && (el.tags.amenity === 'school' || el.tags.amenity === 'hospital'));
    const urbanPolys = data.elements.filter(el => el.type === 'way' && el.tags && el.tags.landuse);
    const urbanPlaces = data.elements.filter(el => el.type === 'node' && el.tags && el.tags.place);

    if (camNodes.length) {
      state.osmCameras = camNodes.map(n => ({
        id: 'osm_' + n.id,
        type: 'camera',
        lat: n.lat,
        lon: n.lon,
        name: n.tags.name || 'Camera phạt nguội (OpenStreetMap)',
        limitMoto: parseSpeedNumber(n.tags.maxspeed) || vp.urbanDividedMax,
        limitCar: parseSpeedNumber(n.tags.maxspeed) || vp.nonUrbanUndividedMax
      }));
    }

    // Tổng hợp các điểm cảnh báo giao thông OSM (đường sắt, trường học, bệnh viện)
    const hazards = [];
    for (const rn of railNodes) {
      const d = Math.round(haversineMeters(lat, lon, rn.lat, rn.lon));
      hazards.push({ kind: 'railway', title: 'Đường ngang giao cắt đường sắt', distMeters: d, lat: rn.lat, lon: rn.lon });
    }
    for (const sz of sensitiveZones) {
      const pt = sz.type === 'node' ? { lat: sz.lat, lon: sz.lon } : (sz.geometry && sz.geometry[0]);
      if (!pt) continue;
      const d = Math.round(haversineMeters(lat, lon, pt.lat, pt.lon));
      const label = sz.tags.amenity === 'school'
        ? `Khu vực Trường học${sz.tags.name ? ' (' + sz.tags.name + ')' : ''}`
        : `Khu vực Bệnh viện${sz.tags.name ? ' (' + sz.tags.name + ')' : ''}`;
      hazards.push({ kind: 'school', title: label, distMeters: d, lat: pt.lat, lon: pt.lon });
    }
    state.osmHazards = hazards;

    let matchedWay = null;
    let bestScore = Infinity;

    for (const w of roadWays) {
      let minSegDist = Infinity;
      let matchedSegBearing = null;

      for (let i = 0; i < w.geometry.length - 1; i++) {
        const a = w.geometry[i];
        const b = w.geometry[i + 1];
        const m = pointToSegmentMetrics(lat, lon, a.lat, a.lon, b.lat, b.lon);
        if (m.distMeters < minSegDist) {
          minSegDist = m.distMeters;
          matchedSegBearing = m.segBearing;
        }
      }

      if (minSegDist > 85) continue;

      let score = minSegDist;
      if (typeof heading === 'number' && !isNaN(heading) && matchedSegBearing !== null) {
        const diff = angleDiff(heading, matchedSegBearing);
        const alignedDiff = w.tags.oneway === 'yes' ? diff : Math.min(diff, 180 - diff);
        score += alignedDiff * 0.35;
      }
      if (['motorway', 'trunk', 'primary'].includes(w.tags.highway)) score -= 6;

      if (score < bestScore) {
        bestScore = score;
        matchedWay = w;
      }
    }

    if (matchedWay) {
      const t = matchedWay.tags;
      state.wayId = matchedWay.id;
      state.roadType = t.highway || 'road';
      state.roadRef = t.ref || '';
      const rawName = t.name || t.ref || 'Đường nội bộ';
      state.roadName = (t.ref && t.name && !t.name.includes(t.ref)) ? `${t.name} (${t.ref})` : rawName;
      state._lastWayTags = t;

      if (cfg.autoZone && Date.now() > (state.customZoneOverrideUntil || 0)) {
        const explicitSpeedNum = parseSpeedNumber(t.maxspeed);
        const corr = matchCorridorByCoordsOrTags(lat, lon, t);
        if (t['zone:maxspeed'] === 'VN:urban' || t['source:maxspeed'] === 'VN:urban') {
          cfg.isUrban = true;
        } else if (t['zone:maxspeed'] === 'VN:rural' || t['source:maxspeed'] === 'VN:rural') {
          cfg.isUrban = false;
        } else if (explicitSpeedNum && explicitSpeedNum >= 70) {
          cfg.isUrban = false;
        } else if (explicitSpeedNum && explicitSpeedNum <= 50 && ['trunk', 'primary', 'secondary'].includes(t.highway)) {
          cfg.isUrban = true;
        } else if (['motorway', 'trunk', 'primary'].includes(t.highway)) {
          const innerCityPlace = urbanPlaces.some(p => p.tags && (p.tags.place === 'city' || p.tags.place === 'town'));
          cfg.isUrban = corr ? corr.defaultUrban : innerCityPlace;
        } else {
          const resPolys = urbanPolys.filter(u => u.tags && u.tags.landuse === 'residential');
          cfg.isUrban = resPolys.length > 0 || t.highway === 'residential';
        }
      }

      recomputeLimitsFromTags(t);

      // Kiểm tra khúc cua gấp trên đoạn đường hiện tại
      const curveAlert = detectSharpCurveInWay(matchedWay.geometry, lat, lon, heading);
      if (curveAlert) {
        state.osmHazards.push(curveAlert);
      }

      state.upcomingSpeedLimit = null;
      if (typeof heading === 'number' && !isNaN(heading)) {
        for (const wAhead of roadWays) {
          if (wAhead.id === matchedWay.id) continue;
          const sameCorridor = (t.ref && wAhead.tags.ref === t.ref) || (t.name && wAhead.tags.name === t.name);
          if (!sameCorridor) continue;

          const midPt = wAhead.geometry[Math.floor(wAhead.geometry.length / 2)];
          const distAhead = Math.round(haversineMeters(lat, lon, midPt.lat, midPt.lon));
          if (distAhead < 60 || distAhead > 420) continue;

          const bearingAhead = calcBearing(lat, lon, midPt.lat, midPt.lon);
          if (angleDiff(heading, bearingAhead) > 40) continue;

          const aheadCalc = computeSpeedForWayTags(wAhead.tags, cfg.isUrban);
          if (aheadCalc.maxSpeed > 0 && aheadCalc.maxSpeed < state.maxSpeed) {
            state.upcomingSpeedLimit = {
              maxSpeed: aheadCalc.maxSpeed,
              distMeters: distAhead,
              roadName: state.roadName
            };
            break;
          }
        }
      }
    } else {
      applyOfflineCorridorFallback(lat, lon);
    }
    } finally {
      osmInFlight = false;
    }
  }

  function evaluateNearestHazard(lat, lon, heading) {
    let best = null;
    for (const h of state.osmHazards) {
      let dist = h.distMeters;
      if (typeof h.lat === 'number' && typeof h.lon === 'number') {
        dist = Math.round(haversineMeters(lat, lon, h.lat, h.lon));
        if (typeof heading === 'number' && !isNaN(heading) && dist > 30) {
          const b = calcBearing(lat, lon, h.lat, h.lon);
          if (angleDiff(heading, b) > 105) continue;
        }
      }
      if (dist > 320) continue;
      if (!best || dist < best.distMeters) {
        best = { kind: h.kind, title: h.title, distMeters: dist };
      }
    }
    state.nearestHazard = best;
  }

  function evaluateCustomPinsProximity(lat, lon, heading) {
    const vp = getVehicleProfile();

    let activeSign = null;
    let bestSignDist = Infinity;

    for (const pin of customPins) {
      if (pin.type === 'camera') continue;
      const dist = Math.round(haversineMeters(lat, lon, pin.lat, pin.lon));
      if (dist > 380) continue;

      if (typeof heading === 'number' && !isNaN(heading) && typeof pin.heading === 'number') {
        if (angleDiff(heading, pin.heading) > 75) continue;
      }

      if (pin.type === 'urban_in' && dist < 140) {
        cfg.isUrban = true;
        state.customZoneOverrideUntil = Date.now() + 15 * 60 * 1000;
      } else if (pin.type === 'urban_out' && dist < 140) {
        cfg.isUrban = false;
        state.customZoneOverrideUntil = Date.now() + 15 * 60 * 1000;
      } else if (pin.type === 'sign' && dist < bestSignDist) {
        bestSignDist = dist;
        activeSign = { ...pin, distMeters: dist };
      }
    }

    state.activeCustomSignOverride = activeSign;
    recomputeLimitsFromTags(state._lastWayTags || null);

    const allCams = getAllCamerasForMap();
    let closest = null;

    for (const cam of allCams) {
      const dist = Math.round(haversineMeters(lat, lon, cam.lat, cam.lon));
      if (dist > cfg.alertDistMeters) continue;

      if (typeof heading === 'number' && !isNaN(heading) && dist > 35) {
        const bearingToCam = calcBearing(lat, lon, cam.lat, cam.lon);
        if (angleDiff(heading, bearingToCam) > 110) continue;
      }

      const limitForVeh = cfg.vehicle === 'moto'
        ? (cam.limitMoto || (cfg.isDividedRoad ? vp.urbanDividedMax : vp.urbanUndividedMax))
        : (cam.limitCar || vp.nonUrbanUndividedMax);

      if (!closest || dist < closest.distMeters) {
        closest = {
          id: cam.id,
          name: cam.name,
          distMeters: dist,
          limit: limitForVeh,
          isUserPin: !!cam.isUserPin
        };
      }
    }
    state.nearestCamera = closest;
  }

  function speakAlertOnce(sig, text, speakFn) {
    if (!cfg.voiceEnabled || typeof speakFn !== 'function') return;
    const now = Date.now();
    if (sig === state.lastSpokenSig && now - state.lastSpokenAt < 26000) return;
    state.lastSpokenSig = sig;
    state.lastSpokenAt = now;
    speakFn(text, true);
  }

  async function onGpsUpdate({ lat, lon, speedKmh, heading }, speakFn) {
    if (typeof lat !== 'number' || typeof lon !== 'number') return;
    state.currentCoords = { lat, lon, heading };

    evaluateCustomPinsProximity(lat, lon, heading);
    evaluateNearestHazard(lat, lon, heading);

    const now = Date.now();
    const movedDist = state.lastQueryCoords
      ? haversineMeters(state.lastQueryCoords.lat, state.lastQueryCoords.lon, lat, lon)
      : 9999;

    if (!cfg.simActive && (movedDist > 120 || now - state.lastQueryTime > 12000)) {
      state.lastQueryCoords = { lat, lon };
      state.lastQueryTime = now;
      await fetchOsmSegmentData(lat, lon, heading);
      evaluateCustomPinsProximity(lat, lon, heading);
      evaluateNearestHazard(lat, lon, heading);
    }

    const vp = getVehicleProfile();

    if (state.maxSpeed === 0 && state.roadType === 'motorway') {
      speakAlertOnce('no_moto_highway', `Cảnh báo nguy hiểm! Tuyến phía trước là cao tốc cấm ${vp.shortName}. Hãy chuyển làn ra đường gom!`, speakFn);
    } else if (state.maxSpeed > 0 && speedKmh > state.maxSpeed) {
      speakAlertOnce(`overspeed_${state.maxSpeed}`, `Cảnh báo vượt tốc độ! Bạn đang chạy ${Math.round(speedKmh)} ki lô mét trên giờ, vượt giới hạn ${state.maxSpeed} của đoạn đường này.`, speakFn);
    } else if (state.maxSpeed > 0 && speedKmh >= state.maxSpeed - vp.warnBufferKmh && speedKmh > 25) {
      speakAlertOnce(`nearspeed_${state.maxSpeed}`, `Lưu ý tốc độ ${Math.round(speedKmh)}, sắp chạm giới hạn tối đa ${state.maxSpeed} ki lô mét trên giờ.`, speakFn);
    } else if (state.minSpeed > 0 && speedKmh > 10 && speedKmh < state.minSpeed) {
      speakAlertOnce(`underspeed_${state.minSpeed}`, `Lưu ý tốc độ tối thiểu trên tuyến này là ${state.minSpeed} ki lô mét trên giờ.`, speakFn);
    }

    if (state.upcomingSpeedLimit) {
      const up = state.upcomingSpeedLimit;
      speakAlertOnce(`upcoming_${up.maxSpeed}`, `Cảnh báo phía trước ${up.distMeters} mét giảm tốc độ tối đa còn ${up.maxSpeed} ki lô mét trên giờ.`, speakFn);
    }

    if (state.nearestCamera) {
      const c = state.nearestCamera;
      speakAlertOnce(`cam_${c.id}`, `Phía trước ${c.distMeters} mét có ${c.name}. Giới hạn tốc độ ${c.limit} ki lô mét trên giờ.`, speakFn);
    } else if (state.nearestHazard) {
      const h = state.nearestHazard;
      speakAlertOnce(`haz_${h.kind}`, `Lưu ý phía trước ${h.distMeters} mét có ${h.title}.`, speakFn);
    }

    notify();
  }

  function toggleSimulation(onStepCallback) {
    if (state.simTimer) {
      clearInterval(state.simTimer);
      state.simTimer = null;
      cfg.simActive = false;
      notify();
      return false;
    }
    cfg.simActive = true;

    const simSteps = [
      {
        lat: 10.4665, lon: 106.3482, speedKmh: 66, heading: 155,
        roadName: 'Quốc lộ 1A (QL1A)',
        tags: { highway: 'primary', ref: 'QL1A', name: 'Quốc lộ 1A', oneway: 'yes', lanes: '2', dual_carriageway: 'yes' },
        urban: false,
        upcoming: { maxSpeed: 60, distMeters: 320, roadName: 'Khu dân cư Tân Hương' },
        hazard: { kind: 'school', title: 'Khu vực Trường học & KCN phía trước', distMeters: 280 }
      },
      {
        lat: 10.4631, lon: 106.3496, speedKmh: 68, heading: 155,
        roadName: 'Quốc lộ 1A (QL1A)',
        tags: { highway: 'primary', ref: 'QL1A', name: 'Quốc lộ 1A', oneway: 'yes', lanes: '2', dual_carriageway: 'yes' },
        urban: false,
        upcoming: { maxSpeed: 60, distMeters: 160, roadName: 'Khu dân cư Tân Hương' },
        hazard: null
      },
      {
        lat: 10.4608, lon: 106.3507, speedKmh: 64, heading: 155,
        roadName: 'Quốc lộ 1A - KCN Tân Hương',
        tags: { highway: 'primary', ref: 'QL1A', name: 'Quốc lộ 1A', oneway: 'yes', lanes: '2', dual_carriageway: 'yes', lit: 'yes' },
        urban: true,
        upcoming: null,
        hazard: null
      },
      {
        lat: 10.4596, lon: 106.3512, speedKmh: 56, heading: 155,
        roadName: 'Quốc lộ 1A - KCN Tân Hương',
        tags: { highway: 'primary', ref: 'QL1A', name: 'Quốc lộ 1A', oneway: 'yes', lanes: '2', dual_carriageway: 'yes', lit: 'yes' },
        urban: true,
        upcoming: null,
        hazard: null
      }
    ];

    let idx = 0;
    const tick = () => {
      const s = simSteps[idx % simSteps.length];
      idx++;
      state.currentCoords = { lat: s.lat, lon: s.lon, heading: s.heading };
      state.roadName = s.roadName;
      state.osmLastStatus = 'ok';
      cfg.isUrban = s.urban;
      state._lastWayTags = s.tags;
      evaluateCustomPinsProximity(s.lat, s.lon, s.heading);
      state.upcomingSpeedLimit = s.upcoming;
      state.nearestHazard = s.hazard;
      if (typeof onStepCallback === 'function') onStepCallback(s);
      notify();
    };

    tick();
    state.simTimer = setInterval(tick, 3800);
    return true;
  }

  loadCfg();

  return {
    getConfig,
    setConfig,
    getState,
    getVehicleProfile,
    getCustomPins,
    getAllCamerasForMap,
    getTripHistory,
    getDecree168Fines,
    recordCompletedTrip,
    clearTripHistory,
    quickAddInstantCamera,
    addCustomPin,
    removeCustomPin,
    importCustomPinsJson,
    subscribe,
    onGpsUpdate,
    toggleSimulation,
    recomputeLimitsFromTags
  };
})();
const RoadRadarEngine = window.RoadRadarEngine;
