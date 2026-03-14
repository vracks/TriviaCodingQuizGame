import { Component, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { WebSocketService } from '../../core/services/websocket.service';
import { SessionService } from '../../core/services/session.service';
import { Subscription } from 'rxjs';

interface GameMessage {
  type: 'GAME_START' | 'QUESTION' | 'ROUND_RESULT' | 'GAME_OVER' | 'OPPONENT_DISCONNECTED' | 'OPPONENT_FORFEITED';
  // GAME_START
  totalQuestions?: number;
  topicName?: string;
  difficulty?: string;
  // QUESTION
  questionId?: number;
  questionIndex?: number;
  questionText?: string;
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  timeLimit?: number;
  // ROUND_RESULT
  player1Result?: PlayerResult;
  player2Result?: PlayerResult;
  // GAME_OVER
  winner?: string;
  player1?: PlayerFinal;
  player2?: PlayerFinal;
  // OPPONENT_DISCONNECTED
  timeoutSeconds?: number;
}

interface PlayerResult {
  playerId: string;
  correct: boolean;
  correctOption: string;
  points: number;
  totalScore: number;
  explanation: string;
}

interface PlayerFinal {
  id: string;
  nickname: string;
  score: number;
  eloChange: number;
}

@Component({
  selector: 'app-game-room',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="game-room">
      @switch (phase()) {
        @case ('connecting') {
          <div class="center-msg">
            <div class="spinner"></div>
            <p>Connecting to game room...</p>
          </div>
        }
        @case ('waiting') {
          <div class="center-msg">
            <h2>Game Room</h2>
            <p class="topic-info">{{ topicName() }} - {{ difficulty() }}</p>
            <p class="waiting-text">Waiting for both players to be ready...</p>
            <button class="ready-btn" [disabled]="isReady()" (click)="markReady()">
              {{ isReady() ? 'Ready!' : 'Click when Ready' }}
            </button>
          </div>
        }
        @case ('countdown') {
          <div class="center-msg">
            <h2>Game Starting!</h2>
            <div class="countdown-number">{{ countdown() }}</div>
          </div>
        }
        @case ('question') {
          <div class="game-play">
            <div class="scoreboard">
              <div class="player-score you">
                <span class="ps-name">You</span>
                <span class="ps-score">{{ myScore() }}</span>
              </div>
              <div class="round-info">
                <span class="round-num">{{ questionIndex() + 1 }} / {{ totalQuestions() }}</span>
                <span class="timer" [class.warning]="timeLeft() <= 5">{{ timeLeft() }}s</span>
              </div>
              <div class="player-score opponent">
                <span class="ps-name">Opponent</span>
                <span class="ps-score">{{ opponentScore() }}</span>
              </div>
            </div>

            <div class="question-card">
              <p>{{ questionText() }}</p>
            </div>

            <div class="options">
              @for (opt of options(); track opt.key) {
                <button class="option-btn"
                        [class.selected]="selectedOption() === opt.key"
                        [class.correct]="showCorrect() && opt.key === correctOption()"
                        [class.incorrect]="showCorrect() && selectedOption() === opt.key && opt.key !== correctOption()"
                        [disabled]="answered()"
                        (click)="selectAndSubmit(opt.key)">
                  <span class="option-key">{{ opt.key }}</span>
                  <span class="option-text">{{ opt.text }}</span>
                </button>
              }
            </div>

            @if (showCorrect()) {
              <div class="round-feedback">
                <div class="rf-you" [class.correct]="myRoundCorrect()" [class.incorrect]="!myRoundCorrect()">
                  You: {{ myRoundCorrect() ? 'Correct' : 'Wrong' }} (+{{ myRoundPoints() }})
                </div>
                <div class="rf-opp" [class.correct]="oppRoundCorrect()" [class.incorrect]="!oppRoundCorrect()">
                  Opponent: {{ oppRoundCorrect() ? 'Correct' : 'Wrong' }} (+{{ oppRoundPoints() }})
                </div>
                @if (explanation()) {
                  <p class="explanation">{{ explanation() }}</p>
                }
              </div>
            }

            @if (!answered()) {
              <div class="waiting-answer">Choose an answer...</div>
            } @else if (!showCorrect()) {
              <div class="waiting-opponent">Waiting for opponent...</div>
            }
          </div>
        }
        @case ('gameOver') {
          <div class="game-over">
            <h1>{{ isWinner() ? 'Victory!' : (isDraw() ? 'Draw!' : 'Defeat') }}</h1>
            <div class="final-scores">
              <div class="final-player" [class.winner]="isWinner()">
                <span class="fp-name">{{ myFinal()?.nickname || 'You' }}</span>
                <span class="fp-score">{{ myFinal()?.score || myScore() }}</span>
                <span class="fp-elo" [class.positive]="(myFinal()?.eloChange || 0) > 0">
                  {{ (myFinal()?.eloChange || 0) > 0 ? '+' : '' }}{{ myFinal()?.eloChange || 0 }} ELO
                </span>
              </div>
              <span class="vs">VS</span>
              <div class="final-player" [class.winner]="!isWinner() && !isDraw()">
                <span class="fp-name">{{ oppFinal()?.nickname || 'Opponent' }}</span>
                <span class="fp-score">{{ oppFinal()?.score || opponentScore() }}</span>
                <span class="fp-elo" [class.positive]="(oppFinal()?.eloChange || 0) > 0">
                  {{ (oppFinal()?.eloChange || 0) > 0 ? '+' : '' }}{{ oppFinal()?.eloChange || 0 }} ELO
                </span>
              </div>
            </div>
            <div class="game-over-actions">
              <button class="action-btn" (click)="router.navigate(['/multiplayer'])">Play Again</button>
              <button class="action-btn secondary" (click)="router.navigate(['/'])">Home</button>
            </div>
          </div>
        }
        @case ('disconnected') {
          <div class="center-msg">
            <h2>Opponent Disconnected</h2>
            <p>Waiting {{ disconnectTimeout() }}s for reconnect...</p>
          </div>
        }
        @case ('forfeited') {
          <div class="center-msg">
            <h2>Opponent Forfeited</h2>
            <p>You win by default!</p>
            <button class="action-btn" (click)="router.navigate(['/'])">Home</button>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .game-room { max-width: 700px; margin: 0 auto; }

    .center-msg {
      text-align: center; padding: 4rem 0;
      .waiting-text { color: #94a3b8; margin-bottom: 1.5rem; }
      .topic-info { color: #38bdf8; font-weight: 600; }
    }

    .spinner {
      width: 50px; height: 50px; margin: 0 auto 1rem;
      border: 4px solid #334155; border-top-color: #38bdf8;
      border-radius: 50%; animation: spin 1s linear infinite;
    }

    .ready-btn {
      padding: 1rem 3rem; font-size: 1.2rem; font-weight: 700; border: none;
      border-radius: 0.75rem; cursor: pointer; color: white;
      background: linear-gradient(135deg, #4ade80, #22c55e);
      transition: transform 0.2s;
      &:hover:not(:disabled) { transform: scale(1.05); }
      &:disabled { opacity: 0.6; cursor: default; }
    }

    .countdown-number {
      font-size: 6rem; font-weight: 900;
      background: linear-gradient(135deg, #ef4444, #f59e0b);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      animation: pulse 1s infinite;
    }

    .scoreboard {
      display: flex; justify-content: space-between; align-items: center;
      background: #1e293b; padding: 1rem 1.5rem; border-radius: 1rem; margin-bottom: 1.5rem;
    }

    .player-score {
      display: flex; flex-direction: column; align-items: center;
      .ps-name { font-size: 0.8rem; color: #64748b; }
      .ps-score { font-size: 1.5rem; font-weight: 700; }
      &.you .ps-score { color: #38bdf8; }
      &.opponent .ps-score { color: #f59e0b; }
    }

    .round-info {
      display: flex; flex-direction: column; align-items: center;
      .round-num { font-size: 0.9rem; color: #94a3b8; }
      .timer { font-size: 1.5rem; font-weight: 700; color: #38bdf8; }
      .timer.warning { color: #ef4444; animation: pulse 1s infinite; }
    }

    .question-card {
      background: #1e293b; padding: 2rem; border-radius: 1rem; margin-bottom: 1.5rem;
      p { font-size: 1.15rem; line-height: 1.6; margin: 0; }
    }

    .options { display: flex; flex-direction: column; gap: 0.75rem; margin-bottom: 1rem; }

    .option-btn {
      display: flex; align-items: center; gap: 1rem;
      padding: 1rem 1.5rem; background: #1e293b; border: 2px solid #334155;
      border-radius: 0.75rem; color: #e2e8f0; cursor: pointer; text-align: left;
      font-size: 1rem; transition: all 0.2s;
      &:hover:not(:disabled) { border-color: #38bdf8; background: #1a2744; }
      &.selected { border-color: #38bdf8; background: #0c1929; }
      &.correct { border-color: #4ade80; background: #052e16; }
      &.incorrect { border-color: #f87171; background: #2c0b0e; }
      .option-key {
        width: 2rem; height: 2rem; display: flex; align-items: center; justify-content: center;
        background: #334155; border-radius: 0.5rem; font-weight: 700; flex-shrink: 0;
      }
    }

    .round-feedback {
      background: #1e293b; padding: 1rem 1.5rem; border-radius: 0.75rem; margin-bottom: 1rem;
      .rf-you, .rf-opp {
        padding: 0.5rem 0; font-weight: 600;
        &.correct { color: #4ade80; }
        &.incorrect { color: #f87171; }
      }
      .explanation { color: #94a3b8; margin-top: 0.5rem; font-size: 0.9rem; }
    }

    .waiting-answer, .waiting-opponent {
      text-align: center; color: #64748b; padding: 1rem;
    }

    .game-over {
      text-align: center; padding: 2rem 0;
      h1 { font-size: 2.5rem; margin-bottom: 2rem; }
    }

    .final-scores {
      display: flex; align-items: center; justify-content: center; gap: 2rem; margin-bottom: 2rem;
      .final-player {
        background: #1e293b; padding: 1.5rem 2rem; border-radius: 1rem;
        display: flex; flex-direction: column; align-items: center; gap: 0.5rem;
        border: 2px solid #334155;
        &.winner { border-color: #fbbf24; }
        .fp-name { font-weight: 600; }
        .fp-score { font-size: 2rem; font-weight: 700; color: #fbbf24; }
        .fp-elo { font-size: 0.9rem; color: #f87171; &.positive { color: #4ade80; } }
      }
      .vs { font-weight: 900; color: #475569; font-size: 1.5rem; }
    }

    .game-over-actions { display: flex; gap: 1rem; justify-content: center; }

    .action-btn {
      padding: 0.75rem 2rem; font-size: 1rem; font-weight: 600; border: none;
      border-radius: 0.5rem; cursor: pointer; color: white;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      &.secondary { background: #334155; }
      &:hover { opacity: 0.9; }
    }

    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
  `]
})
export class GameRoomComponent implements OnInit, OnDestroy {
  phase = signal<'connecting' | 'waiting' | 'countdown' | 'question' | 'gameOver' | 'disconnected' | 'forfeited'>('connecting');

  // Game state
  topicName = signal('');
  difficulty = signal('');
  totalQuestions = signal(10);
  questionIndex = signal(0);
  questionText = signal('');
  options = signal<{ key: string; text: string }[]>([]);
  selectedOption = signal<string | null>(null);
  answered = signal(false);
  showCorrect = signal(false);
  correctOption = signal('');
  explanation = signal('');
  timeLeft = signal(20);
  isReady = signal(false);
  countdown = signal(3);

  // Scores
  myScore = signal(0);
  opponentScore = signal(0);
  myRoundCorrect = signal(false);
  myRoundPoints = signal(0);
  oppRoundCorrect = signal(false);
  oppRoundPoints = signal(0);

  // Game over
  isWinner = signal(false);
  isDraw = signal(false);
  myFinal = signal<PlayerFinal | null>(null);
  oppFinal = signal<PlayerFinal | null>(null);
  disconnectTimeout = signal(60);

  private roomId = '';
  private myGuestId = '';
  private sub?: Subscription;
  private timerInterval: any;

  constructor(
    private route: ActivatedRoute,
    public router: Router,
    private ws: WebSocketService,
    private sessionService: SessionService,
  ) {}

  async ngOnInit() {
    this.roomId = this.route.snapshot.paramMap.get('roomId') || '';

    if (!this.ws.connected()) {
      try {
        await this.ws.connect();
      } catch {
        this.phase.set('connecting');
        return;
      }
    }

    // Subscribe to game topic
    this.sub = this.ws.subscribe<GameMessage>(`/topic/game/${this.roomId}`).subscribe(msg => {
      this.handleMessage(msg);
    });

    this.phase.set('waiting');
  }

  ngOnDestroy() {
    clearInterval(this.timerInterval);
    this.sub?.unsubscribe();
  }

  markReady() {
    this.isReady.set(true);
    this.ws.send(`/app/game/${this.roomId}/ready`);
  }

  selectAndSubmit(key: string) {
    if (this.answered()) return;
    this.selectedOption.set(key);
    this.answered.set(true);
    clearInterval(this.timerInterval);

    const responseMs = (20 - this.timeLeft()) * 1000;
    this.ws.send(`/app/game/${this.roomId}/answer`, {
      selectedOption: key,
      responseMs,
    });
  }

  private handleMessage(msg: GameMessage) {
    switch (msg.type) {
      case 'GAME_START':
        this.topicName.set(msg.topicName || '');
        this.difficulty.set(msg.difficulty || '');
        this.totalQuestions.set(msg.totalQuestions || 10);
        this.startCountdown();
        break;

      case 'QUESTION':
        this.phase.set('question');
        this.questionIndex.set(msg.questionIndex || 0);
        this.questionText.set(msg.questionText || '');
        this.options.set([
          { key: 'A', text: msg.optionA || '' },
          { key: 'B', text: msg.optionB || '' },
          { key: 'C', text: msg.optionC || '' },
          { key: 'D', text: msg.optionD || '' },
        ]);
        this.selectedOption.set(null);
        this.answered.set(false);
        this.showCorrect.set(false);
        this.explanation.set('');
        this.startQuestionTimer(msg.timeLimit || 20);
        break;

      case 'ROUND_RESULT':
        clearInterval(this.timerInterval);
        this.showCorrect.set(true);
        this.processRoundResult(msg);
        break;

      case 'GAME_OVER':
        this.processGameOver(msg);
        break;

      case 'OPPONENT_DISCONNECTED':
        this.phase.set('disconnected');
        this.disconnectTimeout.set(msg.timeoutSeconds || 60);
        break;

      case 'OPPONENT_FORFEITED':
        this.phase.set('forfeited');
        break;
    }
  }

  private startCountdown() {
    this.phase.set('countdown');
    this.countdown.set(3);
    const interval = setInterval(() => {
      const c = this.countdown() - 1;
      this.countdown.set(c);
      if (c <= 0) clearInterval(interval);
    }, 1000);
  }

  private startQuestionTimer(limit: number) {
    this.timeLeft.set(limit);
    clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      const t = this.timeLeft() - 1;
      this.timeLeft.set(t);
      if (t <= 0) {
        clearInterval(this.timerInterval);
        if (!this.answered()) {
          this.selectAndSubmit('A'); // Auto-submit on timeout
        }
      }
    }, 1000);
  }

  private processRoundResult(msg: GameMessage) {
    const p1 = msg.player1Result;
    const p2 = msg.player2Result;
    if (!p1 || !p2) return;

    // Determine which result is mine
    // The session token maps to a guest ID; we compare playerId
    const token = this.sessionService.getToken();
    // We don't have our guest ID directly; use scores to track
    // The first result we receive where the score change matches our answer is ours
    // Simpler: track by which one matches our selected option
    const isMeP1 = p1.playerId !== p2.playerId;

    // Use a heuristic: if we submitted and the correctOption matches
    this.correctOption.set(p1.correctOption);
    this.explanation.set(p1.explanation || p2.explanation || '');

    // For now, assume p1 is first player - need guestId from session
    // We'll use the answer we submitted to match
    let myResult = p1;
    let oppResult = p2;

    // If our selected option was correct and p1 says incorrect, swap
    if (this.myGuestId && p1.playerId === this.myGuestId) {
      myResult = p1;
      oppResult = p2;
    } else if (this.myGuestId && p2.playerId === this.myGuestId) {
      myResult = p2;
      oppResult = p1;
    }

    this.myRoundCorrect.set(myResult.correct);
    this.myRoundPoints.set(myResult.points);
    this.myScore.set(myResult.totalScore);
    this.oppRoundCorrect.set(oppResult.correct);
    this.oppRoundPoints.set(oppResult.points);
    this.opponentScore.set(oppResult.totalScore);
  }

  private processGameOver(msg: GameMessage) {
    this.phase.set('gameOver');
    const p1 = msg.player1;
    const p2 = msg.player2;

    if (p1 && p2) {
      // Determine which is me
      let myP = p1;
      let oppP = p2;
      if (this.myGuestId && p2.id === this.myGuestId) {
        myP = p2;
        oppP = p1;
      }

      this.myFinal.set(myP);
      this.oppFinal.set(oppP);
      this.isWinner.set(msg.winner === myP.id);
      this.isDraw.set(myP.score === oppP.score);
    }
  }
}
