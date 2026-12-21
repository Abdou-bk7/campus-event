import mongoose from 'mongoose';

export const CATEGORIES = ['sport', 'culture', 'sciences', 'autre'];

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    description: { type: String, required: true },
    club: { type: String, required: true, trim: true },
    category: { type: String, enum: CATEGORIES, required: true },
    date: { type: Date, required: true },
    location: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 1 },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    status: { type: String, enum: ['published', 'cancelled'], default: 'published' },
    image: { type: String }, // bonus F15 : chemin de l'affiche (/uploads/xxx.jpg)
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);

// Champs calculés renvoyés au frontend
eventSchema.virtual('participantsCount').get(function () {
  return this.participants?.length ?? 0;
});
eventSchema.virtual('remainingSeats').get(function () {
  return Math.max(this.capacity - (this.participants?.length ?? 0), 0);
});

// Index pour la liste triée par date et la recherche
eventSchema.index({ date: 1 });
eventSchema.index({ category: 1, date: 1 });

export const Event = mongoose.model('Event', eventSchema);
