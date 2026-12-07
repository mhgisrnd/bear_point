(function (root) {
  "use strict";
  root.createMobileMapDock = function ({ observations, gps, onBeforeOpen, expandBears, setSidebarCollapsed }) {
    const tablet = root.matchMedia('(min-width: 900px) and (orientation: landscape)');
    const obs = document.getElementById('obs-sheet'), bears = document.getElementById('panel'), track = gps.panel;
    const oldObs = document.getElementById('btn-obs-list'), oldGps = document.getElementById('btn-gps-tracking');
    const registration = document.getElementById('register-box');
    const dock = document.createElement('section'); dock.setAttribute('id','mobile-map-dock'); dock.hidden=true; dock.setAttribute('aria-label','지도 메뉴');
    const icon = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
    dock.innerHTML=`<div class="mobile-dock-sheet"><div class="mobile-dock-head"><button type="button" class="mobile-dock-fold" aria-controls="mobile-dock-content" aria-expanded="false"><span class="mobile-dock-grip" aria-hidden="true"></span><strong></strong><span class="mobile-dock-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 14 5-5 5 5"/></svg></span></button><div class="mobile-dock-actions"></div></div>
      <div class="mobile-dock-content" id="mobile-dock-content" hidden></div></div>
      <nav class="mobile-dock-nav" aria-label="지도 기능">
        <button type="button" data-menu="observations">${icon('<path d="m7 21 5-17 5 17M9 14h6M8 18h8M5 5a10 10 0 0 0 0 8m14-8a10 10 0 0 1 0 8M8 7a6 6 0 0 0 0 4m8-4a6 6 0 0 1 0 4"/>')}<span>관측점</span></button>
        <button type="button" data-menu="bears">${icon('<circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><path d="M4 12a8 8 0 0 1 16 0v2a8 8 0 0 1-16 0z"/><path d="M9 11h.01M15 11h.01m-5 4 2 2 2-2"/>')}<span>개체 추적</span></button>
        <button type="button" data-menu="tracking">${icon('<circle cx="5" cy="18" r="3"/><circle cx="19" cy="6" r="3"/><path d="M5 15v-3a4 4 0 0 1 4-4h6m4 1v3a4 4 0 0 1-4 4h-4"/>')}<span>이동 기록</span><i class="mobile-recording-dot" hidden aria-label="기록 중"></i></button>
      </nav>`;
    document.body.append(dock);
    // Move the existing trigger so its settings handlers, required marker and focus restoration stay intact.
    const settingsButton=document.getElementById('btn-app-settings');
    if(settingsButton){
      settingsButton.dataset.menu='settings';
      settingsButton.setAttribute('aria-controls','app-settings-panel-host');
      const label=document.createElement('span');label.textContent='설정';
      settingsButton.append(label);
      dock.querySelector('.mobile-dock-nav').append(settingsButton);
    }
    let settingsReturn=null;
    const content=dock.querySelector('.mobile-dock-content'),sheet=dock.querySelector('.mobile-dock-sheet'),fold=dock.querySelector('.mobile-dock-fold');
    const actions=dock.querySelector('.mobile-dock-actions'),title=fold.querySelector('strong');
    const settingsClose=document.createElement('button');
    settingsClose.className='mobile-dock-settings-close';settingsClose.setAttribute('type','button');
    settingsClose.setAttribute('aria-label','설정 닫기');settingsClose.innerHTML=icon('<path d="m6 6 12 12M18 6 6 18"/>');
    dock.querySelector('.mobile-dock-head').append(settingsClose);
    settingsClose.addEventListener('click',()=>{void root.BearAppSettings?.close();});
    const status=document.getElementById('status');
    let lastStatusText='';
    const nav=[...dock.querySelectorAll('[data-menu]')];
    const panels={observations:obs,bears,tracking:track};
    const names={observations:'관측점',bears:'개체 추적',tracking:'이동 기록',settings:'설정'};
    const obsActions=obs.querySelector('.obs-header-actions'),bearRefresh=document.getElementById('btn-bears-refresh');
    const trackActions=track.querySelector('.gps-track-header-actions');
    const homes=new Map();
    for(const element of [obs,bears,track,obsActions,bearRefresh,trackActions].filter(Boolean)) {
      const marker=document.createComment('mobile dock home');element.before(marker);homes.set(element,marker);
    }
    let active='bears',expanded=false,full=false,filtering=false,mobile=null,restoring=false,registrationWasOpen=false,restoreExpanded=false,restoreFull=false;
    let slideAnimation=null,slideCompanions=[];
    function stopSlide(){
      const animation=slideAnimation;slideAnimation=null;
      animation?.cancel();
      slideCompanions.forEach(item=>item.cancel());slideCompanions=[];
      dock.style.removeProperty('height');dock.style.removeProperty('max-height');
      dock.classList.remove('is-sliding');content.removeAttribute('inert');content.hidden=!expanded;
    }
    function captureHeight(){
      const height=dock.getBoundingClientRect().height;
      stopSlide();return height;
    }
    function slideFrom(height){
      if(mobile===null||typeof dock.animate!=='function'||dock.classList.contains('is-dragging')||root.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      const target=dock.getBoundingClientRect().height;
      if(Math.abs(target-height)<1)return;
      content.hidden=false;dock.classList.add('is-sliding');
      if(!expanded)content.setAttribute('inert','');
      let animation;
      if(mobile && typeof sheet.animate==='function'){
        const maxHeight=Math.max(height,target);
        dock.style.setProperty('height',maxHeight+'px');dock.style.setProperty('max-height',maxHeight+'px');
        const travel=Math.abs(target-height);
        document.body.style.setProperty('--mobile-dock-height',Math.ceil(target)+'px');
        for(const element of [document.querySelector('.map-right-controls'),document.querySelector('.map-legend-disclosure')]){
          if(typeof element?.animate==='function'){
            const companion=element.animate([
              {transform:`translateY(${target-height}px)`},{transform:'translateY(0px)'}
            ],{duration:260,easing:'cubic-bezier(.22,.8,.25,1)'});
            companion.finished.catch(()=>{});slideCompanions.push(companion);
          }
        }
        animation=sheet.animate([
          {transform: `translateY(${target>height?travel:0}px)`},
          {transform: `translateY(${target>height?0:travel}px)`}
        ],{duration:260,easing:'cubic-bezier(.22,.8,.25,1)'});
      }else{
        animation=dock.animate([
          {height:height+'px',maxHeight:height+'px'},
          {height:target+'px',maxHeight:target+'px'}
        ],{duration:260,easing:'cubic-bezier(.22,.8,.25,1)'});
      }
      slideAnimation=animation;
      const finish=()=>{
        if(slideAnimation!==animation)return;
        slideAnimation=null;slideCompanions=[];dock.style.removeProperty('height');dock.style.removeProperty('max-height');dock.classList.remove('is-sliding');content.removeAttribute('inert');content.hidden=!expanded;measure();
      };
      animation.finished.then(finish,finish);
    }
    function restore(element){const marker=homes.get(element);marker.parentNode.insertBefore(element,marker.nextSibling);}
    function measure(){
      if(!mobile)return;
      if(slideAnimation)return;
      const visibleHeight=drag?.moved&&!drag.tablet&&Number.isFinite(drag.visibleHeight)?drag.visibleHeight:dock.getBoundingClientRect().height;
      document.body.style.setProperty('--mobile-dock-height',Math.ceil(visibleHeight)+'px');
      const controls=document.querySelector('.map-right-controls');
      if(controls)document.body.style.setProperty('--mobile-controls-height',Math.ceil(controls.getBoundingClientRect().height)+'px');
    }
    let showObservationsOnSave=false;
    function paint(){
      if(mobile===null)return;
      const sidebarHidden=!mobile&&document.body.classList.contains('bp-sidebar-collapsed');
      if(active!=='settings'&&(sidebarHidden||document.body.classList.contains('analysis-mobile-active')))dock.setAttribute('inert','');else dock.removeAttribute('inert');
      dock.dataset.menu=active;dock.classList.toggle('is-expanded',expanded);content.hidden=!expanded&&!slideAnimation;
      dock.classList.toggle('is-full',expanded&&full);
      dock.classList.toggle('is-filtering',expanded&&active==='tracking'&&filtering);
      observations.setMapVisible(registrationWasOpen||(active==='observations'&&(!tablet.matches||!document.body.classList.contains('bp-sidebar-collapsed'))));
      gps.setMapVisible?.(active==='tracking'&&!registrationWasOpen);
      fold.disabled=active==='settings';
      fold.setAttribute('aria-expanded',String(expanded));fold.setAttribute('aria-label',names[active]+(expanded?' 접기':' 펼치기'));
      title.textContent=names[active];
      if(active==='observations'&&!expanded)title.textContent+=' '+(document.getElementById('obs-list-count').textContent||'');
      if(active==='tracking'&&oldGps.classList.contains('is-recording'))title.textContent=oldGps.textContent;
      nav.forEach(button=>{
        const selected=expanded&&button.dataset.menu===active;button.classList.toggle('is-active',selected);
        if(selected)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
      });
      for(const [name,element]of Object.entries(panels))element.classList.toggle('mobile-dock-inactive',name!==active);
      restore(obsActions);restore(bearRefresh);
      if(trackActions)restore(trackActions);
      if(active==='observations')actions.append(obsActions);
      if(active==='bears')actions.append(bearRefresh);
      if(active==='tracking'&&trackActions)actions.append(trackActions);
      const recording=oldGps.classList.contains('is-recording');
      dock.querySelector('.mobile-recording-dot').hidden=!recording;
      dock.querySelector('[data-menu="tracking"]').setAttribute('aria-label',recording?'이동 기록 · 기록 중':'이동 기록');
      paintStatus();
      root.requestAnimationFrame(measure);
    }
    function paintStatus(force=false){
      const text=String(status?.textContent||'').trim();
      if(!force&&text===lastStatusText)return;
      lastStatusText=text;
      if(text&&text!=='반달가슴곰 위치추적분석')root.__bpShowToast?.(text);
    }
    function select(name,{activate=true,open=true}={}){
      if(mobile===null||!panels[name])return;
      if(registration&&!registration.classList.contains('hidden'))return;
      const previousHeight=captureHeight();
      const previousMenu=active;
      if(active!==name||!expanded)full=false;
      if(active!==name)filtering=false;
      active=name;expanded=open;
      dock.classList.remove('is-detail');
      if(!mobile)setSidebarCollapsed?.(false);
      onBeforeOpen?.({previousMenu,menu:name});
      if(name!=='tracking')gps.close();
      if(activate){
        if(name==='observations'){
          if(observations.getCurrentTab()==='list')observations.showPanel();else observations.openList();
        }else if(name==='tracking')gps.open();
        else expandBears();
      }
      paint();
      slideFrom(previousHeight);
    }
    function collapse(){
      if(active==='settings'&&expanded){void root.BearAppSettings?.close();return true;}
      if(mobile===null||!expanded)return false;
      const previousHeight=captureHeight();
      expanded=false;paint();slideFrom(previousHeight);return true;
    }
    nav.forEach(button=>button.addEventListener('click',async()=>{
      if(button.dataset.menu==='settings')return;
      if(active==='settings'){
        const accepted=await root.BearAppSettings?.close();
        if(accepted===false)return;
      }
      if(active===button.dataset.menu&&expanded){collapse();return;}
      select(button.dataset.menu);
    }));
    let drag=null,suppressClickUntil=0;
    fold.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' ')suppressClickUntil=0;});
    fold.addEventListener('click',event=>{
      if(Date.now()<suppressClickUntil){event.preventDefault();return;}
      if(active==='settings')return;
      if(expanded)collapse();else select(active);
    });
    fold.addEventListener('pointerdown',event=>{
      if(mobile===null||active==='settings'||registrationWasOpen||event.isPrimary===false||(event.button!=null&&event.button!==0))return;
      drag={id:event.pointerId,touch:event.pointerType==='touch',tablet:!mobile,y:event.clientY,initial:expanded,full:expanded&&full,height:expanded?content.getBoundingClientRect().height:0,dockHeight:dock.getBoundingClientRect().height,moved:false,delta:0};
      fold.setPointerCapture?.(event.pointerId);
    });
    fold.addEventListener('pointermove',event=>{
      if(!drag||event.pointerId!==drag.id)return;
      const delta=drag.y-event.clientY;
      if(!drag.moved&&Math.abs(delta)<(drag.touch?14:8))return;
      if(drag.tablet){
        if((!drag.initial&&delta<0)||(drag.initial&&delta>0))return;
        if(!drag.moved)stopSlide();
        drag.moved=true;drag.delta=delta;dock.classList.add('is-tablet-dragging');
        dock.style.setProperty('--dock-tablet-drag-height',Math.max(drag.initial?0:drag.dockHeight,Math.min(root.innerHeight,drag.dockHeight+delta))+'px');
        content.hidden=false;
        if(event.cancelable)event.preventDefault();return;
      }
      if(!drag.initial&&delta<0)return;
      if(!drag.moved){stopSlide();drag.moved=true;if(delta>0){dock.classList.remove('is-detail');onBeforeOpen?.();}if(!expanded){select(active);stopSlide();}drag.baseHeight=Math.max(drag.dockHeight-drag.height,dock.getBoundingClientRect().height-content.getBoundingClientRect().height);dock.classList.add('is-dragging');}
      drag.delta=delta;
      const max=Math.max(60,root.innerHeight-140);
      const height=Math.max(0,Math.min(max,drag.height+delta));
      drag.visibleHeight=Math.max(0,drag.baseHeight+height);
      dock.style.setProperty('--dock-drag-fixed-height',max+'px');
      dock.style.setProperty('--dock-drag-content-height',height+'px');
      content.hidden=false;
      if(event.cancelable)event.preventDefault();
      measure();
    });
    function finishDrag(event,cancel=false){
      if(!drag||(event&&event.pointerId!==drag.id))return;
      const previous=drag;drag=null;
      if(previous.tablet){
        const previousHeight=dock.getBoundingClientRect().height;
        dock.classList.remove('is-tablet-dragging');dock.style.removeProperty('--dock-tablet-drag-height');
        if(previous.moved){
          suppressClickUntil=Date.now()+400;
          if(!cancel&&previous.delta< -24&&expanded)collapse();
          else if(!cancel&&previous.delta>24&&!expanded)select(active);
          else paint();
          stopSlide();slideFrom(previousHeight);
        }else if(previous.touch&&!cancel){
          suppressClickUntil=Date.now()+400;
          if(expanded)collapse();else select(active);
        }
        if(fold.hasPointerCapture?.(previous.id))fold.releasePointerCapture(previous.id);
        return;
      }
      const previousHeight=previous.moved&&Number.isFinite(previous.visibleHeight)?previous.visibleHeight:dock.getBoundingClientRect().height;
      dock.classList.remove('is-dragging');dock.style.removeProperty('--dock-drag-content-height');dock.style.removeProperty('--dock-drag-fixed-height');
      if(previous.moved){
        const half=Math.max(60,Math.min(root.innerHeight*.36,340)-48);
        if(cancel){expanded=previous.initial;full=previous.full;}
        else if(previous.delta>24){expanded=true;full=previous.full||previous.initial||previous.height+previous.delta>half+60;}
        else if(previous.delta< -24){
          expanded=previous.full&&previous.height+previous.delta>half*.5;full=false;
        }else{expanded=previous.initial;full=previous.full;}
        suppressClickUntil=Date.now()+400;paint();slideFrom(previousHeight);
      }else if(previous.touch&&!cancel){
        suppressClickUntil=Date.now()+400;
        if(expanded)collapse();else select(active);
      }
      if(fold.hasPointerCapture?.(previous.id))fold.releasePointerCapture(previous.id);
    }
    fold.addEventListener('pointerup',event=>finishDrag(event));
    fold.addEventListener('pointercancel',event=>finishDrag(event,true));
    fold.addEventListener('lostpointercapture',event=>finishDrag(event,true));
    root.addEventListener('blur',()=>finishDrag(null,true));
    for(const [element,name]of [[oldObs,'observations'],[oldGps,'tracking']])element.addEventListener('click',event=>{
      if(mobile===null)return;event.preventDefault();event.stopImmediatePropagation();
      if(active===name&&expanded)collapse();else select(name);
    },true);
    dock.addEventListener('keydown',event=>{
      if(event.key==='Enter'&&!event.isComposing&&event.keyCode!==229&&event.target?.matches?.('input.list-search-input')){
        event.target.blur?.();
      }
      if(event.key==='Escape'&&collapse()){event.preventDefault();event.stopPropagation();fold.focus();}
    });
    function layout(){
      const next=!tablet.matches;if(next===mobile)return;
      finishDrag(null,true);
      stopSlide();
      restoring=true;mobile=next;
      document.body.classList.add('bp-map-dock');document.body.classList.toggle('bp-mobile-dock',mobile);document.body.classList.toggle('bp-tablet-dock',!mobile);dock.hidden=false;
      content.append(obs,bears,track);obs.classList.remove('obs-sheet--peek');
      for(const property of ['left','right','top','width'])obs.style.removeProperty(property);
      if(!mobile){expanded=true;full=false;document.body.style.removeProperty('--mobile-dock-height');document.body.style.removeProperty('--mobile-controls-height');}
      if(active==='settings')full=!!mobile;
      paint();
      restoring=false;
      root.dispatchEvent?.(new Event('bearpoint:mobile-dock-layout'));
    }
    const recordObserver=new MutationObserver(()=>{if(mobile!==null&&!restoring)paint();});
    recordObserver.observe(oldGps,{attributes:true,attributeFilter:['class'],childList:true,subtree:true});
    const countObserver=new MutationObserver(()=>{if(mobile&&active==='observations'&&!expanded)paint();});
    countObserver.observe(document.getElementById('obs-list-count'),{childList:true,subtree:true,characterData:true});
    const statusObserver=new MutationObserver(()=>{if(mobile!==null)paintStatus(true);});
    if(status)statusObserver.observe(status,{childList:true,subtree:true,characterData:true});
    const registrationObserver=new MutationObserver(()=>{
      const open=!registration.classList.contains('hidden');
      const previous=registrationWasOpen;registrationWasOpen=open;
      if(open&&!previous){restoreExpanded=expanded;restoreFull=full;collapse();dock.classList.add('is-registering');paint();void observations.prepareRegistrationMap?.();}
      else if(!open&&previous){
        dock.classList.remove('is-registering');expanded=restoreExpanded;full=restoreFull;
        if(showObservationsOnSave){showObservationsOnSave=false;select('observations',{activate:false});}else paint();
      }
    });registrationObserver.observe(registration,{attributes:true,attributeFilter:['class']});
    const size=new ResizeObserver(measure);size.observe(dock);
    const controls=document.querySelector('.map-right-controls');if(controls)size.observe(controls);
    const sidebarObserver=new MutationObserver(()=>{if(!mobile&&!restoring)paint();});sidebarObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
    tablet.addEventListener('change',layout);root.addEventListener('resize',()=>{finishDrag(null,true);stopSlide();measure();});
    root.BearMobileDock={select,collapse,isMobile:()=>!!mobile,isDocked:()=>true,getActive:()=>active,handleBack:collapse,
      attachSettings(panel){panels.settings=panel;content.append(panel);paint();},
      openSettings(panel){
        if(active==='settings')return;
        settingsReturn={active,expanded,full,filtering,detail:dock.classList.contains('is-detail'),sidebarCollapsed:document.body.classList.contains('bp-sidebar-collapsed')};
        stopSlide();onBeforeOpen?.({previousMenu:active,menu:'settings'});
        active='settings';expanded=true;full=!!mobile;filtering=false;
        if(!mobile)setSidebarCollapsed?.(false);
        dock.classList.remove('is-detail');panel.hidden=false;paint();measure();
      },
      closeSettings(){
        if(active!=='settings')return;
        const previous=settingsReturn||{active:'bears',expanded:false,full:false,filtering:false};
        active=previous.active;expanded=false;full=false;filtering=previous.filtering;
        dock.classList.toggle('is-detail',!!previous.detail);
        if(!mobile)setSidebarCollapsed?.(!!previous.sidebarCollapsed);
        settingsReturn=null;paint();measure();
      },
      prepareDetail(){
        stopSlide();
        const focused=document.activeElement;
        if(focused?.matches?.('input.list-search-input'))focused.blur?.();
        full=false;filtering=false;
        if(mobile)expanded=true;
        dock.classList.add('is-detail');paint();measure();
      },
      getMapPadding(){
        const bounds=dock.getBoundingClientRect();
        if(!mobile)return !expanded||document.body.classList.contains('bp-sidebar-collapsed')?[70,70,30,30]:[70,70,30,bounds.right+18];
        return [70,70,Math.max(30,root.innerHeight-bounds.top+18),18];
      },
      showObservationsAfterSave(){
        if(registrationWasOpen||(registration&&!registration.classList.contains('hidden')))showObservationsOnSave=true;
        else select('observations',{activate:false});
      },
      setFiltersOpen(value){if(active!=='tracking')return;filtering=!!value;paint();}};
    layout();return root.BearMobileDock;
  };
})(window);
