from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
import pickle
import numpy as np
import shap
import traceback

app = Flask(__name__, template_folder='templates')
CORS(app)

print("\n" + "="*60)
print("LOADING MODEL")
print("="*60)

try:
    with open('./data/final_model_optimized_xgb.pkl', 'rb') as f:
        model_pkg = pickle.load(f)
    model = model_pkg['model']
    print("✓ Model loaded successfully")
except Exception as e:
    print(f"✗ FAILED to load model: {e}")
    model = None

feature_cols = ['nepal_india_inflation_spread_lag1', 'current_account_lag1',
                'remittance_pct_gdp_lag1', 't2_forex_lag1', 'gdp_growth_lag1']
print(f"✓ Expected features: {feature_cols}")

print("\nLOADING SHAP EXPLAINER")
print("="*60)
try:
    explainer = shap.TreeExplainer(model)
    print("✓ SHAP explainer ready")
except Exception as e:
    print(f"✗ SHAP error: {e}")
    explainer = None

@app.route('/')
def index():
    print("GET / - serving index.html")
    return render_template('index.html')

@app.route('/api/predict', methods=['POST'])
def predict():
    print("\n" + "="*60)
    print("PREDICTION REQUEST")
    print("="*60)
    
    try:
        data = request.get_json()
        print(f"Request JSON: {data}")
        
        # Extract and convert
        spread = float(data['inflation_spread'])
        ca = float(data['current_account'])
        remit = float(data['remittance_pct_gdp'])
        t2_forex = int(data['t2_forex'])
        gdp = float(data['gdp_growth'])
        forex_cover = float(data['forex_import_cover'])
        year = data.get('year', '2025')
        
        print(f"\nParsed values:")
        print(f"  spread: {spread}")
        print(f"  ca: {ca}")
        print(f"  remit: {remit}")
        print(f"  t2_forex: {t2_forex}")
        print(f"  gdp: {gdp}")
        print(f"  forex_cover: {forex_cover}")
        print(f"  year: {year}")
        
        # Create input array with 6 features in correct order
        X = np.array([[spread, ca, remit, t2_forex, gdp, forex_cover]], dtype=np.float32)
        print(f"\nX shape: {X.shape}")
        print(f"X: {X}")
        
        # Predict
        print(f"\nRunning prediction...")
        prob = model.predict_proba(X)[0][1]
        pred = model.predict(X)[0]
        
        print(f"  Probability: {prob}")
        print(f"  Prediction: {pred}")
        
        # SHAP
        print(f"\nComputing SHAP...")
        shap_vals = explainer.shap_values(X)[0]
        print(f"  SHAP values: {shap_vals}")
        
        result = {
            'year': year,
            'crisis_probability': float(prob),
            'crisis_probability_pct': float(prob * 100),
            'classification': 'CRISIS' if pred == 1 else 'STABLE',
            'shap_contributions': {
                'nepal_india_inflation_spread_lag1': float(shap_vals[0]),
                'current_account_lag1': float(shap_vals[1]),
                'remittance_pct_gdp_lag1': float(shap_vals[2]),
                't2_forex_lag1': float(shap_vals[3]),
                'gdp_growth_lag1': float(shap_vals[4]),
                'forex_import_cover_lag1': float(shap_vals[5])
            }
        }
        
        print(f"\n✓ SUCCESS")
        print(f"Result: {result}\n")
        return jsonify(result), 200
    
    except Exception as e:
        print(f"\n✗ ERROR: {str(e)}")
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500