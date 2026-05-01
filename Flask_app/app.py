from flask import Flask, request, jsonify
import joblib
import pandas as pd
from scipy import sparse
from preprocessing_utils import (
    preprocess_text,
    calculate_suspicious_char_ratio,
    calculate_suspicious_words_ratio,
)
from pyngrok import ngrok
from flask_cors import CORS
import nltk
import logging
import os
import sys
from dotenv import load_dotenv

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

# Download NLTK data
try:
    nltk.download("punkt", quiet=True)
    nltk.download("punkt_tab", quiet=True)
    nltk.download("wordnet", quiet=True)
    nltk.download("stopwords", quiet=True)
    logger.info("NLTK data downloaded successfully")
except Exception as e:
    logger.error("Failed to download NLTK data: %s", e)

# ---------------------------------------------------------------------------
# Load ML models
# ---------------------------------------------------------------------------
MODEL_DIR = os.path.join(os.path.dirname(__file__), "models")

try:
    logger.info("Loading models from %s ...", MODEL_DIR)
    model = joblib.load(os.path.join(MODEL_DIR, "naive_bayes_model.joblib"))
    tfidf_vectorizer = joblib.load(os.path.join(MODEL_DIR, "tfidf_vectorizer.joblib"))
    scaler = joblib.load(os.path.join(MODEL_DIR, "scaler.joblib"))
    logger.info("All ML models loaded successfully")
except FileNotFoundError as e:
    logger.error("Model file not found: %s", e)
    logger.error("Make sure models are in: %s", MODEL_DIR)
    sys.exit(1)
except Exception as e:
    logger.error("Failed to load models: %s", e)
    sys.exit(1)

# ---------------------------------------------------------------------------
# Flask app
# ---------------------------------------------------------------------------
app = Flask(__name__)

CORS(app, resources={
    r"/*": {
        "origins": "*",
        "methods": ["GET", "POST", "OPTIONS"],
        "allow_headers": ["Content-Type", "ngrok-skip-browser-warning"],
    }
})


@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "status": "running",
        "message": "Spam Detection API is running",
    }), 200


@app.route("/predict", methods=["POST"])
def predict():
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "No input data provided"}), 400

        subject = data.get("subject", "").strip()
        body = data.get("body", "").strip()

        if not subject and not body:
            return jsonify({"error": "Email subject and body cannot both be empty"}), 400

        full_text = subject + " " + body

        tokens = preprocess_text(full_text)
        clean_text = " ".join(tokens)

        if not clean_text.strip():
            return jsonify({
                "label": "HAM",
                "probability": 0.5,
                "warning": "Preprocessing resulted in empty text",
            }), 200

        # Numeric features
        ratio_char = calculate_suspicious_char_ratio(full_text)
        ratio_word = calculate_suspicious_words_ratio(full_text)

        numeric_features = pd.DataFrame(
            [[ratio_word, ratio_char]],
            columns=["suspicious_word_ratio", "suspicious_char_ratio"],
        )
        numeric_scaled = scaler.transform(numeric_features)

        # TF-IDF features
        X_tfidf = tfidf_vectorizer.transform([clean_text])

        # Combine and predict
        X_final = sparse.hstack([X_tfidf, numeric_scaled])
        prediction = model.predict(X_final)[0]
        probability = model.predict_proba(X_final)[0][1]

        label = "SPAM" if prediction == 1 else "HAM"
        confidence = round(float(probability), 4)

        logger.info("Prediction: %s (confidence: %s)", label, confidence)

        return jsonify({
            "label": label,
            "probability": confidence,
            "success": True,
        }), 200

    except ValueError as e:
        logger.error("ValueError in prediction: %s", e)
        return jsonify({"error": "Invalid data format: " + str(e)}), 400

    except Exception as e:
        logger.error("Unexpected error in prediction: %s", e, exc_info=True)
        return jsonify({"error": "Internal server error: " + str(e)}), 500


# ---------------------------------------------------------------------------
# Entry point -- ngrok tunnel + Flask
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    try:
        flask_port = int(os.getenv("FLASK_PORT", 5000))
        ngrok_token = os.getenv("NGROK_AUTH_TOKEN")
        debug_mode = os.getenv("DEBUG", "False").lower() == "true"

        if not ngrok_token:
            logger.error("NGROK_AUTH_TOKEN not found in environment variables!")
            logger.error("Create a .env file with: NGROK_AUTH_TOKEN=your_token_here")
            logger.error("Get your token from: https://dashboard.ngrok.com/auth/your-authtoken")
            sys.exit(1)

        ngrok.set_auth_token(ngrok_token)
        logger.info("ngrok auth token set")

        try:
            public_url = ngrok.connect(flask_port).public_url
            logger.info("Public ngrok URL: %s", public_url)
            print("\n" + "=" * 60)
            print("  PUBLIC API URL: %s/predict" % public_url)
            print("=" * 60 + "\n")
        except Exception as e:
            logger.error("Failed to create ngrok tunnel: %s", e)
            logger.info("Running locally without ngrok")
            public_url = "http://localhost:%d" % flask_port

        app.run(port=flask_port, debug=debug_mode)

    except KeyboardInterrupt:
        logger.info("Shutting down...")
        sys.exit(0)
    except Exception as e:
        logger.error("Fatal error: %s", e, exc_info=True)
        sys.exit(1)
