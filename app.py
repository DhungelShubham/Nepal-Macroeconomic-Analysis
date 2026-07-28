from flask import Flask, render_template, request, jsonify, send_file, abort
from flask_cors import CORS
import numpy as np
import os
import pickle
import shap
import traceback

# ==========================================================
# Flask Configuration
# ==========================================================

app = Flask(__name__, template_folder="templates")
CORS(app)

print("\n" + "=" * 60)
print("NEPAL ECONOMIC DISTRESS EARLY WARNING SYSTEM")
print("=" * 60)

# ==========================================================
# Load Model Package
# ==========================================================

try:
    with open("./data/nepal_ews_final_model.pkl", "rb") as f:
        model_pkg = pickle.load(f)

    model = model_pkg["model"]

    feature_cols = model_pkg.get(
        "feature_cols",
        [
            "nepal_india_inflation_spread_lag1",
            "current_account_lag1",
            "remittance_pct_gdp_lag1",
            "t2_forex_lag1",
            "gdp_growth_lag1",
        ],
    )

    explainer = model_pkg.get("explainer")

    print("✓ Model loaded successfully")
    print(f"✓ Features expected : {model.n_features_in_}")
    print(f"✓ Feature names     : {feature_cols}")

except Exception as e:
    print("\nFAILED TO LOAD MODEL")
    print(e)
    raise

# ==========================================================
# Helper Functions
# ==========================================================

def compute_shap_values(x):
    """
    Returns a 1D SHAP vector regardless of SHAP version.
    """

    values = explainer.shap_values(x)

    values = np.array(values)

    if values.ndim == 1:
        return values

    if values.ndim == 2:
        return values[0]

    if values.ndim == 3:
        return values[0, :, -1]

    raise ValueError(f"Unexpected SHAP shape: {values.shape}")


# ==========================================================
# Routes
# ==========================================================

@app.route("/")
def home():
    return render_template("index.html")


@app.route("/dashboard")
def dashboard_page():
    dashboard_path = os.path.join(app.root_path, "dashboard", "index.html")

    if not os.path.exists(dashboard_path):
        abort(404)

    return send_file(dashboard_path, mimetype="text/html")


@app.route("/api/predict", methods=["POST"])
def predict():

    try:

        data = request.get_json()

        if data is None:
            return jsonify(
                {"error": "No JSON data received"}
            ), 400

        # --------------------------------------------------
        # Read Inputs
        # --------------------------------------------------

        inflation_spread = float(data["inflation_spread"])

        current_account = float(data["current_account"])

        remittance = float(data["remittance_pct_gdp"])

        forex_cover = float(data["forex_import_cover"])

        gdp_growth = float(data["gdp_growth"])

        year = str(data.get("year", "2025"))

        # --------------------------------------------------
        # Feature Engineering
        # --------------------------------------------------

        t2_forex = 1 if forex_cover < 7 else 0

        # --------------------------------------------------
        # Build Feature Vector
        # EXACT ORDER USED DURING TRAINING
        # --------------------------------------------------

        X = np.array(
            [[
                inflation_spread,
                current_account,
                remittance,
                t2_forex,
                gdp_growth
            ]],
            dtype=np.float32,
        )

        # --------------------------------------------------
        # Prediction
        # --------------------------------------------------

        probability = float(model.predict_proba(X)[0][1])

        prediction = int(model.predict(X)[0])

        # --------------------------------------------------
        # SHAP
        # --------------------------------------------------

        shap_values = compute_shap_values(X)        # --------------------------------------------------
        # Convert SHAP to Dictionary
        # --------------------------------------------------

        shap_dict = {}

        for feature, value in zip(feature_cols, shap_values):
            shap_dict[feature] = float(value)

        # --------------------------------------------------
        # Build Response
        # --------------------------------------------------

        result = {
            "success": True,
            "year": year,
            "classification": "CRISIS" if prediction == 1 else "STABLE",
            "crisis_probability": probability,
            "crisis_probability_pct": round(probability * 100, 2),

            "inputs": {
                "inflation_spread": inflation_spread,
                "current_account": current_account,
                "remittance_pct_gdp": remittance,
                "forex_import_cover": forex_cover,
                "t2_forex": t2_forex,
                "gdp_growth": gdp_growth
            },

            "shap_contributions": shap_dict,

            "model_information": {
                "model": "XGBoost",
                "training_samples": int(model_pkg["training_data_shape"][0]),
                "features": len(feature_cols),
                "training_crisis_rate": float(model_pkg["training_crisis_rate"]),
                "base_rate": float(model_pkg["base_rate"]),
                "f1_score": float(model_pkg["performance"]["f1"]),
                "precision": float(model_pkg["performance"]["precision"]),
                "recall": float(model_pkg["performance"]["recall"])
            }
        }

        return jsonify(result), 200

    except Exception as e:

        print("\n" + "=" * 60)
        print("PREDICTION ERROR")
        print("=" * 60)
        traceback.print_exc()

        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

# ==========================================================
# Run Application
# ==========================================================

if __name__ == "__main__":

    print("\n" + "=" * 60)
    print("SERVER READY")
    print("=" * 60)
    print("Open: http://127.0.0.1:5000")
    print("=" * 60)

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True,
        use_reloader=False
    )
