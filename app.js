// 백엔드 서버가 준비되면 아래 주소만 채워 넣으세요. (비워두면 테스트 데이터로 동작)
const API_BASE_URL = "";

// 상태별 표정, 색상, 행동 가이드 정의
const STATUS_CONFIG = {
  GOOD: {
    label: "좋음",
    face: "😊",
    color: "#10b981",
    summary: "공기가 매우 쾌적합니다. 실내외 활동에 제약이 없습니다.",
    guides: ["자연 환기를 권장합니다.", "공기청정기는 절전 모드로 유지하세요."],
  },
  NORMAL: {
    label: "보통",
    face: "🙂",
    color: "#3b82f6",
    summary: "무난한 공기질 상태입니다. 주기적인 환기를 권장합니다.",
    guides: ["하루 2~3회, 10분 정도 환기하세요.", "호흡기 민감군은 장시간 야외 활동을 주의하세요."],
  },
  BAD: {
    label: "나쁨",
    face: "😷",
    color: "#f59e0b",
    summary: "공기질이 나쁩니다. 실내 공기 정화가 필요합니다.",
    guides: ["창문을 닫고 자연 환기를 자제하세요.", "공기청정기를 강풍으로 가동하세요.", "외출 시 KF80 이상 마스크를 착용하세요."],
  },
  VERY_BAD: {
    label: "매우 나쁨",
    face: "🥵",
    color: "#ef4444",
    summary: "위험 수준입니다. 외출을 삼가고 실내 공기를 집중 관리하세요.",
    guides: ["모든 창문을 밀폐하세요.", "공기청정기를 최대 출력으로 가동하세요.", "불필요한 외출을 피하고 KF94 마스크를 착용하세요."],
  },
};

// 기기 목록 및 현재 선택 상태
let devices = [
  { id: "AIR-001", name: "공학관 314호" },
  { id: "AIR-002", name: "중앙 로비" },
];
let currentDeviceId = new URLSearchParams(window.location.search).get("device") || devices[0].id;
let currentRange = "1h";
let mainChartInstance = null;
let historyChartInstance = null;
let latestHistoryData = [];

// 초기 테스트 데이터
let mockCurrentData = {
  status: "GOOD",
  pm25: 12,
  pm10: 24,
  temp: 22.4,
  humidity: 46,
  timestamp: new Date().toISOString(),
};

// 초기화
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initTabs();
  initModals();
  initHistoryControls();
  renderDeviceOptions();
  updateDeviceHeader();
  fetchAndRenderCurrent();
  fetchAndRenderHistory(currentRange);

  // 5초마다 서버 데이터 자동 수신
  setInterval(fetchAndRenderCurrent, 5000);
});

// 1. 현재 공기질 데이터 수신 및 렌더링
async function fetchAndRenderCurrent() {
  let data = mockCurrentData;

  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/air-quality/current?device=${currentDeviceId}`);
      if (res.ok) data = await res.json();
    } catch (err) {
      console.error("서버 수신 실패:", err);
    }
  } else {
    data.timestamp = new Date().toISOString();
  }

  const cfg = STATUS_CONFIG[data.status] || STATUS_CONFIG.NORMAL;

  document.getElementById("status-face").textContent = cfg.face;
  const badge = document.getElementById("status-badge");
  badge.textContent = cfg.label;
  badge.style.backgroundColor = cfg.color;

  document.getElementById("status-summary").textContent = cfg.summary;
  document.getElementById("last-updated").textContent =
    `업데이트: ${new Date(data.timestamp).toLocaleTimeString()}`;

  document.getElementById("val-pm25").textContent = `${data.pm25} ㎍/㎥`;
  document.getElementById("val-pm10").textContent = `${data.pm10} ㎍/㎥`;
  document.getElementById("val-temp").textContent = `${data.temp} ℃`;
  document.getElementById("val-humidity").textContent = `${data.humidity} %`;

  const guideList = document.getElementById("guide-list");
  guideList.innerHTML = cfg.guides.map((g) => `<li>• ${g}</li>`).join("");
}

// 시연용 상태 테스트 버튼 핸들러
window.setMockStatus = function (status) {
  const presets = {
    GOOD: { pm25: 12, pm10: 24, temp: 22.4, humidity: 46 },
    NORMAL: { pm25: 28, pm10: 48, temp: 23.1, humidity: 50 },
    BAD: { pm25: 58, pm10: 88, temp: 24.0, humidity: 54 },
    VERY_BAD: { pm25: 94, pm10: 142, temp: 25.2, humidity: 60 },
  };
  mockCurrentData = { status, ...presets[status], timestamp: new Date().toISOString() };
  fetchAndRenderCurrent();
};

// 2. 이력 데이터 수신, 그래프 및 테이블 렌더링
async function fetchAndRenderHistory(range) {
  let rows = [];

  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/air-quality/history?device=${currentDeviceId}&range=${range}`);
      if (res.ok) rows = await res.json();
    } catch (err) {
      console.error("이력 조회 실패:", err);
    }
  } else {
    // 범위별 테스트 이력 데이터 생성
    const labels =
      range === "1h" ? ["10분전", "20분전", "30분전", "40분전", "50분전", "현재"]
      : range === "24h" ? ["00시", "04시", "08시", "12시", "16시", "20시"]
      : ["월", "화", "수", "목", "금", "토", "일"];

    rows = labels.map((time, idx) => {
      const pm25 = 15 + ((idx * 13) % 65);
      const status = pm25 <= 15 ? "GOOD" : pm25 <= 35 ? "NORMAL" : pm25 <= 75 ? "BAD" : "VERY_BAD";
      return { time, status, pm25, pm10: pm25 + 22, temp: (21 + idx * 0.4).toFixed(1), humidity: 45 + idx * 2 };
    });
  }

  latestHistoryData = rows;
  renderChart("mainChart", rows, "main");
  renderChart("historyChart", rows, "history");
  renderHistoryTable(rows);
}

function renderChart(canvasId, rows, type) {
  const ctx = document.getElementById(canvasId).getContext("2d");
  if (type === "main" && mainChartInstance) mainChartInstance.destroy();
  if (type === "history" && historyChartInstance) historyChartInstance.destroy();

  const instance = new Chart(ctx, {
    type: "line",
    data: {
      labels: rows.map((r) => r.time),
      datasets: [
        { label: "PM2.5", data: rows.map((r) => r.pm25), borderColor: "#10b981", tension: 0.35, fill: false },
        { label: "PM10", data: rows.map((r) => r.pm10), borderColor: "#3b82f6", tension: 0.35, fill: false },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" } },
    },
  });

  if (type === "main") mainChartInstance = instance;
  else historyChartInstance = instance;
}

function renderHistoryTable(rows) {
  const tbody = document.getElementById("history-tbody");
  tbody.innerHTML = rows
    .map(
      (r) => `
    <tr>
      <td>${r.time}</td>
      <td>${STATUS_CONFIG[r.status]?.label || r.status}</td>
      <td>${r.pm25} ㎍/㎥</td>
      <td>${r.pm10} ㎍/㎥</td>
      <td>${r.temp} ℃</td>
      <td>${r.humidity} %</td>
    </tr>`
    )
    .join("");
}

// 3. 탭 및 이력 필터, CSV 다운로드
function initTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`view-${btn.dataset.tab}`).classList.add("active");
    });
  });
}

function initHistoryControls() {
  document.querySelectorAll(".range-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".range-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentRange = btn.dataset.range;
      fetchAndRenderHistory(currentRange);
    });
  });

  document.getElementById("btn-export-csv").addEventListener("click", () => {
    const header = "시각,상태,PM2.5,PM10,온도,습도\n";
    const body = latestHistoryData
      .map((r) => `${r.time},${STATUS_CONFIG[r.status]?.label},${r.pm25},${r.pm10},${r.temp},${r.humidity}`)
      .join("\n");
    const blob = new Blob(["\uFEFF" + header + body], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `air-history-${currentDeviceId}-${currentRange}.csv`;
    link.click();
  });
}

// 4. QR코드 및 설정 모달
function initModals() {
  const modalQr = document.getElementById("modal-qr");
  const modalSettings = document.getElementById("modal-settings");

  document.getElementById("btn-qr").addEventListener("click", () => {
    modalQr.classList.remove("hidden");
    generateQrCode(document.getElementById("qr-device-select").value);
  });

  document.getElementById("btn-settings").addEventListener("click", () => {
    modalSettings.classList.remove("hidden");
  });

  document.querySelectorAll(".modal-close").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.close).classList.add("hidden");
    });
  });

  document.getElementById("qr-device-select").addEventListener("change", (e) => {
    generateQrCode(e.target.value);
  });

  document.getElementById("btn-apply-device").addEventListener("click", () => {
    currentDeviceId = document.getElementById("qr-device-select").value;
    const url = new URL(window.location.href);
    url.searchParams.set("device", currentDeviceId);
    window.history.replaceState({}, "", url);
    updateDeviceHeader();
    fetchAndRenderCurrent();
    fetchAndRenderHistory(currentRange);
    modalQr.classList.add("hidden");
  });

  document.getElementById("btn-add-device").addEventListener("click", () => {
    const id = document.getElementById("new-device-id").value.trim();
    const name = document.getElementById("new-device-name").value.trim();
    if (!id || !name) return alert("기기 ID와 설치 위치를 모두 입력해 주세요.");
    devices.push({ id, name });
    document.getElementById("new-device-id").value = "";
    document.getElementById("new-device-name").value = "";
    renderDeviceOptions();
  });

  document.getElementById("contact-form").addEventListener("submit", (e) => {
    e.preventDefault();
    alert("문의가 정상적으로 접수되었습니다.");
    e.target.reset();
  });
}

function generateQrCode(deviceId) {
  const box = document.getElementById("qrcode-box");
  box.innerHTML = "";
  const targetUrl = `${window.location.origin}${window.location.pathname}?device=${encodeURIComponent(deviceId)}`;
  new QRCode(box, { text: targetUrl, width: 160, height: 160 });
  document.getElementById("qr-url-text").textContent = targetUrl;
}

function renderDeviceOptions() {
  const select = document.getElementById("qr-device-select");
  select.innerHTML = devices
    .map((d) => `<option value="${d.id}" ${d.id === currentDeviceId ? "selected" : ""}>${d.id} (${d.name})</option>`)
    .join("");

  const list = document.getElementById("device-list");
  list.innerHTML = devices
    .map((d) => `<li><span><strong>${d.id}</strong> · ${d.name}</span></li>`)
    .join("");
}

function updateDeviceHeader() {
  const found = devices.find((d) => d.id === currentDeviceId);
  const label = found ? `${found.id} (${found.name})` : currentDeviceId;
  document.getElementById("current-device-label").textContent = `기기: ${label}`;
}

// 5. 테마 전환 (라이트 / 다크 / 크리스마스)
function initTheme() {
  const saved = localStorage.getItem("airsense-theme") || "light";
  applyTheme(saved);

  document.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.themeSet));
  });
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("airsense-theme", theme);

  document.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.themeSet === theme);
  });

  toggleSnow(theme === "christmas");
}

function toggleSnow(enable) {
  const container = document.getElementById("snow-container");
  container.innerHTML = "";
  if (!enable) return;

  for (let i = 0; i < 28; i++) {
    const flake = document.createElement("span");
    flake.className = "snowflake";
    flake.textContent = "❄";
    flake.style.left = `${Math.random() * 100}vw`;
    flake.style.fontSize = `${10 + Math.random() * 14}px`;
    flake.style.animationDuration = `${4 + Math.random() * 6}s`;
    flake.style.animationDelay = `${Math.random() * 4}s`;
    container.appendChild(flake);
  }
}