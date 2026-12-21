import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // select: false => le hash n'est jamais renvoyé, sauf si on le demande explicitement (.select('+password'))
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['student', 'admin'], default: 'student' },
    field: { type: String, trim: true }, // filière (optionnel)
    // Incrémenté à chaque changement de mot de passe : les anciens jetons deviennent invalides
    tokenVersion: { type: Number, default: 0, select: false },
    favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Event' }], // bonus F14
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Sécurité supplémentaire : on retire le mot de passe de toute sérialisation JSON
userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.tokenVersion;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
