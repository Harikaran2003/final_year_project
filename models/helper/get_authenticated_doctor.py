from rest_framework import status
from rest_framework.response import Response

from models.supabase_client import supabase, supabase_admin


def get_authenticated_doctor(request):
    """
    Extract the authenticated doctor's ID from Supabase access token.
    The frontend must send `Authorization: Bearer <access_token>` in headers.
    Also checks if doctor is approved (for patient operations).
    """
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return None, Response({"error": "Authorization header missing"}, status=status.HTTP_401_UNAUTHORIZED)

    token = auth_header.split(" ")[1]
    try:
        user = supabase.auth.get_user(token)
        if not user or not user.user:
            return None, Response({"error": "Invalid or expired token"}, status=status.HTTP_401_UNAUTHORIZED)
        
        user_id = user.user.id
        
        # Check approval status for doctors
        try:
            profile_res = (
                supabase_admin.table("profiles")
                .select("role, is_approved")
                .eq("id", user_id)
                .single()
                .execute()
            )
            profile = profile_res.data if getattr(profile_res, "data", None) else None
            
            if profile:
                role = profile.get("role")
                is_approved = profile.get("is_approved", False)
                
                # If doctor is not approved, return error
                if role == "doctor" and not is_approved:
                    return None, Response({
                        "error": "Your account is pending admin approval. Please wait for approval before accessing this feature."
                    }, status=status.HTTP_403_FORBIDDEN)
        
        except Exception:
            # If profile check fails, continue (for backward compatibility)
            pass
        
        return user_id, None
    except Exception as e:
        return None, Response({"error": f"Auth failed: {str(e)}"}, status=status.HTTP_401_UNAUTHORIZED)


def get_authenticated_admin(request):
    """
    Extract the authenticated admin's ID from Supabase access token.
    Returns (user_id, None) if admin, or (None, error_response) if not admin.
    """
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return None, Response({"error": "Authorization header missing"}, status=status.HTTP_401_UNAUTHORIZED)

    token = auth_header.split(" ")[1]
    try:
        user = supabase.auth.get_user(token)
        if not user or not user.user:
            return None, Response({"error": "Invalid or expired token"}, status=status.HTTP_401_UNAUTHORIZED)
        
        user_id = user.user.id
        user_email = user.user.email
        
        # admin2026@gmail.com bypasses all admin checks
        if user_email == 'admin2026@gmail.com':
            return user_id, None

        # Check if user is admin
        try:
            profile_res = (
                supabase_admin.table("profiles")
                .select("role, is_approved")
                .eq("id", user_id)
                .single()
                .execute()
            )
            profile = profile_res.data if getattr(profile_res, "data", None) else None
            
            if not profile:
                return None, Response({"error": "Profile not found"}, status=status.HTTP_403_FORBIDDEN)
            
            role = profile.get("role")
            is_approved = profile.get("is_approved", False)
            
            # Admins are always approved - bypass approval check
            if role == "admin":
                is_approved = True
            
            if role != "admin" or not is_approved:
                return None, Response({"error": "Admin access required"}, status=status.HTTP_403_FORBIDDEN)
        
        except Exception as e:
            return None, Response({"error": f"Profile check failed: {str(e)}"}, status=status.HTTP_403_FORBIDDEN)
        
        return user_id, None
    except Exception as e:
        return None, Response({"error": f"Auth failed: {str(e)}"}, status=status.HTTP_401_UNAUTHORIZED)
