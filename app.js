
(() => {
  const root=document.getElementById('serial-mul-lab');
  const $=id=>root.querySelector('#sm-'+id);
  const bin=v=>Number(v).toString(2).padStart(8,'0');
  const grouped=v=>bin(v).slice(0,4)+' '+bin(v).slice(4);
  const hex=(v,width=2)=>'0x'+Number(v).toString(16).toUpperCase().padStart(width,'0');
  let x=38,y=55,mode='principle',index=0,frames=[],rounds=[],timer=null,dirty=false;
  const ui={example:$('example'),mode:$('mode'),next:$('next'),prev:$('prev'),play:$('play'),reset:$('reset'),timeline:$('timeline'),speed:$('speed'),form:$('input-form'),x:$('x-input'),y:$('y-input')};
  function model(){
    let A=0,Q=y,r1=0,r2=y;
    const list=[];rounds=[];
    let current={A,Q,CF:0,dra:0,drb:y,r0:x,r1,r2,round:0,left:8,phase:'装入初值',step:'',kind:'init',detail:`A 清零，B 装入 ${hex(x)}（${x}₁₀），Q 装入 ${hex(y)}（${y}₁₀）；计数器设为 8。`,calcLabel:'固定被乘数 B',calc:`${grouped(x)}₂ = ${hex(x)} = ${x}₁₀`,mapping:'DRA=A，DRB=Q'};
    const push=patch=>{current={...current,...patch};list.push({...current});};
    push({});
    for(const state of SerialMultiply.multiply(x,y).rounds){
      const {round:r,oldA,oldQ,q0,total,C,S,nextA,nextQ}=state;
      const addText=q0?`${oldA} + ${x} = ${total}；CF=${C}，A=${grouped(S)}。`:`Q₀=0：这一轮不加，A 保持 ${oldA}，本轮 CF 取 0。`;
      const calc=q0?`${grouped(oldA)} + ${grouped(x)} = ${C} | ${grouped(S)}`:`${grouped(oldA)} + 0000 0000 = 0 | ${grouped(oldA)}`;
      const base={round:r,left:9-r,oldA,oldQ,q0,S,C,nextA,nextQ};
      if(mode==='principle'){
        push({...base,phase:'判断乘数最低位 Q₀（教材 Qn）',step:'judge',kind:'judge',detail:`正在检查原乘数的第 ${r-1} 位：Q₀=${q0}，${q0?'这一轮要把 B 加到 A。':'这一轮跳过加法。'}`,calcLabel:'本轮判断',calc:`${grouped(Q)} AND 0000 0001 = 0000 000${q0}`});
        push({A:S,CF:C,phase:q0?'累加 A + B':'跳过加法',step:'add',kind:'add',detail:addText,calcLabel:q0?'8 位加法 + 1 位进位':'本轮不加',calc});
        push({A:nextA,Q:nextQ,CF:0,phase:'CF、A、Q 联合右移一位',step:'shift',kind:'shift',detail:`CF=${C} 进入 A₇；旧 A₀=${S&1} 进入 Q₇；旧 Q₀=${q0} 移出。`,calcLabel:'移位前 → 移位后',calc:`${C}|${bin(S)}|${bin(oldQ)} → 0|${bin(nextA)}|${bin(nextQ)}`});
        push({left:8-r,phase:'计数器减 1',step:'count',kind:'count',detail:`已完成第 ${r} 轮，还剩 ${8-r} 轮。`,calcLabel:'这一轮右移后的 A | Q',calc:`${grouped(nextA)} | ${grouped(nextQ)}`});
      }else{
        r1=A;r2=Q;
        push({...base,r1,r2,phase:'先保存 A、Q',step:'judge',kind:'backup',detail:'REG_1 备份 DRA 的部分积，REG_2 备份 DRB 的乘数。',calcLabel:'备份数据',calc:`REG_1 ← ${grouped(A)}；REG_2 ← ${grouped(Q)}`,mapping:'DRA=A，DRB=Q'});
        push({dra:1,phase:'DRA 放入掩码 1',step:'judge',kind:'mask',detail:'DRA 临时装入 00000001，与 DRB 做按位与，只检查乘数最低位。',calcLabel:'Q AND 1（只判断，不覆盖乘数）',calc:`${grouped(Q)} AND 0000 0001 = 0000 000${q0}`,mapping:'DRA=掩码 1，DRB=Q'});
        if(q0){
          push({dra:oldA,drb:x,phase:'恢复部分积，借用 DRB 放 X',step:'add',kind:'operands',detail:'DRA 从 REG_1 恢复 A；DRB 从 REG_0 取被乘数 X，原 Q 已保存在 REG_2。',calcLabel:'准备加法',calc:`DRA=${grouped(oldA)}；DRB=${grouped(x)}`,mapping:'DRA=A，DRB=X'});
          push({dra:S,A:S,CF:C,phase:'ALU 做加法，结果装回 DRA',step:'add',kind:'add',detail:addText,calcLabel:'74LS181：A + X',calc,mapping:'DRA=新部分积，DRB=X'});
          push({drb:oldQ,phase:'把乘数恢复到 DRB',step:'add',kind:'restore',detail:'DRB 从 REG_2 取回 Q；保留本轮加法进位，准备联合右移。',calcLabel:'恢复移位通路',calc:`DRA=${grouped(S)}；DRB=${grouped(oldQ)}；CF=${C}`,mapping:'DRA=A，DRB=Q'});
        }else{
          push({dra:oldA,drb:oldQ,A:oldA,CF:0,phase:'恢复部分积，跳过加法',step:'add',kind:'restore',detail:'DRA 从 REG_1 恢复 A，DRB 保留 Q；送入 DRA 最高位的进位应为 0。',calcLabel:'本轮不加',calc:`A=${grouped(oldA)}；Q=${grouped(oldQ)}；CF=0`,mapping:'DRA=A，DRB=Q'});
        }
        push({drb:nextQ,phase:'① 先给 DRB_CLK 上升沿',step:'shift',kind:'shiftB',detail:`DRB 先右移：接住尚未移位的 DRA 最低位 ${S&1}，旧 Q₀=${q0} 移出。`,calcLabel:'DRB 已移位，DRA 仍保持旧值',calc:`DRB：${grouped(oldQ)} → ${grouped(nextQ)}；DRA₀=${S&1}`,mapping:'DRA 尚未移位；DRB 已右移'});
        push({dra:nextA,A:nextA,Q:nextQ,CF:0,phase:'② 再给 DRA_CLK 上升沿',step:'shift',kind:'shiftA',detail:`DRA 再右移：把本轮进位 ${C} 接到最高位，联合右移完成。`,calcLabel:'DRA 已移位',calc:`DRA：${grouped(S)} → ${grouped(nextA)}；CF=${C} → DRA₇`,mapping:'DRA=A，DRB=Q'});
        push({left:8-r,phase:'这一轮完成，计数器减 1',step:'count',kind:'count',detail:`已完成 ${r} 轮，剩余 ${8-r} 轮；下一轮重新备份、检查 Q₀。`,calcLabel:'这一轮右移后的 DRA | DRB',calc:`${grouped(nextA)} | ${grouped(nextQ)}`,mapping:'DRA=A，DRB=Q'});
      }
      rounds.push({round:r,q0,C,S,A:nextA,Q:nextQ});
      A=nextA;Q=nextQ;
    }
    push({phase:'8 轮完成，读取 16 位乘积',step:'',kind:'done',left:0,done:true,detail:`A 和 Q 拼起来：${grouped(A)} ${grouped(Q)}₂ = ${hex(x*y,4)} = ${x*y}₁₀。`,calcLabel:'结果校验（下式为十进制）',calc:`${A} × 256 + ${Q} = ${x*y}`,mapping:'DRA=高 8 位，DRB=低 8 位'});
    return list;
  }
  function fillBank(id,value,focused){
    const host=$(id);host.replaceChildren();
    const bits=id==='cf'?[String(value)]:bin(value).split('');
    bits.forEach((bit,i)=>{const e=document.createElement('span');e.className='sm-bit'+(focused.includes(i)?' focus':'');e.textContent=bit;e.dataset.bit=id==='cf'?'0':String(7-i);e.setAttribute('aria-label',`${id.toUpperCase()}${id==='cf'?'':7-i}：${bit}`);host.append(e);});
  }
  function bankBoxes(){
    const result={};['cf','a','q'].forEach(id=>{result[id]=[...$(id).children].map(e=>({rect:e.getBoundingClientRect(),text:e.textContent}));});return result;
  }
  function fly(previous,next){
    const layer=$('ghosts');layer.replaceChildren();
    if(!previous||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const after=bankBoxes(),base=$('scene').getBoundingClientRect(),moves=[];
    if(next.kind==='shift'||next.kind==='shiftA'){
      moves.push([previous.cf[0],after.a[0],'a']);
      for(let i=0;i<7;i++)moves.push([previous.a[i],after.a[i+1],'a']);
    }
    if(next.kind==='shift'||next.kind==='shiftB'){
      moves.push([previous.a[7],after.q[0],'a']);
      for(let i=0;i<7;i++)moves.push([previous.q[i],after.q[i+1],'q']);
      moves.push([previous.q[7],null,'q']);
    }
    for(const [source,dest,bank] of moves){
      const b=source.rect,g=document.createElement('span');g.className='sm-ghost';g.textContent=source.text;
      Object.assign(g.style,{left:(b.left-base.left)+'px',top:(b.top-base.top)+'px',width:b.width+'px',height:b.height+'px',borderBottomColor:bank==='q'?'var(--viz-series-2)':'var(--viz-series-1)'});layer.append(g);
      const dx=dest?dest.rect.left-b.left:b.width+15,dy=dest?dest.rect.top-b.top:0;
      const animation=g.animate([{transform:'translate(0,0)',opacity:1},{transform:`translate(${dx}px,${dy}px)`,opacity:dest?1:0}],{duration:650,easing:'ease-in-out',fill:'forwards'});
      animation.onfinish=()=>g.remove();
    }
  }
  function render(animate=false){
    const f=frames[index],boxes=animate?bankBoxes():null,hardware=mode==='hardware';
    root.querySelector('h2').textContent=`串行乘法 · ${hex(x)} × ${hex(y)}`;
    $('fixed-x').textContent=`固定 B（被乘数）= ${hex(x)} = ${bin(x)}₂ = ${x}₁₀`;
    $('fixed-y').textContent=`初始 Y（乘数）= ${hex(y)} = ${bin(y)}₂ = ${y}₁₀`;
    $('hardware').hidden=!hardware;
    $('a-label').textContent=hardware?'DRA · 此刻的实际内容':'A · 部分积';
    $('q-label').textContent=hardware?'DRB · 此刻的实际内容':'Q · 乘数 / 结果低位';
    const av=hardware?f.dra:f.A,qv=hardware?f.drb:f.Q;
    const af=f.kind==='shiftB'?[7]:f.kind==='shiftA'?[0]:f.kind==='shift'?[0,7]:[];
    const qf=['judge','mask'].includes(f.kind)?[7]:['shiftB','shift'].includes(f.kind)?[0]:[];
    fillBank('a',av,af);fillBank('q',qv,qf);fillBank('cf',f.CF,f.CF?[0]:[]);
    $('a-dec').textContent=`${hex(av)} / ${av}₁₀`;$('q-dec').textContent=`${hex(qv)} / ${qv}₁₀`;
    $('round').textContent=f.done?'完成':f.round?`第 ${f.round} / 8 轮`:'准备';$('phase').textContent=f.phase;$('left').textContent=`剩余 ${f.left} 轮`;
    root.querySelectorAll('[data-step]').forEach(e=>e.classList.toggle('active',e.dataset.step===f.step));
    $('detail').textContent=f.detail;$('calc-label').textContent=f.calcLabel;$('calc-value').textContent=f.calc;
    $('r0').textContent=grouped(f.r0)+' / '+hex(f.r0);$('r1').textContent=grouped(f.r1)+' / '+hex(f.r1);$('r2').textContent=grouped(f.r2)+' / '+hex(f.r2);$('mapping').textContent=f.mapping;
    $('clock-b').classList.toggle('pulse',f.kind==='shiftB');$('clock-a').classList.toggle('pulse',f.kind==='shiftA');
    $('flow').textContent=hardware?'右移阶段：ALU_C → DRA₇；旧 DRA₀ → DRB₇':'CF → A₇；A₀ → Q₇；Q₀ 移出';
    $('bridge-label').textContent=hardware?'旧 DRA₀ → DRB₇':'A₀ → Q₇';
    ui.prev.disabled=dirty||index===0;ui.next.disabled=dirty||index===frames.length-1;ui.play.disabled=dirty;ui.reset.disabled=dirty;ui.timeline.disabled=dirty;ui.timeline.max=frames.length-1;ui.timeline.value=index;
    $('position').textContent=`${index} / ${frames.length-1}`;
    $('final').hidden=!f.done;$('product').textContent=`${grouped(f.A)} ${grouped(f.Q)}₂ = ${hex(x*y,4)} = ${x*y}₁₀`;
    root.querySelectorAll('#sm-rows tr').forEach((row,i)=>row.classList.toggle('sm-current',i+1===f.round));
    if(animate)fly(boxes,f);else $('ghosts').replaceChildren();
    if(f.done)stop();
  }
  function stop(){if(timer!==null)clearInterval(timer);timer=null;ui.play.textContent='自动播放';ui.play.setAttribute('aria-pressed','false');}
  function move(to,animate=true){index=Math.max(0,Math.min(frames.length-1,to));render(animate);}
  function build(){
    frames=model();$('rows').innerHTML=rounds.map(r=>`<tr><td>${r.round}</td><td>${r.q0}</td><td>${r.C} | ${grouped(r.S)}</td><td>${grouped(r.A)}</td><td>${grouped(r.Q)}</td></tr>`).join('');
    index=Math.min(index,frames.length-1);render();
  }
  ui.next.addEventListener('click',()=>{stop();move(index+1);});ui.prev.addEventListener('click',()=>{stop();move(index-1,false);});
  ui.reset.addEventListener('click',()=>{stop();move(0,false);});
  ui.play.addEventListener('click',()=>{if(timer!==null){stop();return;}if(index===frames.length-1)move(0,false);ui.play.textContent='暂停';ui.play.setAttribute('aria-pressed','true');timer=setInterval(()=>move(index+1),Number(ui.speed.value));});
  ui.speed.addEventListener('change',()=>{if(timer!==null){stop();ui.play.click();}});
  ui.timeline.addEventListener('input',()=>{stop();move(Number(ui.timeline.value),false);});
  function syncInputs(){
    ui.x.value=hex(x);ui.y.value=hex(y);dirty=false;
    ui.example.value=['38,55','171,213','255,255','0,55'].includes(`${x},${y}`)?`${x},${y}`:'custom';
    $('input-status').textContent=`当前算例：${hex(x)} × ${hex(y)}（${x}₁₀ × ${y}₁₀）`;
    $('input-error').hidden=true;$('input-error').textContent='';
    [ui.x,ui.y].forEach(e=>e.removeAttribute('aria-invalid'));
  }
  function applyInputs(){
    stop();const errors=[];let parsedX,parsedY;
    for(const [input,label,key] of [[ui.x,'被乘数 X','x'],[ui.y,'乘数 Y','y']]){
      try{const value=SerialMultiply.parseOperand(input.value);if(key==='x')parsedX=value;else parsedY=value;input.removeAttribute('aria-invalid');}
      catch(error){errors.push(`${label}：${error.message}`);input.setAttribute('aria-invalid','true');}
    }
    if(errors.length){$('input-error').textContent=errors.join('；');$('input-error').hidden=false;dirty=true;render();return false;}
    x=parsedX;y=parsedY;index=0;syncInputs();build();return true;
  }
  ui.form.addEventListener('submit',e=>{e.preventDefault();applyInputs();});
  [ui.x,ui.y].forEach(e=>e.addEventListener('input',()=>{stop();dirty=true;$('input-status').textContent='输入已修改，点击“生成动画”应用。';$('input-error').hidden=true;[ui.x,ui.y].forEach(input=>input.removeAttribute('aria-invalid'));render();}));
  ui.example.addEventListener('change',()=>{if(ui.example.value==='custom')return;stop();[x,y]=ui.example.value.split(',').map(Number);index=0;syncInputs();build();});
  ui.mode.addEventListener('change',()=>{stop();mode=ui.mode.value;index=0;build();});
  syncInputs();build();
})();
