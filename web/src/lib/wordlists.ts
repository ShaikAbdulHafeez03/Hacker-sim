/** Roughly ordered by real-world frequency in breach corpora. */
export const COMMON_PASSWORDS: string[] = [
  '123456', 'password', '123456789', '12345678', '12345', 'qwerty', '1234567',
  '111111', '123123', 'abc123', 'password1', '1234567890', 'letmein', 'monkey',
  'dragon', 'sunshine', 'princess', 'football', 'iloveyou', 'admin', 'welcome',
  'login', 'master', 'shadow', 'baseball', 'superman', 'trustno1', 'batman',
  'starwars', 'whatever', 'hunter2', 'passw0rd', 'zaq12wsx', 'qazwsx',
  'ninja', 'azerty', 'jordan23', 'harley', 'ranger', 'buster', 'soccer',
  'hockey', 'killer', 'george', 'sexy', 'andrew', 'charlie', 'thomas',
  'robert', 'access', 'flower', 'daniel', 'pepper', 'chelsea', 'diamond',
  'nascar', 'jackson', 'cameron', 'orange', 'ginger', 'summer', 'ashley',
  'nicole', 'chicken', 'maggie', 'pokemon', 'phoenix', 'silver', 'mercedes',
  'cookie', 'matrix', 'freedom', 'purple', 'scooter', 'banana', 'coffee',
  'hacker', 'root', 'toor', 'guest', 'default', 'changeme', 'secret',
  'nexus', 'nexus1', 'nexus123', 'skynet', 'hal9000', 'overlord', 'sentinel',
  'firewall', 'blackhat', 'whitehat', 'exploit', 'payload', 'backdoor',
  'rootkit', 'keylogger', 'phantom', 'spectre', 'meltdown', 'zeroday',
  'cipher', 'entropy', 'quantum', 'protocol', 'daemon', 'kernel', 'segfault',
  'sudo', 'localhost', '127001', 'nullptr', 'infosec', 'redteam', 'blueteam',
]

/** Stronger, but still crackable. */
export const HARDENED_PASSWORDS: string[] = [
  'Tr0ub4dor&3', 'correcthorsebatterystaple', 'P@ssw0rd!', 'Adm1n$2024',
  'N3xu5_C0re', 'gh0st_1n_th3_sh3ll', 'x0r_th3_p14n3t', 'sha256rulez',
  'BlackIce_99', 'D4rkN3t2077', 'z3r0_c00l', 'acidburn', 'cerealkiller',
  'crashoverride', 'thePlague', 'l33tsp34k', 'h4x0r_supr3m3', 'r00tk1t_v2',
  'quantum_leap_88', 'silent_runner', 'null_terminated', 'stack_sm4sh',
]

export const SAMPLE_SALTS: string[] = [
  'n3x', 'sys', 'a1b2', 'core', 'zx9', 'root', 'k7q', 'v0id',
]

export const ENGLISH_CRIBS: string[] = [
  'the', 'and', 'that', 'have', 'for', 'not', 'with', 'you', 'this',
  'but', 'his', 'from', 'they', 'say', 'her', 'she', 'will', 'one',
  'all', 'would', 'there', 'their', 'what', 'about', 'which', 'when',
]

/** Pool the level generator draws cipher keys from. */
export const KEY_WORDS: string[] = [
  'CIPHER', 'SHADOW', 'PHANTOM', 'VECTOR', 'ORACLE', 'ENIGMA', 'BASTION',
  'GHOST', 'RAVEN', 'OBSIDIAN', 'TITAN', 'HYDRA', 'ECHO', 'FALCON',
  'MIDNIGHT', 'GLACIER', 'THUNDER', 'VORTEX', 'ZENITH', 'CRIMSON',
]

export const SYSTEM_NAMES: string[] = [
  'ARC-TERMINAL', 'GRID-NODE-7', 'HELIOS-RELAY', 'VAULT-9', 'ORBITAL-UPLINK',
  'COLDSTORE', 'BLACKSITE-DB', 'MERIDIAN-CORE', 'ASHFALL-ARRAY', 'DEEPWELL',
]
