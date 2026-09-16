import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {INTERVALS,sequenceFor,createMelody,randomRoot,playbackEvents,sampleFor,noteOffsets} from '../music.js';

test('four-step intervals and one-note mode preserve the reference',()=>{
  assert.equal(INTERVALS.length,12);assert.equal(INTERVALS[0][0],'단2도');
  assert.deepEqual(sequenceFor(60,4,'both').map(n=>n.midi),[60,64,60,56]);
  assert.equal(sequenceFor(60,4,'both')[3].tone.name,'A♭');
  assert.equal(sequenceFor(62,4,'up')[1].tone.name,'F♯');
  for(let root=36;root<=83;root++)for(const [,,distance] of INTERVALS){
    assert.deepEqual(sequenceFor(root,distance,'both').map(n=>n.midi),[root,root+distance,root,root-distance]);
    assert.deepEqual(sequenceFor(root,distance,'up').map(n=>n.midi),[root,root+distance]);
    assert.deepEqual(sequenceFor(root,distance,'down').map(n=>n.midi),[root,root-distance]);
    assert.deepEqual(sequenceFor(root,distance,'single').map(n=>n.midi),[root]);
  }
});
test('vocal exercises keep key, rhythm, range, spelling and cadence across all settings',()=>{
  let count=0;
  for(const octave of [3,4,5])for(const difficulty of ['easy','medium','hard'])for(let tonic=0;tonic<12;tonic++)for(const mode of ['major','minor'])for(const meter of ['3/4','4/4','6/8'])for(const progression of ['random','IVVI','IiiVI','IviVI']) {
    let seed=++count;const rng=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
    const exercise=createMelody({octave,difficulty,tonic,mode,meter,progression},rng);
    const {notes,key,chords,beatsPerBar}=exercise,low=(octave+1)*12;
    assert.equal(chords.length,4);
    for(let bar=1;bar<=4;bar++)assert.equal(notes.filter(n=>n.bar===bar).reduce((sum,n)=>sum+n.beats,0),beatsPerBar);
    assert.equal(notes[0].midi%12,tonic);assert.equal(notes.at(-1).midi%12,tonic);
    const sung=notes.filter(n=>!n.rest);
    sung.forEach((note,i)=>{
      assert.ok(Number.isFinite(note.midi),JSON.stringify(exercise));
      assert.ok(note.midi>=low&&note.midi<=low+12);
      assert.equal(key.scale.includes((note.midi-tonic+12)%12),!note.chromatic);
      if(note.chromatic)assert.equal(difficulty,'hard');
      assert.equal(note.grace,undefined);
      if(i)assert.ok(Math.abs(note.midi-sung[i-1].midi)<=7);
      const name=note.tone.name,accidental=[...name.slice(1)].reduce((sum,c)=>sum+(c==='♯'?1:-1),0);
      assert.equal((note.tone.octave+1)*12+{C:0,D:2,E:4,F:5,G:7,A:9,B:11}[name[0]]+accidental,note.midi);
    });
    if(difficulty==='hard')assert.ok(notes.some(n=>n.beats===.25));
    const offsets=noteOffsets(notes,.5);
    assert.equal(offsets.at(-1)+notes.at(-1).beats*.5,beatsPerBar*4*.5);
    assert.ok(chords.every(c=>[3,4].includes(c.notes.length)&&c.notes.every(m=>Number.isFinite(m))));
  }
  assert.equal(count,2592);
});
test('rhythmic rests keep time without losing their place',()=>{
  const notes=[{beats:1.5},{beats:.5,rest:true},{beats:.25},{beats:.25},{beats:1.5}];
  assert.deepEqual(noteOffsets(notes,.5),[0,.75,1,1.125,1.25]);
});
test('sample coverage includes every possible keyboard interval and pitch shift',()=>{
  for(let midi=24;midi<=95;midi++){
    const sample=sampleFor(midi);
    assert.ok(existsSync(new URL(`../assets/piano/${sample.file}`,import.meta.url)),sample.file);
    assert.ok(Math.abs(sample.midi-midi)<=1);
    assert.ok(Math.abs(sample.rate*440*2**((sample.midi-69)/12)-440*2**((midi-69)/12))<1e-7);
  }
});
test('random root changes only the pitch, including repeating RNG',()=>{
  assert.equal(randomRoot(48,()=>0),49);
  assert.equal(randomRoot(60,()=>.99999),71);
});
test('advanced practice adds chromatic notes and rhythms inside one octave with varied harmony',()=>{
  const progressions=new Set();
  for(let seed=1;seed<=200;seed++){
    let state=seed;const rng=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
    const exercise=createMelody({},rng),notes=exercise.notes;
    assert.ok(notes.filter(n=>n.chromatic).length>=3);
    assert.ok(notes.every(n=>!n.grace));
    assert.ok(notes.some(n=>n.beats===.25));
    const events=playbackEvents(notes,.5),offsets=noteOffsets(notes,.5);
    assert.equal(events.length,notes.filter(n=>!n.rest).length);
    events.forEach((event,i)=>{
      assert.equal(event.time,offsets[event.index]);
      assert.equal(event.midi,notes[event.index].midi);
      assert.ok(event.time<offsets[event.index]+notes[event.index].beats*.5);
      if(i)assert.ok(event.time>events[i-1].time);
    });
    progressions.add(exercise.chords.map(c=>c.roman).join('-'));
    assert.equal(exercise.chords.at(-1).roman,'I');
  }
  assert.ok(progressions.size>=10,`harmony variants: ${progressions.size}`);
});

test('advanced rhythms reserve syncopation for one middle bar',()=>{
  for(const meter of ['4/4','3/4','6/8'])for(let seed=1;seed<=200;seed++){
    let state=seed;const rng=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
    const {notes}=createMelody({meter},rng),pulse=meter==='6/8'?1.5:1;
    const syncopated=notes.filter(n=>!n.rest&&n.beat%pulse!==0&&n.beat+n.beats>(Math.floor(n.beat/pulse)+1)*pulse);
    assert.equal(syncopated.length,1);
    assert.ok([2,3].includes(syncopated[0].bar));
  }
});
