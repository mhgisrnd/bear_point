// public/js/obs/obsRegister.js
// 관측점 등록 팝업 모듈

window.createObsRegisterModule = function createObsRegisterModule({
  statusEl,
  updateRegistrationPreview,
  onClose,
  onObservationSaved,
  onGpsToggle,   // GPS ON/OFF 토글 클릭 시 실제 GPS를 켜고 끄는 콜백
  onManualPreview, // 수동 좌표 입력 시 지도 프리뷰를 갱신하는 콜백
  onLiveDirectionPreview, // GPS 좌표와 방향각에 따른 관측선 갱신
  onHistoryChange,
  onHistoryClose,
  onMapCoordinate, // 맵 클릭으로 좌표 선택 시 호출되는 콜백
  onDefaultManualCoordinate // 등록 폼 기본 좌표를 계산하는 콜백
}) {
  var registerBoxEl = document.getElementById("register-box");
  var btnRegisterClose = document.getElementById("btn-register-close");
  var btnRegisterRestore = document.getElementById("btn-register-restore");
  var btnRegisterPeek = document.getElementById("btn-register-peek");
  var btnDetAdd = document.getElementById("btn-det-add");
  var btnDetRemove = document.getElementById("btn-det-remove");
  var btnDetToggle = document.getElementById("btn-det-toggle");
  var detectorFieldsEl = document.getElementById("det-fields");
  var detectorSummaryEl = document.getElementById("det-summary");
  var detListEl = document.getElementById("det-list");
  var detectorStrengthEl = document.getElementById("reg-detector-strength");
  var originalDetectors = [];
  var obsRegFormEl = document.getElementById("obs-reg-form");
  var regPlaceEl = document.getElementById("reg-place");
  var regAdminRegionEl = document.getElementById("reg-admin-region");
  var regionField = window.createEditableRegionField(regAdminRegionEl);
  var isSubmitting = false;
  var sdrReturn = null;
  var sdrFrequencyHz = null;
  var sdrSourceEl = document.getElementById("reg-sdr-source");
  function clearSdrContext() {
    sdrReturn = null;
    sdrFrequencyHz = null;
    if (sdrSourceEl) { sdrSourceEl.hidden = true; sdrSourceEl.textContent = ""; }
    if (regBearEl) regBearEl.readOnly = false;
    if (btnBearFind) btnBearFind.disabled = false;
  }

  function clearBoundaryLookup() {
    regionField.reset();
  }

  function refreshBoundary(lat, lng) {
    if (!isRegisterPopupVisible()) return;
    regionField.update(lat, lng, { preserveManual: latestLive.isGpsActive });
  }

  async function attachBoundary(observation) {
    observation.adminRegion = await regionField.resolve(observation.lat, observation.lng);
  }
  var regOwnerEl = document.getElementById("reg-owner");
  var regTeamEl = document.getElementById("reg-team");
  var regTeamSelectEl = document.getElementById("reg-team-select");
  var regCoordEl = document.getElementById("reg-coord");
  var regHeadingEl = document.getElementById("reg-heading");
  var headingTiltNoticeEl = document.getElementById("reg-heading-tilt-notice");
  var latestHeadingTilted = false;
  var regBearEl = document.getElementById("reg-bear");
  var regFrequencyEl = document.getElementById("reg-frequency");
  var historyButtonEl = document.getElementById("btn-register-history");
  var historyOn = true;
  var historyCode = "";
  var historyTimer;
  function refreshEditorHistory(immediate) {
    clearTimeout(historyTimer);
    var code = String(regBearEl?.value || "").trim();
    if (code !== historyCode) { historyCode = code; historyOn = true; }
    if (historyButtonEl) historyButtonEl.setAttribute("aria-pressed", String(historyOn));
    if (typeof onHistoryChange !== "function") return;
    if (!historyOn || !code || immediate) onHistoryChange(code, historyOn);
    else { onHistoryChange("", false); historyTimer = setTimeout(function () { onHistoryChange(code, true); }, 500); }
  }
  var frequencyNoticeEl = document.getElementById("reg-frequency-notice");
  var strengthNoticeEl = document.getElementById("reg-strength-notice");
  var frequencyCode = "";
  var btnBearFind = document.getElementById("btn-bear-find");
  var bearPickerEl = document.getElementById("bear-picker");
  var bearPickerSearchEl = document.getElementById("bear-picker-search");
  var bearPickerCountEl = document.getElementById("bear-picker-count");
  var bearPickerSortEl = bearPickerEl ? bearPickerEl.querySelector(".bear-picker__sort") : null;
  var bearPickerListEl = document.getElementById("bear-picker-list");
  var bearPickerConfirmEl = document.getElementById("bear-picker-confirm");
  var bearPickerCancelEl = document.getElementById("bear-picker-cancel");
  var bearPickerCloseEl = document.getElementById("bear-picker-close");
  var btnGpsToggle = document.getElementById("btn-gps-toggle");
  var gpsToggleRowEl = btnGpsToggle ? btnGpsToggle.closest(".obs-reg-gps-toggle-row") : null;
  var registerHeaderEl = registerBoxEl ? registerBoxEl.querySelector(".obs-register-header") : null;
  var registerBodyEl = registerBoxEl ? registerBoxEl.querySelector(".obs-register-body") : null;
  var registerTitleEl = registerHeaderEl ? registerHeaderEl.querySelector("h2") : null;
  var btnRegSubmit = document.getElementById("btn-reg-submit");
  var btnRegCancel = document.getElementById("btn-reg-cancel");

  var MAX_DET = 3;
  var isPeekMode = false;
  var isDragging = false;
  var dragOffsetX = 0;
  var dragOffsetY = 0;
  var latestLive = {
    lat: null,
    lng: null,
    heading: null,
    isGpsActive: false
  };
  var formMode = "create";
  var editingObservationId = null;
  var editingTeamRecord = null;
  var editingRevision = null;
  var editBaseline = null;
  var isRestoringEdit = false;
  var suppressCloseCallback = false;
  var DETECTOR_STRENGTH_OPTIONS = ["미약", "감1", "감2", "감3", "P1", "P2", "P3", "P4", "P5", "P6", "P7", "P8", "P9", "P10"];
  var DEFAULT_MANUAL_LAT = 35.326459;
  var DEFAULT_MANUAL_LNG = 127.637712;
  var DEFAULT_MANUAL_HEADING = 0;
  var LAST_OWNER_STORAGE_KEY = "bearpoint.lastRegisteredOwner";

  var BEAR_ENTITIES_SNAPSHOT_URL = "json/bear-entities.json";
  var BEAR_ENTITIES_CACHE_KEY = "bearpoint.bearEntities";
  var bearEntityItems = [];
  var selectedBearCode = "";
  var bearSortKey = "bearCode";
  var bearSortDirection = "asc";
  var bearCodeCollator = new Intl.Collator("ko", { numeric: true, sensitivity: "base" });

  var DET_ROW_TEMPLATE =
    '<tr class="det-row">' +
      '<td>' +
        '<input class="obs-reg-input obs-reg-input--det det-name-input" type="text" placeholder="직접 입력" />' +
      '</td>' +
      '<td>' +
        '<select class="obs-reg-select obs-reg-select--det det-strength-select">' +
          '<option value="">-- 선택 --</option>' +
        '</select>' +
      '</td>' +
    '</tr>';

  var DET_EMPTY_ROW_TEMPLATE =
    '<tr class="det-row-empty">' +
      '<td colspan="2">감지기가 없습니다. + 버튼으로 추가하세요.</td>' +
    '</tr>';

  function highlightStatusOnce() {
    if (typeof window.__bpTriggerStatusHighlight === "function") {
      window.__bpTriggerStatusHighlight();
    }
  }

  function triggerLightErrorVibration() {
    // client-ol.js에서 전역로 노출한 Haptics 함수를 사용한다.
    // 부재 시 navigator.vibrate 폴백 (Haptics는 터치 없이도 동작하지만
    // 이 오류는 반드시 버튼 탭 후 발생하므로 폴백도 정상 동작한다)
    if (typeof window.__bpTriggerHapticImpact === "function") {
      window.__bpTriggerHapticImpact("LIGHT");
      return;
    }
    // 최종 폴백: Haptics 노출 전 또는 브라우저 환경
    if (typeof window.navigator !== "undefined" && window.navigator && typeof window.navigator.vibrate === "function") {
      try {
        const vibrateMs = (window.__bpVibrateConfig && window.__bpVibrateConfig.FEEDBACK) || 22;
        window.navigator.vibrate(vibrateMs);
      } catch (error) {}
    }
  }

  function syncGpsToggleModeUi() {
    if (gpsToggleRowEl) {
      gpsToggleRowEl.style.display = "";
    }
  }

  // 감지기 select 옵션을 렌더링하고 기존 선택값을 유지한다.
  function fillSelectOptions(selectEl, options, preferredValue) {
    if (!selectEl) return;

    var selectedValue = String(
      preferredValue != null ? preferredValue : (selectEl.value || "")
    ).trim();

    var optionValues = Array.isArray(options) ? options : [];
    var seen = Object.create(null);
    var uniqueValues = [];

    for (var i = 0; i < optionValues.length; i += 1) {
      var value = String(optionValues[i] || "").trim();
      if (!value || seen[value]) continue;
      seen[value] = true;
      uniqueValues.push(value);
    }

    selectEl.innerHTML = selectEl === detectorStrengthEl ? '<option value="">감도 선택</option>' : '<option value="">-- 선택 --</option>';
    for (var j = 0; j < uniqueValues.length; j += 1) {
      var option = document.createElement("option");
      option.value = uniqueValues[j];
      option.textContent = uniqueValues[j];
      selectEl.appendChild(option);
    }

    if (selectedValue && !seen[selectedValue]) {
      var legacyOption = document.createElement("option");
      legacyOption.value = selectedValue;
      legacyOption.textContent = selectedValue;
      selectEl.appendChild(legacyOption);
    }

    selectEl.value = selectedValue;
  }

  // 감지기 입력행의 select 옵션 연결을 항상 유지한다.
  function ensureDetectorRowAutocomplete() {
    if (!detListEl) return;
    var rows = detListEl.querySelectorAll(".det-row");
    for (var i = 0; i < rows.length; i += 1) {
      var strengthSelect = rows[i].querySelector(".det-strength-select");
      var presetStrength = strengthSelect ? strengthSelect.getAttribute("data-value") : "";

      fillSelectOptions(strengthSelect, DETECTOR_STRENGTH_OPTIONS, presetStrength);

      if (strengthSelect) strengthSelect.removeAttribute("data-value");
    }
  }

  function renderEmptyDetectorState() {
    if (!detListEl) return;
    detListEl.innerHTML = DET_EMPTY_ROW_TEMPLATE;
  }

  function clearEmptyDetectorState() {
    if (!detListEl) return;
    var emptyRow = detListEl.querySelector(".det-row-empty");
    if (emptyRow) emptyRow.remove();
  }

  function clearDetectorFieldError(fieldEl) {
    if (!fieldEl) return;
    fieldEl.classList.remove("obs-reg-select--error");
    fieldEl.classList.remove("obs-reg-input--error");
    fieldEl.removeAttribute("aria-invalid");
    fieldEl.removeAttribute("title");
  }

  function markDetectorFieldError(fieldEl) {
    if (!fieldEl) return;
    setDetectorsCollapsed(false);
    var tag = String(fieldEl.tagName || "").toLowerCase();
    if (tag === "select") {
      fieldEl.classList.add("obs-reg-select--error");
    } else {
      fieldEl.classList.add("obs-reg-input--error");
    }
    fieldEl.setAttribute("aria-invalid", "true");
    fieldEl.setAttribute("title", "필수 입력 항목입니다.");
  }

  function clearCoreFieldError(fieldEl) {
    if (!fieldEl) return;
    fieldEl.classList.remove("obs-reg-select--error");
    fieldEl.classList.remove("obs-reg-input--error");
    fieldEl.removeAttribute("aria-invalid");
    fieldEl.removeAttribute("title");
  }

  function markCoreFieldError(fieldEl, message) {
    if (!fieldEl) return;
    var tag = String(fieldEl.tagName || "").toLowerCase();
    if (tag === "select") {
      fieldEl.classList.add("obs-reg-select--error");
    } else {
      fieldEl.classList.add("obs-reg-input--error");
    }
    fieldEl.setAttribute("aria-invalid", "true");
    fieldEl.setAttribute("title", String(message || "입력값을 확인해주세요."));
  }

  function clearCoreFieldErrors() {
    clearCoreFieldError(regOwnerEl);
    clearCoreFieldError(regTeamSelectEl);
    clearCoreFieldError(regPlaceEl);
    clearCoreFieldError(regCoordEl);
    clearCoreFieldError(regHeadingEl);
    clearCoreFieldError(regBearEl);
  }

  function clearAllValidationErrors() {
    clearCoreFieldErrors();
    clearDetectorRowErrors();
  }

  function clearDetectorRowErrors() {
    if (!detListEl) return;
    var fields = detListEl.querySelectorAll(".det-name-input, .det-strength-select");
    for (var i = 0; i < fields.length; i += 1) {
      clearDetectorFieldError(fields[i]);
    }
  }

  function syncDetectorRowErrorState(rowEl) {
    if (!rowEl) return;
    var nameInput = rowEl.querySelector(".det-name-input");
    var strengthSelect = rowEl.querySelector(".det-strength-select");
    var hasName = !!(nameInput && String(nameInput.value || "").trim());
    var hasStrength = !!(strengthSelect && String(strengthSelect.value || "").trim());

    if ((hasName && hasStrength) || (!hasName && !hasStrength)) {
      clearDetectorFieldError(nameInput);
      clearDetectorFieldError(strengthSelect);
      return;
    }

    if (!hasName) {
      markDetectorFieldError(nameInput);
    } else {
      clearDetectorFieldError(nameInput);
    }

    if (!hasStrength) {
      markDetectorFieldError(strengthSelect);
    } else {
      clearDetectorFieldError(strengthSelect);
    }
  }

  // SQLite PK로 쓸 관측점 식별자를 클라이언트에서 먼저 생성한다.
  function generateObservationId() {
    return "obs-" + (window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2));
  }

  function normalizeBearEntities(rows) {
    if (!Array.isArray(rows)) return [];
    return rows.map(function (row) {
      var code = String(row && (row.bear_code != null ? row.bear_code : row.bearCode) || "").trim();
      return {
        id: row && row.id != null ? String(row.id) : null,
        bearCode: code,
        frequencies: window.BearSdrAnimals.normalize([row])[0]?.frequencies || [],
        sex: row && row.sex != null ? String(row.sex).trim().toUpperCase() : "",
        birthYear: row && Number.isInteger(Number(row.birth_year != null ? row.birth_year : row.birthYear)) &&
          (row.birth_year != null || row.birthYear != null)
          ? Number(row.birth_year != null ? row.birth_year : row.birthYear) : null
      };
    }).filter(function (item) { return !!item.bearCode; });
  }

  function getBearEntityApiUrl() {
    // Capacitor also uses localhost, so hostname cannot distinguish the app from a local web server.
    var native = window.Capacitor && (window.Capacitor.isNativePlatform?.() || window.Capacitor.getPlatform?.() === "android");
    if (!native) return "api/app-realtime/bear-entities";
    var config = window.BEAR_RUNTIME_CONFIG || {};
    var base = String(config.realtimeApiBase || window.BEAR_API_BASE || "").replace(/\/+$/, "");
    if (!base) throw new Error("Catalog API address is not configured.");
    return base + "/bear-entities";
  }

  function readCachedBearEntities() {
    try {
      return normalizeBearEntities(JSON.parse(window.localStorage.getItem(BEAR_ENTITIES_CACHE_KEY) || "[]"));
    } catch (_) {
      return [];
    }
  }

  function setBearEntityItems(rows) {
    var normalized = normalizeBearEntities(rows);
    if (!normalized.length) return false;
    bearEntityItems = normalized;
    refreshFrequencyOptions(true);
    if (bearPickerEl && !bearPickerEl.classList.contains("hidden")) renderBearPickerList();
    return true;
  }

  function frequencyValue(hz, slot) { return JSON.stringify({ hz: Number(hz), slot: slot || null }); }
  function readFrequency() {
    try {
      var value = JSON.parse(regFrequencyEl?.value || "null");
      return value && Number.isSafeInteger(value.hz) ? value : null;
    } catch (_) { return null; }
  }
  function syncDependentSelects() {
    if (frequencyNoticeEl && regFrequencyEl) frequencyNoticeEl.hidden = !regFrequencyEl.disabled;
    var noFrequency = !readFrequency();
    if (detectorStrengthEl) detectorStrengthEl.disabled = noFrequency;
    if (strengthNoticeEl) strengthNoticeEl.hidden = !noFrequency;
  }
  function refreshFrequencyOptions(preserve, selected) {
    if (!regFrequencyEl) return;
    var code = String(regBearEl?.value || "").trim();
    var chosen = selected || (preserve && code === frequencyCode ? readFrequency() : null);
    frequencyCode = code;
    regFrequencyEl.replaceChildren();
    var empty = document.createElement("option");
    empty.value = ""; empty.textContent = "주파수 선택"; regFrequencyEl.appendChild(empty);
    var frequencies = bearEntityItems.find(function (item) { return item.bearCode === code; })?.frequencies || [];
    if (chosen && !frequencies.some(function (f) { return f.hz === chosen.hz && (f.slot || null) === chosen.slot; })) {
      frequencies = [{ hz: chosen.hz, slot: chosen.slot }].concat(frequencies);
    }
    frequencies.forEach(function (f) {
      var option = document.createElement("option");
      option.value = frequencyValue(f.hz, f.slot);
      option.textContent = (f.slot ? f.slot + " · " : "수신 · ") + window.BearSdrAnimals.formatHz(f.hz) + " MHz";
      regFrequencyEl.appendChild(option);
    });
    regFrequencyEl.value = chosen ? frequencyValue(chosen.hz, chosen.slot) : "";
    regFrequencyEl.disabled = !frequencies.length;
    syncDependentSelects();
  }

  async function loadBearEntityCatalog() {
    if (!bearEntityItems.length) {
      setBearEntityItems(readCachedBearEntities());
    }
    if (!bearEntityItems.length) {
      try {
        var snapshotResponse = await fetch(BEAR_ENTITIES_SNAPSHOT_URL);
        if (snapshotResponse.ok) setBearEntityItems(await snapshotResponse.json());
      } catch (error) {
        console.warn("[OBS] 개체 목록 기본 데이터 조회 실패:", error);
      }
    }

    try {
      var response = await fetch(getBearEntityApiUrl(), { cache: "no-store" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      var data = await response.json();
      if (!data || data.ok !== true || !setBearEntityItems(data.items)) {
        throw new Error("개체 목록 데이터가 올바르지 않습니다.");
      }
      try {
        window.localStorage.setItem(BEAR_ENTITIES_CACHE_KEY, JSON.stringify(data.items));
      } catch (_) {}
    } catch (error) {
      if (!bearEntityItems.length && bearPickerCountEl) {
        bearPickerCountEl.textContent = "개체 목록을 불러오지 못했습니다. 연결을 확인해 주세요.";
      }
    }
  }

  function formatBearSex(value) {
    if (value === "M") return "수컷";
    if (value === "F") return "암컷";
    return "미상";
  }

  function alignBearPickerSort() {
    if (!bearPickerSortEl || !bearPickerListEl) return;
    var scrollbarWidth = Math.max(0, bearPickerListEl.offsetWidth - bearPickerListEl.clientWidth);
    bearPickerSortEl.style.paddingRight = (11 + scrollbarWidth) + "px";
  }

  function renderBearPickerList() {
    if (!bearPickerListEl) return;
    var query = String(bearPickerSearchEl ? bearPickerSearchEl.value : "").trim().toLowerCase();
    var filtered = bearEntityItems.filter(function (item) {
      return item.bearCode.toLowerCase().includes(query);
    });
    filtered.sort(function (a, b) {
      var result = 0;
      if (bearSortKey === "birthYear") {
        if (a.birthYear == null || b.birthYear == null) {
          result = a.birthYear == null ? (b.birthYear == null ? 0 : 1) : -1;
          if (result) return result;
        } else {
          result = a.birthYear - b.birthYear;
        }
      } else if (bearSortKey === "sex") {
        result = formatBearSex(a.sex).localeCompare(formatBearSex(b.sex), "ko");
      } else {
        result = bearCodeCollator.compare(a.bearCode, b.bearCode);
      }
      return result ? result * (bearSortDirection === "asc" ? 1 : -1) :
        bearCodeCollator.compare(a.bearCode, b.bearCode);
    });
    document.querySelectorAll(".bear-picker__sort [data-bear-sort]").forEach(function (button) {
      var active = button.getAttribute("data-bear-sort") === bearSortKey;
      var label = button.textContent.trim().replace(/[▲▼]/g, "").trim();
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-label", label + (active ? ", " + (bearSortDirection === "asc" ? "오름차순" : "내림차순") : ", 정렬"));
      var arrow = button.querySelector(".bear-picker__sort-arrow");
      if (arrow) arrow.textContent = active ? (bearSortDirection === "asc" ? "▲" : "▼") : "";
    });
    bearPickerListEl.innerHTML = "";
    if (bearPickerCountEl) bearPickerCountEl.textContent = filtered.length + "개체 표시";
    if (bearPickerConfirmEl) bearPickerConfirmEl.disabled = !filtered.some(function (item) {
      return item.bearCode === selectedBearCode;
    });

    if (!filtered.length) {
      var empty = document.createElement("div");
      empty.className = "bear-picker__empty";
      empty.textContent = bearEntityItems.length ? "검색 결과가 없습니다." : "개체 목록을 불러오는 중입니다.";
      bearPickerListEl.appendChild(empty);
      alignBearPickerSort();
      return;
    }

    filtered.forEach(function (item) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "bear-picker__item";
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", String(item.bearCode === selectedBearCode));
      var code = document.createElement("span");
      code.className = "bear-picker__item-code";
      code.textContent = item.bearCode;
      var sex = document.createElement("span");
      sex.className = "bear-picker__item-sex";
      sex.textContent = formatBearSex(item.sex);
      var year = document.createElement("span");
      year.className = "bear-picker__item-year";
      year.textContent = item.birthYear != null ? item.birthYear + "년생" : "미상";
      button.appendChild(code);
      button.appendChild(sex);
      button.appendChild(year);
      button.addEventListener("click", function () {
        selectedBearCode = item.bearCode;
        renderBearPickerList();
      });
      bearPickerListEl.appendChild(button);
    });
    alignBearPickerSort();
  }

  function closeBearPicker() {
    if (bearPickerEl) bearPickerEl.classList.add("hidden");
  }

  function handleBackNavigation() {
    if (!bearPickerEl || bearPickerEl.classList.contains("hidden")) {
      if (sdrReturn && isRegisterPopupVisible()) { close(); return true; }
      return false;
    }
    closeBearPicker();
    return true;
  }

  function openBearPicker() {
    if (!bearPickerEl) return;
    selectedBearCode = regBearEl ? String(regBearEl.value || "").trim() : "";
    if (bearPickerSearchEl) bearPickerSearchEl.value = "";
    bearPickerEl.classList.remove("hidden");
    renderBearPickerList();
    void loadBearEntityCatalog();
  }

  // Capacitor SQLite 플러그인 참조를 안전하게 꺼낸다.
  function getSQLitePlugin() {
    return window.Capacitor && window.Capacitor.Plugins
      ? window.Capacitor.Plugins.CapacitorSQLite
      : null;
  }

  // 설정이 없을 때도 동일한 DB 이름을 쓰도록 기본값을 고정한다.
  function getDbName() {
    return window.BearSQLiteConfig && window.BearSQLiteConfig.dbName
      ? String(window.BearSQLiteConfig.dbName)
      : "BearPointData";
  }

  // detector_catalog 로딩은 유지하되, 감지기명은 직접 입력 정책이므로 현재는 사용하지 않는다.
  function renderDetectorCatalogOptions(names) {
    ensureDetectorRowAutocomplete();
  }

  // 최근 사용 발신기명을 SQLite에서 읽어 자동완성 목록으로 노출한다.
  async function loadDetectorCatalogOptions() {
    var sqliteModule = window.BearSQLite;
    if (!sqliteModule || typeof sqliteModule.initialize !== "function") {
      return;
    }

    var initState = await sqliteModule.initialize();
    if (!initState || !initState.ready) {
      return;
    }

    var sqlite = getSQLitePlugin();
    if (!sqlite || typeof sqlite.query !== "function") {
      return;
    }

    try {
      var queryResult = await sqlite.query({
        database: getDbName(),
        statement: "SELECT detector_name FROM detector_catalog ORDER BY last_used_at DESC, detector_name ASC LIMIT 100",
        values: [],
        readonly: false
      });

      var rows = Array.isArray(queryResult && queryResult.values) ? queryResult.values : [];
      var names = [];
      for (var i = 0; i < rows.length; i += 1) {
        var row = rows[i] || {};
        var name = String(row.detector_name || "").trim();
        if (!name) continue;
        names.push(name);
      }

      renderDetectorCatalogOptions(names);
    } catch (error) {
      console.warn("[OBS] detector catalog 로드 실패:", error);
    }
  }

  // 관측점 본문과 감지기 배열을 한 row로 직렬화해 observations 테이블에 저장한다.
  async function saveObservationLocally(observation, detectors) {
    await window.BearObservationSync.saveDraft(observation, detectors);
  }

  async function updateObservationLocally(observationId, payload, detectors) {
    await window.BearObservationSync.saveDraft({ ...payload, id: observationId }, detectors, true);
  }

  // 감지기 행을 수집한다. 한쪽만 선택된 행이 있으면 저장을 막고 빈 칸을 표시한다.
  function collectDetectorRows() {
    var strength = String(detectorStrengthEl?.value || "").trim();
    var detectors = originalDetectors.map(function (item) { return { ...item }; });
    if (!detectors.length) return strength ? [{ detectorName: "", signalStrength: strength }] : [];
    if (strength === String(detectors[0].signalStrength || "")) return detectors;
    if (!strength && !detectors[0].detectorName) detectors.shift();
    else detectors[0].signalStrength = strength;
    return detectors;
  }

  // heading 값(예: 123 또는 "123°")을 숫자 각도로 정규화한다.
  function parseHeadingNumber(value) {
    var numeric = Number(value);
    if (Number.isFinite(numeric)) return numeric;

    var text = String(value == null ? "" : value).trim();
    var match = text.match(/-?\d+(?:\.\d+)?/);
    if (!match) return NaN;
    var parsed = Number(match[0]);
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  function parseFiniteNumber(value) {
    if (value === null || value === undefined || value === "") return NaN;
    var parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  function resolveDefaultManualCoordinate() {
    var fallback = {
      lat: DEFAULT_MANUAL_LAT,
      lng: DEFAULT_MANUAL_LNG
    };

    if (typeof onDefaultManualCoordinate !== "function") {
      return fallback;
    }

    try {
      var candidate = onDefaultManualCoordinate();
      var lat = parseFiniteNumber(candidate && candidate.lat);
      var lng = parseFiniteNumber(candidate && candidate.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return fallback;
      }
      if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        return fallback;
      }
      return { lat: lat, lng: lng };
    } catch (error) {
      return fallback;
    }
  }

  function loadLastOwner() {
    try {
      var raw = window.localStorage ? window.localStorage.getItem(LAST_OWNER_STORAGE_KEY) : "";
      return String(raw || "").trim();
    } catch (error) {
      return "";
    }
  }

  function saveLastOwner(value) {
    var owner = String(value || "").trim();
    if (!owner || owner === "미지정") return;

    try {
      if (window.localStorage) {
        window.localStorage.setItem(LAST_OWNER_STORAGE_KEY, owner);
      }
    } catch (error) {
      // localStorage 사용 불가 환경에서는 무시한다.
    }
  }

  function applyLastOwnerDefault() {
    if (!regOwnerEl) return;
    if (formMode !== "create") {
      var editTeam = window.BearTeamDisplay?.resolve(editingTeamRecord) || editingTeamRecord;
      if (editTeam) updateTeamLabel(editTeam.team_name || "미지정", editTeam.team_color);
      return;
    }
    var profile = window.BearAppSettings?.getProfile();
    regOwnerEl.readOnly = !!profile;
    if (profile) regOwnerEl.value = profile.owner || "";
    var identityRow = regOwnerEl.closest(".obs-reg-identity");
    if (identityRow) {
      identityRow.classList.toggle("is-manual", !profile);
      identityRow.title = profile ? "담당자·팀은 상단 설정에서 변경할 수 있습니다" : "담당자를 입력하고 소속 팀을 선택해주세요";
      identityRow.setAttribute("aria-label", profile ? "설정된 담당자와 팀" : "담당자와 소속 팀 입력");
    }
    if (regTeamEl) regTeamEl.hidden = !profile;
    if (regTeamSelectEl) {
      regTeamSelectEl.hidden = !!profile;
      var selected = regTeamSelectEl.value;
      regTeamSelectEl.replaceChildren(new Option("팀 선택", ""));
      (window.BearAppSettings?.store?.snapshot()?.items || []).forEach(function (team) {
        regTeamSelectEl.add(new Option(team.name, team.id));
      });
      regTeamSelectEl.value = selected;
    }
    fitFixedOwnerField();
    var team = (window.BearAppSettings?.store?.snapshot()?.items || []).find(item => item.id === (profile?.team_id || regTeamSelectEl?.value));
    updateTeamLabel(team?.name || profile?.team_name || "", team?.color || profile?.team_color);
  }
  window.addEventListener("bearpoint:profile-changed", applyLastOwnerDefault);
  window.addEventListener("bearpoint:teams-changed", applyLastOwnerDefault);
  async function getRegistrationIdentity() {
    if (window.BearAppSettings?.getProfile()) return window.BearAppSettings.requireIdentity();
    var owner = regOwnerEl ? regOwnerEl.value.trim() : "";
    if (!owner || owner.length > 100) {
      markCoreFieldError(regOwnerEl, "담당자 이름을 1~100자로 입력해주세요.");
      throw new Error("담당자 이름을 1~100자로 입력해주세요.");
    }
    if (!regTeamSelectEl?.value) {
      markCoreFieldError(regTeamSelectEl, "소속 팀을 선택해주세요.");
      throw new Error("소속 팀을 선택해주세요.");
    }
    return window.BearAppSettings.store.manualIdentity(owner, regTeamSelectEl.value);
  }
  function updateTeamLabel(name, color) {
    if (!regTeamEl) return;
    regTeamEl.value = name;
    var badge = regTeamEl.closest(".obs-reg-team-badge");
    if (!badge) return;
    var hex = /^#[0-9A-Fa-f]{6}$/.test(color || "") ? color : "#7E90A2";
    badge.style.setProperty("--team-color", hex);
    badge.style.setProperty("--team-background", hex + "18");
    badge.style.setProperty("--team-border", hex + "55");
    badge.title = name || "소속 팀 미지정";
  }
  function fitFixedOwnerField() {
    if (!regOwnerEl || regOwnerEl.tagName !== "TEXTAREA") return;
    regOwnerEl.style.height = "auto";
    if (regOwnerEl.offsetHeight) {
      var borderHeight = regOwnerEl.offsetHeight - regOwnerEl.clientHeight;
      if (regOwnerEl.scrollHeight > regOwnerEl.clientHeight) {
        regOwnerEl.style.height = (regOwnerEl.scrollHeight + borderHeight) + "px";
      }
    }
  }
  window.addEventListener("resize", fitFixedOwnerField);
  window.addEventListener("bearpoint:display-size-changed", fitFixedOwnerField);

  // GPS가 꺼져 있으면(등록/수정 공통) 수동 입력을 허용한다.
  function isManualEntryEnabled() {
    return !latestLive.isGpsActive;
  }

  // 수정 모드에서 사용할 payload를 만든다. (좌표/방향각은 기존값 유지)
  function buildObservationEditPayload(baseObservation) {
    var place = regPlaceEl ? regPlaceEl.value.trim() : "";
    var owner = regOwnerEl ? regOwnerEl.value.trim() : "";
    var bearCode = regBearEl ? regBearEl.value.trim() : "";
    var coordParsed = parseManualCoordInput(regCoordEl ? regCoordEl.value : "");
    var headingParsed = parseManualHeadingInput(regHeadingEl ? regHeadingEl.value : "");

    if (!baseObservation || !String(baseObservation.id || "").trim()) {
      throw new Error("수정 대상 관측점을 찾을 수 없습니다.");
    }
    if (!owner) {
      markCoreFieldError(regOwnerEl, "담당자를 입력해주세요.");
      throw new Error("담당자를 입력해야 합니다.");
    }
    if (!place) {
      markCoreFieldError(regPlaceEl, "명칭을 입력해주세요.");
      throw new Error("명칭을 입력해야 합니다.");
    }
    if (!bearCode) {
      markCoreFieldError(regBearEl, "개체 코드를 입력하거나 선택해주세요.");
      throw new Error("개체 코드를 입력하거나 선택해주세요.");
    }
    if (!coordParsed) {
      markCoreFieldError(regCoordEl, "좌표 형식이 올바르지 않습니다. 예: 35.326459, 127.637712");
      throw new Error("좌표를 입력해야 합니다. (예: 35.326459, 127.637712)");
    }
    if (!Number.isFinite(headingParsed)) {
      markCoreFieldError(regHeadingEl, "방향각 형식이 올바르지 않습니다. 예: 270");
      throw new Error("방향각을 입력해야 합니다. (예: 270)");
    }

    return {
      id: String(baseObservation.id).trim(),
      place: place,
      bearCode: bearCode,
      frequencyHz: readFrequency()?.hz ?? null,
      frequencySlot: readFrequency()?.slot || null,
      owner: owner,
      lat: coordParsed.lat,
      lng: coordParsed.lng,
      heading: Math.round(headingParsed)
    };
  }

  // 실시간 위치 상태와 폼 입력값을 검증해 저장용 payload를 만든다.
  function buildObservationPayload(identity) {
    var place = regPlaceEl ? regPlaceEl.value.trim() : "";
    var owner = identity.owner;
    var bearCode = regBearEl ? regBearEl.value.trim() : "";
    var lat = parseFiniteNumber(latestLive.lat);
    var lng = parseFiniteNumber(latestLive.lng);
    if (isManualEntryEnabled()) {
      var manualCoordinate = parseManualCoordInput(regCoordEl ? regCoordEl.value : "");
      lat = manualCoordinate ? manualCoordinate.lat : NaN;
      lng = manualCoordinate ? manualCoordinate.lng : NaN;
    }
    var heading = parseHeadingNumber(latestLive.heading);

    if (!owner) {
      markCoreFieldError(regOwnerEl, "담당자를 입력해주세요.");
      throw new Error("담당자를 입력해야 합니다.");
    }
    if (!place) {
      markCoreFieldError(regPlaceEl, "명칭을 입력해주세요.");
      throw new Error("명칭을 입력해야 합니다.");
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      markCoreFieldError(regCoordEl, "좌표 형식이 올바르지 않습니다. 예: 35.326459, 127.637712");
      throw new Error(isManualEntryEnabled() ? "수동 좌표 형식이 올바르지 않습니다. (예: 35.326459, 127.637712)" : "GPS 좌표를 확인할 수 없어 등록할 수 없습니다.");
    }
    if (!Number.isFinite(heading)) {
      markCoreFieldError(regHeadingEl, "방향각 형식이 올바르지 않습니다. 예: 270");
      throw new Error(isManualEntryEnabled() ? "수동 방향각을 입력하세요. (예: 270)" : "GPS 방향각을 확인할 수 없어 등록할 수 없습니다.");
    }
    if (!bearCode) {
      markCoreFieldError(regBearEl, "개체 코드를 입력하거나 선택해주세요.");
      throw new Error("개체 코드를 입력하거나 선택해주세요.");
    }

    return {
      id: generateObservationId(),
      team_id: identity.team_id,
      team_name: identity.team_name,
      team_color: identity.team_color,
      place: place,
      bearCode: bearCode,
      frequencyHz: readFrequency()?.hz ?? null,
      frequencySlot: readFrequency()?.slot || null,
      owner: owner,
      lat: lat,
      lng: lng,
      heading: Math.round(heading)
    };
  }

  async function confirmBearCode(code) {
    var catalog = null;
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 4000) : null;
    try {
      var response = await fetch(getBearEntityApiUrl(), { cache: "no-store", ...(controller ? { signal: controller.signal } : {}) });
      if (!response.ok) throw new Error("catalog unavailable");
      var data = await response.json();
      if (!data || data.ok !== true || !Array.isArray(data.items)) throw new Error("invalid catalog");
      catalog = normalizeBearEntities(data.items);
      if (catalog.length) setBearEntityItems(data.items);
    } catch (_) {
      // A stale cache cannot establish that a code is unregistered.
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
    var matches = function (items) { return items.some(function (item) { return item.bearCode === code; }); };
    if (catalog ? matches(catalog) : matches(bearEntityItems)) return true;
    var title = catalog ? "등록되지 않은 개체번호" : "개체번호 확인 불가";
    var message = catalog
      ? "개체 목록에 없는 번호입니다. 입력한 번호로 관측점을 등록하시겠습니까?\n개체번호: " + code
      : "개체 목록을 불러오지 못해 등록 여부를 확인할 수 없습니다. 입력한 번호로 계속하시겠습니까?\n개체번호: " + code;
    return typeof window.__bpShowConfirmDialog === "function"
      ? window.__bpShowConfirmDialog({ title: title, message: message, confirmText: "계속", cancelText: "취소", blurInput: true })
      : window.confirm(message);
  }

  // 제출 버튼 진입점으로, payload 생성부터 저장 후 콜백 호출까지 처리한다.
  async function confirmSdrFrequency(code) {
    if (sdrFrequencyHz === null) return true;
    var item = bearEntityItems.find(function (entry) { return entry.bearCode === code; });
    if (item && item.frequencies.some(function (frequency) {
      return window.BearSdrFrequency.matchesAnimalFrequency(frequency.hz, sdrFrequencyHz);
    })) return true;
    var message = item && item.frequencies.length
      ? "개체코드의 등록 주파수와 수신 주파수가 일치하지 않습니다."
      : "선택한 개체의 등록 주파수를 확인할 수 없습니다.";
    var format = function (hz) { return window.BearSdrAnimals.formatHz(hz) + " MHz"; };
    var rows = ["A", "B", "C"].map(function (slot) {
      var frequency = item && item.frequencies.find(function (entry) { return entry.slot === slot; });
      return [slot + " 발신기", frequency ? format(frequency.hz) : "미등록"];
    });
    rows.push(["현재 수신", format(sdrFrequencyHz)]);
    return window.__bpShowConfirmDialog({
      title: "수신 주파수 확인",
      emphasis: "frequency",
      message: message + "\n선택한 개체로 관측점을 등록하시겠습니까?",
      table: { caption: "개체코드 · " + code, columns: ["구분", "주파수"], rows: rows },
      confirmText: "등록", cancelText: "취소", blurInput: true
    });
  }

  async function submitObservation() {
    if (isSubmitting) return;
    isSubmitting = true;
    try {
      clearAllValidationErrors();
      var identity = await getRegistrationIdentity();
      var observation = buildObservationPayload(identity);
      if (!await confirmBearCode(observation.bearCode)) return;
      if (!await confirmSdrFrequency(observation.bearCode)) return;
      await attachBoundary(observation);
      var detectors = collectDetectorRows();
      var source = "demo";
      if (window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform()) {
        await saveObservationLocally(observation, detectors);
        source = "sqlite";
      } else {
        await saveObservationLocally(observation, detectors);
        source = "web";
      }
      saveLastOwner(observation.owner);

      if (onObservationSaved) {
        await onObservationSaved({
          observation: {
            ...observation,
            detectors: detectors,
            createdAt: new Date().toISOString()
          },
          detectors: detectors,
          source: source
        });
      }

      window.__bpTriggerHapticImpact?.("LIGHT");
      statusEl.textContent = "관측점 로컬 저장 완료 · 공유 전송 중";
      hide(true);
      void window.BearObservationSync.upload(observation.id).then(function (result) {
        statusEl.textContent = result.ok
          ? (result.deleted ? "관리자가 삭제한 관측점입니다." : result.backup ? "이미 공유된 자료를 적용했습니다. 미반영 수정 사본은 로컬 DB에 보관했습니다." : "관측점 공유 완료")
          : "로컬 저장 완료 · 전송 실패: " + result.message;
      }).catch(function (error) {
        statusEl.textContent = "로컬 저장 완료 · 전송 상태 확인 필요: " + error.message;
      });
    } catch (error) {
      statusEl.textContent = "⚠️ " + (error && error.message ? error.message : String(error));
      triggerLightErrorVibration();
      highlightStatusOnce();
    } finally {
      isSubmitting = false;
    }
  }

  // 수정 모드 제출: 확인 후 앱(SQLite) 업데이트 또는 웹 더미 메모리 업데이트를 수행한다.
  async function submitObservationEdit() {
    if (isSubmitting) return;
    isSubmitting = true;
    try {
      clearAllValidationErrors();
      if (!editingObservationId) {
        throw new Error("수정 대상 관측점이 없습니다.");
      }

      var baseObservation = {
        id: editingObservationId,
        lat: latestLive.lat,
        lng: latestLive.lng,
        heading: latestLive.heading
      };
      var editedObservation = buildObservationEditPayload(baseObservation);
      if (editedObservation.bearCode !== editBaseline?.bear && !await confirmBearCode(editedObservation.bearCode)) return;
      editedObservation.editRevision = editingRevision;
      var detectors = collectDetectorRows();

      var confirmed = (typeof window.__bpShowConfirmDialog === "function")
        ? await window.__bpShowConfirmDialog({
            title: "관측점 수정",
            message: "수정 내용을 저장하시겠습니까?",
            confirmText: "저장",
            cancelText: "취소"
          })
        : window.confirm("수정 내용을 저장하시겠습니까?");
      if (!confirmed) {
        statusEl.textContent = "⚠️ 수정 저장이 취소되었습니다.";
        return;
      }

      await attachBoundary(editedObservation);

      var source = "demo";

      if (window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform()) {
        await updateObservationLocally(editedObservation.id, editedObservation, detectors);
        source = "sqlite";
      } else {
        await updateObservationLocally(editedObservation.id, editedObservation, detectors);
        source = "web";
      }
      if (onObservationSaved) {
        await onObservationSaved({
          observation: editedObservation,
          detectors: detectors,
          source: source,
          mode: "edit"
        });
      }

      window.__bpTriggerHapticImpact?.("LIGHT");
      statusEl.textContent = "관측점 로컬 수정 완료 · 공유 전송 중";
      hide(true);
      void window.BearObservationSync.upload(editedObservation.id).then(function (result) {
        statusEl.textContent = result.ok
          ? (result.deleted ? "관리자가 삭제한 관측점입니다." : result.backup ? "이미 공유된 자료를 적용했습니다. 미반영 수정 사본은 로컬 DB에 보관했습니다." : "관측점 수정 및 공유 완료")
          : result.conflict ? "수정본은 기기에 보관했습니다. 목록의 충돌 확인 버튼에서 비교해주세요." : "로컬 저장 완료 · 전송 실패: " + result.message;
      }).catch(function (error) {
        statusEl.textContent = "로컬 저장 완료 · 전송 상태 확인 필요: " + error.message;
      });
    } catch (error) {
      statusEl.textContent = "⚠️ " + (error && error.message ? error.message : String(error));
      triggerLightErrorVibration();
      highlightStatusOnce();
    } finally {
      isSubmitting = false;
    }
  }

  // 등록 폼을 기본 상태로 초기화하고 감지기 섹션을 빈 상태 안내문으로 되돌린다.
  function resetFormState() {
    clearSdrContext();
    clearBoundaryLookup();
    clearManualPreview();
    if (obsRegFormEl) obsRegFormEl.reset();
    setDetectorRows([]);
    refreshFrequencyOptions(false);
    applyLastOwnerDefault();
    clearAllValidationErrors();
    renderEmptyDetectorState();
    setDetectorsCollapsed(true);
    if (!latestLive.isGpsActive) {
      latestLive.lat = null;
      latestLive.lng = null;
      latestLive.heading = DEFAULT_MANUAL_HEADING;
    }
    formMode = "create";
    syncGpsToggleModeUi();
    editingObservationId = null;
    editingRevision = null;
    suppressCloseCallback = false;
    if (registerTitleEl) registerTitleEl.textContent = "관측점 등록";
    if (btnRegSubmit) btnRegSubmit.textContent = "등록";
    if (btnRegCancel) btnRegCancel.textContent = "취소";
    if (btnGpsToggle) btnGpsToggle.disabled = false;
    clearDetectorRowErrors();
    syncDetBtns();
    renderLiveFields();
  }

  // 주어진 감지기 배열로 감지기 입력 행을 재구성한다.
  function setDetectorRows(detectors) {
    var normalized = Array.isArray(detectors)
      ? detectors.slice(0, MAX_DET).map(function(item) {
          return {
            detectorName: String(
              item && (item.detectorName || item.detector_name || item.name)
                ? (item.detectorName || item.detector_name || item.name)
                : ""
            ).trim(),
            signalStrength: String(
              item && (item.signalStrength || item.signal_strength || item.strength)
                ? (item.signalStrength || item.signal_strength || item.strength)
                : ""
            ).trim()
          };
        }).filter(function(item) {
          return !!(item.detectorName || item.signalStrength);
        })
      : [];
    originalDetectors = normalized;
    fillSelectOptions(detectorStrengthEl, DETECTOR_STRENGTH_OPTIONS, normalized[0]?.signalStrength || "");
  }

  // 현재 감지기 행 개수를 반환한다.
  function getDetCount() {
    if (!detListEl) return 0;
    return detListEl.querySelectorAll(".det-row").length;
  }

  // 감지기 추가/삭제 버튼 활성화를 현재 행 개수에 맞춰 갱신한다.
  function syncDetBtns() {
    var count = getDetCount();
    if (detectorSummaryEl) detectorSummaryEl.textContent = "감지기 " + count + "개";
    if (btnDetAdd) btnDetAdd.disabled = count >= MAX_DET;
    if (btnDetRemove) btnDetRemove.disabled = count <= 0;
  }

  // 감지기 행을 최대 개수(MAX_DET)까지 추가한다.
  function addDetRow() {
    if (!detListEl || getDetCount() >= MAX_DET) return;
    setDetectorsCollapsed(false);
    clearEmptyDetectorState();
    var temp = document.createElement("tbody");
    temp.innerHTML = DET_ROW_TEMPLATE;
    var newRow = temp.querySelector(".det-row");
    detListEl.appendChild(newRow);
    ensureDetectorRowAutocomplete();
    syncDetBtns();
    syncEditRestoreButton();
  }

  function setDetectorsCollapsed(collapsed) {
    if (detectorFieldsEl) detectorFieldsEl.hidden = !!collapsed;
    if (btnDetToggle) {
      btnDetToggle.setAttribute("aria-expanded", String(!collapsed));
      btnDetToggle.title = collapsed ? "감지기 펼치기" : "감지기 접기";
    }
    if (isRegisterPopupVisible()) {
      applyMobileViewportSizing();
      keepPopupInViewport(false);
    }
  }

  // 마지막 감지기 행을 삭제한다. 모두 삭제되면 빈 상태 안내문을 표시한다.
  function removeDetRow() {
    if (!detListEl || getDetCount() <= 0) return;
    var rows = detListEl.querySelectorAll(".det-row");
    if (rows.length > 0) rows[rows.length - 1].remove();
    if (getDetCount() === 0) {
      renderEmptyDetectorState();
    }
    syncDetBtns();
    syncEditRestoreButton();
  }

  // 십진 좌표를 도분초 문자열로 변환한다.
  function toDmsString(value, positiveLabel, negativeLabel) {
    if (!Number.isFinite(value)) return "-";
    var abs = Math.abs(value);
    var deg = Math.floor(abs);
    var minFloat = (abs - deg) * 60;
    var min = Math.floor(minFloat);
    var sec = (minFloat - min) * 60;
    var dir = value >= 0 ? positiveLabel : negativeLabel;
    return deg + "°" + min + "'" + sec.toFixed(2) + '" ' + dir;
  }

  // 실시간 좌표/방향각 데이터를 입력 필드에 반영한다. (TM 고정 표시)
  function renderLiveFields() {
    var isManualInputMode = isManualEntryEnabled();
    var latValue = parseFiniteNumber(latestLive.lat);
    var lngValue = parseFiniteNumber(latestLive.lng);
    var hasCoord = Number.isFinite(latValue) && Number.isFinite(lngValue);
    var headingToShow = latestLive.heading;

    if (isManualInputMode && !hasCoord) {
      var defaultCoord = resolveDefaultManualCoordinate();
      latestLive.lat = defaultCoord.lat;
      latestLive.lng = defaultCoord.lng;
      latValue = defaultCoord.lat;
      lngValue = defaultCoord.lng;
      hasCoord = true;
    }

    if (isManualInputMode && !Number.isFinite(parseFiniteNumber(headingToShow))) {
      latestLive.heading = DEFAULT_MANUAL_HEADING;
      headingToShow = DEFAULT_MANUAL_HEADING;
    }

    if (regCoordEl) {
      if (isManualInputMode) {
        regCoordEl.readOnly = false;
        regCoordEl.classList.remove("obs-reg-input--gps");
        regCoordEl.placeholder = "예: 35.326459, 127.637712";
        if (hasCoord) {
          var coordText = latValue.toFixed(5) + ", " + lngValue.toFixed(5);
          if (!String(regCoordEl.value || "").trim() || /대기중/.test(String(regCoordEl.value))) {
            regCoordEl.value = coordText;
          }
        }
      } else {
        regCoordEl.readOnly = true;
        regCoordEl.classList.add("obs-reg-input--gps");
        regCoordEl.placeholder = "GPS 대기중";
        if (!latestLive.isGpsActive || !hasCoord) {
          regCoordEl.value = "GPS 대기중";
        } else {
          regCoordEl.value = latValue.toFixed(5) + ", " + lngValue.toFixed(5);
        }
      }
    }

    var displayedManualCoordinate = isManualInputMode ? parseManualCoordInput(regCoordEl ? regCoordEl.value : "") : null;
    refreshBoundary(isManualInputMode ? (displayedManualCoordinate && displayedManualCoordinate.lat) : (hasCoord ? latValue : null),
      isManualInputMode ? (displayedManualCoordinate && displayedManualCoordinate.lng) : (hasCoord ? lngValue : null));

    if (!isManualInputMode && typeof onLiveDirectionPreview === "function" && isRegisterPopupVisible()) {
      var liveHeading = parseFiniteNumber(headingToShow);
      onLiveDirectionPreview(hasCoord && Number.isFinite(liveHeading) ? { lat: latValue, lng: lngValue, heading: liveHeading } : null);
    }

    if (regHeadingEl) {
      if (isManualInputMode) {
        regHeadingEl.readOnly = false;
        regHeadingEl.classList.remove("obs-reg-input--gps");
        regHeadingEl.placeholder = "예: 270";
        var headingText = String(regHeadingEl.value || "").trim();
        if (headingText.indexOf("°") !== -1) {
          headingText = headingText.replace(/°/g, "").trim();
          regHeadingEl.value = headingText;
        }
        if (/대기중/.test(headingText)) {
          headingText = "";
          regHeadingEl.value = "";
        }
        if (!headingText && Number.isFinite(headingToShow)) {
          regHeadingEl.value = String(Math.round(headingToShow));
        }
      } else {
        regHeadingEl.readOnly = true;
        regHeadingEl.classList.add("obs-reg-input--gps");
        regHeadingEl.placeholder = "방향각 대기중";
        regHeadingEl.value = latestLive.isGpsActive && Number.isFinite(headingToShow)
          ? String(Math.round(headingToShow))
          : "방향각 대기중";
      }
    }
  }

  // 등록 팝업 최소화/복원 상태를 토글하고 아이콘 상태를 동기화한다.
  function setPeekMode(nextState) {
    isPeekMode = !!nextState;
    if (registerBoxEl) {
      registerBoxEl.classList.toggle("obs-register-popup--peek", isPeekMode);
      // 드래그 중 고정된 inline width가 최소화 폭으로 남아 복원 시 폭이 줄어드는 현상을 방지한다.
      registerBoxEl.style.width = "";
    }
    if (btnRegisterPeek) {
      btnRegisterPeek.innerHTML = isPeekMode
        ? '<img src="css/svg/peek-expand-white.svg" alt="" aria-hidden="true" />'
        : '<img src="css/svg/peek-collapse-white.svg" alt="" aria-hidden="true" />';
      btnRegisterPeek.setAttribute("aria-label", isPeekMode ? "확장" : "최소화");
      btnRegisterPeek.setAttribute("title", isPeekMode ? "확장" : "최소화");
    }
  }

  // 드래그 시작 좌표와 팝업 오프셋을 기록한다.
  function startDrag(clientX, clientY) {
    if (!registerBoxEl) return;
    if (window.BearMobileDock?.isDocked?.()) return;
    var rect = registerBoxEl.getBoundingClientRect();
    // 드래그 중 width:auto 재계산으로 폭이 바뀌지 않도록 현재 폭을 고정한다.
    registerBoxEl.style.width = Math.round(rect.width) + "px";
    isDragging = true;
    dragOffsetX = clientX - rect.left;
    dragOffsetY = clientY - rect.top;
  }

  // 포인터 이동에 따라 팝업을 화면 경계 안에서 이동시킨다.
  function moveDrag(clientX, clientY) {
    if (!registerBoxEl || !isDragging) return;

    var nextLeft = clientX - dragOffsetX;
    var nextTop = clientY - dragOffsetY;

    var maxLeft = Math.max(0, window.innerWidth - registerBoxEl.offsetWidth);
    var maxTop = Math.max(0, window.innerHeight - registerBoxEl.offsetHeight);

    if (nextLeft < 0) nextLeft = 0;
    if (nextTop < 0) nextTop = 0;
    if (nextLeft > maxLeft) nextLeft = maxLeft;
    if (nextTop > maxTop) nextTop = maxTop;

    registerBoxEl.style.right = "auto";
    registerBoxEl.style.left = nextLeft + "px";
    registerBoxEl.style.top = nextTop + "px";
  }

  // 드래그 상태를 종료한다.
  function endDrag() {
    isDragging = false;
  }

  // 드래그로 생긴 inline 좌표를 제거해 CSS 기본 위치로 복귀한다.
  function clearInlinePosition() {
    if (!registerBoxEl) return;
    registerBoxEl.style.left = "";
    registerBoxEl.style.top = "";
    registerBoxEl.style.right = "";
    registerBoxEl.style.width = "";
  }

  // 모바일에서 키보드 표시 시 visualViewport 기준으로 팝업/본문 높이를 보정한다.
  function applyMobileViewportSizing() {
    if (!registerBoxEl) return;
    var isMobile = window.matchMedia && window.matchMedia("(max-width: 899px)").matches;

    if (!isMobile) {
      registerBoxEl.style.maxHeight = "";
      if (registerBodyEl) registerBodyEl.style.maxHeight = "";
      return;
    }

    var layoutViewportHeight = window.innerHeight;
    var visualViewportHeight = null;
    if (window.visualViewport && Number.isFinite(window.visualViewport.height)) {
      visualViewportHeight = Math.round(window.visualViewport.height);
    }

    var viewportHeight = Number.isFinite(visualViewportHeight) ? visualViewportHeight : layoutViewportHeight;
    var keyboardLikelyOpen = Number.isFinite(visualViewportHeight) && visualViewportHeight < (layoutViewportHeight - 110);
    var reservedBottomSpace = keyboardLikelyOpen ? 18 : 122;

    var popupMaxHeight = Math.max(250, viewportHeight - reservedBottomSpace);
    registerBoxEl.style.maxHeight = popupMaxHeight + "px";

    if (registerBodyEl) {
      var headerHeight = registerHeaderEl ? registerHeaderEl.offsetHeight : 0;
      var bodyMaxHeight = Math.max(108, popupMaxHeight - headerHeight - 10);
      registerBodyEl.style.maxHeight = bodyMaxHeight + "px";
    }
  }

  // 팝업이 화면 밖으로 나가지 않도록 위치를 보정한다.
  function keepPopupInViewport(resetOnMobile) {
    if (!registerBoxEl) return;
    if (window.BearMobileDock?.isDocked?.()) { clearInlinePosition(); return; }

    var isMobile = window.matchMedia && window.matchMedia("(max-width: 899px)").matches;
    if (isMobile) {
      // 모바일 기본 위치는 CSS를 따르도록 inline 좌표 제거
      clearInlinePosition();
      applyMobileViewportSizing();
      return;
    }

    if (resetOnMobile) {
      clearInlinePosition();
    }

    var rect = registerBoxEl.getBoundingClientRect();
    var margin = 8;

    var nextLeft = rect.left;
    var nextTop = rect.top;

    var maxLeft = window.innerWidth - rect.width - margin;
    var maxTop = window.innerHeight - rect.height - margin;

    if (nextLeft < margin) nextLeft = margin;
    if (nextTop < margin) nextTop = margin;
    if (nextLeft > maxLeft) nextLeft = Math.max(margin, maxLeft);
    if (nextTop > maxTop) nextTop = Math.max(margin, maxTop);

    registerBoxEl.style.right = "auto";
    registerBoxEl.style.left = Math.round(nextLeft) + "px";
    registerBoxEl.style.top = Math.round(nextTop) + "px";
  }

  // 외부(client)에서 전달된 실시간 데이터를 내부 상태로 갱신한다.
  function updateLiveData(payload) {
    if (!payload) return;
    var hasGpsActiveFlag = Object.prototype.hasOwnProperty.call(payload, "isGpsActive");
    var nextGpsActive = hasGpsActiveFlag ? !!payload.isGpsActive : latestLive.isGpsActive;
    if (Object.prototype.hasOwnProperty.call(payload, "tilted")) latestHeadingTilted = payload.tilted === true;
    if (headingTiltNoticeEl) headingTiltNoticeEl.hidden = !nextGpsActive || !latestHeadingTilted;
    var hasLatValue = Object.prototype.hasOwnProperty.call(payload, "lat") && payload.lat !== null && payload.lat !== "";
    var hasLngValue = Object.prototype.hasOwnProperty.call(payload, "lng") && payload.lng !== null && payload.lng !== "";
    var hasHeadingValue = Object.prototype.hasOwnProperty.call(payload, "heading") && payload.heading !== null && payload.heading !== "";

    if (nextGpsActive) {
      if (Object.prototype.hasOwnProperty.call(payload, "lat")) latestLive.lat = payload.lat;
      if (Object.prototype.hasOwnProperty.call(payload, "lng")) latestLive.lng = payload.lng;
      if (Object.prototype.hasOwnProperty.call(payload, "heading")) latestLive.heading = payload.heading;
    } else {
      // GPS OFF 전환 시 payload 값이 비어 있으면 기존 수동/마지막 좌표를 유지한다.
      if (Object.prototype.hasOwnProperty.call(payload, "lat") && hasLatValue && Number.isFinite(Number(payload.lat))) latestLive.lat = Number(payload.lat);
      if (Object.prototype.hasOwnProperty.call(payload, "lng") && hasLngValue && Number.isFinite(Number(payload.lng))) latestLive.lng = Number(payload.lng);
      if (Object.prototype.hasOwnProperty.call(payload, "heading") && hasHeadingValue && Number.isFinite(Number(payload.heading))) latestLive.heading = Number(payload.heading);
    }

    if (hasGpsActiveFlag) {
      latestLive.isGpsActive = payload.isGpsActive;
      // 외부 GPS 상태 변화를 토글 버튼 UI에 즉시 반영
      syncGpsToggleUi(latestLive.isGpsActive);
    }

    renderLiveFields();
    if (!latestLive.isGpsActive) {
      emitManualPreview();
    }
    syncEditRestoreButton();
  }

  // 토글 버튼의 시각적 상태(aria-pressed, 라벨)를 isOn 값에 맞게 동기화한다.
  function syncGpsToggleUi(isOn) {
    if (!btnGpsToggle) return;
    btnGpsToggle.setAttribute("aria-pressed", String(!!isOn));
    btnGpsToggle.setAttribute("aria-label", isOn ? "GPS 사용 중, 끄기" : "GPS 사용 안 함, 켜기");
    btnGpsToggle.title = isOn ? "GPS 끄기" : "GPS 켜기";
  }

  function isRegisterPopupVisible() {
    return !!(registerBoxEl && !registerBoxEl.classList.contains("hidden"));
  }

  function parseManualCoordInput(raw) {
    var text = String(raw == null ? "" : raw).trim();
    var parts = text.split(",");
    if (parts.length !== 2) return null;

    var lat = Number(parts[0].trim());
    var lng = Number(parts[1].trim());
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;

    return { lat: lat, lng: lng };
  }

  function parseManualHeadingInput(raw) {
    var parsed = parseHeadingNumber(raw);
    if (!Number.isFinite(parsed)) return null;
    return (parsed % 360 + 360) % 360;
  }

  function emitManualPreview(options) {
    if (!isManualEntryEnabled() || typeof onManualPreview !== "function") return;
    if (!isRegisterPopupVisible()) return;
    if (!Number.isFinite(latestLive.lat) || !Number.isFinite(latestLive.lng)) return;

    var previewOptions = options || {};

    onManualPreview({
      lat: latestLive.lat,
      lng: latestLive.lng,
      heading: Number.isFinite(latestLive.heading) ? latestLive.heading : null,
      isManual: true,
      shouldFocus: !!previewOptions.shouldFocus
    });
  }

  function captureEditValues() {
    return {
      place: regPlaceEl ? regPlaceEl.value : "",
      region: regAdminRegionEl ? regAdminRegionEl.value : "",
      bear: regBearEl ? regBearEl.value : "",
      frequency: regFrequencyEl ? regFrequencyEl.value : "",
      coord: regCoordEl ? regCoordEl.value : "",
      heading: regHeadingEl ? regHeadingEl.value : "",
      lat: latestLive.lat, lng: latestLive.lng, liveHeading: latestLive.heading,
      gps: !!latestLive.isGpsActive,
      detectors: collectDetectorRows()
    };
  }

  function syncEditRestoreButton() {
    if (!btnRegisterRestore) return;
    btnRegisterRestore.hidden = formMode !== "edit" || !editBaseline;
    btnRegisterRestore.disabled = !editBaseline || isRestoringEdit || isSubmitting ||
      JSON.stringify(captureEditValues()) === JSON.stringify(editBaseline);
  }

  async function restoreEditValues() {
    if (!editBaseline || isRestoringEdit || isSubmitting) return;
    var baseline = editBaseline;
    var observationId = editingObservationId;
    isRestoringEdit = true;
    syncEditRestoreButton();
    try {
      if (latestLive.isGpsActive && typeof onGpsToggle === "function") await onGpsToggle();
      if (editBaseline !== baseline || editingObservationId !== observationId || !isRegisterPopupVisible()) return;
      if (latestLive.isGpsActive) return;
      latestLive.lat = baseline.lat;
      latestLive.lng = baseline.lng;
      latestLive.heading = baseline.liveHeading;
      if (regPlaceEl) regPlaceEl.value = baseline.place;
      if (regBearEl) regBearEl.value = baseline.bear;
      refreshEditorHistory(true);
      var originalFrequency = baseline.frequency ? JSON.parse(baseline.frequency) : null;
      refreshFrequencyOptions(false, originalFrequency);
      if (regCoordEl) regCoordEl.value = baseline.coord;
      if (regHeadingEl) regHeadingEl.value = baseline.heading;
      regionField.reset(baseline.region, Number(baseline.lat.toFixed(5)), Number(baseline.lng.toFixed(5)));
      setDetectorRows(baseline.detectors);
      clearAllValidationErrors();
      clearDetectorRowErrors();
      renderLiveFields();
      emitManualPreview({ shouldFocus: true });
      statusEl.textContent = "관측점 정보를 원래대로 되돌렸습니다.";
      highlightStatusOnce();
    } finally {
      isRestoringEdit = false;
      syncEditRestoreButton();
    }
  }

  function clearManualPreview() {
    if (typeof onManualPreview === "function") {
      onManualPreview(null);
    }
  }

  function isManualMapControlEnabled() {
    return isManualEntryEnabled() && isRegisterPopupVisible();
  }

  // 맵 클릭으로 전달된 좌표를 수동 입력 필드에 적용한다. (GPS OFF 모드일 때만)
  function applyMapClickCoordinate(lat, lng) {
    if (!isManualMapControlEnabled()) return false;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;

    latestLive.lat = lat;
    latestLive.lng = lng;
    
    if (regCoordEl) {
      regCoordEl.value = lat.toFixed(5) + ", " + lng.toFixed(5);
    }
    
    renderLiveFields();
    emitManualPreview();
    syncEditRestoreButton();
    
    return true;
  }

  // 맵 드래그 회전으로 계산된 방향각을 수동 입력값으로 적용한다.
  function applyMapHeadingDegrees(headingDeg) {
    if (!isManualMapControlEnabled()) return false;

    var parsedHeading = parseManualHeadingInput(headingDeg);
    if (!Number.isFinite(parsedHeading)) return false;

    latestLive.heading = parsedHeading;
    if (regHeadingEl) {
      regHeadingEl.value = String(Math.round(parsedHeading));
    }

    renderLiveFields();
    emitManualPreview();
    syncEditRestoreButton();
    return true;
  }

  function applyManualInputValues() {
    if (!isManualEntryEnabled()) return;

    var coordParsed = parseManualCoordInput(regCoordEl ? regCoordEl.value : "");
    var headingParsed = parseManualHeadingInput(regHeadingEl ? regHeadingEl.value : "");

    if (coordParsed) {
      latestLive.lat = coordParsed.lat;
      latestLive.lng = coordParsed.lng;
    }
    refreshBoundary(coordParsed ? coordParsed.lat : null, coordParsed ? coordParsed.lng : null);

    if (Number.isFinite(headingParsed)) {
      latestLive.heading = headingParsed;
    }

    emitManualPreview();
  }

  // 등록 팝업을 열고 위치/UI 상태를 초기 표시로 맞춘다.
  function open() {
    clearSdrContext();
    clearBoundaryLookup();
    void loadBearEntityCatalog();
    if (registerBoxEl) registerBoxEl.classList.remove("hidden");
    formMode = "create";
    historyOn = true;
    refreshEditorHistory(true);
    editBaseline = null;
    syncEditRestoreButton();
    syncGpsToggleModeUi();
    clearAllValidationErrors();
    if (!latestLive.isGpsActive) {
      // 등록창을 다시 열 때마다 현재 화면 기준 기본 좌표를 다시 계산한다.
      latestLive.lat = null;
      latestLive.lng = null;
    }
    applyLastOwnerDefault();
    setPeekMode(false);
    clearInlinePosition();
    void loadDetectorCatalogOptions();
    ensureDetectorRowAutocomplete();
    applyMobileViewportSizing();
    keepPopupInViewport(true);
    if (updateRegistrationPreview) updateRegistrationPreview();
    renderLiveFields();
    emitManualPreview({ shouldFocus: true });
    statusEl.textContent = "🧭 관측점 등록(GPS ON 시 위치 자동 갱신)";
    highlightStatusOnce();
  }

  function openFromSdr(context, onCancel) {
    if (isSubmitting) return false;
    var code = String(context && context.bearCode || "").trim();
    var hz = Number(context && context.frequencyHz);
    var maxHz = context && context.receiver === "IC-R30" ? 3304999000 : 999999990;
    if (!Number.isSafeInteger(hz) || hz < 100000 || hz > maxHz) return false;
    var reuseDraft = isRegisterPopupVisible();
    if (reuseDraft && formMode !== "create") return false;
    if (reuseDraft) {
      closeBearPicker();
      setPeekMode(false);
    } else {
      resetFormState();
      open();
    }
    regBearEl.value = code;
    if (context.useLiveDirection && Number.isFinite(context.liveHeading)) {
      latestLive.heading = ((context.liveHeading % 360) + 360) % 360;
      if (regHeadingEl) regHeadingEl.value = String(Math.round(latestLive.heading) % 360);
      renderLiveFields();
    }
    refreshEditorHistory(true);
    refreshFrequencyOptions(false, { hz: hz, slot: context.frequencySlot || null });
    clearCoreFieldError(regBearEl);
    regBearEl.readOnly = false;
    if (btnBearFind) btnBearFind.disabled = false;
    sdrFrequencyHz = hz;
    void loadBearEntityCatalog();
    if (sdrSourceEl) {
      sdrSourceEl.textContent = (context.receiver === "IC-R30" ? "IC-R30 Bluetooth" : "SDR") +
        " · " + window.BearSdrAnimals.formatHz(hz) + " MHz · " +
        (context.receiver === "IC-R30" ? String(context.mode || "") : "CW");
      sdrSourceEl.hidden = false;
    }
    sdrReturn = typeof onCancel === "function" ? onCancel : null;
    if (reuseDraft) {
      applyMobileViewportSizing();
      keepPopupInViewport(false);
    }
    return true;
  }

  // 관측점 수정 모드로 팝업을 열고 기존 데이터를 폼에 채운다.
  async function openForEdit(observation) {
    var editableRow;
    try {
      editableRow = await window.BearObservationSync.assertEditable(String(observation && observation.id || ""));
    } catch (error) { statusEl.textContent = error.message; return; }
    clearBoundaryLookup();
    var target = { ...(observation || {}), ...editableRow, bearCode: editableRow.bear_code,
      adminRegion: editableRow.admin_region, detectors: typeof editableRow.detectors_json === "string" ? JSON.parse(editableRow.detectors_json || "[]") : editableRow.detectors_json || [] };
    var targetId = String(target.id || "").trim();
    if (!targetId) {
      statusEl.textContent = "⚠️ 수정할 관측점 정보가 올바르지 않습니다.";
      triggerLightErrorVibration();
      return;
    }

    if (registerBoxEl) registerBoxEl.classList.remove("hidden");
    clearAllValidationErrors();
    setPeekMode(false);
    clearInlinePosition();
    void loadDetectorCatalogOptions();
    applyMobileViewportSizing();
    keepPopupInViewport(true);

    formMode = "edit";
    syncGpsToggleModeUi();
    editingObservationId = targetId;
    editingRevision = window.BearObservationSync.revision(editableRow);
    // 수정 팝업을 닫을 때(onClose) 목록 패널 복원 콜백이 실행되도록 suppress를 끈다.
    suppressCloseCallback = false;
    if (registerTitleEl) registerTitleEl.textContent = "관측점 수정";
    if (btnRegSubmit) btnRegSubmit.textContent = "수정";
    if (btnRegCancel) btnRegCancel.textContent = "취소";

    if (regPlaceEl) regPlaceEl.value = String(target.place || target.name || "").trim();
    if (regOwnerEl) regOwnerEl.value = String(target.owner || "").trim();
    if (regOwnerEl) regOwnerEl.readOnly = true;
    if (regTeamSelectEl) regTeamSelectEl.hidden = true;
    if (regTeamEl) regTeamEl.hidden = false;
    regOwnerEl?.closest(".obs-reg-identity")?.classList.remove("is-manual");
    fitFixedOwnerField();
    editingTeamRecord = target;
    var currentTeam = window.BearTeamDisplay?.resolve(target) || target;
    updateTeamLabel(currentTeam.team_name || "미지정", currentTeam.team_color);
    if (regBearEl) regBearEl.value = String(target.bearCode || target.bear_code || "").trim();
    historyOn = true;
    refreshEditorHistory(true);
    refreshFrequencyOptions(false, target.frequency_hz == null ? null : { hz: Number(target.frequency_hz), slot: target.frequency_slot || null });
    void loadBearEntityCatalog();

    latestLive.lat = Number(target.lat);
    latestLive.lng = Number(target.lng);
    latestLive.heading = parseHeadingNumber(target.heading);
    latestLive.isGpsActive = false;
    var savedRegion = target.adminRegion != null ? target.adminRegion : target.admin_region;
    if (savedRegion != null && String(savedRegion).trim()) {
      regionField.reset(String(savedRegion), Number(latestLive.lat.toFixed(5)), Number(latestLive.lng.toFixed(5)));
    }

    if (btnGpsToggle) {
      btnGpsToggle.disabled = false;
      syncGpsToggleUi(false);
    }

    setDetectorRows(target.detectors);
    setDetectorsCollapsed(false);
    ensureDetectorRowAutocomplete();

    // 수정 팝업 진입 시 좌표/방향각 입력값을 현재 관측점 값으로 강제 동기화한다.
    // (manual 모드 렌더는 기존 입력값이 남아 있으면 덮어쓰지 않기 때문에 여기서 명시적으로 세팅)
    if (regCoordEl && Number.isFinite(latestLive.lat) && Number.isFinite(latestLive.lng)) {
      regCoordEl.value = latestLive.lat.toFixed(5) + ", " + latestLive.lng.toFixed(5);
    } else if (regCoordEl) {
      regCoordEl.value = "";
    }
    if (regHeadingEl && Number.isFinite(latestLive.heading)) {
      regHeadingEl.value = String(Math.round(latestLive.heading));
    } else if (regHeadingEl) {
      regHeadingEl.value = "";
    }

    renderLiveFields();
    emitManualPreview({ shouldFocus: true });
    editBaseline = captureEditValues();
    syncEditRestoreButton();
    statusEl.textContent = "✏️ 관측점 정보를 수정하세요.";
  }

  // 등록 팝업을 숨기고 필요 시 폼 상태를 초기화한다.
  function hide(shouldReset) {
    clearTimeout(historyTimer);
    historyCode = "";
    if (typeof onHistoryClose === "function") onHistoryClose();
    editBaseline = null;
    syncEditRestoreButton();
    clearSdrContext();
    clearBoundaryLookup();
    closeBearPicker();
    if (registerBoxEl) registerBoxEl.classList.add("hidden");
    if (shouldReset) resetFormState();
  }

  // 등록 팝업을 닫고 onClose 콜백을 실행한다.
  function close() {
    if (isRegisterPopupVisible()) window.__bpTriggerHapticImpact?.("LIGHT");
    var shouldSuppressClose = suppressCloseCallback;
    var returnToSdr = sdrReturn;
    hide(true);
    if (typeof window.__bpSetDefaultStatus === "function") {
      window.__bpSetDefaultStatus();
    } else {
      statusEl.textContent = "반달가슴곰 위치추적분석";
    }
    if (!shouldSuppressClose && onClose) onClose();
    if (returnToSdr) returnToSdr();
  }

  // 등록 팝업 관련 DOM 이벤트를 한 번에 바인딩한다.
  function bindEvents() {
    if (historyButtonEl) historyButtonEl.addEventListener("click", function () { historyOn = !historyOn; refreshEditorHistory(true); });
    if (btnRegisterRestore) btnRegisterRestore.addEventListener("click", function () { void restoreEditValues(); });
    if (obsRegFormEl) {
      obsRegFormEl.addEventListener("input", syncEditRestoreButton);
      obsRegFormEl.addEventListener("change", syncEditRestoreButton);
    }
    if (btnDetToggle) btnDetToggle.addEventListener("click", function () {
      setDetectorsCollapsed(btnDetToggle.getAttribute("aria-expanded") === "true");
    });
    if (btnBearFind) btnBearFind.addEventListener("click", openBearPicker);
    if (bearPickerSearchEl) bearPickerSearchEl.addEventListener("input", renderBearPickerList);
    window.addEventListener("resize", alignBearPickerSort);
    document.querySelectorAll(".bear-picker__sort [data-bear-sort]").forEach(function (button) {
      button.addEventListener("click", function () {
        var key = button.getAttribute("data-bear-sort");
        bearSortDirection = bearSortKey === key && bearSortDirection === "asc" ? "desc" : "asc";
        bearSortKey = key;
        renderBearPickerList();
      });
    });
    if (bearPickerCancelEl) bearPickerCancelEl.addEventListener("click", closeBearPicker);
    if (bearPickerCloseEl) bearPickerCloseEl.addEventListener("click", closeBearPicker);
    if (bearPickerEl) bearPickerEl.addEventListener("click", function (event) {
      if (event.target === bearPickerEl) closeBearPicker();
    });
    if (bearPickerConfirmEl) bearPickerConfirmEl.addEventListener("click", function () {
      if (!selectedBearCode || !bearEntityItems.some(function (item) { return item.bearCode === selectedBearCode; })) return;
      if (regBearEl) {
        regBearEl.value = selectedBearCode;
        regBearEl.dispatchEvent(new Event("change", { bubbles: true }));
      }
      closeBearPicker();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && bearPickerEl && !bearPickerEl.classList.contains("hidden")) {
        event.preventDefault();
        closeBearPicker();
      }
    });
    if (btnRegisterClose) btnRegisterClose.addEventListener("click", function() {
      close();
    });
    if (btnRegisterPeek) btnRegisterPeek.addEventListener("click", function() {
      setPeekMode(!isPeekMode);
    });
    if (btnDetAdd) btnDetAdd.addEventListener("click", function() {
      addDetRow();
    });
    if (btnDetRemove) btnDetRemove.addEventListener("click", function() {
      removeDetRow();
    });

    if (btnRegSubmit) btnRegSubmit.addEventListener("click", function() {
      if (formMode === "edit") {
        void submitObservationEdit();
        return;
      }
      void submitObservation();
    });
    if (btnRegCancel) btnRegCancel.addEventListener("click", function() {
      close();
    });

    if (detListEl) detListEl.addEventListener("change", function(e) {
      var target = e.target;
      if (!target) return;
      var row = target.closest(".det-row");
      syncDetectorRowErrorState(row);
    });

    if (detListEl) detListEl.addEventListener("input", function(e) {
      var target = e.target;
      if (!target) return;
      var row = target.closest(".det-row");
      syncDetectorRowErrorState(row);
    });

    // GPS ON/OFF 토글 버튼 클릭 이벤트
    // 클릭 시 client-ol의 toggleMyLocation()을 호출하여 실제 GPS를 켜고/끈다.
    // 상태 반영은 updateLiveData({ isGpsActive }) 콜백을 통해 수동으로 처리한다.
    if (btnGpsToggle) {
      btnGpsToggle.addEventListener("click", function() {
        if (typeof onGpsToggle === "function") {
          onGpsToggle();
        }
      });
    }

    if (regCoordEl) {
      regCoordEl.addEventListener("input", function() {
        clearCoreFieldError(regCoordEl);
        applyManualInputValues();
      });
      regCoordEl.addEventListener("blur", function() {
        if (!isManualEntryEnabled()) return;
        var parsed = parseManualCoordInput(regCoordEl.value);
        if (!parsed) return;
        regCoordEl.value = parsed.lat.toFixed(5) + ", " + parsed.lng.toFixed(5);
        applyManualInputValues();
      });
    }

    if (regHeadingEl) {
      regHeadingEl.addEventListener("input", function() {
        clearCoreFieldError(regHeadingEl);
        applyManualInputValues();
      });
      regHeadingEl.addEventListener("blur", function() {
        if (!isManualEntryEnabled()) return;
        var parsed = parseManualHeadingInput(regHeadingEl.value);
        if (!Number.isFinite(parsed)) return;
        regHeadingEl.value = String(Math.round(parsed));
      });
    }

    if (regOwnerEl) {
      regOwnerEl.addEventListener("input", function() {
        clearCoreFieldError(regOwnerEl);
        fitFixedOwnerField();
      });
    }
    if (regTeamSelectEl) regTeamSelectEl.addEventListener("change", function() {
      clearCoreFieldError(regTeamSelectEl);
      var team = (window.BearAppSettings?.store?.snapshot()?.items || []).find(item => item.id === regTeamSelectEl.value);
      updateTeamLabel(team?.name || "", team?.color);
    });

    if (regPlaceEl) {
      regPlaceEl.addEventListener("input", function() {
        clearCoreFieldError(regPlaceEl);
      });
    }

    if (regBearEl) {
      regBearEl.addEventListener("input", function() {
        refreshFrequencyOptions(true);
        refreshEditorHistory(false);
        clearCoreFieldError(regBearEl);
      });
      regBearEl.addEventListener("change", function() {
        refreshFrequencyOptions(true);
        refreshEditorHistory(true);
        clearCoreFieldError(regBearEl);
      });
    }
    if (regFrequencyEl) regFrequencyEl.addEventListener("change", syncDependentSelects);
    if (frequencyNoticeEl) frequencyNoticeEl.addEventListener("click", function () {
      window.__bpShowToast?.(String(regBearEl?.value || "").trim() ? "선택한 개체의 등록된 주파수가 없습니다." : "먼저 개체번호를 입력하거나 선택해주세요.");
    });
    if (strengthNoticeEl) strengthNoticeEl.addEventListener("click", function () {
      window.__bpShowToast?.("감도를 선택하려면 먼저 주파수를 선택해주세요.");
    });

    if (registerHeaderEl) {
      registerHeaderEl.addEventListener("mousedown", function(e) {
        if (e.target && e.target.closest("button")) return;
        e.preventDefault();
        startDrag(e.clientX, e.clientY);
      });

      registerHeaderEl.addEventListener("touchstart", function(e) {
        if (!e.touches || e.touches.length === 0) return;
        if (e.target && e.target.closest("button")) return;
        startDrag(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
    }

    window.addEventListener("mousemove", function(e) {
      moveDrag(e.clientX, e.clientY);
    });

    window.addEventListener("touchmove", function(e) {
      if (!e.touches || e.touches.length === 0) return;
      moveDrag(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    window.addEventListener("mouseup", function() {
      endDrag();
    });

    window.addEventListener("touchend", function() {
      endDrag();
    });

    window.addEventListener("resize", function() {
      applyMobileViewportSizing();
      keepPopupInViewport(false);
    });

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", function() {
        applyMobileViewportSizing();
        keepPopupInViewport(false);
      });

      window.visualViewport.addEventListener("scroll", function() {
        applyMobileViewportSizing();
        keepPopupInViewport(false);
      });
    }
  }

  // 모듈 초기 진입 시 이벤트/초기 UI를 세팅한다.
  function initialize() {
    bindEvents();
    setDetectorRows([]);
    renderEmptyDetectorState();
    syncDetBtns();
    renderLiveFields();
  }

  return {
    initialize,
    open,
    openFromSdr,
    isOpen: isRegisterPopupVisible,
    openForEdit,
    hide,
    handleBackNavigation,
    updateLiveData,
    applyMapClickCoordinate,
    applyMapHeadingDegrees,
    isManualMapControlEnabled
  };
};
