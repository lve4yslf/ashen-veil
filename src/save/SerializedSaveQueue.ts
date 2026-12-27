/** Ensures run snapshots and meta-profile snapshots can never write concurrently. */
export class SerializedSaveQueue {
  private tail: Promise<void> = Promise.resolve();

  enqueue(job: () => Promise<void>): Promise<void> {
    const result = this.tail.then(job);
    this.tail = result.catch(() => undefined);
    return result;
  }

  flush(): Promise<void> { return this.tail; }
}
