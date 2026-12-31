package app

import (
	"sync"
	"time"
)

// limiter counts recent sign-in attempts per client. It lives in memory: there is one process,
// and forgetting the counts on restart is acceptable.
type limiter struct {
	mu       sync.Mutex
	attempts map[string][]time.Time
}

func newLimiter() *limiter { return &limiter{attempts: map[string][]time.Time{}} }

// take records an attempt before the password is checked, so parallel requests cannot slip past.
func (l *limiter) take(client string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()

	for key, times := range l.attempts {
		if now.Sub(times[len(times)-1]) > FailureWindow {
			delete(l.attempts, key)
		}
	}

	recent := l.attempts[client]
	for len(recent) > 0 && now.Sub(recent[0]) > FailureWindow {
		recent = recent[1:]
	}

	if len(recent) >= MaxFailures {
		return false
	}

	l.attempts[client] = append(recent, now)

	return true
}

func (l *limiter) reset(client string) {
	l.mu.Lock()
	defer l.mu.Unlock()

	delete(l.attempts, client)
}
