"""
Management command to populate treatment costs for existing patients
Run: python manage.py populate_treatment_costs
"""

from django.core.management.base import BaseCommand
from supabase import create_client
import os
from django.conf import settings

class Command(BaseCommand):
    help = 'Populate treatment costs for existing patients based on their medical data'

    def handle(self, *args, **kwargs):
        self.stdout.write('Starting treatment cost population...')
        
        # Initialize Supabase client
        try:
            supabase_url = getattr(settings, 'SUPABASE_URL', 'https://your-project.supabase.co')
            supabase_key = getattr(settings, 'SUPABASE_KEY', 'your-service-role-key')
            supabase = create_client(supabase_url, supabase_key)
        except Exception as e:
            self.stderr.write(f'Failed to connect to Supabase: {e}')
            return
        
        # Fetch all patients
        try:
            result = supabase.table('patients').select('*').execute()
            patients = result.data or []
        except Exception as e:
            self.stderr.write(f'Failed to fetch patients: {e}')
            return
        
        self.stdout.write(f'Found {len(patients)} patients')
        
        updated_count = 0
        
        for patient in patients:
            # Skip if already has treatment cost
            if patient.get('treatment_cost') and float(patient.get('treatment_cost', 0)) > 0:
                continue
            
            # Calculate estimated cost
            length_of_stay = int(patient.get('length_of_stay', 3))
            has_diabetes = int(patient.get('diabetes', 0) or 0)
            has_hypertension = int(patient.get('hypertension', 0) or 0)
            age = float(patient.get('age', 50))
            bmi = float(patient.get('bmi', 25))
            
            # Base cost + factors
            base_cost = 5000
            stay_cost = length_of_stay * 800
            condition_cost = (has_diabetes + has_hypertension) * 1500
            age_factor = 1.2 if age > 60 else 1.0
            bmi_factor = 1.1 if bmi > 30 else 1.0
            
            estimated_cost = (base_cost + stay_cost + condition_cost) * age_factor * bmi_factor
            estimated_cost = round(estimated_cost, 2)
            
            # Update patient record
            try:
                supabase.table('patients').update({
                    'treatment_cost': estimated_cost
                }).eq('id', patient['id']).execute()
                updated_count += 1
                self.stdout.write(f'Updated patient {patient.get("name", "Unknown")}: ${estimated_cost}')
            except Exception as e:
                self.stderr.write(f'Failed to update patient {patient.get("name")}: {e}')
        
        self.stdout.write(
            self.style.SUCCESS(f'Successfully updated {updated_count} patients with treatment costs')
        )
