import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 1000 },
});

const Counter = mongoose.model('Counter', counterSchema);

/**
 * Atomically generates the next sequential key, e.g. INC-1001, INC-1002.
 */
export async function getNextIncidentKey() {
  const updated = await Counter.findByIdAndUpdate(
    'incidentKey',
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  const displayNumber = updated.seq >= 1000 ? updated.seq : 1000 + updated.seq;
  return `INC-${displayNumber}`;
}

export async function resetIncidentCounter(startAt = 0) {
  await Counter.findByIdAndUpdate(
    'incidentKey',
    { $set: { seq: startAt } },
    { upsert: true }
  );
}
