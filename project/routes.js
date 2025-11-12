const express = require('express');
const Journey = require('../models/Journey');
const auth = require('../middleware/auth');
const { calculateDistance, getETA } = require('../utils/location');

const router = express.Router();

// Start a new journey
router.post('/start', auth, async (req, res) => {
  try {
    const { startLocation, destination, transportMode } = req.body;
    const userId = req.userId;

    // Generate unique journey ID
    const journeyId = `J${Date.now()}${Math.random().toString(36).substr(2, 9)}`;

    // Calculate initial distance and ETA
    const distance = calculateDistance(
      startLocation.coordinates,
      destination.coordinates
    );
    
    const transportConfig = {
      walking: { speed: 5 },
      cycling: { speed: 15 },
      bus: { speed: 25 },
      car: { speed: 40 }
    };

    const speed = transportConfig[transportMode]?.speed || 5;
    const duration = Math.ceil((distance / speed) * 60);

    const journey = new Journey({
      userId,
      journeyId,
      startLocation,
      destination,
      transportMode,
      estimatedDistance: distance,
      estimatedDuration: duration,
      status: 'active',
      trackingData: [{
        timestamp: new Date(),
        coordinates: startLocation.coordinates,
        speed: speed,
        distanceRemaining: distance,
        timeRemaining: duration
      }]
    });

    await journey.save();

    res.status(201).json({
      message: 'Journey started successfully',
      journey: {
        id: journey.journeyId,
        startLocation: journey.startLocation,
        destination: journey.destination,
        transportMode: journey.transportMode,
        estimatedDistance: journey.estimatedDistance,
        estimatedDuration: journey.estimatedDuration,
        startedAt: journey.startedAt
      }
    });
  } catch (error) {
    console.error('Start journey error:', error);
    res.status(500).json({ message: 'Error starting journey' });
  }
});

// Update journey location
router.post('/:journeyId/update-location', auth, async (req, res) => {
  try {
    const { journeyId } = req.params;
    const { coordinates, speed } = req.body;

    const journey = await Journey.findOne({ journeyId, userId: req.userId });
    if (!journey) {
      return res.status(404).json({ message: 'Journey not found' });
    }

    // Calculate distance remaining
    const distanceRemaining = calculateDistance(
      coordinates,
      journey.destination.coordinates
    );

    // Calculate time remaining
    const timeRemaining = Math.ceil((distanceRemaining / speed) * 60);

    // Add tracking data
    journey.trackingData.push({
      timestamp: new Date(),
      coordinates,
      speed,
      distanceRemaining,
      timeRemaining
    });

    // Check for notifications
    const notifyTimes = [15, 10, 5];
    for (let notifyTime of notifyTimes) {
      if (timeRemaining <= notifyTime && 
          !journey.notifications.some(n => n.minutesToDestination === notifyTime)) {
        
        journey.notifications.push({
          type: 'approach',
          message: `You'll reach in approximately ${timeRemaining} minutes`,
          minutesToDestination: notifyTime
        });

        // Trigger notification logic here
        console.log(`Notification: ${timeRemaining} minutes to destination`);
      }
    }

    // Check if arrived
    if (distanceRemaining < 0.2 && journey.status === 'active') {
      journey.status = 'completed';
      journey.completedAt = new Date();
      journey.actualDistance = journey.trackingData.reduce((total, point) => total + point.distanceRemaining, 0) / journey.trackingData.length;
      journey.actualDuration = Math.ceil((new Date() - journey.startedAt) / 60000);

      journey.notifications.push({
        type: 'arrival',
        message: 'You have reached your destination!'
      });
    }

    await journey.save();

    res.json({
      distanceRemaining,
      timeRemaining,
      status: journey.status,
      notifications: journey.notifications.slice(-3) // Last 3 notifications
    });
  } catch (error) {
    console.error('Update location error:', error);
    res.status(500).json({ message: 'Error updating location' });
  }
});

// Get user's active journeys
router.get('/active', auth, async (req, res) => {
  try {
    const journeys = await Journey.find({ 
      userId: req.userId, 
      status: 'active' 
    }).sort({ createdAt: -1 });

    res.json({ journeys });
  } catch (error) {
    console.error('Get active journeys error:', error);
    res.status(500).json({ message: 'Error fetching active journeys' });
  }
});

// Complete journey
router.post('/:journeyId/complete', auth, async (req, res) => {
  try {
    const { journeyId } = req.params;

    const journey = await Journey.findOne({ journeyId, userId: req.userId });
    if (!journey) {
      return res.status(404).json({ message: 'Journey not found' });
    }

    journey.status = 'completed';
    journey.completedAt = new Date();
    await journey.save();

    res.json({ message: 'Journey completed successfully' });
  } catch (error) {
    console.error('Complete journey error:', error);
    res.status(500).json({ message: 'Error completing journey' });
  }
});

module.exports = router;