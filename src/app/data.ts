export interface Sat { id: string; x: number; y: number; c: string }
export interface Tactic {
  id: string;
  name: string;
  lines: string[];
  x: number;
  y: number;
  alerts: number;
  coverage: number;
  seed: number;
  sats: Sat[];
}

export interface TreeEdge {
  id: string;
  d: string;
  level: 0 | 1 | 2;
  wave: 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

export type TimeRange = '15m' | '24h' | '7d' | '30d';
export const TIME_RANGES: TimeRange[] = ['15m', '24h', '7d', '30d'];

const NAMES: [string, string, string[]][] = [
  ['TA0043', 'Reconnaissance', ['Reconnaissance']],
  ['TA0042', 'Resource Development', ['Resource', 'Development']],
  ['TA0001', 'Initial Access', ['Initial Access']],
  ['TA0002', 'Execution', ['Execution']],
  ['TA0003', 'Persistence', ['Persistence']],
  ['TA0004', 'Privilege Escalation', ['Privilege', 'Escalation']],
  ['TA0005', 'Defense Evasion', ['Defense', 'Evasion']],
  ['TA0006', 'Credential Access', ['Credential', 'Access']],
  ['TA0007', 'Discovery', ['Discovery']],
  ['TA0008', 'Lateral Movement', ['Lateral', 'Movement']],
  ['TA0009', 'Collection', ['Collection']],
  ['TA0011', 'Command and Control', ['Command and', 'Control']],
  ['TA0010', 'Exfiltration', ['Exfiltration']],
  ['TA0040', 'Impact', ['Impact']],
];
const COL = ['#a58bff', '#4fd1a1', '#f0b35a', '#6fc3ff']; // techniques, rules, assets, users
const rnd = (s: number) => { const x = Math.sin(s * 9301 + 49297) * 233280; return x - Math.floor(x); };

// MOCK DATA: replace with GET /graph/overview?lens=tactic&range=24h
export const TACTICS: Tactic[] = NAMES.map(([id, name, lines], i) => {
  const a = (i / NAMES.length) * Math.PI * 2 - Math.PI / 2;
  const rx = 515;
  const ry = 285;
  const x = Math.round(680 + rx * Math.cos(a));
  const y = Math.round(380 + ry * Math.sin(a));
  const sats = Array.from({ length: 3 + Math.floor(rnd(i + 1) * 3) }, (_, j) => {
    const b = a + (rnd(i * 7 + j) - 0.5) * 2.4, d = 46 + rnd(i * 3 + j + 5) * 36;
    return { id: `${id}-${j}`, x: Math.cos(b) * d, y: Math.sin(b) * d, c: COL[Math.floor(rnd(i + j * 11) * 4)] };
  });
  return {
    id,
    name,
    lines,
    seed: i + 1,
    x,
    y,
    alerts: 10 + Math.round(rnd(i + 20) * 90),
    coverage: 15 + Math.round(rnd(i + 40) * 70),
    sats,
  };
});

function orthoPath(pts: [number, number][], r = 46): string {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const d1 = Math.hypot(x1 - x0, y1 - y0) || 1;
    const d2 = Math.hypot(x2 - x1, y2 - y1) || 1;
    const max1 = i === 1 ? d1 * 0.92 : d1 * 0.48;
    const max2 = i === pts.length - 2 ? d2 * 0.92 : d2 * 0.48;
    const rad = Math.min(r, max1, max2);
    const ax = x1 - ((x1 - x0) / d1) * rad;
    const ay = y1 - ((y1 - y0) / d1) * rad;
    const bx = x1 + ((x2 - x1) / d2) * rad;
    const by = y1 + ((y2 - y1) / d2) * rad;
    const k = 0.56;
    const c1x = ax + (x1 - ax) * k;
    const c1y = ay + (y1 - ay) * k;
    const c2x = bx + (x1 - bx) * k;
    const c2y = by + (y1 - by) * k;
    d += ` L${ax.toFixed(1)} ${ay.toFixed(1)}`;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L${last[0]} ${last[1]}`;
  return d;
}

// 7 straight-segment trunks branching with lush 90-degree curves into all 14 MITRE tactics
export const OVERVIEW_EDGES: TreeEdge[] = [
  // 1. Top trunk -> splits to Reconnaissance & Impact (wave 0)
  { id: 't1', level: 0, wave: 0, d: orthoPath([[680, 316], [680, 266]]) },
  { id: 'b-recon', level: 1, wave: 0, d: orthoPath([[680, 266], [680, 119]]) },
  { id: 'b-impact', level: 1, wave: 0, d: orthoPath([[680, 266], [680, 214], [457, 214], [457, 147]], 46) },

  // 2. Top-Right dedicated trunk -> Resource Development (wave 1)
  { id: 't2-resdev', level: 0, wave: 1, d: orthoPath([[716, 327], [716, 214], [903, 214], [903, 147]], 48) },

  // 3. Right trunk -> forks to Initial Access, then continues & forks to Execution & Persistence (wave 2)
  { id: 't3', level: 0, wave: 2, d: orthoPath([[744, 380], [818, 380]]) },
  { id: 'b-init', level: 1, wave: 2, d: orthoPath([[818, 380], [872, 380], [872, 202], [1059, 202]], 48) },
  { id: 't3b', level: 1, wave: 2, d: orthoPath([[818, 380], [972, 380]]) },
  { id: 'b-exec', level: 2, wave: 2, d: orthoPath([[972, 380], [1024, 380], [1024, 317], [1158, 317]], 40) },
  { id: 'b-pers', level: 2, wave: 2, d: orthoPath([[972, 380], [1024, 380], [1024, 443], [1158, 443]], 40) },

  // 4. Bottom-Right dedicated line -> Privilege Escalation (wave 3)
  { id: 't4-priv', level: 0, wave: 3, d: orthoPath([[734, 415], [960, 415], [960, 558], [1059, 558]], 52) },

  // 5. Bottom stem -> splits to Discovery, Credential Access & Defense Evasion (wave 4)
  { id: 't5', level: 0, wave: 4, d: orthoPath([[680, 444], [680, 480]]) },
  { id: 'b-cred', level: 1, wave: 4, d: orthoPath([[680, 480], [680, 641]]) },
  { id: 'b-disc', level: 1, wave: 4, d: orthoPath([[680, 480], [680, 534], [457, 534], [457, 613]], 46) },
  { id: 'b-def', level: 1, wave: 4, d: orthoPath([[680, 480], [680, 534], [903, 534], [903, 613]], 46) },

  // 6. Bottom-Left trunk -> forks to Collection & Lateral Movement (wave 5)
  { id: 't6', level: 0, wave: 5, d: orthoPath([[620, 398], [500, 398], [500, 443], [440, 443]], 34) },
  { id: 'b-coll', level: 1, wave: 5, d: orthoPath([[440, 443], [202, 443]]) },
  { id: 'b-lat', level: 1, wave: 5, d: orthoPath([[440, 443], [392, 443], [392, 558], [301, 558]], 44) },

  // 7. Mid-Left trunk -> forks to Exfiltration & Command and Control (wave 6)
  { id: 't7', level: 0, wave: 6, d: orthoPath([[620, 362], [500, 362], [500, 317], [440, 317]], 34) },
  { id: 'b-c2', level: 1, wave: 6, d: orthoPath([[440, 317], [202, 317]]) },
  { id: 'b-exfil', level: 1, wave: 6, d: orthoPath([[440, 317], [392, 317], [392, 202], [301, 202]], 44) },
];

export const KINDS = ['Techniques', 'Rules', 'Incidents', 'Alerts', 'Log sources'];
export const ITEM_ROUTES = ['/techniques', '/rules', '/incidents', '/alerts', '/log-sources'] as const;

const ITEM_NAMES: Record<number, string[]> = {
  0: [
    'Active Scanning', 'Valid Accounts', 'PowerShell Execution', 'Scheduled Task',
    'Token Impersonation', 'Audit Log Clearing', 'OS Credential Dump', 'Network Share Scan',
    'SMB Lateral Relay', 'Archive Data Staging', 'Encrypted C2 Channel', 'DNS Exfiltration',
    'Service Stop Tamper', 'Ingress Tool Transfer', 'Browser Cookie Theft', 'OAuth App Abuse',
    'SSH Key Hijacking', 'Container Escape', 'Bootkit Persistence', 'Pass-the-Hash',
    'Kerberoasting Attack', 'Process Injection', 'DLL Side-Loading', 'Clipboard Capture',
    'Cloud Account Create', 'Cloud Firewall Edit', 'WMI Remote Execution', 'LDAP Enumeration',
    'Email Auto-Forward', 'Screen Capture', 'UAC Bypass Control', 'Rootkit Injection',
    'Traffic Signaling', 'API Key Discovery', 'Drive-by Compromise', 'Exploit Public App',
    'Cron Job Tampering', 'Binary Padding', 'Proxy Pivoting', 'Snapshot Export',
  ],
  1: [
    'DNS Entropy Burst', 'Unsigned Temp Binary', 'OAuth Geo Anomaly', 'Bulk S3 Egress',
    'LSASS Memory Read', 'CloudTrail Disabled', 'SMB Spray Pattern', 'Rare cURL Process',
    'Inline IAM Admin', 'Large Archive Stage', 'TLS JA3 Beaconing', 'KMS Key Export',
    'Shadow Admin Added', 'SSH Agent Forward', 'Encoded PowerShell', 'Scheduled Task Drop',
    'Defender Tampering', 'Sudoers File Edit', 'Kerberos TGS Spike', 'Tor Exit Admin Login',
    'Token Replay Session', 'Public Bucket ACL', 'Privileged Pod Exec', 'Key Vault Mass Read',
    'Cleared Event Logs', 'WMIC Remote Spawn', 'Certutil File Pull', 'Mimikatz Binary Hit',
    'Cron Persistence Add', 'Service Binary Swap', 'RDP Tunnel Pivot', 'MFA Fatigue Push',
    'LDAP Recon Sweep', 'SSH Brute Burst', 'Mailbox Auto-Forward', 'Unsigned Driver Load',
    'Unknown Egress ASN', 'Secrets Env Dump', 'Firewall Rule Bypass', 'Audit Policy Change',
  ],
  2: [
    'Archive & HTTPS Egress', 'Service Token Replay', 'Bastion Lateral Sweep', 'PS Task Persistence',
    'Cross-Region S3 Copy', 'Token Theft Escalation', 'Confirmed DNS Tunnel', 'EDR Heartbeat Tamper',
    'Multi-Host RDP Spray', 'Secrets Vault Enum', 'Mail Forward Exfil', 'Kubernetes Pod Breakout',
    'CI Runner Token Leak', 'Shadow Copy Deletion', 'OAuth Consent Phish', 'DC Kerberoast Chain',
    'Compromised Jump Host', 'Bulk Directory Export', 'Privilege Group Hijack', 'Rogue API Key Usage',
    'Unauthorized Admin Add', 'Shadow Role Trust Edit', 'Credential Dump Chain', 'Living-off-Land Pivot',
    'External S3 Data Exfil', 'C2 Beacon Persistence', 'Audit Trail Sabotage', 'MFA Bypass Intrusion',
    'Database Snapshot Leak', 'Container Escape Chain', 'WMI Lateral Movement', 'SSO Session Hijack',
    'Cloud KMS Key Drain', 'Backup Vault Deletion', 'Firewall Policy Tamper', 'VPN Brute Intrusion',
    'Endpoint Binary Drop', 'Tenant Role Escalation', 'Encrypted C2 Channel', 'Core Network Recon',
  ],
  3: [
    'Unverified ASN Transfer', 'Office Macro Spawn', 'Impossible Travel Auth', 'DC Audit Modified',
    'High-Entropy DNS TXT', 'Vault Secret Read Burst', 'Raw Disk Read Attempt', 'Tor Exit Admin Session',
    'Sudoers Drop-in Write', 'Kerberos Fail Spike', 'Staging Archive Created', 'Known C2 Cert Hash',
    'Escape Syscall Trigger', 'Bulk AD Sync Export', 'LSASS Handle Open', 'Disabled CloudTrail',
    'Encoded PS Command', 'Suspicious Task XML', 'Unsigned Binary Run', 'MFA Push Rejected',
    'Outbound Port 4444', 'SSH Key Authorized', 'Mass S3 GetObject', 'Root Shell Spawned',
    'Cleared Security Log', 'SMB Share Enumeration', 'New Local Admin User', 'Token Scope Elevated',
    'Proxy Tunnel Opened', 'Unusual cURL Upload', 'Shadow File Accessed', 'WMI Remote Process',
    'Registry Run Key Edit', 'IAM Policy Attached', 'Privileged Kube Exec', 'External RDP Sign-In',
    'Credential Store Read', 'Process Hollowing Hit', 'DNS Zone Transfer', 'API Rate Spike',
  ],
  4: [
    'AWS CloudTrail Org', 'CrowdStrike Falcon FDR', 'Zeek DNS Collector', 'Okta Identity Stream',
    'Windows Sysmon Bus', 'Entra ID Audit Feed', 'Palo Alto NGFW', 'Kubernetes Audit Log',
    'Defender Endpoint', 'GitHub Security Log', 'Cloudflare Zero Trust', 'Linux Auditd Stream',
    'S3 Data Access Feed', 'Workspace Mail Audit', 'VPC Flow Telemetry', 'AWS GuardDuty Feed',
    'Syslog Perimeter', 'Snowflake Access Log', 'PostgreSQL Audit', 'SentinelOne EDR',
    'PingOne Auth Feed', 'Cisco Umbrella DNS', 'GCP Cloud Audit', 'Azure Activity Log',
    'HashiCorp Vault Audit', 'Jenkins CI Security', 'Fortinet UTM Logs', 'Proofpoint Email Feed',
    'Jamf Pro Endpoint', 'Tailscale Access Log', 'CloudFront Edge Logs', 'Zscaler Web Proxy',
    'Snort IDS Telemetry', 'Elastic Hostbeat', 'OSQuery Fleet Stream', 'MongoDB Atlas Audit',
    'Terraform Cloud Log', 'GitLab Security Feed', 'Datadog Runtime eBPF', 'Duo MFA Telemetry',
  ],
};

export type BadgeTone = 'crit' | 'warn' | 'ok' | 'info' | 'muted';

export interface ListItem {
  rank: number;
  label: string;
  url?: string;
  primary: string;
  tone: BadgeTone;
  secondary?: string;
  secondaryTone?: BadgeTone;
  urgent: boolean;
  priority: number;
}

export interface TelemetrySummary {
  coverage: number;
  gradeLabel: string;
  gradeTone: BadgeTone;
  statusLabel: string;
  statusTone: BadgeTone;
  delta: number;
  deltaWindow: string;
  orbText: string;
  orbTone: BadgeTone;
  aiTitle: string;
  aiSummary: string;
}

const RANGE_META: Record<TimeRange, { seedShift: number; covOffset: number; volumeMul: number; deltaLabel: string }> = {
  '15m': { seedShift: 3, covOffset: -2, volumeMul: 0.35, deltaLabel: 'vs prev 15m' },
  '24h': { seedShift: 0, covOffset: 0, volumeMul: 1, deltaLabel: 'Last 24h' },
  '7d': { seedShift: 11, covOffset: 3, volumeMul: 2.4, deltaLabel: 'Last 7d' },
  '30d': { seedShift: 23, covOffset: 5, volumeMul: 4.5, deltaLabel: 'Last 30d' },
};

export const tacticCoverage = (t: Tactic, range: TimeRange): number => {
  const m = RANGE_META[range];
  return Math.max(8, Math.min(96, t.coverage + m.covOffset));
};

function getTechniqueItems(t: Tactic, range: TimeRange): ListItem[] {
  const m = RANGE_META[range];
  const rawTotal = 4 + ((t.seed * 13) % 37);
  const items: ListItem[] = [];

  for (let i = 0; i < rawTotal; i++) {
    const r = (v: number) => Math.floor(rnd(t.seed * 100 + i + v + m.seedShift) * 100);
    const roll = r(5);
    const available = roll < 22 ? 0 : 2 + (roll % 6);
    if (available === 0) continue; // Hide techniques with zero available rules (0/0)

    const names = ITEM_NAMES[0];
    const label = names[(t.seed * 3 + i) % names.length];
    const enabled = r(1) < 18 ? 0 : 1 + (r(2) % available);
    const ratio = enabled / available;
    const primary = enabled === 0 ? `${available} AVAIL · OFF` : `${enabled}/${available} ENABLED`;
    const tone: BadgeTone = enabled === available ? 'ok' : enabled === 0 ? 'warn' : 'info';

    items.push({
      rank: 0,
      label,
      url: undefined,
      primary,
      tone,
      urgent: ratio <= 0.5,
      priority: (enabled > 0 ? 500 : 200) + enabled * 40 + available * 10,
    });
  }

  items.sort((a, b) => b.priority - a.priority || a.label.localeCompare(b.label));
  return items.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

export const count = (t: Tactic, k: number, range: TimeRange = '24h'): number => {
  if (k === 0) return getTechniqueItems(t, range).length;
  const base = 4 + ((t.seed * 13 + k * 17) % 37);
  if (k === 4) return base;
  if (k === 1) return Math.max(4, base + (range === '15m' ? -2 : range === '30d' ? 4 : 0));
  const scaled = Math.round(base * RANGE_META[range].volumeMul);
  return Math.max(3, scaled);
};

export const categoryQueueUrl = (t: Tactic, k: number, range: TimeRange, urgentOnly = false): string | undefined => {
  if (k === 0) return undefined;
  const base = ITEM_ROUTES[k] ?? '/items';
  return `${base}?tactic=${t.id}&range=${range}${urgentOnly ? '&priority=urgent' : ''}`;
};

const SEV_LIST: Array<{ label: string; tone: BadgeTone; weight: number }> = [
  { label: 'CRITICAL', tone: 'crit', weight: 400 },
  { label: 'HIGH', tone: 'warn', weight: 300 },
  { label: 'MEDIUM', tone: 'info', weight: 200 },
  { label: 'LOW', tone: 'ok', weight: 100 },
];

const STATUS_LIST: Array<{ label: string; tone: BadgeTone; weight: number }> = [
  { label: 'NEW', tone: 'info', weight: 40 },
  { label: 'OPEN', tone: 'warn', weight: 30 },
  { label: 'IN PROGRESS', tone: 'ok', weight: 20 },
  { label: 'PAUSED', tone: 'muted', weight: 5 },
];

export const listFor = (t: Tactic, k: number, n: number, range: TimeRange = '24h'): ListItem[] => {
  if (k === 0) return getTechniqueItems(t, range).slice(0, n);

  const m = RANGE_META[range];
  const raw = Array.from({ length: n }, (_, i) => {
    const r = (v: number) => Math.floor(rnd(t.seed * 100 + k * 30 + i + v + m.seedShift) * 100);
    const names = ITEM_NAMES[k] ?? ITEM_NAMES[1];
    const label = names[(t.seed * 3 + i) % names.length];
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const base = ITEM_ROUTES[k] ?? '/items';
    const url = `${base}/${slug}?tactic=${t.id}&range=${range}`;

    if (k === 1) {
      const baseHits = 1 + (r(1) % 64);
      const hits = Math.max(1, Math.round(baseHits * m.volumeMul));
      const sev = SEV_LIST[r(2) % SEV_LIST.length];
      const urgent = sev.tone === 'crit' || sev.tone === 'warn';
      return {
        rank: 0,
        label,
        url,
        primary: `${hits} ${hits === 1 ? 'HIT' : 'HITS'}`,
        tone: 'muted' as BadgeTone,
        secondary: sev.label,
        secondaryTone: sev.tone,
        urgent,
        priority: sev.weight + Math.min(99, hits),
      };
    }

    if (k === 2 || k === 3) {
      const sev = SEV_LIST[r(1) % SEV_LIST.length];
      const st = STATUS_LIST[r(2) % STATUS_LIST.length];
      const urgent = (sev.tone === 'crit' || sev.tone === 'warn') && st.label !== 'PAUSED';
      return {
        rank: 0,
        label,
        url,
        primary: sev.label,
        tone: sev.tone,
        secondary: st.label,
        secondaryTone: st.tone,
        urgent,
        priority: sev.weight + st.weight,
      };
    }

    const eps = 180 + (r(5) % 3800);
    const epsLabel = eps >= 1000 ? `${(eps / 1000).toFixed(1)}k EPS` : `${eps} EPS`;
    const isHot = eps > 2600;
    return {
      rank: 0,
      label,
      url,
      primary: epsLabel,
      tone: 'info' as BadgeTone,
      urgent: isHot,
      priority: eps,
    };
  });

  raw.sort((a, b) => b.priority - a.priority || a.label.localeCompare(b.label));
  return raw.map((item, idx) => ({ ...item, rank: idx + 1 }));
};

export const panelSummary = (t: Tactic, range: TimeRange): TelemetrySummary => {
  const cov = tacticCoverage(t, range);
  const m = RANGE_META[range];
  const alertCount = count(t, 3, range);
  const allTech = listFor(t, 0, count(t, 0, range), range);
  const gapTech = allTech.find(it => it.tone === 'warn') ?? allTech[allTech.length - 1] ?? allTech[0];
  const topRule = listFor(t, 1, count(t, 1, range), range)[0];
  const topSource = listFor(t, 4, count(t, 4, range), range)[0];

  const deltaRaw = Math.round((rnd(t.seed * 19 + m.seedShift) - 0.48) * 18);
  const delta = deltaRaw === 0 ? 2 : deltaRaw;

  let gradeLabel = 'Strong Coverage';
  let gradeTone: BadgeTone = 'ok';
  let statusLabel = 'Healthy';
  let statusTone: BadgeTone = 'ok';

  if (cov < 30) {
    gradeLabel = 'Critical Exposure';
    gradeTone = 'crit';
    statusLabel = 'Critical Risk';
    statusTone = 'crit';
  } else if (cov < 55) {
    gradeLabel = 'Low Coverage';
    gradeTone = 'warn';
    statusLabel = 'Action Needed';
    statusTone = 'warn';
  } else if (cov < 75) {
    gradeLabel = 'Moderate';
    gradeTone = 'info';
    statusLabel = 'Monitored';
    statusTone = 'info';
  }

  const deltaTxt = `${delta >= 0 ? '+' : ''}${delta}%`;
  const orbText = `${gradeLabel} · ${deltaTxt} (${m.deltaLabel})`;
  const orbTone = gradeTone;

  let aiTitle = `Optimize ${t.name} Detections`;
  let aiSummary = `${topRule?.label ?? 'Top detection rule'} leads matches (${topRule?.primary ?? 'active'}) fed by ${topSource?.label ?? 'core telemetry'}.`;

  if (cov < 45) {
    aiTitle = `Close ${t.name} Blindspots`;
    aiSummary = `Coverage is ${cov}% (${m.deltaLabel}). Prioritize enabling rules on "${gapTech?.label ?? t.name}" (${gapTech?.primary ?? 'unconfigured'}) via ${topSource?.label ?? 'endpoint feeds'}.`;
  } else if (delta < 0) {
    aiTitle = `Investigate Coverage Drop`;
    aiSummary = `Coverage dipped ${delta}% (${m.deltaLabel}). Audit "${topRule?.label ?? 'priority rule'}" (${topRule?.primary ?? ''}) and confirm ingestion on ${topSource?.label ?? 'collector'}.`;
  }

  return {
    coverage: cov,
    gradeLabel,
    gradeTone,
    statusLabel,
    statusTone,
    delta,
    deltaWindow: m.deltaLabel,
    orbText,
    orbTone,
    aiTitle,
    aiSummary,
  };
};
