# Held-out validation: gate vs thresholds on unseen r2b segment

> Segment: frames 540-900 of the 901-frame recording (held out; tuning used frames 0-539).
> This is tuning round 2: new contract assumptions (IMU freshness/rate,
> LiDAR rate, camera rate, camera brightness) were added AFTER the first
> held-out run exposed the IMU miss. Their limits were derived from the
> tuning segment only (frames 0-539 of r2b_datacenter), BEFORE this
> held-out evaluation, using p99+margin for ages and observed-minimum
> floors for rates/luma. No limit was adjusted after seeing held-out results.
> Faults are **injected on real data**; injection scripts are self-written.
> Frames evaluated: 361 (replayed at 10 Hz).

## False positives on the held-out nominal segment

| Monitor | Frames flagged | Rate |
|---|---|---|
| Simple thresholds | 8/361 | 2.2% |
| Contract evaluator | 64/361 | 17.7% |
| Contract + NeSy-IV gate | 0/361 | 0.0% |

## Injected faults (held-out segment)

### camera-frame-drop (injected on real data)
- Injected frames (slice-relative): 61–239

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 6100 ms (frame 61) | threshold breach: camera_age_ms = 9999 | 0.3 |
| Contract evaluator | 6100 ms (frame 61) | contract camera_age_ms: 9999 vs limit <= 200 | 0.6 |
| Contract + NeSy-IV gate | 7100 ms (frame 71) | Degraded: Camera freshness: 9999 vs limit <= 200 | 1.0 |

### lidar-segment-corrupt (injected on real data)
- Injected frames (slice-relative): 161–339

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 16100 ms (frame 161) | threshold breach: lidar_age_ms = 9999 | 0.3 |
| Contract evaluator | 16100 ms (frame 161) | contract lidar_age_ms: 9999 vs limit <= 200 | 0.6 |
| Contract + NeSy-IV gate | 17100 ms (frame 171) | Degraded: LiDAR freshness: 9999 vs limit <= 200 | 1.0 |

### timestamp-delay (injected on real data)
- Injected frames (slice-relative): 120–259

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 16000 ms (frame 160) | threshold breach: camera_age_ms = 10299 | 0.3 |
| Contract evaluator | 12000 ms (frame 120) | contract camera_age_ms: 317.9 vs limit <= 200 | 0.6 |
| Contract + NeSy-IV gate | 13000 ms (frame 130) | Degraded: Camera freshness: 325.7 vs limit <= 200 | 1.0 |

### imu-stuck (injected on real data, untuned fault type)
- Injected frames (slice-relative): 100–179

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 10000 ms (frame 100) | threshold breach: imu_rate_hz = 0 | 0.3 |
| Contract evaluator | 10000 ms (frame 100) | contract imu_rate_hz: 0 vs limit >= 5 | 0.6 |
| Contract + NeSy-IV gate | 12100 ms (frame 121) | Degraded: IMU freshness: 2150 vs limit <= 100 | 1.0 |

### frozen-camera-frame (injected on real data, untuned fault type)
- Injected frames (slice-relative): 200–279

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 20200 ms (frame 202) | threshold breach: camera_age_ms = 250 | 0.3 |
| Contract evaluator | 20000 ms (frame 200) | contract cam_rate_hz: 0 vs limit >= 10 | 0.6 |
| Contract + NeSy-IV gate | 22100 ms (frame 221) | Degraded: Camera freshness: 2150 vs limit <= 200 | 1.0 |

### clock-jump (injected on real data, untuned fault type)
- Injected frames (slice-relative): 20–49

| Monitor | TTD | Reason at detection | Explanation quality |
|---|---|---|---|
| Simple thresholds | 2000 ms (frame 20) | threshold breach: camera_age_ms = 2517.9 | 0.3 |
| Contract evaluator | 2000 ms (frame 20) | contract camera_age_ms: 2517.9 vs limit <= 200 | 0.6 |
| Contract + NeSy-IV gate | 3000 ms (frame 30) | Degraded: Camera freshness: 2525.7 vs limit <= 200 | 1.0 |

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
| Contract + NeSy-IV gate | 27100 ms (frame 271) | Degraded: Camera brightness: 5 vs limit >= 30 | 1.0 |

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
| camera-frame-drop | yes (6100 ms) | yes (6100 ms) | yes (7100 ms) |
| lidar-segment-corrupt | yes (16100 ms) | yes (16100 ms) | yes (17100 ms) |
| timestamp-delay | yes (16000 ms) | yes (12000 ms) | yes (13000 ms) |
| imu-stuck | yes (10000 ms) | yes (10000 ms) | yes (12100 ms) |
| frozen-camera-frame | yes (20200 ms) | yes (20000 ms) | yes (22100 ms) |
| clock-jump | yes (2000 ms) | yes (2000 ms) | yes (3000 ms) |
| lidar-dropout | yes (24000 ms) | yes (24000 ms) | yes (25000 ms) |
| tf-stale | MISS | MISS | MISS |
| camera-black-frame | yes (26000 ms) | yes (26000 ms) | yes (27100 ms) |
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
