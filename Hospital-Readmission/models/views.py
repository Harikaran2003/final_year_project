from django.views.decorators.csrf import csrf_exempt
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from django.core.mail import send_mail
from django.conf import settings
from supabase import create_client, Client

from .helper.get_authenticated_doctor import get_authenticated_doctor, get_authenticated_admin
from .models import Doctor, Patient
from .serializers import DoctorSerializer, PatientSerializer
from .supabase_client import supabase, supabase_admin

import joblib
import pandas as pd

# -------- DOCTOR AUTH -------- #
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status


@api_view(["POST"])
def signup_doctor(request):
    """
    Doctor signup using Supabase Auth + Profiles table
    """
    email = request.data.get("email")
    password = request.data.get("password")
    name = request.data.get("name")
    specialization = request.data.get("specialization")

    if not all([email, password, name, specialization]):
        return Response({"error": "All fields are required"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        # ✅ Step 1: Create user in Supabase Auth
        result = supabase.auth.sign_up({
            "email": email.strip().lower(),
            "password": password
        })

        if not result.user:
            return Response({"error": "Signup failed"}, status=status.HTTP_400_BAD_REQUEST)

        doctor_id = result.user.id
        print(f"DEBUG: signup_doctor - result.user.id: {doctor_id}")
        
        # ✅ Step 2: Store doctor profile in Supabase `profiles` table
        # Doctors start with is_approved=false and need admin approval
        profile_data = {
            "id": doctor_id,
            "email": email.strip().lower(),
            "full_name": name,
            "specialization": specialization,
            "role": "doctor",
            "is_approved": False  # Requires admin approval
        }
                
        try:
            profile_result = supabase_admin.table("profiles").upsert(profile_data).execute()
            print(f"DEBUG: signup_doctor - profile_result: {profile_result.data}")
        except Exception as pe:
            print(f"DEBUG: signup_doctor - profile insertion failed: {pe}")
            # If insertion fails, we still returned success before? 
            # No, we should probably return error if profile creation fails.
            return Response({"error": f"Failed to create profile: {str(pe)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        # ✅ Step 3: Return response
        return Response({
            "status": "Doctor signed up successfully",
            "doctor_id": doctor_id,
            "email": email,
            "name": name,
            "specialization": specialization,
            "role": "doctor"
        }, status=status.HTTP_201_CREATED)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

def _handle_successful_login(request, response):
    """Helper to handle profile fetching after successful Supabase auth"""
    profile = None
    try:
        prof_res = (
            supabase_admin.table("profiles")
            .select("id, email, full_name, specialization, role, is_approved")
            .eq("id", response.user.id)
            .single()
            .execute()
        )
        profile = prof_res.data if getattr(prof_res, "data", None) else None
    except Exception:
        profile = None

    # Special case: admin2026@gmail.com should be an admin
    if response.user.email == "admin2026@gmail.com":
        if not profile or profile.get("role") != "admin":
            # Create or update profile to be admin
            admin_profile = {
                "id": response.user.id,
                "email": response.user.email,
                "role": "admin",
                "is_approved": True,
                "full_name": "System Administrator"
            }
            try:
                supabase_admin.table("profiles").upsert(admin_profile).execute()
                profile = admin_profile
            except Exception as e:
                print(f"Error creating admin profile: {e}")

    # Infer role when profile missing (fallback)
    inferred_role = None
    is_approved = False
    if not profile:
        path = getattr(request, 'path', '') or ''
        if 'management/login' in path:
            inferred_role = 'management'
        else:
            inferred_role = 'doctor'
    else:
        role = profile.get("role", "doctor")
        is_approved = profile.get("is_approved", False)
        # Admins are always approved - bypass approval check for admins
        if role == "admin":
            is_approved = True

    return Response({
        "id": response.user.id,  # user_id from Supabase
        "email": response.user.email,
        "access_token": response.session.access_token,
        "refresh_token": response.session.refresh_token,
        "role": (profile or {}).get("role", inferred_role or "doctor"),
        "name": (profile or {}).get("full_name"),
        "specialization": (profile or {}).get("specialization"),
        "is_approved": is_approved,  # Include approval status (always true for admins)
    }, status=status.HTTP_200_OK)


@api_view(["POST"])
@csrf_exempt
def login_doctor(request):
    """
    Login doctor using Supabase authentication
    """
    data = request.data
    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return Response({"error": "Email and password required"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        # Supabase login
        response = supabase.auth.sign_in_with_password({
            "email": email.strip().lower(),
            "password": password,
        })

        if response.user and response.session:
            return _handle_successful_login(request, response)

        return Response({"error": "Invalid credentials or email not confirmed"}, status=status.HTTP_400_BAD_REQUEST)

    except Exception as e:
        error_str = str(e).lower()
        # If email is not confirmed, try to auto-confirm if this is a doctor we know
        if "email not confirmed" in error_str:
            try:
                # Find user by email using admin client
                users_res = supabase_admin.auth.admin.list_users()
                target_user = next((u for u in users_res if u.email.lower() == email.strip().lower()), None)
                
                if target_user:
                    # Auto-confirm the email
                    supabase_admin.auth.admin.update_user_by_id(
                        target_user.id, 
                        {"email_confirm": True}
                    )
                    # Try login again
                    response = supabase.auth.sign_in_with_password({
                        "email": email.strip().lower(),
                        "password": password,
                    })
                    if response.user and response.session:
                        return _handle_successful_login(request, response)
            except Exception as retry_e:
                print(f"Auto-confirm failed: {retry_e}")
        
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


@api_view(["POST"])
def forgot_password(request):
    """
    Send Supabase password reset email with redirect back to frontend reset page.
    Request: { "email": "" }
    """
    email = request.data.get("email")
    if not email:
        return Response({"error": "Email is required"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        # Build redirect URL to frontend reset page
        frontend_url = getattr(settings, "FRONTEND_URL", None) or "https://ai-neon-tau.vercel.app/"
        redirect_to = f"{frontend_url}/reset-password"

        # Generate recovery link with redirect_to
        link_result = supabase.auth.admin.generate_link({
            "type": "recovery",
            "email": email,
            "options": {
                "redirect_to": redirect_to
            }
        })
        
        # Extract the action link from the result
        action_link = link_result.properties.action_link
        
        # Send custom email with the generated link
        from django.core.mail import send_mail
        subject = "Password Reset Request"
        message = f"""
        Hello,
        
        You requested a password reset for your account.
        
        Click the following link to reset your password:
        {action_link}
        
        This link will expire in 24 hours.
        
        If you didn't request this reset, please ignore this email.
        
        Best regards,
        Hospital Readmission Team
        """
        
        send_mail(

            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[email],
            fail_silently=False,
            
        )

        return Response({
            "message": "If an account with that email exists, a password reset link has been sent."
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


@api_view(["POST"])
def reset_password(request):
    """
    Reset password using Supabase tokens from email link.
    Request: { "access_token": "...", "refresh_token": "..." (optional), "new_password": "..." }
    """
    access_token = request.data.get("access_token")
    refresh_token = request.data.get("refresh_token")
    new_password = request.data.get("new_password")

    if not access_token or not new_password:
        return Response(
            {"error": "Access token and new password are required"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        # Validate user from access token
        user_res = supabase.auth.get_user(access_token)
        user = getattr(user_res, "user", None)

        if not user:
            return Response({"error": "Invalid or expired reset token"}, status=status.HTTP_401_UNAUTHORIZED)

        user_id = user.id

        # Use admin API (requires service role key in settings.SUPABASE_KEY)
        supabase.auth.admin.update_user_by_id(user_id, {"password": new_password})

        # Optional: sign out session (best-effort)
        try:
            supabase.auth.sign_out()
        except Exception:
            pass

        return Response(
            {"message": "Password reset successfully. Please sign in with your new password."},
            status=status.HTTP_200_OK,
        )

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# -------- DOCTOR PROFILE -------- #
@api_view(["GET"])
def doctor_profile(request):
    """
    Return authenticated doctor's profile: id, email, full_name, specialization, role.
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    print(f"DEBUG: Fetching profile for doctor_id: {doctor_id}")
    
    try:
        # Get profile data from profiles table
        prof_res = (
            supabase.table("profiles")
            .select("id, full_name, specialization, role, email")
            .eq("id", doctor_id)
            .single()
            .execute()
        )
        profile = prof_res.data or {}
        print(f"DEBUG: Profile data from table: {profile}")
        
        # Also get email from Supabase auth.users as backup
        email = profile.get("email")  # Start with email from profile
        try:
            user_res = supabase.auth.admin.get_user_by_id(doctor_id)
            if user_res and user_res.user:
                auth_email = user_res.user.email
                print(f"DEBUG: Email from auth: {auth_email}")
                # Use auth email if profile email is missing
                if not email:
                    email = auth_email
        except Exception as e:
            print(f"Warning: Could not fetch user email from auth: {e}")
            # Continue with profile email if available
            
    except Exception as e:
        print(f"Error fetching doctor profile: {e}")
        profile = {}
        email = None

    # Return complete profile with all fields
    response_data = {
        "id": str(doctor_id),
        "email": email or "Not available",
        "name": profile.get("full_name") or "Not provided",
        "specialization": profile.get("specialization") or "Not specified",
        "role": profile.get("role", "doctor")
    }
    
    print(f"DEBUG: Returning profile data: {response_data}")
    
    return Response(response_data, status=status.HTTP_200_OK)

# -------- PATIENTS -------- #

@api_view(["POST"])
def add_patient(request):
    """
    Add patient + run prediction.
    Only authenticated doctor can add.
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    patient_data = request.data

    def _to_float(value, field_name):
        try:
            if value is None or value == "":
                raise ValueError(f"{field_name} is required")
            return float(value)
        except Exception:
            raise ValueError(f"Invalid value for {field_name}")

    def _to_int_from_yes_no(value, field_name):
        if value is None or value == "":
            raise ValueError(f"{field_name} is required")
        if isinstance(value, (int, float)):
            return int(value)
        v = str(value).strip().lower()
        if v in ("yes", "true", "1"): return 1
        if v in ("no", "false", "0"): return 0
        raise ValueError(f"Invalid value for {field_name}; expected Yes/No")

    try:
        # --- Clean and validate inputs ---
        cleaned = {
            "name": patient_data.get("name"),
            "address": patient_data.get("address"),
            "gender": patient_data.get("gender"),
            "discharge_destination": patient_data.get("discharge_destination"),
            "phonenumber": patient_data.get("phonenumber"),
            "email": patient_data.get("email"),
        }

        # Numeric casts
        cleaned["age"] = _to_float(patient_data.get("age"), "age")
        cleaned["bmi"] = _to_float(patient_data.get("bmi"), "bmi")
        cleaned["cholesterol"] = _to_float(patient_data.get("cholesterol"), "cholesterol")
        cleaned["medication_count"] = _to_float(patient_data.get("medication_count"), "medication_count")
        cleaned["length_of_stay"] = _to_float(patient_data.get("length_of_stay"), "length_of_stay")

        # Blood pressure: keep original string but validate format
        bp = patient_data.get("blood_pressure")
        if not bp or "/" not in str(bp):
            raise ValueError("Invalid value for blood_pressure; expected format 'SYS/DIA'")
        # Store as provided; preprocess will split
        cleaned["blood_pressure"] = str(bp)

        # Categorical Yes/No to 1/0
        cleaned["diabetes"] = _to_int_from_yes_no(patient_data.get("diabetes"), "diabetes")
        cleaned["hypertension"] = _to_int_from_yes_no(patient_data.get("hypertension"), "hypertension")

        # --- Run prediction (if ML models are available) ---
        if not load_ml_models() or cat_model is None:
            # ML models not available - use default values
            prob = 0.0
            readmitted = False
        else:
            df = preprocess_patient(cleaned)
            prob = float(cat_model.predict_proba(df)[0][1])
            readmitted = bool(int(prob >= 0.5))

        # --- Insert into Supabase ---
        record = {
            "doctor_id": doctor_id,
            **cleaned,
            "readmitted": readmitted,
            "readmission_probability": prob,
        }
        # Ensure integer DB columns are saved as integers
        db_record = dict(record)
        try:
            if "age" in db_record:
                db_record["age"] = int(round(float(db_record["age"])) )
            if "medication_count" in db_record:
                db_record["medication_count"] = int(round(float(db_record["medication_count"])) )
            if "length_of_stay" in db_record:
                db_record["length_of_stay"] = int(round(float(db_record["length_of_stay"])) )
            if "diabetes" in db_record:
                db_record["diabetes"] = int(db_record["diabetes"])  # 0/1
            if "hypertension" in db_record:
                db_record["hypertension"] = int(db_record["hypertension"])  # 0/1
        except Exception:
            pass

        result = supabase_admin.table("patients").insert(db_record).execute()

        if not result.data:
            raise Exception("Failed to insert patient record")

        return Response(result.data[0], status=status.HTTP_201_CREATED)

    except ValueError as ve:
        return Response({"error": str(ve)}, status=status.HTTP_400_BAD_REQUEST)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(["GET"])
def get_patients_for_doctor_id(request, doctor_id):
    """
    List all patients for a specific doctor ID (Internal/Admin use)
    """
    try:
        result = supabase_admin.table("patients").select("*").eq("doctor_id", doctor_id).execute()
        return Response(result.data or [], status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(["GET"])
def get_all_patients(request):
    """
    Get all patients in the system (for admin or analytics).
    """
    try:
        result = supabase_admin.table("patients").select("*").execute()
        patients = result.data or []
        return Response(patients, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(["GET"])
def get_patients(request):
    """
    Get all patients for the authenticated doctor.
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    try:
        result = supabase_admin.table("patients").select("*").eq("doctor_id", doctor_id).execute()
        return Response(result.data or [], status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)




@api_view(["GET"])
def total_patients(request):
    """
    Get total number of patients for the authenticated doctor.
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    try:
        result = supabase_admin.table("patients").select("id").eq("doctor_id", doctor_id).execute()
        total = len(result.data or [])

        return Response({
            "doctor_id": doctor_id,
            "total_patients": total
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(["GET"])
def high_risk_patients(request):
    """
    Get all high-risk patients for the authenticated doctor
    Threshold: >= 0.7
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    try:
        result = (
            supabase_admin.table("patients")
            .select("*")
            .eq("doctor_id", doctor_id)
            .gte("readmission_probability", 0.7)
            .execute()
        )
        high_risk = result.data or []

        return Response({
            "doctor_id": doctor_id,
            "high_risk_count": len(high_risk),
            "patients": high_risk
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)
@api_view(["GET"])
def high_risk_stats(request):
    """
    Get high-risk patient stats for the authenticated doctor's patients
    Threshold: >= 0.7 readmission probability
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    try:
        # Fetch only patients belonging to this doctor
        result = (
            supabase_admin.table("patients")
            .select("*")
            .eq("doctor_id", doctor_id)
            .execute()
        )
        patients = result.data or []

        total = len(patients)
        high_risk = [p for p in patients if float(p.get("readmission_probability", 0)) >= 0.7]

        return Response({
            "doctor_id": doctor_id,
            "total_patients": total,
            "high_risk_count": len(high_risk),
            "patients": high_risk   # if you don’t want the list, you can remove this line
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


@api_view(["GET"])
def readmission_rate(request):
    """
    Get readmission rate for the authenticated doctor
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    try:
        result = supabase_admin.table("patients").select("*").eq("doctor_id", doctor_id).execute()
        patients = result.data or []

        total = len(patients)
        readmitted_count = sum(1 for p in patients if p.get("readmitted") is True)

        rate = (readmitted_count / total * 100) if total > 0 else 0

        return Response({
            "doctor_id": doctor_id,
            "total_patients": total,
            "readmitted_count": readmitted_count,
            "readmission_rate_percent": round(rate, 2)
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)
@api_view(["GET"])
def readmitted_patients_by_doctor(request):
    """
    Get readmission rate for the authenticated doctor's patients
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    try:
        result = supabase_admin.table("patients").select("*").eq("doctor_id", doctor_id).execute()
        patients = result.data or []

        total = len(patients)
        readmitted_count = sum(1 for p in patients if p.get("readmitted") is True)
        rate = (readmitted_count / total * 100) if total > 0 else 0

        return Response({
            "doctor_id": doctor_id,
            "total_patients": total,
            "readmitted_count": readmitted_count,
            "readmission_rate_percent": round(rate, 2)
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

# -------- MANAGEMENT (minimal safe implementations) -------- #
@api_view(["GET"])
def management_list_doctors(request):
    """
    Return list of doctors from profiles. Requires authenticated management user.
    """
    # Authenticate via Supabase token
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.split(" ")[-1] if auth_header else None
    if not token:
        return Response({"error": "Unauthorized"}, status=status.HTTP_401_UNAUTHORIZED)

    try:
        user_res = supabase.auth.get_user(token)
        if not getattr(user_res, "user", None):
            return Response({"error": "Unauthorized"}, status=status.HTTP_401_UNAUTHORIZED)
        user_id = user_res.user.id

        # Check role for this user
        prof_res = (
            supabase.table("profiles")
            .select("id, role")
            .eq("id", user_id)
            .single()
            .execute()
        )
        prof = prof_res.data or {}
        if (prof.get("role") or "").lower() != "management":
            return Response({"error": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)

        # List doctors
        docs_res = (
            supabase.table("profiles")
            .select("id, full_name, specialization, role")
            .eq("role", "doctor")
            .execute()
        )
        doctors = docs_res.data or []
        # Normalize keys
        normalized = [
            {
                "id": d.get("id"),
                "name": d.get("full_name"),
                "specialization": d.get("specialization"),
                "role": d.get("role"),
            }
            for d in doctors
        ]
        return Response(normalized, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# -------- ADMIN ENDPOINTS (Approve Doctors) -------- #
@api_view(["GET"])
def admin_pending_doctors(request):
    """
    Get list of pending doctors awaiting approval.
    Requires authenticated admin user.
    """
    admin_id, error_response = get_authenticated_admin(request)
    if error_response:
        return error_response

    try:
        # Get all doctors with is_approved=False
        print(f"DEBUG: admin_pending_doctors called by {admin_id}")
        result = (
            supabase_admin.table("profiles")
            .select("*")
            .eq("role", "doctor")
            .neq("is_approved", True)
            .order("created_at", desc=True)
            .execute()
        )
        print(f"DEBUG: Pending doctors query result: {result.data}")
        
        pending_doctors = result.data or []
        
        return Response({
            "pending_doctors": pending_doctors,
            "count": len(pending_doctors)
        }, status=status.HTTP_200_OK)
    
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["POST"])
def admin_approve_doctor(request, doctor_id):
    """
    Approve a doctor account.
    Requires authenticated admin user.
    """
    admin_id, error_response = get_authenticated_admin(request)
    if error_response:
        return error_response

    try:
        # Update doctor's is_approved to True
        result = (
            supabase_admin.table("profiles")
            .update({"is_approved": True})
            .eq("id", doctor_id)
            .eq("role", "doctor")
            .execute()
        )
        
        if not result.data:
            return Response({"error": "Doctor not found"}, status=status.HTTP_404_NOT_FOUND)
        
        updated_doctor = result.data[0]
        
        # Proactively confirm doctor's email when approving
        try:
            supabase_admin.auth.admin.update_user_by_id(
                doctor_id, 
                {"email_confirm": True}
            )
        except Exception as ce:
            print(f"Failed to confirm email for doctor {doctor_id}: {ce}")
        
        return Response({
            "message": "Doctor approved successfully",
            "doctor": {
                "id": updated_doctor.get("id"),
                "email": updated_doctor.get("email"),
                "name": updated_doctor.get("full_name"),
                "specialization": updated_doctor.get("specialization"),
                "is_approved": updated_doctor.get("is_approved")
            }
        }, status=status.HTTP_200_OK)
    
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["DELETE"])
def admin_remove_doctor(request, doctor_id):
    """
    Remove/Delete a doctor account.
    Requires authenticated admin user.
    Once removed, the doctor cannot login again.
    """
    admin_id, error_response = get_authenticated_admin(request)
    if error_response:
        return error_response

    try:
        # First, verify the doctor exists
        print(f"DEBUG: admin_remove_doctor called by {admin_id} for doctor {doctor_id}")
        
        # Get doctor profile
        result = (
            supabase_admin.table("profiles")
            .select("*")
            .eq("id", doctor_id)
            .eq("role", "doctor")
            .execute()
        )
        
        if not result.data:
            return Response({"error": "Doctor not found"}, status=status.HTTP_404_NOT_FOUND)
        
        doctor = result.data[0]
        
        # Delete all patients associated with this doctor first
        try:
            patients_result = supabase_admin.table("patients").select("id").eq("doctor_id", doctor_id).execute()
            if patients_result.data:
                # Delete follow-up messages for these patients
                patient_ids = [p['id'] for p in patients_result.data]
                for pid in patient_ids:
                    try:
                        supabase_admin.table("followup_messages").delete().eq("patient_id", str(pid)).execute()
                    except Exception:
                        pass
                
                # Delete patients
                supabase_admin.table("patients").delete().eq("doctor_id", doctor_id).execute()
        except Exception as e:
            print(f"Warning: Could not delete patients: {e}")
        
        # Delete follow-up messages by this doctor
        try:
            supabase_admin.table("followup_messages").delete().eq("doctor_id", doctor_id).execute()
        except Exception:
            pass
        
        # Finally, delete the doctor's profile
        delete_result = (
            supabase_admin.table("profiles")
            .delete()
            .eq("id", doctor_id)
            .eq("role", "doctor")
            .execute()
        )
        
        # Also try to delete from Supabase Auth (if possible)
        try:
            supabase_admin.auth.admin.delete_user(doctor_id)
        except Exception as auth_error:
            print(f"Warning: Could not delete from auth: {auth_error}")
        
        print(f"DEBUG: Doctor {doctor_id} removed successfully")
        
        return Response({
            "message": "Doctor removed successfully",
            "removed_doctor": {
                "id": doctor.get("id"),
                "email": doctor.get("email"),
                "name": doctor.get("full_name")
            }
        }, status=status.HTTP_200_OK)
    
    except Exception as e:
        print(f"ERROR: Failed to remove doctor: {e}")
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["GET"])
def admin_all_doctors(request):
    """
    Get list of all doctors (approved and pending).
    Requires authenticated admin user.
    """
    admin_id, error_response = get_authenticated_admin(request)
    if error_response:
        return error_response

    try:
        # Get all doctors
        print(f"DEBUG: admin_all_doctors called by {admin_id}")
        result = (
            supabase_admin.table("profiles")
            .select("*")
            .eq("role", "doctor")
            .order("created_at", desc=True)
            .execute()
        )
        print(f"DEBUG: All doctors query result: {result.data}")
        
        doctors = result.data or []
        
        return Response({
            "doctors": doctors,
            "total": len(doctors),
            "approved": sum(1 for d in doctors if d.get("is_approved", False)),
            "pending": sum(1 for d in doctors if not d.get("is_approved", False))
        }, status=status.HTTP_200_OK)
    
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["GET"])
def admin_analytics_comprehensive(request):
    """
    Comprehensive analytics for admin dashboard including revenue, readmission rates, and performance metrics.
    Requires authenticated admin user.
    """
    admin_id, error_response = get_authenticated_admin(request)
    if error_response:
        return error_response

    try:
        # Fetch all patients
        patients_result = supabase_admin.table("patients").select("*").execute()
        patients = patients_result.data or []
        
        total_patients = len(patients)
        
        # Calculate or estimate revenue for patients without treatment_cost
        def estimate_revenue(patient):
            cost = patient.get('treatment_cost')
            if cost and float(cost) > 0:
                return float(cost)
            # Estimate based on length of stay and procedures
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
            
            estimated = (base_cost + stay_cost + condition_cost) * age_factor * bmi_factor
            return round(estimated, 2)
        
        # Calculate readmission stats
        readmitted_patients = [p for p in patients if p.get('readmitted') is True]
        readmitted_count = len(readmitted_patients)
        not_readmitted_count = total_patients - readmitted_count
        readmission_rate = round((readmitted_count / total_patients * 100) if total_patients > 0 else 0, 2)
        success_rate = round(100 - readmission_rate, 2)  # Lower readmission = higher success
        
        # Risk distribution
        high_risk_patients = [p for p in patients if float(p.get('readmission_probability', 0)) >= 0.7]
        medium_risk_patients = [p for p in patients if 0.3 <= float(p.get('readmission_probability', 0)) < 0.7]
        low_risk_patients = [p for p in patients if float(p.get('readmission_probability', 0)) < 0.3]
        
        # Revenue calculation with estimates
        total_revenue = sum(estimate_revenue(p) for p in patients)
        avg_treatment_cost = round(total_revenue / total_patients, 2) if total_patients > 0 else 0
        
        # Revenue by doctor
        doctor_revenue = {}
        for p in patients:
            doc_id = p.get('doctor_id', 'unknown')
            if doc_id not in doctor_revenue:
                doctor_revenue[doc_id] = 0
            doctor_revenue[doc_id] += estimate_revenue(p)
        
        # Patient trend by month (last 6 months)
        from datetime import datetime, timedelta
        six_months_ago = datetime.now() - timedelta(days=180)
        monthly_patients = {}
        monthly_revenue = {}
        
        for p in patients:
            created_at = p.get('created_at', '')
            if created_at:
                try:
                    date = datetime.fromisoformat(created_at.replace('Z', '+00:00'))
                    if date.timestamp() >= six_months_ago.timestamp():
                        month_key = date.strftime('%Y-%m')
                        monthly_patients[month_key] = monthly_patients.get(month_key, 0) + 1
                        monthly_revenue[month_key] = monthly_revenue.get(month_key, 0) + estimate_revenue(p)
                except:
                    pass
        
        # If no historical data, generate current month data
        if not monthly_patients:
            current_month = datetime.now().strftime('%Y-%m')
            monthly_patients[current_month] = total_patients
            monthly_revenue[current_month] = total_revenue
        
        # Sort months
        sorted_months = sorted(list(monthly_patients.keys()))
        patient_trend_data = [{'month': m, 'patients': monthly_patients.get(m, 0)} for m in sorted_months]
        revenue_trend_data = [{'month': m, 'revenue': round(monthly_revenue.get(m, 0), 2)} for m in sorted_months]
        
        # Doctor performance with revenue
        doctor_performance = {}
        for p in patients:
            doc_id = p.get('doctor_id', 'unknown')
            if doc_id not in doctor_performance:
                doctor_performance[doc_id] = {
                    'total_patients': 0,
                    'high_risk': 0,
                    'readmitted': 0,
                    'revenue': 0
                }
            doctor_performance[doc_id]['total_patients'] += 1
            doctor_performance[doc_id]['revenue'] += estimate_revenue(p)
            if float(p.get('readmission_probability', 0)) >= 0.7:
                doctor_performance[doc_id]['high_risk'] += 1
            if p.get('readmitted') is True:
                doctor_performance[doc_id]['readmitted'] += 1
        
        # Get doctor names
        doctors_result = supabase_admin.table("profiles").select("id, full_name").eq("role", "doctor").execute()
        doctor_names = {d['id']: d['full_name'] for d in (doctors_result.data or [])}
        
        doctor_stats_list = []
        for doc_id, stats in doctor_performance.items():
            doctor_stats_list.append({
                'doctor_id': doc_id,
                'doctor_name': doctor_names.get(doc_id, f'Doctor {doc_id[:8]}...'),
                'total_patients': stats['total_patients'],
                'high_risk_patients': stats['high_risk'],
                'readmitted_patients': stats['readmitted'],
                'success_rate': round((1 - stats['readmitted'] / stats['total_patients']) * 100, 2) if stats['total_patients'] > 0 else 100,
                'revenue': round(stats['revenue'], 2)
            })
        
        # Sort by revenue (descending)
        doctor_stats_list.sort(key=lambda x: x['revenue'], reverse=True)
        
        return Response({
            'overview': {
                'total_patients': total_patients,
                'readmitted_patients': readmitted_count,
                'not_readmitted_patients': not_readmitted_count,
                'readmission_rate': readmission_rate,
                'success_rate': success_rate,
                'total_revenue': round(total_revenue, 2),
                'avg_treatment_cost': avg_treatment_cost
            },
            'risk_distribution': {
                'high_risk': len(high_risk_patients),
                'medium_risk': len(medium_risk_patients),
                'low_risk': len(low_risk_patients)
            },
            'patient_trend': patient_trend_data,
            'revenue_trend': revenue_trend_data,
            'doctor_performance': doctor_stats_list,
            'readmission_by_month': patient_trend_data,
            'revenue_by_month': revenue_trend_data
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        print(f"ERROR: admin_analytics_comprehensive failed: {e}")
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["GET"])
def doctor_stats(request):
    """
    Get stats for the authenticated doctor:
    - Total patients
    - High-risk patients
    - Average readmission probability
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    try:
        result = supabase_admin.table("patients").select("*").eq("doctor_id", doctor_id).execute()
        patients = result.data or []

        total = len(patients)
        high_risk = [p for p in patients if float(p.get("readmission_probability", 0)) >= 0.7]
        avg_prob = sum(float(p.get("readmission_probability", 0)) for p in patients) / total if total > 0 else 0

        return Response({
            "doctor_id": doctor_id,
            "total_patients": total,
            "high_risk_count": len(high_risk),
            "avg_readmission_probability": round(avg_prob, 3),
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(["GET"])
def get_patient(request, patient_id):
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    try:
        result = supabase_admin.table("patients").select("*").eq("id", str(patient_id)).eq("doctor_id", doctor_id).execute()
        if not result.data:
            return Response({"error": "Patient not found or unauthorized"}, status=status.HTTP_404_NOT_FOUND)
        return Response(result.data[0], status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(["POST"])
def send_followup_message(request, patient_id):
    """
    Authenticated doctor sends follow-up message to their patient via email.
    Message will also be stored in followup_messages table.
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    try:
        patient_id_str = str(patient_id)
        message = request.data.get("message")
        if not message:
            return Response({"error": "Message content is required"}, status=status.HTTP_400_BAD_REQUEST)

        # --- Fetch patient ---
        patient_result = supabase_admin.table("patients").select("*").eq("id", patient_id_str).execute()
        if not patient_result.data:
            return Response({"error": "Patient not found"}, status=status.HTTP_404_NOT_FOUND)

        patient = patient_result.data[0]

        # --- Ensure doctor is allowed ---
        if patient["doctor_id"] != doctor_id:
            return Response({"error": "You are not the assigned doctor"}, status=status.HTTP_403_FORBIDDEN)

        patient_email = patient.get("email")
        if not patient_email:
            return Response({"error": "Patient does not have an email"}, status=status.HTTP_400_BAD_REQUEST)

        # --- Store message ---
        supabase_admin.table("followup_messages").insert({
            "doctor_id": doctor_id,
            "patient_id": patient_id_str,
            "message": message
        }).execute()

        # --- Send email ---
        try:
            send_mail(
                subject="Follow-up from Your Doctor",
                message=message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[patient_email],
                fail_silently=False,
            )
        except Exception as mail_error:
            # If email fails, we still stored it in DB, but warn user
            return Response(
                {"success": True, "message": f"Message saved but email failed: {str(mail_error)}"},
                status=status.HTTP_200_OK
            )

        return Response(
            {"success": True, "message": f"Follow-up sent to {patient_email}"},
            status=status.HTTP_200_OK
        )

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(["PUT", "PATCH"])
def update_patient(request, patient_id):
    """
    Update patient details (only assigned doctor can update).
    Recalculates readmission after update.
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    try:
        # --- Fetch patient ---
        patient_result = supabase_admin.table("patients").select("*").eq("id", str(patient_id)).execute()
        if not patient_result.data:
            return Response({"error": "Patient not found"}, status=status.HTTP_404_NOT_FOUND)

        patient = patient_result.data[0]

        # --- Ensure doctor owns this patient ---
        if patient["doctor_id"] != doctor_id:
            return Response({"error": "You are not the assigned doctor"}, status=status.HTTP_403_FORBIDDEN)

        # --- Update patient fields ---
        update_data = {}
        allowed_fields = [
            "name", "address", "age", "gender", "bmi", "cholesterol",
            "blood_pressure", "diabetes", "hypertension",
            "medication_count", "length_of_stay", "discharge_destination",
            "phonenumber", "email"
        ]
        for field in allowed_fields:
            if field in request.data:
                update_data[field] = request.data[field]

        if not update_data:
            return Response({"error": "No valid fields provided"}, status=status.HTTP_400_BAD_REQUEST)

        # --- Build object used for prediction (merge existing with updates) ---
        merged_patient = {**patient, **update_data}

        # --- Normalize fields BEFORE preprocessing ---
        def _to_float(value):
            if value is None or value == "":
                return value
            try:
                return float(value)
            except Exception:
                return value

        def _yn_to_int(value):
            if value is None or value == "":
                return value
            if isinstance(value, (int, float)):
                return int(value)
            v = str(value).strip().lower()
            if v in ("yes", "true", "1"): return 1
            if v in ("no", "false", "0"): return 0
            return value

        normalized = dict(merged_patient)
        # Numeric casts for model features
        for num_key in ["age", "bmi", "cholesterol", "medication_count", "length_of_stay"]:
            if num_key in normalized:
                normalized[num_key] = _to_float(normalized[num_key])
        # Yes/No to 0/1 flags
        for flag_key in ["diabetes", "hypertension"]:
            if flag_key in normalized:
                normalized[flag_key] = _yn_to_int(normalized[flag_key])
        # Blood pressure format validation (store original string)
        if "blood_pressure" in normalized:
            bp = normalized["blood_pressure"]
            if not bp or "/" not in str(bp):
                return Response({"error": "Invalid value for blood_pressure; expected format 'SYS/DIA'"}, status=status.HTTP_400_BAD_REQUEST)
            normalized["blood_pressure"] = str(bp)

        # --- Preprocess and predict (if ML models are available) ---
        if not load_ml_models() or cat_model is None:
            # ML models not available - keep existing prediction
            prob = patient.get("readmission_probability", 0.0)
            readmitted = bool(patient.get("readmitted", False))
        else:
            df = preprocess_patient(normalized)
            prob = float(cat_model.predict_proba(df)[0][1])
            prediction = int(prob >= 0.5)
            readmitted = bool(prediction)

        # --- Prepare DB update payload (types coerced) ---
        update_data["readmitted"] = readmitted
        update_data["readmission_probability"] = float(prob)

        try:
            if "age" in update_data:
                update_data["age"] = int(round(float(update_data["age"])) )
            if "medication_count" in update_data:
                update_data["medication_count"] = int(round(float(update_data["medication_count"])) )
            if "length_of_stay" in update_data:
                update_data["length_of_stay"] = int(round(float(update_data["length_of_stay"])) )
            if "diabetes" in update_data:
                v = update_data["diabetes"]
                if isinstance(v, str):
                    update_data["diabetes"] = 1 if v.strip().lower() in ("yes","true","1") else 0
                else:
                    update_data["diabetes"] = int(v)
            if "hypertension" in update_data:
                v = update_data["hypertension"]
                if isinstance(v, str):
                    update_data["hypertension"] = 1 if v.strip().lower() in ("yes","true","1") else 0
                else:
                    update_data["hypertension"] = int(v)
        except Exception:
            pass

        # --- Perform update ---
        updated = supabase_admin.table("patients").update(update_data).eq("id", str(patient_id)).execute()

        return Response(updated.data[0], status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)



@api_view(["GET"])
def readmission_rate(request):
    """
    Get overall readmission rate in percentage
    """
    try:
        result = supabase_admin.table("patients").select("*").execute()
        patients = result.data or []

        total = len(patients)
        readmitted_count = sum(1 for p in patients if p.get("readmitted") is True)

        rate = (readmitted_count / total * 100) if total > 0 else 0

        return Response({
            "total_patients": total,
            "readmitted_count": readmitted_count,
            "readmission_rate_percent": round(rate, 2)
        }, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)
@api_view(["GET"])
def get_followup_messages(request, patient_id):
    """
    Get all follow-up messages between the authenticated doctor and a specific patient.
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    try:
        patient_id_str = str(patient_id)

        # --- Verify patient exists ---
        patient_result = supabase_admin.table("patients").select("*").eq("id", patient_id_str).execute()
        if not patient_result.data:
            return Response({"error": "Patient not found"}, status=status.HTTP_404_NOT_FOUND)

        patient = patient_result.data[0]

        # --- Ensure doctor is allowed ---
        if patient["doctor_id"] != doctor_id:
            return Response({"error": "You are not the assigned doctor"}, status=status.HTTP_403_FORBIDDEN)

        # --- Fetch messages ---
        messages = supabase_admin.table("followup_messages") \
            .select("*") \
            .eq("patient_id", patient_id_str) \
            .eq("doctor_id", doctor_id) \
            .order("created_at", desc=True) \
            .execute()

        return Response(messages.data, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(["DELETE"])
def delete_patient(request, patient_id):
    """
    Delete a patient record owned by the authenticated doctor.
    """
    doctor_id, error_response = get_authenticated_doctor(request)
    if error_response:
        return error_response

    try:
        # Fetch patient and verify ownership
        patient_result = supabase_admin.table("patients").select("*").eq("id", str(patient_id)).single().execute()
        if not patient_result.data:
            return Response({"error": "Patient not found"}, status=status.HTTP_404_NOT_FOUND)

        patient = patient_result.data
        if patient.get("doctor_id") != doctor_id:
            return Response({"error": "You are not the assigned doctor"}, status=status.HTTP_403_FORBIDDEN)

        # Delete related follow-up messages first (if any)
        try:
            supabase_admin.table("followup_messages").delete().eq("patient_id", str(patient_id)).eq("doctor_id", doctor_id).execute()
        except Exception:
            pass

        # Delete patient
        supabase_admin.table("patients").delete().eq("id", str(patient_id)).eq("doctor_id", doctor_id).execute()

        return Response({"success": True}, status=status.HTTP_204_NO_CONTENT)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


# -------- ML MODEL LOADING -------- #
# Load ML models lazily - only when needed and if available

cat_model = None
scaler = None
imputer = None
training_columns = None
label_encoders = None
ml_models_loaded = False

def load_ml_models():
    """Load ML models if available. Returns True if successful, False otherwise."""
    global cat_model, scaler, imputer, training_columns, label_encoders, ml_models_loaded
    
    if ml_models_loaded:
        return cat_model is not None
    
    try:
        import os
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        cat_model = joblib.load(os.path.join(base_dir, "readmission_catboost_model.pkl"))
        scaler = joblib.load(os.path.join(base_dir, "scaler.pkl"))
        imputer = joblib.load(os.path.join(base_dir, "imputer.pkl"))
        training_columns = joblib.load(os.path.join(base_dir, "training_columns.pkl"))
        label_encoders = joblib.load(os.path.join(base_dir, "label_encoders.pkl"))
        ml_models_loaded = True
        return True
    except Exception as e:
        print(f"Warning: ML models could not be loaded: {e}")
        print("ML prediction features will be disabled. Install catboost and scikit-learn to enable.")
        ml_models_loaded = True
        return False


def preprocess_patient(data: dict):
    df = pd.DataFrame([data])

    # Coerce numeric columns to numeric to avoid string vs int comparison errors
    numeric_columns = [
        "age", "bmi", "cholesterol", "medication_count", "length_of_stay"
    ]
    for col in numeric_columns:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors='coerce')

    # blood pressure split
    df["systolic"] = df["blood_pressure"].map(lambda x: int(x.split("/")[0]))
    df["diastolic"] = df["blood_pressure"].map(lambda x: int(x.split("/")[1]))
    df["pulse_pressure"] = df["systolic"] - df["diastolic"]
    df.drop(columns=["blood_pressure"], inplace=True)

    # BMI category
    def bmi_category(bmi):
        if bmi < 18.5: return 0
        elif 18.5 <= bmi <= 24.9: return 1
        elif 25 <= bmi <= 29.9: return 2
        else: return 3

    df["bmi_category"] = df["bmi"].map(bmi_category)

    # Cholesterol
    df["high_cholesterol"] = (df["cholesterol"] > 200).astype(int)

    # Ensure boolean numeric flags are integers
    for bool_col in ["diabetes", "hypertension"]:
        if bool_col in df.columns:
            try:
                df[bool_col] = df[bool_col].astype(float).astype(int)
            except Exception:
                # If not castable, fall back to 0
                df[bool_col] = 0

    # Encode categorical with safe handling of unseen labels
    # Skip encoding for explicitly numeric/engineered columns
    numeric_like_columns = set([
        "age", "bmi", "cholesterol", "medication_count", "length_of_stay",
        "systolic", "diastolic", "pulse_pressure", "bmi_category",
        "high_cholesterol", "high_risk_age", "polypharmacy", "long_stay",
        "multi_comorbidity", "age_bmi", "stay_meds", "diabetes", "hypertension"
    ])

    for col, le in label_encoders.items():
        if col not in df.columns:
            continue
        if col in numeric_like_columns:
            continue

        # Build a safe mapping that defaults unknowns to the first known class
        classes = list(le.classes_)
        class_to_idx = {c: i for i, c in enumerate(classes)}
        series = df[col].astype(str)
        df[col] = series.map(lambda x: class_to_idx.get(x, class_to_idx[classes[0]])).astype(int)

    df = pd.get_dummies(df, columns=["discharge_destination"], drop_first=True)

    # Extra features
    df["high_risk_age"] = (df["age"] >= 70).astype(int)
    df["polypharmacy"] = (df["medication_count"] >= 5).astype(int)
    df["long_stay"] = (df["length_of_stay"] > 14).astype(int)
    df["multi_comorbidity"] = ((df["diabetes"] == 1) & (df["hypertension"] == 1)).astype(int)
    df["age_bmi"] = df["age"] * df["bmi"]
    df["stay_meds"] = df["length_of_stay"] * df["medication_count"]

    # Align with training columns
    df = df.reindex(columns=training_columns, fill_value=0)

    # Impute + Scale
    df = pd.DataFrame(imputer.transform(df), columns=training_columns)
    df = pd.DataFrame(scaler.transform(df), columns=training_columns)

    return df

