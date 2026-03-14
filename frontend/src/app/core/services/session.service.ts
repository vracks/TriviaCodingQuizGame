import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface SessionResponse {
  sessionToken: string;
  guestId: string;
  nickname: string;
  eloRating: number;
}

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly TOKEN_KEY = 'tqg_session_token';
  private readonly NICKNAME_KEY = 'tqg_nickname';

  readonly isLoggedIn = signal(false);
  readonly nickname = signal('');

  constructor(private http: HttpClient) {
    this.validateStoredSession();
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  private validateStoredSession(): void {
    const token = this.getToken();
    if (!token) return;

    this.http.get<SessionResponse>('/api/v1/sessions/me').subscribe({
      next: (res) => {
        this.isLoggedIn.set(true);
        this.nickname.set(res.nickname);
      },
      error: () => this.clearLocal(),
    });
  }

  createSession(nickname: string): Observable<SessionResponse> {
    return this.http.post<SessionResponse>('/api/v1/sessions', { nickname }).pipe(
      tap((res) => {
        localStorage.setItem(this.TOKEN_KEY, res.sessionToken);
        localStorage.setItem(this.NICKNAME_KEY, res.nickname);
        this.isLoggedIn.set(true);
        this.nickname.set(res.nickname);
      })
    );
  }

  deleteSession(): void {
    this.http.delete('/api/v1/sessions').subscribe();
    this.clearLocal();
  }

  clearLocal(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.NICKNAME_KEY);
    this.isLoggedIn.set(false);
    this.nickname.set('');
  }
}
