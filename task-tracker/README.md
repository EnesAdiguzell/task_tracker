# Task Tracker

Hiyerarşik görev yönetim uygulaması. Görevler sonsuz derinlikte alt görevler alabilir ve üç farklı görünümden yönetilebilir: **Kanban panosu**, **Node Map (ağaç haritası)** ve kişisel **Dashboard**.

## Ne var içinde?

- **Kanban panosu** — klasik sürükle-bırak, kolonlar arası taşıma, drill-down (alt scope'a girme), arama, breadcrumb
- **Node Map** — görevlerin ağaç yapısını canlı gösterir, root'tan tutup subtree'yi birlikte sürüklersin, dagre layout
- **Dashboard** — sana atanan görevler, tek tıkla ilerleme (TODO → IN_PROGRESS → DONE), kolonlar arası drag-drop
- **Gerçek zamanlı senkronizasyon** — bir kullanıcının değişikliği diğer ekranlarda anlık yansır (SSE)
- **Optimistic Concurrency Control** — aynı görevde eş zamanlı değişiklikler versiyonlanır, çakışmalar tespit edilir
- **Çok kullanıcılı** — kayıt, giriş, görev atama, kullanıcı listesi
- **Rol tabanlı erişim** — MEMBER / ADMIN

## Teknoloji

**Backend:** Node.js, TypeScript, Express, PostgreSQL (LTREE extension), JWT + refresh token rotation, Server-Sent Events

**Frontend:** React 18, TypeScript, Vite, TailwindCSS, TanStack Query, React Router v6, @xyflow/react + dagre (Node Map), dnd-kit (Kanban + Dashboard)

**Altyapı:** Docker + Docker Compose

## Gereksinimler

Bilgisayarında şunlar kurulu olmalı:

- **Docker Desktop** (backend + veritabanı için) — https://www.docker.com/products/docker-desktop
- **Node.js 20+** ve **npm** (frontend için) — https://nodejs.org

Kontrol:

    docker --version
    docker compose version
    node --version
    npm --version

## Hızlı başlangıç

### 1. Projeyi al

    git clone <repo-url> task-tracker
    cd task-tracker

### 2. Environment değişkenleri

Backend için .env dosyası gereklidir. Zaten bir .env dosyan varsa üzerine yazma, sadece eksik değişkenleri kontrol et. Yoksa backend/.env dosyası oluştur ve aşağıdaki değişkenleri ekle:

    NODE_ENV=development
    PORT=4000
    DATABASE_URL=postgres://tasktracker:tasktracker@postgres:5432/task_tracker
    JWT_ACCESS_SECRET=dev-access-secret-change-in-prod
    JWT_REFRESH_SECRET=dev-refresh-secret-change-in-prod
    JWT_ACCESS_TTL=15m
    JWT_REFRESH_TTL=30d
    CORS_ORIGIN=http://localhost:5173

Frontend .env (opsiyonel — Vite proxy aktif, genelde gerek yok). frontend/.env dosyasına:

    VITE_API_BASE_URL=/api/v1

### 3. Backend + veritabanını Docker ile ayağa kaldır

    docker compose up -d

Bu komut:
- PostgreSQL container'ını başlatır
- Migration'ları otomatik çalıştırır (migrator servisi)
- Backend container'ını build eder ve çalıştırır (localhost:4000)

Servis bağımlılık zinciri: PostgreSQL healthy → migrator çalışır ve biter → backend başlar.

Loglara bakmak istersen:

    docker compose logs -f backend
    docker compose logs -f postgres

Backend'in ayağa kalktığını doğrula:

    curl http://localhost:4000/health

### 4. Frontend'i çalıştır

Ayrı bir terminalde:

    cd frontend
    npm install
    npm run dev

Vite http://localhost:5173 adresinde ayağa kalkar.

### 5. Tarayıcıda aç

    http://localhost:5173

Login ekranı çıkacak.

## Kullanıcı hesabı

### Yeni hesap oluştur

Login ekranında "Hesabın yok mu? Kayıt ol" linkine tıkla, formu doldur. Parola kuralları:
- En az 12 karakter
- En az bir büyük harf, bir küçük harf ve bir rakam

Kayıt sonrası otomatik login yapılır ve Dashboard'a yönlendirilirsin.

### Mevcut hesapla giriş

Daha önce oluşturduğun hesabın email ve parolasıyla giriş yap.

## Yaygın komutlar

### Docker

    docker compose up -d              # servisleri arka planda başlat
    docker compose down               # servisleri durdur
    docker compose down -v            # servisleri durdur + veritabanı verilerini SİL
    docker compose build backend      # backend değiştiğinde yeniden derle
    docker compose restart backend    # backend'i yeniden başlat
    docker compose logs -f backend    # backend loglarını canlı izle
    docker compose ps                 # çalışan servisleri listele

### Veritabanı

Veritabanına doğrudan bağlan:

    docker compose exec postgres psql -U tasktracker -d task_tracker

Örnek sorgu:

    SELECT id, title, status FROM tasks WHERE archived_at IS NULL LIMIT 10;

Migration'ları sıfırdan çalıştırmak istersen (VERİ KAYBEDER):

    docker compose down -v
    docker compose up -d

### Frontend

    cd frontend
    npm run dev          # dev sunucu (HMR)
    npm run build        # production build
    npm run preview      # production build'i önizle
    npm run lint         # ESLint
    npm run typecheck    # TypeScript kontrolü

### Backend (local geliştirme, container dışı çalıştırmak istersen)

    cd backend
    npm install
    npm run dev          # tsx watch modu
    npm run build        # dist/ klasörüne compile
    npm run start        # compile edilmiş kodu çalıştır

Not: container dışı çalıştırıyorsan DATABASE_URL'deki host'u localhost olarak değiştir:

    DATABASE_URL=postgres://tasktracker:tasktracker@localhost:5432/task_tracker

## Proje yapısı

    task-tracker/
    ├── backend/
    │   ├── src/
    │   │   ├── modules/
    │   │   │   ├── auth/          # login, register, refresh, logout
    │   │   │   ├── tasks/         # görev CRUD, kanban, tree, subtree
    │   │   │   ├── users/         # kullanıcı listesi
    │   │   │   └── events/        # SSE, event-bus, pg-listener
    │   │   ├── db/                # pool, migrations
    │   │   ├── middleware/        # auth, validation, error
    │   │   ├── config/            # env, logger
    │   │   └── common/            # errors, constants, utils
    │   ├── package.json
    │   └── Dockerfile
    ├── frontend/
    │   ├── src/
    │   │   ├── pages/             # route entry point'leri
    │   │   ├── features/
    │   │   │   ├── auth/          # AuthContext, login/register
    │   │   │   ├── tasks/         # ortak task hook'ları ve dialog
    │   │   │   ├── kanban/        # Kanban ekranı
    │   │   │   ├── node-map/      # Node Map ekranı
    │   │   │   └── dashboard/     # Dashboard ekranı
    │   │   ├── shared/            # httpClient, queryClient, sseClient, types
    │   │   └── app/               # router, AppShell, SseGate
    │   ├── package.json
    │   └── vite.config.ts
    ├── docker-compose.yml
    └── README.md

## Ekranlar

- **/ (Dashboard)** — sana atanan TODO ve IN_PROGRESS görevler; tik ile ilerlet, drag ile kolon değiştir, karta tıkla → görev detay dialogu
- **/kanban** — kök seviye Kanban panosu
- **/kanban/:parentId** — bir görevin alt scope'una drill down
- **/node-map** — tüm görev ağacının hiyerarşik haritası; root'lardan tutup ağacı taşıyabilirsin
- **/login** — giriş sayfası
- **/register** — yeni hesap oluşturma

## Sorun giderme

### Backend "connection refused" veriyor

Docker Desktop açık mı kontrol et:

    docker info

"Cannot connect to the Docker daemon" alıyorsan Docker Desktop'u başlat:

    open -a Docker

Balina simgesi yeşil olana kadar bekle (30-60 saniye).

Postgres henüz hazır olmamış olabilir:

    docker compose logs postgres | grep "database system is ready"

### Migration hatası

Veritabanını sıfırla:

    docker compose down -v
    docker compose up -d

### Frontend "Network Error" gösteriyor

Backend ayakta mı kontrol et:

    curl http://localhost:4000/health

CORS hatası alıyorsan backend/.env içindeki CORS_ORIGIN değerinin http://localhost:5173 olduğundan emin ol.

### Vite portu (5173) doluysa

    cd frontend
    npm run dev -- --port 5174

Sonra backend/.env dosyasında CORS_ORIGIN değerini http://localhost:5174 olarak güncelle ve backend'i yeniden başlat.

### "psql: role does not exist"

Docker exec ile bağlanırken doğru kullanıcıyı ver:

    docker compose exec postgres psql -U tasktracker -d task_tracker

### Giriş yapılamıyor / "this.users.findByEmail is not a function"

Backend'in rebuild edilmesi gerekiyor:

    docker compose build backend
    docker compose up -d

## Servisleri kapatmak

    docker compose down          # backend + postgres durur, veri kalır

Frontend'i Ctrl+C ile durdur.

Tüm verileri silmek için:

    docker compose down -v

## Notlar

- Bu proje development ortamı için yapılandırılmıştır. Production ortamına taşırken HTTPS, refresh token'ın httpOnly cookie'ye aktarılması, rate limiting ve secret management gibi ek güvenlik adımları gereklidir.
- Şifreler veritabanında argon2id algoritması ile hash'lenmiş olarak tutulur.
- Access token memory'de, refresh token localStorage'da saklanır (development ortamı için uygundur, production için httpOnly cookie'ye taşınmalıdır).
- Tüm kayıtlı ve aktif kullanıcılar görev atama dropdown'unda görünür.
- Görev oluşturma, güncelleme ve arşivleme işlemleri veritabanı tetikleyicileri aracılığıyla otomatik olarak audit log'a kaydedilir.
