(function(root){
  'use strict';
  function create(win,layers){
    const failed=new Set();
    const onlineLayers=Object.values(layers).filter(Boolean);
    for(const layer of onlineLayers){
      const source=layer.getSource();
      source.on('tileloaderror',()=>failed.add(source));
    }
    function retryLayer(layer){
      if(!layer || win.navigator.onLine===false)return;
      const source=layer.getSource();
      if(!failed.has(source))return;
      failed.delete(source);
      source.refresh();
    }
    function retryFailed(){for(const layer of onlineLayers)retryLayer(layer);}
    win.addEventListener('online',()=>{
      retryFailed();
      // Mobile connections may report online before data service is ready.
      win.setTimeout(retryFailed,1500);
      win.setTimeout(retryFailed,5000);
    });
    return {retryLayer};
  }
  root.BearTileRecovery={create};
  if(typeof module==='object'&&module.exports)module.exports={create};
})(typeof window==='object'?window:globalThis);
