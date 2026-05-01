# 🚀 Complete Gmail Spam Detector Setup Guide

This guide provides **step-by-step instructions** to run the entire project end-to-end.

## ✅ Prerequisites

- Python 3.8+ installed
- Google Chrome browser
- ngrok account (free) at https://ngrok.com
- Gmail account for testing

---

## 📋 STEP 1: Get Your ngrok Token

1. Go to https://ngrok.com and sign up (free)
2. After login, go to https://dashboard.ngrok.com/auth/your-authtoken
3. Copy your **Authentication Token** (looks like: `3ByTJCGkbaDdRUR...`)

---

## 🔧 STEP 2: Install Dependencies

### Option A: Windows (Recommended)

```powershell
# Navigate to project folder
cd "E:\python\E-mail spam detection\Email-Spam-Detection-with-NLP-ML-Extension-FlaskAPI"

# Create virtual environment
python -m venv venv

# Activate virtual environment
.\venv\Scripts\Activate.ps1

# Install dependencies
pip install -r requirements.txt
```

### Option B: macOS/Linux

```bash
cd "Email-Spam-Detection-with-NLP-ML-Extension-FlaskAPI"
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

---

## ⚙️ STEP 3: Configure Flask Backend

### 3a. Create `.env` file

Create a file named `.env` in the project root folder (same level as `requirements.txt`):

```env
NGROK_AUTH_TOKEN=your_token_here
FLASK_PORT=5000
DEBUG=False
```

**Replace `your_token_here` with your actual ngrok token from Step 1**

---

## 🚀 STEP 4: Start Flask Server

### Windows (with ngrok tunnel):

```powershell
# Make sure venv is activated
.\venv\Scripts\Activate.ps1

# Run Flask
cd Flask_app
python app.py
```

**You should see output like:**

```
🚀 Starting Spam Detection API on port 5000...
✅ ngrok token set
🌐 Public ngrok URL: https://xxxx-xx-xxx-xxx-xxxxx.ngrok-free.dev
📋 Use this URL in content.js: https://xxxx-xx-xxx-xxx-xxxxx.ngrok-free.dev/predict
============================================================
🚀 PUBLIC API URL: https://xxxx-xx-xxx-xxx-xxxxx.ngrok-free.dev/predict
============================================================
```

**⚠️ IMPORTANT: Copy the full ngrok URL (including `/predict`)**

Example: `https://1234-56-789-012-345ab.ngrok-free.dev/predict`

> leave this terminal running!

---

## ✅ STEP 5: Load Chrome Extension

1. Open Google Chrome
2. Go to: `chrome://extensions/`
3. Turn ON **"Developer mode"** (top right toggle)
4. Click **"Load unpacked"**
5. Navigate to: `Spam_detection_extension` folder in your project
   - Path: `Email-Spam-Detection-with-NLP-ML-Extension-FlaskAPI\Spam_detection_extension`
6. Click **"Select Folder"**

**You should see the extension appear with a purple icon**

---

## 🔗 STEP 6: Configure Extension API URL

1. In Chrome, click the **extension icon** (puzzle piece icon in top right)
2. Find **"AI Spam Detector"** and click on it
3. A popup appears - paste the ngrok URL from Step 4
4. Click **"🧪 Test Connection"** to verify
5. Click **"💾 Save"**

**Expected result:** ✅ Connected! API is working

---

## 📧 STEP 7: Test on Real Gmail Email

1. Go to https://mail.google.com and **login** with your Gmail
2. Open any email (or compose a new test email to yourself)
3. **Wait 2-3 seconds** - the extension should inject a colored banner:
   - 🟢 **GREEN banner** = Legitimate email (HAM)
   - 🔴 **RED banner** = Spam email (SPAM)

**Example banner:**

```
⚠️ SPAM DETECTED
Confidence: 87.23%
```

Or:

```
✅ LEGITIMATE EMAIL
Confidence: 92.15%
```

---

## 🧪 Troubleshooting

### ❌ "Unable to detect" banner appears

**Cause 1: Flask not running**

- Go back to Step 4 terminal
- Verify you see the ngrok URL
- If not, check `.env` file has correct token

**Cause 2: URL is wrong in extension settings**

- Click extension icon → "AI Spam Detector"
- Verify the URL matches exactly what Flask printed
- Make sure it ends with `/predict`

**Cause 3: ngrok tunnel expired**

- Flask prints a new URL every time it starts
- Copy the NEW URL into extension settings
- Click "Test Connection" to verify

### ❌ Extension not loading

- Navigate to `chrome://extensions/`
- Check "Developer mode" is ON
- Try clicking "Load unpacked" again
- Select the `Spam_detection_extension` folder

### ❌ Error in Flask terminal

**ModuleNotFoundError**

- Verify virtual environment is activated
- Run `pip install -r requirements.txt` again

**ngrok connection error**

- Check `.env` file has valid token
- Try regenerating token at https://dashboard.ngrok.com/auth

---

## 📝 Quick Reference

| Step | Command              | Terminal                                     |
| ---- | -------------------- | -------------------------------------------- | ----------- |
| 1    | Get ngrok token      | https://dashboard.ngrok.com/auth             |
| 2    | Install dependencies | `pip install -r requirements.txt`            | Python      |
| 3    | Create `.env` file   | Add NGROK_AUTH_TOKEN                         | Text editor |
| 4    | Start Flask & ngrok  | `cd Flask_app` then `python app.py`          | Python      |
| 5    | Load extension       | Visit `chrome://extensions/` + Load unpacked | Chrome      |
| 6    | Configure extension  | Click extension icon, paste URL, Save        | Chrome      |
| 7    | Test                 | Open Gmail email, wait for banner            | Gmail       |

---

## 🎯 Expected API Response

When Flask is working, it returns:

```json
{
  "label": "SPAM",
  "probability": 0.8723,
  "success": true
}
```

Or:

```json
{
  "label": "HAM",
  "probability": 0.2145,
  "success": true
}
```

---

## 📊 Project Structure After Setup

```
Email-Spam-Detection-with-NLP-ML-Extension-FlaskAPI/
├── .env (⭐ CREATE THIS)
├── .gitignore
├── README.md
├── requirements.txt
│
├── Flask_app/
│   ├── app.py (✅ FIXED - With logging, env vars, error handling)
│   ├── preprocessing_utils.py
│   └── models/
│       ├── naive_bayes_model.joblib
│       ├── scaler.joblib
│       └── tfidf_vectorizer.joblib
│
├── Spam_detection_extension/
│   ├── manifest.json (✅ UPDATED - Better permissions)
│   ├── content.js (✅ UPDATED - Retry logic, timeout handling)
│   ├── popup.html (⭐ NEW - Settings UI)
│   ├── popup.js (⭐ NEW - Manages API URL storage)
│   ├── background.js (⭐ NEW - Service worker)
│   └── icons/
│       └── icon.png
│
├── Notebook/
│   └── email-spam-detection-notebook.ipynb
│
└── images/
```

---

## 🔐 Security Tips

1. **Never commit `.env` file** - Already in `.gitignore`
2. **Regenerate ngrok token** if you share code
3. **In production:**
   - Use environment-based secrets
   - Restrict CORS in `app.py`
   - Use HTTPS/TLS
   - Implement API authentication

---

## ✨ Advanced: Without ngrok (Local Testing)

If you want to test locally without ngrok:

1. **Edit `.env`:**

```env
# Leave NGROK_AUTH_TOKEN empty or comment it out
FLASK_PORT=5000
DEBUG=True
```

2. **Edit extension settings (Step 6):**
   - Use: `http://localhost:5000/predict`

3. **Start Flask (Step 4)** - it will run locally only

---

## 📞 Debugging Tips

**Check Flask health endpoint:**

```bash
curl http://localhost:5000/
# Should return: {"status": "running", "message": "✅ Spam Detection API is running!"}
```

**Check API with test curl:**

```bash
curl -X POST http://localhost:5000/predict \
  -H "Content-Type: application/json" \
  -d '{"subject":"FREE MONEY WIN NOW","body":"Click here to claim prize"}'
# Should return: {"label": "SPAM", "probability": 0.95, "success": true}
```

**View Flask logs:**

- All activity is logged to console
- Check for ❌ ERROR messages
- Enable DEBUG=True in .env for more details

---

## 🎉 Success Checklist

- [ ] ngrok token obtained
- [ ] Virtual environment activated
- [ ] Dependencies installed via pip
- [ ] `.env` file created with ngrok token
- [ ] Flask running with ngrok tunnel visible
- [ ] Extension loaded in Chrome (chrome://extensions/)
- [ ] Extension API URL configured and tested
- [ ] Gmail email shows colored SPAM/HAM banner
- [ ] Console (F12) shows no red errors

---

## 📧 Testing Emails

### Likely to be detected as SPAM:

- "Free money! Click here to win!"
- "Urgent: Verify your account NOW"
- "CLICK HERE FOR AMAZING DEAL!!!"
- "Password verification required"

### Likely to be detected as HAM:

- Meeting invitations
- Newsletters from news sites
- Transaction confirmations from banks
- Personal emails from known contacts

---

## 🚨 Important Notes

- Flask server must be **RUNNING** for extension to work
- New ngrok URL generated each Flask restart
- Gmail must be **refreshed** after extension loads
- Check browser console (F12) for detailed error messages
- Extension works best with **individual Gmail threads** (not inbox view)

---

**All fixed! Happy spam detection! 🎯**
