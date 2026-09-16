import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {INTERVALS,sequenceFor,createMelody,randomExercise,sampleFor,noteOffsets} from '../music.js';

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
  for(const octave of [3,4,5])for(const difficulty of ['easy','medium','hard'])for(let tonic=0;tonic<12;tonic++)for(const mode of ['major','minor'])for(const meter of ['3/4','4/4','6/8'])for(const progression of ['IVVI','IiiVI','IviVI']) {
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
      assert.ok(key.scale.includes((note.midi-tonic+12)%12));
      if(i)assert.ok(Math.abs(note.midi-sung[i-1].midi)<=7);
      const name=note.tone.name,accidental=[...name.slice(1)].reduce((sum,c)=>sum+(c==='♯'?1:-1),0);
      assert.equal((note.tone.octave+1)*12+{C:0,D:2,E:4,F:5,G:7,A:9,B:11}[name[0]]+accidental,note.midi);
    });
    if(difficulty==='hard')assert.ok(notes.some(n=>n.beats===.25));
    const offsets=noteOffsets(notes,.5);
    assert.equal(offsets.at(-1)+notes.at(-1).beats*.5,beatsPerBar*4*.5);
    assert.ok(chords.every(c=>c.notes.length===3&&c.notes.every(m=>Number.isFinite(m))));
  }
  assert.equal(count,1944);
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
test('random selection changes the exercise even with repeating RNG',()=>{
  assert.deepEqual(randomExercise(48,0,()=>0),{root:49,interval:0});
  const result=randomExercise(60,4,()=>.99999);
  assert.equal(result.root,71);assert.equal(result.interval,11);
});
