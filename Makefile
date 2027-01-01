# Lệnh phát triển local. Chạy `make` để xem danh sách.
#
# - Không lệnh nào dựng hạ tầng. Postgres và S3 phải chạy sẵn, địa chỉ lấy từ server/.env.
# - Đuôi -api chỉ chạy phần Go, đuôi -web chỉ chạy phần React. Không có đuôi thì chạy cả hai.
# - Thêm lệnh mới thì thêm vào .PHONY và vào danh sách ở `help`.

GOLANGCI_VERSION := v2.16.0
GOLANGCI := $(CURDIR)/bin/golangci-lint-$(GOLANGCI_VERSION)

.PHONY: help setup \
	dev dev-api dev-web \
	migrate migration migration-hash user \
	gen gen-api gen-web gen-check \
	fmt fmt-api fmt-web \
	lint lint-api lint-web \
	test test-api test-web test-unit test-unit-api test-watch test-e2e check \
	build build-web build-api image

help:
	@echo 'Bắt đầu'
	@echo '  make setup                  Cài thư viện, công cụ và tạo server/.env nếu chưa có'
	@echo '  make dev                    Chạy API (:8080) và web (:5173); có dev-api, dev-web'
	@echo ''
	@echo 'Dữ liệu'
	@echo '  make migrate                Chạy các migration còn thiếu'
	@echo '  make migration name=<ten>   Sinh migration từ server/schema.sql'
	@echo '  make migration-hash         Cập nhật atlas.sum sau khi sửa tay migration'
	@echo '  make user                   Tạo tài khoản đăng nhập'
	@echo ''
	@echo 'Code'
	@echo '  make gen                    Sinh code từ OpenAPI và câu SQL; có gen-api, gen-web'
	@echo '  make gen-check              Báo lỗi nếu code sinh ra khác bản đã commit (cho CI)'
	@echo '  make fmt                    Định dạng code; có fmt-api, fmt-web'
	@echo '  make lint                   Kiểm tra lỗi, định dạng và kiểu; có lint-api, lint-web'
	@echo ''
	@echo 'Kiểm thử'
	@echo '  make test-unit              Test nhanh, không cần Postgres và S3'
	@echo '  make test-watch             Tự chạy lại test của web khi sửa file'
	@echo '  make test                   Toàn bộ test, cần Postgres và S3; có test-api, test-web'
	@echo '  make test-e2e               Luồng chính trên trình duyệt, cần app đang chạy'
	@echo '  make check                  lint và test, chạy trước khi mở pull request'
	@echo ''
	@echo 'Build'
	@echo '  make build                  Build web rồi nhúng vào một binary ở bin/collections'
	@echo '  make image                  Build image Docker'


# ---------- Bắt đầu ----------

setup: $(GOLANGCI)
	npm ci --prefix web
	cd server && go mod download
	@if [ ! -f server/.env ]; then cp server/.env.example server/.env; fi

# Tự cài vào bin/ khi lệnh khác cần. Đổi GOLANGCI_VERSION thì lần chạy sau sẽ cài bản mới.
$(GOLANGCI):
	GOBIN=$(CURDIR)/bin go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@$(GOLANGCI_VERSION)
	mv bin/golangci-lint $(GOLANGCI)

dev: migrate
	$(MAKE) --jobs=2 dev-api dev-web

dev-api:
	cd server && go run ./cmd/app serve

dev-web:
	npm run dev --prefix web


# ---------- Dữ liệu ----------

migrate:
	cd server && go run ./cmd/app migrate up

migration:
	@if [ -z "$(name)" ]; then echo 'Thiếu tên. Ví dụ: make migration name=add_media'; exit 1; fi
	cd server && go run ./cmd/migration diff "$(name)"

migration-hash:
	cd server && go run ./cmd/migration hash

user:
	cd server && go run ./cmd/app user create


# ---------- Code ----------

gen: gen-api gen-web

gen-api:
	cd server && go generate ./...
	cd server && go tool sqlc generate

gen-web:
	npm run gen --prefix web

gen-check: gen
	@if [ -n "$$(git status --porcelain -- server web)" ]; then \
		echo 'Có thay đổi chưa commit sau khi sinh code:'; \
		git status --short -- server web; \
		exit 1; \
	fi

fmt: fmt-api fmt-web

fmt-api: $(GOLANGCI)
	cd server && $(GOLANGCI) fmt
	cd server && $(GOLANGCI) run --fix

fmt-web:
	npm run format --prefix web

lint: lint-api lint-web

lint-api: $(GOLANGCI)
	cd server && $(GOLANGCI) fmt --diff
	cd server && go vet ./...
	cd server && $(GOLANGCI) run

lint-web:
	npm run lint --prefix web
	npm run format:check --prefix web
	npm run typecheck --prefix web


# ---------- Kiểm thử ----------

# -count=1 buộc Go chạy lại test. Go không nhận ra thay đổi trong api/ vì thư mục đó nằm ngoài
# server/, nên có thể báo qua bằng kết quả cũ.

test: test-api test-web

test-api:
	cd server && go test -race -count=1 ./...

test-web:
	npm run test --prefix web

test-unit: test-unit-api test-web

test-unit-api:
	cd server && go test -short -count=1 ./...

test-watch:
	npm run test:watch --prefix web

test-e2e:
	npm run test:e2e --prefix web

check: lint test


# ---------- Build ----------

# Web phải build trước vì Go nhúng kết quả của nó vào binary.
build: build-web build-api

# Thay bản build cũ trong thư mục Go nhúng, giữ lại .gitkeep vì file đó được commit.
build-web:
	npm run build --prefix web
	find server/internal/webui/dist -mindepth 1 ! -name .gitkeep -delete
	cp -R web/dist/. server/internal/webui/dist/

build-api:
	cd server && CGO_ENABLED=0 go build -trimpath -o ../bin/collections ./cmd/app

image:
	docker build -t collections:local .
