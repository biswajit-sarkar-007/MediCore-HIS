/**
 * Minimal HL7 v2 pipe-delimited parser for ORM^O01 and ORU^R01 demo messages.
 * Not a production HL7 interface engine.
 */
export function parseHl7Message(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty HL7 message');
  }

  const lines = rawText
    .split(/\r?\n|\r/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0 || !lines[0].startsWith('MSH|')) {
    throw new Error('Missing MSH segment');
  }

  const segments = {};
  for (const line of lines) {
    const parts = line.split('|');
    const name = parts[0];
    if (!segments[name]) segments[name] = [];
    segments[name].push(parts);
  }

  const msh = segments.MSH[0];
  const messageType = msh[8] || '';
  const messageControlId = msh[9] || '0';

  const pid = segments.PID?.[0];
  if (!pid) throw new Error('Missing PID segment');
  const patientCode = (pid[3] || '').split('^')[0].trim();
  if (!patientCode) throw new Error('Missing patient identifier in PID-3');

  const obr = segments.OBR?.[0];
  const orc = segments.ORC?.[0];
  const obxList = segments.OBX || [];

  return {
    messageType,
    messageControlId,
    patientCode,
    orderCode: (orc?.[2] || obr?.[2] || '').split('^')[0].trim(),
    testCode: (obr?.[4] || '').split('^')[0].trim(),
    observations: obxList.map((obx) => ({
      value: obx[5] || '',
      unit: obx[6] || '',
      referenceRange: obx[7] || '',
      flag: obx[8] || 'NORMAL',
    })),
  };
}

export function buildHl7Ack(controlId, ackCode = 'AA', text = 'Message accepted') {
  const ts = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  return [
    `MSH|^~\\&|MEDICORE|HIS|EXT|LAB|${ts}||ACK|${controlId}|P|2.5`,
    `MSA|${ackCode}|${controlId}|${text}`,
  ].join('\r');
}
