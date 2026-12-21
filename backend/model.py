"""Loads the trained .pkl models and makes predictions.

The feature code here MUST match section 4 of ML/model_training.ipynb.
"""
import os
import joblib
import sklearn

# TODO (YOU): after training in Colab, copy random_forest.pkl and
# isolation_forest.pkl into backend/saved_models/ (see README step 3).
MODEL_FOLDER = os.path.join(os.path.dirname(__file__), "saved_models")
RANDOM_FOREST_FILE = os.path.join(MODEL_FOLDER, "random_forest.pkl")
ISOLATION_FOREST_FILE = os.path.join(MODEL_FOLDER, "isolation_forest.pkl")

# Filled in by load_models(). Each .pkl holds {"model": ..., "features": [...]}
random_forest = None
isolation_forest = None
rf_features = []
if_features = []


def load_models():
    """Load both .pkl files. Returns True only if both loaded."""
    global random_forest, isolation_forest, rf_features, if_features
    try:
        rf_data = joblib.load(RANDOM_FOREST_FILE)
        if_data = joblib.load(ISOLATION_FOREST_FILE)
    except FileNotFoundError:
        print("Models not found in backend/saved_models/. Train them with the notebook first.")
        return False
    except Exception as error:
        print("Could not load models:", error)
        return False

    random_forest, rf_features = rf_data["model"], rf_data["features"]
    isolation_forest, if_features = if_data["model"], if_data["features"]

    # Pickles can break if scikit-learn versions differ between Colab and here
    trained_with = rf_data.get("sklearn_version")
    if trained_with != sklearn.__version__:
        print(f"WARNING: models trained with scikit-learn {trained_with}, "
              f"backend has {sklearn.__version__}. Update backend/requirements.txt.")
    print("Models loaded.")
    return True


def models_loaded():
    return random_forest is not None and isolation_forest is not None


def add_features(df):
    """Adds lag, rolling and change features. Same code as the notebook."""
    df = df.sort_values(["container_id", "timestamp"]).copy()
    by_container = df.groupby("container_id")

    for lag in [1, 2, 3]:
        df[f"cpu_lag_{lag}"] = by_container["cpu_usage_percent"].shift(lag)
        df[f"memory_lag_{lag}"] = by_container["memory_usage_percent"].shift(lag)

    df["cpu_roll_mean_5"] = by_container["cpu_usage_percent"].transform(lambda s: s.rolling(5).mean())
    df["cpu_roll_std_5"] = by_container["cpu_usage_percent"].transform(lambda s: s.rolling(5).std())
    df["memory_roll_mean_5"] = by_container["memory_usage_percent"].transform(lambda s: s.rolling(5).mean())
    df["memory_roll_std_5"] = by_container["memory_usage_percent"].transform(lambda s: s.rolling(5).std())

    df["cpu_change"] = by_container["cpu_usage_percent"].diff()
    df["memory_change"] = by_container["memory_usage_percent"].diff()
    return df


def predict_usage(rows):
    """Adds predicted_cpu and predicted_memory (the NEXT minute) to rows."""
    rows = rows.copy()
    if random_forest is None:
        rows["predicted_cpu"] = None
        rows["predicted_memory"] = None
        return rows
    # The model predicts the CHANGE; next value = current value + change
    change = random_forest.predict(rows[rf_features])  # shape: (rows, 2)
    rows["predicted_cpu"] = (rows["cpu_usage_percent"] + change[:, 0]).clip(0, 100).round(2)
    rows["predicted_memory"] = (rows["memory_usage_percent"] + change[:, 1]).clip(0, 100).round(2)
    return rows


def detect_anomalies(rows):
    """Adds is_anomaly (True/False) and anomaly_score (higher = more unusual)."""
    rows = rows.copy()
    if isolation_forest is None:
        rows["is_anomaly"] = False
        rows["anomaly_score"] = 0.0
        return rows
    rows["is_anomaly"] = isolation_forest.predict(rows[if_features]) == -1
    rows["anomaly_score"] = (-isolation_forest.decision_function(rows[if_features])).round(3)
    return rows
