'use strict';
// The close event arrives late. When another dialog has already opened by then, it must not be stopped.
function abortOnClose(part, stop) {
  dialog.addEventListener('close', function closed() {
    if (dialog.open && part.isConnected) return;
    dialog.removeEventListener('close', closed);
    stop();
  });
}
const shotRuns = new Map(), shotErrors = new WeakMap();
const stoppedNote = 'Đã dừng. Chỉnh lại nội dung rồi bấm Viết tiếp.';
// The run keeps its place on screen until the AI process has really ended.
function stopRun(run) {
  if(!run || run.stopped)return;
  run.stopped=true;
  run.phase='Đang dừng…';
  document.querySelectorAll('.stopRun').forEach(b=>b.disabled=true);
  flowHeader();
}
const sameBrief = (a,b) => !!a && !!b && [...Object.keys(pitchFields),'source','time','brief','priority','openingStyle'].every(k=>(a[k]||'')===(b[k]||''));
function linkPitches(film) {
  for (const p of film.pitches || []) p.pitchId ??= crypto.randomUUID();
  for (const h of film.hooks) {
    if (!h.brief || h.brief.pitchId) continue;
    const matches = (film.pitches || []).filter(p=>sameBrief(h.brief,p));
    if(matches.length===1) h.brief.pitchId=matches[0].pitchId;
  }
}
const pitchesForHook = h => h?.brief?.pitchId && state.film.pitches?.find(p=>p.pitchId===h.brief.pitchId);
const linkedScripts = p => state.film.hooks.flatMap((h,i)=> h.brief?.pitchId===p.pitchId ? [i]:[]);
function pitchBadge(p) {
  if(shotRuns.has(p))return 'Đang viết kịch bản…';
  if(shotErrors.get(p)===stoppedNote)return 'Đã dừng · Viết tiếp';
  if(shotErrors.has(p))return 'Chưa hoàn tất · Thử lại';
  const ids=linkedScripts(p);
  if(!ids.length)return 'Chỉnh ý tưởng';
  return ids.some(i=>sameBrief(state.film.hooks[i].brief,p)) ? ids.length+' kịch bản · Xem và sửa' : 'Đã sửa · Cần viết lại';
}
function scriptLinks(h) {
  const p=pitchesForHook(h);
  return (p ? btn('Sửa ý tưởng '+num(state.film.pitches.indexOf(p)),'pitch:'+state.film.pitches.indexOf(p),'pencil','mini editAction')+
      (sameBrief(h.brief,p)?'':btn('Viết lại theo ý tưởng mới','rewriteIdea:'+state.film.pitches.indexOf(p),'refresh-cw','mini editAction','Ý tưởng đã đổi sau khi viết kịch bản này')) :
      h.brief ? btn('Khôi phục ý tưởng','recoverPitch','undo-2','mini') : '')+
    btn('Xóa kịch bản','removeHook','trash-2','mini removeBranch','Chuyển kịch bản, ảnh và video đi cùng vào thùng rác');
}
// A page reload drops the in-memory run, while the server may still finish it.
function markInterrupted() {
  for (const film of new Set([state.film, ...(state.projects || [])]))
    for (const p of film?.pitches || []) {
      if (!p.writing) continue;
      delete p.writing;
      shotErrors.set(p, 'Trang đã tải lại khi đang viết. Bấm Thử viết lại để tiếp tục.');
    }
}
function pitchActions(p) {
  const run=shotRuns.get(p);
  if(run)return '<div class="shotRun" role="status"><span class="taskSpin"></span><div><b>Đang viết kịch bản</b><small class="shotPhase"></small></div>'+'<div class="row">'+taskClock(run.start)+btn('Dừng','stopShots','square','mini stopRun','Dừng để sửa ý tưởng rồi viết tiếp')+'</div><div class="loadingLine"></div><small class="shotHint">Có thể mất vài phút. Anh cứ sang ý tưởng khác, kết quả tự lưu vào phim này.</small></div>';
  const error=shotErrors.get(p), ids=linkedScripts(p);
  const ready=error ? -1 : ids.findLast(i=>sameBrief(p,state.film.hooks[i].brief)) ?? -1;
  const rewrite=btn(error===stoppedNote?'Viết tiếp':error?'Thử viết lại':ids.length?'Viết lại kịch bản':'Viết kịch bản · '+beatTarget(state.film).seconds+'s','expandPitch',ids.length||error?'refresh-cw':'arrow-right',ready>=0?'':'primary',ids.length?'Tạo thêm một kịch bản mới, giữ nguyên bản cũ':'');
  return (error?'<p role="alert" class="gold">'+esc(error)+'</p>':'')+quotaNote('idea')+
    '<div class="bar"><div class="row">'+(ids.length ? ids.map(i=>btn('Hook '+num(i),'viewScript:'+i,'clapperboard','mini '+(sameBrief(p,state.film.hooks[i].brief)?'enabled':'ghost'),'Xem '+state.film.hooks[i].title)).join('') : '<small>Tự lưu · '+esc(ideaWriter().writer)+'</small>')+
    '</div><div class="row">'+rewrite+(ready>=0?btn('Mở kịch bản','viewScript:'+ready,'arrow-right','primary'):'')+'</div></div>';
}
function updateShotStatus(p) {
  if(!$('.pitchEdit') || state.film?.pitches?.[state.film.pitchIndex||0]!==p)return;
  const r=shotRuns.get(p);
  $('.pitchEdit').setAttribute('aria-busy',String(!!r));
  document.querySelectorAll('[data-pitch],[data-act=deletePitch],[data-act=copyPitch]').forEach(el=>el.disabled=!!r);
  const panel=$('.shotRun');
  if(!panel || !r)return;
  panel.querySelector('.shotPhase').textContent=r.phase;
  panel.querySelector('.stopRun').disabled=!!r.stopped;
}
function targetStatus(p) {
  if(!$('.pitchEdit'))return;
  const index=state.film.pitches.indexOf(p);
  const label=$('.pitchList [data-act="pitch:'+index+'"] em');
  if(label)label.textContent=pitchBadge(p);
  if(index!==state.film.pitchIndex)return;
  $('.pitchSubmit').innerHTML=pitchActions(p);
  paintQuotaNotes();
  updateShotStatus(p);
  refresh();
}
function openScript(i) {
  keep();
  state.h=i;
  state.a=state.focusShot=0;
  state.film.showPitches=false;
  render();
  toTop();
}
async function expandPitch() {
  const film=state.film, current=film.pitches[film.pitchIndex||0];
  if(!current || shotRuns.has(current) || !$('[data-act=expandPitch]'))return;
  const missing=Object.keys(pitchFields).find(k=>!current[k]?.trim());
  if(missing) {
    shotErrors.set(current,'Cần điền '+pitchFields[missing].toLowerCase()+'.');
    targetStatus(current);
    $('[data-pitch="'+missing+'"]').focus();
    return;
  }
  if(film.hooks.length>=100)return toast('Đã đủ 100 kịch bản trong dự án.');
  keep();
  const {writer,effort}=ideaWriter(), p=structuredClone(current), story=sel('story'), goal={...beatTarget(film)};
  const run={film,start:Date.now(),phase:'Đang đối chiếu '+p.source};
  const packet={writer,effort,count:1,task:'expand',seconds:goal.seconds,beats:goal.beats,priority:p.priority||state.priority,
    openingStyle:p.openingStyle||film.openingStyle,focus:p.source,
    note:'$drama-hook-director '+(p.brief||''),clips:[{name:p.source}],
    subs:[...ideaContext(story,film.rows||[],p.source,[]).filter(s=>s.text),
      {name:'Ý tưởng ĐÃ DUYỆT',text:JSON.stringify(p,(k,v)=>k==='pitchId'?undefined:v)}]};
  shotErrors.delete(current);
  shotRuns.set(current,run);
  current.writing=true;
  save();
  targetStatus(current);
  flowHeader();
  let h;
  try {
    const frames=await castingFrames(film,p.source,p.time,p.cast);
    if(run.stopped)throw Error('stopped');
    run.phase=writer+' · '+frames.length+' ảnh mẫu · Đang soạn phân cảnh';
    updateShotStatus(current);
    const data=await analyzePacket({...packet,frames},run);
    if(!validIdea(data,[],film.rows?.length?p.source:null,film.rows,goal.beats))throw Error('format');
    run.phase='Đã nhận '+goal.beats+' beat · Đang ghép ref nhân vật';
    updateShotStatus(current);
    const next={...data.hooks[0],writer,effort,brief:p,seconds:goal.seconds,storyVersion:story.n};
    await attachCasting(next,data.casting,frames,film);
    if(run.stopped)throw Error('stopped');
    if(!next.poster && film===result)await rememberPosters({hooks:[next]}).catch(()=>{});
    h=next;
  } catch(e) {
    shotErrors.set(current,analysisError(e.message));
  } finally {
    shotRuns.delete(current);
    delete current.writing;
    flowHeader();
    readUsage();
  }
  if(!h){
    save();
    targetStatus(current);
    toast(run.stopped?'Đã dừng viết · '+p.title:p.title+' · '+shotErrors.get(current));
    return;
  }
  const active=state.film===film, onBoard=active && step===2 && (film.showPitches || !film.hooks.length);
  const jump=onBoard && !dialog.open && film.pitches[film.pitchIndex||0]===current;
  const group=active?state:state.groups?.[film.id];
  const first=!film.hooks.length;
  const index=film.hooks.push(h)-1;
  if(group){
    group.count=film.hooks.length;
    if(!group.group.includes(index))group.group.push(index);
  }
  if(jump){
    state.h=index;
    state.a=state.focusShot=0;
    film.showPitches=false;
    render();
    toTop();
  }else{
    // The first completed hook changes the underlying editor from story to script.
    if(first)film.showPitches=true;
    if(onBoard){
      if(first)draft=structuredClone(sel('script'));
      const tabs=$('.deskTabs');
      if(tabs){
        let tab=tabs.querySelector('[data-act=scriptTab]');
        if(!tab)tabs.insertAdjacentHTML('beforeend',btn('Kịch bản · '+film.hooks.length,'scriptTab','clapperboard','ghost'));
        else tab.innerHTML=ico('clapperboard')+'Kịch bản · '+film.hooks.length;
      }
      targetStatus(current);
      refresh();
    }else if(active && step===2)render(false);
    save();
  }
  toast('Đã viết kịch bản · Hook '+num(index)+' · '+p.title);
}

// Keep the version numbers referenced by downstream assets stable. A removed
// version leaves the working gallery, but stays available in History.
function archiveVersion(n, restore) {
  const d=set(), v=d.items[n-1];
  if (!v) return;
  if(restore) {
    d.removed=(d.removed||[]).filter(x=>x!==n);
  } else {
    const fallback=d.items.findLast(x=>x.n!==n && !d.removed?.includes(x.n));
    if(!fallback)return toast('Cần giữ một bản làm việc.');
    if(d.pos===n-1) {
      if(dirty())return toast('Lưu thay đổi trước khi xóa bản đang chọn.');
      d.pos=fallback.n-1;
      delete d.pending;
      if(step===3)syncLinked();
    }
    (d.removed??=[]).push(n);
  }
  dialog.close();
  render();
  toast(restore?'Đã khôi phục V'+n:'Đã gỡ V'+n+' · Khôi phục trong Lịch sử');
}

// Hooks have positional indices throughout the media pipeline. Move their
// complete working sets together, including older renders and review notes.
function moveHookData(from,to,archive) {
  const prefix=state.film.id+':';
  for(const name of ['sets','reviews']){
    const store=state[name]??={};
    if(from==null){
      for(const [suffix,value] of Object.entries(archive[name])) store[prefix+to+'_'+suffix]=value;
      continue;
    }
    const base=prefix+from+'_';
    for(const key of Object.keys(store)){
      if(!key.startsWith(base))continue;
      const suffix=key.slice(base.length);
      if(to==null)archive[name][suffix]=store[key];
      else store[prefix+to+'_'+suffix]=store[key];
      delete store[key];
    }
  }
}
function changeHook(restore) {
  const film=state.film;
  if(state.jobs.some(busy))return toast('Chờ hàng đợi hoàn tất trước khi thay đổi danh sách.');
  keep();
  if(restore){
    const item=film.trash.pop();
    const n=film.hooks.push(item.hook)-1;
    moveHookData(null,n,item);
    state.jobs.push(...item.jobs.map(j=>({...j,h:n})));
    state.group.push(n);
    state.h=n;
  }else{
    const n=state.h;
    const item={hook:film.hooks[n],sets:{},reviews:{},jobs:state.jobs.filter(j=>j.h===n)};
    moveHookData(n,null,item);
    (film.trash??=[]).push(item);
    for(let i=n+1;i<film.hooks.length;i++)moveHookData(i,i-1);
    film.hooks.splice(n,1);
    const shift=i=>i>n?i-1:i;
    state.jobs=state.jobs.filter(j=>j.h!==n).map(j=>({...j,h:shift(j.h)}));
    state.group=state.group.filter(i=>i!==n).map(shift);
    state.h=Math.max(0,Math.min(n,film.hooks.length-1));
  }
  for(const key of views.keys())if(key.startsWith(film.id+':'))views.delete(key);
  state.count=film.hooks.length;
  state.a=state.focusShot=0;
  film.showPitches=!state.count;
  dialog.close();
  render();
}
function restorePitch(film,p) {
  const item=film.removedPitches?.find(x=>x.pitch===p);
  if(!item)return;
  film.removedPitches=film.removedPitches.filter(x=>x!==item);
  const index=Math.min(item.index,film.pitches.length);
  film.pitches.splice(index,0,p);
  if(state.film===film && step===2){
    film.pitchIndex=index;
    film.showPitches=true;
    render(false);
  }else save();
  toast('Đã khôi phục ý tưởng');
}
function branchAction(a,i) {
  const film=state.film;
  if(['archiveVersion','restoreVersion'].includes(a)&&step<5){
    archiveVersion(i,a==='restoreVersion');
    return true;
  }
  if(step!==2 || !film)return false;
  const index=film.pitchIndex||0, p=film.pitches?.[index];
  if(a==='viewScript' && film.hooks[i])openScript(i);
  else if(a==='rewriteIdea' && film.pitches?.[i]){
    openPitch(film.pitches[i]);
    if(film.showPitches && film.pitchIndex===i)expandPitch();
  }
  else if(a==='deletePitch' && p && !shotRuns.has(p)){
    film.pitches.splice(index,1);
    film.removedPitches=[...(film.removedPitches||[]),{pitch:p,index}].slice(-30);
    film.pitchIndex=Math.max(0,Math.min(index,film.pitches.length-1));
    render(false);
    toast('Đã xóa "'+shortText(p.title,40)+'"','Hoàn tác',()=>restorePitch(film,p));
  }else if(a==='restorePitch' && film.removedPitches?.length){
    restorePitch(film,film.removedPitches.at(-1).pitch);
  }else if(a==='recoverPitch' && idea().brief){
    const recovered=structuredClone(idea().brief);
    recovered.pitchId??=crypto.randomUUID();
    idea().brief.pitchId=recovered.pitchId;
    film.pitchIndex=(film.pitches??=[]).push(recovered)-1;
    film.showPitches=true;
    render(false);
  }else if(a==='removeHook'){
    modal('Xóa kịch bản?', '<div class="stack"><b>'+esc(draft.title)+'</b><p>Ảnh và video đi cùng sẽ được chuyển vào thùng rác. Có thể khôi phục cả bộ.</p><div class="row">'+btn('Hủy','close')+btn('Xóa kịch bản','confirmHook','trash-2','removeBranch')+'</div></div>');
  }else if(a==='confirmHook' && dialog.open && dialog.querySelector('[data-act=confirmHook]'))changeHook(false);
  else if(a==='restoreHook' && film.trash?.length)changeHook(true);
  else return false;
  return true;
}
