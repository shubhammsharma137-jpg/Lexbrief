/**
 * Flags cases whose parties may need masking before publication
 * (sexual offences and juveniles; R1/D3). A flag routes the case to a reviewer;
 * it never publishes or masks anything by itself.
 */
const SIGNALS: { label: string; pattern: RegExp }[] = [
  { label: 'POCSO Act', pattern: /\bPOCSO\b|Protection of Children from Sexual Offences/i },
  { label: 'Section 376 IPC', pattern: /\b(section|s\.)\s*376\b/i },
  { label: 'rape', pattern: /\brape\b/i },
  { label: 'prosecutrix', pattern: /\bprosecutrix\b/i },
  { label: 'Juvenile Justice Act', pattern: /Juvenile Justice|\bjuvenile in conflict\b|child in conflict with law/i },
  { label: 'Section 228A IPC', pattern: /\b228\s*-?\s*A\b/i },
]

export function sensitiveSignals(text: string): string[] {
  return SIGNALS.filter((s) => s.pattern.test(text)).map((s) => s.label)
}
