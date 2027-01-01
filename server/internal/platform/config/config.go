// Package config reads settings from environment variables, and from .env during development.
package config

import (
	"errors"
	"fmt"
	"io/fs"
	"net"
	"net/url"
	"strings"

	"github.com/caarlos0/env/v11"
	"github.com/joho/godotenv"
)

type Database struct {
	Host     string `env:"DATABASE_HOST"                       envDefault:"localhost"`
	Port     string `env:"DATABASE_PORT"                       envDefault:"5432"`
	User     string `env:"DATABASE_USER"                       envDefault:"postgres"`
	Password string `env:"DATABASE_PASSWORD,required,notEmpty"`
	Name     string `env:"DATABASE_NAME"                       envDefault:"collections"`
	SSLMode  string `env:"DATABASE_SSL_MODE"                   envDefault:"disable"`
	MaxConns int32  `env:"DATABASE_MAX_CONNS"                  envDefault:"5"`
}

// URL joins the parts, escaping a password that holds characters such as @ or /.
func (d Database) URL() string {
	address := url.URL{
		Scheme:   "postgres",
		User:     url.UserPassword(d.User, d.Password),
		Host:     net.JoinHostPort(d.Host, d.Port),
		Path:     "/" + d.Name,
		RawQuery: url.Values{"sslmode": {d.SSLMode}}.Encode(),
	}

	return address.String()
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
	Database       Database
	S3             S3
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
