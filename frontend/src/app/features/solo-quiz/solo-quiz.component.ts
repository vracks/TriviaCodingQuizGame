import { Component, OnInit, OnDestroy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService, QuestionResponse, AnswerResultResponse } from '../../core/services/api.service';

@Component({
  selector: 'app-solo-quiz',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (question()) {
      <div class="quiz-container">
        <!-- Progress bar -->
        <div class="progress-bar">
          <div class="progress-fill" [style.width.%]="progressPercent()"></div>
        </div>
        <div class="quiz-header">
          <span class="question-counter">Question {{ question()!.questionIndex + 1 }} / {{ question()!.totalQuestions }}</span>
          <span class="score-display">Score: {{ totalScore() }}</span>
          <span class="timer" [class.warning]="timeLeft() <= 5">{{ timeLeft() }}s</span>
        </div>

        @if (streak() >= 2) {
          <div class="streak-badge">{{ streak() }} streak!</div>
        }

        <div class="question-card">
          <div class="difficulty-badge" [class]="question()!.difficulty.toLowerCase()">
            {{ question()!.difficulty }}
          </div>
          <h2 class="question-text">{{ question()!.questionText }}</h2>

          <div class="options">
            @for (opt of options(); track opt.key) {
              <button
                class="option-btn"
                [class.selected]="selectedOption() === opt.key"
                [class.correct]="answerResult() && opt.key === answerResult()!.correctOption"
                [class.incorrect]="answerResult() && selectedOption() === opt.key && !answerResult()!.correct"
                [disabled]="!!answerResult()"
                (click)="selectOption(opt.key)"
              >
                <span class="option-key">{{ opt.key }}</span>
                <span class="option-text">{{ opt.text }}</span>
              </button>
            }
          </div>

          @if (!answerResult() && selectedOption()) {
            <button class="btn btn-primary" (click)="submitAnswer()">Confirm Answer</button>
          }

          @if (answerResult()) {
            <div class="result-feedback" [class.correct]="answerResult()!.correct" [class.incorrect]="!answerResult()!.correct">
              <div class="result-header">
                {{ answerResult()!.correct ? 'Correct!' : 'Incorrect' }}
                @if (answerResult()!.pointsEarned > 0) {
                  <span class="points-earned">+{{ answerResult()!.pointsEarned }} pts</span>
                }
              </div>
              @if (answerResult()!.explanation) {
                <p class="explanation">{{ answerResult()!.explanation }}</p>
              }
              <button class="btn btn-primary" (click)="nextQuestion()">
                {{ isLastQuestion() ? 'See Results' : 'Next Question' }}
              </button>
            </div>
          }
        </div>
      </div>
    } @else {
      <div class="loading">Loading question...</div>
    }
  `,
  styles: [`
    .quiz-container { max-width: 700px; margin: 0 auto; }
    .progress-bar {
      height: 4px;
      background: #1e293b;
      border-radius: 2px;
      margin-bottom: 1rem;
      overflow: hidden;
    }
    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #38bdf8, #818cf8);
      transition: width 0.3s;
    }
    .quiz-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1rem;
      color: #94a3b8;
    }
    .timer {
      font-size: 1.2rem;
      font-weight: 700;
      color: #38bdf8;
      &.warning { color: #f87171; animation: pulse 1s infinite; }
    }
    @keyframes pulse { 50% { opacity: 0.5; } }
    .score-display { font-weight: 600; color: #fbbf24; }
    .streak-badge {
      text-align: center;
      color: #f59e0b;
      font-weight: 700;
      font-size: 0.9rem;
      margin-bottom: 0.5rem;
      animation: bounceIn 0.3s;
    }
    @keyframes bounceIn {
      0% { transform: scale(0.5); opacity: 0; }
      100% { transform: scale(1); opacity: 1; }
    }
    .question-card {
      background: #1e293b;
      border-radius: 1rem;
      padding: 2rem;
    }
    .difficulty-badge {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 0.25rem;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      margin-bottom: 1rem;
      &.easy { background: #065f4630; color: #34d399; }
      &.medium { background: #92400e30; color: #fbbf24; }
      &.hard { background: #991b1b30; color: #f87171; }
    }
    .question-text {
      font-size: 1.25rem;
      line-height: 1.6;
      margin-bottom: 1.5rem;
    }
    .options { display: flex; flex-direction: column; gap: 0.75rem; margin-bottom: 1.5rem; }
    .option-btn {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem;
      background: #0f172a;
      border: 2px solid #334155;
      border-radius: 0.75rem;
      color: #e2e8f0;
      cursor: pointer;
      text-align: left;
      font-size: 1rem;
      transition: all 0.2s;
      &:hover:not(:disabled) { border-color: #38bdf8; }
      &.selected { border-color: #38bdf8; background: #38bdf810; }
      &.correct { border-color: #34d399; background: #34d39915; }
      &.incorrect { border-color: #f87171; background: #f8717115; }
      &:disabled { cursor: default; }
    }
    .option-key {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 2rem;
      height: 2rem;
      border-radius: 50%;
      background: #334155;
      font-weight: 700;
      font-size: 0.85rem;
      flex-shrink: 0;
    }
    .option-text { flex: 1; }
    .btn {
      padding: 0.75rem 1.5rem;
      border-radius: 0.5rem;
      border: none;
      cursor: pointer;
      font-size: 0.95rem;
      font-weight: 600;
    }
    .btn-primary {
      background: linear-gradient(135deg, #38bdf8, #818cf8);
      color: #0f172a;
      width: 100%;
      &:hover { opacity: 0.9; }
    }
    .result-feedback {
      padding: 1rem;
      border-radius: 0.75rem;
      margin-top: 1rem;
      &.correct { background: #065f4620; border: 1px solid #34d39940; }
      &.incorrect { background: #991b1b20; border: 1px solid #f8717140; }
    }
    .result-header {
      font-weight: 700;
      font-size: 1.1rem;
      margin-bottom: 0.5rem;
      display: flex;
      justify-content: space-between;
    }
    .points-earned { color: #fbbf24; }
    .explanation { color: #94a3b8; margin-bottom: 1rem; line-height: 1.5; }
    .loading { text-align: center; padding: 4rem; color: #94a3b8; }
  `],
})
export class SoloQuizComponent implements OnInit, OnDestroy {
  sessionId = '';
  question = signal<QuestionResponse | null>(null);
  selectedOption = signal<string | null>(null);
  answerResult = signal<AnswerResultResponse | null>(null);
  totalScore = signal(0);
  streak = signal(0);
  timeLeft = signal(30);
  questionStartTime = 0;

  private timerInterval: ReturnType<typeof setInterval> | null = null;

  options = computed(() => {
    const q = this.question();
    if (!q) return [];
    return [
      { key: 'A', text: q.optionA },
      { key: 'B', text: q.optionB },
      { key: 'C', text: q.optionC },
      { key: 'D', text: q.optionD },
    ];
  });

  progressPercent = computed(() => {
    const q = this.question();
    if (!q) return 0;
    return ((q.questionIndex) / q.totalQuestions) * 100;
  });

  isLastQuestion = computed(() => {
    const q = this.question();
    if (!q) return false;
    return q.questionIndex + 1 >= q.totalQuestions;
  });

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private apiService: ApiService,
  ) {}

  ngOnInit() {
    this.sessionId = this.route.snapshot.paramMap.get('sessionId')!;
    this.loadQuestion();
  }

  ngOnDestroy() {
    this.stopTimer();
  }

  loadQuestion() {
    this.selectedOption.set(null);
    this.answerResult.set(null);
    this.apiService.getCurrentQuestion(this.sessionId).subscribe((q) => {
      this.question.set(q);
      this.timeLeft.set(q.timeLimit);
      this.questionStartTime = Date.now();
      this.startTimer();
    });
  }

  selectOption(key: string) {
    if (this.answerResult()) return;
    this.selectedOption.set(key);
  }

  submitAnswer() {
    const opt = this.selectedOption();
    if (!opt) return;
    this.stopTimer();

    const responseMs = Date.now() - this.questionStartTime;
    this.apiService.submitAnswer(this.sessionId, opt, responseMs).subscribe((result) => {
      this.answerResult.set(result);
      this.totalScore.set(result.totalScore);
      this.streak.set(result.streak);
    });
  }

  nextQuestion() {
    if (this.isLastQuestion()) {
      this.router.navigate(['/results', this.sessionId]);
    } else {
      this.loadQuestion();
    }
  }

  private startTimer() {
    this.stopTimer();
    this.timerInterval = setInterval(() => {
      const left = this.timeLeft() - 1;
      this.timeLeft.set(left);
      if (left <= 0) {
        this.stopTimer();
        if (!this.answerResult()) {
          // Auto-submit with no selection (timeout)
          const responseMs = Date.now() - this.questionStartTime;
          this.apiService.submitAnswer(this.sessionId, this.selectedOption() ?? 'A', responseMs).subscribe((result) => {
            this.answerResult.set(result);
            this.totalScore.set(result.totalScore);
            this.streak.set(result.streak);
          });
        }
      }
    }, 1000);
  }

  private stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }
}
