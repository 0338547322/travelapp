/* ==========================================================================
   PHUOTNAV AI ULTRA — 100% OPENSTREETMAP SEGMENT-AWARE SPEED & CAMERA RADAR
   Pure OpenStreetMap (Overpass API) — No Google/TomTom/HERE API Keys Required!
   ========================================================================== */

const VEHICLE_PROFILES = {
  moto: {
    id: 'moto',
    icon: '🛵',
    name: 'Xe máy',
    shortName: 'Xe máy',
    // Quy chuẩn Thông tư 38/2019 & 38/2024/TT-BGTVT:
    urbanUndividedMax: 50,   // Trong khu đông dân cư: đường 2 chiều không dải phân cách
    urbanDividedMax: 60,     // Trong khu đông dân cư: đường đôi có dải phân cách / 1 chiều >= 2 làn
    nonUrbanUndividedMax: 60,// Ngoài khu đông dân cư: đường 2 chiều không dải phân cách
    nonUrbanDividedMax: 70,  // Ngoài khu đông dân cư: đường đôi có dải phân cách / 1 chiều >= 2 làn (QL1A...)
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

// Danh sách điểm camera phạt nguội & bắn tốc độ cố định tại VN (bổ sung cho node highway=speed_camera trên OSM)
const VN_BUILTIN_CAMERAS = [
  { id: 'cam_1', lat: 10.8985, lon: 106.7685, name: 'Camera phạt nguội Ngã tư Bình Thung / QL1K', limitMoto: 50, limitCar: 60 },
  { id: 'cam_2', lat: 10.9462, lon: 106.8643, name: 'Camera giám sát tốc độ Ngã ba Trị An - QL1A', limitMoto: 50, limitCar: 60 },
  { id: 'cam_3', lat: 10.9589, lon: 107.0715, name: 'Điểm kiểm tra tốc độ Dầu Giây - Đầu QL20', limitMoto: 50, limitCar: 60 },
  { id: 'cam_4', lat: 11.1636, lon: 107.2564, name: 'Camera khu đông dân cư Cầu La Ngà - QL20', limitMoto: 50, limitCar: 60 },
  { id: 'cam_5', lat: 11.2781, lon: 107.4328, name: 'Điểm bắn tốc độ TT. Tân Phú - Đồng Nai (QL20)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_6', lat: 11.4258, lon: 107.6382, name: 'Trạm CSGT Madagui & Camera Đèo Chuối - QL20', limitMoto: 50, limitCar: 60 },
  { id: 'cam_7', lat: 11.5480, lon: 107.8077, name: 'Camera phạt nguội Trung tâm TP. Bảo Lộc - QL20', limitMoto: 50, limitCar: 60 },
  { id: 'cam_8', lat: 11.6742, lon: 108.0561, name: 'Điểm bắn tốc độ Di Linh - QL20', limitMoto: 50, limitCar: 60 },
  { id: 'cam_9', lat: 11.7519, lon: 108.2734, name: 'Camera khu dân cư Đức Trọng - Liên Nghĩa', limitMoto: 50, limitCar: 60 },
  { id: 'cam_10', lat: 11.8954, lon: 108.4352, name: 'Camera chân đèo Prenn / Mimosa - Cửa ngõ Đà Lạt', limitMoto: 50, limitCar: 50 },
  { id: 'cam_11', lat: 11.9404, lon: 108.4381, name: 'Camera nút giao Trần Quốc Toản - Hồ Xuân Hương', limitMoto: 40, limitCar: 50 },
  { id: 'cam_12', lat: 11.8251, lon: 108.5812, name: 'Điểm kiểm soát tốc độ Cầu Đất - Trạm Hành (QL20)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_13', lat: 11.7124, lon: 108.6651, name: 'Cảnh báo đèo Ngoạn Mục - Giới hạn tốc độ đổ đèo', limitMoto: 40, limitCar: 40 },
  { id: 'cam_14', lat: 11.5643, lon: 108.9886, name: 'Camera phạt nguội Phan Rang - Tháp Chàm (QL1A)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_15', lat: 11.3348, lon: 108.8872, name: 'Camera bắn tốc độ Cà Ná - Ninh Thuận (QL1A)', limitMoto: 70, limitCar: 90 },
  { id: 'cam_16', lat: 11.1842, lon: 108.6915, name: 'Camera Liên Hương - Tuy Phong (QL1A)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_17', lat: 10.9332, lon: 108.2872, name: 'Điểm kiểm tra tốc độ Mũi Né - Võ Nguyên Giáp', limitMoto: 60, limitCar: 60 },
  { id: 'cam_18', lat: 10.8921, lon: 108.0543, name: 'Camera Hàm Kiệm - Phan Thiết (QL1A)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_19', lat: 10.8235, lon: 107.7612, name: 'Camera Hàm Tân - Bình Thuận (QL1A)', limitMoto: 50, limitCar: 60 },
  { id: 'cam_20', lat: 10.9284, lon: 107.4018, name: 'Camera Xuân Lộc - Đồng Nai (QL1A)', limitMoto: 50, limitCar: 60 },
  // Tuyến Tiền Giang - Đồng Tháp (Tân Hương - Mỹ Tho - Trung Lương)
  { id: 'cam_21', lat: 10.4285, lon: 106.3682, name: 'Camera phạt nguội Ngã tư Đồng Tâm / QL1A Tiền Giang', limitMoto: 60, limitCar: 60 },
  { id: 'cam_22', lat: 10.4592, lon: 106.3514, name: 'Camera KCN Tân Hương - Châu Thành (QL1A)', limitMoto: 60, limitCar: 60 },
  { id: 'cam_23', lat: 10.3912, lon: 106.2145, name: 'Camera Cai Lậy - Tiền Giang (QL1A)', limitMoto: 50, limitCar: 60 }
];

// Danh sách các Endpoint Overpass API dự phòng để chống nghẽn mạng
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];

const RoadRadarEngine = (() => {
  const STORAGE_CFG_KEY = 'phuotnav_osm_radar_cfg_v2';
  let cfg = {
    vehicle: 'moto',        // 'moto' | 'car' | 'truck'
    autoZone: true,         // Tự động nhận diện Khu đông dân cư vs Ngoài đô thị từ bản đồ OSM
    isUrban: true,          // Trạng thái khu vực hiện tại (tự cập nhật khi autoZone=true)
    isDividedRoad: false,   // Đường đôi có dải phân cách cứng / >=2 làn cùng chiều
    alertDistMeters: 450,   // Khoảng cách báo sớm camera phía trước (m)
    voiceEnabled: true,
    simActive: false
  };

  let state = {
    roadName: 'Đang khóa đoạn đường trên OpenStreetMap...',
    roadRef: '',
    roadType: 'road',
    wayId: null,
    maxSpeed: 50,
    minSpeed: 0,
    sourceLabel: 'OSM: Đang khởi tạo...',
    roadStructureLabel: 'Chưa xác định kết cấu làn',
    upcomingSpeedLimit: null, // { maxSpeed, distMeters, roadName } nếu đoạn đường nối tiếp phía trước đổi biển tốc độ!
    nearestCamera: null,      // { id, name, distMeters, limit }
    osmCameras: [],
    osmLastStatus: 'ready',   // 'ready' | 'fetching' | 'ok' | 'offline'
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
    recomputeLimitsFromTags(null);
  }

  function saveCfg() {
    try {
      localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(cfg));
    } catch (e) {}
  }

  function setConfig(patch) {
    cfg = { ...cfg, ...patch };
    saveCfg();
    recomputeLimitsFromTags(state._lastWayTags || null);
    notify();
  }

  function getConfig() { return { ...cfg }; }
  function getState() { return { ...state }; }
  function subscribe(fn) { listeners.push(fn); }
  function notify() { listeners.forEach(fn => { try { fn(getState(), getConfig()); } catch (e) {} }); }

  function getVehicleProfile() {
    return VEHICLE_PROFILES[cfg.vehicle] || VEHICLE_PROFILES.moto;
  }

  // Các hàm hình học tính khoảng cách từ điểm GPS tới đoạn thẳng trên OSM Way và góc lệch hướng đi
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

  // Tính khoảng cách ngắn nhất từ điểm P(lat,lon) tới đoạn thẳng AB trên OSM way + hướng của đoạn AB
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

  // Đánh giá xem một OSM Way có phải đường đôi có dải phân cách cứng / >=2 làn một chiều hay không
  function detectDividedStructure(tags) {
    if (!tags) return cfg.isDividedRoad;
    if (tags.dual_carriageway === 'yes' || tags.divider === 'yes' || tags.separation === 'yes') return true;
    const lanes = parseInt(tags.lanes, 10) || 0;
    if (tags.oneway === 'yes') {
      // Trên OSM, quốc lộ/trục chính có dải phân cách cứng thường được vẽ thành 2 way tách biệt mỗi chiều oneway=yes
      if (lanes >= 2) return true;
      if (['trunk', 'primary', 'secondary'].includes(tags.highway)) return true;
    }
    if (lanes >= 4 && tags.oneway !== 'yes') return true;
    return false;
  }

  // Parse số tốc độ từ chuỗi OSM (VD: "70", "60 km/h", "VN:urban" -> null)
  function parseSpeedNumber(raw) {
    if (!raw) return null;
    const m = String(raw).match(/^(\d{2,3})/);
    return m ? parseInt(m[1], 10) : null;
  }

  // Tính tốc độ tối đa/tối thiểu chính xác theo thẻ của đoạn đường OSM + loại phương tiện
  function computeSpeedForWayTags(tags, isUrbanOverride) {
    const vp = getVehicleProfile();
    const urban = typeof isUrbanOverride === 'boolean' ? isUrbanOverride : cfg.isUrban;
    const divided = tags ? detectDividedStructure(tags) : cfg.isDividedRoad;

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

    // 1. Kiểm tra đường cao tốc (motorway / motorway_link)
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

    // 2. Ưu tiên thẻ tốc độ riêng cho từng loại xe gắn trực tiếp trên đoạn đường OSM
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

    // 3. Nếu OSM gắn maxspeed chung (thường gắn theo biển tốc độ ô tô con trên QL1A/QL20)
    if (explicitGeneralSpeed) {
      // Nếu biển báo đoạn đường <= 60 (đoạn hạn chế tốc độ qua cầu/ngã tư/đô thị) -> áp dụng chung cho mọi xe
      if (explicitGeneralSpeed <= 60) {
        return {
          maxSpeed: explicitGeneralSpeed,
          minSpeed: explicitMinSpeed,
          divided,
          source: `Biển báo đoạn đường OSM (${explicitGeneralSpeed} km/h)`
        };
      }
      // Nếu biển báo đoạn đường là 70, 80, 90 (ngoài đô thị) -> quy đổi đúng theo luật VN cho từng loại xe!
      if (cfg.vehicle === 'moto') {
        // Trên QL1A ngoài đô thị: nếu biển 90 (đường đôi có dải phân cách) -> xe máy 70; nếu biển 80 (đường 2 chiều không dải) -> xe máy 60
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
      // Ô tô con lấy trực tiếp biển báo trên đoạn đường OSM
      return {
        maxSpeed: explicitGeneralSpeed,
        minSpeed: explicitMinSpeed,
        divided,
        source: `Biển báo đoạn đường OSM (${explicitGeneralSpeed} km/h)`
      };
    }

    // 4. Đoạn đường OSM chưa gắn thẻ số maxspeed -> tự tính từ kết cấu làn đường (divided) + vùng đô thị (urban) trên OSM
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

  // Truy vấn OpenStreetMap Overpass API:
  // Lấy hình học đầy đủ (`out body geom`) của các đoạn đường trong bán kính 450m + vùng dân cư + camera tốc độ
  async function fetchOsmSegmentData(lat, lon, heading) {
    state.osmLastStatus = 'fetching';
    const query = `[out:json][timeout:7];(
      way(around:450,${lat},${lon})["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential)$"];
      node(around:700,${lat},${lon})["highway"="speed_camera"];
      way(around:120,${lat},${lon})["landuse"~"^(residential|commercial|retail|industrial)$"];
      node(around:1200,${lat},${lon})["place"~"^(city|town|suburb)$"];
    );out body geom;`;

    let data = null;
    for (const ep of OVERPASS_ENDPOINTS) {
      try {
        const res = await fetch(ep, {
          method: 'POST',
          body: 'data=' + encodeURIComponent(query)
        });
        if (res.ok) {
          data = await res.json();
          if (data && Array.isArray(data.elements)) break;
        }
      } catch (e) {}
    }

    if (!data || !Array.isArray(data.elements)) {
      state.osmLastStatus = 'offline';
      return;
    }
    state.osmLastStatus = 'ok';

    const vp = getVehicleProfile();
    const roadWays = data.elements.filter(el => el.type === 'way' && el.tags && el.tags.highway && Array.isArray(el.geometry));
    const camNodes = data.elements.filter(el => el.type === 'node' && el.tags && el.tags.highway === 'speed_camera');
    const urbanPolys = data.elements.filter(el => el.type === 'way' && el.tags && el.tags.landuse);
    const urbanPlaces = data.elements.filter(el => el.type === 'node' && el.tags && el.tags.place);

    // 1. Cập nhật camera phạt nguội từ node OSM
    if (camNodes.length) {
      state.osmCameras = camNodes.map(n => ({
        id: 'osm_' + n.id,
        lat: n.lat,
        lon: n.lon,
        name: n.tags.name || 'Camera phạt nguội (OpenStreetMap)',
        limitMoto: parseSpeedNumber(n.tags.maxspeed) || vp.urbanDividedMax,
        limitCar: parseSpeedNumber(n.tags.maxspeed) || vp.nonUrbanUndividedMax
      }));
    }

    // 2. Khớp tọa độ GPS + Hướng di chuyển (Heading) vào đúng đoạn đường (Road Segment) trên OSM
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

      if (minSegDist > 45) continue; // Chỉ xét các đoạn đường nằm trong 45m quanh xe

      // Tính điểm khớp: ưu tiên đoạn đường gần nhất + cùng phương di chuyển với xe
      let score = minSegDist;
      if (typeof heading === 'number' && !isNaN(heading) && matchedSegBearing !== null) {
        const diff = angleDiff(heading, matchedSegBearing);
        const alignedDiff = w.tags.oneway === 'yes' ? diff : Math.min(diff, 180 - diff);
        score += alignedDiff * 0.35;
      }
      // Ưu tiên nhẹ trục đường chính hơn đường gom/hẻm khi khoảng cách tương đương
      if (['motorway', 'trunk', 'primary'].includes(w.tags.highway)) score -= 4;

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

      // 3. Tự động nhận diện Khu đông dân cư vs Ngoài đô thị từ dữ liệu OSM (nếu bật autoZone)
      if (cfg.autoZone) {
        if (t['zone:maxspeed'] === 'VN:urban' || t['source:maxspeed'] === 'VN:urban') {
          cfg.isUrban = true;
        } else if (t['zone:maxspeed'] === 'VN:rural' || t['source:maxspeed'] === 'VN:rural') {
          cfg.isUrban = false;
        } else {
          // Dựa vào vùng dân cư (landuse=residential/commercial), đèn đường (lit=yes) và mật độ đô thị trên OSM
          const hasUrbanEvidence = urbanPolys.length > 0 || urbanPlaces.length > 0 || t.lit === 'yes' || t.highway === 'residential';
          cfg.isUrban = hasUrbanEvidence;
        }
      }

      recomputeLimitsFromTags(t);

      // 4. Quét trước 400m phía trước theo hướng xe chạy xem đoạn đường nối tiếp có giảm tốc độ không!
      state.upcomingSpeedLimit = null;
      if (typeof heading === 'number' && !isNaN(heading)) {
        for (const wAhead of roadWays) {
          if (wAhead.id === matchedWay.id) continue;
          // Kiểm tra xem đoạn đường phía trước có cùng tên/mã quốc lộ (VD cùng QL1A) nhưng khác tốc độ
          const sameCorridor = (t.ref && wAhead.tags.ref === t.ref) || (t.name && wAhead.tags.name === t.name);
          if (!sameCorridor) continue;

          const midPt = wAhead.geometry[Math.floor(wAhead.geometry.length / 2)];
          const distAhead = Math.round(haversineMeters(lat, lon, midPt.lat, midPt.lon));
          if (distAhead < 60 || distAhead > 420) continue;

          const bearingAhead = calcBearing(lat, lon, midPt.lat, midPt.lon);
          if (angleDiff(heading, bearingAhead) > 40) continue; // Phải nằm ngay phía trước mũi xe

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
    }
  }

  function scanNearbyCameras(lat, lon, heading) {
    const vp = getVehicleProfile();
    const allCams = [...VN_BUILTIN_CAMERAS, ...state.osmCameras];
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
          limit: limitForVeh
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

    scanNearbyCameras(lat, lon, heading);

    const now = Date.now();
    const movedDist = state.lastQueryCoords
      ? haversineMeters(state.lastQueryCoords.lat, state.lastQueryCoords.lon, lat, lon)
      : 9999;

    if (movedDist > 120 || now - state.lastQueryTime > 12000) {
      state.lastQueryCoords = { lat, lon };
      state.lastQueryTime = now;
      await fetchOsmSegmentData(lat, lon, heading);
      scanNearbyCameras(lat, lon, heading);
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
    }

    notify();
  }

  // Mô phỏng thực tế trên Quốc lộ 1A (từ đoạn ngoài khu dân cư có dải phân cách 70 km/h -> vào khu dân cư KCN Tân Hương có camera 60 km/h)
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
        lat: 10.4665, lon: 106.3482, speedKmh: 66,
        roadName: 'Quốc lộ 1A (QL1A)',
        tags: { highway: 'primary', ref: 'QL1A', name: 'Quốc lộ 1A', oneway: 'yes', lanes: '2', dual_carriageway: 'yes' },
        urban: false,
        upcoming: { maxSpeed: 60, distMeters: 320, roadName: 'Khu dân cư Tân Hương' }
      },
      {
        lat: 10.4631, lon: 106.3496, speedKmh: 68,
        roadName: 'Quốc lộ 1A (QL1A)',
        tags: { highway: 'primary', ref: 'QL1A', name: 'Quốc lộ 1A', oneway: 'yes', lanes: '2', dual_carriageway: 'yes' },
        urban: false,
        upcoming: { maxSpeed: 60, distMeters: 160, roadName: 'Khu dân cư Tân Hương' }
      },
      {
        lat: 10.4608, lon: 106.3507, speedKmh: 64,
        roadName: 'Quốc lộ 1A - KCN Tân Hương',
        tags: { highway: 'primary', ref: 'QL1A', name: 'Quốc lộ 1A', oneway: 'yes', lanes: '2', dual_carriageway: 'yes', lit: 'yes' },
        urban: true,
        upcoming: null
      },
      {
        lat: 10.4596, lon: 106.3512, speedKmh: 56,
        roadName: 'Quốc lộ 1A - KCN Tân Hương',
        tags: { highway: 'primary', ref: 'QL1A', name: 'Quốc lộ 1A', oneway: 'yes', lanes: '2', dual_carriageway: 'yes', lit: 'yes' },
        urban: true,
        upcoming: null
      }
    ];

    let idx = 0;
    const tick = () => {
      const s = simSteps[idx % simSteps.length];
      idx++;
      state.roadName = s.roadName;
      state.osmLastStatus = 'ok';
      cfg.isUrban = s.urban;
      state._lastWayTags = s.tags;
      recomputeLimitsFromTags(s.tags);
      state.upcomingSpeedLimit = s.upcoming;
      scanNearbyCameras(s.lat, s.lon, 155);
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
    subscribe,
    onGpsUpdate,
    toggleSimulation,
    recomputeLimitsFromTags
  };
})();
