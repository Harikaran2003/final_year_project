-- Migration script to add treatment_cost and readmission_probability columns to patients table
-- Run this in your Supabase SQL Editor

-- Add treatment_cost column if it doesn't exist
ALTER TABLE patients 
ADD COLUMN IF NOT EXISTS treatment_cost DECIMAL(10,2) DEFAULT 0.00;

-- Add readmission_probability column if it doesn't exist  
ALTER TABLE patients
ADD COLUMN IF NOT EXISTS readmission_probability FLOAT DEFAULT 0.0;

-- Add email column if it doesn't exist (for follow-up messages)
ALTER TABLE patients
ADD COLUMN IF NOT EXISTS email VARCHAR(255);

-- Add updated_at column for tracking updates
ALTER TABLE patients
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Set default values for existing records
UPDATE patients SET treatment_cost = 0.00 WHERE treatment_cost IS NULL;
UPDATE patients SET readmission_probability = 0.0 WHERE readmission_probability IS NULL;

-- Optional: Add index for better query performance on analytics
CREATE INDEX IF NOT EXISTS idx_patients_doctor_id ON patients(doctor_id);
CREATE INDEX IF NOT EXISTS idx_patients_readmitted ON patients(readmitted);
CREATE INDEX IF NOT EXISTS idx_patients_risk ON patients(readmission_probability);
