const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// In-memory storage (use database in production)
let journeys = [];
let feedback = [];

// Utility function to calculate distance (Haversine formula)
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

// Mock geocoding function
async function geocodeAddress(address) {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Mock locations for common Indian places
    const mockLocations = {
        'connaught place': { lat: 28.6328, lng: 77.2197, name: 'Connaught Place, New Delhi' },
        'india gate': { lat: 28.6129, lng: 77.2295, name: 'India Gate, New Delhi' },
        'red fort': { lat: 28.6562, lng: 77.2410, name: 'Red Fort, Delhi' },
        'mumbai central': { lat: 19.0822, lng: 72.8186, name: 'Mumbai Central Station' },
        'gateway of india': { lat: 18.9220, lng: 72.8347, name: 'Gateway of India, Mumbai' },
        'bangalore': { lat: 12.9716, lng: 77.5946, name: 'Bangalore, Karnataka' },
        'chennai': { lat: 13.0827, lng: 80.2707, name: 'Chennai Central' },
        'kolkata': { lat: 22.5726, lng: 88.3639, name: 'Kolkata, West Bengal' },
        'pune': { lat: 18.5204, lng: 73.8567, name: 'Pune, Maharashtra' },
        'hyderabad': { lat: 17.3850, lng: 78.4867, name: 'Hyderabad, Telangana' }
    };
    
    // Search for matching location
    const searchKey = address.toLowerCase();
    for (let key in mockLocations) {
        if (searchKey.includes(key)) {
            return mockLocations[key];
        }
    }
    
    // Generate random coordinates around Delhi for demo
    return {
        lat: 28.6139 + (Math.random() - 0.5) * 0.1,
        lng: 77.2090 + (Math.random() - 0.5) * 0.1,
        name: address
    };
}

// Reverse geocoding function
async function reverseGeocode(lat, lng) {
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const areas = ['Central Delhi', 'South Delhi', 'North Delhi', 'East Delhi', 'West Delhi'];
    const landmarks = ['Near Metro Station', 'Near Bus Stop', 'Market Area', 'Residential Area'];
    
    return `${areas[Math.floor(Math.random() * areas.length)]}, ${landmarks[Math.floor(Math.random() * landmarks.length)]}`;
}

// === API ROUTES ===

// Health check
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        timestamp: new Date(),
        message: 'SmartTravel Backend is running!' 
    });
});

// Get current location name (reverse geocoding)
app.post('/api/location/reverse', async (req, res) => {
    try {
        const { lat, lng } = req.body;
        
        if (!lat || !lng) {
            return res.status(400).json({ error: 'Latitude and longitude required' });
        }
        
        console.log(`Reverse geocoding for: ${lat}, ${lng}`);
        const address = await reverseGeocode(lat, lng);
        
        res.json({ 
            success: true,
            address, 
            coordinates: { lat, lng }
        });
    } catch (error) {
        console.error('Reverse geocoding error:', error);
        res.status(500).json({ error: 'Failed to get location name' });
    }
});

// Geocode destination address
app.post('/api/location/geocode', async (req, res) => {
    try {
        const { address } = req.body;
        
        if (!address) {
            return res.status(400).json({ error: 'Address required' });
        }
        
        console.log(`Geocoding address: ${address}`);
        const location = await geocodeAddress(address);
        
        res.json({
            success: true,
            location
        });
    } catch (error) {
        console.error('Geocoding error:', error);
        res.status(500).json({ error: 'Failed to geocode address' });
    }
});

// Start journey
app.post('/api/journey/start', async (req, res) => {
    try {
        const { startLocation, destination, transportMode } = req.body;
        
        if (!startLocation || !destination || !transportMode) {
            return res.status(400).json({ 
                error: 'Start location, destination, and transport mode required' 
            });
        }
        
        const journey = {
            id: Date.now().toString(),
            startLocation,
            destination,
            transportMode,
            startTime: new Date(),
            status: 'active',
            notifications: []
        };
        
        journeys.push(journey);
        console.log(`Journey started: ${journey.id}`);
        
        res.json({ 
            success: true, 
            journeyId: journey.id,
            message: 'Journey started successfully!'
        });
    } catch (error) {
        console.error('Start journey error:', error);
        res.status(500).json({ error: 'Failed to start journey' });
    }
});

// Update journey location and get notifications
app.post('/api/journey/update', async (req, res) => {
    try {
        const { journeyId, currentLocation, speed } = req.body;
        
        const journey = journeys.find(j => j.id === journeyId);
        if (!journey) {
            return res.status(404).json({ error: 'Journey not found' });
        }
        
        // Calculate remaining distance
        const distance = calculateDistance(
            currentLocation.lat, 
            currentLocation.lng,
            journey.destination.lat,
            journey.destination.lng
        );
        
        // Transport speeds (km/h)
        const speeds = { 
            walking: 5, 
            cycling: 15, 
            bus: 25, 
            car: 40 
        };
        
        const estimatedSpeed = speeds[journey.transportMode] || 25;
        const timeRemaining = Math.ceil((distance / estimatedSpeed) * 60); // minutes
        
        // Notification thresholds based on transport mode
        const notificationTimes = { 
            walking: [10, 5], 
            cycling: [15, 10], 
            bus: [12, 8], 
            car: [15, 10] 
        };
        
        const shouldNotify = notificationTimes[journey.transportMode] || [10, 5];
        let newNotifications = [];
        
        // Check for approach notifications
        for (let notifyTime of shouldNotify) {
            if (timeRemaining <= notifyTime && 
                !journey.notifications.includes(notifyTime) &&
                timeRemaining > (notifyTime - 2)) {
                
                journey.notifications.push(notifyTime);
                newNotifications.push({
                    type: 'approaching',
                    title: '🔔 Almost There!',
                    message: `You'll reach your destination in ${timeRemaining} minutes`,
                    timeRemaining: timeRemaining
                });
                
                console.log(`Notification sent for journey ${journeyId}: ${timeRemaining} min remaining`);
            }
        }
        
        // Check if arrived (within 200m)
        if (distance < 0.2 && !journey.notifications.includes('arrived')) {
            journey.notifications.push('arrived');
            newNotifications.push({
                type: 'arrived',
                title: '🏁 Journey Complete!',
                message: 'You have reached your destination!',
                timeRemaining: 0
            });
            journey.status = 'completed';
            console.log(`Journey completed: ${journeyId}`);
        }
        
        res.json({
            success: true,
            distance: parseFloat(distance.toFixed(2)),
            timeRemaining,
            speed: speed || estimatedSpeed,
            notifications: newNotifications,
            status: journey.status
        });
        
    } catch (error) {
        console.error('Update journey error:', error);
        res.status(500).json({ error: 'Failed to update journey' });
    }
});

// Stop journey
app.post('/api/journey/stop', async (req, res) => {
    try {
        const { journeyId } = req.body;
        
        const journey = journeys.find(j => j.id === journeyId);
        if (journey) {
            journey.status = 'stopped';
            journey.endTime = new Date();
            console.log(`Journey stopped: ${journeyId}`);
        }
        
        res.json({ 
            success: true,
            message: 'Journey stopped successfully!'
        });
    } catch (error) {
        console.error('Stop journey error:', error);
        res.status(500).json({ error: 'Failed to stop journey' });
    }
});

// Submit feedback
app.post('/api/feedback', async (req, res) => {
    try {
        const { rating, comment } = req.body;
        
        if (!rating) {
            return res.status(400).json({ error: 'Rating required' });
        }
        
        const feedbackEntry = {
            id: Date.now().toString(),
            rating: parseInt(rating),
            comment: comment || '',
            timestamp: new Date()
        };
        
        feedback.push(feedbackEntry);
        console.log(`New feedback received: ${rating} stars`);
        
        res.json({ 
            success: true, 
            message: 'Thank you for your feedback!' 
        });
    } catch (error) {
        console.error('Feedback error:', error);
        res.status(500).json({ error: 'Failed to submit feedback' });
    }
});

// Get app statistics
app.get('/api/stats', (req, res) => {
    const activeJourneys = journeys.filter(j => j.status === 'active').length;
    const completedJourneys = journeys.filter(j => j.status === 'completed').length;
    const avgRating = feedback.length > 0 
        ? (feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length).toFixed(1)
        : 0;
    
    res.json({
        success: true,
        stats: {
            activeJourneys,
            completedJourneys,
            totalJourneys: journeys.length,
            totalFeedback: feedback.length,
            averageRating: parseFloat(avgRating)
        }
    });
});

// Serve the main HTML file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Handle 404 for API routes
app.use('/api/*', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
});

// Start server
app.listen(PORT, () => {
    console.log('🚀 ================================');
    console.log('🚌 SmartTravel Backend Started!');
    console.log('🚀 ================================');
    console.log(`📡 Server running on: http://localhost:${PORT}`);
    console.log(`🌐 Open in browser: http://localhost:${PORT}`);
    console.log(`🔧 API Health check: http://localhost:${PORT}/api/health`);
    console.log('🚀 ================================');
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down SmartTravel server...');
    process.exit(0);
});

module.exports = app;