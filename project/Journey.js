const mongoose = require('mongoose');

const journeySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  journeyId: {
    type: String,
    required: true,
    unique: true
  },
  startLocation: {
    address: String,
    coordinates: {
      lat: Number,
      lng: Number
    }
  },
  destination: {
    address: String,
    coordinates: {
      lat: Number,
      lng: Number
    }
  },
  transportMode: {
    type: String,
    enum: ['walking', 'cycling', 'bus', 'car'],
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'cancelled'],
    default: 'active'
  },
  estimatedDistance: Number, // in km
  estimatedDuration: Number, // in minutes
  actualDistance: Number, // in km
  actualDuration: Number, // in minutes
  startedAt: {
    type: Date,
    default: Date.now
  },
  completedAt: Date,
  notifications: [{
    type: {
      type: String,
      enum: ['departure', 'approach', 'arrival', 'delay']
    },
    message: String,
    time: {
      type: Date,
      default: Date.now
    },
    minutesToDestination: Number
  }],
  trackingData: [{
    timestamp: Date,
    coordinates: {
      lat: Number,
      lng: Number
    },
    speed: Number,
    distanceRemaining: Number,
    timeRemaining: Number
  }]
}, {
  timestamps: true
});

// Index for faster queries
journeySchema.index({ userId: 1, status: 1 });
journeySchema.index({ journeyId: 1 });

module.exports = mongoose.model('Journey', journeySchema);