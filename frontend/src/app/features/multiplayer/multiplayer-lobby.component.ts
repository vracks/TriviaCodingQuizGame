import { Component, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { WebSocketService } from '../../core/services/websocket.service';
import { SessionService } from '../../core/services/session.service';
import { Subscription } from 'rxjs';

interface MatchmakingMessage {
  type: 'QUEUED' | 'MATCHED' | 'TIMEOUT' | 'CANCELLED';
  position?: number;
  roomId?: string;
  opponent?: { nickname: string; elo: number };
}

@Component({
  selector: 'app-multiplayer-lobby',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="lobby">
      @if (state() === 'idle') {
        <div class="lobby-intro">
          <div class="battle-icon">VS</div>
          <h1>1v1 Battle</h1>
          <p class="subtitle">Test your skills against another developer in real-time!</p>

          <div class="rules">
            <div class="rule"><span class="rule-icon">&#9201;</span> 10 questions, 20 seconds each</div>
            <div class="rule"><span class="rule-icon">&#9889;</span> Faster answers earn more points</div>
            <div class="rule"><span class="rule-icon">&#127942;</span> ELO rating changes based on result</div>
          </div>

          <button class="find-btn" (click)="findMatch()">Find Opponent</button>
        </div>
      } @else if (state() === 'connecting') {
        <div class="searching">
          <div class="spinner"></div>
          <p>Connecting to server...</p>
        </div>
      } @else if (state() === 'searching') {
        <div class="searching">
          <div class="spinner"></div>
          <h2>Searching for Opponent...</h2>
          <p class="search-info">Queue position: {{ queuePosition() }}</p>
          <p class="search-timer">{{ searchTime() }}s elapsed</p>
          <button class="cancel-btn" (click)="cancelSearch()">Cancel</button>
        </div>
      } @else if (state() === 'matched') {
        <div class="matched">
          <h2>Opponent Found!</h2>
          <div class="vs-display">
            <div class="player">
              <div class="player-avatar">{{ sessionService.nickname().charAt(0).toUpperCase() }}</div>
              <span class="player-name">{{ sessionService.nickname() }}</span>
            </div>
            <span class="vs-text">VS</span>
            <div class="player">
              <div class="player-avatar opponent">{{ opponentName().charAt(0).toUpperCase() }}</div>
              <span class="player-name">{{ opponentName() }}</span>
              <span class="player-elo">{{ opponentElo() }} ELO</span>
            </div>
          </div>
          <p class="redirect-msg">Entering game room...</p>
        </div>
      } @else if (state() === 'timeout') {
        <div class="timeout">
          <h2>Search Timed Out</h2>
          <p>No opponent found. Try again?</p>
          <button class="find-btn" (click)="findMatch()">Try Again</button>
        </div>
      } @else if (state() === 'error') {
        <div class="timeout">
          <h2>Connection Error</h2>
          <p>{{ errorMessage() }}</p>
          <button class="find-btn" (click)="findMatch()">Retry</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .lobby { max-width: 600px; margin: 0 auto; text-align: center; }

    .lobby-intro {
      .battle-icon {
        display: inline-block; font-size: 3rem; font-weight: 900;
        background: linear-gradient(135deg, #ef4444, #f59e0b);
        -webkit-background-clip: text; -webkit-text-fill-color: transparent;
        margin-bottom: 1rem;
      }
      h1 { font-size: 2rem; margin: 0 0 0.5rem; }
      .subtitle { color: #94a3b8; margin-bottom: 2rem; }
    }

    .rules {
      display: flex; flex-direction: column; gap: 0.75rem;
      background: #1e293b; padding: 1.5rem; border-radius: 1rem; margin-bottom: 2rem;
      text-align: left;
      .rule {
        display: flex; align-items: center; gap: 0.75rem; color: #cbd5e1;
        .rule-icon { font-size: 1.3rem; }
      }
    }

    .find-btn {
      padding: 1rem 3rem; font-size: 1.2rem; font-weight: 700; border: none;
      border-radius: 0.75rem; cursor: pointer; color: white;
      background: linear-gradient(135deg, #ef4444, #f59e0b);
      transition: transform 0.2s;
      &:hover { transform: scale(1.05); }
    }

    .searching {
      padding: 3rem 0;
      h2 { margin-bottom: 0.5rem; }
      .search-info { color: #94a3b8; }
      .search-timer { color: #64748b; font-size: 0.9rem; }
    }

    .spinner {
      width: 60px; height: 60px; margin: 0 auto 1.5rem;
      border: 4px solid #334155; border-top-color: #38bdf8;
      border-radius: 50%; animation: spin 1s linear infinite;
    }

    .cancel-btn {
      margin-top: 1.5rem; padding: 0.6rem 2rem; background: #334155; border: none;
      border-radius: 0.5rem; color: #e2e8f0; cursor: pointer; font-size: 1rem;
      &:hover { background: #475569; }
    }

    .matched {
      padding: 2rem 0;
      h2 { color: #4ade80; margin-bottom: 2rem; }
      .redirect-msg { color: #94a3b8; margin-top: 1.5rem; animation: pulse 1.5s infinite; }
    }

    .vs-display {
      display: flex; align-items: center; justify-content: center; gap: 2rem;
      .player { display: flex; flex-direction: column; align-items: center; gap: 0.5rem; }
      .player-avatar {
        width: 60px; height: 60px; border-radius: 50%;
        background: linear-gradient(135deg, #6366f1, #8b5cf6);
        display: flex; align-items: center; justify-content: center;
        font-size: 1.5rem; font-weight: 700;
        &.opponent { background: linear-gradient(135deg, #ef4444, #f59e0b); }
      }
      .player-name { font-weight: 600; }
      .player-elo { font-size: 0.8rem; color: #64748b; }
      .vs-text { font-size: 2rem; font-weight: 900; color: #475569; }
    }

    .timeout {
      padding: 3rem 0;
      h2 { margin-bottom: 0.5rem; }
      p { color: #94a3b8; margin-bottom: 1.5rem; }
    }

    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
  `]
})
export class MultiplayerLobbyComponent implements OnInit, OnDestroy {
  state = signal<'idle' | 'connecting' | 'searching' | 'matched' | 'timeout' | 'error'>('idle');
  queuePosition = signal(0);
  searchTime = signal(0);
  opponentName = signal('');
  opponentElo = signal(0);
  errorMessage = signal('');

  private sub?: Subscription;
  private searchInterval: any;

  constructor(
    private ws: WebSocketService,
    public sessionService: SessionService,
    private router: Router,
  ) {}

  ngOnInit() {}

  ngOnDestroy() {
    clearInterval(this.searchInterval);
    this.sub?.unsubscribe();
    if (this.state() === 'searching') {
      this.ws.send('/app/matchmaking/cancel');
    }
    this.ws.disconnect();
  }

  async findMatch() {
    this.state.set('connecting');
    try {
      await this.ws.connect();
    } catch {
      this.state.set('error');
      this.errorMessage.set('Could not connect to server. Please try again.');
      return;
    }

    // Subscribe to matchmaking queue
    const token = this.sessionService.getToken();
    this.sub = this.ws.subscribe<MatchmakingMessage>(`/user/${token}/queue/matchmaking`).subscribe(msg => {
      switch (msg.type) {
        case 'QUEUED':
          this.state.set('searching');
          this.queuePosition.set(msg.position ?? 0);
          this.startSearchTimer();
          break;
        case 'MATCHED':
          clearInterval(this.searchInterval);
          this.state.set('matched');
          this.opponentName.set(msg.opponent?.nickname ?? 'Unknown');
          this.opponentElo.set(msg.opponent?.elo ?? 1200);
          setTimeout(() => {
            this.router.navigate(['/multiplayer/game', msg.roomId]);
          }, 2000);
          break;
        case 'TIMEOUT':
          clearInterval(this.searchInterval);
          this.state.set('timeout');
          break;
        case 'CANCELLED':
          clearInterval(this.searchInterval);
          this.state.set('idle');
          break;
      }
    });

    this.ws.send('/app/matchmaking/join');
  }

  cancelSearch() {
    clearInterval(this.searchInterval);
    this.ws.send('/app/matchmaking/cancel');
    this.state.set('idle');
  }

  private startSearchTimer() {
    this.searchTime.set(0);
    clearInterval(this.searchInterval);
    this.searchInterval = setInterval(() => {
      this.searchTime.set(this.searchTime() + 1);
    }, 1000);
  }
}
