// Package config reads settings from environment variables, and from .env during development.
package config

import (
	"errors"
	"fmt"
	"io/fs"
	"net/url"
	"strings"

	"github.com/caarlos0/env/v11"
	"github.com/joho/godotenv"
)

type Database struct {
	URL string `env:"DATABASE_URL,required,notEmpty"`
}

type S3 struct {
	Endpoint     string `env:"S3_ENDPOINT,required,notEmpty"`
	Region       string `env:"S3_REGION"                       envDefault:"us-east-1"`
	Bucket       string `env:"S3_BUCKET,required,notEmpty"`
	AccessKey    string `env:"S3_ACCESS_KEY,required,notEmpty"`
	SecretKey    string `env:"S3_SECRET_KEY,required,notEmpty"`
	CreateBucket bool   `env:"S3_CREATE_BUCKET"`
}

type Server struct {
	Database
	S3
	Addr           string   `env:"HTTP_ADDR"                    envDefault:":8080"`
	PublicURL      string   `env:"PUBLIC_URL,required,notEmpty"`
	TrustedProxies []string `env:"TRUSTED_PROXIES"`
	LogLevel       string   `env:"LOG_LEVEL"                    envDefault:"info"`
	OTLPEndpoint   string   `env:"OTEL_EXPORTER_OTLP_ENDPOINT"`
}

// Load fills T, stopping at the first missing or malformed variable.
func Load[T any]() (T, error) {
	var c T
	if err := godotenv.Load(); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return c, fmt.Errorf("read .env: %w", err)
	}

	c, err := env.ParseAs[T]()
	if err != nil {
		return c, fmt.Errorf("read configuration: %w", err)
	}

	return c, nil
}

// Origin checks a site address such as https://example.com and returns it without a trailing slash.
func Origin(address string) (string, error) {
	u, err := url.Parse(address)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" || strings.Trim(u.Path, "/") != "" ||
		u.RawQuery != "" {
		return "", fmt.Errorf("PUBLIC_URL must look like https://example.com")
	}

	return u.Scheme + "://" + strings.ToLower(u.Host), nil
}
