-- BOOKVERSE starter data (idempotent; safe to run once).
-- No sample books: the public library stays empty until real authors upload.
INSERT INTO categories (name, slug, icon) VALUES ('Badiiy adabiyot', 'fiction', 'book') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Fantastika', 'fantasy', 'sparkles') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Detektiv', 'detective', 'search') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Romantika', 'romance', 'heart') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Qissa va novella', 'short-stories', 'feather') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('She''riyat', 'poetry', 'pen') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Bolalar adabiyoti', 'children', 'smile') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Tarix', 'history', 'landmark') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Biografiya', 'biography', 'user') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Fan va ilm', 'science', 'atom') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Texnologiya', 'technology', 'cpu') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Psixologiya', 'psychology', 'brain') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Iqtisodiyot', 'economics', 'chart') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Falsafa', 'philosophy', 'bulb') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Diniy', 'religion', 'moon') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Sog''liq va turmush', 'health', 'heart') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('Til va adabiyot', 'linguistics', 'book') ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (name, slug, icon) VALUES ('San''at', 'art', 'palette') ON CONFLICT (slug) DO NOTHING;

-- Demo accounts: strong passwords are stored only in backend/.env.
-- The hashes below were generated from DEMO_AUTHOR_PASSWORD / DEMO_ADMIN_PASSWORD.
INSERT INTO users (username, email, hashed_password, full_name, is_admin, is_active, created_at, updated_at, last_seen) VALUES ('muallif', 'muallif@example.com', '$argon2id$v=19$m=65536,t=3,p=4$5mEB1h5oATcQV/i2TFOeKw$mhMJt7d2AgkNNQGNG6Aggh2XWvywXiykD2msOIZ/kI0', 'Namuna muallif', false, true, NOW(), NOW(), NOW()) ON CONFLICT (email) DO NOTHING;
INSERT INTO users (username, email, hashed_password, full_name, is_admin, is_active, created_at, updated_at, last_seen) VALUES ('admin', 'admin@example.com', '$argon2id$v=19$m=65536,t=3,p=4$9zpTt62y35Zz48w1F3MRTA$YZn1yv7ati+ndsocIXC0T7PwkvRQtkrnZKDJ28ZX3SQ', 'BOOKVERSE Admin', true, true, NOW(), NOW(), NOW()) ON CONFLICT (email) DO NOTHING;
