export const INTERVALS = [['단2도','m2',1],['장2도','M2',2],['단3도','m3',3],['장3도','M3',4],['완전4도','P4',5],['증4도','A4',6],['완전5도','P5',7],['단6도','m6',8],['장6도','M6',9],['단7도','m7',10],['장7도','M7',11],['완전8도','P8',12]];
const PITCHES = ['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
export function pitch(midi) { return {name:PITCHES[((midi%12)+12)%12], octave:Math.floor(midi/12)-1}; }
export function intervalPitch(root, midi, distance) {
  const base=pitch(root), letters=['C','D','E','F','G','A','B'], naturals=[0,2,4,5,7,9,11];
  const steps=[0,1,1,2,2,3,3,4,5,5,6,6,7][distance]*Math.sign(midi-root);
  const position=base.octave*7+letters.indexOf(base.name[0])+steps;
  const letter=((position%7)+7)%7, octave=Math.floor(position/7);
  const accidental=midi-((octave+1)*12+naturals[letter]);
  return {name:letters[letter]+(accidental>0?'♯'.repeat(accidental):'♭'.repeat(-accidental)),octave};
}
export function sequenceFor(root, distance, direction) {
  const notes=[{midi:root,role:'root',label:'기준음'}];
  if(direction==='both'||direction==='up')notes.push({midi:root+distance,role:'up',label:'위쪽 음'});
  if(direction==='both')notes.push({midi:root,role:'root',label:'기준음 다시'});
  if(direction==='both'||direction==='down')notes.push({midi:root-distance,role:'down',label:'아래쪽 음'});
  return notes.map(note=>({...note,tone:intervalPitch(root,note.midi,distance)}));
}
export function randomRoot(previousRoot, rng=Math.random) {
  const root=48+Math.floor(rng()*24);
  return root===previousRoot?48+(root-48+1)%24:root;
}
const KEY_NAMES={major:['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'],minor:['C','C♯','D','E♭','E','F','F♯','G','G♯','A','B♭','B']};
export function keyInfo(tonic=0,mode='major') {
  const name=KEY_NAMES[mode][tonic];
  return {tonic,mode,name,signature:name.replaceAll('♭','b').replaceAll('♯','#')+(mode==='minor'?'m':''),scale:mode==='minor'?[0,2,3,5,7,8,11]:[0,2,4,5,7,9,11]};
}
export function toneInKey(midi,key) {
  const degree=key.scale.indexOf(((midi-key.tonic)%12+12)%12);
  const tonicMidi=midi-key.scale[degree];
  const position=(Math.floor(tonicMidi/12)-1)*7+'CDEFGAB'.indexOf(key.name[0])+degree;
  const letter=((position%7)+7)%7,octave=Math.floor(position/7),accidental=midi-((octave+1)*12+[0,2,4,5,7,9,11][letter]);
  return {name:'CDEFGAB'[letter]+(accidental>0?'♯'.repeat(accidental):'♭'.repeat(-accidental)),octave};
}
export function chordsFor(key,progression,low,rng=Math.random) {
  let roots={IVVI:[0,3,4,0],IiiVI:[0,1,4,0],IviVI:[0,5,4,0]}[progression];
  if(progression==='random'){
    const first=rng()<.5?0:5,preDominants=[1,2,3,5].filter(degree=>degree!==first);
    roots=[first,preDominants[Math.floor(rng()*preDominants.length)],rng()<.7?4:6,0];
  }
  const tonic=12*Math.floor((low-key.tonic)/12)+key.tonic-12;
  return roots.map(degree=>{
    const seventh=progression==='random'&&degree===4&&rng()<.5;
    const chordDegrees=[degree,degree+2,degree+4,...(seventh?[degree+6]:[])];
    const degrees=chordDegrees.map(d=>d%7);
    const raw=chordDegrees.map(d=>tonic+key.scale[d%7]+Math.floor(d/7)*12);
    const third=raw[1]-raw[0],fifth=raw[2]-raw[0];
    const suffix=seventh?'7':fifth===6?'dim':fifth===8?'+':third===3?'m':'';
    const roman=['I','II','III','IV','V','VI','VII'][degree];
    return {degrees,name:toneInKey(raw[0],key).name+suffix,roman:seventh?roman+'7':third===3?roman.toLowerCase()+(fifth===6?'°':''):roman+(fifth===8?'+':''),notes:raw.map(midi=>midi>=low-2?midi-12:midi).sort((a,b)=>a-b)};
  });
}
// Rhythm values are quarter-note beats; negative values are rests.
const RHYTHMS={
  '4/4':{
    easy:[[1,1,1,1]],medium:[[1,1,.5,.5,1],[1.5,.5,1,1],[2,1,.5,.5]],
    hard:[[1,.5,.5,.25,.25,.5,1],[.75,.25,1,1,1],[1,-.5,.5,.25,.25,.5,1]],
    syncopated:[[1,.5,1,.5,1],[.5,1,.5,2]]
  },
  '3/4':{
    easy:[[1,1,1]],medium:[[1,.5,.5,1],[1.5,.5,1],[2,.5,.5]],
    hard:[[1,.25,.25,.5,1],[.75,.25,1,1],[.5,.5,.25,.25,.5,-.5,.5]],
    syncopated:[[.5,1,.5,1],[1,.5,1,.5]]
  },
  '6/8':{
    easy:[[1.5,1.5]],medium:[[1,.5,1,.5],[1.5,.5,.5,.5],[.5,1,1.5]],
    hard:[[1,.5,.25,.25,.5,.5],[.75,.25,.5,1,.5],[.5,.5,.5,.25,.25,-.5,.5]],
    syncopated:[[1,1,.5,.5],[.5,.5,1,.5,.5]]
  }
};
export function createMelody({octave=4,difficulty='hard',tonic=0,mode='major',meter='4/4',progression='random'}={},rng=Math.random) {
  const low=(octave+1)*12,high=low+12,key=keyInfo(tonic,mode),chords=chordsFor(key,progression,low,rng);
  const pool=Array.from({length:high-low+1},(_,i)=>low+i).filter(midi=>key.scale.includes(((midi-tonic)%12+12)%12));
  const tonicIndex=pool.findIndex(midi=>midi%12===tonic),patterns=RHYTHMS[meter][difficulty];
  const syncopatedBar=difficulty==='hard'?1+Math.floor(rng()*2):-1;
  const rhythm=Array.from({length:4},(_,bar)=>{
    let beat=0;
    const choices=bar===syncopatedBar?RHYTHMS[meter].syncopated:patterns;
    const pattern=choices[Math.floor(rng()*choices.length)];
    return pattern.map(value=>{const note={bar:bar+1,beat,beats:Math.abs(value),rest:value<0};beat+=note.beats;return note;});
  }).flat();
  const sung=rhythm.filter(note=>!note.rest),positions=[tonicIndex],maxLeap={easy:2,medium:3,hard:4}[difficulty];
  for(let i=1;i<sung.length-1;i++) {
    const previous=positions.at(-1),remaining=sung.length-1-i;
    let candidates=pool.map((_,p)=>p).filter(p=>Math.abs(p-previous)<=maxLeap&&Math.abs(pool[p]-pool[previous])<=7&&Math.abs(pool[p]-pool[previous])!==6&&Math.abs(p-tonicIndex)<=remaining*2);
    const lastLeap=previous-(positions.at(-2)??previous);
    if(Math.abs(lastLeap)>=3){const recovery=candidates.filter(p=>Math.abs(p-previous)<=2&&(p-previous)*lastLeap<0);if(recovery.length)candidates=recovery;}
    if(positions.length>1&&previous===positions.at(-2)){const moving=candidates.filter(p=>p!==previous);if(moving.length)candidates=moving;}
    if(sung[i].beat===0){
      const chord=chords[sung[i].bar-1];
      const chordTones=candidates.filter(p=>chord.degrees.includes(key.scale.indexOf(((pool[p]-tonic)%12+12)%12)));
      if(chordTones.length)candidates=chordTones;
    }
    if(i===3&&difficulty!=='easy'){const leaps=candidates.filter(p=>Math.abs(p-previous)>=3);if(leaps.length)candidates=leaps;}
    const weighted=candidates.flatMap(p=>Array(Math.abs(p-previous)===1?2:1).fill(p));
    positions.push(weighted[Math.floor(rng()*weighted.length)]);
  }
  positions.push(tonicIndex);
  let index=0;
  const notes=rhythm.map(timing=>{
    const midi=timing.rest?null:pool[positions[index++]];
    return {midi,tone:timing.rest?null:toneInKey(midi,key),...timing,role:'melody',label:`${timing.bar}마디${timing.rest?' 쉼표':''}`};
  });
  if(difficulty==='hard'){
    // Alter written notes, preserving their duration and the selected vocal range.
    for(let bar=1;bar<=4;bar++)for(let count=0;count<2;count++){
      const candidates=notes.flatMap((note,i)=>{
        const previous=notes.slice(0,i).findLast(n=>!n.rest),next=notes.slice(i+1).find(n=>!n.rest);
        if(note.bar!==bar||note.rest||note.chromatic||!previous||!next||previous.chromatic||next.chromatic)return [];
        const accidental=[...note.tone.name.slice(1)].reduce((sum,c)=>sum+(c==='♯'?1:-1),0);
        return [-1,1].flatMap(delta=>{
          const midi=note.midi+delta,alteration=accidental+delta;
          if(midi<low||midi>high||Math.abs(alteration)>1||key.scale.includes(((midi-tonic)%12+12)%12)||Math.abs(midi-previous.midi)>7||Math.abs(midi-next.midi)>7)return [];
          return [{note,midi,tone:{name:note.tone.name[0]+(alteration===1?'♯':alteration===-1?'♭':''),octave:note.tone.octave},resolves:Math.abs(midi-next.midi)<=2}];
        });
      });
      const resolving=candidates.filter(candidate=>candidate.resolves),choices=resolving.length?resolving:candidates;
      if(!choices.length)break;
      const chosen=choices[Math.floor(rng()*choices.length)];
      Object.assign(chosen.note,{midi:chosen.midi,tone:chosen.tone,chromatic:true});
    }
  }
  return {notes,key,chords,meter,beatsPerBar:meter==='4/4'?4:3};
}
export function noteOffsets(notes,secondsPerBeat) {
  let elapsed=0;
  return notes.map(note=>{const offset=elapsed;elapsed+=(note.beats??1)*secondsPerBeat;return offset;});
}
export function playbackEvents(notes,secondsPerBeat) {
  const offsets=noteOffsets(notes,secondsPerBeat);
  return notes.flatMap((note,index)=>note.rest?[]:[{midi:note.midi,index,time:offsets[index]}]);
}
export function sampleFor(midi) {
  const sample=Math.max(24,Math.min(96,Math.round(midi/3)*3));
  return {midi:sample,file:`${['C','Ds','Fs','A'][(sample%12)/3]}${Math.floor(sample/12)-1}.mp3`,rate:2**((midi-sample)/12)};
}
export function noteName(note) { return note.rest?'쉼표':`${note.tone.name}${note.tone.octave}`; }
