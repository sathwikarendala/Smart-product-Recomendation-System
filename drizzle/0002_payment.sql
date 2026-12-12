ALTER TABLE orders ADD COLUMN method TEXT NOT NULL DEFAULT 'cod';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN payment TEXT;
--> statement-breakpoint
CREATE TABLE payment_attempts(id TEXT PRIMARY KEY, gateway TEXT UNIQUE NOT NULL, basket TEXT NOT NULL, amount INTEGER NOT NULL);
