// ===== GLOBAL UTILITIES =====

/**
 * Facility icon mapping
 */
const facilityIcons = {
  'Benches': 'fa-solid fa-chair',
  'Playground': 'fa-solid fa-futbol',
  'Toilets': 'fa-solid fa-restroom',
  'Parking': 'fa-solid fa-square-parking',
  'Walking Path': 'fa-solid fa-person-walking'
};

/**
 * Get all parks from parks.json merged with localStorage entries
 */
async function getAllParks() {
  let jsonParks = [];
  try {
    const res = await fetch('parks.json');
    jsonParks = await res.json();
  } catch (e) {
    console.warn('Could not load parks.json:', e);
  }

  const localParks = JSON.parse(localStorage.getItem('userParks') || '[]');
  return [...jsonParks, ...localParks];
}

/**
 * Get a single park by ID
 */
async function getParkById(id) {
  const allParks = await getAllParks();
  return allParks.find(p => String(p.id) === String(id));
}

/**
 * Format area in a friendly way
 */
function formatArea(area) {
  if (area >= 10000) {
    return (area / 10000).toFixed(1) + ' hectares';
  }
  return Number(area).toLocaleString() + ' sq m';
}

/**
 * Get facility icon class
 */
function getFacilityIcon(name) {
  return facilityIcons[name] || 'fa-solid fa-leaf';
}

// ===== NAVBAR =====
document.addEventListener('DOMContentLoaded', () => {
  // Hamburger toggle with slide-in drawer
  const hamburger = document.querySelector('.hamburger');
  const navLinks = document.querySelector('.nav-links');

  // Create overlay element for mobile nav
  let navOverlay = document.querySelector('.nav-overlay');
  if (!navOverlay && hamburger) {
    navOverlay = document.createElement('div');
    navOverlay.className = 'nav-overlay';
    document.body.appendChild(navOverlay);
  }

  function openMobileNav() {
    navLinks.classList.add('open');
    hamburger.classList.add('active');
    if (navOverlay) navOverlay.classList.add('show');
    document.body.style.overflow = 'hidden';
  }

  function closeMobileNav() {
    navLinks.classList.remove('open');
    hamburger.classList.remove('active');
    if (navOverlay) navOverlay.classList.remove('show');
    document.body.style.overflow = '';
  }

  if (hamburger && navLinks) {
    hamburger.addEventListener('click', () => {
      if (navLinks.classList.contains('open')) {
        closeMobileNav();
      } else {
        openMobileNav();
      }
    });

    // Close on overlay tap
    if (navOverlay) {
      navOverlay.addEventListener('click', closeMobileNav);
    }

    // Close on nav link click
    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', closeMobileNav);
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navLinks.classList.contains('open')) {
        closeMobileNav();
      }
    });

    // Close on window resize (if user rotates device or expands window)
    window.addEventListener('resize', () => {
      if (window.innerWidth > 768 && navLinks.classList.contains('open')) {
        closeMobileNav();
      }
    });
  }

  // Navbar scroll effect
  const navbar = document.querySelector('.navbar');
  if (navbar) {
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 10);
    });
  }

  // Hero particles
  const particlesContainer = document.querySelector('.hero-particles');
  if (particlesContainer) {
    for (let i = 0; i < 25; i++) {
      const span = document.createElement('span');
      span.style.left = Math.random() * 100 + '%';
      span.style.animationDuration = (Math.random() * 8 + 6) + 's';
      span.style.animationDelay = (Math.random() * 6) + 's';
      span.style.width = span.style.height = (Math.random() * 6 + 3) + 'px';
      particlesContainer.appendChild(span);
    }
  }

  // Active nav link
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(link => {
    const href = link.getAttribute('href');
    if (href === currentPage || (currentPage === '' && href === 'index.html')) {
      link.classList.add('active');
    }
  });
});


// ===== HOME PAGE: Stats Banner =====
async function loadHomeStats() {
  const banner = document.getElementById('home-stats-banner');
  if (!banner) return;

  const parks = await getAllParks();
  const totalParks = parks.length;
  const totalArea = parks.reduce((sum, p) => sum + (p.area || 0), 0);

  const facilityCounts = {};
  parks.forEach(p => {
    (p.facilities || []).forEach(f => {
      facilityCounts[f] = (facilityCounts[f] || 0) + 1;
    });
  });
  const totalFacilities = Object.values(facilityCounts).reduce((s, v) => s + v, 0);

  document.getElementById('stat-total-parks').textContent = totalParks;
  document.getElementById('stat-total-area').textContent = formatArea(totalArea);
  document.getElementById('stat-total-facilities').textContent = totalFacilities;
}


// ===== MAP PAGE =====
let mapInstance = null;
let localMarkers = [];
let discoveredMarkers = [];
let searchCircle = null;

async function initMap() {
  const mapEl = document.getElementById('map');
  if (!mapEl) return;

  mapInstance = L.map('map').setView([22.5, 78.5], 5); // Start zoomed out to India

  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 20
  }).addTo(mapInstance);

  const greenIcon = createGreenIcon(32);

  const parks = await getAllParks();

  parks.forEach(park => {
    const popupHtml = createParkPopup(park);
    const marker = L.marker([park.lat, park.lng], { icon: greenIcon })
      .bindPopup(popupHtml, { maxWidth: 280 });
    marker._parkData = park;
    // Don't add to map initially — only show after searching
    localMarkers.push(marker);
  });

  // Park name/facility filter
  const searchInput = document.getElementById('map-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase();
      localMarkers.forEach(m => {
        const park = m._parkData;
        const match = park.name.toLowerCase().includes(query) ||
          (park.facilities || []).some(f => f.toLowerCase().includes(query));
        if (match) {
          m.addTo(mapInstance);
        } else {
          mapInstance.removeLayer(m);
        }
      });
    });
  }

  // Filter chips
  const chips = document.querySelectorAll('.filter-chip');
  let activeFilter = null;

  chips.forEach(chip => {
    chip.addEventListener('click', () => {
      const facility = chip.dataset.facility;

      if (activeFilter === facility) {
        activeFilter = null;
        chip.classList.remove('active');
        localMarkers.forEach(m => {
          let show = true;
          if (searchCircle) {
            const center = searchCircle.getLatLng();
            const dist = haversineDistance(center.lat, center.lng, m._parkData.lat, m._parkData.lng);
            if (dist > 20) show = false;
          }
          if (show) m.addTo(mapInstance);
          else mapInstance.removeLayer(m);
        });
      } else {
        activeFilter = facility;
        chips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');

        localMarkers.forEach(m => {
          const park = m._parkData;
          let show = (park.facilities || []).includes(facility);
          if (show && searchCircle) {
            const center = searchCircle.getLatLng();
            const dist = haversineDistance(center.lat, center.lng, park.lat, park.lng);
            if (dist > 20) show = false;
          }
          if (show) m.addTo(mapInstance);
          else mapInstance.removeLayer(m);
        });
      }

      // Hide discovered OSM markers when filtering by facilities (we don't have their facility data)
      if (activeFilter) {
        discoveredMarkers.forEach(m => mapInstance.removeLayer(m));
      } else {
        discoveredMarkers.forEach(m => m.addTo(mapInstance));
      }
    });
  });

  // ===== LOCATION SEARCH ENGINE =====
  initLocationSearch();
}

/**
 * Create a green marker icon of given size
 */
function createGreenIcon(size) {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="background:#2d6a4f;width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.3);border:3px solid #fff"><i class="fa-solid fa-tree" style="transform:rotate(45deg);color:#fff;font-size:${Math.round(size*0.44)}px"></i></div>`,
    iconSize: [size, size],
    iconAnchor: [size/2, size],
    popupAnchor: [0, -size]
  });
}

/**
 * Create a colored marker icon for a specific facility type
 */
function createFacilityIcon(size, bgColor, iconClass) {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="background:${bgColor};width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.3);border:3px solid #fff"><i class="${iconClass}" style="transform:rotate(45deg);color:#fff;font-size:${Math.round(size*0.44)}px"></i></div>`,
    iconSize: [size, size],
    iconAnchor: [size/2, size],
    popupAnchor: [0, -size]
  });
}

/**
 * Create a blue discovered-park marker icon (backward compat)
 */
function createDiscoveredIcon(size) {
  return createFacilityIcon(size, '#0d9488', 'fa-solid fa-leaf');
}

/**
 * Facility type configuration: colors, icons, labels
 */
const FACILITY_MARKERS = {
  park:        { color: '#2d6a4f', icon: 'fa-solid fa-tree',            label: 'Park / Garden' },
  garden:      { color: '#2d6a4f', icon: 'fa-solid fa-seedling',        label: 'Garden' },
  nature_reserve: { color: '#1b4332', icon: 'fa-solid fa-mountain-sun', label: 'Nature Reserve' },
  playground:  { color: '#7c3aed', icon: 'fa-solid fa-futbol',          label: 'Playground' },
  bench:       { color: '#0284c7', icon: 'fa-solid fa-chair',           label: 'Bench' },
  toilets:     { color: '#dc2626', icon: 'fa-solid fa-restroom',        label: 'Toilets' },
  parking:     { color: '#ea580c', icon: 'fa-solid fa-square-parking',  label: 'Parking' },
  footway:     { color: '#0d9488', icon: 'fa-solid fa-person-walking',  label: 'Walking Path' },
  recreation_ground: { color: '#16a34a', icon: 'fa-solid fa-leaf',      label: 'Recreation Ground' }
};

/**
 * Create popup HTML for a local park
 */
function createParkPopup(park) {
  return `
    <div class="popup-card">
      <img class="popup-img" src="${park.photo || 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400'}" alt="${park.name}" onerror="this.src='https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400'">
      <div class="popup-body">
        <h3>${park.name}</h3>
        <div class="popup-meta"><i class="fa-solid fa-ruler-combined"></i> ${formatArea(park.area)}</div>
        <div class="popup-facilities">
          ${(park.facilities || []).map(f => `<span>${f}</span>`).join('')}
        </div>
        <a href="#" class="popup-link" onclick="showDetail('${park.id}'); return false;">View Details <i class="fa-solid fa-arrow-right"></i></a>
      </div>
    </div>
  `;
}

/**
 * Calculate distance between two points (Haversine) in km
 */
function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng/2) * Math.sin(dLng/2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ===== LOCATION SEARCH ENGINE =====
let searchDebounceTimer = null;

function initLocationSearch() {
  const input = document.getElementById('location-search-input');
  const btn = document.getElementById('location-search-btn');
  const myLocBtn = document.getElementById('location-myloc-btn');
  const suggestions = document.getElementById('location-suggestions');
  const clearBtn = document.getElementById('search-clear-btn');

  if (!input || !btn) return;

  // Autocomplete as user types
  input.addEventListener('input', () => {
    clearTimeout(searchDebounceTimer);
    const query = input.value.trim();
    if (query.length < 3) {
      suggestions.classList.remove('show');
      return;
    }
    searchDebounceTimer = setTimeout(() => fetchSuggestions(query), 350);
  });

  // Search on Enter
  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      suggestions.classList.remove('show');
      performLocationSearch(input.value.trim());
    }
  });

  // Search button click
  btn.addEventListener('click', () => {
    suggestions.classList.remove('show');
    performLocationSearch(input.value.trim());
  });

  // My location button
  if (myLocBtn) {
    myLocBtn.addEventListener('click', () => {
      if (!navigator.geolocation) {
        alert('Geolocation is not supported by your browser.');
        return;
      }
      myLocBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          myLocBtn.innerHTML = '<i class="fa-solid fa-crosshairs"></i>';
          input.value = `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`;
          searchByCoordinates(pos.coords.latitude, pos.coords.longitude, 'Your Location');
        },
        (err) => {
          myLocBtn.innerHTML = '<i class="fa-solid fa-crosshairs"></i>';
          alert('Could not get your location. Please allow location access.');
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  }

  // Clear search
  if (clearBtn) {
    clearBtn.addEventListener('click', clearLocationSearch);
  }

  // Close suggestions on outside click
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.location-search-wrapper')) {
      suggestions.classList.remove('show');
    }
  });
}

/**
 * Fetch place suggestions from Nominatim
 */
async function fetchSuggestions(query) {
  const suggestions = document.getElementById('location-suggestions');
  suggestions.innerHTML = '<div class="suggestion-loading"><i class="fa-solid fa-spinner fa-spin"></i> Searching places…</div>';
  suggestions.classList.add('show');

  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&addressdetails=1&limit=6`;
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'en' }
    });
    const data = await res.json();

    if (data.length === 0) {
      suggestions.innerHTML = '<div class="suggestion-loading">No places found. Try a different search.</div>';
      return;
    }

    suggestions.innerHTML = data.map(place => {
      const icon = getPlaceIcon(place.type);
      const name = place.display_name.split(',')[0];
      const detail = place.display_name.split(',').slice(1, 3).join(',').trim();
      return `
        <div class="suggestion-item" data-lat="${place.lat}" data-lng="${place.lon}" data-name="${name}">
          <i class="${icon}"></i>
          <div>
            <div class="suggestion-name">${name}</div>
            <div class="suggestion-detail">${detail}</div>
          </div>
        </div>
      `;
    }).join('');

    // Click handlers for suggestions
    suggestions.querySelectorAll('.suggestion-item').forEach(item => {
      item.addEventListener('click', () => {
        const lat = parseFloat(item.dataset.lat);
        const lng = parseFloat(item.dataset.lng);
        const name = item.dataset.name;
        document.getElementById('location-search-input').value = name;
        suggestions.classList.remove('show');
        searchByCoordinates(lat, lng, name);
      });
    });
  } catch (err) {
    suggestions.innerHTML = '<div class="suggestion-loading">Network error. Please try again.</div>';
    console.error('Nominatim error:', err);
  }
}

/**
 * Get an appropriate icon for a place type
 */
function getPlaceIcon(type) {
  const icons = {
    'city': 'fa-solid fa-city',
    'town': 'fa-solid fa-city',
    'village': 'fa-solid fa-house-chimney',
    'state': 'fa-solid fa-map',
    'suburb': 'fa-solid fa-location-dot',
    'county': 'fa-solid fa-map',
    'administrative': 'fa-solid fa-building-columns',
    'hamlet': 'fa-solid fa-house'
  };
  return icons[type] || 'fa-solid fa-location-dot';
}

/**
 * Perform a location search by name
 */
async function performLocationSearch(query) {
  if (!query) return;

  const btn = document.getElementById('location-search-btn');
  btn.classList.add('loading');
  btn.innerHTML = '<i class="fa-solid fa-spinner"></i><span>Searching…</span>';

  try {
    // Geocode the place name
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`;
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'en' }
    });
    const data = await res.json();

    if (data.length === 0) {
      alert('Place not found. Try a more specific search like "Amritsar, Punjab" or "Ludhiana".');
      return;
    }

    const place = data[0];
    const lat = parseFloat(place.lat);
    const lng = parseFloat(place.lon);
    const name = place.display_name.split(',')[0];

    await searchByCoordinates(lat, lng, name);
  } catch (err) {
    alert('Search failed. Please check your internet connection.');
    console.error('Search error:', err);
  } finally {
    btn.classList.remove('loading');
    btn.innerHTML = '<i class="fa-solid fa-magnifying-glass-location"></i><span>Find Green Spaces</span>';
  }
}

/**
 * Core search: given coordinates, find nearby green spaces AND all facilities
 */
async function searchByCoordinates(lat, lng, placeName) {
  const btn = document.getElementById('location-search-btn');
  const statusBar = document.getElementById('search-status-bar');
  const statusText = document.getElementById('search-status-text');

  btn.classList.add('loading');
  btn.innerHTML = '<i class="fa-solid fa-spinner"></i><span>Finding everything…</span>';

  // Clear previous discovered markers and local markers from map
  clearDiscoveredMarkers();
  localMarkers.forEach(m => mapInstance.removeLayer(m));

  // Remove old search pin
  if (window._searchPin) mapInstance.removeLayer(window._searchPin);

  // Show status
  statusBar.style.display = 'flex';
  statusText.textContent = `Searching for green spaces & facilities near ${placeName}…`;

  // Fly to location with smooth animation
  mapInstance.flyTo([lat, lng], 14, { duration: 1.8, easeLinearity: 0.25 });

  // Add a red pin at search center
  const searchPinIcon = L.divIcon({
    className: 'custom-marker',
    html: '<div style="background:#ef4444;width:36px;height:36px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;box-shadow:0 3px 12px rgba(239,68,68,0.4);border:3px solid #fff"><i class="fa-solid fa-location-dot" style="transform:rotate(45deg);color:#fff;font-size:16px"></i></div>',
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -36]
  });
  window._searchPin = L.marker([lat, lng], { icon: searchPinIcon })
    .bindPopup(`<div style="font-family:Inter,sans-serif;padding:8px;"><strong>${placeName}</strong><br><span style="color:#6c757d;font-size:0.85rem;">Search center</span></div>`)
    .addTo(mapInstance);

  // Add search circle
  if (searchCircle) mapInstance.removeLayer(searchCircle);
  searchCircle = L.circle([lat, lng], {
    radius: 10000,
    color: '#2d6a4f',
    fillColor: '#52b788',
    fillOpacity: 0.06,
    weight: 2,
    dashArray: '8, 8'
  }).addTo(mapInstance);

  try {
    // Expanded Overpass query for ALL facility types within 10km
    const overpassQuery = `
      [out:json][timeout:45];
      (
        // Parks, Gardens, Nature Reserves
        way["leisure"="park"](around:10000,${lat},${lng});
        way["leisure"="garden"](around:10000,${lat},${lng});
        way["leisure"="nature_reserve"](around:10000,${lat},${lng});
        way["landuse"="recreation_ground"](around:10000,${lat},${lng});
        relation["leisure"="park"](around:10000,${lat},${lng});
        relation["leisure"="garden"](around:10000,${lat},${lng});
        node["leisure"="park"](around:10000,${lat},${lng});
        node["leisure"="garden"](around:10000,${lat},${lng});

        // Playgrounds
        way["leisure"="playground"](around:10000,${lat},${lng});
        node["leisure"="playground"](around:10000,${lat},${lng});

        // Benches
        node["amenity"="bench"](around:5000,${lat},${lng});

        // Toilets
        node["amenity"="toilets"](around:10000,${lat},${lng});
        way["amenity"="toilets"](around:10000,${lat},${lng});

        // Parking
        way["amenity"="parking"](around:10000,${lat},${lng});
        node["amenity"="parking"](around:10000,${lat},${lng});

        // Walking Paths / Footways
        way["highway"="footway"]["name"](around:10000,${lat},${lng});
        way["highway"="path"]["name"](around:10000,${lat},${lng});
        way["highway"="pedestrian"]["name"](around:10000,${lat},${lng});
      );
      out center body 200;
    `;

    const overpassUrl = 'https://overpass-api.de/api/interpreter';
    const res = await fetch(overpassUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: `data=${encodeURIComponent(overpassQuery)}`
    });
    const data = await res.json();

    // Also show nearby local parks
    const nearbyLocal = [];
    localMarkers.forEach(m => {
      const park = m._parkData;
      const dist = haversineDistance(lat, lng, park.lat, park.lng);
      if (dist <= 15) {
        nearbyLocal.push({ marker: m, dist });
        m.addTo(mapInstance);
      }
    });

    // Track counts per facility type
    const facilityCounts = {
      parks: 0,
      playgrounds: 0,
      benches: 0,
      toilets: 0,
      parking: 0,
      walkingPaths: 0
    };

    // Process Overpass results
    const seenKeys = new Set();
    // Add local park names to avoid duplicates
    nearbyLocal.forEach(n => seenKeys.add(n.marker._parkData.name.toLowerCase()));

    data.elements.forEach(el => {
      let elLat, elLng;
      if (el.type === 'node') {
        elLat = el.lat;
        elLng = el.lon;
      } else if (el.center) {
        elLat = el.center.lat;
        elLng = el.center.lon;
      } else {
        return;
      }

      if (!elLat || !elLng) return;

      // Determine the facility type
      const tags = el.tags || {};
      let facilityType = '';
      let facilityLabel = '';

      if (tags.leisure === 'park' || tags.leisure === 'garden' || tags.leisure === 'nature_reserve' || tags.landuse === 'recreation_ground') {
        facilityType = tags.leisure || tags.landuse;
        facilityCounts.parks++;
      } else if (tags.leisure === 'playground') {
        facilityType = 'playground';
        facilityCounts.playgrounds++;
      } else if (tags.amenity === 'bench') {
        facilityType = 'bench';
        facilityCounts.benches++;
      } else if (tags.amenity === 'toilets') {
        facilityType = 'toilets';
        facilityCounts.toilets++;
      } else if (tags.amenity === 'parking') {
        facilityType = 'parking';
        facilityCounts.parking++;
      } else if (tags.highway === 'footway' || tags.highway === 'path' || tags.highway === 'pedestrian') {
        facilityType = 'footway';
        facilityCounts.walkingPaths++;
      } else {
        facilityType = 'park';
        facilityCounts.parks++;
      }

      // Get marker config
      const markerConfig = FACILITY_MARKERS[facilityType] || FACILITY_MARKERS.park;
      facilityLabel = markerConfig.label;

      // Create a unique key to deduplicate
      const name = tags.name || '';
      const uniqueKey = name
        ? `${facilityType}-${name.toLowerCase()}`
        : `${facilityType}-${elLat.toFixed(5)}-${elLng.toFixed(5)}`;

      if (seenKeys.has(uniqueKey)) return;
      seenKeys.add(uniqueKey);

      // Skip unnamed benches that are too close to each other (cluster them)
      if (facilityType === 'bench' && !name) {
        const tooClose = discoveredMarkers.some(m => {
          if (m._facilityType !== 'bench') return false;
          const d = haversineDistance(elLat, elLng, m.getLatLng().lat, m.getLatLng().lng);
          return d < 0.05; // Within 50 meters
        });
        if (tooClose) return;
      }

      const dist = haversineDistance(lat, lng, elLat, elLng);
      const displayName = name || facilityLabel;
      const icon = createFacilityIcon(26, markerConfig.color, markerConfig.icon);

      const popupHtml = `
        <div class="discovered-popup">
          <div class="popup-body">
            <h3>${displayName}</h3>
            <span class="popup-type" style="background:${markerConfig.color}15;color:${markerConfig.color};"><i class="${markerConfig.icon}"></i> ${facilityLabel}</span>
            <div class="popup-distance">
              <i class="fa-solid fa-route"></i> ${dist.toFixed(1)} km from ${placeName}
            </div>
            ${tags.opening_hours ? `<div class="popup-distance"><i class="fa-solid fa-clock"></i> ${tags.opening_hours}</div>` : ''}
            ${tags.access ? `<div class="popup-distance"><i class="fa-solid fa-door-open"></i> Access: ${tags.access}</div>` : ''}
          </div>
        </div>
      `;

      const marker = L.marker([elLat, elLng], { icon })
        .bindPopup(popupHtml, { maxWidth: 280 });
      marker._facilityType = facilityType;
      marker.addTo(mapInstance);
      discoveredMarkers.push(marker);
    });

    // Build detailed status message
    const totalDiscovered = discoveredMarkers.length;
    const totalAll = totalDiscovered + nearbyLocal.length;
    const parts = [];
    if (facilityCounts.parks > 0) parts.push(`${facilityCounts.parks} parks`);
    if (facilityCounts.playgrounds > 0) parts.push(`${facilityCounts.playgrounds} playgrounds`);
    if (facilityCounts.benches > 0) parts.push(`${facilityCounts.benches} benches`);
    if (facilityCounts.toilets > 0) parts.push(`${facilityCounts.toilets} toilets`);
    if (facilityCounts.parking > 0) parts.push(`${facilityCounts.parking} parking areas`);
    if (facilityCounts.walkingPaths > 0) parts.push(`${facilityCounts.walkingPaths} walking paths`);

    const breakdown = parts.length > 0 ? ` (${parts.join(', ')})` : '';
    statusText.textContent = `Found ${totalAll} results near ${placeName}${breakdown}${nearbyLocal.length > 0 ? ` + ${nearbyLocal.length} from our database` : ''}`;

    // Fit bounds to show all results with smooth animation
    const allVisibleMarkers = [...discoveredMarkers, ...nearbyLocal.map(n => n.marker)];
    if (allVisibleMarkers.length > 0) {
      const group = L.featureGroup(allVisibleMarkers);
      setTimeout(() => {
        mapInstance.flyToBounds(group.getBounds().pad(0.15), { duration: 1.2, maxZoom: 15 });
      }, 2000);
    }

  } catch (err) {
    console.error('Overpass API error:', err);
    statusText.textContent = `Showing local parks near ${placeName}. (Could not fetch additional data — try again later)`;

    // Still show nearby local parks
    localMarkers.forEach(m => {
      const park = m._parkData;
      const dist = haversineDistance(lat, lng, park.lat, park.lng);
      if (dist <= 20) m.addTo(mapInstance);
    });
  } finally {
    btn.classList.remove('loading');
    btn.innerHTML = '<i class="fa-solid fa-magnifying-glass-location"></i><span>Find Green Spaces</span>';
  }
}

/**
 * Clear discovered markers and reset search state
 */
function clearDiscoveredMarkers() {
  discoveredMarkers.forEach(m => mapInstance.removeLayer(m));
  discoveredMarkers = [];
}

/**
 * Clear entire search and restore default view
 */
function clearLocationSearch() {
  clearDiscoveredMarkers();
  if (searchCircle) {
    mapInstance.removeLayer(searchCircle);
    searchCircle = null;
  }
  if (window._searchPin) {
    mapInstance.removeLayer(window._searchPin);
    window._searchPin = null;
  }

  document.getElementById('search-status-bar').style.display = 'none';
  document.getElementById('location-search-input').value = '';

  // Remove all local markers from map (keep map clean)
  localMarkers.forEach(m => mapInstance.removeLayer(m));

  // Fly back to India overview
  mapInstance.flyTo([22.5, 78.5], 5, { duration: 1.5 });
}


// ===== ADD GREEN SPACE PAGE =====
function initAddForm() {
  const form = document.getElementById('add-park-form');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const name = document.getElementById('park-name').value.trim();
    const lat = parseFloat(document.getElementById('park-lat').value);
    const lng = parseFloat(document.getElementById('park-lng').value);
    const area = parseFloat(document.getElementById('park-area').value);
    const description = document.getElementById('park-description').value.trim();
    const photo = document.getElementById('park-photo').value.trim() || 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800';

    const facilities = [];
    document.querySelectorAll('input[name="facilities"]:checked').forEach(cb => {
      facilities.push(cb.value);
    });

    const newPark = {
      id: 'user-' + Date.now(),
      name,
      lat,
      lng,
      area,
      facilities,
      description,
      photo
    };

    // Save to localStorage
    const userParks = JSON.parse(localStorage.getItem('userParks') || '[]');
    userParks.push(newPark);
    localStorage.setItem('userParks', JSON.stringify(userParks));

    // Show success message
    const successMsg = document.getElementById('success-msg');
    if (successMsg) {
      successMsg.classList.add('show');
      setTimeout(() => successMsg.classList.remove('show'), 5000);
    }

    // Show preview card
    showPreviewCard(newPark);

    // Reset form
    form.reset();

    // Scroll to preview
    document.getElementById('preview-section')?.scrollIntoView({ behavior: 'smooth' });
  });
}

function showPreviewCard(park) {
  const section = document.getElementById('preview-section');
  if (!section) return;

  section.innerHTML = `
    <div class="preview-card">
      <div class="card-image">
        <img src="${park.photo}" alt="${park.name}" onerror="this.src='https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800'">
      </div>
      <div class="card-body">
        <h3>${park.name}</h3>
        <div class="meta">
          <span><i class="fa-solid fa-location-dot"></i> ${park.lat.toFixed(4)}, ${park.lng.toFixed(4)}</span>
          <span><i class="fa-solid fa-ruler-combined"></i> ${formatArea(park.area)}</span>
        </div>
        <p>${park.description || 'No description provided.'}</p>
        <div class="facility-tags">
          ${(park.facilities || []).map(f => `
            <span class="facility-tag">
              <i class="${getFacilityIcon(f)}"></i> ${f}
            </span>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}


// ===== DETAIL PAGE =====
async function initDetailPage(parkId) {
  const container = document.getElementById('detail-container');
  if (!container) return;

  if (!parkId) {
    container.innerHTML = '<div class="empty-state"><i class="fa-solid fa-circle-exclamation"></i><h3>No park selected</h3><p>Go back to the map to select a park.</p></div>';
    return;
  }

  const park = await getParkById(parkId);

  if (!park) {
    container.innerHTML = '<div class="empty-state"><i class="fa-solid fa-circle-exclamation"></i><h3>Park not found</h3><p>The requested park could not be found.</p></div>';
    return;
  }

  // Update page title
  document.title = `${park.name} — Local Green Space Mapper`;

  const rating = getRating(parkId);
  const comments = getComments(parkId);

  container.innerHTML = `
    <a href="#" class="back-link" onclick="showSection('map'); return false;"><i class="fa-solid fa-arrow-left"></i> Back to Map</a>

    <div class="detail-hero">
      <img src="${park.photo || 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800'}" alt="${park.name}" onerror="this.src='https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800'">
      <div class="overlay">
        <h1>${park.name}</h1>
        <div class="location"><i class="fa-solid fa-location-dot"></i> ${park.lat.toFixed(4)}°N, ${park.lng.toFixed(4)}°E</div>
      </div>
    </div>

    <div class="detail-grid">
      <div class="detail-info">
        <div class="info-chips">
          <div class="info-chip"><i class="fa-solid fa-ruler-combined"></i> ${formatArea(park.area)}</div>
          <div class="info-chip"><i class="fa-solid fa-location-dot"></i> ${park.lat.toFixed(4)}, ${park.lng.toFixed(4)}</div>
        </div>
        <h2>About this Green Space</h2>
        <p>${park.description || 'No description available.'}</p>

        <h2>Facilities</h2>
        <ul class="facilities-list">
          ${(park.facilities || []).map(f => `
            <li><i class="${getFacilityIcon(f)}"></i> ${f}</li>
          `).join('')}
        </ul>
      </div>

      <div class="detail-sidebar">
        <div class="sidebar-card">
          <h3><i class="fa-solid fa-map"></i> Location</h3>
          <div id="detail-map"></div>
        </div>

        <div class="sidebar-card">
          <h3><i class="fa-solid fa-star"></i> Rate this Park</h3>
          <div class="star-rating" id="star-rating">
            ${[1,2,3,4,5].map(i => `
              <i class="fa-solid fa-star ${i <= rating ? 'active' : ''}" data-value="${i}"></i>
            `).join('')}
          </div>
          <div class="rating-text" id="rating-text">
            ${rating > 0 ? `You rated this ${rating}/5 stars` : 'Click to rate'}
          </div>
        </div>

        <div class="sidebar-card">
          <h3><i class="fa-solid fa-comment"></i> Reviews</h3>
          <div class="comment-input">
            <input type="text" id="comment-input" placeholder="Write a review…">
            <button id="comment-btn">Post</button>
          </div>
          <div class="comments-list" id="comments-list">
            ${comments.map(c => `
              <div class="comment-item">
                <div class="comment-text">${c.text}</div>
                <div class="comment-date">${c.date}</div>
              </div>
            `).join('')}
            ${comments.length === 0 ? '<p style="font-size:0.85rem;color:var(--gray-400)">No reviews yet. Be the first!</p>' : ''}
          </div>
        </div>
      </div>
    </div>
  `;

  // Init mini map
  setTimeout(() => {
    const miniMap = L.map('detail-map', { scrollWheelZoom: false, dragging: false, zoomControl: false }).setView([park.lat, park.lng], 14);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OSM &copy; CARTO',
      subdomains: 'abcd'
    }).addTo(miniMap);

    const greenIcon = L.divIcon({
      className: 'custom-marker',
      html: '<div style="background:#2d6a4f;width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.3);border:2px solid #fff"><i class="fa-solid fa-tree" style="transform:rotate(45deg);color:#fff;font-size:12px"></i></div>',
      iconSize: [28, 28],
      iconAnchor: [14, 28]
    });

    L.marker([park.lat, park.lng], { icon: greenIcon }).addTo(miniMap);
  }, 100);

  // Star rating interactions
  const starContainer = document.getElementById('star-rating');
  if (starContainer) {
    starContainer.querySelectorAll('i').forEach(star => {
      star.addEventListener('click', () => {
        const val = parseInt(star.dataset.value);
        setRating(parkId, val);
        starContainer.querySelectorAll('i').forEach((s, idx) => {
          s.classList.toggle('active', idx < val);
        });
        document.getElementById('rating-text').textContent = `You rated this ${val}/5 stars`;
      });
    });
  }

  // Comment functionality
  const commentBtn = document.getElementById('comment-btn');
  const commentInput = document.getElementById('comment-input');
  if (commentBtn && commentInput) {
    commentBtn.addEventListener('click', () => {
      const text = commentInput.value.trim();
      if (!text) return;

      addComment(parkId, text);
      commentInput.value = '';

      const list = document.getElementById('comments-list');
      const emptyMsg = list.querySelector('p');
      if (emptyMsg) emptyMsg.remove();

      const div = document.createElement('div');
      div.className = 'comment-item';
      div.innerHTML = `
        <div class="comment-text">${text}</div>
        <div class="comment-date">Just now</div>
      `;
      list.prepend(div);
    });

    commentInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') commentBtn.click();
    });
  }
}

// Rating helpers
function getRating(parkId) {
  const ratings = JSON.parse(localStorage.getItem('parkRatings') || '{}');
  return ratings[parkId] || 0;
}

function setRating(parkId, value) {
  const ratings = JSON.parse(localStorage.getItem('parkRatings') || '{}');
  ratings[parkId] = value;
  localStorage.setItem('parkRatings', JSON.stringify(ratings));
}

// Comment helpers
function getComments(parkId) {
  const comments = JSON.parse(localStorage.getItem('parkComments') || '{}');
  return comments[parkId] || [];
}

function addComment(parkId, text) {
  const comments = JSON.parse(localStorage.getItem('parkComments') || '{}');
  if (!comments[parkId]) comments[parkId] = [];
  comments[parkId].unshift({
    text,
    date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  });
  localStorage.setItem('parkComments', JSON.stringify(comments));
}


// ===== STATS PAGE =====
async function initStatsPage() {
  const statsSection = document.getElementById('stats-section');
  if (!statsSection) return;

  const parks = await getAllParks();

  // Summary calculations
  const totalParks = parks.length;
  const totalArea = parks.reduce((sum, p) => sum + (p.area || 0), 0);

  const facilityCounts = {};
  parks.forEach(p => {
    (p.facilities || []).forEach(f => {
      facilityCounts[f] = (facilityCounts[f] || 0) + 1;
    });
  });

  const sortedFacilities = Object.entries(facilityCounts).sort((a, b) => b[1] - a[1]);
  const mostCommon = sortedFacilities.length > 0 ? sortedFacilities[0][0] : 'N/A';

  // Update summary cards
  document.getElementById('stats-total-parks').textContent = totalParks;
  document.getElementById('stats-total-area').textContent = formatArea(totalArea);
  document.getElementById('stats-most-common').textContent = mostCommon;

  // Chart.js bar chart
  const ctx = document.getElementById('facilityChart');
  if (ctx && typeof Chart !== 'undefined') {
    new Chart(ctx, {
      type: 'bar',
      data: {
        labels: sortedFacilities.map(([name]) => name),
        datasets: [{
          label: 'Number of Parks',
          data: sortedFacilities.map(([, count]) => count),
          backgroundColor: [
            'rgba(45, 106, 79, 0.85)',
            'rgba(64, 145, 108, 0.85)',
            'rgba(82, 183, 136, 0.85)',
            'rgba(116, 198, 157, 0.85)',
            'rgba(149, 213, 178, 0.85)'
          ],
          borderColor: [
            '#2d6a4f',
            '#40916c',
            '#52b788',
            '#74c69d',
            '#95d5b2'
          ],
          borderWidth: 2,
          borderRadius: 8,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#212529',
            titleFont: { family: 'Inter', weight: 600 },
            bodyFont: { family: 'Inter' },
            cornerRadius: 8,
            padding: 12
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1,
              font: { family: 'Inter', size: 12 },
              color: '#6c757d'
            },
            grid: { color: 'rgba(0,0,0,0.04)' }
          },
          x: {
            ticks: {
              font: { family: 'Inter', size: 12, weight: 500 },
              color: '#343a40'
            },
            grid: { display: false }
          }
        }
      }
    });
  }

  // Load parks table
  loadParksTable();
}


// ===== SPA NAVIGATION =====
let mapInitialized = false;
let statsInitialized = false;

function showSection(name) {
  // Hide all sections
  document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));

  // Show target section
  const target = document.getElementById('section-' + name);
  if (target) target.classList.add('active');

  // Update nav active state
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
  const navLink = document.querySelector(`.nav-links a[data-section="${name}"]`);
  if (navLink) navLink.classList.add('active');

  // Close mobile nav if open
  const navLinks = document.querySelector('.nav-links');
  const hamburger = document.querySelector('.hamburger');
  const navOverlay = document.querySelector('.nav-overlay');
  if (navLinks) navLinks.classList.remove('open');
  if (hamburger) hamburger.classList.remove('active');
  if (navOverlay) navOverlay.classList.remove('show');
  document.body.style.overflow = '';

  // Lazy-init map on first visit
  if (name === 'map' && !mapInitialized) {
    mapInitialized = true;
    setTimeout(() => initMap(), 100);
  } else if (name === 'map' && mapInstance) {
    setTimeout(() => mapInstance.invalidateSize(), 200);
  }

  // Lazy-init stats on first visit
  if (name === 'stats' && !statsInitialized) {
    statsInitialized = true;
    setTimeout(() => initStatsPage(), 100);
  }

  // Scroll to top
  window.scrollTo({ top: 0, behavior: 'smooth' });

  // Update URL hash
  history.pushState(null, '', '#' + name);
}

function showDetail(parkId) {
  showSection('detail');
  initDetailPage(parkId);
}


// ===== FEATURED PARKS (Home Page) =====
async function loadFeaturedParks() {
  const grid = document.getElementById('featured-parks-grid');
  if (!grid) return;

  const parks = await getAllParks();
  const featured = parks.slice(0, 6); // Show first 6 parks

  grid.innerHTML = featured.map(park => `
    <div class="featured-park-card" onclick="showDetail('${park.id}')">
      <div class="card-image">
        <img src="${park.photo || 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800'}" 
             alt="${park.name}" 
             loading="lazy"
             onerror="this.src='https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800'">
        <div class="card-badge">
          <i class="fa-solid fa-ruler-combined"></i> ${formatArea(park.area)}
        </div>
      </div>
      <div class="card-body">
        <h3>${park.name}</h3>
        <div class="card-meta">
          <span><i class="fa-solid fa-location-dot"></i>${park.lat.toFixed(2)}°N, ${park.lng.toFixed(2)}°E</span>
          <span><i class="fa-solid fa-leaf"></i>${(park.facilities || []).length} facilities</span>
        </div>
        <div class="card-desc">${park.description || 'A beautiful green space waiting to be explored.'}</div>
        <div class="card-facilities">
          ${(park.facilities || []).map(f => `<span>${f}</span>`).join('')}
        </div>
        <div class="card-action">
          View Details <i class="fa-solid fa-arrow-right"></i>
        </div>
      </div>
    </div>
  `).join('');
}


// ===== PARKS TABLE (Stats Page) =====
async function loadParksTable() {
  const tbody = document.getElementById('parks-table-body');
  if (!tbody) return;

  const parks = await getAllParks();

  tbody.innerHTML = parks.map(park => `
    <tr>
      <td style="font-weight:600;color:var(--gray-800);">${park.name}</td>
      <td>${formatArea(park.area)}</td>
      <td>
        <div class="table-facilities">
          ${(park.facilities || []).map(f => `<span class="table-facility-badge">${f}</span>`).join('')}
        </div>
      </td>
      <td>
        <button class="table-view-btn" onclick="showDetail('${park.id}')">
          <i class="fa-solid fa-eye"></i> View
        </button>
      </td>
    </tr>
  `).join('');
}


// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', () => {
  loadHomeStats();
  loadFeaturedParks();
  initAddForm();

  // Handle hash-based routing
  const hash = window.location.hash.replace('#', '') || 'home';
  if (['home', 'map', 'add', 'stats'].includes(hash)) {
    showSection(hash);
  } else {
    showSection('home');
  }

  // Handle browser back/forward
  window.addEventListener('popstate', () => {
    const h = window.location.hash.replace('#', '') || 'home';
    showSection(h);
  });
});

