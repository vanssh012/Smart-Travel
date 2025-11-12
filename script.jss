let map;
let currentLocationMarker;
let destinationMarker;
let userLocation = null;
let destinationLocation = null;
let isTracking = false;
let trackingInterval;

// Initialize the app
document.addEventListener('DOMContentLoaded', function() {
    initializeMap();
    requestNotificationPermission();
});

// Request notification permission
function requestNotificationPermission() {
    if ('Notification' in window && 'serviceWorker' in navigator) {
        Notification.requestPermission();
    }
}

// Initialize Google Maps
function initializeMap() {
    const defaultLocation = { lat: 28.6139, lng: 77.2090 }; // Delhi
    
    map = new google.maps.Map(document.getElementById('map-container'), {
        zoom: 13,
        center: defaultLocation,
        styles: [
            {
                featureType: 'all',
                stylers: [{ saturation: -20 }]
            }
        ]
    });
}

// Get current location
function getCurrentLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            function(position) {
                userLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };
                
                // Update the input field
                document.getElementById('current-location').value = 
                    `${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}`;
                
                // Add marker on map
                if (currentLocationMarker) {
                    currentLocationMarker.setMap(null);
                }
                
                currentLocationMarker = new google.maps.Marker({
                    position: userLocation,
                    map: map,
                    title: 'Your Location',
                    icon: 'https://maps.google.com/mapfiles/ms/icons/blue-dot.png'
                });
                
                map.setCenter(userLocation);
            },
            function(error) {
                alert('Error getting location: ' + error.message);
            }
        );
    } else {
        alert('Geolocation is not supported by this browser.');
    }
}

// Start journey tracking
function startJourney() {
    const destinationInput = document.getElementById('destination').value;
    
    if (!userLocation) {
        alert('Please detect your current location first!');
        return;
    }
    
    if (!destinationInput) {
        alert('Please enter a destination!');
        return;
    }
    
    // Geocode the destination
    const geocoder = new google.maps.Geocoder();
    geocoder.geocode({ address: destinationInput }, function(results, status) {
        if (status === 'OK') {
            destinationLocation = {
                lat: results[0].geometry.location.lat(),
                lng: results[0].geometry.location.lng()
            };
            
            // Add destination marker
            if (destinationMarker) {
                destinationMarker.setMap(null);
            }
            
            destinationMarker = new google.maps.Marker({
                position: destinationLocation,
                map: map,
                title: 'Destination',
                icon: 'https://maps.google.com/mapfiles/ms/icons/red-dot.png'
            });
            
            // Show both markers on map
            const bounds = new google.maps.LatLngBounds();
            bounds.extend(userLocation);
            bounds.extend(destinationLocation);
            map.fitBounds(bounds);
            
            // Start tracking
            isTracking = true;
            document.querySelector('.journey-setup').style.display = 'none';
            document.getElementById('status-panel').style.display = 'block';
            
            // Update status every 5 seconds
            trackingInterval = setInterval(updateJourneyStatus, 5000);
            updateJourneyStatus(); // Initial update
            
        } else {
            alert('Could not find destination: ' + status);
        }
    });
}

// Update journey status
function updateJourneyStatus() {
    if (!isTracking) return;
    
    // Get current location again
    navigator.geolocation.getCurrentPosition(function(position) {
        const currentPos = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
        };
        
        // Update current location marker
        if (currentLocationMarker) {
            currentLocationMarker.setPosition(currentPos);
        }
        
        // Calculate distance to destination
        const distance = calculateDistance(currentPos, destinationLocation);
        const estimatedTime = calculateEstimatedTime(distance);
        
        // Update UI
        document.getElementById('distance').textContent = distance.toFixed(2) + ' km';
        document.getElementById('eta').textContent = estimatedTime + ' mins';
        
        // Check if we should send notification (10 minutes before arrival)
        if (estimatedTime <= 10 && estimatedTime > 9) {
            sendNotification('Almost there!', 'You will reach your destination in about 10 minutes.');
            document.getElementById('status-text').textContent = 'Notification sent!';
        } else if (estimatedTime <= 1) {
            sendNotification('Arrived!', 'You have reached your destination!');
            stopJourney();
        } else {
            document.getElementById('status-text').textContent = 'Tracking your journey...';
        }
    });
}

// Calculate distance between two points (Haversine formula)
function calculateDistance(pos1, pos2) {
    const R = 6371; // Earth's radius in km
    const dLat = toRadians(pos2.lat - pos1.lat);
    const dLng = toRadians(pos2.lng - pos1.lng);
    
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(toRadians(pos1.lat)) * Math.cos(toRadians(pos2.lat)) *
              Math.sin(dLng/2) * Math.sin(dLng/2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

// Convert degrees to radians
function toRadians(degrees) {
    return degrees * (Math.PI / 180);
}

// Estimate time based on distance (assuming average speed)
function calculateEstimatedTime(distance) {
    const averageSpeed = 30; // km/h (adjust based on transport mode)
    return Math.ceil((distance / averageSpeed) * 60); // minutes
}

// Send notification
function sendNotification(title, body) {
    if (Notification.permission === 'granted') {
        const notification = new Notification(title, {
            body: body,
            icon: 'https://cdn-icons-png.flaticon.com/512/684/684908.png'
        });
        
        // Auto close notification after 5 seconds
        setTimeout(() => notification.close(), 5000);
    }
}

// Stop journey tracking
function stopJourney() {
    isTracking = false;
    if (trackingInterval) {
        clearInterval(trackingInterval);
    }
    
    document.querySelector('.journey-setup').style.display = 'block';
    document.getElementById('status-panel').style.display = 'none';
    
    // Reset form
    document.getElementById('destination').value = '';
    document.getElementById('current-location').value = '';
}