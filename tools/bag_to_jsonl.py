#!/usr/bin/env python3
"""
Convert an NVIDIA r2b ROS2 .db3 bag to MindBridge JSONL replay format.

Dependencies (no ROS2 needed):
    pip install rosbags numpy

Usage:
    # Check topics first:
    python3 tools/bag_to_jsonl.py /path/to/sequence --list-topics

    # Nominal (no fault):
    python3 tools/bag_to_jsonl.py /path/to/sequence --out public/replay/r2b_nominal.jsonl

    # Stale camera fault:
    python3 tools/bag_to_jsonl.py /path/to/sequence --out public/replay/r2b_stale.jsonl \
        --inject stale --stale-start 12.0 --stale-duration 8.0

    # Camera vs LiDAR glare conflict:
    python3 tools/bag_to_jsonl.py /path/to/sequence --out public/replay/r2b_conflict.jsonl \
        --inject glare --glare-start 10.0 --glare-duration 6.0

    # Evidence missing:
    python3 tools/bag_to_jsonl.py /path/to/sequence --out public/replay/r2b_unknown.jsonl \
        --inject unknown --unknown-start 8.0
"""

import argparse
import json
import os
import sys
from pathlib import Path

import numpy as np
from rosbags.rosbag2 import Reader
from rosbags.highlevel import AnyReader
from rosbags.typesys import Stores, get_typestore

# ---------------------------------------------------------------
# UPDATE these after running --list-topics on the actual bag.
# These are the expected names for r2b_datacenter in r2bdataset2023.
# The script will print actual names and exit if none match.
# ---------------------------------------------------------------
CAMERA_TOPIC_CANDIDATES  = [
    "hawk_0_left_rgb_image",
    "/hawk_0_left_rgb_image",
    "/camera/image_raw",
    "/rgb/image_raw",
    "/left/image_raw",
]
LIDAR_TOPIC_CANDIDATES   = [
    "pandar_xt_32_0_lidar",
    "/pandar_xt_32_0_lidar",
    "/hesai/pandar_points",
    "/lidar/points",
    "/velodyne_points",
    "/scan",
    "/points",
]
TF_TOPIC_CANDIDATES      = ["/tf", "/tf_static"]
IMU_TOPIC_CANDIDATES     = ["d455_1_imu", "/d455_1_imu", "/vectornav/IMU", "/imu/data", "/imu"]
ODOM_TOPIC_CANDIDATES    = ["/odom", "/wheel_odom", "/odometry/filtered"]

LIMIT_CAMERA_MS  = 200.0
LIMIT_LIDAR_MS   = 200.0
LIMIT_TF_MS      = 500.0
SAMPLE_STEP_S    = 0.1   # one JSONL line per 100 ms


def ns_to_s(ns: int) -> float:
    return ns / 1_000_000_000.0


def pick_topic(candidates: list, present: set) -> str | None:
    return next((t for t in candidates if t in present), None)


def collect_timestamps(bag_path: str) -> tuple[dict, float, float]:
    topic_ts: dict[str, list[float]] = {}
    with Reader(bag_path) as r:
        present = {c.topic for c in r.connections}
        cam   = pick_topic(CAMERA_TOPIC_CANDIDATES,  present)
        lidar = pick_topic(LIDAR_TOPIC_CANDIDATES,   present)
        tf    = pick_topic(TF_TOPIC_CANDIDATES,       present)
        imu   = pick_topic(IMU_TOPIC_CANDIDATES,      present)
        odom  = pick_topic(ODOM_TOPIC_CANDIDATES,     present)

        wanted = [t for t in [cam, lidar, tf, imu, odom] if t]
        for topic in wanted:
            topic_ts[topic] = []

        conn_map = {c.topic: c for c in r.connections}
        for conn, ts, _ in r.messages(connections=[conn_map[t] for t in wanted]):
            topic_ts[conn.topic].append(ns_to_s(ts))

        t_start = min(min(v) for v in topic_ts.values() if v)
        t_end   = max(max(v) for v in topic_ts.values() if v)

    # Make relative
    rel: dict[str, list[float]] = {}
    for topic, ts in topic_ts.items():
        rel[topic] = sorted(t - t_start for t in ts)

    topics = {"cam": cam, "lidar": lidar, "tf": tf, "imu": imu, "odom": odom}
    return rel, topics, t_end - t_start, t_start


def decode_gray_mean(data: bytes, height: int, width: int, encoding: str):
    """Mean grayscale value (0-255) of one image frame. None if undecodable."""
    enc = (encoding or "").lower()
    if enc in ("rgb8", "bgr8", "8uc3"):
        arr = np.frombuffer(data, dtype=np.uint8)
        if arr.size != height * width * 3:
            return None
        img = arr.reshape((height, width, 3)).astype(np.float32).mean(axis=2)
        return float(img.mean())
    if enc in ("mono8", "8uc1"):
        arr = np.frombuffer(data, dtype=np.uint8)
        if arr.size != height * width:
            return None
        return float(arr.astype(np.float32).mean())
    return None


def collect_camera_lumas(bag_path: str, cam_topic: str | None):
    """Mean grayscale (luma) per frame for ONE camera topic, with rel. timestamps.

    Real measurement used for black/frozen-frame detection. Returns
    [(t_seconds, luma), ...] sorted by t.
    """
    if not cam_topic:
        return []
    try:
        typestore = get_typestore(Stores.ROS2_HUMBLE)
    except Exception:
        try:
            typestore = get_typestore(Stores.ROS2_IRON)
        except Exception:
            return []

    out: list[tuple[float, float]] = []
    t0 = None
    with AnyReader([Path(bag_path)], default_typestore=typestore) as reader:
        conns = [c for c in reader.connections if c.topic == cam_topic]
        if not conns:
            return []
        # first pass for t0
        first_ts = None
        msgs = []
        for connection, timestamp, rawdata in reader.messages(connections=conns):
            t = timestamp / 1_000_000_000.0
            if first_ts is None:
                first_ts = t
            msgs.append((t, connection, rawdata))
        if first_ts is None:
            return []
        for t, connection, rawdata in msgs:
            try:
                msg = reader.deserialize(rawdata, connection.msgtype)
                enc = getattr(msg, "encoding", "") or ""
                luma = decode_gray_mean(bytes(msg.data), int(msg.height), int(msg.width), enc)
            except Exception:
                luma = None
            if luma is not None:
                out.append((round(t - first_ts, 3), round(luma, 2)))
    return out


def age_at(ts_list: list[float], query: float) -> float:
    """Age in ms of the most recent message at or before query."""
    if not ts_list:
        return 9999.0
    idx = None
    for t in ts_list:
        if t <= query:
            idx = t
        else:
            break
    return (query - idx) * 1000.0 if idx is not None else 9999.0


def rate_at(ts_list: list[float], query: float, window: float = 2.0) -> float:
    return sum(1 for t in ts_list if query - window <= t <= query) / window


def luma_at(series: list[tuple[float, float]], query: float):
    """Luma of the most recent camera frame at or before query (None if none yet)."""
    val = None
    for t, l in series:
        if t <= query:
            val = l
        else:
            break
    return val


def derive_state(cam_age: float, lidar_age: float,
                 sensors_agree: bool, history_violated: bool) -> str:
    if cam_age > 1500 or lidar_age > 1500:
        return "Unknown"
    violated = cam_age > LIMIT_CAMERA_MS or lidar_age > LIMIT_LIDAR_MS or not sensors_agree
    if violated:
        return "Supervised" if history_violated else "Degraded"
    return "Autonomous"


def generate(bag_path: str, args) -> list[dict]:
    ts_map, topics, duration, t_start = collect_timestamps(bag_path)
    cam_topic = topics.get("cam")
    lidar_topic = topics.get("lidar")
    tf_topic = topics.get("tf")

    if not cam_topic or not lidar_topic:
        print("ERROR: Required topics not found. Run with --list-topics to see what is available.")
        sys.exit(1)

    cam_ts   = ts_map.get(cam_topic,   [])
    lidar_ts = ts_map.get(lidar_topic, [])
    tf_ts    = ts_map.get(tf_topic,    []) if tf_topic else []
    imu_topic = topics.get("imu")
    imu_ts   = ts_map.get(imu_topic,   []) if imu_topic else []
    lidar_rate_ts = lidar_ts  # rate computed from same stream

    # Real per-frame brightness for the representative camera (black/frozen
    # frame detection). Times shifted onto the same t=0 origin as the replay.
    luma_frames = collect_camera_lumas(bag_path, cam_topic)
    # Rebase luma times: collect_camera_lumas used the camera's first msg as 0;
    # the replay origin is the earliest timestamp across all topics.
    cam_first_ts = cam_ts[0] if cam_ts else 0.0
    luma_series = [(round(t + cam_first_ts, 3), l) for t, l in luma_frames]

    inject        = args.inject
    stale_start   = args.stale_start
    stale_end     = stale_start + args.stale_duration
    glare_start   = args.glare_start
    glare_end     = glare_start + args.glare_duration
    unknown_start = args.unknown_start

    events: list[dict] = []
    t = 0.0

    while t <= duration:
        cam_age   = age_at(cam_ts,   t)
        lidar_age = age_at(lidar_ts, t)
        tf_age    = age_at(tf_ts, t) if tf_ts else None
        imu_age   = age_at(imu_ts,   t) if imu_ts else None
        cam_rate  = rate_at(cam_ts,  t)
        lidar_rate = rate_at(lidar_ts, t)
        imu_rate  = rate_at(imu_ts,  t) if imu_ts else None
        luma      = luma_at(luma_series, t)

        glare_detected = False
        sensors_agree  = True
        saturated_px   = 0.0

        # ---- INJECT: stale camera ----
        if inject == "stale" and stale_start <= t <= stale_end:
            progress  = (t - stale_start) / args.stale_duration
            cam_age   = 450.0 + progress * 150.0
            cam_rate  = 6.0

        # ---- INJECT: camera vs LiDAR glare conflict ----
        elif inject == "glare" and glare_start <= t <= glare_end:
            saturated_px   = 8.4
            glare_detected = True
            sensors_agree  = False
            cam_age        = min(cam_age, 90.0)
            lidar_age      = min(lidar_age, 70.0)

        # ---- INJECT: evidence missing ----
        elif inject == "unknown" and t >= unknown_start:
            cam_age   = 1900.0
            lidar_age = 9999.0

        # State: check if violation has persisted over last 20 frames (~2 s)
        history_violated = any(
            e.get("cam_violated") or e.get("lidar_violated") or not e.get("sensors_agree", True)
            for e in events[-20:]
        )

        cam_violated   = cam_age   > LIMIT_CAMERA_MS
        lidar_violated = lidar_age > LIMIT_LIDAR_MS
        state = derive_state(cam_age, lidar_age, sensors_agree, history_violated)

        base_conf = max(0.0, 92.0 - cam_age * 0.08 - lidar_age * 0.05)

        events.append({
            "t"                 : round(t, 2),
            "source"            : "replay_r2b_2023",
            "cam_age_ms"        : round(cam_age,   1),
            "lidar_age_ms"      : round(lidar_age, 1),
            "tf_age_ms"         : round(tf_age,    1) if tf_age is not None else None,
            "cam_rate_hz"       : round(cam_rate,  1),
            "lidar_rate_hz"     : round(lidar_rate, 1),
            # Real per-stream freshness/rate from bag timestamps. null = topic absent.
            "imu_age_ms"        : round(imu_age,   1) if imu_age is not None else None,
            "imu_rate_hz"       : round(imu_rate,  1) if imu_rate is not None else None,
            # Measured mean grayscale of the representative camera frame.
            "cam_mean_luma"     : luma,
            "saturated_px_pct"  : round(saturated_px, 2),
            "glare_detected"    : glare_detected,
            "sensors_agree"     : sensors_agree,
            # DERIVED: perception/uncertainty are formulas of sensor ages, not
            # measured confidence. Consumers must label them DERIVED.
            "perception_pct"    : round(min(100.0, base_conf), 1),
            "uncertainty_pct"   : round(max(0.0, 100.0 - base_conf), 1),
            "state"             : state,
            # internal - used for escalation logic, not rendered
            "cam_violated"      : cam_violated,
            "lidar_violated"    : lidar_violated,
        })

        t = round(t + SAMPLE_STEP_S, 3)

    return events


def list_topics(bag_path: str) -> None:
    with Reader(bag_path) as r:
        t0 = r.start_time
        t1 = r.end_time
        print(f"Duration : {(t1 - t0) / 1e9:.1f} s")
        print(f"Messages : {sum(c.msgcount for c in r.connections)}")
        print("\nTopics (sorted by message count):")
        for c in sorted(r.connections, key=lambda x: -x.msgcount):
            print(f"  {c.msgcount:6d}  {c.topic:<60s}  {c.msgtype}")


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("bag_path", help="Path to the r2b sequence folder")
    p.add_argument("--list-topics", action="store_true")
    p.add_argument("--out",              default="public/replay/r2b_nominal.jsonl")
    p.add_argument("--inject",           choices=["none","stale","glare","unknown"], default="none")
    p.add_argument("--stale-start",      type=float, default=12.0)
    p.add_argument("--stale-duration",   type=float, default=8.0)
    p.add_argument("--glare-start",      type=float, default=10.0)
    p.add_argument("--glare-duration",   type=float, default=6.0)
    p.add_argument("--unknown-start",    type=float, default=8.0)
    p.add_argument("--loop-to", type=float, default=0.0,
                   help="Loop output until this many seconds. 0 = no loop.")
    args = p.parse_args()

    if args.list_topics:
        list_topics(args.bag_path)
        return

    os.makedirs(Path(args.out).parent, exist_ok=True)
    print(f"Bag   : {args.bag_path}")
    print(f"Inject: {args.inject}")

    rows = generate(args.bag_path, args)

    if args.loop_to > 0 and rows:
        original = rows[:]
        orig_dur = original[-1]['t']
        offset = round(orig_dur + 0.1, 3)
        while rows[-1]['t'] < args.loop_to:
            for row in original:
                new_row = dict(row)
                new_row['t'] = round(row['t'] + offset, 2)
                rows.append(new_row)
                if rows[-1]['t'] >= args.loop_to:
                    break
            offset = round(offset + orig_dur + 0.1, 3)
        rows = [r for r in rows if r['t'] <= args.loop_to]

    with open(args.out, "w") as f:
        for row in rows:
            f.write(json.dumps(row) + "\n")

    counts: dict[str, int] = {}
    for r in rows:
        counts[r["state"]] = counts.get(r["state"], 0) + 1

    print(f"Wrote  : {len(rows)} events -> {args.out}")
    print(f"Duration: {rows[-1]['t']:.1f} s")
    for state, n in counts.items():
        print(f"  {state}: {n} frames  ({n * SAMPLE_STEP_S:.1f} s)")


if __name__ == "__main__":
    main()
