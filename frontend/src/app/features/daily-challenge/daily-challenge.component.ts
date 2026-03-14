import { Component, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ApiService, DailyChallengeResponse, QuestionResponse, AnswerResultResponse } from '../../core/services/api.service';

@Component({
  selector: 'app-daily-challenge',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (loading()) {
      <div class="loading">Loading daily challenge...</div>
    } @else if (!started()) {
      <div class="challenge-intro">
        <div class="challenge-header">
          <div class="calendar-icon">{{ todayFormatted() }}</div>
          <h1>Daily Challenge</h1>
          <p class="subtitle">A new challenge every day. Build your streak!</p>
        </div>

        @if (challenge()) {
          <div class="challenge-info">
            <div class="info-card">
              <span class="label">Topic</span>
              <span class="value">{{ challenge()!.topicName }}</span>
            </div>
            <div class="info-card">
              <span class="label">Difficulty</span>
              <span class="value diff-{{ challenge()!.difficulty | lowercase }}">{{ challenge()!.difficulty }}</span>
            </div>
            <div class="info-card">
              <span class="label">Questions</span>
              <span class="value">{{ challenge()!.questionCount }}</span>
            </div>
          </div>

          <div class="streak-display">
            <div class="streak-item">
              <span class="streak-number">{{ challenge()!.currentStreak }}</span>
              <span class="streak-label">Current Streak</span>
            </div>
            <div class="streak-divider"></div>
            <div class="streak-item">
              <span class="streak-number">{{ challenge()!.bestStreak }}</span>
              <span class="streak-label">Best Streak</span>
            </div>
          </div>

          @if (challenge()!.alreadyCompleted) {
            <div class="already-completed">
              <p>You've already completed today's challenge!</p>
              <p>Come back tomorrow for a new one.</p>
            </div>
          } @else {
            <button class="start-btn" (click)="startChallenge()">Start Challenge</button>
          }
        }
      </div>
    } @else if (started() && !question() && !showResult()) {
      <div class="loading">Loading questions...</div>
    } @else if (showResult()) {
      <div class="result-screen">
        <h1>Challenge Complete!</h1>
        <div class="score-circle">
          <span class="score-value">{{ totalScore() }}</span>
          <span class="score-label">points</span>
        </div>
        <div class="result-stats">
          <div class="stat">
            <span class="stat-value">{{ correctCount() }}/{{ totalQuestions() }}</span>
            <span class="stat-label">Correct</span>
          </div>
          <div class="stat">
            <span class="stat-value">{{ currentStreak() }}</span>
            <span class="stat-label">Day Streak</span>
          </div>
        </div>
        <button class="home-btn" (click)="goHome()">Back to Home</button>
      </div>
    } @else if (question()) {
      <div class="quiz-area">
        <div class="quiz-header">
          <span class="progress">Question {{ questionIndex() + 1 }} / {{ totalQuestions() }}</span>
          <span class="timer" [class.warning]="timeLeft() <= 5">{{ timeLeft() }}s</span>
          <span class="score">Score: {{ totalScore() }}</span>
        </div>

        <div class="progress-bar">
          <div class="progress-fill" [style.width.%]="((questionIndex() + 1) / totalQuestions()) * 100"></div>
        </div>

        <div class="question-card">
          <p class="question-text">{{ question()!.questionText }}</p>
        </div>

        <div class="options">
          @for (opt of options(); track opt.key) {
            <button class="option-btn"
                    [class.selected]="selectedOption() === opt.key"
                    [class.correct]="answered() && opt.key === answerResult()?.correctOption"
                    [class.incorrect]="answered() && selectedOption() === opt.key && !answerResult()?.correct"
                    [disabled]="answered()"
                    (click)="selectOption(opt.key)">
              <span class="option-key">{{ opt.key }}</span>
              <span class="option-text">{{ opt.text }}</span>
            </button>
          }
        </div>

        @if (answered() && answerResult()) {
          <div class="feedback" [class.correct]="answerResult()!.correct" [class.incorrect]="!answerResult()!.correct">
            <p class="feedback-title">{{ answerResult()!.correct ? 'Correct!' : 'Incorrect' }}</p>
            <p class="feedback-explanation">{{ answerResult()!.explanation }}</p>
            <p class="feedback-points">+{{ answerResult()!.pointsEarned }} points</p>
          </div>
        }

        @if (!answered()) {
          <button class="submit-btn" [disabled]="!selectedOption()" (click)="submitAnswer()">Submit Answer</button>
        }
      </div>
    }
  `,
  styles: [`
    .loading { text-align: center; padding: 4rem; font-size: 1.2rem; color: #94a3b8; }

    .challenge-intro { max-width: 600px; margin: 0 auto; text-align: center; }

    .challenge-header {
      margin-bottom: 2rem;
      h1 { font-size: 2rem; margin: 1rem 0 0.5rem; }
      .subtitle { color: #94a3b8; }
    }

    .calendar-icon {
      display: inline-block;
      background: linear-gradient(135deg, #f59e0b, #ef4444);
      padding: 1rem 2rem;
      border-radius: 1rem;
      font-size: 1.5rem;
      font-weight: 700;
    }

    .challenge-info {
      display: flex; gap: 1rem; justify-content: center; margin-bottom: 2rem;
      .info-card {
        background: #1e293b; padding: 1rem 1.5rem; border-radius: 0.75rem;
        display: flex; flex-direction: column; gap: 0.25rem;
        .label { font-size: 0.75rem; color: #64748b; text-transform: uppercase; }
        .value { font-weight: 600; font-size: 1.1rem; }
        .diff-easy { color: #4ade80; }
        .diff-medium { color: #fbbf24; }
        .diff-hard { color: #f87171; }
      }
    }

    .streak-display {
      display: flex; align-items: center; justify-content: center; gap: 2rem;
      margin-bottom: 2rem; padding: 1.5rem; background: #1e293b; border-radius: 1rem;
      .streak-item { text-align: center; }
      .streak-number { display: block; font-size: 2.5rem; font-weight: 700; color: #f59e0b; }
      .streak-label { font-size: 0.85rem; color: #94a3b8; }
      .streak-divider { width: 1px; height: 3rem; background: #334155; }
    }

    .already-completed {
      padding: 2rem; background: #1e293b; border-radius: 1rem; color: #94a3b8;
      p { margin: 0.5rem 0; }
    }

    .start-btn {
      padding: 1rem 3rem; font-size: 1.2rem; font-weight: 600; border: none;
      border-radius: 0.75rem; cursor: pointer; color: white;
      background: linear-gradient(135deg, #f59e0b, #ef4444);
      transition: transform 0.2s;
      &:hover { transform: scale(1.05); }
    }

    .quiz-area { max-width: 700px; margin: 0 auto; }

    .quiz-header {
      display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;
      .timer { font-size: 1.3rem; font-weight: 700; color: #38bdf8; }
      .timer.warning { color: #ef4444; animation: pulse 1s infinite; }
      .score { color: #fbbf24; font-weight: 600; }
    }

    .progress-bar {
      height: 4px; background: #1e293b; border-radius: 2px; margin-bottom: 2rem;
      .progress-fill { height: 100%; background: linear-gradient(90deg, #f59e0b, #ef4444); border-radius: 2px; transition: width 0.3s; }
    }

    .question-card {
      background: #1e293b; padding: 2rem; border-radius: 1rem; margin-bottom: 1.5rem;
      .question-text { font-size: 1.2rem; line-height: 1.6; margin: 0; }
    }

    .options { display: flex; flex-direction: column; gap: 0.75rem; margin-bottom: 1.5rem; }

    .option-btn {
      display: flex; align-items: center; gap: 1rem;
      padding: 1rem 1.5rem; background: #1e293b; border: 2px solid #334155;
      border-radius: 0.75rem; color: #e2e8f0; cursor: pointer; text-align: left;
      font-size: 1rem; transition: all 0.2s;
      &:hover:not(:disabled) { border-color: #f59e0b; background: #263041; }
      &.selected { border-color: #f59e0b; background: #2d2206; }
      &.correct { border-color: #4ade80; background: #052e16; }
      &.incorrect { border-color: #f87171; background: #2c0b0e; }
      .option-key {
        width: 2rem; height: 2rem; display: flex; align-items: center; justify-content: center;
        background: #334155; border-radius: 0.5rem; font-weight: 700; flex-shrink: 0;
      }
    }

    .feedback {
      padding: 1.5rem; border-radius: 0.75rem; margin-bottom: 1.5rem;
      &.correct { background: #052e16; border: 1px solid #4ade80; }
      &.incorrect { background: #2c0b0e; border: 1px solid #f87171; }
      .feedback-title { font-weight: 700; font-size: 1.1rem; margin: 0 0 0.5rem; }
      .feedback-explanation { color: #cbd5e1; margin: 0 0 0.5rem; }
      .feedback-points { color: #fbbf24; font-weight: 600; margin: 0; }
    }

    .submit-btn {
      width: 100%; padding: 1rem; font-size: 1.1rem; font-weight: 600;
      border: none; border-radius: 0.75rem; cursor: pointer; color: white;
      background: linear-gradient(135deg, #f59e0b, #ef4444);
      &:disabled { opacity: 0.5; cursor: not-allowed; }
    }

    .result-screen {
      max-width: 500px; margin: 2rem auto; text-align: center;
      h1 { font-size: 2rem; margin-bottom: 2rem; }
    }

    .score-circle {
      width: 160px; height: 160px; margin: 0 auto 2rem;
      background: linear-gradient(135deg, #f59e0b, #ef4444);
      border-radius: 50%; display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      .score-value { font-size: 2.5rem; font-weight: 700; }
      .score-label { font-size: 0.9rem; opacity: 0.8; }
    }

    .result-stats {
      display: flex; gap: 2rem; justify-content: center; margin-bottom: 2rem;
      .stat { text-align: center; }
      .stat-value { display: block; font-size: 1.5rem; font-weight: 700; color: #fbbf24; }
      .stat-label { font-size: 0.85rem; color: #94a3b8; }
    }

    .home-btn {
      padding: 0.75rem 2rem; background: #334155; border: none; border-radius: 0.5rem;
      color: #e2e8f0; font-size: 1rem; cursor: pointer;
      &:hover { background: #475569; }
    }

    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
  `]
})
export class DailyChallengeComponent implements OnInit, OnDestroy {
  loading = signal(true);
  challenge = signal<DailyChallengeResponse | null>(null);
  started = signal(false);
  showResult = signal(false);

  question = signal<QuestionResponse | null>(null);
  questionIndex = signal(0);
  totalQuestions = signal(0);
  selectedOption = signal<string | null>(null);
  answered = signal(false);
  answerResult = signal<AnswerResultResponse | null>(null);
  totalScore = signal(0);
  correctCount = signal(0);
  currentStreak = signal(0);
  timeLeft = signal(20);
  options = signal<{ key: string; text: string }[]>([]);

  private timerInterval: any;
  private questionStartTime = 0;

  constructor(private api: ApiService, private router: Router) {}

  ngOnInit() {
    this.api.getDailyChallenge().subscribe({
      next: (c) => { this.challenge.set(c); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  ngOnDestroy() {
    clearInterval(this.timerInterval);
  }

  todayFormatted(): string {
    return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  startChallenge() {
    this.loading.set(true);
    this.api.startDailyChallenge().subscribe({
      next: () => {
        this.started.set(true);
        this.loading.set(false);
        this.loadCurrentQuestion();
      },
      error: () => this.loading.set(false),
    });
  }

  private loadCurrentQuestion() {
    this.question.set(null);
    this.api.getDailyChallengeQuestion().subscribe({
      next: (q) => {
        this.question.set(q);
        this.totalQuestions.set(q.totalQuestions);
        this.questionIndex.set(q.questionIndex);
        this.options.set([
          { key: 'A', text: q.optionA },
          { key: 'B', text: q.optionB },
          { key: 'C', text: q.optionC },
          { key: 'D', text: q.optionD },
        ]);
        this.selectedOption.set(null);
        this.answered.set(false);
        this.answerResult.set(null);
        this.startTimer();
        this.questionStartTime = Date.now();
      },
      error: () => this.showResult.set(true),
    });
  }

  private startTimer() {
    clearInterval(this.timerInterval);
    this.timeLeft.set(20);
    this.timerInterval = setInterval(() => {
      const t = this.timeLeft() - 1;
      this.timeLeft.set(t);
      if (t <= 0) {
        clearInterval(this.timerInterval);
        if (!this.answered()) {
          this.selectedOption.set('A');
          this.submitAnswer();
        }
      }
    }, 1000);
  }

  selectOption(key: string) {
    if (!this.answered()) this.selectedOption.set(key);
  }

  submitAnswer() {
    if (!this.selectedOption()) return;
    clearInterval(this.timerInterval);
    const responseMs = Date.now() - this.questionStartTime;

    this.api.submitDailyChallengeAnswer(this.selectedOption()!, responseMs).subscribe({
      next: (result) => {
        this.answered.set(true);
        this.answerResult.set(result);
        this.totalScore.set(result.totalScore);
        if (result.correct) this.correctCount.set(this.correctCount() + 1);

        setTimeout(() => {
          if (this.questionIndex() + 1 >= this.totalQuestions()) {
            this.finishChallenge();
          } else {
            this.loadCurrentQuestion();
          }
        }, 2500);
      },
    });
  }

  private finishChallenge() {
    this.api.getDailyChallengeResults().subscribe({
      next: (r) => {
        this.totalScore.set(r.score);
        this.correctCount.set(r.correctAnswers);
        this.currentStreak.set(r.currentStreak);
        this.showResult.set(true);
      },
      error: () => this.showResult.set(true),
    });
  }

  goHome() {
    this.router.navigate(['/']);
  }
}
