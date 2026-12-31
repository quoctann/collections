# Lệnh phát triển local. Chạy `make` để xem danh sách.
# CI (làm ở P3) sẽ gọi cùng các lệnh này, nên sửa ở đây là đổi cả hai nơi.

SHELL := bash
.SHELLFLAGS := -euo pipefail -c
.DEFAULT_GOAL := help

GOLANGCI_VERSION := v2.16.0
GOLANGCI := $(CURDIR)/bin/golangci-lint-$(GOLANGCI_VERSION)

# Atlas Community chạy trong container, phiên bản ghim ở compose.yaml
export HOST_USER := $(shell id -u):$(shell id -g)
ATLAS := docker compose run --rm atlas
ATLAS_DIR := --dir 'file://migrations?format=goose'
ATLAS_DEV_URL := postgres://postgres:dev@atlas-dev:5432/dev?sslmode=disable&search_path=public
WEBUI_DIST := server/internal/webui/dist

##@ Bắt đầu

.PHONY: help
help: ## Xem danh sách lệnh
	@awk 'BEGIN {FS = ":.*## "} /^##@/ {printf "\n%s\n", substr($$0, 5)} /^[a-z0-9-]+:.*## / {printf "  make %-14s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

.PHONY: setup
setup: $(GOLANGCI) ## Cài thư viện và công cụ, tạo server/.env nếu chưa có
	cd web && npm ci
	cd server && go mod download
	test -f server/.env || cp server/.env.example server/.env

$(GOLANGCI):
	GOBIN=$(CURDIR)/bin go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@$(GOLANGCI_VERSION)
	mv bin/golangci-lint $@

.PHONY: up
up: ## Bật Postgres và RustFS, chờ đến khi sẵn sàng
	docker compose up -d --wait

.PHONY: down
down: ## Tắt Postgres và RustFS, giữ nguyên dữ liệu
	docker compose --profile tools down

.PHONY: dev
dev: up migrate ## Chạy cả web và API
	$(MAKE) -j2 dev-api dev-web

.PHONY: dev-api
dev-api: ## Chỉ chạy API ở cổng 8080
	cd server && go run ./cmd/app serve

.PHONY: dev-web
dev-web: ## Chỉ chạy Vite, chuyển /api và /media sang cổng 8080
	cd web && npm run dev

##@ Dữ liệu

.PHONY: migration
migration: ## Sinh migration từ schema.sql, ví dụ: make migration name=add_media
	@[[ "$(name)" =~ ^[a-z0-9_]+$$ ]] || { echo "Thiếu hoặc sai tên. Ví dụ: make migration name=add_media" >&2; exit 1; }
	$(ATLAS) migrate diff $(name) $(ATLAS_DIR) --to file://schema.sql --dev-url '$(ATLAS_DEV_URL)'

.PHONY: migration-hash
migration-hash: ## Cập nhật atlas.sum sau khi sửa tay migration
	$(ATLAS) migrate hash $(ATLAS_DIR)

.PHONY: migrate
migrate: ## Chạy các migration còn thiếu
	cd server && go run ./cmd/app migrate up

.PHONY: user
user: ## Tạo tài khoản đăng nhập
	cd server && go run ./cmd/app user create

##@ Code

.PHONY: gen
gen: ## Sinh code từ OpenAPI và SQL
	cd server && go generate ./... && go tool sqlc generate
	cd web && npm run gen

.PHONY: gen-check
gen-check: gen ## Dùng trong CI: báo lỗi nếu code sinh ra khác bản đã commit
	@changes="$$(git status --porcelain -- server web)"; [[ -z "$$changes" ]] || { echo "Có thay đổi chưa commit sau khi sinh code:" >&2; echo "$$changes" >&2; exit 1; }

.PHONY: fmt
fmt: $(GOLANGCI) ## Định dạng code
	cd server && $(GOLANGCI) fmt && $(GOLANGCI) run --fix
	cd web && npm run format

.PHONY: lint
lint: $(GOLANGCI) ## Kiểm tra lỗi, định dạng và kiểu
	cd server && $(GOLANGCI) fmt --diff && go vet ./... && $(GOLANGCI) run
	cd web && npm run lint && npm run format:check && npm run typecheck

##@ Kiểm thử

.PHONY: test-unit
test-unit: ## Test nhanh, không cần Docker; dùng trong vòng TDD
	cd server && go test -short ./...
	cd web && npm run test

.PHONY: test-watch
test-watch: ## Tự chạy lại test của web khi sửa file
	cd web && npm run test:watch

.PHONY: test
test: ## Toàn bộ test, gồm Postgres và RustFS thật trong container
	cd server && go test -race ./...
	cd web && npm run test

.PHONY: test-e2e
test-e2e: ## Luồng chính trên trình duyệt
	cd web && npm run test:e2e

.PHONY: check
check: lint test ## Chạy trước khi mở pull request

##@ Build

.PHONY: build
build: ## Build web rồi nhúng vào một binary ở bin/collections
	cd web && npm run build
	find $(WEBUI_DIST) -mindepth 1 ! -name .gitkeep -delete
	cp -R web/dist/. $(WEBUI_DIST)/
	cd server && CGO_ENABLED=0 go build -trimpath -o ../bin/collections ./cmd/app

.PHONY: image
image: ## Build image giống CI
	docker build -t collections:local .
