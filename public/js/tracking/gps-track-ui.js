(function (root) {
  "use strict";
  function getNativeGpsPlugin() {
    const injected = root.Capacitor?.Plugins?.GpsTracking;
    if (injected) return injected;
    if (typeof root.Capacitor?.registerPlugin === 'function') {
      try { return root.Capacitor.registerPlugin('GpsTracking'); } catch (_) {}
    }
    // A missing optional recorder must not prevent map controls and the rest of the app from mounting.
    const unavailable = async () => { throw new Error('이동 기록을 지원하는 최신 APK를 설치해주세요.'); };
    return {status:async()=>({active:null}),start:unavailable,stop:unavailable,list:unavailable,detail:unavailable};
  }
  root.createGpsTrackUi = function ({ ol, map, project, insertBefore, onItemHaptic = () => root.__bpTriggerHapticImpact?.('LIGHT') }) {
    const native = !!root.Capacitor?.isNativePlatform?.();
    const plugin = native ? getNativeGpsPlugin() : root.BearGpsTracks.createWebRecorder(root, undefined, {readOnly:true});
    const button = document.getElementById('btn-gps-tracking');
    const panel = document.createElement('section');
    panel.className='gps-track-panel'; panel.hidden=true; panel.setAttribute('aria-label','이동 기록');
    panel.innerHTML=`<header><strong>이동 기록</strong><div class="gps-track-header-actions"><button type="button" data-start>기록 시작</button><button type="button" data-stop hidden>종료·저장</button><button type="button" class="list-refresh-button" data-refresh aria-label="기록 이력 새로고침" title="기록 이력 새로고침">↻</button></div><button type="button" data-close aria-label="이동 기록 닫기">×</button></header>
      <div class="gps-track-content"><p class="gps-track-summary">목록에서 기록을 선택하면 지도에 이동 경로가 표시됩니다.</p>
      <p class="gps-track-access" hidden><a target="_blank" rel="noopener">관리자 로그인</a></p>
      <form class="gps-history-search" role="search" aria-label="이동 기록 검색"><div class="gps-history-search-row list-search-row"><input type="search" class="list-search-input" name="owner" placeholder="담당자 검색" aria-label="담당자 검색" autocomplete="off"><button type="button" class="list-owner-shortcut" data-mine aria-pressed="false" aria-label="내 담당자명으로 검색">MY</button><button class="list-filter-button" type="button" data-filter aria-expanded="false" aria-controls="gps-history-filters">필터</button><button type="button" class="list-search-reset" data-reset disabled>초기화</button></div>
      <div class="gps-history-filters" id="gps-history-filters" hidden>
        <div class="list-filter-selects">
          <div class="obs-filter-field list-filter-team"><label for="gps-filter-team">팀</label><div class="obs-filter-control-row"><select id="gps-filter-team" name="team"><option value="">전체 팀</option></select></div></div>
          <div class="obs-filter-field list-filter-period"><label for="gps-filter-period">등록 기간</label><div class="obs-filter-control-row"><select id="gps-filter-period" name="period"><option value="all" selected>전체 기간</option><option value="day">일별</option><option value="month">월별</option><option value="year">년별</option><option value="range">기간 지정</option></select></div></div>
        </div>
        <div class="obs-filter-field list-filter-dates" hidden><label>날짜</label><div class="obs-filter-control-row"><input type="date" name="day" aria-label="조회 날짜" hidden><input type="month" name="month" aria-label="조회 월" hidden><input type="number" name="year" min="1900" max="9999" step="1" inputmode="numeric" placeholder="연도" aria-label="조회 연도" hidden><div class="list-filter-range" data-range hidden><input type="date" name="rangeStart" aria-label="조회 시작일"><span aria-hidden="true">~</span><input type="date" name="rangeEnd" aria-label="조회 종료일"></div></div></div>
      </div></form>
      <section class="gps-track-history" aria-label="기록 이력"><div class="gps-history-overview"><span data-history-count aria-live="polite">0건</span><button type="button" class="obs-filter-summary" data-apply-saved-filter>저장된 필터 검색</button></div><div class="gps-track-history-frame"><table class="gps-track-history-table" aria-label="이동 기록 이력"><colgroup><col style="width:23%"><col style="width:23%"><col style="width:14%"><col style="width:16%"><col style="width:11%"><col style="width:13%"></colgroup><thead><tr><th scope="col">시작일시</th><th scope="col">종료일시</th><th scope="col">담당자</th><th scope="col">팀명</th><th scope="col">시간</th><th scope="col">거리<span class="gps-history-unit">(km)</span></th></tr></thead><tbody class="gps-track-history-items"></tbody></table></div><button type="button" data-more hidden>더 보기</button></section></div>`;
    document.body.append(panel);
    const start=panel.querySelector('[data-start]'),stop=panel.querySelector('[data-stop]');
    stop.textContent='■'; stop.setAttribute('aria-label','기록 종료'); stop.title='기록 종료';
    const pause=document.createElement('button'); pause.type='button'; pause.hidden=true; pause.dataset.pause=''; stop.before(pause);
    const interruptedActions=document.createElement('div'); interruptedActions.className='gps-track-interrupted-actions'; interruptedActions.hidden=true;
    const resumeInterrupted=document.createElement('button'); resumeInterrupted.type='button'; resumeInterrupted.textContent='▶ 재개';
    const deleteInterrupted=document.createElement('button'); deleteInterrupted.type='button'; deleteInterrupted.textContent='삭제';
    interruptedActions.append(resumeInterrupted,deleteInterrupted); panel.querySelector('.gps-track-summary').after(interruptedActions);
    function createNoticeChannel() {
      let text='';
      return {
        get textContent(){return text;},
        set textContent(value){
          const next=String(value||'').trim();
          if(next===text)return;
          text=next;
          if(next)root.__bpShowToast?.(next);
        }
      };
    }
    const message=createNoticeChannel(),summary=panel.querySelector('.gps-track-summary');
    const history=panel.querySelector('.gps-track-history-items'),more=panel.querySelector('[data-more]');
    const search=panel.querySelector('.gps-history-search'),filterButton=panel.querySelector('[data-filter]'),filterPanel=panel.querySelector('.gps-history-filters');
    const filterBadge=document.createElement('span');filterBadge.className='list-filter-count';filterBadge.hidden=true;filterButton.append(filterBadge);
    const refreshButton=panel.querySelector('[data-refresh]'),count=panel.querySelector('[data-history-count]');
    const access=panel.querySelector('.gps-track-access'),login=access.querySelector('a');
    const filters=root.BearGpsTrackFilters;
    let appliedQuery=filters.buildQuery(),historyLoaded=false,period='all',teamId='';
    function paintFilterState(){
      let saved=null;try{saved=JSON.parse(root.localStorage?.getItem('bearpoint.defaults.tracks')||'null');}catch(_){}
      panel.querySelector('[data-apply-saved-filter]').disabled=busy||!(saved&&saved.enabled!==false&&(saved.query||saved.team||(saved.period&&saved.period!=='all')));
      panel.querySelector('[data-reset]').disabled=busy||(!displayed&&!search.elements.owner.value.trim()&&!teamId&&period==='all');
      const amount=Number(!!appliedQuery.owner)+Number(!!appliedQuery.team_id)+Number(appliedQuery.from!=null);
      filterButton.classList.toggle('has-filters',amount>0);filterBadge.hidden=!amount;filterBadge.textContent=String(amount);
      filterButton.title=(filterPanel.hidden?'필터 펼치기':'필터 접기')+(amount?' · '+amount+'개 조건 적용 중':'');
    }
    function setFilterPanelOpen(open){
      filterPanel.hidden=!open;filterButton.setAttribute('aria-expanded',String(open));paintFilterState();
      root.BearMobileDock?.setFiltersOpen(open);place();
    }
    const teamSelect=search.elements.team,mineButton=panel.querySelector('[data-mine]'),dateRow=panel.querySelector('.list-filter-dates');
    const today=filters.today();search.elements.day.value=today;search.elements.month.value=today.slice(0,7);search.elements.year.value=today.slice(0,4);
    search.elements.rangeStart.value=today;search.elements.rangeEnd.value=today;
    function restoreTrackDefaults(){
    search.elements.owner.value='';teamId='';period='all';appliedQuery=filters.buildQuery();
    try{
      const saved=JSON.parse(root.localStorage?.getItem('bearpoint.defaults.tracks')||'null');
      if(saved&&typeof saved==='object'&&saved.enabled!==false){
        const next=filters.buildQuery({owner:saved.query,team_id:saved.team,period:saved.period,day:saved.day,month:saved.month,year:saved.year,start:saved.start,end:saved.end});
        search.elements.owner.value=next.owner;teamId=next.team_id;period=saved.period||'all';
        for(const [name,key] of [['day','day'],['month','month'],['year','year'],['rangeStart','start'],['rangeEnd','end']])if(typeof saved[key]==='string'&&saved[key])search.elements[name].value=saved[key];
        appliedQuery=next;
      }
    }catch(_){}
    }
    restoreTrackDefaults();
    function periodFields(){
      panel.querySelector('[data-range]').hidden=period!=='range';
      dateRow.hidden=!['day','month','year','range'].includes(period);
      for(const name of ['day','month','year','rangeStart','rangeEnd']){const inactive=period!==(name.startsWith('range')?'range':name);search.elements[name].hidden=inactive;search.elements[name].disabled=inactive;}
      search.elements.period.value=period;
    }
    periodFields();
    function myOwner(){
      const profile=root.BearAppSettings?.getProfile?.();
      if(profile?.owner)return String(profile.owner).trim();
      try{return String(root.localStorage?.getItem('bearpoint.lastRegisteredOwner')||'').trim();}catch(_){return '';}
    }
    function paintMine(){
      const owner=myOwner();mineButton.disabled=busy||!owner;
      mineButton.setAttribute('aria-pressed',String(!!owner&&search.elements.owner.value.trim()===owner));
      mineButton.title=owner?'내 담당자: '+owner:'담당자를 설정하거나 관측점을 등록해주세요.';
    }
    function paintTeams(items){
      const teams=new Map((items||[]).map(team=>[team.id,team]));
      for(const team of root.BearAppSettings?.store?.snapshot()?.items||[])teams.set(team.id,team);
      if(teamId&&!teams.has(teamId))teams.set(teamId,{id:teamId,name:teamSelect.selectedOptions[0]?.textContent||teamId});
      teamSelect.replaceChildren();
      for(const team of [{id:'',name:'전체 팀'},...teams.values()]){
        const option=document.createElement('option');option.value=team.id;option.textContent=team.name;teamSelect.append(option);
      }
      teamSelect.value=teamId;
    }
    const syncMessage=createNoticeChannel();
    const syncClient=root.BearGpsTrackSync.create({plugin});
    let syncing=false,lastSync=0;
    async function syncRecords(force=false,notify=false) {
      if(!native)return;
      if(notify&&root.navigator.onLine===false)root.__bpShowToast?.('기기에 저장했습니다. 인터넷 연결 후 서버 공유를 다시 시도합니다.');
      if(document.hidden || root.navigator.onLine===false || syncing || (!force && Date.now()-lastSync<30000))return;
      syncing=true;lastSync=Date.now();
      try {
        const result=await syncClient.sync();
        syncMessage.textContent=notify&&result.remaining>0?'기기에 저장했습니다. 서버 공유 상태는 다음 연결 시 다시 확인합니다.':root.BearGpsTrackSync.notice(result);
      } catch(error) {syncMessage.textContent=notify?'기기에 저장했습니다. 서버 공유를 완료하지 못해 나중에 다시 시도합니다.':error.message;}
      finally {syncing=false;place();}
    }
    root.addEventListener('online',()=>{
      void syncRecords(true);
      void refreshSharedHistory(true);
    });
    let active=null,displayed=null,busy=false,polling=false,historyOffset=0,historyVersion=0,viewVersion=0,initial=true;
    let recordingOperation=0;
    const source=new ol.source.Vector();
    const layer=new ol.layer.Vector({source});
    layer.setVisible(false);
    const index=map.getLayers().getArray().indexOf(insertBefore);
    if(index>=0)map.getLayers().insertAt(index,layer);else map.addLayer(layer);
    const km=value=>(Number(value||0)/1000).toFixed(2)+' km';
    const elapsed=track=>track.sharedOnly && track.paused_ms==null?'확인 불가':Math.max(0,Math.floor(((track.paused_at || track.ended_at || Date.now())-track.started_at-Number(track.paused_ms||0))/60000))+'분';
    const date=value=>new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',year:'2-digit',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
    function paintSummary(track) {
      if(!track){summary.textContent='목록에서 기록을 선택하면 지도에 이동 경로가 표시됩니다.';return;}
      const fields=[['시작',date(track.started_at)],['종료',track.ended_at?date(track.ended_at):'기록 중'],['시간',elapsed(track)],['거리',km(track.distance)]];
      summary.replaceChildren();
      for(const [label,value] of fields){const field=document.createElement('span');field.className='gps-track-summary-field';
        const name=document.createElement('span');name.className='gps-track-summary-label';name.textContent=label;
        const content=document.createElement('span');content.className='gps-track-summary-value';content.textContent=value;field.append(name,content);summary.appendChild(field);}
      if(track.status==='interrupted'||track.paused_at){const state=document.createElement('span');state.className='gps-track-summary-status';state.textContent=track.paused_at?'일시정지 중':'중단됨 · 재개하지 않으면 7일 후 기기에서 삭제';summary.appendChild(state);}
    }
    function place() {
      if(panel.hidden)return;
      const r=button.getBoundingClientRect();
      panel.style.left=Math.max(8,Math.min(r.left,innerWidth-panel.offsetWidth-8))+'px';
      panel.style.top=Math.max(8,Math.min(r.top-panel.offsetHeight-8,innerHeight-panel.offsetHeight-8))+'px';
    }
    function paint() {
      const currentTeam = root.BearTeamDisplay?.resolve(active) || active;
      button.classList.toggle('is-recording',!!active);
      button.textContent=active?'● 기록 중 · '+elapsed(active):'이동 기록';
      button.setAttribute('aria-expanded',String(!panel.hidden));
      start.hidden=!!active;stop.hidden=!active;
      pause.hidden=!active; pause.disabled=!native||busy; pause.textContent=active?.paused_at?'▶':'Ⅱ'; pause.title=active?.paused_at?'기록 재개':'일시정지'; pause.setAttribute('aria-label',pause.title);
      interruptedActions.hidden=!(native && displayed?.status==='interrupted' && !displayed?.sharedOnly);
      resumeInterrupted.disabled=busy||!!active; deleteInterrupted.disabled=busy;
      if(!native)start.title='이동 기록은 앱에서 시작할 수 있습니다.';
      start.disabled=!native||busy;stop.disabled=!native||busy;
      refreshButton.disabled=busy;summary.hidden=false;
      summary.dataset.state=active?'recording':displayed?'selected':'guide';
      teamSelect.disabled=busy;search.elements.period.disabled=busy;paintMine();paintFilterState();
      for(const name of ['day','month','year','rangeStart','rangeEnd'])search.elements[name].disabled=busy||search.elements[name].hidden;
      paintSummary(active || displayed);
      place();
    }
    let pendingHistoryRow=null;
    function revealHistoryRow(id) {
      pendingHistoryRow=id;
      const row=[...history.querySelectorAll('[data-track-id]')].find(row=>row.dataset.trackId===String(id));
      if(root.BearProgressiveList?.scrollRow(row,panel.querySelector('.gps-track-history-frame')))pendingHistoryRow=null;
    }
    if(typeof root.ResizeObserver==='function')new root.ResizeObserver(()=>{
      if(pendingHistoryRow!==null)revealHistoryRow(pendingHistoryRow);
    }).observe(panel.querySelector('.gps-track-history-frame'));
    function revealFeature(feature) {
      if(!displayed||!source.hasFeature(feature))return false;
      revealHistoryRow(displayed.id);
      return true;
    }
    function draw(track,fit) {
      displayed=track; source.clear();
      history.querySelectorAll('[data-track-id]').forEach(row=>row.classList.toggle('is-selected',row.dataset.trackId===String(track.id)));
      const points=(track.points||[]).map(point=>project(point.lat,point.lng));
      const team=root.BearAppSettings?.store.snapshot().items.find(item=>item.id===track.team_id);
      const teamColor=team?.color||track.team_color;
      const color=/^#[0-9a-f]{6}$/i.test(teamColor||'')?teamColor:'#2563EB';
      const segments=[];
      (track.points||[]).forEach((point,index)=>{
        if(!segments.length || point.segment_start === true || point.segment_start === 1) segments.push([]);
        segments[segments.length-1].push(points[index]);
      });
      for(let i=1;i<segments.length;i++){
        const previous=segments[i-1].at(-1),next=segments[i][0];
        if(!previous||!next||Math.hypot(next[0]-previous[0],next[1]-previous[1])<5)continue;
        const gap=new ol.Feature(new ol.geom.LineString([previous,next]));
        gap.setStyle(new ol.style.Style({stroke:new ol.style.Stroke({color:'#64748b',width:2,lineDash:[4,6]})}));source.addFeature(gap);
      }
      for(const segment of segments){
        if(segment.length<2)continue;
        const line=new ol.Feature(new ol.geom.LineString(segment));
        const styles=[new ol.style.Style({stroke:new ol.style.Stroke({color:'#ffffff',width:6})}),new ol.style.Style({stroke:new ol.style.Stroke({color,width:3})})];
        line.setStyle(styles);source.addFeature(line);
      }
      (points.length===1?[0]:[0,points.length-1]).forEach((index,i)=>{
        if(index<0 || !points.length)return;
        const point=new ol.Feature(new ol.geom.Point(points[index]));
        point.setStyle(new ol.style.Style({image:new ol.style.Circle({radius:6,fill:new ol.style.Fill({color:i?color:'#ffffff'}),stroke:new ol.style.Stroke({color:i?'#ffffff':color,width:2.5})}),
          text:new ol.style.Text({text:points.length===1?'기록 위치':i?(track.status==='recording'?'현재':'종료'):'시작',offsetY:i?17:-17,font:'700 11px sans-serif',fill:new ol.style.Fill({color:'#243c56'}),stroke:new ol.style.Stroke({color:'#ffffff',width:3})})}));source.addFeature(point);
      });
      if(fit&&points.length){
        root.BearMobileDock?.prepareDetail();
        revealHistoryRow(track.id);
        map.getView().fit(source.getExtent(),{padding:root.BearMobileDock?.getMapPadding()||[70,70,100,70],maxZoom:16,duration:450});
      }
      paint();
    }
    async function show(id,fit,sharedOnly=false) {
      const version=++viewVersion;
      let track=await (sharedOnly ? syncClient.sharedDetail(id) : plugin.detail({id}));
      if (track && sharedOnly) track.sharedOnly=true;
      if(Number(track?.local_archived)===1){
        try {track=await syncClient.sharedDetail(id);}
        catch(_){throw new Error('기기 사본이 정리된 공유 완료 경로입니다. 인터넷 연결 후 다시 조회해주세요.');}
      }
      if(version!==viewVersion)return;
      if(!track)throw new Error('기록을 찾을 수 없습니다.');
      draw(track,fit);
      if(track.error)message.textContent=track.error;
      else if(!track.point_count)message.textContent=active?.id===track.id?'GPS 수신 대기 중입니다. 정확한 위치를 받으면 자동으로 기록합니다.':'저장된 GPS 지점이 없습니다.';
    }
    let historyRows=[],historyScope='';
    async function loadHistory(reset=true, limit=30) {
      const version=++historyVersion;
      more.disabled=true;
      try {
        const result=await syncClient.list({...appliedQuery,offset:reset?0:historyOffset},limit);if(version!==historyVersion)return;
        if(reset){historyOffset=0;historyRows=[];}
        const rows=result.items||[];
        const byId=new Map(historyRows.map(track=>[String(track.id),track]));
        rows.forEach(track=>byId.set(String(track.id),track));
        historyRows=filters.sortHistory([...byId.values()]);
        const frame=panel.querySelector('.gps-track-history-frame');
        const nextScope=JSON.stringify(appliedQuery);
        const scrollTop=nextScope===historyScope?(frame?.scrollTop||0):0;
        history.replaceChildren();
        historyLoaded=true;count.textContent=Number(result.total||0)+'건';if(reset)paintTeams(result.teams);
        if(reset&&!rows.length){const empty=document.createElement('tr'),cell=document.createElement('td');cell.colSpan=6;cell.className='gps-history-empty';cell.textContent=appliedQuery.owner||appliedQuery.team_id||appliedQuery.from!=null?'검색 결과가 없습니다.':'저장된 기록이 없습니다.';empty.append(cell);history.append(empty);}
        historyRows.forEach(track=>{
          const teamInfo=root.BearTeamDisplay?.resolve(track)||track;
          const row=document.createElement('tr');row.dataset.trackId=String(track.id);
          row.classList.toggle('is-selected',String(displayed?.id)===String(track.id));
          function cell(text,className=''){
            const td=document.createElement('td');td.className=className;
            const span=document.createElement('span');span.textContent=text;span.title=text;td.append(span);row.append(td);return td;
          }
          const dateCell=document.createElement('td'),open=document.createElement('button');
          open.type='button';open.className='gps-history-open';open.setAttribute('aria-label',date(track.started_at)+' '+(track.owner||'미지정')+' 이동 경로 보기');
          const day=document.createElement('span');day.textContent=date(track.started_at);
          if(track.status==='recording'||track.status==='interrupted'){
            const state=document.createElement('i');state.className='gps-history-state '+(track.status==='recording'?'is-recording':'is-interrupted');state.title=track.status==='recording'?'기록 중':'중단된 기록';state.setAttribute('aria-label',state.title);day.prepend(state);
          }
          if(track.status==='interrupted'){const badge=document.createElement('small');badge.className='gps-history-interrupted-badge';badge.textContent='중단됨';day.append(badge);}
          open.append(day);open.title=date(track.started_at);dateCell.append(open);row.append(dateCell);
          cell(track.ended_at?date(track.ended_at):'기록 중','gps-history-date');
          cell(track.owner||'미지정');
          const team=cell(teamInfo.team_name||'미지정','gps-history-team');
          const dot=document.createElement('i');dot.setAttribute('aria-hidden','true');dot.style.background=/^#[0-9a-f]{6}$/i.test(teamInfo.team_color||'')?teamInfo.team_color:'#7e90a2';team.prepend(dot);
          cell(elapsed(track),'gps-history-number');cell((Number(track.distance||0)/1000).toFixed(2),'gps-history-number');
          row.addEventListener('click',()=>{onItemHaptic();row.classList.remove('is-flashing');void row.offsetWidth;row.classList.add('is-flashing');root.setTimeout(()=>row.classList.remove('is-flashing'),900);void action(async()=>{message.textContent='';await show(track.id,true,track.sharedOnly);});});history.append(row);
        });
        historyOffset+=rows.length;more.hidden=historyOffset>=Number(result.total||0);
        if(frame)frame.scrollTop=scrollTop;
        if(pendingHistoryRow!==null)revealHistoryRow(pendingHistoryRow);
        historyScope=nextScope;
      } finally {if(version===historyVersion){more.disabled=false;place();}}
    }
    let refreshingShared=false,lastSharedRefresh=0;
    async function refreshSharedHistory(force=false) {
      if(panel.hidden||!panel.getClientRects().length||document.hidden||root.navigator.onLine===false||refreshingShared||(!force&&Date.now()-lastSharedRefresh<15000))return;
      refreshingShared=true;lastSharedRefresh=Date.now();
      try {
        await syncClient.refreshShared();
        access.hidden=true;
        count.removeAttribute('title');
        if(!panel.hidden&&!busy)await loadHistory(true,Math.max(30,historyOffset));
        return true;
      } catch (error) {
        access.hidden=true;
        if(!native&&error.loginUrl){
          const target=new URL(error.loginUrl,root.location.href);
          if(target.origin===root.location.origin){login.href=target.href;access.hidden=false;}
        }
        if(!panel.hidden&&!busy) {
          await loadHistory(true,Math.max(30,historyOffset)).catch(()=>{});
          const empty=history.querySelector('.gps-history-empty');
          const reason=error?.message || '공유 이동 기록을 불러오지 못했습니다.';
          if(empty)empty.textContent=reason;
          count.title=reason;
        }
      } finally {refreshingShared=false;}
    }
    async function action(fn) {
      if(busy)return;busy=true;paint();
      try{await fn();}catch(error){message.textContent=root.BearStorageCleanup?.formatError(error)||error.message||String(error);}
      finally{busy=false;paint();}
    }
    async function poll() {
      if(polling||document.hidden||busy)return;polling=true;
      const operation=recordingOperation;
      try{
        const result=await plugin.status();if(busy||operation!==recordingOperation)return;const previous=active;active=result.active||null;
        if(result.error)message.textContent=result.error;
        if(active && (initial || displayed?.id===active.id || !displayed)) {
          if(displayed?.id!==active.id||displayed?.point_count!==active.point_count)await show(active.id,false);
          if(result.location_warning)message.textContent=result.location_warning;
          else if(!result.error)message.textContent=active.point_count?'':'GPS 수신 대기 중입니다. 정확한 위치를 받으면 자동으로 기록합니다.';
        } else if(previous&&!active){
          ++viewVersion;source.clear();displayed=null;
          const finished=await plugin.detail({id:previous.id});
          message.textContent=finished?.error || '이동 기록을 저장했습니다.';
          void syncRecords(true);
          if(historyLoaded)await loadHistory();
        }
      initial=false;paint();void syncRecords();void refreshSharedHistory();
      }catch(error){message.textContent=error.message||String(error);}
      finally{polling=false;}
    }
    async function startRecording(){
      if(!native)return;
      const identity=await root.BearAppSettings.requireIdentity();
      await root.BearAppSettings.store.load();
      const options=root.BearAppSettings.store.snapshot().tracking;
      active=await plugin.start({...identity,...options});displayed=null;++viewVersion;source.clear();
      initial=false;paint();
      root.__bpTriggerHapticImpact?.('LIGHT');
      message.textContent='이동 기록을 시작했습니다.'+(active.point_count?'':' GPS 수신을 기다리고 있습니다.');
      try{await show(active.id,false);await loadHistory();}catch(_){message.textContent='기록은 시작되었습니다. 목록은 새로고침으로 다시 확인해주세요.';}
    }
    async function stopRecording(save=true){
      if(!native)return;
      const activeId=active?.id;
      let result=await plugin.stop({save});
      if(!result.id&&activeId)result=await plugin.detail({id:activeId});
      if(result.status==='recording')throw new Error(result.save_error||'기록 종료를 완료하지 못했습니다. 다시 시도해주세요.');
      root.__bpTriggerHapticImpact?.('LIGHT');
      active=null;displayed=null;++viewVersion;source.clear();message.textContent=!save?'이동 기록을 저장하지 않고 종료했습니다.':result.status==='discarded'?(result.error||'GPS 위치가 수신되지 않아 기록을 저장하지 않았습니다.'):'이동 기록을 저장했습니다.';
      initial=false;paint();
      if(save)void syncRecords(true,result.status!=='discarded');
      try{await loadHistory();}catch(_){message.textContent='기록은 종료되었습니다. 목록은 새로고침으로 다시 확인해주세요.';}
    }
    async function setRecording(enabled){
      if(!native||busy)return;
      ++recordingOperation;
      try{await action(async()=>{
        // Read the recorder immediately before acting, including stops from the system notification.
        const state=await plugin.status();active=state.active||null;initial=false;paint();
        if(enabled===!!active)return;
        if(enabled)await startRecording();else {
          const id=active.id;
          const save=await root.__bpShowConfirmDialog({
            title:'이동 기록 종료',message:'이동 기록을 저장하고 종료하시겠습니까?',
            detail:'저장 없이 종료하면 이번 이동 기록은 복구할 수 없습니다.\nX나 뒤로가기를 누르면 기록을 계속합니다.',
            confirmText:'저장 후 종료',cancelText:'저장 없이 종료',distinguishDismiss:true,showClose:true,closeLabel:'닫고 기록 계속하기',blurInput:true
          });
          if(save!==true&&save!==false)return;
          const latest=await plugin.status();active=latest.active||null;
          if(active?.id!==id)return;
          paint();
          await stopRecording(save);
        }
      });}finally{paint();}
    }
    start.addEventListener('click',()=>void setRecording(true));
    stop.addEventListener('click',()=>void setRecording(false));
    pause.addEventListener('click',()=>void action(async()=>{
      const state=await plugin.status();active=state.active||null;if(!active)return;
      active=active.paused_at?await plugin.resume({id:active.id}):await plugin.pause();
      message.textContent=active.paused_at?'이동 기록을 일시정지했습니다.':'이동 기록을 재개했습니다.';paint();
    }));
    resumeInterrupted.addEventListener('click',()=>void action(async()=>{
      if(!displayed||displayed.status!=='interrupted')return;
      const state=await plugin.status();if(state.active)throw new Error('진행 중인 이동 기록을 먼저 종료해주세요.');
      active=await plugin.resume({id:displayed.id});initial=false;await show(active.id,false);await loadHistory();
    }));
    deleteInterrupted.addEventListener('click',()=>void action(async()=>{
      if(!displayed||displayed.status!=='interrupted')return;
      const accepted=await root.__bpShowConfirmDialog({title:'중단된 기록 삭제',message:'이 이동 기록을 삭제하시겠습니까?',confirmText:'삭제',cancelText:'취소'});
      if(accepted!==true)return;
      await plugin.deleteInterrupted({id:displayed.id});displayed=null;source.clear();await loadHistory();
    }));
    function close(){layer.setVisible(false);setFilterPanelOpen(false);panel.hidden=true;button.setAttribute('aria-expanded','false');if(root.BearMobileDock?.isMobile()&&root.BearMobileDock.getActive()==='tracking')root.BearMobileDock.collapse();}
    function open(){panel.hidden=false;layer.setVisible(true);displayed=null;pendingHistoryRow=null;++viewVersion;source.clear();root.BearMobileDock?.select('tracking',{activate:false});setFilterPanelOpen(false);paint();void refreshAndSync().then(()=>poll());}
    button.addEventListener('click',()=>{if(panel.hidden){open();(native?(active?stop:start):search.elements.owner).focus();}else close();});
    panel.querySelector('[data-close]').addEventListener('click',close);
    async function refreshAndSync() {
      await action(()=>loadHistory());
      const refreshed=await refreshSharedHistory(true);
      await syncRecords();
      if(refreshed&&!panel.hidden)await action(()=>loadHistory());
    }
    refreshButton.addEventListener('click',()=>void refreshAndSync());
    filterButton.addEventListener('click',()=>setFilterPanelOpen(filterPanel.hidden));
    async function applyFilters(close=false){
      const next=filters.buildQuery({owner:search.elements.owner.value,team_id:teamId,period,day:search.elements.day.value,month:search.elements.month.value,year:search.elements.year.value,start:search.elements.rangeStart.value,end:search.elements.rangeEnd.value});
      appliedQuery=next;message.textContent='';paintFilterState();
      await loadHistory();if(close)setFilterPanelOpen(false);
    }
    function filterInput(){
      paintMine();
      void applyFilters().catch(error=>{message.textContent=error.message||String(error);});
    }
    teamSelect.addEventListener('change',()=>{teamId=teamSelect.value;filterInput();});
    search.elements.period.addEventListener('change',()=>{period=search.elements.period.value;periodFields();filterInput();});
    search.elements.owner.addEventListener('input',filterInput);
    for(const name of ['day','month','year','rangeStart','rangeEnd'])search.elements[name].addEventListener('input',filterInput);
    search.addEventListener('submit',event=>{event.preventDefault();filterInput();search.elements.owner.blur?.();});
    mineButton.addEventListener('click',()=>{
      const owner=myOwner();if(!owner)return;
      search.elements.owner.value=search.elements.owner.value.trim()===owner?'':owner;filterInput();
    });
    root.addEventListener('bearpoint:profile-changed',paintMine);
    root.addEventListener('bearpoint:search-defaults-changed',()=>{
      restoreTrackDefaults();paintTeams();periodFields();paintMine();paintFilterState();
      if(historyLoaded)void loadHistory().catch(error=>{message.textContent=error.message||String(error);});
    });
    root.addEventListener('bearpoint:teams-changed',()=>{
      paintTeams();
      for(const row of history.querySelectorAll('[data-track-id]')) {
        const track=historyRows.find(item=>String(item.id)===row.dataset.trackId);
        const team=root.BearTeamDisplay?.resolve(track)||track;
        const cell=row.querySelector('.gps-history-team');
        if(!team||!cell)continue;
        const text=cell.querySelector('span'),dot=cell.querySelector('i');
        if(text){text.textContent=team.team_name||'미지정';text.title=text.textContent;}
        if(dot)dot.style.background=/^#[0-9a-f]{6}$/i.test(team.team_color||'')?team.team_color:'#7e90a2';
      }
      if(displayed)draw(displayed,false);else paint();
    });
    panel.querySelector('[data-reset]').addEventListener('click',()=>void action(async()=>{
      displayed=null;++viewVersion;source.clear();pendingHistoryRow=null;
      search.elements.owner.value='';teamId='';teamSelect.value='';period='all';appliedQuery=filters.buildQuery();
      periodFields();paintMine();message.textContent='';setFilterPanelOpen(false);await loadHistory();
    }));
    panel.querySelector('[data-apply-saved-filter]').addEventListener('click',()=>void action(async()=>{
      restoreTrackDefaults();paintTeams();periodFields();paintMine();message.textContent='';setFilterPanelOpen(false);await loadHistory();
    }));
    more.addEventListener('click',()=>void action(()=>loadHistory(false)));
    panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();close();button.focus();}});
    root.addEventListener('resize',place);root.addEventListener('pageshow',event=>{if(event.persisted){root.location.reload();return;}void poll();});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void poll();});
    const timer=setInterval(()=>void poll(),3000);root.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
    async function updateInterval(interval_seconds) {
      if(!native)return;
      if(busy)throw new Error('이동 기록 작업을 마친 후 다시 저장해주세요.');
      busy=true;paint();
      try {
        const result=await plugin.updateInterval({interval_seconds});
        active=result.active||null;
        if(active && displayed?.id===active.id)displayed={...displayed,interval_seconds:active.interval_seconds};
      } finally {busy=false;paint();}
    }
    root.BearStorageCleanup?.register('tracking',async cutoff=>{
      const result=await syncClient.cleanup(cutoff);
      if(!panel.hidden)await loadHistory(true,Math.max(30,historyOffset));
      return result;
    });
    void poll();return {open,close,panel,refreshPlacement:paint,isOpen:()=>!panel.hidden,updateInterval,revealFeature,setMapVisible:visible=>layer.setVisible(visible)};
  };
})(window);
