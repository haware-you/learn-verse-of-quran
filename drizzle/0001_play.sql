CREATE TABLE "play_answers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"round_id" uuid NOT NULL,
	"item_index" smallint NOT NULL,
	"attempt" smallint NOT NULL,
	"item_type" text NOT NULL,
	"item_key" text NOT NULL,
	"given" text NOT NULL,
	"is_correct" boolean NOT NULL,
	"combo" integer NOT NULL,
	"points" integer NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "play_mastery" (
	"user_id" uuid NOT NULL,
	"item_type" text NOT NULL,
	"item_key" text NOT NULL,
	"box" smallint NOT NULL,
	"due_on" date NOT NULL,
	"times_seen" integer DEFAULT 1 NOT NULL,
	"times_wrong" integer DEFAULT 0 NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "play_mastery_user_id_item_type_item_key_pk" PRIMARY KEY("user_id","item_type","item_key"),
	CONSTRAINT "play_mastery_box_check" CHECK ("play_mastery"."box" between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE "play_rounds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"mode" text NOT NULL,
	"items" jsonb NOT NULL,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"hints_used" smallint DEFAULT 0 NOT NULL,
	"stars" smallint,
	"bonus" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "play_rounds_hints_check" CHECK ("play_rounds"."hints_used" between 0 and 3),
	CONSTRAINT "play_rounds_stars_check" CHECK ("play_rounds"."stars" between 1 and 3),
	CONSTRAINT "play_rounds_finished_check" CHECK (("play_rounds"."status" = 'completed') = ("play_rounds"."stars" is not null and "play_rounds"."finished_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "play_answers" ADD CONSTRAINT "play_answers_round_id_play_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."play_rounds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "play_mastery" ADD CONSTRAINT "play_mastery_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "play_rounds" ADD CONSTRAINT "play_rounds_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "play_answers_round_item_idx" ON "play_answers" USING btree ("round_id","item_index","attempt");--> statement-breakpoint
CREATE INDEX "play_mastery_due_idx" ON "play_mastery" USING btree ("user_id","due_on");--> statement-breakpoint
CREATE INDEX "play_rounds_user_started_idx" ON "play_rounds" USING btree ("user_id","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "play_rounds_one_open_idx" ON "play_rounds" USING btree ("user_id","mode") WHERE "play_rounds"."status" = 'in_progress';