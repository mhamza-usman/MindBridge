import { Contract, Assumption, EvidenceSnapshot, Validity } from '../domain/types';

export interface ContractDef {
  mission: string;
  version: string;
  assumptions: Record<string, {
    label: string;
    max?: number;
    min?: number;
    equals?: boolean | string | number;
    inDataset?: boolean;
    /** DERIVED-limit provenance, shown on hover. */
    note?: string;
  }>;
}

export function buildAssumption(id: string, def: any): Assumption {
  let limitStr = '';
  if (def.max !== undefined) limitStr = `<= ${def.max}`;
  else if (def.min !== undefined) limitStr = `>= ${def.min}`;
  else if (def.equals !== undefined) limitStr = `== ${def.equals}`;
  else limitStr = 'custom';

  return {
    id,
    label: def.label || id,
    limit: limitStr,
    inDataset: def.inDataset !== false,
    limitNote: def.note,
    check: (e: EvidenceSnapshot): Validity => {
      const item = e.items[id];
      if (!item) return 'unk';
      
      const val = parseFloat(item.value);
      if (isNaN(val) && typeof item.value === 'string') {
        // boolean or string equals
        if (def.equals !== undefined) {
           const bVal = item.value === 'true' ? true : item.value === 'false' ? false : item.value;
           return bVal === def.equals ? 'ok' : 'bad';
        }
        return 'unk';
      }

      if (def.max !== undefined && val > def.max) return 'bad';
      if (def.min !== undefined && val < def.min) return 'bad';
      if (def.equals !== undefined && val !== def.equals) return 'bad';

      return 'ok';
    }
  };
}

export function loadContract(def: ContractDef): Contract {
  const assumptions: Assumption[] = [];
  for (const [id, aDef] of Object.entries(def.assumptions)) {
    assumptions.push(buildAssumption(id, aDef));
  }
  return {
    mission: def.mission,
    version: def.version,
    assumptions
  };
}

export const defaultContractDef: ContractDef = {
  mission: 'warehouse_navigation',
  version: '1.0',
  assumptions: {
    camera_age_ms: { label: 'Camera freshness', max: 200 },
    lidar_age_ms: { label: 'LiDAR freshness', max: 200 },
    // Dataset contains /tf_static only — no continuous TF stream, so TF age is
    // reported as evidence but not gated by the contract.
    tf_age_ms: { label: 'TF age', max: 500, inDataset: false },
    localization_std_m: { label: 'Localization std dev', max: 0.05, inDataset: false },
    battery_reserve_pct: { label: 'Battery reserve', min: 20, inDataset: false },
    calibration_valid: { label: 'Calibration valid', equals: true, inDataset: false },
    sensors_agree: { label: 'Camera and LiDAR agree', equals: true },
    // --- Coverage-gap closures (added after held-out review) ---
    // Limits DERIVED from the tuning segment (frames 0-539 of the 901-frame
    // r2b replay): age limits = p99 + ~50% margin; rate/luma floors = well
    // below the observed healthy minimum. See docs/results/coverage.md.
    imu_age_ms: {
      label: 'IMU freshness', max: 100,
      note: 'DERIVED: p99 imu_age_ms = 61.8 ms over healthy (non-dropout) tuning frames 0-539; limit = p99 + ~60% margin'
    },
    imu_rate_hz: {
      label: 'IMU rate', min: 5,
      note: 'DERIVED: healthy IMU rate ~29.5-30.5 Hz on tuning segment (rate dips to 0 during the 11 dropout windows); floor 5 Hz catches stuck streams only'
    },
    lidar_rate_hz: {
      label: 'LiDAR rate', min: 5,
      note: 'DERIVED: healthy LiDAR rate ~10-10.5 Hz on tuning segment (rate dips to 0 during dropout windows); floor 5 Hz catches dropout streams only'
    },
    cam_rate_hz: {
      label: 'Camera rate', min: 10,
      note: 'DERIVED: healthy camera rate ~30 Hz on tuning segment (rate dips to 0 during dropout windows); floor 10 Hz catches frozen-frame streams'
    },
    cam_mean_luma: {
      label: 'Camera brightness', min: 30,
      note: 'DERIVED: observed luma 97.1-116.9 on tuning segment (null during dropouts); floor 30 sits far above black-frame (~0-10) and below the observed minimum'
    }
  }
};

export function getDefaultContract(): Contract {
  return loadContract(defaultContractDef);
}
