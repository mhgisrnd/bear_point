(function(root){
  'use strict';
  async function startupDecision(client, online){
    if(!client.native)return {allowed:true};
    const saved=client.read();
    if(!saved?.ownerName || !saved?.deviceName)return {allowed:false};
    if(online===false)return {allowed:saved.status==='approved',offline:true};
    try {
      const status=await client.send('status',saved.ownerName,saved.deviceName,saved.teamId||'',saved.teamName||'');
      return {allowed:status==='approved'};
    } catch(error) {
      return {allowed:!!error.network && saved.status==='approved',offline:!!error.network,error};
    }
  }
  async function start(win){
    const doc=win.document, template=doc.getElementById('app-startup-scripts');
    let started=false,gate=null;
    async function loadApp(){
      if(started)return;started=true;
      for(const source of template.content.querySelectorAll('script[src]')){
        await new Promise((resolve,reject)=>{
          const script=doc.createElement('script');script.src=source.getAttribute('src');
          script.onload=resolve;script.onerror=reject;doc.body.append(script);
        });
      }
      gate?.remove();
    }
    if(!win.Capacitor?.isNativePlatform?.()){await loadApp();return;}
    gate=doc.createElement('main');gate.className='device-access-gate';gate.innerHTML='<section class="device-access-card" aria-labelledby="device-access-title"><h1 id="device-access-title">기기 사용 승인</h1><p class="device-access-message" role="status" aria-live="polite">기기 승인 상태를 확인하고 있습니다…</p><div class="device-access-form" hidden></div></section>';
    doc.body.append(gate);
    const message=gate.querySelector('.device-access-message'),form=gate.querySelector('.device-access-form');
    const client=win.BearDeviceEnrollment.create(win);
    const result=await startupDecision(client,win.navigator.onLine);
    if(result.allowed){await loadApp();return;}
    message.textContent=result.error ? (result.error.message||'승인 상태를 확인하지 못했습니다.') : result.offline ? '인터넷에 연결한 뒤 기기 사용 신청과 승인을 확인해주세요.' : '앱을 사용하려면 기기 사용 신청과 관리자 승인이 필요합니다.';
    form.hidden=false;
    const store=win.BearAppSettingsStore.createStore(win);
    win.BearDeviceEnrollment.mount(form,store,{onApproved:()=>void loadApp()});
    if(win.navigator.onLine!==false)void store.refresh().then(()=>win.dispatchEvent(new Event('bearpoint:teams-changed'))).catch(()=>{});
  }
  if(typeof module==='object'&&module.exports)module.exports={startupDecision};
  if(root.document)void start(root);
})(typeof window==='object'?window:globalThis);
