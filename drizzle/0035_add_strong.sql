CREATE TABLE IF NOT EXISTS "strong_profiles" (
	"user_id" text PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"start_date" varchar(10) NOT NULL,
	"saved_moves" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"custom_routines" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"weight_kg" real DEFAULT 74 NOT NULL,
	"height_cm" real DEFAULT 173 NOT NULL,
	"dumbbell_kg" real DEFAULT 5 NOT NULL,
	"kettlebell_kg" varchar(16) DEFAULT '4–6' NOT NULL,
	"default_rest_sec" integer DEFAULT 60 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "strong_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"date" varchar(10) NOT NULL,
	"type" varchar(4) DEFAULT 'A' NOT NULL,
	"exercises" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"plank_sec" integer DEFAULT 0 NOT NULL,
	"steps" integer DEFAULT 0 NOT NULL,
	"feel" varchar(16) DEFAULT 'moderate' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"habits" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"bonus_moves" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"duration_sec" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "strong_logs_user_date_idx" ON "strong_logs" ("user_id", "date");
