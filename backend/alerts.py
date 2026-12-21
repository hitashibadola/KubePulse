"""Threshold + anomaly alerts, alert history and Slack notifications."""
import os
from collections import deque
import requests

# TODO (YOU): create a Slack app with an Incoming Webhook and put the URL in
# backend/.env as SLACK_WEBHOOK_URL (see README step 4). Never commit it.
CPU_THRESHOLD = float(os.getenv("CPU_THRESHOLD", "85"))
MEMORY_THRESHOLD = float(os.getenv("MEMORY_THRESHOLD", "85"))
# Do not repeat the same alert for the same container for this many minutes
COOLDOWN_MINUTES = int(os.getenv("ALERT_COOLDOWN_MINUTES", "20"))

alert_history = deque(maxlen=200)  # newest alert first
last_alert_minute = {}             # (container_id, alert_type) -> minute number
alert_counter = 0


def slack_is_configured():
    return bool(os.getenv("SLACK_WEBHOOK_URL"))


def _create_alert(alert_type, severity, record, message, minute):
    """Builds an alert and stores it, unless the same one was sent recently."""
    global alert_counter
    key = (record["container_id"], alert_type)
    if minute - last_alert_minute.get(key, -9999) < COOLDOWN_MINUTES:
        return None
    last_alert_minute[key] = minute

    alert_counter += 1
    alert = {
        "id": alert_counter,
        "timestamp": record["timestamp"],
        "type": alert_type,          # cpu_threshold, memory_threshold or anomaly
        "severity": severity,        # warning or critical
        "container_id": record["container_id"],
        "pod_id": record["pod_id"],
        "namespace": record["namespace"],
        "message": message,
    }
    alert_history.appendleft(alert)
    return alert


def check_alerts(record, minute):
    """Checks one container reading. Returns the list of NEW alerts."""
    new_alerts = []
    name = record["container_id"]

    if record["cpu"] >= CPU_THRESHOLD:
        message = f"{name}: CPU is {record['cpu']:.1f}% (limit {CPU_THRESHOLD:.0f}%)"
        new_alerts.append(_create_alert("cpu_threshold", "critical", record, message, minute))

    if record["memory"] >= MEMORY_THRESHOLD:
        message = f"{name}: memory is {record['memory']:.1f}% (limit {MEMORY_THRESHOLD:.0f}%)"
        new_alerts.append(_create_alert("memory_threshold", "critical", record, message, minute))

    if record["is_anomaly"]:
        message = (f"{name}: unusual behaviour detected (score {record['anomaly_score']}), "
                   f"CPU {record['cpu']:.1f}%, memory {record['memory']:.1f}%, status {record['pod_status']}")
        new_alerts.append(_create_alert("anomaly", "warning", record, message, minute))

    return [alert for alert in new_alerts if alert is not None]


def send_slack_message(alert):
    """Posts an alert to Slack. Returns True if Slack accepted it."""
    webhook_url = os.getenv("SLACK_WEBHOOK_URL")
    if not webhook_url:
        return False  # Slack not set up yet, alerts still show in the dashboard

    icon = ":rotating_light:" if alert["severity"] == "critical" else ":warning:"
    text = (f"{icon} *KubePulse {alert['type']}*\n{alert['message']}\n"
            f"Namespace: {alert['namespace']} | Pod: {alert['pod_id']} | Time: {alert['timestamp']}")
    try:
        response = requests.post(webhook_url, json={"text": text}, timeout=5)
        return response.status_code == 200
    except requests.RequestException as error:
        print("Slack error:", error)
        return False
