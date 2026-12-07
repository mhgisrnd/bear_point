(function () {
  "use strict";
  const trigger = document.getElementById("btn-sdr-diagnostics");
  if (!trigger) return;
  const dialog = document.createElement("dialog");
  dialog.className = "sdr-dialog";
  dialog.setAttribute("aria-labelledby", "sdr-title");
  dialog.innerHTML = `
    <div class="sdr-header"><div class="sdr-title-group"><h2 id="sdr-title">수신기</h2></div><button type="button" data-design-preview hidden>화면 미리보기</button><button type="button" data-back hidden aria-label="탐색 재개">‹ 탐색</button><button type="button" data-header-disconnect hidden>연결 해제</button><button type="button" data-close aria-label="수신기 닫기">×</button></div>
    <nav class="sdr-workflow" aria-label="수신 단계">
      <button type="button" data-sdr-stage="connection"><span>1</span>연결</button>
      <button type="button" data-sdr-stage="setup"><span>2</span>개체·주파수</button>
      <button type="button" data-sdr-stage="monitor"><span>3</span>수신</button>
      <button type="button" data-sdr-stage="direction" hidden><span>4</span>방향 탐색</button>
      <button type="button" data-sdr-stage="diagnostics">수신 진단</button>
    </nav>
    <p data-design-preview-notice class="sdr-design-preview-notice" role="status" hidden>PC 화면 미리보기 · 실제 수신기가 연결된 상태가 아니며 표시 값은 예시입니다. 장비 제어 및 관측점 등록은 실행되지 않습니다.</p>
    <div class="sdr-body">
    <div data-receiver-selector class="sdr-operation" role="group" aria-label="수신기 연결 방식"></div>
    <section class="sdr-section sdr-direction" data-direction-panel hidden>
      <div class="sdr-direction-ar-target" data-direction-ar-target hidden></div>
      <h3 class="sdr-stage-heading">방향별 신호</h3>
      <div class="sdr-direction-layout">
        <figure class="sdr-direction-visual">
          <svg class="sdr-direction-dial" viewBox="-100 -66 332 332" role="img" aria-label="나침반과 방향별 수신 신호 세기">
            <circle class="sdr-direction-face" cx="66" cy="100" r="95"/>
            <circle class="sdr-direction-guide" cx="66" cy="100" r="106"/>
            <circle class="sdr-direction-guide" cx="66" cy="100" r="145"/>
            <g data-direction-rotate><g data-direction-sector></g><g data-direction-ring class="heading-dial__ring"></g><g data-direction-bearing-coverage></g><g data-direction-chart></g><g data-direction-marker></g></g>
            <path data-direction-index class="heading-dial__index" d="M60 8H72L66 18Z" hidden/>
            <text data-direction-heading x="66" y="99" class="sdr-direction-bearing">—°</text>
            <text data-direction-caption x="66" y="120" class="sdr-direction-caption">기기 방향</text>
          </svg>
          <figcaption class="sdr-note">안쪽 표시는 돌아본 방향, 바깥 막대는 잡힌 신호의 상대 세기예요.</figcaption>
        </figure>
        <div class="sdr-direction-content">
          <ol class="sdr-direction-steps" aria-label="방향 측정 단계"><li data-direction-coarse-step aria-current="step">360° 탐색</li><li data-direction-fine-step>90° 정밀 측정</li></ol>
          <p data-direction-guide class="sdr-note">안테나와 태블릿 화면 위쪽을 맞춘 채, 같은 자리에서 수평을 유지하며 40~60초에 걸쳐 한 바퀴 도세요.</p>
          <div class="sdr-direction-actions">
            <button type="button" class="sdr-primary" data-direction-start disabled>360° 탐색 시작</button>
            <button type="button" class="sdr-primary" data-direction-refine hidden>후보 방향 정밀 측정</button>
            <button type="button" class="sdr-secondary" data-direction-refine-alternative hidden></button>
            <button type="button" class="sdr-secondary" data-direction-direct disabled>90° 직접 탐색</button>
            <button type="button" data-direction-finish hidden disabled>측정 중단</button>
            <button type="button" class="sdr-quiet" data-direction-reset hidden disabled>결과 지우기</button>
          </div>
          <progress data-direction-progress max="360" value="0" aria-label="회전 진행도"></progress>
          <p data-direction-status class="sdr-note"></p>
          <p data-direction-feedback class="sdr-direction-target" hidden></p>
          <p class="sdr-direction-target" data-direction-target-guide hidden></p>
          <details class="sdr-direction-camera sdr-help" data-direction-camera-options hidden><summary>카메라 보정 (실험)</summary>
            <button type="button" class="sdr-secondary" data-direction-camera-button hidden>카메라 보정 켜기</button>
            <video data-direction-camera-video hidden autoplay muted playsinline aria-label="카메라 보정에 사용하는 후면 영상"></video>
            <p data-direction-camera-status class="sdr-note" hidden></p>
            <button type="button" class="sdr-secondary" data-direction-ar-button hidden disabled>ARCore 테스트</button>
            <button type="button" data-direction-ar-exit hidden>AR 화면 닫기</button>
            <p data-direction-ar-status class="sdr-note" hidden></p>
            <p data-direction-ar-input class="sdr-note" hidden></p>
          </details>
          <div data-direction-report hidden aria-live="polite">
            <strong data-direction-result></strong><p data-direction-detail class="sdr-note"></p><p data-direction-samples class="sdr-note"></p><p data-direction-coverage class="sdr-note"></p>
          </div>
        </div>
      </div>
    </section>
    <section data-bluetooth class="sdr-workspace" hidden aria-label="Bluetooth IC-R30 수신기"></section>
    <div data-usb-content class="sdr-workspace">
    <p class="sdr-message sdr-workflow-error" role="alert"></p>
    <div class="sdr-connection-pane">
    <section data-usb-section class="sdr-usb-section sdr-connection" data-connected="false" aria-label="USB 수신기">
      <div class="sdr-connection-heading"><h3 data-usb-heading class="sdr-stage-heading"><span class="sdr-step" aria-hidden="true">1</span> 수신기 연결</h3><div class="sdr-usb-tools sdr-connection-tools"><button type="button" data-refresh>기기 새로고침</button><button type="button" data-disconnect class="sdr-quiet" hidden>연결 해제</button></div></div>
      <p class="sdr-status sdr-connection-status" role="status">USB 연결 대기</p>
      <div data-devices class="sdr-device-list"></div>
      <details data-usb-pairing class="sdr-help"><summary>처음 연결하는 경우</summary><p>USB OTG 어댑터로 수신기를 연결한 뒤 기기 목록에서 연결을 누르고 USB 접근 권한을 허용하세요.</p></details>
    </section>
    </div>
    <section data-settings-section class="sdr-section" hidden>
      <div class="sdr-animals-pane">
        <h3 class="sdr-stage-heading"><span class="sdr-step" aria-hidden="true">2</span> 개체 · 주파수 설정</h3>
        <div class="sdr-operation" role="group" aria-label="수신 방식"><button type="button" data-task-scan aria-pressed="false">대역 탐색</button><button type="button" data-task-fixed aria-pressed="true">개별 탐색</button></div>
        <div data-animal-picker class="sdr-animal-picker">
          <div class="sdr-animal-heading"><strong>찾을 개체</strong><button type="button" data-animal-clear disabled>선택 해제</button><button type="button" data-animal-refresh>목록 새로고침</button></div>
          <div data-animal-results class="sdr-catalog-results">
          <form data-animal-search-form role="search"><input type="search" data-animal-search aria-label="개체 번호 검색" placeholder="개체 번호 검색" autocomplete="off" enterkeyhint="search"></form>
          <p data-animal-notice class="sdr-note" role="status"></p><div class="sdr-animal-list-tools"><p data-animal-count class="sdr-note" role="status"></p><button type="button" data-animal-favorites-filter aria-pressed="false">☆ 즐겨찾기</button></div><div data-animal-list class="sdr-animal-list" aria-label="개체 검색 결과"></div></div>
        </div>
      </div>
      <div data-usb-tuning class="sdr-tuning-pane">
        <div class="sdr-wide sdr-frequency-field" data-frequency-field>
          <div class="sdr-frequency-heading"><div><strong>수신 주파수</strong><span data-frequency-range>MHz</span><span data-frequency-animal class="sdr-frequency-animal" aria-live="polite" hidden></span></div><button type="button" data-frequency-edit aria-expanded="false">직접 입력</button></div>
          <div data-frequency-entry class="sdr-frequency-entry" hidden><input data-frequency-draft type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="수신 주파수 MHz" aria-describedby="sdr-frequency-error" placeholder="148.24130" /><span data-frequency-error id="sdr-frequency-error" role="status" hidden></span></div>
          <div data-frequency-digits class="sdr-frequency-digits" role="group" aria-label="주파수 자릿수 조정">${window.BearSdrFrequency.markup()}</div>
          <input data-frequency type="hidden" value="150.000" />
        </div>
      <fieldset data-settings class="sdr-settings" disabled>
        <div class="sdr-fields">
        <div class="sdr-wide sdr-scan-fields" data-scan-fields hidden><label>시작 주파수 <span>MHz</span><input data-scan-start type="number" min="0.1" max="999.999" step="0.001" value="148.000" inputmode="decimal"></label><label>끝 주파수 <span>MHz</span><input data-scan-end type="number" min="0.1" max="999.999" step="0.001" value="174.000" inputmode="decimal"></label></div>
        </div>

        <details class="sdr-advanced" data-advanced-settings><summary>상세 설정<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></summary>
        <div class="sdr-fields sdr-tuning-options">
        <label data-rtl-gain>감도 <span>Gain dB</span><input data-gain type="number" min="-10" max="50" step="0.1" value="50" inputmode="decimal"><small data-gain-info>기본 최대 요청 · 튜너 지원값으로 적용</small></label>
        <label data-rtl-ppm>주파수 보정 <span>PPM</span><input data-ppm type="number" min="-100" max="100" step="1" value="0" inputmode="numeric"></label>
        <label data-threshold-field hidden>감지 기준 <span>주변 잡음 대비 dB</span><input data-threshold type="number" min="6" max="30" step="1" value="10" inputmode="numeric"></label>
        </div></details><input data-rate type="hidden" value="1024000"><input data-dwell type="hidden" value="5000"><p data-window class="sdr-note" hidden></p>
      </fieldset>
      </div>
    </section>
    <section data-result class="sdr-section sdr-signal-pane" hidden>
      <h3 class="sdr-stage-heading"><span class="sdr-step" aria-hidden="true">3</span> 신호 확인</h3>
      <p data-animal-target class="sdr-animal-target" hidden></p>
      <div data-scan-results hidden><p data-scan-progress class="sdr-scan-progress">탐색 대기</p><div class="sdr-candidate-heading"><strong data-candidate-heading>신호 후보</strong><span data-candidate-count>0개</span></div><div data-candidates></div></div>
      <div data-fixed-results>
      <div class="sdr-readout-row"><p class="sdr-frequency-readout" data-frequency-readout aria-live="polite">수신 주파수 —</p><div data-audio-panel><button type="button" data-audio disabled aria-pressed="false">소리 켜기</button></div></div><div class="sdr-listening-level"><label>청취 증폭<select data-audio-gain aria-label="CW 청취 증폭"><option value="-1">자동</option><option value="0">원음</option><option value="6">2배</option><option value="12">4배</option><option value="18">8배</option><option value="24">16배</option><option value="30">32배</option><option value="36">64배</option><option value="42">126배 · 42 dB</option><option value="48">251배 · 48 dB</option><option value="54">501배 · 54 dB</option><option value="60">1,000배 · 60 dB</option><option value="-2">자동 · 약신호 (최대 약 251배)</option></select></label><label>청취 필터<select data-cw-filter aria-label="CW 청취 필터"><option value="0">기본 · 약 2.2 kHz</option><option value="1">좁게 · 약 1.2 kHz</option><option value="2">넓게 · 약 4.0 kHz</option><option value="3">약신호 추적 · 약 200 Hz</option><option value="4">약신호 추적 · 약 500 Hz</option><option value="5" selected>약신호 추적 · 약 150 Hz</option><option value="6">후보 고정 · 약 250 Hz</option></select></label></div><p class="sdr-note" data-weak-tracking-status>반복 신호를 찾으면 주변을 집중해 듣습니다. 자동 추적이 잘못될 수 있으니 기본 필터와 비교하세요.</p><p data-audio-status class="sdr-note" hidden></p>
      <div class="sdr-signal-panels">
      <div class="sdr-strength"><div class="sdr-strength-heading"><strong>수신 신호 세기</strong><span data-strength-value>측정 대기</span></div><div class="sdr-strength-bars" data-strength-bars role="meter" aria-label="청취 주파수 상대 신호 세기" aria-valuemin="0" aria-valuemax="10" aria-valuenow="0">${Array.from({ length: 10 }, (_, i) => `<span data-strength-bar="${i}" style="height:${8 + i * 3}px"></span>`).join("")}</div><p class="sdr-note" data-strength-state>청취 주파수 주변의 상대 신호 세기</p>
      <div class="sdr-metrics"><div><span>수신 데이터</span><strong data-throughput>—</strong></div><div><span>대역 전력</span><strong data-power>—</strong></div></div>
      </div>
      <figure class="sdr-spectrum"><figcaption><strong>스펙트럼</strong></figcaption>
        <canvas data-spectrum role="img" aria-label="수신 시작 후 주파수별 전력 그래프가 표시됩니다."></canvas>
        <p data-spectrum-summary class="sdr-note">수신 대기</p>
      </figure>
      </div>
      <p data-spectrum-info class="sdr-note" hidden></p>
      </div>
    </section>
    <div data-diagnostic-section class="sdr-diagnostics-pane">
      <section class="sdr-reception-diagnostic">
        <h3>수신 진단</h3>
        <div class="sdr-log-actions"><button type="button" data-diagnostic-start class="sdr-primary" disabled>10초 기록</button><button type="button" data-diagnostic-stop disabled>기록 종료</button></div>
        <p class="sdr-note">CW 수신 중 수신음, 신호 세기, 원본 I/Q를 10초간 기록합니다.</p>
        <p data-diagnostic-status class="sdr-note" role="status">기록 대기</p>
        ${window.BearSdrDiagnosticTrace.markup("diagnostic")}
        <details class="sdr-help" data-rtl-comparison><summary>고급 진단</summary>
          <p>RTL-SDR의 감도와 샘플레이트 등을 바꿔 약 2분간 비교합니다. 위치와 안테나 방향을 유지하세요.</p>
          <button type="button" data-diagnostic-compare disabled>수신 비교 진단</button>
        </details>
      </section>
      <section class="sdr-reception-diagnostic sdr-saved-log-list">
        <h3>USB 저장된 로그</h3>
        <p data-diagnostic-saved-status class="sdr-note" role="status">저장된 기록 없음</p>
        <div class="sdr-log-actions"><button type="button" data-diagnostic-save disabled>파일 저장</button><button type="button" data-diagnostic-share disabled>파일 공유</button><button type="button" data-diagnostic-delete class="sdr-danger" disabled>선택 삭제</button></div>
        ${window.BearSdrLogs.markup("diagnostic", "저장된 USB 수신 진단 기록")}
        <audio data-diagnostic-player controls preload="none" aria-label="저장된 USB 수신음" hidden></audio>
      </section>
    </div>

    </div></div>
    <div class="sdr-footer" hidden>
      <p data-receiver-context class="sdr-footer-context"></p>
      <div class="sdr-actions sdr-run"><button type="button" class="sdr-primary" data-start disabled>수신 시작</button><button type="button" data-stop disabled>정지</button></div>
      <button type="button" class="sdr-primary sdr-register-observation sdr-stage-action" data-register-observation hidden>관측점 등록</button>
    </div>
    <div data-bt-footer class="sdr-receiver-footer" hidden></div>`;
  document.body.appendChild(dialog);
  const status = dialog.querySelector(".sdr-status");
  const message = dialog.querySelector(".sdr-message");
  const list = dialog.querySelector("[data-devices]");
  const refreshButton = dialog.querySelector("[data-refresh]");
  const disconnectButton = dialog.querySelector("[data-disconnect]");
  const headerDisconnect = dialog.querySelector("[data-header-disconnect]");
  const previewButton = dialog.querySelector("[data-design-preview]");
  const previewNotice = dialog.querySelector("[data-design-preview-notice]");
  const previewAllowed = window.Capacitor?.getPlatform?.() !== "android" &&
    ["localhost", "127.0.0.1", "[::1]", "::1"].includes(window.location?.hostname);
  let designPreview = false;
  previewButton.hidden = !previewAllowed;
  previewButton.setAttribute('aria-pressed', 'false');
  const startButton = dialog.querySelector("[data-start]");
  const stopButton = dialog.querySelector("[data-stop]");
  const settings = dialog.querySelector("[data-settings]");
  const frequency = dialog.querySelector("[data-frequency]");
  const rate = dialog.querySelector("[data-rate]");
  const gain = dialog.querySelector("[data-gain]");
  const ppm = dialog.querySelector("[data-ppm]");
  const RECEIVE_MODE = "cw";
  const DEEMPHASIS_US = 75;
  const audioButton = dialog.querySelector("[data-audio]");
  const spectrumCanvas = dialog.querySelector("[data-spectrum]");
  const spectrumSummary = dialog.querySelector("[data-spectrum-summary]");
  const settingsSection = dialog.querySelector("[data-settings-section]");
  const footer = dialog.querySelector(".sdr-footer");
  const resultSection = dialog.querySelector("[data-result]");
  // Numeric bridge limits; the connected tuner determines actual RF coverage.
  const frequencyBounds = { min: .1, max: 999.99999 };
  const sampleRates = [250000, 1024000, 1536000, 2048000, 2400000];
  let plugin = null;
  let busy = false;
  let disconnectingUsb = false;
  let current = null;
  let bluetooth = null;
  const renderDiagnosticAudio = window.BearSdrDiagnosticTrace.mount(dialog, "diagnostic");
  const usbLogs = window.BearSdrLogs.mount({
    scroll: dialog.querySelector("[data-diagnostic-log-scroll]"),
    list: dialog.querySelector("[data-diagnostic-record]"),
    selectAll: dialog.querySelector("[data-diagnostic-select-all]"),
    status: dialog.querySelector("[data-diagnostic-saved-status]"),
    player: dialog.querySelector("[data-diagnostic-player]"),
    save: dialog.querySelector("[data-diagnostic-save]"),
    share: dialog.querySelector("[data-diagnostic-share]"),
    remove: dialog.querySelector("[data-diagnostic-delete]"),
    run,
    describe: record => ({
      title: new Date(record.time).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }),
      detail: `${record.comparison ? "비교 진단" : record.hasAudio ? "수신음 · 수신 진단" : "수신 진단"} · ${(record.sizeBytes / 1e6).toFixed(1)} MB`
    }),
    loadAudio: id => plugin.getDiagnosticAudio({ id }),
    saveLogs: options => plugin.saveDiagnostic(options),
    shareLogs: options => plugin.shareDiagnostic(options),
    deleteLog: id => plugin.deleteDiagnostic({ id })
  });
  const directionExperimentEnabled = true;
  const directionPanel = dialog.querySelector("[data-direction-panel]");
  const direction = directionExperimentEnabled ? window.BearDirectionScan?.mount(directionPanel, { live: true }) : null;
  const workflowStages = { usb: null, bluetooth: null };
  let showingDiagnostics = false;
  const workflowButtons = ["connection", "setup", "monitor", "direction", "diagnostics"].map(stage => ({
    stage, button: dialog.querySelector(`[data-sdr-stage="${stage}"]`)
  }));
  function workflowTransport() { return bluetooth?.selected() ? "bluetooth" : "usb"; }
  function directionSource() {
    if (workflowTransport() === "bluetooth") {
      const reading = bluetooth.status().measurement;
      return bluetooth.audioActive?.() && Number.isFinite(reading?.frequencyHz) ? `bluetooth:${reading.frequencyHz}:${reading.mode}` : null;
    }
    const rf = current?.reception;
    return current?.receptionState === "receiving" && rf?.mode === "cw" && Number.isFinite(rf.listenFrequencyHz)
      ? `usb:${rf.listenFrequencyHz}` : null;
  }
  function updateDirection(audioFrame) {
    if (!direction || dialog.dataset.receiverStage !== "monitor") return;
    const source = directionSource();
    direction.update(dialog.open && !document.hidden, source, workflowTransport());
    const pulse = audioFrame || current?.reception;
    if (source && pulse && (audioFrame || source.startsWith("usb:"))) {
      direction.push(source, pulse.cwPulseTimeMs, pulse.cwDetectionAgeMs, pulse.cwDirectionDbfs,
        audioFrame ? pulse.cwToneHz : pulse.cwCandidateOffsetHz,
        audioFrame ? pulse.cwPulseWallTimeMs : current.cwPulseWallTimeMs);
    }
  }
  function goToStage(stage) {
    showingDiagnostics = stage === "diagnostics";
    if (!showingDiagnostics) workflowStages[workflowTransport()] = stage;
    renderWorkflow();
  }
  function renderWorkflow() {
    const transport = workflowTransport(), usingBluetooth = transport === "bluetooth";
    const connected = designPreview || (usingBluetooth ? bluetooth.status().state === "connected" : current?.state === "connected");
    headerDisconnect.hidden = designPreview || !connected;
    headerDisconnect.disabled = usingBluetooth ? bluetooth.disconnecting() : disconnectingUsb;
    const live = !usingBluetooth && ["starting", "receiving", "scanning", "stopping"].includes(current?.receptionState);
    const canSetup = designPreview || (connected && (usingBluetooth || !settingsSection.hidden));
    const canMonitor = designPreview || (connected && (usingBluetooth ? bluetooth.canMonitor() : !resultSection.hidden));
    const canFindDirection = !!direction && connected;
    if (!connected) workflowStages[transport] = null;
    else if (!workflowStages[transport]) workflowStages[transport] = live ? "monitor" : "setup";
    else if (workflowStages[transport] === "monitor" && !canMonitor && !usingBluetooth) workflowStages[transport] = "setup";
    const stage = showingDiagnostics ? "diagnostics" : workflowStages[transport] || "connection";
    const viewTransport = bluetooth?.showDiagnostics?.(showingDiagnostics) || transport;
    if (designPreview) {
      if (usingBluetooth) bluetooth?.renderDesignPreview?.();
      else {
        settingsSection.hidden = resultSection.hidden = footer.hidden = false;
        settings.disabled = false;
        settingsSection.querySelectorAll('button').forEach(button => { button.disabled = false; });
        dialog.querySelector('[data-frequency-readout]').textContent = '수신 주파수 148.241 MHz · 예시';
        dialog.querySelector('[data-strength-value]').textContent = '예시';
        dialog.querySelector('[data-receiver-context]').textContent = '화면 미리보기 · 실제 수신 아님';
        registerObservationButton.hidden = false;
      }
    }
    if (!showingDiagnostics || viewTransport === "bluetooth") usbLogs.resetPreview();
    if (!showingDiagnostics || viewTransport === "usb") bluetooth?.resetAudioPreview?.();
    if (dialog.dataset.receiverStage !== stage) dialog.querySelector(".sdr-body").scrollTop = 0;
    dialog.dataset.receiverStage = stage;
    dialog.dataset.receiverLive = String(live);
    dialog.dataset.directionAvailable = String(!!direction);
    directionPanel.hidden = stage !== "monitor";
    if (stage === "monitor" && dialog.open) {
      if (!designPreview) void window.BearReceiverCompass?.start().catch(() => {});
      updateDirection();
    } else {
      direction?.update(false, null);
      window.BearReceiverCompass?.release();
    }
    for (const item of workflowButtons) {
      item.button.setAttribute("aria-current", item.stage === stage ? showingDiagnostics ? "page" : "step" : "false");
      if (item.stage === "direction") item.button.hidden = true;
      item.button.disabled = item.stage === "setup" ? !canSetup : item.stage === "monitor" ? !canMonitor : item.stage === "direction" ? !canFindDirection : false;
    }
  }
  for (const item of workflowButtons) item.button.addEventListener("click", () => goToStage(item.stage));
  previewButton.addEventListener('click', () => {
    if (!previewAllowed) return;
    designPreview = !designPreview;
    previewButton.textContent = designPreview ? '미리보기 종료' : '화면 미리보기';
    previewButton.setAttribute('aria-pressed', String(designPreview));
    previewNotice.hidden = !designPreview;
    dialog.dataset.designPreview = String(designPreview);
    showingDiagnostics = false;
    workflowStages.usb = workflowStages.bluetooth = designPreview ? 'setup' : null;
    if (!designPreview) {
      bluetooth?.resetDesignPreview?.();
      resetDisconnectedUi();
    }
    renderWorkflow();
  });
  // 미리보기의 예시 화면에서 수신, 파일 삭제, 등록 등 실제 동작을 실행하지 않는다.
  dialog.addEventListener('click', event => {
    if (!designPreview || !event.target.closest?.('.sdr-workspace button, .sdr-footer button, .sdr-receiver-footer button')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  for (const type of ['input', 'change', 'keydown', 'keyup', 'submit']) dialog.addEventListener(type, event => {
    if (!designPreview || !event.target.closest?.('.sdr-workspace, .sdr-footer, .sdr-receiver-footer')) return;
    if (type === 'submit') event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  let listener = null;
  let listenerPromise = null;
  let sequence = 0;
  let connectionAttempt = 0;
  let usbRetuneAttempt = null;
  let task = "fixed", lastScan = null, restoredFixed = false, candidateSelected = false;
  let handledReceiverUiRequest = 0;
  let animalItems = [], selectedAnimal = null, selectedAnimalHz = null, catalogLoading = false, catalogLoaded = false;
  let animalCatalogRevision = 0, animalListRenderKey = "";
  const animalSearch = dialog.querySelector("[data-animal-search]");
  let animalSearchFocused = false;
  const animalList = dialog.querySelector("[data-animal-list]");
  const animalNotice = dialog.querySelector("[data-animal-notice]");
  const favoriteStorageKey = "bearpoint.sdrAnimalFavorites.v1";
  const favoriteCode = code => String(code).trim().toUpperCase();
  let favoriteCodes = new Set();
  let favoritesOnly = false, favoritesRevision = 0;
  try {
    const saved = JSON.parse(window.localStorage?.getItem(favoriteStorageKey) || "[]");
    if (Array.isArray(saved)) favoriteCodes = new Set(saved.filter(code => typeof code === "string" && code.trim()).map(favoriteCode));
  } catch (_) { /* A damaged or unavailable store must not prevent reception. */ }
  const favoritesFilter = dialog.querySelector("[data-animal-favorites-filter]");
  favoritesFilter.addEventListener("click", () => {
    toggleFavoritesFilter();
  });
  function toggleFavoritesFilter() {
    favoritesOnly = !favoritesOnly;
    animalList.scrollLeft = 0;
    renderAnimalPicker();
    bluetooth?.refreshFavorites();
  }
  function toggleFavorite(code) {
    const next = new Set(favoriteCodes), key = favoriteCode(code);
    if (next.has(key)) next.delete(key); else next.add(key);
    try {
      if (!window.localStorage) throw new Error("Storage unavailable");
      window.localStorage.setItem(favoriteStorageKey, JSON.stringify([...next].sort()));
      favoriteCodes = next; favoritesRevision++;
      finishAnimalSearch(); renderAnimalPicker();
      bluetooth?.refreshFavorites();
      return true;
    } catch (_) { message.textContent = "기기에 즐겨찾기를 저장하지 못했습니다."; return false; }
  }
  const registerObservationButton = dialog.querySelector("[data-register-observation]");
  const tuningPane = dialog.querySelector("[data-usb-tuning]");
  function animalFormat(hz) { return window.BearSdrAnimals?.formatHz(hz) || (hz / 1e6).toFixed(6).replace(/0+$/, "").replace(/\.(\d{0,2})$/, (_, digits) => "." + digits.padEnd(3, "0")); }
  function animalMatchesFrequency() {
    return !!(selectedAnimal && window.BearSdrFrequency.matchesAnimalFrequency(selectedAnimalHz, Math.round(Number(frequency.value) * 1e6)));
  }
  function animalPickerLocked() {
    return busy || isDiagnosticActive(current) || current?.state !== "connected" || task !== "fixed" ||
      ["starting", "stopping", "scanning"].includes(current?.receptionState);
  }
  function isDiagnosticActive(snapshot) {
    return !!snapshot?.diagnostic?.comparison?.active ||
      ["waiting", "recording", "packaging"].includes(snapshot?.diagnostic?.state);
  }
  async function restartFixedReception(audio) {
    restoredFixed = true;
    const attempt = ++connectionAttempt;
    usbRetuneAttempt = attempt;
    let restarted = false;
    try {
      await plugin.stopReception();
      await refresh();
      if (attempt !== connectionAttempt || !dialog.open || current?.state !== "connected") return;
      await startFixedReception(audio);
      restarted = true;
    } finally {
      if (!restarted && usbRetuneAttempt === attempt) usbRetuneAttempt = null;
    }
  }
  async function chooseAnimalFrequency(item, hz) {
    if (animalPickerLocked()) return;
    const live = current?.receptionState === "receiving";
    const receivedHz = current?.reception?.listenFrequencyHz || current?.reception?.frequencyHz;
    selectedAnimal = item; selectedAnimalHz = hz;
    const selectedSlot = item.frequencies.find(f => f.hz === hz)?.slot;
    window.BearSdrAnimals?.rememberSelection?.('usb', item.code, selectedSlot, hz);
    finishAnimalSearch();
    frequency.value = String(hz / 1e6); setFrequencyEditing(false); updateWindow();
    if (!live || receivedHz === hz) revealSignal(tuningPane);
    if (!live || receivedHz === hz) return;
    await run(() => restartFixedReception());
  }
  function renderAnimalPicker() {
    // A changed tuning value must not retain the previous registration target.
    if (selectedAnimal && !animalMatchesFrequency()) {
      selectedAnimal = null; selectedAnimalHz = null;
    }
    const restoreHz = current?.reception?.listenFrequencyHz || current?.reception?.frequencyHz;
    if (!selectedAnimal && current?.state === 'connected' && current?.reception?.hasSamples && task === 'fixed' &&
        !frequencyControls.editing() && Math.round(Number(frequency.value) * 1e6) === restoreHz) {
      const restored = window.BearSdrAnimals?.restoreSelection?.('usb', animalItems, restoreHz);
      if (restored) { selectedAnimal = restored.item; selectedAnimalHz = restored.hz; }
    }
    const tunedHz = frequencyControls.previewHz();
    const matchingCodes = window.BearSdrFrequency.matchingAnimalCodes(animalItems, tunedHz);
    const frequencyAnimal = dialog.querySelector("[data-frequency-animal]");
    frequencyAnimal.textContent = matchingCodes.join(", ");
    frequencyAnimal.hidden = task !== "fixed" || !matchingCodes.length;
    frequencyAnimal.setAttribute("aria-label", matchingCodes.length ? `등록 주파수 ±900 Hz 범위 개체 ${matchingCodes.join(", ")}` : "");
    const locked = animalPickerLocked();
    animalSearch.disabled = locked;
    dialog.querySelector("[data-animal-refresh]").disabled = locked || catalogLoading;
    const query = String(animalSearch.value || "").trim().toLowerCase();
    const filtered = animalItems.filter(item => item.code.toLowerCase().includes(query) &&
      (!favoritesOnly || favoriteCodes.has(favoriteCode(item.code))));
    dialog.querySelector("[data-animal-count]").textContent = catalogLoading ? "" :
      `${favoritesOnly ? query ? "즐겨찾기 검색" : "즐겨찾기" : query ? "검색 결과" : "전체"} ${filtered.length}개체`;
    favoritesFilter.setAttribute("aria-pressed", String(favoritesOnly));
    favoritesFilter.textContent = favoritesOnly ? "★ 즐겨찾기" : "☆ 즐겨찾기";
    const renderKey = JSON.stringify([animalCatalogRevision, query, selectedAnimal?.code, selectedAnimalHz, locked, catalogLoading, favoritesOnly, favoritesRevision]);
    // Preserve scroll position and avoid rebuilding a full catalog on every signal update.
    if (renderKey !== animalListRenderKey) {
      const oldScroll = animalList.scrollLeft || 0;
      animalListRenderKey = renderKey;
      animalList.replaceChildren();
      filtered.forEach(item => {
        const button = document.createElement("div"); button.className = "sdr-animal-option";
        const code = document.createElement("strong"), detail = document.createElement("span");
        code.textContent = item.code;
        detail.textContent = item.frequencies.length ? "" : "주파수 미등록";
        detail.hidden = !!item.frequencies.length;
        button.append(code, detail);
        button.dataset.selected = String(selectedAnimal?.id === item.id && selectedAnimal?.code === item.code);
        button.setAttribute("role", "group"); button.setAttribute("aria-label", item.code);
        button.disabled = locked || !item.frequencies.length;
        button.dataset.unavailable = String(!item.frequencies.length);
        const slots = document.createElement("div"); slots.className = "sdr-animal-slots";
        item.frequencies.forEach(f => {
          const slot = document.createElement("button"); slot.type = "button";
          const label = document.createElement("span"), value = document.createElement("span"), check = document.createElement("span");
          label.className = "sdr-slot-label"; label.textContent = f.slot;
          value.className = "sdr-slot-frequency"; value.textContent = animalFormat(f.hz);
          check.className = "sdr-slot-check"; check.textContent = "✓"; check.setAttribute("aria-hidden", "true");
          slot.append(label, value, check);
          slot.setAttribute("aria-label", `${item.code} ${f.slot} · ${animalFormat(f.hz)} MHz`);
          slot.title = `${animalFormat(f.hz)} MHz`;
          slot.setAttribute("aria-pressed", String(selectedAnimal?.code === item.code && selectedAnimalHz === f.hz));
          slot.disabled = locked;
          slot.addEventListener("click", () => chooseAnimalFrequency(item, f.hz));
          slots.appendChild(slot);
        });
        button.appendChild(slots);
        const favorite = document.createElement("button"); favorite.type = "button";
        const isFavorite = favoriteCodes.has(favoriteCode(item.code));
        favorite.className = "sdr-animal-favorite";
        favorite.setAttribute("data-animal-favorite", item.code);
        favorite.setAttribute("aria-label", `${item.code} 즐겨찾기 ${isFavorite ? "해제" : "추가"}`);
        favorite.setAttribute("aria-pressed", String(isFavorite));
        favorite.textContent = isFavorite ? "★" : "☆";
        favorite.addEventListener("click", () => toggleFavorite(item.code));
        button.appendChild(favorite);
        animalList.appendChild(button);
      });
      if (!filtered.length && !catalogLoading) {
        const empty = document.createElement("p"); empty.className = "sdr-note";
        empty.textContent = favoritesOnly && !query ? "즐겨찾기한 개체가 없습니다." : animalItems.length ? "검색 결과가 없습니다." : "개체 목록 없음"; animalList.appendChild(empty);
      }
      animalList.scrollLeft = oldScroll;
    }
    const selected = animalMatchesFrequency();
    dialog.querySelector("[data-animal-results]").hidden = false;
    dialog.querySelector("[data-animal-refresh]").hidden = false;
    dialog.querySelector("[data-animal-clear]").disabled = locked || !selectedAnimal;
    dialog.querySelector("[data-frequency-field]").hidden = task === "scan";
    dialog.querySelector("[data-animal-picker]").hidden = task !== "fixed";
    const rf = current?.reception || {};
    const receivedHz = rf.listenFrequencyHz || rf.frequencyHz;
    const canRegister = task === "fixed" && !frequencyControls.editing() && current?.state === "connected" && current?.fixedResultAvailable &&
      rf.hasSamples && receivedHz === tunedHz && ["receiving", "idle"].includes(current?.receptionState);
    registerObservationButton.hidden = task !== "fixed";
    registerObservationButton.disabled = busy || !canRegister;
    const target = dialog.querySelector("[data-animal-target]");
    target.hidden = task !== "fixed" || !selected || receivedHz !== tunedHz;
    target.textContent = selected ? `찾는 개체 ${selectedAnimal.code} · ${animalFormat(tunedHz)} MHz` : "";
    dialog.querySelector("[data-receiver-context]").textContent = task === "scan" ? "대역 탐색 · 신호 후보를 선택해 확인하세요."
      : selected ? `${selectedAnimal.code} · ${animalFormat(tunedHz)} MHz · CW${canRegister ? " · 관측점 등록 가능" : " · 수신 시작 후 측정값을 확인하세요."}`
      : "개체를 선택하거나 주파수를 직접 설정하세요.";
  }
  async function loadAnimals() {
    if (catalogLoading || !window.BearSdrAnimals) return;
    catalogLoading = true; animalNotice.textContent = "개체 목록 불러오는 중…";
    dialog.querySelector("[data-animal-refresh]").disabled = true;
    try {
      const result = await window.BearSdrAnimals.load(); animalItems = result.items; catalogLoaded = true; animalCatalogRevision++;
      animalNotice.textContent = result.notice;
      // A refreshed frequency must never retune a running receiver implicitly.
      if (selectedAnimal && !animalItems.some(a => a.code === selectedAnimal.code && a.frequencies.some(f => f.hz === selectedAnimalHz))) {
        selectedAnimal = null; selectedAnimalHz = null;
      }
    } catch (_) { animalNotice.textContent = "개체 목록을 불러오지 못했습니다. 다시 시도해주세요."; }
    finally { catalogLoading = false; dialog.querySelector("[data-animal-refresh]").disabled = false; renderAnimalPicker(); }
  }
  animalSearch.addEventListener("input", () => { animalList.scrollLeft = 0; renderAnimalPicker(); });
  function finishAnimalSearch() {
    animalSearchFocused = false;
    animalSearch.blur?.();
    updateDialogViewport();
  }
  function keepAnimalSearchVisible() {
    if (animalSearchFocused && dialog.open) animalSearch.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }
  animalSearch.addEventListener("focus", () => {
    animalSearchFocused = true; updateDialogViewport(); keepAnimalSearchVisible();
  });
  animalSearch.addEventListener("blur", event => {
    // Keep the clicked card in place until its click handler consumes the selection.
    if (event.relatedTarget?.closest?.(".sdr-animal-option")) return;
    animalSearchFocused = false; updateDialogViewport();
  });
  animalSearch.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault(); finishAnimalSearch();
  });
  dialog.querySelector("[data-animal-search-form]").addEventListener("submit", event => {
    event.preventDefault(); finishAnimalSearch();
  });
  dialog.querySelector("[data-animal-refresh]").addEventListener("click", () => { if (!animalPickerLocked()) void loadAnimals(); });
  dialog.querySelector("[data-animal-clear]").addEventListener("click", () => {
    if (animalPickerLocked()) return;
    window.BearSdrAnimals?.clearSelection?.('usb');
    selectedAnimal = null; selectedAnimalHz = null;
    frequency.value = animalFormat(Math.round(Number(frequency.value) * 1e6)); updateWindow();
  });
  const scanStart = dialog.querySelector("[data-scan-start]");
  const scanEnd = dialog.querySelector("[data-scan-end]");
  const dwell = dialog.querySelector("[data-dwell]");
  const threshold = dialog.querySelector("[data-threshold]");
  const scanButton = dialog.querySelector("[data-task-scan]");
  const fixedButton = dialog.querySelector("[data-task-fixed]");
  let mapUsbConnected = false;
  function renderMapStatus(snapshot) {
    bluetooth?.updateUsb(snapshot?.state === "connected" || snapshot?.state === "permissionPending");
    const bluetoothSelected = !!bluetooth?.selected();
    const usbConnected = !bluetoothSelected && snapshot?.state === "connected";
    if (mapUsbConnected && !usbConnected && !bluetoothSelected) window.__bpShowToast?.("USB 연결이 해제되었습니다.");
    mapUsbConnected = usbConnected;
    if (bluetooth?.selected()) {
      const bt = bluetooth.status();
      snapshot = { receptionState: bt.state === "connected" ? "receiving" : bt.reconnecting ? "reconnecting" : "idle", receptionError: bt.error };
    }
    const reception = snapshot && snapshot.receptionState;
    const state = !bluetoothSelected && !usbConnected ? "" : snapshot && snapshot.receptionError ? "error" :
      reception === "reconnecting" ? "reconnecting" :
      snapshot && snapshot.backgroundScanning && ["starting", "scanning"].includes(reception) ? "scanning" :
      reception === "receiving" ? "receiving" :
      snapshot && snapshot.scanResumeAvailable && snapshot.state === "connected" && reception === "idle" ? "paused" : "";
    const labels = { scanning: "탐색 중", receiving: "수신 중", paused: "일시정지", error: "수신 오류", reconnecting: "재연결 중" };
    if (state) {
      trigger.dataset.status = state;
      trigger.dataset.statusLabel = labels[state];
    } else {
      delete trigger.dataset.status;
      delete trigger.dataset.statusLabel;
    }
    const cycle = state === "scanning" && Number.isInteger(snapshot.scan?.cycle) ? ` · ${snapshot.scan.cycle}회차` : "";
    const label = `탐색${state ? ` · ${labels[state]}${cycle}` : ""}`;
    trigger.setAttribute("aria-label", label);
    trigger.title = label;
  }

  async function attachListener() {
    if (listener) return;
    if (!listenerPromise) listenerPromise = Promise.resolve().then(() => plugin.addListener("usbStateChanged", snapshot => {
      ++sequence;
      if (dialog.open) render(snapshot);
      else {
        if (snapshot.state !== "connected" && current?.state === "connected") resetDisconnectedUi();
        current = snapshot; renderMapStatus(snapshot);
      }
      handleReceiverUiRequest(snapshot);
    })).then(value => { listener = value; }).catch(error => { listenerPromise = null; throw error; });
    await listenerPromise;
  }
  // Assign defaults explicitly for native and test runtimes alike.
  scanStart.value = "148.000"; scanEnd.value = "174.000";
  dwell.value = "5000"; threshold.value = "10";

  function scanOptions() {
    return { band: "wide", mode: RECEIVE_MODE, startHz: Math.round(Number(scanStart.value) * 1e6),
      endHz: Math.round(Number(scanEnd.value) * 1e6), sampleRate: Number(rate.value),
      gainTenthsDb: Math.round(Number(gain.value) * 10), ppm: Number(ppm.value),
      dwellMs: Number(dwell.value), thresholdDb: Number(threshold.value) };
  }

  function canResumeScan(options = scanOptions()) {
    return !!(lastScan && current && current.scanResumeAvailable &&
      Object.keys(lastScan).every(key => lastScan[key] === options[key]));
  }

  function updateRunButtons() {
    const scanning = current && ["starting", "scanning"].includes(current.receptionState);
    const fixedReceiving = current && ["starting", "receiving"].includes(current.receptionState);
    startButton.textContent = task === "scan" ? scanning ? "탐색 중" : canResumeScan() ? "탐색 재개" : "탐색 시작" : "수신 시작";
    stopButton.textContent = task === "scan" ? scanning ? "일시정지" : "초기화" : fixedReceiving ? "정지" : "초기화";
    const showBack = task === "fixed" && candidateSelected &&
      !!(lastScan && current && current.scanResumeAvailable);
    dialog.querySelector("[data-back]").hidden = !showBack;
    dialog.querySelector("[data-close]").hidden = showBack;
  }

  function setTask(next, rerender = true) {
    task = next;
    scanButton.setAttribute("aria-pressed", String(next === "scan"));
    fixedButton.setAttribute("aria-pressed", String(next === "fixed"));
    dialog.querySelector("[data-scan-fields]").hidden = next !== "scan";
    dialog.querySelector("[data-frequency-field]").hidden = next === "scan";
    dialog.querySelector("[data-threshold-field]").hidden = next !== "scan";
    dialog.querySelector("[data-scan-results]").hidden = next !== "scan";
    dialog.querySelector("[data-fixed-results]").hidden = next === "scan";
    dialog.querySelector("[data-window]").hidden = next !== "scan";
    if (next === "scan" && frequencyControls.editing()) frequencyControls.cancel();
    updateTaskControls();
    if (current && rerender) render(current);
  }
  scanButton.addEventListener("click", () => { if (!settings.disabled) { candidateSelected = false; setTask("scan"); } });
  fixedButton.addEventListener("click", () => { if (!settings.disabled) { candidateSelected = false; setTask("fixed"); } });
  const frequencyControls = window.BearSdrFrequency.mount(dialog, {
    frequency,
    disabled: () => animalPickerLocked(),
    bounds: () => frequencyBounds,
    format: animalFormat,
    onChange: updateWindow,
    onCommit: commitUsbFrequency
  });
  function commitUsbFrequency() {
    if (!selectedAnimal || !animalMatchesFrequency()) window.BearSdrAnimals?.clearSelection?.('usb');
    if (current?.receptionState !== "receiving") return true;
    const hz = Math.round(Number(frequency.value) * 1e6);
    const appliedHz = current.reception?.listenFrequencyHz || current.reception?.frequencyHz;
    if (hz === appliedHz) return true;
    const audio = current.audio;
    restoredFixed = true;
    return run(async () => {
      try {
        if (typeof plugin.retuneReception === "function" && (await plugin.retuneReception({ frequencyHz: hz })).retuned) return;
        await restartFixedReception(audio);
      } catch (error) {
        if (current?.receptionState === "receiving" && Number.isSafeInteger(appliedHz)) {
          frequency.value = animalFormat(appliedHz);
          updateWindow();
        }
        throw error;
      }
    });
  }
  function setFrequencyEditing(enabled) {
    frequencyControls.setEditing(enabled);
  }
  function updateFrequencyDigits() {
    frequencyControls.render();
  }

  function renderSpectrum(snapshot) {
    const plot = window.SdrSpectrumPlot;
    if (!plot) return;
    const rf = snapshot && snapshot.reception || {};
    const narrow = Number.isFinite(rf.spectrumCenterHz) && rf.spectrumSpanHz === 6000;
    const centerHz = narrow ? rf.spectrumCenterHz : Number.isFinite(rf.frequencyHz) ? rf.frequencyHz : Number(frequency.value) * 1e6;
    const rateHz = narrow ? rf.spectrumSpanHz : Number.isFinite(rf.sampleRate) ? rf.sampleRate : Number(rate.value);
    const data = plot.describe(rf.spectrumDbfs, centerHz, rateHz, { narrow });
    const state = snapshot && snapshot.receptionState;
    const listenHz = narrow ? rf.spectrumCenterHz : state === "receiving" && ["wfm", "cw"].includes(rf.mode) ? rf.listenFrequencyHz : null;
    const candidateHz = rf.cwCandidateTracked && Number.isFinite(rf.cwCandidateHz) ? rf.cwCandidateHz : null;
    plot.draw(spectrumCanvas, data, centerHz, rateHz, state, listenHz, candidateHz);
    if (!data) {
      spectrumSummary.textContent = state === "receiving" ? "스펙트럼 대기 중" : "수신 대기";
      dialog.querySelector("[data-spectrum-info]").textContent = "";
      spectrumCanvas.setAttribute("aria-label", spectrumSummary.textContent);
      return;
    }
    const prefix = state === "receiving" ? "수신 중" : state === "error" ? "수신 오류 · 마지막 측정" : "정지됨 · 마지막 측정";
    spectrumSummary.textContent = `${prefix} · ${narrow ? "대상 주변 최대" : "최대"} ${(data.peakHz / 1e6).toFixed(narrow ? 5 : 3)} MHz · ${data.peakDbfs.toFixed(1)} dBFS/bin`;
    if (Number.isFinite(candidateHz)) spectrumSummary.textContent = `${prefix} · CW 후보 ${(candidateHz / 1e6).toFixed(5)} MHz`;
    dialog.querySelector("[data-spectrum-info]").textContent = `${(data.startHz / 1e6).toFixed(narrow ? 5 : 3)}–${(data.endHz / 1e6).toFixed(narrow ? 5 : 3)} MHz · FFT ${data.binWidthHz.toFixed(0)} Hz${rf.spectrumPeakHold ? " · 순간 피크 유지" : ""}`;
    spectrumCanvas.setAttribute("aria-label", spectrumSummary.textContent);
  }

  function updateStartAvailability() {
    startButton.disabled = settings.disabled || current?.state !== "connected" ||
      (task === "fixed" && frequencyControls.editing()) || typeof plugin?.startReception !== "function";
  }

  function updateWindow() {
    updateRunButtons();
    updateStartAvailability();
    updateFrequencyDigits();
    renderAnimalPicker();
    const center = Number(frequency.value), width = Number(rate.value) / 1e6;
    const bounds = frequencyBounds;
    if (task === "scan") {
      const span = Number(scanEnd.value) - Number(scanStart.value), sampleRate = Number(rate.value);
      const segments = Math.ceil(span * 1e6 / (sampleRate * .35)) + 1;
      dialog.querySelector("[data-window]").textContent = span >= .1 && sampleRates.includes(sampleRate)
        ? `약 ${segments}구간 · 한 바퀴 약 ${Math.ceil(segments * (Number(dwell.value) + 200) / 1000)}초`
        : "최소 탐색 폭 0.100 MHz";
      return;
    }
    dialog.querySelector("[data-window]").textContent = frequency.value.trim() !== "" &&
        Number.isFinite(center) && center >= bounds.min && center <= bounds.max && sampleRates.includes(Number(rate.value))
      ? `수신 폭 ${(center - width / 2).toFixed(3)}–${(center + width / 2).toFixed(3)} MHz · ${(width * 2).toFixed(3)} MB/s`
      : "수신 주파수를 확인하세요.";
    if (dialog.open) renderSpectrum(current);
  }

  frequency.addEventListener("input", updateWindow);
  rate.addEventListener("change", updateWindow);
  scanStart.addEventListener("input", updateWindow);
  scanEnd.addEventListener("input", updateWindow);
  dwell.addEventListener("change", updateWindow);
  for (const input of [gain, ppm, threshold]) input.addEventListener("input", updateWindow);
  function updateTaskControls() {
    const cwScan = task === "scan";
    if (cwScan) dwell.value = "5000";
    dwell.disabled = cwScan;
    dialog.querySelector("[data-audio-panel]").hidden = task !== "fixed";
    updateWindow();
  }
  updateTaskControls();

  function getAndroidPlugin() {
    const capacitor = window.Capacitor;
    if (!capacitor || typeof capacitor.getPlatform !== "function" || capacitor.getPlatform() !== "android") return null;
    // Plain HTML builds receive Plugins from Android's JSExport. registerPlugin
    // is only available when the separate Capacitor JS runtime supplies it.
    const injected = capacitor.Plugins && capacitor.Plugins.RtlSdr;
    const resolved = injected || (typeof capacitor.registerPlugin === "function" ? capacitor.registerPlugin("RtlSdr") : null);
    const methods = ["getStatus", "requestDevicePermission", "openDevice", "closeDevice", "addListener"];
    if (!resolved || methods.some(method => typeof resolved[method] !== "function")) {
      throw new Error("RtlSdr 네이티브 플러그인이 없습니다. 최신 APK를 설치하세요.");
    }
    return resolved;
  }

  function resetDisconnectedUi() {
    gain.value = "50";
    lastScan = null;
    restoredFixed = false;
    candidateSelected = false;
    setTask("fixed", false);
    settingsSection.hidden = resultSection.hidden = footer.hidden = true;
    settings.disabled = true;
  }

  function render(snapshot) {
    renderMapStatus(snapshot);
    const connected = snapshot.state === "connected";
    const isAirspy = connected && snapshot.receiverType === "airspyhf";
    if (isAirspy && task !== "fixed") setTask("fixed", false);
    const previousReception = current?.receptionState;
    const retuning = connected && usbRetuneAttempt === connectionAttempt;
    const receptionStarted = ["scanning", "receiving"].includes(snapshot.receptionState) &&
      previousReception !== snapshot.receptionState;
    if (!connected || receptionStarted || snapshot.receptionState === "error" ||
        (snapshot.receptionState === "idle" && previousReception === "starting")) usbRetuneAttempt = null;
    dialog.querySelector("[data-usb-section]").dataset.connected = String(connected);
    dialog.querySelector("[data-usb-heading]").hidden = connected;
    dialog.querySelector("[data-usb-pairing]").hidden = connected;
    status.hidden = connected;
    if (!connected && current?.state === "connected") resetDisconnectedUi();
    const running = ["starting", "receiving", "scanning", "stopping"].includes(snapshot.receptionState);
    settingsSection.hidden = !connected || (running && task !== "fixed");
    resultSection.hidden = !connected || !(retuning || running || snapshot.scanResumeAvailable || snapshot.fixedResultAvailable || Object.keys(snapshot.reception || {}).length);
    footer.hidden = !connected;
    if (snapshot.scanResumeAvailable && snapshot.scan && snapshot.scan.startHz != null) {
      if (!lastScan) {
        const scan = snapshot.scan;
        lastScan = { band: scan.band, mode: RECEIVE_MODE, startHz: scan.startHz, endHz: scan.endHz,
          sampleRate: scan.requestedSampleRate, gainTenthsDb: scan.requestedGainTenthsDb,
          ppm: scan.ppm, dwellMs: scan.dwellMs, thresholdDb: scan.thresholdDb };
        restoreScanOptions(lastScan);
        if (!snapshot.backgroundReceiving && snapshot.receptionState !== "receiving") setTask("scan", false);
      }
    }
    if (snapshot.backgroundReceiving && !restoredFixed && snapshot.reception?.frequencyHz) {
      const rf = snapshot.reception;
      dialog.querySelector("[data-frequency-range]").textContent = "MHz";
      const restoredHz = rf.listenFrequencyHz || rf.frequencyHz;
      frequency.value = selectedAnimalHz === restoredHz ? String(restoredHz / 1e6) : animalFormat(restoredHz);
      if (rf.sampleRate && !isAirspy) rate.value = String(rf.sampleRate);
      if (Number.isFinite(rf.gainDb)) gain.value = String(rf.gainDb);
      if (Number.isFinite(rf.ppm)) ppm.value = String(rf.ppm);
      restoredFixed = true;
      setTask("fixed", false);
    }
    current = snapshot;
    updateDialogViewport(snapshot);
    updateRunButtons();
    const names = { unsupported: "USB Host 미지원", permissionPending: "USB 권한 대기 중", connected: "USB 연결됨", idle: "USB 연결 대기" };
    status.textContent = names[snapshot.state] || "상태 확인 필요";
    list.replaceChildren();
    const devices = (snapshot.devices || []).filter(device => device.candidate && (!connected || device.connected));
    if (!devices.length) {
      const empty = document.createElement("p");
      empty.textContent = "USB 수신기 없음 · 연결 확인";
      list.appendChild(empty);
    }
    devices.forEach(function (device) {
      const card = document.createElement("div");
      card.className = "sdr-device";
      const title = document.createElement("strong");
      title.textContent = typeof device.name === "string" && device.name.trim() ? device.name.trim() : "RTL-SDR 수신기";
      title.setAttribute("title", title.textContent);
      const detail = document.createElement("small");
      const hex = value => Number(value).toString(16).toUpperCase().padStart(4, "0");
      detail.textContent = `VID ${hex(device.vendorId)} / PID ${hex(device.productId)}`;
      if (device.connected) {
        const badge = document.createElement("span");
        badge.className = "sdr-connected-badge";
        badge.textContent = "연결됨";
        card.className += " sdr-device-connected";
        card.append(title, detail, badge);
        list.appendChild(card);
        return;
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "sdr-primary";
      button.textContent = snapshot.state === "permissionPending" ? "권한 대기" : "연결";
      button.disabled = busy || snapshot.state === "permissionPending" || !device.candidate || !snapshot.hostSupported;
      button.addEventListener("click", () => run(async () => {
        const attempt = ++connectionAttempt;
        if (!device.hasPermission) {
          await plugin.requestDevicePermission({ deviceId: device.deviceId });
        }
        if (attempt !== connectionAttempt || !dialog.open) return;
        await plugin.openDevice({ deviceId: device.deviceId });
        if (attempt !== connectionAttempt || !dialog.open) return;

      }));
      card.append(title, detail, button);
      list.appendChild(card);
    });
    refreshButton.hidden = connected;
    disconnectButton.hidden = !connected && snapshot.state !== "permissionPending";
    refreshButton.disabled = busy;
    disconnectButton.disabled = disconnectingUsb || (!busy && !connected && snapshot.state !== "permissionPending");
    const receiving = ["starting", "receiving", "scanning", "stopping"].includes(snapshot.receptionState);
    settings.disabled = busy || receiving || snapshot.state === "unsupported";
    scanButton.disabled = settings.disabled || isAirspy;
    fixedButton.disabled = settings.disabled;
    scanButton.hidden = isAirspy;
    dialog.querySelector("[data-rtl-gain]").hidden = isAirspy;
    dialog.querySelector("[data-rtl-ppm]").hidden = isAirspy;
    dialog.querySelector("[data-advanced-settings]").hidden = isAirspy;
    dialog.querySelector("[data-back]").disabled = busy || snapshot.state !== "connected" ||
      snapshot.receptionState === "stopping";
    updateFrequencyDigits();
    updateStartAvailability();
    const canClearScan = task === "scan" && snapshot.receptionState === "idle" &&
      snapshot.scanResumeAvailable && typeof plugin?.clearScanHistory === "function";
    const canClearFixed = task === "fixed" && ["idle", "error"].includes(snapshot.receptionState) &&
      snapshot.fixedResultAvailable && typeof plugin?.clearReceptionResult === "function";
    stopButton.disabled = busy || snapshot.receptionState === "stopping" || !(receiving || canClearScan || canClearFixed);
    startButton.hidden = receiving;
    stopButton.hidden = !(receiving || canClearScan || canClearFixed);
    const rfNames = { idle: "수신 대기", starting: "튜너 초기화 중…", receiving: "IQ 수신 중", scanning: "대역 탐색 중", stopping: "수신 정지 중…", error: "수신 오류" };
    if (snapshot.receptionError) message.textContent = snapshot.receptionError;
    const rf = snapshot.reception || {};
    const strengthValid = rf.hasSamples && Number.isFinite(rf.signalDbfs);
    const cwStrength = rf.mode === "cw";
    const noiseReady = Number.isFinite(rf.noiseDbfs) && Number.isFinite(rf.signalExcessDb);
    // Current APKs supply the channel meter's curve and short peak hold. Keep legacy snapshots readable.
    const strengthLevel = strengthValid ? cwStrength
      ? Number.isInteger(rf.signalLevel) ? Math.max(0, Math.min(10, rf.signalLevel))
        : noiseReady ? Math.max(0, Math.min(10, Math.ceil((rf.signalExcessDb - 6) / 3))) : 0
      : Math.max(0, Math.min(10, Math.ceil((rf.signalDbfs + 90) / 8))) : 0;
    const peakHeld = cwStrength && !!rf.signalLevelHeld && snapshot.receptionState === "receiving";
    const strengthBars = dialog.querySelector("[data-strength-bars]");
    strengthBars.setAttribute("aria-valuenow", String(strengthLevel));
    strengthBars.setAttribute("aria-valuetext", strengthValid ? cwStrength && noiseReady
      ? `${strengthLevel}/10 · ${peakHeld ? "최근 피크 유지" : `잡음 대비 ${rf.signalExcessDb.toFixed(1)} dB`}`
      : cwStrength ? "잡음 수준 측정 중" : `${strengthLevel}/10 · ${rf.signalDbfs.toFixed(1)} dBFS` : "측정 대기");
    strengthBars.dataset.state = snapshot.receptionState === "receiving" ? "live" : "stopped";
    for (let i = 0; i < 10; i++) dialog.querySelector(`[data-strength-bar="${i}"]`).classList.toggle("is-active", i < strengthLevel);
    dialog.querySelector("[data-strength-value]").textContent = strengthValid ? `${rf.signalDbfs.toFixed(1)} dBFS` : "—";
    dialog.querySelector("[data-strength-state]").textContent = strengthValid
      ? snapshot.receptionState === "receiving" ? rf.clippingPercent > 1 ? "입력 포화 · Gain을 낮춰 확인하세요."
        : cwStrength ? noiseReady
          ? `${peakHeld ? "최근 피크 유지" : strengthLevel ? "신호 상승" : "잡음 수준"} · 잡음 대비 +${rf.signalExcessDb.toFixed(1)} dB · 배경 ${rf.noiseDbfs.toFixed(1)} dBFS`
          : "배경 잡음 측정 중…" : "청취 주파수 주변 · 상대 신호 세기"
        : "수신 정지 · 마지막 측정값"
      : rf.mode === "iq" ? "CW 또는 WFM에서 신호 세기를 측정합니다." : "신호 세기 측정 대기";
    if (cwStrength && rf.cwDetectorRevision) {
      const measured = Number.isFinite(rf.cwDirectionDbfs) && rf.cwPulseCount > 0 &&
        (rf.cwCandidateTracked || snapshot.receptionState !== "receiving");
      const level = rf.hasSamples && Number.isInteger(rf.cwDirectionLevel) ? Math.max(0, Math.min(10, rf.cwDirectionLevel)) : 0;
      const live = snapshot.receptionState === "receiving";
      strengthBars.setAttribute("aria-valuenow", String(level));
      strengthBars.setAttribute("aria-label", "CW 후보의 상대 신호 전력");
      strengthBars.setAttribute("aria-valuetext", `${level}/10 · CW 후보 전력 · IC-R30 보정값 아님`);
      for (let i = 0; i < 10; i++) dialog.querySelector(`[data-strength-bar="${i}"]`).classList.toggle("is-active", i < level);
      dialog.querySelector("[data-strength-value]").textContent = measured ? `${rf.cwDirectionDbfs.toFixed(1)} dBFS` : "—";
      dialog.querySelector("[data-strength-state]").textContent = !live ? "수신 정지 · 마지막 CW 측정값"
        : rf.clippingPercent > 1 ? "입력 포화 · Gain을 낮춰 확인하세요."
        : !rf.cwDetectorReady ? "CW 배경 잡음 측정 중…"
        : rf.cwCandidateTracked ? `${rf.cwPulseRecent ? rf.cwConfidence >= 2 ? "반복 CW 후보" : "CW 후보" : "최근 CW 후보"} · SNR ${Number.isFinite(rf.cwSnrDb) ? rf.cwSnrDb.toFixed(1) : "—"} dB`
        : "CW 후보 탐색 중";
    }
    const receivedHz = rf.listenFrequencyHz || rf.frequencyHz;
    const receptionLabel = snapshot.receptionState === "receiving" ? "수신 중" :
      snapshot.receptionState === "stopping" ? "정지 중" : snapshot.receptionState === "error" ? "수신 오류" : "정지됨";
    dialog.querySelector("[data-frequency-readout]").textContent = Number.isFinite(receivedHz) && receivedHz > 0
      ? `${animalFormat(receivedHz)} MHz · ${(rf.mode || "iq").toUpperCase()} · ${receptionLabel}`
      : snapshot.receptionState === "starting" ? "수신 주파수 · 초기화 중…" : "수신 주파수 —";
    dialog.querySelector("[data-throughput]").textContent = rf.totalBytes != null ? `${(rf.bytesPerSecond / 1e6).toFixed(2)} MB/s` : "—";
    dialog.querySelector("[data-power]").textContent = rf.hasSamples ? `${rf.powerDbfs.toFixed(1)} dBFS` : "—";
    if (receiving) status.textContent = rfNames[snapshot.receptionState];
    else if (task === "scan" && snapshot.scanResumeAvailable) status.textContent = "탐색 일시정지";
    if (["scanning", "receiving"].includes(snapshot.receptionState)) status.dataset.activity = snapshot.receptionState;
    else delete status.dataset.activity;
    const audio = snapshot.audio || {};
    const diagnostic = snapshot.diagnostic || {};
    const comparison = diagnostic.comparison || {};
    const comparing = !!comparison.active;
    renderDiagnosticAudio(diagnostic, diagnostic.state === "recording", comparing);
    const capturing = isDiagnosticActive(snapshot);
    const records = Array.isArray(diagnostic.records) ? diagnostic.records : [];
    usbLogs.render(records, {
      locked: busy || capturing,
      canSave: typeof plugin?.saveDiagnostic === "function",
      canShare: typeof plugin?.shareDiagnostic === "function",
      canDelete: typeof plugin?.deleteDiagnostic === "function",
      canPreview: typeof plugin?.getDiagnosticAudio === "function"
    });
    const audioGain = dialog.querySelector("[data-audio-gain]");
    if (Number.isInteger(audio.gainDb)) audioGain.value = String(audio.gainDb);
    audioGain.disabled = busy || capturing || typeof plugin?.setAudio !== "function" || snapshot.receptionState === "stopping";
    const cwFilter = dialog.querySelector("[data-cw-filter]");
    if (Number.isInteger(snapshot.cwFilterMode)) cwFilter.value = String(snapshot.cwFilterMode);
    cwFilter.disabled = busy || capturing || typeof plugin?.setCwFilter !== "function" || snapshot.receptionState === "stopping";
    const weakStatus = dialog.querySelector("[data-weak-tracking-status]");
    if (snapshot.cwFilterMode >= 3 && snapshot.receptionState === "receiving") {
      if (snapshot.cwFilterMode === 6 && rf.weakAudioTrackingActive && Number.isFinite(rf.weakAudioCandidateHz)) {
        const description = rf.weakAudioFixedSource === "selected-frequency" ? "선택 주파수로 청취 · 반복 후보 대기"
          : rf.weakAudioFixedSource === "remembered" ? "저장된 후보로 고정 청취" : "반복 후보로 고정 청취";
        weakStatus.textContent = `${description} · ${(rf.weakAudioCandidateHz / 1e6).toFixed(6)} MHz · 250 Hz`;
      } else weakStatus.textContent = rf.weakAudioTrackingActive && Number.isFinite(rf.weakAudioCandidateHz)
        ? `${rf.weakAudioRemembered ? "저장된 후보 확인 중" : rf.weakAudioTrackingHeld ? "약신호 후보 일시 유지" : "약신호 필터 추적 중"} · ${(rf.weakAudioCandidateHz / 1e6).toFixed(6)} MHz · ${rf.weakAudioAppliedWidthHz || 150} Hz`
        : "약신호 후보 탐색 중 · 넓은 필터로 청취";
    } else weakStatus.textContent = "반복 신호를 찾으면 주변을 집중해 듣습니다. 자동 추적이 잘못될 수 있으니 기본 필터와 비교하세요.";
    dialog.querySelector(".sdr-listening-level").hidden = task !== "fixed";
    const compareButton = dialog.querySelector("[data-diagnostic-compare]");
    compareButton.hidden = isAirspy;
    dialog.querySelector("[data-rtl-comparison]").hidden = isAirspy;
    compareButton.textContent = comparing ? "비교 중단" : "수신 비교 진단";
    const canRecord = connected && snapshot.receptionState === "receiving" && rf.mode === "cw" && rf.hasSamples;
    compareButton.disabled = !connected || busy || (comparing ? ["restoring", "bundling"].includes(comparison.phase) : capturing || !canRecord || typeof plugin?.startComparisonDiagnostic !== "function");
    dialog.querySelector("[data-diagnostic-start]").disabled = busy || capturing || !canRecord || typeof plugin?.startDiagnostic !== "function";
    dialog.querySelector("[data-diagnostic-stop]").disabled = busy || !connected || comparing ||
      diagnostic.state !== "recording" || typeof plugin?.stopDiagnostic !== "function";
    dialog.querySelector("[data-diagnostic-status]").textContent = comparing ? `${comparison.message || "비교 진단"} · 약 2분 · 위치와 안테나 방향을 유지하세요.`
      : comparison.message ? comparison.message
      : diagnostic.state === "error" ? `진단 기록 실패: ${diagnostic.error}`
      : diagnostic.state === "ready" ? diagnostic.writerDroppedBlocks > 0 ? "저장 지연으로 일부만 기록됨 · 파일 공유 가능" : "기록 완료 · 파일을 공유해 수신 상태를 비교할 수 있습니다."
      : diagnostic.state === "packaging" ? "진단 파일 준비 중…"
      : capturing ? `원본 수신 기록 중 · ${(Number(diagnostic.iqBytes || 0) / 1e6).toFixed(1)} MB`
      : "기록 대기";
    const tunerMetrics = task === "scan" && snapshot.scan?.tuner ? snapshot.scan : rf;
    dialog.querySelector("[data-gain-info]").textContent = tunerMetrics?.tuner && Number.isFinite(tunerMetrics.gainDb)
      ? `${tunerMetrics.tuner} · 적용 ${tunerMetrics.gainDb.toFixed(1)} dB` +
        (Number.isFinite(tunerMetrics.gainMaxDb) ? ` · 최대 ${tunerMetrics.gainMaxDb.toFixed(1)} dB` : "")
      : "기본 최대 요청 · 튜너 지원값으로 적용";
    dialog.querySelector("[data-audio-status]").hidden = !audio.notice;
    const wfm = ["wfm", "cw"].includes(rf.mode) && snapshot.receptionState === "receiving";
    audioButton.disabled = busy || comparing || !wfm || !plugin || typeof plugin.setAudio !== "function";
    audioButton.textContent = audio.enabled ? "음소거" : "소리 켜기";
    audioButton.setAttribute("aria-pressed", String(!!audio.enabled));
    dialog.querySelector("[data-audio-status]").textContent = audio.notice ||
      (audio.enabled ? `${audio.output || "Android 미디어 출력"}${audio.droppedBlocks ? ` · 오디오 누락 ${audio.droppedBlocks}회` : ""}` :
      wfm ? "음소거" : "재생 대기");
    if (wfm) {
      status.textContent = `${rf.mode.toUpperCase()} 수신 중 · ` + (audio.enabled ? "소리 재생" : "음소거");
    }
    renderSpectrum(snapshot);
    renderCandidates(snapshot);
    renderAnimalPicker();
    if (receptionStarted && !retuning) {
      if (workflowTransport() === "usb" && !["connection", "direction"].includes(workflowStages.usb)) workflowStages.usb = "monitor";
      if (task === "fixed" && snapshot.receptionState === "receiving") finishAnimalSearch();
      renderWorkflow();
      if (dialog.dataset.receiverStage !== "direction") revealSignal(resultSection, "smooth");
    } else renderWorkflow();
  }

  function renderCandidates(snapshot) {
    const scan = snapshot.scan || {};
    dialog.querySelector("[data-candidate-heading]").textContent = scan.mode === "cw" ? "반복 펄스 후보" : scan.mode === "wfm" || scan.band === "fm" ? "FM 방송 후보" : "신호 후보";
    const isRecent = candidate => Number.isInteger(candidate.lastSeenCycle) && Number.isInteger(scan.cycle)
      ? scan.cycle - candidate.lastSeenCycle <= 1
      : scan.elapsedSeconds - candidate.lastSeenSeconds <= Math.max(10, (scan.cycleSeconds || 5) * 2);
    const candidates = [...(scan.candidates || [])].sort((a, b) => Number(isRecent(b)) - Number(isRecent(a)) ||
      (b.snrDb ?? 0) - (a.snrDb ?? 0) || a.frequencyHz - b.frequencyHz);
    const progress = dialog.querySelector("[data-scan-progress]");
    progress.textContent = scan.centerHz != null
      ? `${snapshot.receptionState === "scanning" ? "탐색 중" : snapshot.scanResumeAvailable ? "탐색 일시정지" : "마지막 탐색"} · ${(scan.centerHz / 1e6).toFixed(3)} MHz\n구간 ${scan.segment}/${scan.segments} · ${scan.cycle}회차 · 한 바퀴 약 ${Math.ceil(scan.cycleSeconds)}초`
      : "탐색 대기";
    const found = dialog.querySelector("[data-candidates]");
    // Reuse buttons when the candidate order is unchanged.
    const keys = candidates.map((c, index) => c.id ?? index).join(",");
    if (found.dataset?.keys !== keys || !found.children.length) {
      found.replaceChildren();
      candidates.forEach(() => {
        const button = document.createElement("button"); button.type = "button"; button.className = "sdr-candidate";
        const title = document.createElement("strong"), detail = document.createElement("small");
        const signal = document.createElement("span"); signal.className = "sdr-signal";
        signal.setAttribute("role", "img");
        signal.innerHTML = '<svg viewBox="0 0 28 24" aria-hidden="true"><path class="sdr-signal-outer" d="M2 7 Q14 -3 26 7"/><path class="sdr-signal-middle" d="M6 11 Q14 4 22 11"/><path class="sdr-signal-inner" d="M10 15 Q14 11 18 15"/><circle cx="14" cy="20" r="2"/></svg>';
        button.signalIcon = signal;
        detail.className = "sdr-candidate-details";
        const newBadge = document.createElement("span"); newBadge.className = "sdr-candidate-new";
        newBadge.textContent = "새 신호";
        detail.append(document.createElement("span"), document.createElement("span"), document.createElement("span"), newBadge);
        button.append(title, detail);
        button.addEventListener("click", () => run(() => selectCandidate(button.frequencyHz)));
        found.appendChild(button);
      });
      if (found.dataset) found.dataset.keys = keys;
    }
    candidates.forEach((candidate, index) => {
      const button = found.children[index];
      const recent = isRecent(candidate);
      const measuring = snapshot.receptionState === "scanning";
      button.className = `sdr-candidate${recent ? "" : " sdr-candidate-stale"}${measuring ? "" : " sdr-candidate-paused"}`;
      button.frequencyHz = candidate.frequencyHz;
      button.children[0].textContent = `${animalFormat(candidate.frequencyHz)} MHz`;
      button.children[0].appendChild(button.signalIcon);
      const level = Number.isFinite(candidate.snrDb) ? Math.max(0, Math.min(4, Math.ceil((candidate.snrDb - 6) / 7.5))) : 0;
      button.signalIcon.dataset.level = String(level);
      button.signalIcon.setAttribute("aria-label", `${recent ? measuring ? "최근 감지" : "마지막 측정" : "최근 미감지"} · 잡음 대비 세기 ${level}/4단계`);
      const detail = button.children[1];
      detail.children[0].textContent = `${candidate.powerDbfs.toFixed(1)} dBFS/bin`;
      detail.children[1].textContent = `잡음 대비 +${candidate.snrDb.toFixed(1)} dB`;
      const age = Math.max(0, Math.floor(scan.elapsedSeconds - candidate.lastSeenSeconds));
      detail.children[2].textContent = `${recent ? measuring ? "최근 감지" : "마지막 측정" : "최근 미감지"} · ${age}초 전`;
      detail.children[3].hidden = !measuring || candidate.confirmedCycle !== scan.cycle;
      button.disabled = busy || snapshot.state !== "connected" || ["starting", "stopping"].includes(snapshot.receptionState);
    });
    const recentCount = candidates.filter(isRecent).length;
    dialog.querySelector("[data-candidate-count]").textContent = `${recentCount}/${candidates.length}개 최근 감지`;
    if (!candidates.length) {
      const empty = document.createElement("p"); empty.className = "sdr-note"; empty.textContent = "감지된 후보 없음";
      found.replaceChildren(empty);
    }
  }

  function restoreScanOptions(options) {
    const bounds = frequencyBounds;
    for (const input of [frequency, scanStart, scanEnd]) { input.min = String(bounds.min); input.max = String(bounds.max); }
    dialog.querySelector("[data-frequency-range]").textContent = "MHz";
    scanStart.value = (options.startHz / 1e6).toFixed(3); scanEnd.value = (options.endHz / 1e6).toFixed(3);
    rate.value = String(options.sampleRate); gain.value = String(options.gainTenthsDb / 10); ppm.value = String(options.ppm);
    dwell.value = "5000"; threshold.value = String(options.thresholdDb);
  }

  async function selectCandidate(hz) {
    if (!lastScan || !Number.isFinite(hz)) return;
    const attempt = ++connectionAttempt;
    await plugin.stopReception();
    if (attempt !== connectionAttempt || !dialog.open || !current || current.state !== "connected") return;
    restoreScanOptions(lastScan);
    frequency.value = animalFormat(hz);
    candidateSelected = true;
    setTask("fixed");
    await plugin.startReception({ band: lastScan.band, mode: RECEIVE_MODE, frequencyHz: Math.round(Number(frequency.value) * 1e6),
      listenFrequencyHz: Math.round(Number(frequency.value) * 1e6), sampleRate: lastScan.sampleRate,
      gainTenthsDb: lastScan.gainTenthsDb, ppm: lastScan.ppm, deemphasisUs: DEEMPHASIS_US });
  }

  async function refresh() {
    if (!plugin) return;
    const request = ++sequence;
    const snapshot = await plugin.getStatus();
    if (request === sequence) {
      if (dialog.open) render(snapshot);
      else { current = snapshot; renderMapStatus(snapshot); }
      handleReceiverUiRequest(snapshot);
    }
  }

  async function run(action) {
    if (busy) return;
    busy = true;
    message.textContent = "";
    if (current) render(current);
    try { const result = await action(); message.textContent = typeof result === "string" ? result : ""; }
    catch (error) { message.textContent = error.message || String(error); }
    finally {
      busy = false;
      try { await refresh(); } catch (error) { message.textContent = error.message || String(error); }
    }
  }

  function handleReceiverUiRequest(snapshot) {
    const requestId = Number(snapshot.receiverUiRequestId);
    if (!Number.isSafeInteger(requestId) || requestId <= handledReceiverUiRequest) return;
    handledReceiverUiRequest = requestId;
    restoredFixed = false; candidateSelected = false;
    const scan = snapshot.backgroundScanning || snapshot.receptionState === "scanning" ||
      (snapshot.scanResumeAvailable && !snapshot.fixedResultAvailable);
    showingDiagnostics = false;
    workflowStages.usb = "monitor";
    setTask(scan ? "scan" : "fixed", false);
    void openReceiver().then(async () => {
      if (!dialog.open) return;
      if (current) render(current);
      if (typeof plugin?.acknowledgeReceiverUi === "function") await plugin.acknowledgeReceiverUi({ requestId });
    }).catch(error => { message.textContent = error.message || String(error); });
  }

  async function openReceiver() {
    if (dialog.open) return;
    dialog.querySelector("[data-advanced-settings]").open = false;
    if (typeof window.__bpResetBackExit === "function") window.__bpResetBackExit();
    updateDialogViewport();
    dialog.showModal();
    bluetooth?.onOpen();
    if (!catalogLoaded) void loadAnimals();
    settingsSection.hidden = resultSection.hidden = footer.hidden = true;
    renderSpectrum(current);
    message.textContent = "";
    status.textContent = "USB 연결 상태 확인 중…";
    refreshButton.disabled = true;
    disconnectButton.disabled = true;
    startButton.disabled = true;
    stopButton.disabled = true;
    settings.disabled = true;
    list.replaceChildren();
    dialog.querySelector("[data-usb-section]").dataset.connected = "false";
    dialog.querySelector("[data-usb-section]").hidden = false;
    dialog.querySelector("[data-usb-heading]").hidden = false;
    dialog.querySelector("[data-usb-pairing]").hidden = false;
    status.hidden = false;
    refreshButton.hidden = false;
    disconnectButton.hidden = true;
    if (designPreview) { renderWorkflow(); return; }
    try {
      if (!plugin) plugin = getAndroidPlugin();
      if (!plugin) {
        status.textContent = "USB 연결 확인은 Android 앱에서 사용할 수 있습니다.";
        return;
      }
      await attachListener();
      await refresh();
    } catch (error) {
      status.textContent = "USB 연결 기능을 초기화하지 못했습니다.";
      message.textContent = error.message || String(error);
    }
  }
  trigger.addEventListener("click", openReceiver);
  refreshButton.addEventListener("click", () => run(refresh));
  async function startFixedReception(audio) {
    const hz = Number(frequency.value) * 1e6, sampleRate = Number(rate.value);
    const gainDb = Number(gain.value), correction = Number(ppm.value), bounds = frequencyBounds;
    if (![frequency, rate, gain, ppm].every(input => String(input.value).trim() !== "") ||
        !bounds || !Number.isFinite(hz) || hz < bounds.min * 1e6 || hz > bounds.max * 1e6 || !sampleRates.includes(sampleRate) ||
        !Number.isFinite(gainDb) || gainDb < -10 || gainDb > 50 || !Number.isInteger(correction) || Math.abs(correction) > 100) {
      throw new Error("주파수는 0.1–999.999 MHz 안에 입력하세요. 샘플레이트·Gain·PPM 설정 범위도 확인하세요.");
    }
    const listenHz = hz;
    const options = { band: "wide", mode: RECEIVE_MODE, frequencyHz: Math.round(hz), listenFrequencyHz: Math.round(listenHz), sampleRate,
      gainTenthsDb: Math.round(gainDb * 10), ppm: correction, deemphasisUs: DEEMPHASIS_US };
    if (selectedAnimal?.code && Number.isFinite(selectedAnimalHz)) {
      options.trackingAnimalCode = selectedAnimal.code;
      options.trackingAnimalFrequencyHz = Math.round(selectedAnimalHz);
    }
    if (typeof audio?.enabled === "boolean") options.audioEnabled = audio.enabled;
    if (Number.isFinite(audio?.volume)) options.audioVolume = audio.volume;
    await plugin.startReception(options);
  }
  startButton.addEventListener("click", () => run(async () => {

    const hz = Number(frequency.value) * 1e6, sampleRate = Number(rate.value);
    const gainDb = Number(gain.value), correction = Number(ppm.value);
    const bounds = frequencyBounds;
    if (task === "scan") {
      const start = Number(scanStart.value) * 1e6, end = Number(scanEnd.value) * 1e6;
      const dwellMs = Number(dwell.value), thresholdDb = Number(threshold.value);
      if (![scanStart, scanEnd, gain, ppm, threshold].every(input => String(input.value).trim() !== "") ||
          !bounds || !Number.isFinite(start) || !Number.isFinite(end) || start < bounds.min * 1e6 || end > bounds.max * 1e6 ||
          end - start < 100000 || !sampleRates.includes(sampleRate) || !Number.isFinite(gainDb) || gainDb < -10 || gainDb > 50 ||
          !Number.isInteger(correction) || Math.abs(correction) > 100 || ![500, 1000, 2000, 5000].includes(dwellMs) ||
          !Number.isFinite(thresholdDb) || thresholdDb < 6 || thresholdDb > 30) {
        throw new Error("탐색 범위는 0.1–999.999 MHz 안에 있어야 합니다. 최소 탐색 폭은 0.100 MHz이며, 고급 설정도 확인하세요.");
      }
      if (typeof plugin.startScan !== "function") throw new Error("대역 탐색을 지원하는 최신 APK를 설치하세요.");
      const options = { band: "wide", mode: RECEIVE_MODE, startHz: Math.round(start), endHz: Math.round(end), sampleRate,
        gainTenthsDb: Math.round(gainDb * 10), ppm: correction, dwellMs, thresholdDb };
      await plugin.startScan(canResumeScan(options) ? { ...options, resume: true } : options); lastScan = options;
      return;
    }
    await startFixedReception();

  }));
  audioButton.addEventListener("click", () => run(() => plugin.setAudio({ enabled: !(current && current.audio && current.audio.enabled), volume: 1 })));
  dialog.querySelector("[data-audio-gain]").addEventListener("change", () => {
    const gainDb = Number(dialog.querySelector("[data-audio-gain]").value);
    return run(() => plugin.setAudio({ gainDb }));
  });
  dialog.querySelector("[data-cw-filter]").addEventListener("change", () => {
    const mode = Number(dialog.querySelector("[data-cw-filter]").value);
    return run(() => plugin.setCwFilter({ mode }));
  });
  dialog.querySelector("[data-diagnostic-start]").addEventListener("click", () => run(() => plugin.startDiagnostic()));
  dialog.querySelector("[data-diagnostic-stop]").addEventListener("click", () => run(() => plugin.stopDiagnostic()));
  dialog.querySelector("[data-diagnostic-compare]").addEventListener("click", () => run(() =>
    current?.diagnostic?.comparison?.active ? plugin.stopComparisonDiagnostic() : plugin.startComparisonDiagnostic()));
  registerObservationButton.addEventListener("click", () => run(async () => {
    if (registerObservationButton.hidden || frequencyControls.editing() || !current?.fixedResultAvailable || !current?.reception?.hasSamples ||
        (current.reception.listenFrequencyHz || current.reception.frequencyHz) !== Math.round(Number(frequency.value) * 1e6) ||
        !["receiving", "idle"].includes(current.receptionState)) return;
    if (typeof window.BearSdrRegistration?.open !== "function") throw new Error("관측점 등록 화면을 준비하지 못했습니다. 앱을 다시 열어주세요.");
    const context = { bearCode: selectedAnimal?.code || "", frequencyHz: current.reception.listenFrequencyHz || current.reception.frequencyHz, useLiveDirection: true,
      liveHeading: window.BearReceiverCompass?.heading() ?? null,
      frequencySlot: selectedAnimal?.frequencies.find(f => f.hz === selectedAnimalHz)?.slot || null };
    const attempt = ++connectionAttempt;
    await plugin.stopReception();
    await refresh();
    if (attempt !== connectionAttempt || !dialog.open || current?.state !== "connected") return;
    const returnToReceiver = () => {
      if (dialog.open) return;
      updateDialogViewport();
      dialog.showModal();
      if (current) render(current);
      void refresh().catch(error => { message.textContent = error.message || String(error); });
    };
    // Native dialog modality must be released before the existing map form opens.
    dialog.close();
    try {
      if (window.BearSdrRegistration.open(context, returnToReceiver) === false) throw new Error("관측점 저장 또는 수정을 완료한 뒤 다시 시도해주세요.");
    } catch (error) { returnToReceiver(); throw error; }
  }));
  stopButton.addEventListener("click", () => run(async () => {
    if (task === "scan" && current?.receptionState === "idle" && current.scanResumeAvailable) {
      await plugin.clearScanHistory();
      lastScan = null;
      candidateSelected = false;
      await refresh();
    } else if (task === "fixed" && ["idle", "error"].includes(current?.receptionState) && current.fixedResultAvailable) {
      await plugin.clearReceptionResult();
      await refresh();
    } else {
      await plugin.stopReception();
    }
  }));
  async function resumeLastScan() {
    if (!lastScan || !current || !current.scanResumeAvailable) return;
    const attempt = ++connectionAttempt;
    await plugin.stopReception();
    if (attempt !== connectionAttempt || !dialog.open || !current || current.state !== "connected") return;
    restoreScanOptions(lastScan); setTask("scan");
    await plugin.startScan({ ...lastScan, resume: true });
    candidateSelected = false;
  }
  dialog.querySelector("[data-back]").addEventListener("click", () => run(resumeLastScan));

  let appExitPending = false;
  async function exitAppSafely(exit) {
    if (appExitPending) return;
    appExitPending = true;
    try {
      if (!plugin && window.Capacitor?.getPlatform?.() === "android") plugin = getAndroidPlugin();
      if (typeof plugin?.prepareAppExit === "function") {
        const result = await plugin.prepareAppExit();
        if (!result?.confirmed) return;
      } else if (plugin) {
        // Compatibility for an older native bridge: stop SDR before finishing its Activity.
        const snapshot = await plugin.getStatus();
        const active = ["starting", "receiving", "scanning", "stopping"].includes(snapshot.receptionState) ||
          snapshot.backgroundReceiving || snapshot.backgroundScanning;
        if (active && !window.confirm("수신·탐색을 종료하고 앱을 닫을까요?")) return;
        if (typeof plugin.closeDevice === "function") await plugin.closeDevice();
        else if (active) throw new Error("수신 종료를 지원하는 최신 APK를 설치하세요.");
      }
      await bluetooth?.exit();
      await exit();
    } catch (error) {
      const reason = `앱을 종료하지 못했습니다. ${error.message || String(error)}`;
      message.textContent = reason;
      if (typeof window.alert === "function") window.alert(reason);
    } finally { appExitPending = false; }
  }

  function handleBackNavigation() {
    if (appExitPending) return true;
    if (!dialog.open) return false;
    if (busy || bluetooth?.busy()) return true;
    if (showingDiagnostics) {
      showingDiagnostics = false;
      renderWorkflow();
      workflowButtons.find(item => item.stage === dialog.dataset.receiverStage)?.button.focus?.();
      return true;
    }
    if (dialog.dataset.receiverStage === "direction") { goToStage("monitor"); return true; }
    if (bluetooth?.selected() && bluetooth.cancelFrequencyEditing()) {
      return true;
    } else if (frequencyControls.editing()) {
      frequencyControls.cancel();
    } else if (task === "fixed" && candidateSelected && lastScan && current && current.scanResumeAvailable) {
      void run(resumeLastScan);
    } else {
      dialog.close();
    }
    return true;
  }
  window.SdrDiagnostics = { handleBackNavigation, exitAppSafely };
  function revealSignal(section, behavior = "auto") {
    const wideLandscape = window.matchMedia?.("(min-width: 720px) and (orientation: landscape)").matches;
    if (wideLandscape && dialog.dataset.searchCompact !== "true") return;
    section.scrollIntoView?.({ block: "start", behavior });
  }
  bluetooth = window.BearIcR30?.mount(dialog, {
    designPreview: () => designPreview,
    useLiveDirection: true,
    updateViewport: updateDialogViewport,
    usbLocked: () => busy || (plugin && !current) || ["connected", "permissionPending"].includes(current?.state),
    favorites: {
      has: code => favoriteCodes.has(favoriteCode(code)),
      revision: () => favoritesRevision,
      toggle: toggleFavorite,
      only: () => favoritesOnly,
      toggleFilter: toggleFavoritesFilter
    },
    onChange: () => { renderMapStatus(current); renderWorkflow(); },
    onTuned: () => goToStage("monitor"),
    onAudioFrame: updateDirection,
    revealSignal
  }) || null;
  renderWorkflow();
  if (direction) document.addEventListener("visibilitychange", () => updateDirection());
  dialog.addEventListener("cancel", event => { event.preventDefault(); handleBackNavigation(); });

  function updateDialogViewport(snapshot = current) {
    const insets = snapshot && snapshot.viewportInsets || {};
    for (const side of ["top", "right", "bottom", "left"]) {
      const value = Number(insets[side]);
      dialog.style?.setProperty(`--sdr-native-safe-${side}`, `${Number.isFinite(value) ? Math.max(0, value) : 0}px`);
    }
    const viewport = window.visualViewport;
    const height = viewport ? viewport.height : window.innerHeight;
    dialog.dataset.searchCompact = String(animalSearchFocused && Number.isFinite(height) && height < 480);
    dialog.dataset.searchTight = String(animalSearchFocused && Number.isFinite(height) && height < 220);
    if (Number.isFinite(height) && height > 0) dialog.style?.setProperty("--sdr-viewport-height", `${height}px`);
    dialog.style?.setProperty("--sdr-viewport-top", `${viewport && Number.isFinite(viewport.offsetTop) ? viewport.offsetTop : 0}px`);
  }
  // The connection card can also cancel a pending USB permission request.
  async function disconnectUsb() {
    if (!plugin || disconnectingUsb) return;
    disconnectingUsb = true;
    disconnectButton.disabled = true;
    renderWorkflow();
    ++connectionAttempt;
    try { await plugin.closeDevice(); message.textContent = ""; await refresh(); }
    catch (error) { message.textContent = error.message || String(error); }
    finally {
      disconnectingUsb = false;
      disconnectButton.disabled = disconnectButton.hidden;
      renderWorkflow();
    }
  }
  disconnectButton.addEventListener("click", disconnectUsb);
  headerDisconnect.addEventListener("click", () => {
    if (workflowTransport() === "bluetooth") return bluetooth.disconnect();
    return disconnectUsb();
  });
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", async function () {
    showingDiagnostics = false;
    renderWorkflow();
    direction?.update(false, null);
    finishAnimalSearch();
    if (frequencyControls.editing()) frequencyControls.cancel();
    bluetooth?.cancelFrequencyEditing();
    ++connectionAttempt;
    // Cancel an outstanding Android permission prompt, but keep an opened USB receiver.
    if (plugin && current && current.state === "permissionPending") {
      try { await plugin.closeDevice(); } catch (error) { console.warn("SDR permission cancel:", error); }
    }
  });
  if (typeof window.addEventListener === "function") {
    const resize = () => {
      if (!dialog.open) return;
      updateDialogViewport(); renderSpectrum(current);
      keepAnimalSearchVisible();
      if (plugin) void refresh().catch(() => {});
    };
    window.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("scroll", () => { if (dialog.open) updateDialogViewport(); });
  }
  if (window.Capacitor?.getPlatform?.() === "android") {
    try {
      plugin = getAndroidPlugin();
      if (plugin) void attachListener().then(refresh).catch(() => {});
    } catch (_) { /* The settings dialog reports bridge errors when opened. */ }
  }
})();
