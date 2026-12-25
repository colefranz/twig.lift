export interface SerialQueue {
  enqueue<T>(task: () => Promise<T> | T): Promise<T>;
  readonly pending: number;
}

export function createSerialQueue(): SerialQueue {
  let tail: Promise<void> = Promise.resolve();
  let pendingCount = 0;

  return {
    enqueue<T>(task: () => Promise<T> | T): Promise<T> {
      pendingCount += 1;
      const result = tail.then(task);
      tail = result.then(
        () => {
          pendingCount -= 1;
        },
        () => {
          pendingCount -= 1;
        },
      );
      return result;
    },
    get pending() {
      return pendingCount;
    },
  };
}
