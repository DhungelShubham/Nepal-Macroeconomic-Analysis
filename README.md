# Nepal Economic Distress Early Warning System

This project is an explainable machine learning dashboard for monitoring and predicting economic distress risk in Nepal. It combines a Flask web app, interactive UI components, and SHAP-based feature explanations to help users explore macroeconomic scenarios and understand model predictions.

## Features

- Interactive scenario inputs for macroeconomic variables
- Real-time distress probability prediction
- Color-coded result card with risk status
- SHAP-based feature contribution visualization
- Prediction history for comparing previous runs
- Full dashboard view for macroeconomic analysis

## Project Structure

- `app.py` - Flask app and prediction API
- `templates/` - HTML templates for the main UI
- `static/` - CSS and JavaScript assets
- `dashboard/` - standalone dashboard page
- `data/` - model and dataset files

## Run Locally

1. Open the project folder
2. Install dependencies if needed
3. Start the app:

```bash
python app.py
```

4. Open the browser at:

- Main app: http://127.0.0.1:5000
- Dashboard: http://127.0.0.1:5000/dashboard

## Notes

This project uses a trained machine learning model and SHAP explainability for interpreting predictions.
