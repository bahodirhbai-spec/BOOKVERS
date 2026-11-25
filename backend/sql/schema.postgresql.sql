-- BOOKVERSE database schema (schema.postgresql.sql)

CREATE TABLE categories (
	id SERIAL NOT NULL, 
	name VARCHAR(80) NOT NULL, 
	slug VARCHAR(80) NOT NULL, 
	icon VARCHAR(50), 
	description VARCHAR(300), 
	PRIMARY KEY (id)
);


CREATE INDEX ix_categories_id ON categories (id);

CREATE UNIQUE INDEX ix_categories_name ON categories (name);

CREATE UNIQUE INDEX ix_categories_slug ON categories (slug);

CREATE TABLE users (
	id SERIAL NOT NULL, 
	username VARCHAR(50) NOT NULL, 
	email VARCHAR(255) NOT NULL, 
	hashed_password VARCHAR(255) NOT NULL, 
	full_name VARCHAR(120), 
	bio TEXT, 
	avatar_url VARCHAR(500), 
	is_admin BOOLEAN NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	last_seen TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);


CREATE UNIQUE INDEX ix_users_email ON users (email);

CREATE INDEX ix_users_id ON users (id);

CREATE UNIQUE INDEX ix_users_username ON users (username);

CREATE TABLE books (
	id SERIAL NOT NULL, 
	title VARCHAR(250) NOT NULL, 
	slug VARCHAR(280) NOT NULL, 
	description TEXT NOT NULL, 
	author_name VARCHAR(150) NOT NULL, 
	owner_id INTEGER NOT NULL, 
	language VARCHAR(20) NOT NULL, 
	year INTEGER, 
	license VARCHAR(80) NOT NULL, 
	is_free BOOLEAN NOT NULL, 
	price FLOAT NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	views INTEGER NOT NULL, 
	downloads INTEGER NOT NULL, 
	cover_url VARCHAR(500), 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(owner_id) REFERENCES users (id) ON DELETE CASCADE
);


CREATE INDEX ix_books_created_at ON books (created_at);

CREATE INDEX ix_books_id ON books (id);

CREATE INDEX ix_books_owner_id ON books (owner_id);

CREATE UNIQUE INDEX ix_books_slug ON books (slug);

CREATE INDEX ix_books_status ON books (status);

CREATE INDEX ix_books_title ON books (title);

CREATE TABLE follows (
	follower_id INTEGER NOT NULL, 
	following_id INTEGER NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (follower_id, following_id), 
	FOREIGN KEY(follower_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(following_id) REFERENCES users (id) ON DELETE CASCADE
);


CREATE TABLE notifications (
	id SERIAL NOT NULL, 
	user_id INTEGER NOT NULL, 
	type VARCHAR(40) NOT NULL, 
	title VARCHAR(150) NOT NULL, 
	text TEXT NOT NULL, 
	link VARCHAR(300), 
	is_read BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);


CREATE INDEX ix_notifications_created_at ON notifications (created_at);

CREATE INDEX ix_notifications_user_id ON notifications (user_id);

CREATE TABLE book_categories (
	book_id INTEGER NOT NULL, 
	category_id INTEGER NOT NULL, 
	PRIMARY KEY (book_id, category_id), 
	FOREIGN KEY(book_id) REFERENCES books (id) ON DELETE CASCADE, 
	FOREIGN KEY(category_id) REFERENCES categories (id) ON DELETE CASCADE
);


CREATE TABLE book_files (
	id SERIAL NOT NULL, 
	book_id INTEGER NOT NULL, 
	filename VARCHAR(255) NOT NULL, 
	stored_name VARCHAR(255) NOT NULL, 
	url VARCHAR(500) NOT NULL, 
	kind VARCHAR(30) NOT NULL, 
	format VARCHAR(20) NOT NULL, 
	mime_type VARCHAR(100) NOT NULL, 
	size INTEGER NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(book_id) REFERENCES books (id) ON DELETE CASCADE
);


CREATE INDEX ix_book_files_book_id ON book_files (book_id);

CREATE TABLE book_images (
	id SERIAL NOT NULL, 
	book_id INTEGER NOT NULL, 
	url VARCHAR(500) NOT NULL, 
	caption VARCHAR(250), 
	sort_order INTEGER NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(book_id) REFERENCES books (id) ON DELETE CASCADE
);


CREATE INDEX ix_book_images_book_id ON book_images (book_id);

CREATE TABLE bookmarks (
	id SERIAL NOT NULL, 
	user_id INTEGER NOT NULL, 
	book_id INTEGER NOT NULL, 
	page INTEGER NOT NULL, 
	note TEXT, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(book_id) REFERENCES books (id) ON DELETE CASCADE
);


CREATE INDEX ix_bookmarks_book_id ON bookmarks (book_id);

CREATE INDEX ix_bookmarks_user_id ON bookmarks (user_id);

CREATE TABLE conversations (
	id SERIAL NOT NULL, 
	book_id INTEGER NOT NULL, 
	participant1_id INTEGER NOT NULL, 
	participant2_id INTEGER NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	hidden_for_participant1 BOOLEAN NOT NULL DEFAULT false,
	hidden_for_participant2 BOOLEAN NOT NULL DEFAULT false,
	PRIMARY KEY (id), 
	CONSTRAINT uq_conversation_participants UNIQUE (book_id, participant1_id, participant2_id), 
	FOREIGN KEY(book_id) REFERENCES books (id) ON DELETE CASCADE, 
	FOREIGN KEY(participant1_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(participant2_id) REFERENCES users (id) ON DELETE CASCADE
);


CREATE INDEX ix_conversations_book_id ON conversations (book_id);

CREATE INDEX ix_conversations_participant1_id ON conversations (participant1_id);

CREATE INDEX ix_conversations_participant2_id ON conversations (participant2_id);

CREATE TABLE favorites (
	user_id INTEGER NOT NULL, 
	book_id INTEGER NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (user_id, book_id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(book_id) REFERENCES books (id) ON DELETE CASCADE
);


CREATE TABLE reading_progress (
	user_id INTEGER NOT NULL, 
	book_id INTEGER NOT NULL, 
	page INTEGER NOT NULL, 
	scroll FLOAT NOT NULL, 
	percent FLOAT NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (user_id, book_id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(book_id) REFERENCES books (id) ON DELETE CASCADE
);


CREATE TABLE reports (
	id SERIAL NOT NULL, 
	user_id INTEGER NOT NULL, 
	book_id INTEGER NOT NULL, 
	reason TEXT NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(book_id) REFERENCES books (id) ON DELETE CASCADE
);


CREATE INDEX ix_reports_book_id ON reports (book_id);

CREATE INDEX ix_reports_status ON reports (status);

CREATE INDEX ix_reports_user_id ON reports (user_id);

CREATE TABLE reviews (
	id SERIAL NOT NULL, 
	user_id INTEGER NOT NULL, 
	book_id INTEGER NOT NULL, 
	rating INTEGER NOT NULL, 
	text TEXT NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_review_user_book UNIQUE (user_id, book_id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(book_id) REFERENCES books (id) ON DELETE CASCADE
);


CREATE INDEX ix_reviews_book_id ON reviews (book_id);

CREATE INDEX ix_reviews_user_id ON reviews (user_id);

CREATE TABLE messages (
	id SERIAL NOT NULL, 
	conversation_id INTEGER NOT NULL, 
	sender_id INTEGER NOT NULL, 
	text TEXT NOT NULL, 
	is_read BOOLEAN NOT NULL, 
	read_at TIMESTAMP WITHOUT TIME ZONE, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(conversation_id) REFERENCES conversations (id) ON DELETE CASCADE, 
	FOREIGN KEY(sender_id) REFERENCES users (id) ON DELETE CASCADE
);


CREATE INDEX ix_messages_conversation_id ON messages (conversation_id);

CREATE INDEX ix_messages_created_at ON messages (created_at);

CREATE INDEX ix_messages_sender_id ON messages (sender_id);

CREATE TABLE blocked_users (
	id SERIAL NOT NULL, 
	blocker_id INTEGER NOT NULL, 
	blocked_id INTEGER NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(blocker_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(blocked_id) REFERENCES users (id) ON DELETE CASCADE, 
	CONSTRAINT uq_blocked_users_pair UNIQUE (blocker_id, blocked_id)
);

CREATE INDEX ix_blocked_users_blocker_id ON blocked_users (blocker_id);

CREATE INDEX ix_blocked_users_blocked_id ON blocked_users (blocked_id);
