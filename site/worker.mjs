import { createEngine } from "./engine.mjs";

async function read(file) {
  const response = await fetch("./runtime/"+file);
  if (!response.ok) throw Error("Missing "+file+". Run prepare.py for this language.");
  return new Uint8Array(await response.arrayBuffer());
}
self.onmessage = async ({data:{id,language,samples}}) => {
  try {
    const recognize = await createEngine(read, language);
    const words = recognize(samples, fraction => postMessage({id,fraction}));
    postMessage({id,words});
  } catch (error) {
    postMessage({id,error:String(error.message || error)});
  }
};
