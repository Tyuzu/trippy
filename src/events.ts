type Listener<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<string, Set<Listener<any>>>();

  on<T>(event: string, listener: Listener<T>): () => void {
    const set = this.listeners.get(event) ?? new Set();
    set.add(listener as Listener<any>);
    this.listeners.set(event, set);
    return () => this.off(event, listener);
  }

  once<T>(event: string, listener: Listener<T>): () => void {
    const off = this.on(event, (payload) => {
      off();
      listener(payload as any);
    });
    return off;
  }

  off<T>(event: string, listener: Listener<T>): void {
    const set = this.listeners.get(event);
    if (!set) {
      return;
    }
    set.delete(listener as Listener<any>);
    if (set.size === 0) {
      this.listeners.delete(event);
    }
  }

  emit<T>(event: string, payload: T): void {
    const set = this.listeners.get(event);
    if (!set) {
      return;
    }
    for (const listener of [...set]) {
      listener(payload as any);
    }
  }
}

export const bus = new EventBus();
