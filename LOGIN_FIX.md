# 🔧 Login & Signup Timeout Fix

## ✅ Issues Fixed

### 1. API URL Configuration
**Problem:** Frontend was trying to connect to production URL (`https://hospitalreadmission.onrender.com/api`) which was timing out.

**Fix Applied:** Changed API base URL to use localhost by default:
```javascript
// Now uses: http://127.0.0.1:8000/api (for local development)
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api'
```

### 2. "Logging out" Message
**Problem:** Console showed "Logging out" message on app load, which was confusing.

**Fix Applied:** Made the logout message less verbose - it only shows when you explicitly log out, not during automatic token cleanup.

---

## 🚀 How to Fix Your Current Issue

### Step 1: Make Sure Backend is Running

Open a **new PowerShell terminal** and run:

```powershell
cd "C:\Users\HP\Downloads\AI-main\AI-main\Hospital-Readmission"
.\venv\Scripts\Activate.ps1
python manage.py runserver
```

**Expected Output:**
```
Starting development server at http://127.0.0.1:8000/
Quit the server with CTRL-BREAK.
```

**Keep this terminal open!** The backend must be running.

### Step 2: Restart Frontend

In your **frontend terminal** (or a new one):

1. **Stop the frontend** (if running): Press `Ctrl+C`

2. **Restart it:**
```powershell
cd "C:\Users\HP\Downloads\AI-main\AI-main\Hospitalfrontend"
npm run dev
```

3. **Check the console** - You should now see:
```
🌐 API Base URL: http://127.0.0.1:8000/api
```

### Step 3: Test the Connection

1. Open browser: `http://127.0.0.1:8000/api/healthz`
   - Should return: `ok`
   - If this doesn't work, backend is not running!

2. Try login again at: `http://localhost:5173/login`

---

## 🔍 Verify the Fix

### Check Browser Console

After restarting frontend, open browser console (F12) and look for:

✅ **Good Signs:**
```
🌐 API Base URL: http://127.0.0.1:8000/api
API Request interceptor - Token check: { url: '/doctor/login/', ... }
✅ API Response success: /doctor/login/ 200
```

❌ **Bad Signs (if you still see these):**
```
❌ API Response error: timeout of 30000ms exceeded
❌ API Response error: Network Error
```

### Test Backend Directly

Open these URLs in your browser to verify backend is working:

1. **Health Check:**
   - URL: `http://127.0.0.1:8000/api/healthz`
   - Should show: `ok`

2. **API Docs:**
   - URL: `http://127.0.0.1:8000/swagger/`
   - Should show Swagger UI

---

## 📝 What Changed

### File: `Hospitalfrontend/src/services/api.js`
- ✅ Changed API base URL from production to localhost
- ✅ Added console log to show which URL is being used

### File: `Hospitalfrontend/src/services/authService.js`
- ✅ Made logout message less verbose

### File: `Hospitalfrontend/src/contexts/AuthContext.jsx`
- ✅ Removed unnecessary "Logging out" message during auth check

---

## 🎯 Expected Behavior After Fix

### When You Login:

1. **Console shows:**
   ```
   🌐 API Base URL: http://127.0.0.1:8000/api
   API Request interceptor - Token check: { url: '/doctor/login/', hasToken: false, ... }
   ✅ API Response success: /doctor/login/ 200
   User logged in successfully: { role: 'admin', is_approved: true, ... }
   ```

2. **No timeout errors**
3. **Login works successfully**
4. **Routes to correct dashboard** (admin → `/admin`, doctor → `/dashboard`)

### When You Signup:

1. **Console shows:**
   ```
   API Request interceptor - Token check: { url: '/doctor/signup/', hasToken: false, ... }
   ✅ API Response success: /doctor/signup/ 201
   ```

2. **No timeout errors**
3. **Signup works successfully**
4. **Redirects to login page**

---

## ⚠️ Important Notes

### About "No valid token" Messages

The console message:
```
❌ No valid token for request: /doctor/login/
```

**This is NORMAL and EXPECTED!** 

- Login and Signup endpoints are **public** (don't require authentication)
- The message is just informational logging
- It's not an error - the request will still work

### About "Logging out" Message

If you still see "Logging out" on page load:
- This happens when the app checks for valid tokens
- If tokens are invalid/expired, it clears them
- This is automatic cleanup, not an error

---

## 🐛 If Still Having Issues

### 1. Check Backend is Actually Running

```powershell
# In backend terminal, you should see:
# "Starting development server at http://127.0.0.1:8000/"
```

If you don't see this, backend is not running!

### 2. Check Port 8000 is Available

```powershell
# Test if port is in use
netstat -ano | findstr :8000
```

If something else is using port 8000:
- Stop that application, OR
- Use different port: `python manage.py runserver 8001`
- Update API URL in `api.js` to: `http://127.0.0.1:8001/api`

### 3. Check Firewall/Antivirus

- Windows Firewall might be blocking localhost connections
- Temporarily disable to test
- Or add exception for `127.0.0.1:8000`

### 4. Clear Browser Cache

```javascript
// In browser console (F12):
localStorage.clear()
sessionStorage.clear()
// Then refresh page (Ctrl+Shift+R)
```

---

## ✅ Success Checklist

After applying fixes, verify:

- [ ] Backend terminal shows: "Starting development server at http://127.0.0.1:8000/"
- [ ] Browser console shows: `🌐 API Base URL: http://127.0.0.1:8000/api`
- [ ] `http://127.0.0.1:8000/api/healthz` returns `ok`
- [ ] Login works without timeout errors
- [ ] Signup works without timeout errors
- [ ] No "timeout of 30000ms exceeded" errors

---

## 🎉 Once Fixed

You should be able to:
- ✅ Login as admin: `admin2026@gmail.com` / `admin@123`
- ✅ Signup as doctor
- ✅ Admin can approve doctors
- ✅ Approved doctors can add patients

All without timeout errors! 🚀
