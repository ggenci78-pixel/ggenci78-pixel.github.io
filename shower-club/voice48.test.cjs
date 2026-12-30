'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const source=require('node:fs').readFileSync(__dirname+'/input.js','utf8')
  .replace('return class LiveInput{','return VoiceInput;class LiveInput{');
// Exercise the production analyser and session setup without browser hardware.
async function fixture(fps=30){
  const track={enabled:true,muted:false,readyState:'live',addEventListener(){},stop(){}};
  const spectrum=new Float32Array(1024);
  class AudioContext{
    constructor(){this.state='running';this.sampleRate=48000}
    createMediaStreamSource(){return {connect(){},disconnect(){}}}
    createAnalyser(){return {frequencyBinCount:1024,getFloatFrequencyData(bins){bins.set(spectrum)}}}
    async close(){}
  }
  const mediaDevices={async getUserMedia(){return {getTracks:()=>[track]}}};
  const VoiceInput=new Function('window','navigator',source+';return LiveInput')({AudioContext},{mediaDevices});
  const meter=new VoiceInput();
  assert.equal(await meter.start(),true);
  // Keep summed band power constant as we vary the number of occupied bins.
  function feed(db,seconds,n=3){
    spectrum.fill(-Infinity);spectrum.fill(db-10*Math.log10(n),10,10+n);
    for(let i=0;i<Math.round(seconds*fps);i++)meter.read(1/fps);
    return meter.level
  }
  return {meter,feed,track}
}
test('a sustained soft vowel keeps its level after several seconds',async()=>{
  for(const fps of [15,30,60]){
    for(const [room,note] of [[-70,-48],[-52,-36]]){
      const {meter,feed}=await fixture(fps);
      assert.equal(feed(room,4,128),0);
      const start=feed(note,.45),held=feed(note,5);
      assert(start>.32&&held>.32&&Math.abs(start-held)<.04);
      assert.equal(feed(-Infinity,.8),0);
      assert(feed(note,.45)>.30);
      meter.stop()
    }
  }
});
test('quiet, environmental noise and a muted track do not create a sustained wave',async()=>{
  const {meter,feed,track}=await fixture();
  assert.equal(feed(-Infinity,2),0);
  assert.equal(feed(-58,2),0);
  assert.equal(feed(-49,3,128),0);
  assert.equal(feed(-46,1,128),0);
  assert(feed(-32,1)>.38);
  track.muted=true;assert.equal(feed(-20,3),0);meter.stop()
});
test('contrasting syllables retain dynamics, headroom and separated pauses',async()=>{
  const {meter,feed}=await fixture();
  feed(-70,1);
  const light=feed(-48,.38),medium=feed(-36,.38),strong=feed(-24,.35);
  assert(light>.30&&medium>light+.12&&strong>medium+.06);
  assert(Math.abs(strong-.802)<.01);
  assert(feed(-14,.35)>strong+.09);
  assert(feed(-70,.28)<.04);
  assert(feed(-48,.35)>0&&meter.level<medium);
  meter.stop();assert.equal(meter.read(.1),0)
});
test('the original file meter stays independent of microphone scaling',async()=>{
  const {meter,feed}=await fixture();
  delete meter.session.micRange;
  feed(-70,4);
  assert(Math.abs(feed(-48,.3)-.158)<.005);
  assert(Math.abs(feed(-24,.45)-.802)<.005);
  meter.stop()
});
