-- ============================================
-- Supabase Database Schema for Hospital System
-- ============================================

-- 1. Profiles Table (KEY TABLE)
-- This table stores role-based user information linked to Supabase Auth
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  email text,
  role text check (role in ('admin', 'doctor')),
  is_approved boolean default false,
  full_name text,
  specialization text,
  created_at timestamp default now()
);

-- 2. Patients Table
create table if not exists patients (
  id uuid default gen_random_uuid() primary key,
  doctor_id uuid references profiles(id),
  name text,
  age int,
  symptoms text,
  diagnosis text,
  address text,
  gender text,
  bmi float,
  cholesterol float,
  blood_pressure text,
  diabetes text,
  hypertension text,
  medication_count int,
  length_of_stay int,
  discharge_destination text,
  phonenumber text,
  email text,
  readmitted boolean default false,
  readmission_probability float,
  created_at timestamp default now()
);

-- 3. RLS (Row Level Security) Policies

-- Enable RLS on profiles
alter table profiles enable row level security;

-- Doctors can read their own profile
create policy "Doctors read own profile"
on profiles
for select
using (auth.uid() = id);

-- Admins can read all profiles
create policy "Admins read all profiles"
on profiles
for select
using (
  exists (
    select 1 from profiles
    where id = auth.uid() and role = 'admin' and is_approved = true
  )
);

-- Enable RLS on patients
alter table patients enable row level security;

-- Doctors can read only their patients
create policy "Doctors read own patients"
on patients
for select
using (doctor_id = auth.uid());

-- Doctors can insert their own patients (only if approved)
create policy "Approved doctors insert own patients"
on patients
for insert
with check (
  doctor_id = auth.uid() and
  exists (
    select 1 from profiles
    where id = auth.uid() and role = 'doctor' and is_approved = true
  )
);

-- Doctors can update their own patients (only if approved)
create policy "Approved doctors update own patients"
on patients
for update
using (
  doctor_id = auth.uid() and
  exists (
    select 1 from profiles
    where id = auth.uid() and role = 'doctor' and is_approved = true
  )
);

-- Doctors can delete their own patients (only if approved)
create policy "Approved doctors delete own patients"
on patients
for delete
using (
  doctor_id = auth.uid() and
  exists (
    select 1 from profiles
    where id = auth.uid() and role = 'doctor' and is_approved = true
  )
);

-- Admins can read all patients
create policy "Admins read all patients"
on patients
for select
using (
  exists (
    select 1 from profiles
    where id = auth.uid() and role = 'admin' and is_approved = true
  )
);

-- ============================================
-- 4. Default Admin Account Setup
-- ============================================
-- 
-- Step 1: Create admin user in Supabase Dashboard
--   - Go to Supabase → Auth → Users
--   - Click "Add user" → "Create new user"
--   - Email: admin2026@gmail.com
--   - Password: admin@123
--   - Copy the User ID (UUID) after creation
--
-- Step 2: Insert admin profile (replace ADMIN_AUTH_USER_ID with actual UUID)
--
-- insert into profiles (id, email, role, is_approved, full_name)
-- values (
--   'ADMIN_AUTH_USER_ID',  -- Replace with actual UUID from Supabase Auth
--   'admin2026@gmail.com',
--   'admin',
--   true,
--   'System Administrator'
-- );
--
-- ============================================

-- Indexes for better performance
create index if not exists idx_profiles_role on profiles(role);
create index if not exists idx_profiles_is_approved on profiles(is_approved);
create index if not exists idx_patients_doctor_id on patients(doctor_id);
