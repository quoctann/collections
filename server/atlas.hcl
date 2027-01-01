# Cấu hình Atlas. `make migration` đặt ATLAS_DEV_URL, trỏ tới một database trống và tạm thời.
env "local" {
  src = "file://schema.sql"
  dev = getenv("ATLAS_DEV_URL")

  migration {
    dir = "file://migrations?format=goose"
  }
}
