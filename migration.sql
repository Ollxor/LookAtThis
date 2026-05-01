-- migration.sql
-- Paste this entire file into: Supabase Dashboard → SQL Editor → New query → Run
--
-- Creates the two tables the game needs (profiles + messages),
-- sets up Row Level Security so users can only write their own data,
-- and enables Realtime on the messages table.

-- ── Profiles ──────────────────────────────────────────────────────────────────
-- One row per user. Stores the display name they pick on first login.

create table if not exists profiles (
  id           uuid references auth.users on delete cascade primary key,
  display_name text not null check (char_length(display_name) between 1 and 30),
  created_at   timestamptz default now() not null
);

alter table profiles enable row level security;

create policy "profiles: anyone can read"
  on profiles for select using (true);

create policy "profiles: users insert their own"
  on profiles for insert with check (auth.uid() = id);

create policy "profiles: users update their own"
  on profiles for update using (auth.uid() = id);

-- ── Messages ──────────────────────────────────────────────────────────────────
-- Every chat message sent in the game world.
-- position_x/y record where in the world the message was sent.

create table if not exists messages (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users on delete cascade not null,
  display_name text not null,
  content      text not null check (char_length(content) between 1 and 500),
  created_at   timestamptz default now() not null,
  position_x   float,
  position_y   float
);

alter table messages enable row level security;

create policy "messages: anyone authenticated can read"
  on messages for select using (true);

create policy "messages: users insert as themselves"
  on messages for insert with check (auth.uid() = user_id);

-- ── Realtime ──────────────────────────────────────────────────────────────────
-- This makes new messages broadcast to all connected clients instantly.
-- Required for the live speech bubbles to work.

alter publication supabase_realtime add table messages;
