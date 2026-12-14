package platform

import (
	"os"
	"strconv"
	"time"
)

func Env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func AppClock() Clock {
	minutes, err := strconv.Atoi(Env("APP_TIMEZONE_OFFSET_MINUTES", "420"))
	if err != nil {
		minutes = 420
	}
	return Clock{Offset: time.Duration(minutes) * time.Minute}
}
