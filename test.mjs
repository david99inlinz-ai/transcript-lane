import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Lane } from "./site/queue.mjs";
import { createEngine, transcript } from "./site/engine.mjs";

test("two overlapping submissions with identical names keep separate words and audio", async () => {
  const runs = [], late = [];
  const lane = new Lane((job, progress) => new Promise(resolve => {
    runs.push({job,resolve});
    late.push(progress);
  }), () => {});
  const a = lane.add({name:"take.wav",source:"A"},"en");
  const b = lane.add({name:"take.wav",source:"B"},"ko");
  assert.equal(runs.length,1);
  assert.equal(b.state,"queued");
  runs[0].resolve([{text:"first"}]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(runs.length,2);
  assert.equal(runs[1].job.language,"ko");
  late[0](0.1);
  assert.equal(a.fraction,1);
  assert.equal(b.fraction,0);
  runs[1].resolve([{text:"second"}]);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual([a.file.source,transcript(a.words),b.file.source,transcript(b.words)],
                   ["A","first","B","second"]);
});

test("a failed decode releases the lane", async () => {
  const lane = new Lane(async job => {
    if (job.file === "bad") throw Error("bad data");
    return [];
  },()=>{});
  const bad = lane.add("bad","en"), good = lane.add("ok","en");
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(bad.state,"failed");
  assert.equal(good.state,"done");
});

test("joined words and paragraph boundaries", () => {
  assert.equal(transcript([{text:"你"},{text:"好",join:true},{text:"\n"},{text:"Hello"}]),"你好\nHello");
});

if (process.argv.includes("--engine")) {
  for (const lang of ["en","zh-Hans","ko"]) {
    test("pinned engine accepts 16 kHz silence twice: "+lang,async()=>{
      const recognize = await createEngine(file=>readFile(new URL("./site/runtime/"+file,import.meta.url)),lang);
      for(let i=0;i<2;i++) assert.deepEqual(recognize(new Float32Array(32000)),[]);
      assert.throws(()=>recognize(new Float32Array()),/No audio/);
    });
  }
}
