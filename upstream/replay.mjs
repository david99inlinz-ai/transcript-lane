// Exercise the two actual browser handlers at the pinned revision, without a DOM or a model.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { strict as assert } from "node:assert";
const html = readFileSync(process.argv[2], "utf8");
const slice = (from, to) => {
  const a = html.indexOf(from), b = html.indexOf(to, a);
  assert(a >= 0 && b > a);
  return html.slice(a, b);
};
const elements = {};
const sent = [];
const ui = id => elements[id] ??= { style: {}, dataset: {}, value: '0' };
const mock = {
  $:ui, ready:true, recording:null, fileMode:false,
  URL:{ createObjectURL:f=>f.name, revokeObjectURL(){} },
  renderFrozen(){}, show(){}, status(){}, esc:x=>x, langName:x=>x,
  AudioContext:class {decodeAudioData(){return {duration:1}} close(){}},
  OfflineAudioContext:class {
    createBufferSource(){return {connect(){},start(){}}}
    startRendering(){return {getChannelData:()=>new Float32Array(16000)}}
  },
  auto:()=>false, theLang:()=>'en', MODELS:[{file:'en.tzf'}],
  getModel:async()=>{}, code:()=> 'en', worker:{postMessage:m=>sent.push(m.type)},
  paras:[[]], paraSrc:[null], openW:[], tail:[]
};
runInNewContext(slice('function clearText()', '// the language to recognize in:') + '\n' +
  slice('async function transcribeFile(f)', '$("file").onchange'), mock);
const input = name => ({name, type:'audio/wav', arrayBuffer:async()=>new ArrayBuffer(8)});
await mock.transcribeFile(input('A.wav'));
await mock.transcribeFile(input('B.wav'));
mock.onWorker({data:{type:'events',ev:[{type:'commit',words:[{text:'words from A'}]}]}});
console.log(JSON.stringify({requests:sent,player:ui('player').src,text:mock.paras[0][0].text}));
assert.equal(ui('player').src,'A.wav','First transcript attached to wrong player');
assert.deepEqual(sent,['file']);
mock.onWorker({data:{type:'filedone',lang:'en',rtf:1}});
await mock.transcribeFile(input('B.wav'));
assert.equal(ui('player').src,'B.wav');
assert.deepEqual(sent,['file','file']);
