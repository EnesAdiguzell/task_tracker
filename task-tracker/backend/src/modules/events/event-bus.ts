import { EventEmitter } from 'node:events';
import type { TaskEventPayload } from './events.types.js';

interface EventMap {
  task: TaskEventPayload;
}

type Listener<K extends keyof EventMap> = (payload: EventMap[K]) => void;

class TypedEventBus {
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(50);
  }

  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    this.emitter.emit(event, payload);
  }

  on<K extends keyof EventMap>(event: K, listener: Listener<K>): void {
    this.emitter.on(event, listener);
  }

  off<K extends keyof EventMap>(event: K, listener: Listener<K>): void {
    this.emitter.off(event, listener);
  }
}

export const eventBus = new TypedEventBus();
export type EventBus = TypedEventBus;
