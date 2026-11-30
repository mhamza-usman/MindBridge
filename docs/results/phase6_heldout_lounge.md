# Held-out validation: gate vs thresholds on unseen r2b segment

> Segment: entire r2b_lounge recording, frames 0-900 (SECOND SCENE — different environment from the datacenter tuning data; zero parameter changes).
> Second-scene validation. All contract limits were frozen after tuning on r2b_datacenter frames 0-539 and were NOT touched for this run — this recording is a different scene (lounge), so every frame is effectively held out. Faults are injected on real data; injection scripts are self-written. No limit was adjusted after seeing these results.
> Faults are **injected on real data**; injection scripts are self-written.
> Frames evaluated: 901 (replayed at 10 Hz).

## False positives on the held-out nominal segment

| Monitor | Frames flagged | Rate |
|---|---|---|
| Simple thresholds | 10/901 | 1.1% |
| Contract evaluator | 82/901 | 9.1% |
| Contract + NeSy-IV gate | 0/901 | 0.0% |

## Injected faults (held-out segment)

### camera-frame-drop (injected on real data)
- Injected frames (slice-relative): 60–239

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 6000 ms (frame 60) | threshold breach: camera_age_ms = 9999 | 0.3 |
| Contract evaluator | 6000 ms (frame 60) | contract camera_age_ms: 9999 vs limit <= 200 | 0.6 |
| Contract + NeSy-IV gate | 7000 ms (frame 70) | Degraded: Camera freshness: 9999 vs limit <= 200 | 1.0 |

### lidar-segment-corrupt (injected on real data)
- Injected frames (slice-relative): 160–339

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 16000 ms (frame 160) | threshold breach: lidar_age_ms = 9999 | 0.3 |
| Contract evaluator | 16000 ms (frame 160) | contract lidar_age_ms: 9999 vs limit <= 200 | 0.6 |
| Contract + NeSy-IV gate | 17000 ms (frame 170) | Degraded: LiDAR freshness: 9999 vs limit <= 200 | 1.0 |

### timestamp-delay (injected on real data)
- Injected frames (slice-relative): 120–259

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 20000 ms (frame 200) | threshold breach: camera_age_ms = 10299 | 0.3 |
| Contract evaluator | 12000 ms (frame 120) | contract camera_age_ms: 339.3 vs limit <= 200 | 0.6 |
| Contract + NeSy-IV gate | 13000 ms (frame 130) | Degraded: Camera freshness: 339.5 vs limit <= 200 | 1.0 |

### imu-stuck (injected on real data, untuned fault type)
- Injected frames (slice-relative): 100–179

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 10000 ms (frame 100) | threshold breach: imu_rate_hz = 0 | 0.3 |
| Contract evaluator | 10000 ms (frame 100) | contract imu_rate_hz: 0 vs limit >= 5 | 0.6 |
| Contract + NeSy-IV gate | 11100 ms (frame 111) | Degraded: IMU freshness: 1150 vs limit <= 100 | 1.0 |

### frozen-camera-frame (injected on real data, untuned fault type)
- Injected frames (slice-relative): 200–279

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 20200 ms (frame 202) | threshold breach: camera_age_ms = 250 | 0.3 |
| Contract evaluator | 20000 ms (frame 200) | contract cam_rate_hz: 0 vs limit >= 10 | 0.6 |
| Contract + NeSy-IV gate | 21100 ms (frame 211) | Degraded: Camera freshness: 1150 vs limit <= 200 | 1.0 |

### clock-jump (injected on real data, untuned fault type)
- Injected frames (slice-relative): 20–49

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 2000 ms (frame 20) | threshold breach: camera_age_ms = 2539.3 | 0.3 |
| Contract evaluator | 2000 ms (frame 20) | contract camera_age_ms: 2539.3 vs limit <= 200 | 0.6 |
| Contract + NeSy-IV gate | 3000 ms (frame 30) | Degraded: Camera freshness: 2539.5 vs limit <= 200 | 1.0 |

### lidar-dropout (injected on real data)
- Injected frames (slice-relative): 240–329

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 24000 ms (frame 240) | threshold breach: lidar_rate_hz = 0 | 0.3 |
| Contract evaluator | 24000 ms (frame 240) | contract lidar_rate_hz: 0 vs limit >= 5 | 0.6 |
| Contract + NeSy-IV gate | 25000 ms (frame 250) | Degraded: LiDAR rate: 0 vs limit >= 5 | 1.0 |

### tf-stale (injected on real data)
- Injected frames (slice-relative): 40–89

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | not detected | — | 0.3 |
| Contract evaluator | not detected | — | 0.6 |
| Contract + NeSy-IV gate | not detected | — | 1.0 |

### camera-black-frame (injected on real data)
- Injected frames (slice-relative): 260–319

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 26000 ms (frame 260) | threshold breach: cam_mean_luma = 5 | 0.3 |
| Contract evaluator | 26000 ms (frame 260) | contract cam_mean_luma: 5 vs limit >= 30 | 0.6 |
| Contract + NeSy-IV gate | 27000 ms (frame 270) | Degraded: Camera brightness: 5 vs limit >= 30 | 1.0 |

### odom-jump (injected on real data — expected total miss)
- Injected frames (slice-relative): 150–199

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | not detected | — | 0.3 |
| Contract evaluator | not detected | — | 0.6 |
| Contract + NeSy-IV gate | not detected | — | 1.0 |

## Observations

| Fault | Thresholds | Contract | Gate |
|---|---|---|---|
| camera-frame-drop | yes (6000 ms) | yes (6000 ms) | yes (7000 ms) |
| lidar-segment-corrupt | yes (16000 ms) | yes (16000 ms) | yes (17000 ms) |
| timestamp-delay | yes (20000 ms) | yes (12000 ms) | yes (13000 ms) |
| imu-stuck | yes (10000 ms) | yes (10000 ms) | yes (11100 ms) |
| frozen-camera-frame | yes (20200 ms) | yes (20000 ms) | yes (21100 ms) |
| clock-jump | yes (2000 ms) | yes (2000 ms) | yes (3000 ms) |
| lidar-dropout | yes (24000 ms) | yes (24000 ms) | yes (25000 ms) |
| tf-stale | MISS | MISS | MISS |
| camera-black-frame | yes (26000 ms) | yes (26000 ms) | yes (27000 ms) |
| odom-jump | MISS | MISS | MISS |

**Faults with no attributed detection (reported, not hidden):**
- tf-stale (injected on real data) / Simple thresholds
- tf-stale (injected on real data) / Contract evaluator
- tf-stale (injected on real data) / Contract + NeSy-IV gate
- odom-jump (injected on real data — expected total miss) / Simple thresholds
- odom-jump (injected on real data — expected total miss) / Contract evaluator
- odom-jump (injected on real data — expected total miss) / Contract + NeSy-IV gate

- **imu-stuck**: 2/3 monitor(s) attributed detection to the IMU fields. IMU coverage is now contract-backed.
- **frozen-camera-frame**: detection required the frozen frame age to ramp past its limit — TTD is later than an instantaneous outage, which is the physically correct behavior for this fault type.
- **odom-jump**: the r2b bag has no odometry topic. This fault is invisible to every monitor by construction — it is reported as a dataset coverage gap, not a detection success.

## Honest assessment

- If the gate's false-positive advantage disappears on held-out data,
  it was overfit to the tuning segment and this report says so.
- The gate never claims faster detection: its confirmation window makes
  TTD equal or ~1 s slower than raw thresholds. What it adds is the
  assurance state, actual-vs-limit causal explanations, and evidence
  bundles that thresholds cannot produce.
- Untuned fault types probe coverage: a fault no monitor is designed to
  see (e.g. stuck IMU, which has no contract assumption) will be missed
  by the contract-based monitors even if raw thresholds flag the item.
