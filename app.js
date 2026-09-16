import {INTERVALS,pitch,sequenceFor,randomExercise,createMelody,sampleFor,noteName,noteOffsets,keyInfo} from './music.js';

const $=id=>document.getElementById(id);
let root=60,interval=3,direction='both',tab='interval',exercise=createMelody(),melody=exercise.notes,displayNotes=[];
let context,master,voices=[],animation=0,generation=0,activeStep=-1,scoreReady=false;
const keys=new Map(),buffers=new Map();
let scoreNotes=[],scoreBars=[];

for(let pc=0;pc<12;pc++){$('tonic').add(new Option(keyInfo(pc).name,String(pc)));}

INTERVALS.forEach(([name,short],index)=>{
  const button=document.createElement('button');
  button.className='interval';button.dataset.interval=index;
  button.innerHTML=`<span>${name}</span><small>${short}</small>`;
  button.addEventListener('click',()=>{stop();interval=index;render();});
  $('intervals').append(button);
});
let whiteIndex=0;
for(let midi=36;midi<=83;midi++) {
  const {name,octave}=pitch(midi),black=name.includes('♭'),button=document.createElement('button');
  button.className=`key ${black?'black':'white'}`;button.dataset.midi=midi;
  button.style.width=`${(black?.62:1)/28*100}%`;button.style.left=`${(black?whiteIndex-.31:whiteIndex)/28*100}%`;
  button.setAttribute('aria-label',`${name}${octave}${midi===60?' 가운데 도':''}`);
  button.innerHTML=`<span class="key-label">${black?`${['C♯','D♯','F♯','G♯','A♯'][[1,3,6,8,10].indexOf(midi%12)]}<br>${name}`:name==='C'?`<b>C${octave}</b>`:name}</span>`;
  button.addEventListener('click',()=>{
    if(tab==='sight') {
      const note={midi,tone:pitch(midi),role:'root',label:'건반 음'};
      stop();displayNotes=[note];renderScore();$('score-title').textContent='눌러 본 건반';$('score-count').textContent='1음';
      play([note],1);
    } else {root=midi;stop();render();play(displayNotes,+$('delay').value);}
  });
  keys.set(midi,button);$('keyboard').append(button);
  if(!black)whiteIndex++;
}
function render() {
  const sight=tab==='sight';
  $('interval-panel').hidden=sight;$('sight-panel').hidden=!sight;$('sequence-area').hidden=sight;
  ['interval','sight'].forEach(name=>{const button=$(`tab-${name}`);button.setAttribute('aria-selected',String(tab===name));button.tabIndex=tab===name?0:-1;});
  $('intro-text').textContent=sight?'먼저 악보를 보고 불러보세요. 피아노로 한 음씩 확인할 수 있어요.':'음정을 고르고 건반을 누르면, 기준음에서 위로, 다시 기준음에서 아래로.';
  $('reference').hidden=!sight;$('replay').textContent=sight?'▶  정답 듣기':'▶  다시 듣기';
  $('score-title').textContent=sight?'오늘의 네 마디':'지금 듣는 악보';
  $('score-description').textContent=sight?'첫 음을 듣고 불러본 다음, 정답 듣기를 눌러보세요.':'재생 중인 음표가 파란색으로 표시돼요.';
  $('piano-title').textContent=sight?'궁금한 음을 건반으로 확인해 보세요':'기준이 될 건반을 눌러보세요';
  $('practice-tip').textContent=sight?'노래하기 편한 음역을 고르세요. 새 악보는 소리 없이 만들어져요.':'위·아래 음은 모두 처음 누른 기준음에서 계산해요.';
  $('intervals').hidden=direction==='single';$('delay').disabled=direction==='single';
  $('interval-hint').textContent=direction==='single'?'누른 건반 한 음만 재생해요. 랜덤 선택은 기준음만 바꿔요.':'랜덤 선택은 음정과 기준음을 함께 바꿔요.';
  document.querySelectorAll('[data-interval]').forEach(button=>button.setAttribute('aria-pressed',String(+button.dataset.interval===interval)));
  document.querySelectorAll('[data-direction]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.direction===direction)));
  keys.forEach((button,midi)=>{button.classList.toggle('selected',!sight&&midi===root);button.setAttribute('aria-pressed',String(!sight&&midi===root));});
  displayNotes=sight?melody:sequenceFor(root,INTERVALS[interval][2],direction);
  $('score-count').textContent=sight?`4마디 · ${melody.filter(note=>!note.rest).length}음`:`${displayNotes.length}음`;
  $('sequence').classList.toggle('single',direction==='single');
  if(!sight)$('sequence').innerHTML=displayNotes.map((note,index)=>`${index?`<div class="arrow" aria-hidden="true">→<small>${$('delay').value}초</small></div>`:''}<div class="note-card ${note.role}" data-step="${index}" data-note="${note.midi}"><div class="card-top"><span>${note.label}</span><span class="order">0${index+1}</span></div><div class="card-note">${note.tone.name}<sub>${note.tone.octave}</sub></div><div class="card-relation">${note.role==='root'?(index===0?'여기에서 시작':'다시 기준음으로'):INTERVALS[interval][0]+(note.role==='up'?' 위 ↑':' 아래 ↓')}</div></div>`).join('');
  const selected=pitch(root);$('selected-note').textContent=sight?'한 건반씩 들어볼 수 있어요':`기준음 ${selected.name}${selected.octave}`;
  if(sight){
    $('exercise-meta').textContent=`${exercise.key.name} ${exercise.key.mode==='major'?'장조':'단조'} · ${exercise.meter} · 4마디 · ${exercise.meter==='6/8'?'점4분음표':'4분음표'} = ${$('bpm').value}`;
    const labels=exercise.key.mode==='major'?['I–IV–V–I','I–ii–V–I','I–vi–V–I']:['i–iv–V–i','i–ii°–V–i','i–VI–V–i'];
    [...$('progression').options].forEach((option,i)=>option.textContent=labels[i]);
    [...$('tonic').options].forEach((option,i)=>option.textContent=keyInfo(i,$('mode').value).name);
  }
  renderScore();
}
function renderScore() {
  if(!scoreReady)return;
  const VF=window.VexFlow,sheet=$('score-sheet');
  const fullMelody=tab==='sight'&&displayNotes===melody;
  sheet.classList.toggle('melody',fullMelody);sheet.replaceChildren();scoreNotes=[];scoreBars=[];
  const bars=fullMelody?Array.from({length:4},(_,i)=>displayNotes.filter(note=>note.bar===i+1)):[displayNotes];
  bars.forEach((notes,barIndex)=>{
    const wrapper=document.createElement('div');wrapper.className='score-bar';wrapper.dataset.bar=barIndex;
    const canvas=document.createElement('div');wrapper.append(canvas);sheet.append(wrapper);scoreBars.push(wrapper);
    if(fullMelody){const label=document.createElement('span');label.className='bar-number';label.textContent=`${barIndex+1}마디 · ${exercise.chords[barIndex].name} (${exercise.chords[barIndex].roman})`;wrapper.append(label);}
    const width=Math.max(fullMelody?330+notes.length*15:250,Math.floor(wrapper.getBoundingClientRect().width));
    const pitched=(fullMelody?melody:notes).filter(note=>!note.rest);
    const clef=pitched.reduce((sum,note)=>sum+note.midi,0)/pitched.length<59?'bass':'treble';
    const positions=pitched.map(note=>note.tone.octave*7+'CDEFGAB'.indexOf(note.tone.name[0]));
    const top=clef==='treble'?38:26,topExtra=Math.max(0,(Math.max(...positions)-top)*5-15);
    const bottomExtra=Math.max(0,(top-8-Math.min(...positions))*5-15);
    const height=155+topExtra+bottomExtra,renderer=new VF.Renderer(canvas,VF.Renderer.Backends.SVG);
    renderer.resize(width,height);const drawing=renderer.getContext();
    drawing.setFillStyle('#24334a');drawing.setStrokeStyle('#24334a');
    const stave=new VF.Stave(8,18+topExtra,width-16).addClef(clef);
    if(fullMelody)stave.addKeySignature(exercise.key.signature);
    if(fullMelody&&barIndex===0)stave.addTimeSignature(exercise.meter);
    if(barIndex===bars.length-1)stave.setEndBarType(VF.BarlineType.END);
    stave.setContext(drawing).draw();
    const staveNotes=notes.map(note=>{
      const duration=({.25:'16',.5:'8',1:'q',1.5:'qd',2:'h'})[note.beats??1]+(note.rest?'r':'');
      const key=note.rest?(clef==='treble'?'b/4':'d/3'):`${note.tone.name.toLowerCase().replaceAll('♭','b').replaceAll('♯','#')}/${note.tone.octave}`;
      const rendered=new VF.StaveNote({clef,keys:[key],duration,autoStem:true});
      if(note.beats===1.5)VF.Dot.buildAndAttach([rendered],{all:true});
      return rendered;
    });
    const voice=new VF.Voice({numBeats:fullMelody?exercise.beatsPerBar:notes.length,beatValue:4}).addTickables(staveNotes);
    VF.Accidental.applyAccidentals([voice],fullMelody?exercise.key.signature:'C');
    new VF.Formatter().joinVoices([voice]).formatToStave([voice],stave);
    const beams=VF.Beam.generateBeams(staveNotes,{groups:[new VF.Fraction(fullMelody&&exercise.meter==='6/8'?3:1,fullMelody&&exercise.meter==='6/8'?8:4)]});
    voice.draw(drawing,stave);beams.forEach(beam=>beam.setContext(drawing).draw());
    staveNotes.forEach((note,index)=>{
      const element=note.getSVGElement();element.dataset.scoreIndex=fullMelody?displayNotes.indexOf(notes[index]):index;
      element.dataset.midi=notes[index].midi??'';element.dataset.rest=String(Boolean(notes[index].rest));element.dataset.beats=notes[index].beats??1;scoreNotes.push(element);
    });
    const svg=canvas.querySelector('svg');svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.style.width='100%';svg.style.height='auto';svg.setAttribute('role','img');svg.setAttribute('aria-label',`${fullMelody?`${barIndex+1}마디, `:''}${notes.map(noteName).join(', ')}`);
    if(!fullMelody||$('show-names').checked){const names=document.createElement('div');names.className='note-names';names.innerHTML=notes.map((note,i)=>`<span style="left:${(staveNotes[i].getAbsoluteX()+5)/width*100}%">${noteName(note)}</span>`).join('');wrapper.append(names);}
  });
  highlight(activeStep,false);
}
function highlight(index,follow=true) {
  activeStep=index;
  document.querySelectorAll('[data-step]').forEach((card,i)=>card.classList.toggle('active',tab==='interval'&&i===index));
  scoreNotes.forEach((note,i)=>note.classList.toggle('playing-note',i===index));
  const currentBar=index<0?-1:(displayNotes[index]?.bar?displayNotes[index].bar-1:0);
  scoreBars.forEach((bar,i)=>bar.classList.toggle('playing',i===currentBar));
  keys.forEach((key,midi)=>key.classList.toggle('sounding',index>=0&&displayNotes[index]?.midi===midi));
  if(follow&&currentBar>=0){
    const sheet=$('score-sheet'),bar=scoreBars[currentBar],area=sheet.getBoundingClientRect(),rect=bar.getBoundingClientRect();
    if(rect.bottom>area.bottom||rect.top<area.top)sheet.scrollTop+=rect.top-area.top;
  }
}
function stop(updateStatus=true) {
  generation++;clearTimeout(animation);highlight(-1,false);
  const now=context?.currentTime??0;
  voices.forEach(({source,gain})=>{
    gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.006);
    try{source.stop(now+.03);}catch{}
  });voices=[];$('stop').disabled=true;
  if(updateStatus){$('status').classList.remove('error');$('status').textContent=tab==='sight'?'먼저 악보를 보고 불러보세요':'건반을 눌러 시작하세요';}
}
async function loadSample(midi) {
  const sample=sampleFor(midi);
  if(!buffers.has(sample.file)){
    const loading=fetch(`assets/piano/${sample.file}`).then(response=>{if(!response.ok)throw new Error('Piano sample missing');return response.arrayBuffer();}).then(data=>context.decodeAudioData(data));
    buffers.set(sample.file,loading);loading.catch(()=>buffers.delete(sample.file));
  }
  return {buffer:await buffers.get(sample.file),rate:sample.rate};
}
function scheduleNote(sample,when,duration=2.8,level=.85) {
  const source=context.createBufferSource(),gain=context.createGain();source.buffer=sample.buffer;source.playbackRate.value=sample.rate;
  gain.gain.setValueAtTime(level,when);gain.gain.setValueAtTime(level,when+Math.max(.02,duration-.6));gain.gain.exponentialRampToValueAtTime(.0001,when+duration);
  source.connect(gain);gain.connect(master);const voice={source,gain};voices.push(voice);
  source.onended=()=>{source.disconnect();gain.disconnect();voices=voices.filter(v=>v!==voice);};
  source.start(when);source.stop(when+duration+.02);
}
async function play(notes,gap,indices=notes.map((_,i)=>i),harmony=false) {
  stop(false);const token=generation;
  $('status').classList.remove('error');$('status').textContent='피아노를 준비하고 있어요…';$('stop').disabled=false;
  try{
    if(!context){
      context=new (window.AudioContext||window.webkitAudioContext)();
      master=context.createGain();const compressor=context.createDynamicsCompressor();
      compressor.threshold.value=-8;compressor.knee.value=12;compressor.ratio.value=4;
      master.connect(compressor);compressor.connect(context.destination);
    }
    // Resume inside the gesture before awaiting sample downloads (including iOS).
    await context.resume();
    const samples=await Promise.all(notes.map(note=>note.rest?null:loadSample(note.midi)));
    const chordSamples=harmony?await Promise.all(exercise.chords.map(chord=>Promise.all(chord.notes.map(loadSample)))):[];
    if(token!==generation)return;
    if(context.state!=='running')throw new Error('Audio unavailable');
    master.gain.setValueAtTime(+$('volume').value/100,context.currentTime);
    const start=context.currentTime+.04,duration=2.8;
    const offsets=noteOffsets(notes,gap),total=offsets.at(-1)+(notes.at(-1).beats??1)*gap;
    samples.forEach((sample,i)=>{
      if(!sample)return;
      // In sight singing, release before a written rest instead of sustaining across it.
      const noteDuration=notes===melody?Math.max(.12,(notes[i].beats??1)*gap*.92):duration;
      scheduleNote(sample,start+offsets[i],noteDuration);
    });
    chordSamples.forEach((samples,bar)=>samples.forEach(sample=>scheduleNote(sample,start+bar*exercise.beatsPerBar*gap,exercise.beatsPerBar*gap*.9,.18)));
    let previous=-2;
    function tick(){
      if(token!==generation)return;
      const elapsed=context.currentTime-start;
      const active=elapsed>=0&&elapsed<total?offsets.findLastIndex(offset=>offset<=elapsed):-1;
      if(active!==previous){
        highlight(active<0?-1:indices[active]);previous=active;
        if(active>=0)$('status').textContent=`${notes[active].label} · ${noteName(notes[active])} 재생 중`;
        else if(elapsed>=0)$('status').textContent='여음이 울리고 있어요';
      }
      if(elapsed>=Math.max(total,offsets.at(-1)+(notes===melody?Math.max(.12,notes.at(-1).beats*gap*.92):duration))+.04){stop(false);$('status').textContent=tab==='sight'?'부른 음과 비교해 보세요. 다시 듣기도 가능해요.':'다른 건반을 눌러보거나 한 번 더 들어보세요.';return;}
      animation=setTimeout(tick,25);
    }
    tick();
  }catch(error){
    if(token!==generation)return;
    stop(false);$('status').classList.add('error');$('status').textContent='피아노 음원을 불러오지 못했어요. 연결을 확인하고 다시 재생해 주세요.';
    console.error('Piano playback failed',error);
  }
}
function replay(){
  stop();render();
  if(tab==='sight')play(melody,60/+$('bpm').value/(exercise.meter==='6/8'?1.5:1),undefined,$('accompaniment').checked);
  else play(displayNotes,+$('delay').value);
}
function centerKeyboard(midi=root){
  const scroll=$('keyboard-scroll'),key=keys.get(midi);if(!key)return;
  scroll.scrollLeft=key.offsetLeft-scroll.clientWidth/2+key.offsetWidth/2;
}
function changeTab(next){stop();tab=next;render();$('status').textContent=tab==='sight'?'첫 음을 듣고, 악보를 보며 불러보세요.':'건반을 눌러 시작하세요';}
['interval','sight'].forEach(name=>{
  $(`tab-${name}`).addEventListener('click',()=>changeTab(name));
  $(`tab-${name}`).addEventListener('keydown',event=>{
    if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
      event.preventDefault();const next=event.key==='Home'?'interval':event.key==='End'?'sight':tab==='interval'?'sight':'interval';changeTab(next);$(`tab-${next}`).focus();
    }
  });
});
document.querySelectorAll('[data-direction]').forEach(button=>button.addEventListener('click',()=>{stop();direction=button.dataset.direction;render();}));
$('random-interval').addEventListener('click',()=>{
  stop();const next=randomExercise(root,interval);if(direction==='single'&&next.root===root)next.root=48+(root-48+1)%24;root=next.root;if(direction!=='single')interval=next.interval;
  render();centerKeyboard();play(displayNotes,+$('delay').value);
});
function newMelody(){
  stop();const options={octave:+$('range').value,difficulty:$('difficulty').value,tonic:+$('tonic').value,mode:$('mode').value,meter:$('meter').value,progression:$('progression').value};
  let next=createMelody(options);
  for(let attempt=0;attempt<4&&next.notes.map(n=>n.midi).join()===melody.map(n=>n.midi).join();attempt++)next=createMelody(options);
  exercise=next;melody=next.notes;render();$('score-sheet').scrollTop=0;$('status').textContent='새 악보가 준비됐어요. 먼저 불러보세요.';
}
$('new-melody').addEventListener('click',newMelody);
for(const id of ['range','difficulty','tonic','mode','meter','progression'])$(id).addEventListener('change',newMelody);
$('random-sight').addEventListener('click',()=>{
  $('tonic').value=String((+$('tonic').value+1+Math.floor(Math.random()*11))%12);
  $('mode').value=Math.random()<.5?'major':'minor';
  $('progression').selectedIndex=($('progression').selectedIndex+1+Math.floor(Math.random()*2))%3;
  newMelody();
});
$('bpm').addEventListener('change',()=>{stop();render();});$('show-names').addEventListener('change',()=>renderScore());
$('accompaniment').addEventListener('change',()=>stop());
$('reference').addEventListener('click',()=>{stop();render();play([melody[0]],1,[0]);});
$('delay').addEventListener('change',()=>{stop();render();});
$('volume').addEventListener('input',()=>{$('volume-value').textContent=`${$('volume').value}%`;if(master)master.gain.setTargetAtTime(+$('volume').value/100,context.currentTime,.02);});
$('replay').addEventListener('click',replay);$('stop').addEventListener('click',()=>{stop();$('status').textContent='재생을 멈췄어요';});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){stop();$('status').textContent='재생을 멈췄어요';}
  if(event.code==='Space'&&!event.repeat&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.target.closest('button,input,select,textarea')){event.preventDefault();replay();}
});
window.addEventListener('pagehide',()=>stop(false));
let resizeTimer;
new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>renderScore(),100);}).observe(document.querySelector('.score-panel'));
render();requestAnimationFrame(()=>centerKeyboard());
try{
  await document.fonts.ready;
  await Promise.all([document.fonts.load('16px Bravura'),document.fonts.load('16px Academico')]);
  if(!window.VexFlow)throw new Error('Notation library unavailable');
  scoreReady=true;renderScore();
}catch(error){$('score-sheet').textContent='악보를 불러오지 못했어요. 새로고침해 주세요.';console.error('Score failed',error);}
