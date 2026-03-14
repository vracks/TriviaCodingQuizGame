import { Injectable, signal } from '@angular/core';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import { SessionService } from './session.service';
import { Observable, Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class WebSocketService {
  private client: Client | null = null;
  private subscriptions = new Map<string, StompSubscription>();

  connected = signal(false);

  constructor(private sessionService: SessionService) {}

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const token = this.sessionService.getToken();
      if (!token) {
        reject(new Error('No session token'));
        return;
      }

      this.client = new Client({
        brokerURL: undefined,
        webSocketFactory: () => new WebSocket(`ws://${window.location.host}/ws/websocket`),
        connectHeaders: { 'X-Session-Token': token },
        reconnectDelay: 5000,
        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,
        onConnect: () => {
          this.connected.set(true);
          resolve();
        },
        onStompError: (frame) => {
          console.error('STOMP error', frame);
          this.connected.set(false);
          reject(new Error(frame.headers['message'] || 'STOMP error'));
        },
        onWebSocketClose: () => {
          this.connected.set(false);
        }
      });

      this.client.activate();
    });
  }

  disconnect(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    this.subscriptions.clear();
    this.client?.deactivate();
    this.client = null;
    this.connected.set(false);
  }

  subscribe<T = any>(destination: string): Observable<T> {
    const subject = new Subject<T>();

    if (!this.client?.connected) {
      console.error('WebSocket not connected');
      return subject.asObservable();
    }

    const sub = this.client.subscribe(destination, (message: IMessage) => {
      try {
        subject.next(JSON.parse(message.body) as T);
      } catch {
        subject.next(message.body as unknown as T);
      }
    });

    this.subscriptions.set(destination, sub);
    return subject.asObservable();
  }

  unsubscribe(destination: string): void {
    const sub = this.subscriptions.get(destination);
    if (sub) {
      sub.unsubscribe();
      this.subscriptions.delete(destination);
    }
  }

  send(destination: string, body: any = {}): void {
    if (!this.client?.connected) {
      console.error('WebSocket not connected');
      return;
    }

    this.client.publish({
      destination,
      headers: { 'X-Session-Token': this.sessionService.getToken() || '' },
      body: JSON.stringify(body)
    });
  }
}
