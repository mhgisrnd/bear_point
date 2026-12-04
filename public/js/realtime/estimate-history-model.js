(function(root){
  'use strict';
  function timestamp(value,server){
    if(!value)return NaN;
    let text=String(value).trim();
    if(/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(text)&&!/(Z|[+-]\d\d:?\d\d)$/i.test(text))text=text.replace(' ','T')+(server?'+09:00':'Z');
    return new Date(text).getTime();
  }
  function normalize(rows,{server=false}={}){
    const items=new Map();
    for(const row of rows||[]){
      if(row.id==null||row.lat==null||row.lat===''||(row.lng??row.lon)==null||(row.lng??row.lon)==='')continue;
      const lat=Number(row.lat),lng=Number(row.lng??row.lon),time=timestamp(row.created_at||row.source_created_at||row.createdAt||row.uploaded_at,server);
      if(row.deleted||row._cacheDeleted||row.use_yn===false||!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180||!Number.isFinite(time))continue;
      const key=String(row.id);
      const options=typeof row.analysis_options==='object'?row.analysis_options:{};
      const method=row.estimation_method||options?.estimationMethod;
      items.set(key,{...row,id:key,lat,lng,time,iso:new Date(time).toISOString(),method:method==='single'?'single':method==='intersection'||Number(row.intersections_count)>0?'intersection':'unknown'});
    }
    return [...items.values()].sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id,undefined,{numeric:true}));
  }
  function filter(rows,period,filters){return rows.filter(row=>filters.matchesPeriod(row.iso,period));}
  function daysAgo(time,now=Date.now()){
    if(!Number.isFinite(time)||!Number.isFinite(now)||time>now)return '';
    const day=86400000, koreaOffset=9*60*60*1000;
    const days=Math.floor((now+koreaOffset)/day)-Math.floor((time+koreaOffset)/day);
    return days===0?'오늘':days===1?'어제':days+'일 전';
  }
  function quickRange(period,today){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(today))return null;
    const end=new Date(today+'T00:00:00Z');
    if(!Number.isFinite(end.getTime())||end.toISOString().slice(0,10)!==today)return null;
    const start=new Date(end);
    if(period==='week')start.setUTCDate(start.getUTCDate()-6);
    else {
      const months=period==='month'?1:period==='three-months'?3:period==='year'?12:0;
      if(!months)return null;
      const day=start.getUTCDate();start.setUTCDate(1);start.setUTCMonth(start.getUTCMonth()-months);
      const last=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
      start.setUTCDate(Math.min(day,last));
    }
    return {period:'range',start:start.toISOString().slice(0,10),end:today};
  }
  function groupPoints(points,resolution,distance=36){
    if(distance===0){
      const groups=new Map();
      points.forEach((point,index)=>{const key=point[0]+','+point[1];if(!groups.has(key))groups.set(key,{coordinate:point,indices:[]});groups.get(key).indices.push(index);});
      return [...groups.values()];
    }
    const size=Math.max(Number(resolution)||1,Number.EPSILON)*distance;
    const groups=[],buckets=new Map();
    for(let index=points.length-1;index>=0;index--){
      const point=points[index],x=Math.floor(point[0]/size),y=Math.floor(point[1]/size);
      let nearest=null,best=size;
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const group of buckets.get((x+dx)+','+(y+dy))||[]){
        const separation=Math.hypot(point[0]-group.coordinate[0],point[1]-group.coordinate[1]);
        if(separation<=best){best=separation;nearest=group;}
      }
      if(nearest)nearest.indices.push(index);
      else{
        const group={coordinate:point,indices:[index]};groups.push(group);
        const key=x+','+y;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(group);
      }
    }
    for(const group of groups)group.indices.sort((a,b)=>a-b);
    return groups;
  }
  const api={normalize,filter,timestamp,groupPoints,quickRange,daysAgo};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.BearEstimateHistoryModel=api;
})(typeof window!=='undefined'?window:globalThis);
