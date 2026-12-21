"""KubePulse backend: replays sample metrics, runs the ML models, sends alerts."""
import os
import asyncio
from collections import deque
from contextlib import asynccontextmanager

import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

load_dotenv()  # must run BEFORE importing alerts (it reads the .env values)
import alerts
import ai_assistant
import model

BASE_FOLDER = os.path.dirname(__file__)
SAMPLE_FILE = os.path.join(BASE_FOLDER, "sample_data.csv")
REPLAY_SECONDS = float(os.getenv("REPLAY_SECONDS", "3"))  # real seconds per replayed minute

# In-memory state (resets when the backend restarts)
rows_by_time = {}                  # timestamp -> rows of every container at that minute
timestamps = []                    # sorted list of timestamps to replay
containers = []                    # list of {container_id, pod_id, namespace, node_id}
position = 0                       # index of the next timestamp to replay
minute_counter = 0                 # total minutes replayed (used for alert cooldown)
container_history = {}             # container_id -> last 60 records
overview_history = deque(maxlen=60)
recent_anomalies = deque(maxlen=50)  # newest first
latest_overview = {"timestamp": None, "avg_cpu": 0, "avg_memory": 0, "anomaly_count": 0}


def load_sample_data():
    """Reads sample_data.csv and prepares it for replay."""
    global rows_by_time, timestamps, containers
    raw = pd.read_csv(SAMPLE_FILE, parse_dates=["timestamp"])
    data = model.add_features(raw).dropna(subset=["cpu_roll_std_5", "memory_lag_3", "cpu_change"])
    rows_by_time = {time: rows for time, rows in data.groupby("timestamp")}
    timestamps = sorted(rows_by_time)
    containers = (data[["container_id", "pod_id", "namespace", "node_id"]]
                  .drop_duplicates("container_id").to_dict("records"))
    print(f"Loaded {len(data)} rows, {len(containers)} containers, {len(timestamps)} minutes.")


def replay_next_minute():
    """Takes the next minute of data, runs both models and checks for alerts.
    Returns the new alerts so the caller can send them to Slack."""
    global position, minute_counter, latest_overview
    if position >= len(timestamps):  # start again from the beginning
        position = 0
        container_history.clear()
        overview_history.clear()

    rows = rows_by_time[timestamps[position]]
    rows = model.predict_usage(rows)      # Random Forest: next-minute CPU and memory
    rows = model.detect_anomalies(rows)   # Isolation Forest: is this reading unusual?
    position += 1
    minute_counter += 1

    new_alerts = []
    for row in rows.to_dict("records"):
        record = {
            "timestamp": str(row["timestamp"]),
            "container_id": row["container_id"],
            "pod_id": row["pod_id"],
            "namespace": row["namespace"],
            "node_id": row["node_id"],
            "cpu": round(row["cpu_usage_percent"], 2),
            "memory": round(row["memory_usage_percent"], 2),
            "predicted_cpu": row["predicted_cpu"],
            "predicted_memory": row["predicted_memory"],
            "is_anomaly": bool(row["is_anomaly"]),
            "anomaly_score": row["anomaly_score"],
            "pod_status": row["pod_status"],
        }
        history = container_history.setdefault(record["container_id"], deque(maxlen=60))
        history.append(record)
        if record["is_anomaly"]:
            recent_anomalies.appendleft(record)
        new_alerts += alerts.check_alerts(record, minute_counter)

    latest_overview = {
        "timestamp": str(timestamps[position - 1]),
        "avg_cpu": round(float(rows["cpu_usage_percent"].mean()), 1),
        "avg_memory": round(float(rows["memory_usage_percent"].mean()), 1),
        "anomaly_count": int(rows["is_anomaly"].sum()),
    }
    overview_history.append(latest_overview)
    return new_alerts


async def replay_loop():
    """Background task: one replayed minute every REPLAY_SECONDS."""
    while True:
        new_alerts = replay_next_minute()
        for alert in new_alerts:  # Slack calls are slow, so run them in a thread
            await asyncio.to_thread(alerts.send_slack_message, alert)
        await asyncio.sleep(REPLAY_SECONDS)


@asynccontextmanager
async def lifespan(app):
    model.load_models()
    load_sample_data()
    task = asyncio.create_task(replay_loop())
    yield
    task.cancel()


app = FastAPI(title="KubePulse", lifespan=lifespan)


class AssistantRequest(BaseModel):
    question: str
    alert_id: int | None = None
    container_id: str | None = None


@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "models_loaded": model.models_loaded(),
        "slack_configured": alerts.slack_is_configured(),
        "gemini_configured": ai_assistant.gemini_is_configured(),
    }


@app.get("/api/containers")
async def get_containers():
    return containers


@app.get("/api/overview")
async def get_overview():
    return {
        **latest_overview,
        "containers_monitored": len(containers),
        "cpu_threshold": alerts.CPU_THRESHOLD,
        "memory_threshold": alerts.MEMORY_THRESHOLD,
        "alerts_total": alerts.alert_counter,
        "history": list(overview_history),
    }


@app.get("/api/metrics/{container_id}")
async def get_metrics(container_id: str, limit: int = 60):
    if container_id not in container_history:
        return []
    return list(container_history[container_id])[-limit:]


@app.get("/api/anomalies")
async def get_anomalies(limit: int = 20):
    return list(recent_anomalies)[:limit]


@app.get("/api/alerts")
async def get_alerts(limit: int = 50):
    return list(alerts.alert_history)[:limit]


@app.post("/api/assistant")
async def assistant(request: AssistantRequest):
    alert = next((a for a in alerts.alert_history if a["id"] == request.alert_id), None)
    container_records = None
    if request.container_id in container_history:
        container_records = list(container_history[request.container_id])[-5:]
    prompt = ai_assistant.build_prompt(
        request.question, latest_overview, list(alerts.alert_history), alert, container_records
    )
    answer = await asyncio.to_thread(ai_assistant.ask_assistant, prompt)
    return {"answer": answer}


@app.post("/api/test-slack")
async def test_slack():
    """Use this to check your Slack webhook works."""
    if not alerts.slack_is_configured():
        raise HTTPException(status_code=400, detail="SLACK_WEBHOOK_URL is not set in backend/.env")
    test_alert = {"type": "test", "severity": "warning", "message": "KubePulse test message",
                  "namespace": "-", "pod_id": "-", "timestamp": "now"}
    sent = await asyncio.to_thread(alerts.send_slack_message, test_alert)
    return {"sent": sent}


# Serves the built React app (only exists inside Docker). Keep this LAST.
STATIC_FOLDER = os.path.join(BASE_FOLDER, "static")
if os.path.isdir(STATIC_FOLDER):
    app.mount("/", StaticFiles(directory=STATIC_FOLDER, html=True), name="frontend")
