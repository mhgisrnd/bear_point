(function(root){
  'use strict';
  const DAY=86400000,RETENTION=7*DAY,key='bearpoint.storage-cleanup.v3';
  const handlers=new Map();let pending,lastAttempt=0;
  const cutoff=()=>Date.now()-RETENTION;
  function older(value,before=cutoff()){
    if(value==null||value==='')return false;
    const text=String(value);
    const date=typeof value==='number'?value:Date.parse(/Z$|[+-]\d\d:\d\d$/.test(text)?text:text.replace(' ','T')+'Z');
    return Number.isFinite(date)&&date>0&&date<before;
  }
  const formatError=error=>/SQLITE_FULL|database or disk is full|disk full|ENOSPC|QuotaExceeded|quota.*exceed/i.test(String(error?.message||error))
    ?'기기 저장 공간이 부족합니다. 설정의 저장 공간에서 정리하거나 기기의 여유 공간을 확보한 뒤 다시 시도해주세요.'
    :String(error?.message||error);
  function read(){try{return JSON.parse(root.localStorage.getItem(key)||'null');}catch(_){return null;}}
  function run({manual=false}={}){
    if(pending)return pending;
    if(handlers.size<3)return Promise.resolve({deferred:true});
    if(root.navigator.onLine===false)return manual?Promise.reject(new Error('인터넷 연결 후 정리할 수 있습니다. 서버 보관 여부를 먼저 확인합니다.')):Promise.resolve({deferred:true});
    if(!manual&&(Date.now()-lastAttempt<DAY||Date.now()-Number(read()?.completedAt||0)<DAY))return Promise.resolve({deferred:true});
    lastAttempt=Date.now();
    pending=(async()=>{
      const result={completedAt:Date.now(),tracks:0,points:0,observations:0,estimates:0,cache:0},errors=[];
      for(const [name,handler]of handlers){
        try{const counts=await handler(cutoff());for(const field of ['tracks','points','observations','estimates','cache'])result[field]+=Number(counts?.[field]||0);if(counts?.warning)errors.push(name+': '+counts.warning);}
        catch(error){errors.push(name+': '+formatError(error));}
      }
      if(errors.length)result.warning='확인하지 못한 자료는 보존했습니다. '+errors.join(' / ');
      else root.localStorage.setItem(key,JSON.stringify(result));
      root.dispatchEvent?.(new Event('bearpoint:storage-cleaned'));
      return result;
    })().finally(()=>{pending=null;});
    return pending;
  }
  function register(name,handler){handlers.set(name,handler);}
  const exportName=name=>typeof name==='string' && /^bear_estimate(?:s_all|_history)?_[^/\\]+\.(?:txt|xlsx)$/i.test(name) && !name.includes('..');
  function exportFilesystem(){
    const fs=root.Capacitor?.Plugins?.Filesystem;
    if(!root.Capacitor?.isNativePlatform?.()||!fs?.readdir||!fs?.deleteFile)throw new Error('저장 파일 관리는 Android 앱에서 사용할 수 있습니다.');
    return fs;
  }
  async function listExports(){
    const fs=exportFilesystem();let result;
    try{result=await fs.readdir({path:'BearMap',directory:'DOCUMENTS'});}
    catch(error){if(/does not exist|not found|no such file/i.test(String(error?.message||error)))return [];throw error;}
    return (result.files||[]).filter(file=>typeof file==='object' && file.type==='file' && exportName(file.name))
      .map(file=>({name:file.name,size:Number(file.size)||0,mtime:Number(file.mtime)||0}))
      .sort((a,b)=>b.mtime-a.mtime||a.name.localeCompare(b.name));
  }
  async function deleteExports(names){
    const fs=exportFilesystem(),available=new Set((await listExports()).map(file=>file.name)),selected=[...new Set(names)];let deleted=0;
    if(selected.some(name=>!exportName(name)||!available.has(name)))throw new Error('선택한 파일이 변경되었거나 삭제할 수 없습니다. 목록을 새로 확인해주세요.');
    for(const name of selected){
      try{await fs.deleteFile({path:'BearMap/'+name,directory:'DOCUMENTS'});deleted++;}
      catch(error){throw new Error(`${deleted}개 삭제 후 오류가 발생했습니다. ${formatError(error)}`);}
    }
    return deleted;
  }
  function mount(section){
    section.innerHTML=`<div class="app-settings-body app-settings-fields storage-settings">
      <section class="storage-card" aria-labelledby="storage-shared-title">
      <h4 id="storage-shared-title">공유 자료 정리</h4>
      <p class="app-settings-help">공유한 관측점·개체 추적·이동 기록은 7일 후 서버 보관을 확인하고 기기 사본을 정리합니다.</p>
      <p class="app-settings-help">미공유, 전송 실패, 충돌, 수정 백업 및 진행 중인 기록은 보관합니다.</p>
      <p class="app-settings-help">중단된 이동 기록은 공유되지 않았더라도 재개하지 않고 7일이 지나면 기기에서 자동 삭제됩니다. 삭제된 기록은 복구할 수 없습니다.</p>
      <p class="app-settings-help">서버 원본은 유지됩니다. 정리된 자료는 인터넷 연결 후 조회할 수 있습니다.</p>
      <p data-storage-info class="app-settings-help"></p>
      <p data-storage-result class="app-settings-status" role="status" aria-live="polite"></p>
      <button type="button" class="app-settings-refresh" data-storage-clean>지금 정리</button>
      </section>
      <section class="storage-card" aria-labelledby="storage-exports-title">
      <h4 id="storage-exports-title">저장된 파일 정리</h4>
      <p class="app-settings-help">추적 위치를 다운로드하거나 공유할 때 기기에 저장된 TXT·엑셀 파일을 확인하고 선택해 삭제할 수 있습니다.</p>
      <p class="app-settings-help">이 폴더에 저장된 파일만 표시합니다. 공유용 임시 파일과 다른 앱에 저장된 파일은 포함되지 않습니다.</p>
      <p class="storage-file-location">저장 위치: Documents/BearMap</p>
      <div data-exports-controls>
      <p data-exports-total class="storage-export-total" aria-live="polite"></p>
      <button type="button" class="app-settings-refresh" data-exports-refresh>저장 파일 확인</button>
      <div data-exports-list class="storage-export-list"></div>
      <button type="button" class="app-settings-refresh" data-exports-delete disabled>선택한 파일 삭제</button>
      </div>
      <p data-exports-status class="app-settings-status" role="status" aria-live="polite"></p>
      </section>
    </div>`;
    const button=section.querySelector('[data-storage-clean]'),message=section.querySelector('[data-storage-result]');
    const exportList=section.querySelector('[data-exports-list]'),exportStatus=section.querySelector('[data-exports-status]');
    const exportTotal=section.querySelector('[data-exports-total]');
    const exportRefresh=section.querySelector('[data-exports-refresh]'),exportDelete=section.querySelector('[data-exports-delete]');
    if(!root.Capacitor?.isNativePlatform?.()){
      section.querySelector('[data-exports-controls]').hidden=true;
      exportStatus.textContent='저장 파일 관리는 Android 앱에서 이용할 수 있습니다.';
      exportStatus.classList.add('storage-platform-note');
    }
    let files=[];
    async function refreshExports(){
      exportRefresh.disabled=true;exportDelete.disabled=true;exportList.replaceChildren();exportTotal.textContent='';exportStatus.textContent='저장 파일을 확인하고 있습니다…';
      try{
        files=await listExports();
        for(const file of files){
          const label=root.document.createElement('label'),box=root.document.createElement('input'),text=root.document.createElement('span');
          box.type='checkbox';box.value=file.name;box.addEventListener('change',()=>{exportDelete.disabled=!exportList.querySelector('input:checked');});
          text.textContent=`${file.name} · ${(file.size/1024).toFixed(1)} KB`;
          label.append(box,text);exportList.append(label);
        }
        const bytes=files.reduce((sum,file)=>sum+file.size,0);
        exportTotal.textContent=`총 ${files.length}개 · ${bytes>=1048576?(bytes/1048576).toFixed(2)+' MB':(bytes/1024).toFixed(1)+' KB'}`;
        exportStatus.textContent=files.length?'':'저장된 파일이 없습니다.';
      }catch(error){files=[];exportStatus.textContent=formatError(error);}
      finally{exportRefresh.disabled=false;}
    }
    exportRefresh.addEventListener('click',()=>void refreshExports());
    exportDelete.addEventListener('click',async()=>{
      const selected=Array.from(exportList.querySelectorAll('input:checked'),box=>box.value);if(!selected.length)return;
      const options={title:'저장 파일 삭제',message:`선택한 ${selected.length}개 파일을 기기에서 삭제하시겠습니까? 삭제한 파일은 복구할 수 없습니다.`,confirmText:'삭제',cancelText:'취소'};
      const accepted=typeof root.__bpShowConfirmDialog==='function'?await root.__bpShowConfirmDialog(options):root.confirm(options.message);
      if(!accepted)return;
      exportDelete.disabled=true;exportRefresh.disabled=true;
      let result;
      try{result=`${await deleteExports(selected)}개 파일을 삭제했습니다.`;}catch(error){result=formatError(error);}
      await refreshExports();exportStatus.textContent=result;
    });
    const describe=result=>`이동 경로 ${result.tracks}건(좌표 ${result.points}개), 중복 추적 ${result.estimates}건, 삭제 자료·캐시 ${result.observations+result.cache}건 정리`;
    async function refresh(){
      const last=read();if(last&&!pending)message.textContent='최근 정리: '+new Date(last.completedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' · '+describe(last);
      const plugin=root.Capacitor?.Plugins?.GpsTracking;
      if(typeof plugin?.storageInfo==='function')try{
        const info=await plugin.storageInfo();
        section.querySelector('[data-storage-info]').textContent=`기기 여유 공간 ${(Number(info.availableBytes)/1048576).toFixed(0)} MB · 이동 기록 DB ${(Number(info.databaseBytes)/1048576).toFixed(1)} MB`;
      }catch(_){/* Cleanup remains available if capacity inspection is unsupported. */}
    }
    button.addEventListener('click',async()=>{
      button.disabled=true;message.textContent='서버 보관 여부를 확인하고 있습니다…';
      try{const result=await run({manual:true});message.textContent=result.deferred?'자료가 준비된 후 다시 시도해주세요.':describe(result)+(result.warning?' · '+result.warning:'');}
      catch(error){message.textContent=formatError(error);}
      finally{button.disabled=false;void refreshCapacity();}
    });
    async function refreshCapacity(){const text=message.textContent;await refresh();message.textContent=text;}
    root.addEventListener('bearpoint:storage-cleaned',()=>void refreshCapacity());
    section.addEventListener('storage-refresh',()=>{void refresh();if(root.Capacitor?.isNativePlatform?.())void refreshExports();});
    void refresh();
  }
  root.BearStorageCleanup={register,run,older,cutoff,formatError,mount,listExports,deleteExports};
  const auto=()=>{if(!root.document.hidden&&root.Capacitor?.isNativePlatform?.())void run().catch(()=>{});};
  root.addEventListener('online',auto);root.document.addEventListener('visibilitychange',auto);
  root.setTimeout(auto,15000);
  // Daily check while the app stays open; no background task or GPS start is required.
  const timer=root.setInterval(auto,60*60*1000);root.addEventListener('pagehide',()=>root.clearInterval(timer),{once:true});
})(window);
