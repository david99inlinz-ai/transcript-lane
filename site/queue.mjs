export class Lane {
  #next = 0;
  #running = false;
  #waiting = [];
  constructor(run, refresh) {
    this.run = run;
    this.refresh = refresh;
  }
  add(file, language) {
    const job = {id:++this.#next, file, language, state:"queued", fraction:0};
    this.#waiting.push(job);
    this.refresh(job);
    void this.#pump();
    return job;
  }
  async #pump() {
    if (this.#running) return;
    this.#running = true;
    try {
      while (this.#waiting.length) {
        const job = this.#waiting.shift();
        job.state = "running";
        this.refresh(job);
        try {
          const words = await this.run(job, fraction => {
            if (job.state !== "running") return;
            job.fraction = Math.min(0.99, fraction);
            this.refresh(job);
          });
          Object.assign(job, {state:"done", fraction:1, words});
        } catch (error) {
          Object.assign(job, {state:"failed", error:String(error.message || error)});
        }
        this.refresh(job);
      }
    } finally { this.#running = false; }
  }
}
