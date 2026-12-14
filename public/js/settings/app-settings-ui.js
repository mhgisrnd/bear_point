(function () {
  "use strict";
  const store = window.BearAppSettingsStore.createStore(window);
  const trigger = document.getElementById("btn-app-settings");
  trigger.setAttribute("aria-expanded", "false");
  const dialog = document.createElement("section");
  dialog.className = "app-settings-dialog app-settings-dialog--navigation app-settings-panel";
  dialog.id = "app-settings-panel-host";
  dialog.hidden = true;
  dialog.setAttribute("role", "region");
  dialog.dataset.settingsView = "detail";
  dialog.setAttribute("aria-labelledby", "app-settings-title");
  const searchDefaultsFields = (key, title) => `<fieldset class="app-settings-search-group" data-search-default="${key}"><legend>${title}</legend>
    <label class="app-settings-search-enable"><span>앱 시작 시 필터 적용</span><input name="enabled" type="checkbox" role="switch" /></label>
    <label class="app-settings-field">검색<input name="query" maxlength="100" placeholder="${key === 'observations' ? '관측점명·코드·담당자 검색' : key === 'bears' ? '개체 코드·담당자 검색' : '담당자 검색'}" /></label>
    ${key === 'observations' ? '<label class="app-settings-search-mine"><input name="mine" type="checkbox" /> 내 담당자만 보기</label><p class="app-settings-help">선택하면 설정된 담당자 이름이 기본 검색어로 적용됩니다.</p>' : ''}
    <label class="app-settings-field">팀<select name="team"><option value="">전체 팀</option></select></label>
    ${key === 'bears' ? '<label class="app-settings-field">수신 상태<select name="reception"><option value="">전체 상태</option><option value="received">수신완료</option><option value="missing">미수신</option><option value="long">장기 미수신</option></select></label>' : ''}
    <label class="app-settings-field">등록 기간<select name="period"><option value="all">전체 기간</option><option value="day">일별</option><option value="month">월별</option><option value="year">년별</option><option value="range">기간 지정</option></select></label>
    <label class="app-settings-field" data-search-date="day" hidden>날짜<input name="day" type="date" /></label>
    <label class="app-settings-field" data-search-date="month" hidden>월<input name="month" type="month" /></label>
    <label class="app-settings-field" data-search-date="year" hidden>연도<input name="year" type="number" min="1900" max="9999" /></label>
    <div data-search-date="range" class="app-settings-search-range" hidden><label class="app-settings-field">시작일<input name="start" type="date" /></label><label class="app-settings-field">종료일<input name="end" type="date" /></label></div>
  </fieldset>`;
  dialog.innerHTML = `<div class="app-settings-head"><button type="button" class="app-settings-close" aria-label="이전 메뉴로 돌아가기">‹</button><h2 id="app-settings-title">설정</h2></div>
    <div class="app-settings-layout">
      <nav class="app-settings-categories" aria-label="설정 대분류">
        <button type="button" class="app-settings-category" id="app-settings-field-category" aria-current="true" aria-controls="app-settings-field-items">현장 기능</button>
        <button type="button" class="app-settings-category" id="app-settings-app-category" aria-current="false" aria-controls="app-settings-app-items">앱 관리</button>
        <button type="button" class="app-settings-category" id="app-settings-general-category" aria-current="false" aria-controls="app-settings-general-items">일반</button>
      </nav>
      <div class="app-settings-subnav">
        <div class="app-settings-tabs" id="app-settings-field-items" role="tablist" aria-orientation="vertical" aria-labelledby="app-settings-field-category">
          <button type="button" class="app-settings-tab" id="app-settings-profile-tab" role="tab" aria-selected="true" aria-controls="app-settings-profile-panel" tabindex="0">담당자·팀</button>
          <button type="button" class="app-settings-tab" id="app-settings-tracking-tab" role="tab" aria-selected="false" aria-controls="app-settings-tracking-panel" tabindex="-1" disabled>이동 기록</button>
          <button type="button" class="app-settings-tab" id="app-settings-direction-tab" role="tab" aria-selected="false" aria-controls="app-settings-direction-panel" tabindex="-1" disabled>방위각 보정</button>
          <button type="button" class="app-settings-tab" id="app-settings-search-tab" role="tab" aria-selected="false" aria-controls="app-settings-search-panel" tabindex="-1">검색 필터</button>
        </div>
        <div class="app-settings-tabs" id="app-settings-app-items" role="tablist" aria-orientation="vertical" aria-labelledby="app-settings-app-category" hidden>
          <button type="button" class="app-settings-tab" id="app-settings-notifications-tab" role="tab" aria-selected="false" aria-controls="app-settings-notifications-panel" tabindex="-1">알림</button>
          <button type="button" class="app-settings-tab" id="app-settings-version-tab" role="tab" aria-selected="false" aria-controls="app-settings-version-panel" tabindex="-1">앱 버전</button>
          <button type="button" class="app-settings-tab" id="app-settings-device-tab" role="tab" aria-selected="false" aria-controls="app-settings-device-panel" tabindex="-1">기기 사용 신청</button>
          <button type="button" class="app-settings-tab" id="app-settings-storage-tab" role="tab" aria-selected="false" aria-controls="app-settings-storage-panel" tabindex="-1">저장 공간</button>
        </div>
        <div class="app-settings-tabs" id="app-settings-general-items" role="tablist" aria-orientation="vertical" aria-labelledby="app-settings-general-category" hidden>
          <button type="button" class="app-settings-tab" id="app-settings-display-tab" role="tab" aria-selected="false" aria-controls="app-settings-display-panel" tabindex="-1">화면 크기</button>
        </div>
      </div>
      <div class="app-settings-content">
        <div class="app-settings-content-head"><button type="button" class="app-settings-back" aria-label="세부 설정 목록으로 돌아가기"><span aria-hidden="true"></span></button><h3 class="app-settings-section-title" tabindex="-1">담당자·팀</h3></div>
        <div class="app-settings-scroll"><section id="app-settings-profile-panel" role="tabpanel" aria-labelledby="app-settings-profile-tab">
    <form class="app-settings-form"><div class="app-settings-body app-settings-fields"><p class="app-settings-intro">담당자 이름과 소속 팀을 설정해주세요.</p>
      <label class="app-settings-field">담당자<input name="owner" required maxlength="100" autocomplete="name" placeholder="이름을 입력해주세요" /></label>
      <fieldset class="app-settings-teams"><legend>소속 팀</legend><div class="app-settings-team-grid"></div></fieldset>
      <div class="app-settings-catalog-row"><p class="app-settings-catalog-note"></p><button type="button" class="app-settings-refresh">새로고침</button></div>
      <p class="app-settings-status" role="status" aria-live="polite"></p>
    </div>
      <div class="app-settings-actions app-settings-footer"><button type="submit" class="app-settings-save">저장하고 시작</button><button type="button" class="app-settings-cancel">취소</button></div>
    </form></section>
    <section id="app-settings-tracking-panel" role="tabpanel" aria-labelledby="app-settings-tracking-tab" hidden>
      <form class="app-settings-form app-settings-tracking-form"><div class="app-settings-body app-settings-fields">
        <p class="app-settings-intro">기록 간격은 저장하면 진행 중인 기록에도 적용됩니다. 경로는 팀 색상으로 표시됩니다.</p>
        <label class="app-settings-field">기록 간격<select name="interval"><option value="5">5초</option><option value="10">10초</option><option value="30">30초</option><option value="60">1분</option></select></label>
        <p class="app-settings-help">GPS 수신 상태에 따라 실제 기록 간격은 길어질 수 있습니다. 1시간 동안 새 위치가 저장되지 않으면 이동 기록을 자동으로 종료하고 저장합니다.</p>
        <p class="app-settings-help">앱은 화면이 꺼져도 기록하며, 알림에서 종료·저장할 수 있습니다. 웹에서는 페이지가 열려 있을 때 기록합니다.</p>
        <p class="app-settings-tracking-status" role="status" aria-live="polite"></p>
        </div><div class="app-settings-actions app-settings-footer"><button type="submit" class="app-settings-save">저장</button><button type="button" class="app-settings-cancel">취소</button></div>
      </form>
    </section><section id="app-settings-direction-panel" role="tabpanel" aria-labelledby="app-settings-direction-tab" hidden>
      <form class="app-settings-form app-settings-direction-form"><div class="app-settings-body app-settings-fields">
        <p class="app-settings-intro">지도 방향 표시와 위치분석에 같은 편각을 적용합니다.</p>
        <label class="app-settings-field" for="app-settings-declination">편각 (°)</label>
        <div class="app-settings-direction-control"><input id="app-settings-declination" name="declination" type="number" min="-180" max="180" step="any" required inputmode="decimal" /><button type="button" data-direction-sign aria-label="편각 부호 전환">±</button></div>
        <p class="app-settings-help">기본값은 −7°입니다. 보정이 필요하지 않으면 0°로 설정하세요.</p>
        <p class="app-settings-help">저장된 관측점 방향각과 기존 추적 결과는 변경하지 않습니다. 이 기기에 적용되며, 저장 후 새로 분석하는 결과부터 사용합니다.</p>
        <p class="app-settings-direction-status" role="status" aria-live="polite"></p>
      </div><div class="app-settings-actions app-settings-footer"><button type="submit" class="app-settings-save">저장</button><button type="button" class="app-settings-cancel">취소</button></div></form>
    </section><section id="app-settings-search-panel" role="tabpanel" aria-labelledby="app-settings-search-tab" hidden>
      <form class="app-settings-form app-settings-search-form"><div class="app-settings-body app-settings-fields"><p class="app-settings-intro">자주 쓰는 필터를 메뉴별로 저장하세요. 적용을 켜면 앱 시작 시 사용하고, 목록에서도 다시 불러올 수 있습니다.</p>
        ${searchDefaultsFields('observations', '관측점')}${searchDefaultsFields('bears', '개체 추적')}${searchDefaultsFields('tracks', '이동 기록')}
        <p class="app-settings-status app-settings-search-status" role="status"></p>
      </div><div class="app-settings-actions app-settings-footer"><button type="submit" class="app-settings-save">저장</button><button type="button" class="app-settings-cancel">취소</button></div></form>
    </section><section id="app-settings-notifications-panel" role="tabpanel" aria-labelledby="app-settings-notifications-tab" hidden>
      <div class="app-settings-body app-settings-fields">
        <p class="app-settings-intro">새로운 개체 추적 위치가 공유되면 알림을 받을 수 있습니다.</p>
    <section class="app-settings-push" aria-label="개체 추적 공유 알림">
      <div class="app-notification-card">
      <label class="app-settings-notification-toggle"><strong>개체 추적 공유 알림</strong><span class="app-notification-control"><span class="app-notification-state" aria-hidden="true">확인 중</span><input type="checkbox" role="switch" class="app-settings-notification-enabled" disabled aria-label="개체 추적 공유 알림 수신" /><span class="app-notification-track" aria-hidden="true"></span></span></label>
      <p class="app-settings-help app-settings-notification-message" role="status" aria-live="polite"></p>
      <button type="button" class="app-settings-refresh app-settings-notification-sound" hidden>알림음 설정</button>
      <button type="button" class="app-settings-refresh app-settings-notification-system" hidden>휴대폰 알림 설정 열기</button>
      </div>
      <p class="app-notification-footnote">이 기기에만 적용됩니다. 이동 기록·수신 중 알림은 이 설정과 별개로 유지됩니다.</p>
      <section class="app-notification-diagnostics" aria-label="알림 연결 확인">
        <h3>알림 연결 확인</h3>
        <p class="app-settings-help">알림이 오지 않을 때 휴대폰 권한과 서버 연결 상태를 다시 확인하세요.</p>
        <p class="app-settings-help app-settings-push-status" role="status" aria-live="polite"></p>
        <button type="button" class="app-settings-refresh app-settings-push-retry">알림 상태 다시 확인</button>
      </section>
    </section>
      </div>
    </section>
          <section id="app-settings-version-panel" role="tabpanel" aria-labelledby="app-settings-version-tab" hidden></section>
          <section id="app-settings-device-panel" role="tabpanel" aria-labelledby="app-settings-device-tab" hidden></section>
          <section id="app-settings-storage-panel" role="tabpanel" aria-labelledby="app-settings-storage-tab" hidden></section>
          <section id="app-settings-display-panel" role="tabpanel" aria-labelledby="app-settings-display-tab" hidden>
            <div class="app-settings-body app-settings-fields">
              <fieldset class="app-settings-display-options" disabled>
                <legend>글자와 버튼 크기</legend>
                <label><input type="radio" name="display-size" value="standard" checked /> 기본</label>
                <label><input type="radio" name="display-size" value="large" /> 크게</label>
              </fieldset>
              <p class="app-settings-help">선택하면 이 기기에 바로 적용됩니다.</p>
              <p class="app-settings-status app-settings-display-status" role="status"></p>
            </div>
          </section>
        </div>
      </div>
    </div>`;
  document.body.append(dialog);
  window.BearMobileDock?.attachSettings(dialog);
  function showSettings() {
    dialog.hidden = false;
    window.BearMobileDock?.openSettings(dialog);
    trigger.setAttribute("aria-expanded", "true");
  }
  function hideSettings() {
    dialog.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    window.BearMobileDock?.closeSettings();

  }
  const storagePanel = dialog.querySelector("#app-settings-storage-panel");
  window.BearStorageCleanup?.mount(storagePanel);
  window.BearAppUpdates?.mount(dialog.querySelector('#app-settings-version-panel'));
  window.BearDeviceEnrollment?.mount(dialog.querySelector('#app-settings-device-panel'), store);
  window.BearNotificationSettings.mount(dialog.querySelector("#app-settings-notifications-panel"), dialog);
  const pushRegistration = window.BearPushRegistrationStatus;
  if (pushRegistration) {
    const pushSection = dialog.querySelector(".app-settings-push");
    const pushMessage = pushSection.querySelector(".app-settings-push-status");
    const pushRetry = pushSection.querySelector(".app-settings-push-retry");
    pushSection.hidden = false;
    function paintPushRegistration() {
      const status = pushRegistration.snapshot();
      pushMessage.textContent = status.message;
      pushRetry.disabled = status.busy || !pushRegistration.retry;
      pushRetry.textContent = status.busy ? "확인 중…" : "알림 상태 다시 확인";
    }
    paintPushRegistration();
    window.addEventListener("bearpoint:push-registration-changed", paintPushRegistration);
    pushRetry.addEventListener("click", () => { void pushRegistration.retry?.(); });
  } else {
    dialog.querySelector('.app-notification-diagnostics').hidden = true;
  }
  const categories = [...dialog.querySelectorAll(".app-settings-category")];
  const tabs = [...dialog.querySelectorAll('.app-settings-tab')];
  const sectionTitle = dialog.querySelector(".app-settings-section-title");
  const backButton = dialog.querySelector(".app-settings-back");
  const controlledElement = button => dialog.querySelector("#" + button.getAttribute("aria-controls"));
  let selectedTab = tabs[0];
  const searchPanel = dialog.querySelector('#app-settings-search-panel');
  const searchForm = searchPanel.querySelector('form');
  const searchGroups = [...searchPanel.querySelectorAll('[data-search-default]')];
  const searchField = (group, name) => group.querySelector(`[name="${name}"]`);
  function updateSearchDateFields(group) {
    const period = searchField(group, 'period').value;
    group.querySelectorAll('[data-search-date]').forEach(element => { element.hidden = element.dataset.searchDate !== period; });
  }
  function updateSearchMine(group) {
    const mine = searchField(group, 'mine'); if (!mine) return;
    const query = searchField(group, 'query');
    if (mine.checked) {
      if (!query.readOnly) query.dataset.previousQuery = query.value;
      let owner = store.snapshot().profile?.owner || '';
      try { if (!owner) owner = localStorage.getItem('bearpoint.lastRegisteredOwner') || ''; } catch (_) {}
      query.value = owner; query.readOnly = true;
      query.placeholder = owner ? '' : '담당자 설정 후 적용됩니다';
    } else {
      if (query.readOnly) query.value = query.dataset.previousQuery || '';
      query.readOnly = false; query.placeholder = '관측점명·코드·담당자 검색';
    }
  }
  function paintSearchDefaults() {
    const today = window.BearObservationFilters.dateKey(new Date());
    for (const group of searchGroups) {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem('bearpoint.defaults.' + group.dataset.searchDefault) || 'null'); } catch (_) {}
      searchField(group, 'enabled').checked = !!saved && saved.enabled !== false;
      saved = saved || {};
      const team = searchField(group, 'team');
      team.replaceChildren();
      const teams = new Map((store.snapshot().items || []).map(item => [String(item.id), String(item.name || item.team_name || item.id)]));
      if (saved.team && !teams.has(saved.team)) teams.set(saved.team, saved.teamName || saved.team);
      for (const [value, label] of [['', '전체 팀'], ...teams]) { const option = document.createElement('option'); option.value = value; option.textContent = label; team.append(option); }
      for (const name of ['query','team','period','reception','day','month','year','start','end']) {
        const field = searchField(group, name); if (!field) continue;
        field.value = saved[name] || ({period:'all',day:today,month:today.slice(0,7),year:today.slice(0,4),start:today,end:today}[name] || '');
      }
      const mine = searchField(group, 'mine'); if (mine) mine.checked = !!saved.mine;
      if (mine) { searchField(group, 'query').readOnly = false; updateSearchMine(group); }
      updateSearchDateFields(group);
    }
    searchPanel.querySelector('.app-settings-search-status').textContent = '';
  }
  searchGroups.forEach(group => searchField(group, 'period').addEventListener('change', () => updateSearchDateFields(group)));
  searchGroups.forEach(group => searchField(group, 'mine')?.addEventListener('change', () => updateSearchMine(group)));
  searchForm.addEventListener('submit', event => {
    event.preventDefault();
    const status = searchPanel.querySelector('.app-settings-search-status');
    try {
      const settings = searchGroups.map(group => {
        const value = {};
        for (const name of ['query','team','period','reception','day','month','year','start','end']) { const field = searchField(group,name); if (field) value[name] = field.value; }
        const mine = searchField(group,'mine'); if (mine) value.mine = mine.checked;
        value.enabled = searchField(group,'enabled').checked;
        if (value.mine) value.query = '';
        value.teamName = searchField(group,'team').selectedOptions[0]?.textContent || '';
        if (value.enabled && window.BearObservationFilters.periodKey(value) === null) throw new Error(group.querySelector('legend').textContent + '의 날짜를 확인해주세요.');
        if (value.enabled && group.dataset.searchDefault === 'tracks') window.BearGpsTrackFilters.buildQuery({ owner:value.query, team_id:value.team, ...value });
        return [group.dataset.searchDefault, value];
      });
      for (const [key,value] of settings) localStorage.setItem('bearpoint.defaults.' + key, JSON.stringify(value));
      window.dispatchEvent(new Event('bearpoint:search-defaults-changed'));
      hideSettings(); trigger.focus();
    } catch (error) { status.textContent = '검색 설정을 저장하지 못했습니다. ' + (error.message || '다시 시도해주세요.'); }
  });
  function selectTab(tab, view) {
    selectedTab = tab;
    tabs.forEach(item => {
      const active = item === tab;
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
      controlledElement(item).hidden = !active;
    });
    dialog.dataset.settingsView = view;
    sectionTitle.textContent = tab.textContent;
    const panel = controlledElement(tab);
    if (panel === searchPanel) paintSearchDefaults();
    if (panel === storagePanel) storagePanel.dispatchEvent(new Event("storage-refresh"));
    const fields = panel.querySelector(".app-settings-fields");
    if (fields) fields.scrollTop = 0;
  }
  function selectCategory(category, view = "items") {
    for (const button of categories) {
      const active = button === category;
      button.setAttribute("aria-current", String(active));
      controlledElement(button).hidden = !active;
    }
    const items = [...controlledElement(category).querySelectorAll(".app-settings-tab")];
    selectTab(items.includes(selectedTab) ? selectedTab : items.find(item => !item.disabled), view);
  }
  categories.forEach(category => category.addEventListener("click", () => selectCategory(category)));
  backButton.addEventListener("click", () => {
    dialog.dataset.settingsView = "items";
    selectedTab.focus();
  });
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      selectTab(tab, "detail");
      if (backButton.getClientRects().length) sectionTitle.focus();
    });
    tab.addEventListener("keydown", event => {
      const items = [...tab.parentElement.querySelectorAll(".app-settings-tab")].filter(item => !item.disabled);
      const index = items.indexOf(tab);
      let next;
      if (event.key === "ArrowDown") next = (index + 1) % items.length;
      else if (event.key === "ArrowUp") next = (index + items.length - 1) % items.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = items.length - 1;
      else return;
      event.preventDefault();
      selectTab(items[next], "items");
      items[next].focus();
    });
  });
  const form = dialog.querySelector("form"), grid = dialog.querySelector(".app-settings-team-grid");
  const message = dialog.querySelector(".app-settings-status"), note = dialog.querySelector(".app-settings-catalog-note");
  const refreshButton = dialog.querySelector(".app-settings-refresh"), saveButton = dialog.querySelector(".app-settings-save");
  const closeButtons = [...dialog.querySelectorAll(".app-settings-close,.app-settings-cancel")];
  const trackingForm = dialog.querySelector(".app-settings-tracking-form");
  const trackingMessage = dialog.querySelector(".app-settings-tracking-status");
  const directionForm = dialog.querySelector('.app-settings-direction-form');
  const directionMessage = dialog.querySelector('.app-settings-direction-status');
  let paintedDeclination = null;
  function paintDirection() {
    const value = store.snapshot().declinationDeg;
    directionForm.elements.declination.value = String(value);
    directionMessage.textContent = '';
    dialog.querySelector('#app-settings-direction-tab').disabled = !loaded;
    if (paintedDeclination !== value) {
      paintedDeclination = value;
      window.dispatchEvent(new Event('bearpoint:declination-changed'));
    }
  }
  const displayOptions = dialog.querySelector(".app-settings-display-options");
  const displayMessage = dialog.querySelector(".app-settings-display-status");
  const displayChoices = [...displayOptions.querySelectorAll('input[type="radio"]')];
  function paintTracking() {
    const options = store.snapshot().tracking;
    trackingForm.elements.interval.value = String(options.interval_seconds);
    trackingMessage.textContent = "";
    dialog.querySelector("#app-settings-tracking-tab").disabled = !loaded;
  }
  let loaded = false, required = true, saving = false, refreshing = false, selection = "", closing = false, deferred = false;
  let startupConfirmation = false, startupCheckStarted = false;
  const profileIntro = form.querySelector('.app-settings-intro');
  function setStartupConfirmation(active) {
    startupConfirmation = !!active;
    dialog.dataset.startupConfirmation = String(startupConfirmation);
    profileIntro.textContent = startupConfirmation ? "이번에 사용할 담당자와 소속 팀을 확인해주세요." : "담당자 이름과 소속 팀을 설정해주세요.";
  }
  function paintDisplaySize() {
    const size = store.snapshot().displaySize;
    const display = document.documentElement.dataset;
    if (display.displaySize !== size) {
      display.displaySize = size;
      window.dispatchEvent(new Event("bearpoint:display-size-changed"));
    }
    displayChoices.forEach(choice => { choice.checked = choice.value === size; });
    displayOptions.disabled = !loaded;
  }
  function paintCloseButtons() {
    closeButtons.forEach(button => { button.hidden = required && !button.classList.contains("app-settings-close"); });
  }
  function paintTeams() {
    const state = store.snapshot();
    grid.replaceChildren(...state.items.map(team => {
      const label = document.createElement("label"); label.className = "app-settings-team"; label.style.setProperty("--team-color", team.color);
      const input = document.createElement("input"); input.type = "radio"; input.name = "team"; input.value = team.id; input.required = true; input.checked = selection === team.id;
      const dot = document.createElement("i"); dot.className = "app-settings-team-dot"; dot.setAttribute("aria-hidden", "true");
      const name = document.createElement("span"); name.textContent = team.name;
      label.append(input, dot, name); return label;
    }));
    note.textContent = state.source === "builtin" ? "기본 팀 목록" : state.source === "server" ? "최신 팀 목록" : "이 기기에 보관된 팀 목록";
    if (!state.items.length) message.textContent = "현재 선택할 수 있는 팀이 없습니다. 관리자에게 확인해주세요.";
    else if (selection && !state.items.some(team => team.id === selection)) message.textContent = "이전에 선택한 팀이 사용 중지되었거나 목록에서 제외되었습니다. 팀을 다시 선택해주세요.";
    saveButton.disabled = !loaded || saving || !state.items.length;
  }
  async function close() {
    if (saving || closing || dialog.hidden) return false;
    closing = true;
    try {
      if (required) {
        const options = { title: "설정", message: "담당자와 소속 팀을 나중에 설정하시겠습니까?", detail: "관측점 등록 시 담당자를 입력하고 팀을 선택할 수 있습니다.", confirmText: "나중에 설정", cancelText: "계속 설정" };
        const accepted = window.__bpShowConfirmDialog ? await window.__bpShowConfirmDialog(options) : window.confirm(options.message);
        if (!accepted) return false;
        deferred = true;
      } else if (startupConfirmation) {
        const profile = store.snapshot().profile;
        try { await store.identity(); }
        catch (error) { message.textContent = error.message; return false; }
        const options = { title: "담당자·팀 확인", message: "저장된 담당자와 팀으로 시작하시겠습니까?", detail: `${profile.owner} · ${profile.team_name}`, confirmText: "그대로 시작", cancelText: "계속 확인" };
        const accepted = window.__bpShowConfirmDialog ? await window.__bpShowConfirmDialog(options) : window.confirm(options.message + "\n" + options.detail);
        if (!accepted) return false;
      }
      setStartupConfirmation(false);
      hideSettings(); trigger.focus(); return true;
    } finally { closing = false; }
  }
  async function open(options = {}) {
    if (window.BearStartupReady) await window.BearStartupReady;
    if (!dialog.hidden) { if (!options.startup) await close(); return; }
    setStartupConfirmation(!!options.startup);
    message.textContent = "";
    displayMessage.textContent = "";
    required = !store.snapshot().profile;
    paintCloseButtons();
    selectedTab = tabs[0];
    selectCategory(categories[0], required || startupConfirmation ? "detail" : "items");
    saveButton.textContent = startupConfirmation && !required ? "확인완료" : required ? "저장하고 시작" : "저장";
    const profile = store.snapshot().profile;
    form.elements.owner.value = profile?.owner || "";
    selection = profile?.team_id || "";
    paintTeams();
    paintTracking();
    paintDirection();
    showSettings();
    trigger.setAttribute("aria-expanded", "true");
    if (!loaded) await initialize();
    else void refresh();
  }
  async function refresh(options = {}) {
    if (refreshing || saving) return;
    if (!loaded) { await initialize(); return; }
    refreshing = true; refreshButton.disabled = true;
    if (!options.silent) { message.textContent = ""; paintTeams(); }
    try {
      const previous = JSON.stringify(store.snapshot().items);
      await store.refresh();
      const profile = store.snapshot().profile;
      if (profile) trigger.title = `${profile.owner} · ${profile.team_name} 설정`;
      if (previous !== JSON.stringify(store.snapshot().items)) window.dispatchEvent(new Event("bearpoint:teams-changed"));
    }
    catch (_) { if (!options.silent) message.textContent = "팀 목록을 갱신하지 못했습니다. 보관된 목록으로 설정할 수 있습니다."; }
    finally { refreshing = false; refreshButton.disabled = saving; if (!saving && (!options.silent || !dialog.hidden)) paintTeams(); }
  }
  async function initialize() {
    try {
      await store.load(); loaded = true;
      refreshButton.textContent = "새로고침";
      const state = store.snapshot();
      window.dispatchEvent(new Event("bearpoint:teams-changed"));
      required = !state.profile;
      paintTracking();
      paintDirection();
      paintDisplaySize();
      paintCloseButtons();
      saveButton.textContent = startupConfirmation && !required ? "확인완료" : required ? "저장하고 시작" : "저장";
      trigger.dataset.required = String(!state.profile);
      trigger.title = state.profile ? `${state.profile.owner} · ${state.profile.team_name} 설정` : "담당자·팀 설정";
      if (state.profile) window.dispatchEvent(new CustomEvent("bearpoint:profile-changed", { detail: state.profile }));
      if (!startupCheckStarted) {
        startupCheckStarted = true;
        if (dialog.hidden && !deferred) await open({ startup: true });
        else if (!dialog.hidden) {
          setStartupConfirmation(true);
          selectedTab = tabs[0]; selectCategory(categories[0], "detail");
          form.elements.owner.value = state.profile?.owner || ""; selection = state.profile?.team_id || "";
          saveButton.textContent = state.profile ? "확인완료" : "저장하고 시작";
          paintTeams();
        }
      } else if (!state.profile) {
        if (dialog.hidden && !deferred) await open();
        else paintTeams();
      } else if (!dialog.hidden) {
        required = false; paintCloseButtons();
        form.elements.owner.value = state.profile.owner; selection = state.profile.team_id; paintTeams();
      }
      // Network refresh never delays reading the local profile or opening the app.
      void refresh();
    } catch (error) {
      loaded = false; trigger.dataset.required = "true";
      if (window.BearStartupReady) await window.BearStartupReady;
      required = true; paintCloseButtons();
      if (dialog.hidden && !deferred) { showSettings(); trigger.setAttribute("aria-expanded", "true"); }
      saveButton.disabled = true; message.textContent = error.message;
      refreshButton.textContent = "저장소 다시 연결";
    }
  }
  form.addEventListener("change", event => { if (event.target.name === "team") selection = event.target.value; });
  displayOptions.addEventListener("change", async event => {
    if (!loaded || saving) { paintDisplaySize(); return; }
    saving = true;
    displayOptions.disabled = true;
    displayMessage.textContent = "";
    try { await store.saveDisplaySize(event.target.value); }
    catch (error) { displayMessage.textContent = "화면 크기를 저장하지 못했습니다. " + error.message; }
    finally { saving = false; paintDisplaySize(); }
  });
  trackingForm.addEventListener("submit", async event => {
    event.preventDefault(); if (!loaded || saving) return;
    saving = true; const button = trackingForm.querySelector('[type="submit"]'); button.disabled = true;
    let saved = false;
    try {
      const next = await store.saveTracking({ interval_seconds: trackingForm.elements.interval.value });
      saved = true;
      await window.BearGpsTrackUi?.updateInterval(next.interval_seconds);
      hideSettings(); trigger.focus();
    } catch (error) { trackingMessage.textContent = (saved ? "기본 설정은 저장했지만 현재 기록에 간격을 적용하지 못했습니다. 다시 저장해주세요. " : "설정을 저장하지 못했습니다. ") + error.message; }
    finally { saving = false; button.disabled = false; }
  });
  directionForm.addEventListener('submit', async event => {
    event.preventDefault(); if (!loaded || saving) return;
    saving = true; const button = directionForm.querySelector('[type="submit"]'); button.disabled = true;
    try {
      await store.saveDeclination(directionForm.elements.declination.value);
      paintDirection(); hideSettings(); trigger.focus();
    } catch (error) { directionMessage.textContent = '설정을 저장하지 못했습니다. ' + error.message; }
    finally { saving = false; button.disabled = false; }
  });
  directionForm.querySelector('[data-direction-sign]').addEventListener('click', () => {
    const input = directionForm.elements.declination;
    if (input.value.trim() && Number.isFinite(Number(input.value))) input.value = String(-Number(input.value));
  });
  form.addEventListener("submit", async event => {
    event.preventDefault(); if (!loaded || saving) return;
    saving = true; saveButton.disabled = true; refreshButton.disabled = true; message.textContent = "저장 중…";
    form.querySelectorAll("input").forEach(input => { input.disabled = true; });
    try {
      const profile = await store.save(form.elements.owner.value, selection);
      required = false; trigger.dataset.required = "false"; trigger.title = `${profile.owner} · ${profile.team_name} 설정`;
      window.dispatchEvent(new CustomEvent("bearpoint:profile-changed", { detail: profile }));
      setStartupConfirmation(false);
      hideSettings(); trigger.focus();
    } catch (error) { message.textContent = "설정을 저장하지 못했습니다. " + error.message; }
    finally { saving = false; refreshButton.disabled = false; form.querySelectorAll("input").forEach(input => { input.disabled = false; }); paintTeams(); }
  });
  function handleBack() {
    if (dialog.hidden) return false;
    if (startupConfirmation) { void close(); return true; }
    if (dialog.dataset.settingsView === "detail" && backButton.getClientRects().length) {
      selectTab(selectedTab, "items"); selectedTab.focus();
    } else void close();
    return true;
  }
  dialog.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); handleBack(); }
  });
  closeButtons.forEach(button => button.addEventListener("click", close));
  dialog.addEventListener("cancel", event => { event.preventDefault(); close(); });
  trigger.addEventListener("click", open);
  refreshButton.addEventListener("click", refresh);
  const refreshWhenVisible = () => { if (!document.hidden && window.navigator.onLine !== false) void refresh({silent:true}); };
  window.addEventListener("online", refreshWhenVisible);
  document.addEventListener("visibilitychange", refreshWhenVisible);
  const teamRefreshTimer = window.setInterval(refreshWhenVisible, 30000);
  window.addEventListener("pagehide", () => window.clearInterval(teamRefreshTimer), {once:true});
  window.BearAppSettings = { store, open, close, isOpen: () => !dialog.hidden, handleBack, getProfile: () => store.snapshot().profile,
    getDeclinationDeg: () => store.snapshot().declinationDeg,
    requireIdentity: async () => { try { return await store.identity(); } catch (error) { void open(); throw error; } } };
  void initialize();
})();
