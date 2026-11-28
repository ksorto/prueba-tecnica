CREATE TYPE "user_role" AS ENUM('admin', 'manager');--> statement-breakpoint
CREATE TABLE "app_user" (
	"id" serial PRIMARY KEY,
	"username" varchar(255) NOT NULL CONSTRAINT "app_user_username_uq" UNIQUE,
	"password_hash" text NOT NULL,
	"role" "user_role" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "category" (
	"code" varchar(20) PRIMARY KEY
);
--> statement-breakpoint
CREATE TABLE "load_rejection" (
	"id" serial PRIMARY KEY,
	"line_number" integer NOT NULL,
	"source_id" varchar(50),
	"raw_line" text NOT NULL,
	"reason" text NOT NULL,
	"rejected_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product" (
	"id" serial PRIMARY KEY,
	"upc_code" char(12) NOT NULL CONSTRAINT "product_upc_code_uq" UNIQUE,
	"upc_description" varchar(255),
	"category_code" varchar(20) NOT NULL,
	"subcategory_code" varchar(20) NOT NULL,
	"date_added" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_date" timestamp with time zone DEFAULT now() NOT NULL,
	"added_by" varchar(100) NOT NULL,
	"modified_by" varchar(100) NOT NULL,
	CONSTRAINT "product_upc_code_12_digits_ck" CHECK ("upc_code" ~ '^[0-9]{12}$')
);
--> statement-breakpoint
CREATE TABLE "subcategory" (
	"code" varchar(20) PRIMARY KEY,
	"category_code" varchar(20) NOT NULL,
	CONSTRAINT "subcategory_category_code_code_uq" UNIQUE("category_code","code")
);
--> statement-breakpoint
CREATE INDEX "product_category_subcategory_idx" ON "product" ("category_code","subcategory_code");--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_subcategory_fk" FOREIGN KEY ("category_code","subcategory_code") REFERENCES "subcategory"("category_code","code");--> statement-breakpoint
ALTER TABLE "subcategory" ADD CONSTRAINT "subcategory_category_code_category_code_fkey" FOREIGN KEY ("category_code") REFERENCES "category"("code");