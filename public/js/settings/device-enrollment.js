(function(root){
  'use strict';
  const key='bearpoint.device-enrollment.v1';
  function endpoint(win){
    const raw=win.BEAR_RUNTIME_CONFIG?.realtimeApiBase||win.BEAR_API_BASE;
    const url=new URL(raw);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw new Error('기기 신청 서버 주소를 확인해주세요.');
    return url.toString().replace(/\/$/,'')+'/device-access/';
  }
  function create(win){
    const native=!!win.Capacitor?.isNativePlatform?.();
    const plugin=()=>win.Capacitor?.Plugins?.DeviceEnrollment||win.Capacitor?.registerPlugin?.('DeviceEnrollment');
    const read=()=>{try{return JSON.parse(win.localStorage.getItem(key)||'null');}catch(_){return null;}};
    async function send(action,ownerName,deviceName,teamId='',teamName=''){
      if(!native)throw new Error('기기 사용 신청은 Android 앱에서 할 수 있습니다.');
      ownerName=String(ownerName||'').trim();deviceName=String(deviceName||'').trim();
      if(!ownerName||!deviceName||ownerName.length>100||deviceName.length>200||/[\x00-\x1f\x7f]/.test(ownerName+deviceName))throw new Error('담당자와 기기명을 확인해주세요.');
      if((action==='apply'||action==='reapply')&&(!/^[a-zA-Z0-9_-]{1,100}$/.test(teamId)||!teamName||teamName.length>30||/[\x00-\x1f\x7f]/.test(teamName)))throw new Error('신청 팀을 선택해주세요.');
      const bridge=plugin();if(!bridge?.signedRequest)throw new Error('기기 신청을 지원하는 앱이 필요합니다.');
      const payload=await bridge.signedRequest({action,ownerName,deviceName,teamId,teamName});
      const url=endpoint(win)+action;
      let response;
      try { response=await win.fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)}); } catch(error) { const failure=new Error('\uc11c\ubc84\uc5d0 \uc5f0\uacb0\ud560 \uc218 \uc5c6\uc2b5\ub2c8\ub2e4. \uc778\ud130\ub137 \uc5f0\uacb0\uc744 \ud655\uc778\ud574\uc8fc\uc138\uc694.'); failure.network=true; throw failure; }
      const data=await response.json().catch(()=>({}));if(!response.ok||data.ok!==true)throw new Error(data.message||'신청 상태를 확인하지 못했습니다.');
      if(!['unregistered','pending','approved','rejected','disabled'].includes(data.status))throw new Error('서버 응답을 확인하지 못했습니다.');
      if(action==='reapply' && ['disabled','rejected'].includes(data.status))throw new Error('재신청이 접수되지 않았습니다. 기기 시간과 인터넷 연결을 확인하고 다시 시도해주세요.');
      const old=read();
      const record=data.status==='unregistered'?{ownerName,deviceName,teamId,teamName,status:data.status}
        :{ownerName:data.owner_name||old?.ownerName||ownerName,deviceName:data.device_name||old?.deviceName||deviceName,
          teamId:Object.hasOwn(data,'team_id')?(data.team_id||''):(old?.teamId||teamId),teamName:Object.hasOwn(data,'team_name')?(data.team_name||''):(old?.teamName||teamName),status:data.status};
      win.localStorage.setItem(key,JSON.stringify(record));
      return data.status;
    }
    return {native,read,send};
  }
  function formState(status,native,busy=false){
    const locked=status==='pending'||status==='approved';
    return {locked,fieldsDisabled:!native||busy||locked,applyDisabled:!native||busy||locked,checkDisabled:!native||busy,
      applyLabel:status==='pending'?'\uc2e0\uccad \uc811\uc218\ub428':status==='approved'?'\uc2b9\uc778 \uc644\ub8cc':(['disabled','rejected'].includes(status)?'\uae30\uae30 \uc0ac\uc6a9 \uc7ac\uc2e0\uccad':'\uc0ac\uc6a9 \uc2e0\uccad')};
  }
  function mount(panel,store,options={}){
    const client=create(root);
    panel.innerHTML=`<div class="app-settings-body app-settings-fields"><div class="storage-card device-enrollment-card">
      <h4>기기 사용 신청</h4><p class="app-settings-help">신청자와 신청 당시의 팀, 기기명을 입력해 관리자에게 사용을 신청합니다. 거부되거나 사용이 중지된 기기는 다시 신청할 수 있습니다.</p>
      <label class="app-settings-field">신청자<input data-owner maxlength="100" autocomplete="name" /></label>
      <label class="app-settings-field device-enrollment-field">신청 팀<select data-team><option value="">팀을 선택해주세요</option></select></label>
      <label class="app-settings-field device-enrollment-field">기기명<input data-device maxlength="200" placeholder="예: 현장 태블릿 1" /></label>
      <p class="device-enrollment-locked-note" data-locked-note hidden>\uc2e0\uccad\uc774 \uc811\uc218\ub418\uc5b4 \uc815\ubcf4\ub97c \ubcc0\uacbd\ud560 \uc218 \uc5c6\uc2b5\ub2c8\ub2e4. \uc815\ubcf4 \uc218\uc815\uc774 \ud544\uc694\ud558\uba74 \uad00\ub9ac\uc790\uc5d0\uac8c \ubb38\uc758\ud574\uc8fc\uc138\uc694.</p>
      <p class="app-settings-status" data-status role="status" aria-live="polite"></p>
      <button type="button" class="app-settings-refresh" data-apply>사용 신청</button>
      <button type="button" class="app-settings-refresh" data-check>승인 상태 다시 확인</button></div></div>`;
    const owner=panel.querySelector('[data-owner]'),device=panel.querySelector('[data-device]'),team=panel.querySelector('[data-team]'),status=panel.querySelector('[data-status]'),apply=panel.querySelector('[data-apply]'),check=panel.querySelector('[data-check]'),notice=panel.querySelector('[data-locked-note]');
    const saved=client.read();owner.value=saved?.ownerName||'';device.value=saved?.deviceName||'';
    function paintButtons(busy=false){
      const state=formState(client.read()?.status,client.native,busy);
      owner.disabled=device.disabled=team.disabled=state.fieldsDisabled;
      apply.disabled=state.applyDisabled;check.disabled=state.checkDisabled;apply.textContent=state.applyLabel;
      notice.hidden=!state.locked;
    }
    if(!client.native)status.textContent='기기 사용 신청은 Android 앱에서 할 수 있습니다.';
    paintButtons();
    const labels={unregistered:'아직 신청하지 않았습니다.',pending:'관리자 승인 대기 중입니다.',approved:'승인된 기기입니다.',rejected:'신청이 거부되었습니다. 신청자와 팀을 확인한 뒤 다시 신청할 수 있습니다.',disabled:'사용이 중지된 기기입니다. 신청자와 팀을 확인한 뒤 다시 신청할 수 있습니다.'};
    if(client.native && saved?.status) status.textContent=(root.navigator.onLine===false?'마지막 확인: ':'')+(labels[saved.status]||'');
    let initialized=false;
    async function updateTeams(){
      try{
        await store.load();const state=store.snapshot(),current=client.read(),selected=team.value||current?.teamId||(!initialized?state.profile?.team_id:'')||'';
        team.replaceChildren();const placeholder=root.document.createElement('option');placeholder.value='';placeholder.textContent='팀을 선택해주세요';team.append(placeholder);
        for(const item of state.items){const option=root.document.createElement('option');option.value=item.id;option.textContent=item.name;team.append(option);}
        if(selected && !state.items.some(item=>item.id===selected) && current?.teamId===selected && current.teamName){const option=root.document.createElement('option');option.value=selected;option.textContent=current.teamName;team.append(option);}
        team.value=selected;if(!team.value)team.value='';
        if(!initialized&&!owner.value)owner.value=state.profile?.owner||'';
        initialized=true;
      }catch(_){status.textContent='팀 목록을 불러오지 못했습니다. 설정을 다시 확인해주세요.';}
    }
    void updateTeams();root.addEventListener('bearpoint:teams-changed',()=>void updateTeams());
    async function run(action){
      paintButtons(true);status.textContent='서버에 확인하고 있습니다…';
      try{
        const previous=client.read();
        const selected=store.snapshot().items.find(item=>item.id===team.value);
        const requestAction=action==='apply'&&['disabled','rejected'].includes(previous?.status)?'reapply':action;
        status.textContent=labels[await (action==='status'&&previous?.ownerName&&previous?.deviceName
          ?client.send(action,previous.ownerName,previous.deviceName,previous.teamId||'',previous.teamName||'')
          :client.send(requestAction,owner.value,device.value,selected?.id||'',selected?.name||''))];
        const current=client.read();if(current?.status==='approved')options.onApproved?.();if(current && current.status!=='disabled'){owner.value=current.ownerName;device.value=current.deviceName;team.value=current.teamId||'';}
      }
      catch(error){const last=client.read()?.status;status.textContent=(last && labels[last]?'마지막 확인: '+labels[last]+' ':'')+(root.navigator.onLine===false?'인터넷 연결 후 다시 확인해주세요.':error.message||'다시 시도해주세요.');}
      finally{paintButtons();}
    }
    apply.addEventListener('click',()=>void run('apply'));check.addEventListener('click',()=>void run('status'));
  }
  root.BearDeviceEnrollment={create,mount};
  if(typeof module==='object'&&module.exports)module.exports={create,endpoint,formState};
})(typeof window==='object'?window:globalThis);
