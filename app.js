import {INTERVALS,pitch,sequenceFor,randomRoot,createMelody,sampleFor,noteName,noteOffsets,playbackEvents,keyInfo} from './music.js';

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
  button.addEventListener('click',()=>{stop();interval=index;render();if($('auto-random').checked)play(displayNotes,+$('delay').value);});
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
      stop();displayNotes=[note];renderScore();
      play([note],1);
    } else {root=midi;stop();render();play(displayNotes,+$('delay').value);}
  });
  keys.set(midi,button);$('keyboard').append(button);
  if(!black)whiteIndex++;
}
function render() {
  const sight=tab==='sight';
  $('interval-panel').hidden=sight;$('sight-panel').hidden=!sight;
  ['interval','sight'].forEach(name=>{const button=$(`tab-${name}`);button.setAttribute('aria-selected',String(tab===name));button.tabIndex=tab===name?0:-1;});
  $('random-interval').hidden=sight;$('sight-actions').hidden=!sight;
  $('reference').hidden=!sight;$('replay').textContent=sight?'▶  정답 듣기':'▶  다시 듣기';
  $('intervals').hidden=direction==='single';$('delay').disabled=direction==='single';
  document.querySelectorAll('[data-interval]').forEach(button=>button.setAttribute('aria-pressed',String(+button.dataset.interval===interval)));
  document.querySelectorAll('[data-direction]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.direction===direction)));
  keys.forEach((button,midi)=>{button.classList.toggle('selected',!sight&&midi===root);button.setAttribute('aria-pressed',String(!sight&&midi===root));});
  displayNotes=sight?melody:sequenceFor(root,INTERVALS[interval][2],direction);
  if(sight){
    const labels=exercise.key.mode==='major'?['랜덤 · 종지 유지','I–IV–V–I','I–ii–V–I','I–vi–V–I']:['랜덤 · 종지 유지','i–iv–V–i','i–ii°–V–i','i–VI–V–i'];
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
      const duration=({.25:'16',.5:'8',.75:'8d',1:'q',1.5:'qd',2:'h'})[note.beats??1]+(note.rest?'r':'');
      const key=note.rest?(clef==='treble'?'b/4':'d/3'):`${note.tone.name.toLowerCase().replaceAll('♭','b').replaceAll('♯','#')}/${note.tone.octave}`;
      const rendered=new VF.StaveNote({clef,keys:[key],duration,autoStem:true});
      if(note.beats===.75||note.beats===1.5)VF.Dot.buildAndAttach([rendered],{all:true});
      return rendered;
    });
    const voice=new VF.Voice({numBeats:fullMelody?exercise.beatsPerBar:notes.length,beatValue:4}).addTickables(staveNotes);
    VF.Accidental.applyAccidentals([voice],fullMelody?exercise.key.signature:'C');
    new VF.Formatter().joinVoices([voice]).formatToStave([voice],stave);
    const beams=VF.Beam.generateBeams(staveNotes,{groups:[new VF.Fraction(fullMelody&&exercise.meter==='6/8'?3:1,fullMelody&&exercise.meter==='6/8'?8:4)]});
    voice.draw(drawing,stave);beams.forEach(beam=>beam.setContext(drawing).draw());
    staveNotes.forEach((note,index)=>{
      const element=note.getSVGElement();element.dataset.scoreIndex=fullMelody?displayNotes.indexOf(notes[index]):index;
      element.dataset.chromatic=String(Boolean(notes[index].chromatic));element.dataset.midi=notes[index].midi??'';element.dataset.rest=String(Boolean(notes[index].rest));element.dataset.beats=notes[index].beats??1;scoreNotes.push(element);
    });
    const svg=canvas.querySelector('svg');svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.style.width='100%';svg.style.height='auto';svg.setAttribute('role','img');svg.setAttribute('aria-label',`${fullMelody?`${barIndex+1}마디, `:''}${notes.map(noteName).join(', ')}`);
    if(!fullMelody||$('show-names').checked){const names=document.createElement('div');names.className='note-names';names.innerHTML=notes.map((note,i)=>`<span style="left:${(staveNotes[i].getAbsoluteX()+5)/width*100}%">${noteName(note)}</span>`).join('');wrapper.append(names);}
  });
  highlight(activeStep);
}
function highlight(index) {
  activeStep=index;
  scoreNotes.forEach((note,i)=>note.classList.toggle('playing-note',i===index));
  const currentBar=index<0?-1:(displayNotes[index]?.bar?displayNotes[index].bar-1:0);
  scoreBars.forEach((bar,i)=>bar.classList.toggle('playing',i===currentBar));
  keys.forEach((key,midi)=>key.classList.toggle('sounding',index>=0&&displayNotes[index]?.midi===midi));

}
function stop(updateStatus=true) {
  generation++;clearTimeout(animation);highlight(-1);
  const now=context?.currentTime??0;
  voices.forEach(({source,gain})=>{
    gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.006);
    try{source.stop(now+.03);}catch{}
  });voices=[];$('stop').disabled=true;
  if(updateStatus){$('status').classList.remove('error');$('status').textContent='';}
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
    const events=playbackEvents(notes,gap);
    const samples=await Promise.all(events.map(note=>loadSample(note.midi)));
    const chordSamples=harmony?await Promise.all(exercise.chords.map(chord=>Promise.all(chord.notes.map(loadSample)))):[];
    if(token!==generation)return;
    if(context.state!=='running')throw new Error('Audio unavailable');
    master.gain.setValueAtTime(+$('volume').value/100,context.currentTime);
    const start=context.currentTime+.04,duration=2.8;
    const offsets=noteOffsets(notes,gap),total=offsets.at(-1)+(notes.at(-1).beats??1)*gap;
    samples.forEach((sample,i)=>{
      scheduleNote(sample,start+events[i].time,duration);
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
      if(elapsed>=Math.max(total,(events.at(-1)?.time??0)+duration)+.04){
        const repeat=tab==='interval'&&$('auto-random').checked;
        stop(false);$('status').textContent=tab==='sight'?'부른 음과 비교해 보세요. 다시 듣기도 가능해요.':'다른 건반을 눌러보거나 한 번 더 들어보세요.';
        if(repeat){$('stop').disabled=false;animation=setTimeout(()=>playInterval(true),1000);}
        return;
      }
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
function playInterval(randomize=false){
  if(randomize)root=randomRoot(root);
  render();centerKeyboard();play(displayNotes,+$('delay').value);
}
function centerKeyboard(midi=root){
  const scroll=$('keyboard-scroll'),key=keys.get(midi);if(!key)return;
  scroll.scrollLeft=key.offsetLeft-scroll.clientWidth/2+key.offsetWidth/2;
}
function changeTab(next){stop();if(next==='sight')$('auto-random').checked=false;tab=next;render();}
['interval','sight'].forEach(name=>{
  $(`tab-${name}`).addEventListener('click',()=>changeTab(name));
  $(`tab-${name}`).addEventListener('keydown',event=>{
    if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
      event.preventDefault();const next=event.key==='Home'?'interval':event.key==='End'?'sight':tab==='interval'?'sight':'interval';changeTab(next);$(`tab-${next}`).focus();
    }
  });
});
document.querySelectorAll('[data-direction]').forEach(button=>button.addEventListener('click',()=>{stop();direction=button.dataset.direction;render();if($('auto-random').checked)play(displayNotes,+$('delay').value);}));
$('random-interval').addEventListener('click',()=>{
  stop();playInterval(true);
});
$('auto-random').addEventListener('change',()=>{
  stop();if($('auto-random').checked)playInterval(true);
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
  $('progression').value='random';
  newMelody();
});
$('bpm').addEventListener('change',()=>{stop();render();});$('show-names').addEventListener('change',()=>renderScore());
$('accompaniment').addEventListener('change',()=>stop());
$('reference').addEventListener('click',()=>{stop();render();play([melody[0]],1,[0]);});
$('delay').addEventListener('change',()=>{stop();render();if($('auto-random').checked)play(displayNotes,+$('delay').value);});
$('volume').addEventListener('input',()=>{$('volume-value').textContent=`${$('volume').value}%`;if(master)master.gain.setTargetAtTime(+$('volume').value/100,context.currentTime,.02);});
$('replay').addEventListener('click',replay);$('stop').addEventListener('click',()=>{$('auto-random').checked=false;stop();$('status').textContent='재생을 멈췄어요';});
for(const type of ['pointerdown','mousedown'])document.querySelector('.transport').addEventListener(type,event=>{if(event.target.closest('button'))event.preventDefault();});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){$('auto-random').checked=false;stop();$('status').textContent='재생을 멈췄어요';}
  if(event.code==='Space'&&!event.repeat&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.target.closest('button,input,select,textarea')){event.preventDefault();replay();}
});
window.addEventListener('pagehide',()=>stop(false));
let resizeTimer;
new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>renderScore(),100);}).observe(document.querySelector('.score-panel'));
document.querySelectorAll('.options').forEach(details=>details.open=!matchMedia('(max-width:700px)').matches);
render();requestAnimationFrame(()=>centerKeyboard());
try{
  await document.fonts.ready;
  await Promise.all([document.fonts.load('16px Bravura'),document.fonts.load('16px Academico')]);
  if(!window.VexFlow)throw new Error('Notation library unavailable');
  scoreReady=true;renderScore();
}catch(error){$('score-sheet').textContent='악보를 불러오지 못했어요. 새로고침해 주세요.';console.error('Score failed',error);}
