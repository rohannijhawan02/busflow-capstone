from __future__ import annotations

import json
from typing import Any


class TelemetryPublisher:
    def publish(self, payload: dict[str, Any]) -> None:
        raise NotImplementedError

    def close(self) -> None:
        pass


class StdoutPublisher(TelemetryPublisher):
    def publish(self, payload: dict[str, Any]) -> None:
        print(json.dumps(payload, sort_keys=True), flush=True)


class MqttPublisher(TelemetryPublisher):
    def __init__(self, host: str, port: int, topic: str):
        try:
            import paho.mqtt.client as mqtt
        except ImportError as exc:  # pragma: no cover
            raise RuntimeError("paho-mqtt is required for MQTT telemetry") from exc
        self.topic = topic
        self.client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2) if hasattr(mqtt, "CallbackAPIVersion") else mqtt.Client()
        self.client.connect(host, port, keepalive=30)
        self.client.loop_start()

    def publish(self, payload: dict[str, Any]) -> None:
        self.client.publish(self.topic, json.dumps(payload, sort_keys=True), qos=0, retain=False)

    def close(self) -> None:
        self.client.loop_stop()
        self.client.disconnect()


def create_publisher(host: str, port: int, topic: str) -> TelemetryPublisher:
    if not host:
        return StdoutPublisher()
    try:
        return MqttPublisher(host, port, topic)
    except Exception as exc:
        print(f"MQTT unavailable ({exc}); falling back to stdout telemetry")
        return StdoutPublisher()
