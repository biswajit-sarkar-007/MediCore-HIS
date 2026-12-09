/**
 * Generates sequential codes (PAT-1001, REC-0001, LAB-0001) inside a Prisma transaction.
 */
export async function generateNextCode(tx, counterName, prefix, padLength = 4, initialSeed = 1000) {
  const existing = await tx.$queryRaw`SELECT value FROM counters WHERE name = ${counterName} FOR UPDATE`;

  let nextVal;
  if (!existing || existing.length === 0) {
    nextVal = initialSeed + 1;
    await tx.counter.create({
      data: { name: counterName, value: nextVal },
    });
  } else {
    nextVal = Number(existing[0].value) + 1;
    await tx.counter.update({
      where: { name: counterName },
      data: { value: nextVal },
    });
  }

  return `${prefix}-${String(nextVal).padStart(padLength, '0')}`;
}
