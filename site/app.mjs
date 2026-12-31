import { Lane } from "./queue.mjs";
import { transcript } from "./engine.mjs";

const byId = id => document.getElementById(id);
const cards = new Map();

async function recognize(job, report) {
  const context = new OfflineAudioContext(1, 1, 16000);
  const source = await context.decodeAudioData(await job.file.arrayBuffer());
  const samples = new Float32Array(source.length);
  for (let c=0; c<source.numberOfChannels; c++) {
    const data = source.getChannelData(c);
    for (let i=0; i<data.length; i++) samples[i] += data[i]/source.numberOfChannels;
  }
  const worker = new Worker("./worker.mjs",{type:"module"});
  let timer;
  try {
    return await new Promise((resolve,reject) => {
      const reset = () => {
        clearTimeout(timer);
        timer = setTimeout(()=>reject(Error("Recognition stopped responding. Please retry.")),180000);
      };
      reset();
      worker.onmessage = ({data}) => {
        if (data.id !== job.id) return;
        if (data.error) reject(Error(data.error));
        else if (data.words) resolve(data.words);
        else {reset();report(data.fraction);}
      };
      worker.onerror = e => reject(Error(e.message || "Worker failed"));
      worker.onmessageerror = () => reject(Error("Unreadable worker response"));
      worker.postMessage({id:job.id,language:job.language,samples},[samples.buffer]);
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}

function counter() {
  byId("count").textContent = cards.size ? cards.size + (cards.size===1?" file":" files") : "No files yet";
}
function update(job) {
  if (job.state === "queued") {
    const card = byId("card").content.firstElementChild.cloneNode(true);
    card.querySelector("h2").textContent = job.id + " / " + job.file.name + " · " + job.language;
    card.querySelector("audio").src = URL.createObjectURL(job.file);
    cards.set(job.id,card);
    byId("jobs").append(card);
    counter();
  }
  const el = cards.get(job.id);
  el.querySelector("small").textContent = job.state === "running"
    ? "Transcribing · "+Math.floor(job.fraction*100)+"%" : job.state;
  if (job.state === "queued" || job.state === "running") return;
  const save = el.querySelector("a");
  if (job.state === "done") {
    const text = transcript(job.words);
    el.querySelector("output").textContent = text || "No speech detected.";
    save.href = URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
    save.download = job.id+"-"+job.file.name+".txt";
    save.hidden = false;
  } else {
    el.querySelector("output").textContent = job.error;
  }
  const remove = el.querySelector("button");
  remove.hidden = false;
  remove.onclick = () => {
    const audio=el.querySelector("audio");
    audio.pause();
    URL.revokeObjectURL(audio.src);
    if (save.hasAttribute("href")) URL.revokeObjectURL(save.href);
    cards.delete(job.id);
    el.remove();
    counter();
  };
}

const lane = new Lane(recognize,update);
function enqueue(files) {
  for (const file of files) lane.add(file, byId("language").value);
}
byId("choose").onclick = () => byId("files").click();
byId("files").onchange = e => {enqueue(e.target.files);e.target.value="";};
document.addEventListener("dragover",e=>{e.preventDefault();byId("drop").classList.add("over");});
document.addEventListener("dragleave",()=>byId("drop").classList.remove("over"));
document.addEventListener("drop",e=>{
  e.preventDefault();
  byId("drop").classList.remove("over");
  enqueue(e.dataTransfer.files);
});
