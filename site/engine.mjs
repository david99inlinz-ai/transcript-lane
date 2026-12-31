// Transcript Lane • file-only adapter to the Apache-2.0 tinyasr WASM C API.
// Based on dkaraush/tinyasr web/index.html, rewritten for isolated file jobs.
export const models = {
  en: "en-ru-uk", ru: "en-ru-uk", uk: "en-ru-uk",
  "zh-Hans": "zh", "zh-Hant": "zh", ko: "ko"
};

export async function createEngine(read, lang) {
  if (!Object.hasOwn(models, lang)) throw Error("Unsupported language");
  const [wasm, vad, weights] = await Promise.all([
    read("tinyasr.wasm"), read("silero_vad.onnx"), read(models[lang] + ".tzf")
  ]);
  const { instance } = await WebAssembly.instantiate(wasm, {env:{now:()=>performance.now()/1000}});
  const x = instance.exports;
  const decoder = new TextDecoder();
  function string(ptr) {
    if (!ptr) return "";
    const bytes = new Uint8Array(x.memory.buffer);
    const end = bytes.indexOf(0, ptr);
    if (end < 0) throw Error("Incomplete engine response");
    return decoder.decode(bytes.subarray(ptr, end));
  }
  function using(bytes, fn) {
    const p = x.tinyasr_alloc(bytes.byteLength);
    if (!p) throw Error("Insufficient WASM memory");
    try {
      new Uint8Array(x.memory.buffer, p, bytes.byteLength).set(bytes);
      return fn(p, bytes.byteLength);
    } finally { x.tinyasr_dealloc(p, bytes.byteLength); }
  }
  function handle(open) {
    return using(new Uint8Array(512), (err,n) => {
      const ptr = open(err,n);
      if (!ptr) throw Error(string(err) || "Cannot start recognition");
      return ptr;
    });
  }
  const model = using(weights, (w,n) => using(vad, (v,k) =>
    handle((err,size) => x.tinyasr_load(w,n,v,k,err,size))));
  return (samples, progress=()=>{}) => {
    if (!(samples instanceof Float32Array) || !samples.length) throw Error("No audio samples");
    const file = using(new TextEncoder().encode(lang+"\0"), p =>
      handle((err,n) => x.tinyasr_file_new(model,p,1,err,n)));
    const words = [];
    const drain = () => {
      for (let r; (r=x.tinyasr_file_next(file));) {
        for (const word of JSON.parse(string(r))) words.push(word);
      }
    };
    try {
      for (let offset=0; offset<samples.length; offset+=80000) {
        const part = samples.subarray(offset,offset+80000);
        using(new Uint8Array(part.buffer,part.byteOffset,part.byteLength),
          p => x.tinyasr_file_push(file,p,part.length));
        drain();
        progress((offset+part.length)/samples.length);
      }
      x.tinyasr_file_finish(file);
      drain();
      return words;
    } finally { x.tinyasr_file_free(file); }
  };
}

export function transcript(words) {
  return words.map((w,i) => (i && !w.join && !w.text.startsWith("\n") &&
    !words[i-1].text.endsWith("\n") ? " " : "")+w.text).join("");
}
