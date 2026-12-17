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
  async function installGateBackHandler(win, showHint){
    const app=win.Capacitor?.Plugins?.App;
    if(!app?.addListener || !app?.exitApp)return null;
    let lastBack=0;
    return app.addListener('backButton',()=>{
      const now=Date.now();
      if(lastBack && now-lastBack<=2000){lastBack=0;void app.exitApp();return;}
      lastBack=now;showHint();
    });
  }
  async function checkUpdateBeforeApproval(updates){
    try {
      await updates?.prepareStartup?.();
      await updates?.waitForStartupOffer?.();
    } catch (_) {
      // 업데이트 서버나 기능이 준비되지 않아도 기기 승인 절차는 계속한다.
    }
  }
  async function start(win){
    const doc=win.document, template=doc.getElementById('app-startup-scripts');
    let started=false,gate=null,backListener=null,hint=null,hintTimer=null;
    async function loadApp(){
      if(started)return;started=true;
      if(backListener){await backListener.remove();backListener=null;}
      for(const source of template.content.querySelectorAll('script[src]')){
        await new Promise((resolve,reject)=>{
          const script=doc.createElement('script');script.src=source.getAttribute('src');
          script.onload=resolve;script.onerror=reject;doc.body.append(script);
        });
      }
      gate?.remove();
      hint?.remove();
      win.clearTimeout(hintTimer);
    }
    if(!win.Capacitor?.isNativePlatform?.()){await loadApp();return;}
    gate=doc.createElement('main');gate.className='device-access-gate';gate.innerHTML='<section class="device-access-card" aria-labelledby="device-access-title"><h1 id="device-access-title">기기 사용 승인</h1><p class="device-access-message" role="status" aria-live="polite">업데이트를 확인하고 있습니다…</p><div class="device-access-form" hidden></div></section>';
    doc.body.append(gate);
    const message=gate.querySelector('.device-access-message'),form=gate.querySelector('.device-access-form');
    await checkUpdateBeforeApproval(win.BearAppUpdates);
    message.textContent='기기 승인 상태를 확인하고 있습니다…';
    backListener=await installGateBackHandler(win,()=>{
      if(!hint){hint=doc.createElement('div');hint.className='app-toast';hint.setAttribute('role','status');hint.setAttribute('aria-live','polite');doc.body.append(hint);}
      hint.textContent='\ud55c\ubc88 \ub354 \ub4a4\ub85c\uac00\uba74 \uc571\uc774 \uaebc\uc838\uc694.';
      hint.style.opacity='1';hint.style.transform='translate(-50%, 0)';
      win.clearTimeout(hintTimer);
      hintTimer=win.setTimeout(()=>{hint.style.opacity='0';hint.style.transform='translate(-50%, 14px)';},2000);
    });
    const client=win.BearDeviceEnrollment.create(win);
    const result=await startupDecision(client,win.navigator.onLine);
    if(result.allowed){await loadApp();return;}
    message.textContent=result.error ? (result.error.message||'승인 상태를 확인하지 못했습니다.') : result.offline ? '인터넷에 연결한 뒤 기기 사용 신청과 승인을 확인해주세요.' : '앱을 사용하려면 기기 사용 신청과 관리자 승인이 필요합니다.';
    form.hidden=false;
    const store=win.BearAppSettingsStore.createStore(win);
    win.BearDeviceEnrollment.mount(form,store,{onApproved:()=>void loadApp()});
    if(win.navigator.onLine!==false)void store.refresh().then(()=>win.dispatchEvent(new Event('bearpoint:teams-changed'))).catch(()=>{});
  }
  if(typeof module==='object'&&module.exports)module.exports={start,startupDecision,installGateBackHandler,checkUpdateBeforeApproval};
  if(root.document)void start(root);
})(typeof window==='object'?window:globalThis);
