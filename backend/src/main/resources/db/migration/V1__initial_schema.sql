-- Enum types
CREATE TYPE difficulty_level AS ENUM ('EASY', 'MEDIUM', 'HARD');
CREATE TYPE game_mode AS ENUM ('SOLO', 'MULTIPLAYER');
CREATE TYPE game_status AS ENUM ('IN_PROGRESS', 'COMPLETED', 'ABANDONED', 'TIMED_OUT');
CREATE TYPE board_scope AS ENUM ('GLOBAL', 'WEEKLY', 'TOPIC');

-- Topics
CREATE TABLE topics (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(50) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    icon VARCHAR(50),
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Question import batches (audit trail)
CREATE TABLE question_import_batches (
    id BIGSERIAL PRIMARY KEY,
    source VARCHAR(100) NOT NULL,
    imported_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Questions
CREATE TABLE questions (
    id BIGSERIAL PRIMARY KEY,
    topic_id BIGINT NOT NULL REFERENCES topics(id),
    difficulty VARCHAR(10) NOT NULL,
    question_text TEXT NOT NULL,
    option_a VARCHAR(500) NOT NULL,
    option_b VARCHAR(500) NOT NULL,
    option_c VARCHAR(500) NOT NULL,
    option_d VARCHAR(500) NOT NULL,
    correct_option CHAR(1) NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
    explanation TEXT,
    content_hash VARCHAR(64) UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    batch_id BIGINT REFERENCES question_import_batches(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_questions_topic_difficulty ON questions(topic_id, difficulty) WHERE is_active = TRUE;

-- Guest profiles
CREATE TABLE guest_profiles (
    id UUID PRIMARY KEY,
    nickname VARCHAR(30) NOT NULL,
    elo_rating INT NOT NULL DEFAULT 1200,
    games_played INT NOT NULL DEFAULT 0,
    games_won INT NOT NULL DEFAULT 0,
    total_score BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ
);

CREATE INDEX idx_guest_profiles_elo ON guest_profiles(elo_rating);

-- Game sessions
CREATE TABLE game_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mode VARCHAR(15) NOT NULL,
    status VARCHAR(15) NOT NULL,
    topic_id BIGINT REFERENCES topics(id),
    difficulty VARCHAR(10),
    question_count INT NOT NULL,
    current_question_index INT NOT NULL DEFAULT 0,
    room_code VARCHAR(10),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- Game participants
CREATE TABLE game_participants (
    id BIGSERIAL PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES game_sessions(id),
    guest_id UUID NOT NULL REFERENCES guest_profiles(id),
    score INT NOT NULL DEFAULT 0,
    elo_before INT,
    elo_after INT,
    is_winner BOOLEAN,
    current_streak INT NOT NULL DEFAULT 0
);

-- Game answers
CREATE TABLE game_answers (
    id BIGSERIAL PRIMARY KEY,
    participant_id BIGINT NOT NULL REFERENCES game_participants(id),
    question_id BIGINT NOT NULL REFERENCES questions(id),
    question_index INT NOT NULL,
    selected_option CHAR(1),
    is_correct BOOLEAN NOT NULL,
    response_ms INT,
    points INT NOT NULL DEFAULT 0
);

-- Daily challenges
CREATE TABLE daily_challenges (
    id BIGSERIAL PRIMARY KEY,
    challenge_date DATE NOT NULL UNIQUE,
    topic_id BIGINT NOT NULL REFERENCES topics(id),
    difficulty VARCHAR(10) NOT NULL,
    question_count INT NOT NULL DEFAULT 10,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Daily challenge questions
CREATE TABLE daily_challenge_questions (
    id BIGSERIAL PRIMARY KEY,
    challenge_id BIGINT NOT NULL REFERENCES daily_challenges(id),
    question_id BIGINT NOT NULL REFERENCES questions(id),
    question_order INT NOT NULL
);

-- Daily challenge completions
CREATE TABLE daily_challenge_completions (
    id BIGSERIAL PRIMARY KEY,
    challenge_id BIGINT NOT NULL REFERENCES daily_challenges(id),
    guest_id UUID NOT NULL REFERENCES guest_profiles(id),
    score INT NOT NULL DEFAULT 0,
    correct_answers INT NOT NULL DEFAULT 0,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(challenge_id, guest_id)
);

-- Leaderboard entries
CREATE TABLE leaderboard_entries (
    id BIGSERIAL PRIMARY KEY,
    guest_id UUID NOT NULL REFERENCES guest_profiles(id),
    scope VARCHAR(10) NOT NULL,
    topic_slug VARCHAR(50),
    week_key VARCHAR(10),
    score BIGINT NOT NULL DEFAULT 0,
    games_played INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_lb_scope_score ON leaderboard_entries(scope, score DESC);
CREATE UNIQUE INDEX idx_lb_unique_entry ON leaderboard_entries(guest_id, scope, COALESCE(topic_slug, ''), COALESCE(week_key, ''));
