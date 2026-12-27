CREATE TABLE clusters (
	id INT PRIMARY KEY,
	name TEXT,
);

CREATE TABLE articles (
	url TEXT NOT NULL,
	content TEXT NOT NULL,
	html_content TEXT NOT NULL,
	id TEXT PRIMARY KEY,
	created_at timestamptz DEFAULT now(),
	title TEXT NOT NULL,
	subheadline TEXT,
	thumbnail_url TEXT,
	cluster_id INT,
	CONSTRAINT fk_cluster FOREIGN KEY (cluster_id) REFERENCES clusters (id)
);