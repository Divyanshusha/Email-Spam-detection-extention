/**
 * Popup JavaScript for AI Spam Detector Extension
 * Handles settings persistence and connection testing
 */

const API_INPUT = document.getElementById('apiUrl');
const SAVE_BTN = document.querySelector('.btn-save');
const RESET_BTN = document.getElementById('resetBtn');
const TEST_BTN = document.getElementById('testBtn');
const STATUS_DIV = document.getElementById('status');
const FORM = document.getElementById('settingsForm');
const TEST_SPINNER = document.getElementById('testSpinner');

const DEFAULT_API_URL = 'http://localhost:5000/predict';

/**
 * Update status display
 */
function setStatus(message, type = 'disconnected') {
  STATUS_DIV.textContent = message;
  STATUS_DIV.className = `status ${type}`;
}

/**
 * Load saved API URL from storage
 */
function loadSettings() {
  chrome.storage.local.get(['apiUrl'], (result) => {
    const url = result.apiUrl || DEFAULT_API_URL;
    API_INPUT.value = url;
    checkConnection(url);
  });
}

/**
 * Save API URL to storage
 */
function saveSettings() {
  const url = API_INPUT.value.trim();

  if (!url) {
    setStatus('❌ URL cannot be empty', 'error');
    return;
  }

  if (!url.includes('/predict')) {
    setStatus('⚠️ URL should end with /predict', 'error');
    return;
  }

  chrome.storage.local.set({ apiUrl: url }, () => {
    setStatus('✅ Settings saved!', 'connected');
    console.log('API URL saved:', url);
  });
}

/**
 * Reset to default settings
 */
function resetSettings() {
  if (confirm('Reset to default settings?')) {
    API_INPUT.value = DEFAULT_API_URL;
    chrome.storage.local.set({ apiUrl: DEFAULT_API_URL }, () => {
      setStatus('🔄 Reset to defaults', 'disconnected');
      loadSettings();
    });
  }
}

/**
 * Test connection to API
 */
async function checkConnection(apiUrl = null) {
  const url = apiUrl || API_INPUT.value.trim();

  if (!url) {
    setStatus('❌ Enter an API URL first', 'error');
    return false;
  }

  TEST_SPINNER.classList.add('show');
  setStatus('🔌 Testing connection...', 'disconnected');

  try {
    const response = await Promise.race([
      fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true'
        },
        body: JSON.stringify({
          subject: 'Test Email',
          body: 'This is a test'
        })
      }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), 5000)
      )
    ]);

    if (response.ok) {
      const data = await response.json();
      setStatus('✅ Connected! API is working', 'connected');
      TEST_SPINNER.classList.remove('show');
      return true;
    } else {
      setStatus(`❌ API Error: ${response.status}`, 'error');
      TEST_SPINNER.classList.remove('show');
      return false;
    }

  } catch (error) {
    setStatus(`❌ Connection failed: ${error.message}`, 'error');
    TEST_SPINNER.classList.remove('show');
    return false;
  }
}

/**
 * Event Listeners
 */
FORM.addEventListener('submit', (e) => {
  e.preventDefault();
  saveSettings();
});

TEST_BTN.addEventListener('click', () => {
  checkConnection();
});

RESET_BTN.addEventListener('click', resetSettings);

// Load settings when popup opens
loadSettings();
