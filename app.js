// ====================================================================
// 1. ARCHITECTURE & UTILITIES (Caching, API Simulation)
// ====================================================================

const CACHE_KEY = 'mgnrega_data_cache';
// Cache expiry time (4 hours in milliseconds)
const CACHE_EXPIRY_MS = 4 * 60 * 60 * 1000;
const STATE_NAME = 'Uttar Pradesh';

// Simulated API Data Structure (Mock for Uttar Pradesh Districts)
const MOCK_API_DATA = {
    'Agra': {
        current: { jobsTarget: 15000, jobsAchieved: 12500, delayDays: 8, womenParticipation: 45, fundsUtilized: 85 },
        historical: [11000, 10500, 11500, 13000, 12000, 12500]
    },
    'Varanasi': {
        current: { jobsTarget: 12000, jobsAchieved: 11800, delayDays: 5, womenParticipation: 52, fundsUtilized: 95 },
        historical: [10000, 9500, 10800, 11500, 11000, 11800]
    },
    'Lucknow': {
        current: { jobsTarget: 18000, jobsAchieved: 15500, delayDays: 15, womenParticipation: 38, fundsUtilized: 70 },
        historical: [14000, 15000, 13500, 16000, 14500, 15500]
    },
    'Gorakhpur': {
        current: { jobsTarget: 14000, jobsAchieved: 13800, delayDays: 6, womenParticipation: 41, fundsUtilized: 90 },
        historical: [13000, 12500, 11900, 13500, 13200, 13800]
    },
    'Prayagraj': {
        current: { jobsTarget: 16000, jobsAchieved: 10000, delayDays: 20, womenParticipation: 30, fundsUtilized: 60 },
        historical: [12000, 11000, 9500, 10500, 9800, 10000]
    }
};
const DISTRICT_LIST = Object.keys(MOCK_API_DATA).sort();

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/** Retrieves data from localStorage if it's not expired. */
function getCachedData(district) {
    try {
        const dataString = localStorage.getItem(CACHE_KEY);
        if (!dataString) return null;
        const cache = JSON.parse(dataString);
        const districtCache = cache.districts[district];
        if (!districtCache) return null;
        const now = Date.now();
        if (now - districtCache.timestamp < CACHE_EXPIRY_MS) {
            return districtCache.data;
        } else {
            return null;
        }
    } catch (e) {
        console.error("Error reading cache:", e);
        return null;
    }
}

/** Stores data and a timestamp into localStorage. */
function setCachedData(district, data) {
    try {
        let dataString = localStorage.getItem(CACHE_KEY);
        let cache = dataString ? JSON.parse(dataString) : { districts: {} };
        cache.districts[district] = { timestamp: Date.now(), data: data };
        localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (e) {
        console.error("Error writing cache:", e);
    }
}

/**
 * Simulates fetching data from the external API with caching logic.
 */
async function fetchData(district) {
    document.getElementById('loading-spinner').classList.remove('hidden');
    document.getElementById('dashboard-content').classList.add('hidden');
    document.getElementById('error-message').classList.add('hidden');

    const cachedData = getCachedData(district);
    if (cachedData) {
        await sleep(500); // Small delay to show cache hit
        return cachedData;
    }

    await sleep(1500); // Simulate network latency

    if (MOCK_API_DATA[district]) {
        const data = MOCK_API_DATA[district];
        setCachedData(district, data);
        return data;
    } else {
        throw new Error(`Data not available for ${district}.`);
    }
}

// ====================================================================
// 2. LOCATION UTILITIES (Triggered by Button Click)
// ====================================================================

function guessDistrictFromCoords(lat, lon) {
    // Mock coordinates for UP districts (real data would use a proper GIS service)
    const ranges = [
        { name: 'Agra', minLat: 26.5, maxLat: 28.0, minLon: 77.0, maxLon: 79.0 },
        { name: 'Varanasi', minLat: 24.5, maxLat: 26.5, minLon: 82.0, maxLon: 84.0 },
        { name: 'Lucknow', minLat: 26.0, maxLat: 27.5, minLon: 80.0, maxLon: 82.0 },
        { name: 'Gorakhpur', minLat: 26.5, maxLat: 27.5, minLon: 83.0, maxLon: 84.0 },
        { name: 'Prayagraj', minLat: 25.0, maxLat: 25.8, minLon: 81.5, maxLon: 82.5 }
    ];

    for (const range of ranges) {
        if (lat >= range.minLat && lat <= range.maxLat && lon >= range.minLon && lon <= range.maxLon) {
            return range.name;
        }
    }
    return null;
}

function detectUserDistrict() {
    const geoMessageEl = document.getElementById('geo-message');
    const geoMessageHindiEl = document.getElementById('geo-message-hindi');
    const geoIcon = document.getElementById('geo-icon');
    const selectElement = document.getElementById('district-select');
    const detectButton = document.getElementById('detect-button');

    // Disable button and show processing state
    detectButton.disabled = true;
    geoIcon.classList.add('loading-pulse', 'text-blue-500');
    geoMessageEl.textContent = 'Detecting your location...';
    geoMessageHindiEl.textContent = 'आपकी जगह (लोकेशन) खोजा जा रहा है...';

    if (navigator.geolocation) {
        // Set timeout for 5 seconds for geolocation
        const geoTimeout = setTimeout(() => {
            detectButton.disabled = false;
            geoIcon.classList.remove('loading-pulse', 'text-blue-500');
            geoIcon.classList.add('text-yellow-600');
            geoMessageEl.textContent = 'Location detection timed out. Please select your district.';
            geoMessageHindiEl.textContent = 'लोकेशन डिटेक्शन में समय लगा। कृपया अपना ज़िला चुनें।';
        }, 5000); // 5 second timeout

        navigator.geolocation.getCurrentPosition(
            (position) => {
                clearTimeout(geoTimeout); // Clear timeout if position is found
                detectButton.disabled = false;

                const lat = position.coords.latitude;
                const lon = position.coords.longitude;
                const guessedDistrict = guessDistrictFromCoords(lat, lon);

                geoIcon.classList.remove('loading-pulse', 'text-blue-500', 'text-yellow-600', 'text-red-600');
                geoIcon.classList.add('text-green-600');

                if (guessedDistrict) {
                    geoMessageEl.textContent = `Success! Detected: ${guessedDistrict}. Loading data...`;
                    geoMessageHindiEl.textContent = `सफलता! ${guessedDistrict} का पता चला। डेटा लोड हो रहा है...`;

                    // Only change and load if a new, different district is found
                    if (selectElement.value !== guessedDistrict) {
                        selectElement.value = guessedDistrict;
                        loadDistrictData();
                    } else {
                        // If the same district is found, just update the status message
                        geoMessageEl.textContent = `Success! You are in ${guessedDistrict}. Data is already loaded.`;
                        geoMessageHindiEl.textContent = `सफलता! आप ${guessedDistrict} में हैं। डेटा पहले से लोड है।`;
                    }

                } else {
                    geoMessageEl.textContent = `Location Detected, but district not recognized. Please select from the list.`;
                    geoMessageHindiEl.textContent = `लोकेशन मिल गया, लेकिन ज़िला पहचाना नहीं गया। कृपया सूची से चुनें।`;
                }
            },
            (error) => {
                clearTimeout(geoTimeout); // Clear timeout on error
                detectButton.disabled = false;
                console.warn(`Geolocation failed: ${error.message}`);
                geoIcon.classList.remove('loading-pulse', 'text-blue-500', 'text-yellow-600');
                geoIcon.classList.add('text-red-600');
                geoMessageEl.textContent = 'Could not detect location (Error/Blocked). Please select your district.';
                geoMessageHindiEl.textContent = 'लोकेशन नहीं मिल पाया (त्रुटि/ब्लॉक)। कृपया अपना ज़िला चुनें।';
            }, { enableHighAccuracy: false, timeout: 5000, maximumAge: 0 }
        );
    } else {
        // Geolocation not supported or blocked by default
        detectButton.disabled = false;
        geoIcon.classList.remove('loading-pulse', 'text-blue-500');
        geoIcon.classList.add('text-gray-500');
        geoMessageEl.textContent = 'Geolocation not supported by your device.';
        geoMessageHindiEl.textContent = 'आपके डिवाइस में लोकेशन काम नहीं कर रहा है।';
    }
}


// ====================================================================
// 3. UI RENDERING AND LOGIC (Dual-Language Status)
// ====================================================================

function renderDashboard(data) {
    const current = data.current;

    // --- 1. Jobs Provided (Progress Bar Logic) ---
    const jobsPercent = Math.min(100, Math.round((current.jobsAchieved / current.jobsTarget) * 100));
    const jobsStatusEl = document.getElementById('jobs-status');
    const jobsStatusHindiEl = document.getElementById('jobs-status-hindi');
    const jobsProgressEl = document.getElementById('jobs-progress');
    const jobsCardEl = document.getElementById('card-jobs');

    document.getElementById('jobs-achieved').textContent = current.jobsAchieved.toLocaleString('en-IN');
    document.getElementById('jobs-target').textContent = current.jobsTarget.toLocaleString('en-IN');
    jobsProgressEl.style.width = `${jobsPercent}%`;

    jobsProgressEl.className = 'h-3 rounded-full';
    jobsCardEl.className = 'metric-card p-6 rounded-xl shadow-lg bg-white';
    jobsStatusEl.classList.remove('text-green-700', 'text-yellow-700', 'text-red-700');
    jobsStatusHindiEl.classList.remove('text-green-700', 'text-yellow-700', 'text-red-700');

    if (jobsPercent >= 90) {
        jobsProgressEl.classList.add('bg-green-500');
        jobsStatusEl.textContent = `Excellent! ${jobsPercent}% of the target achieved.`;
        jobsStatusHindiEl.textContent = `उत्कृष्ट! ${jobsPercent}% लक्ष्य हासिल किया।`;
        jobsStatusEl.classList.add('text-green-700');
        jobsStatusHindiEl.classList.add('text-green-700');
    } else if (jobsPercent >= 60) {
        jobsProgressEl.classList.add('bg-yellow-500');
        jobsStatusEl.textContent = `Good. ${jobsPercent}% achieved, room for improvement.`;
        jobsStatusHindiEl.textContent = `अच्छा है। ${jobsPercent}% लक्ष्य हासिल किया, सुधार की गुंजाइश है।`;
        jobsStatusEl.classList.add('text-yellow-700');
        jobsStatusHindiEl.classList.add('text-yellow-700');
    } else {
        jobsProgressEl.classList.add('bg-red-500');
        jobsStatusEl.textContent = `Warning! Only ${jobsPercent}% achieved. Needs attention.`;
        jobsStatusHindiEl.textContent = `चेतावनी! केवल ${jobsPercent}% हासिल हुआ। ध्यान देने की ज़रूरत है।`;
        jobsStatusEl.classList.add('text-red-700');
        jobsStatusHindiEl.classList.add('text-red-700');
    }

    // --- 2. Wage Delay (Traffic Light Logic) ---
    const delayStatusEl = document.getElementById('delay-status');
    const delayStatusHindiEl = document.getElementById('delay-status-hindi');
    document.getElementById('delay-days').textContent = `${current.delayDays} days`;

    delayStatusEl.className = 'mt-2 text-xl font-semibold rounded-lg p-2 text-center';
    delayStatusEl.classList.remove('status-green', 'status-yellow', 'status-red');

    // Traffic light coloring: 0-7 days (Good), 8-14 days (Warning), > 14 days (Bad)
    if (current.delayDays <= 7) {
        delayStatusEl.classList.add('status-green');
        delayStatusEl.textContent = 'FAST (Excellent)';
        delayStatusHindiEl.textContent = 'तेज़ (उत्कृष्ट)';
    } else if (current.delayDays <= 14) {
        delayStatusEl.classList.add('status-yellow');
        delayStatusEl.textContent = 'MODERATE (Average)';
        delayStatusHindiEl.textContent = 'मध्यम (औसत)';
    } else {
        delayStatusEl.classList.add('status-red');
        delayStatusEl.textContent = 'SLOW (Needs Fix)';
        delayStatusHindiEl.textContent = 'धीमा (सुधार की ज़रूरत)';
    }

    // --- 3. Women's Participation ---
    const womenPercent = current.womenParticipation;
    document.getElementById('women-percent').textContent = `${womenPercent}%`;
    document.getElementById('women-progress').style.width = `${Math.min(100, womenPercent)}%`;

    // --- 4. Fund Utilization ---
    const fundsPercent = current.fundsUtilized;
    const fundsStatusEl = document.getElementById('funds-status');
    const fundsStatusHindiEl = document.getElementById('funds-status-hindi');
    document.getElementById('funds-percent').textContent = `${fundsPercent}%`;
    document.getElementById('funds-progress').style.width = `${Math.min(100, fundsPercent)}%`;
    fundsStatusEl.classList.remove('text-green-700', 'text-red-700', 'text-gray-700');

    if (fundsPercent >= 90) {
        fundsStatusEl.textContent = 'High Utilization. Spending efficiently.';
        fundsStatusHindiEl.textContent = 'उच्च उपयोग। कुशलता से खर्च हो रहा है।';
        fundsStatusEl.classList.add('text-green-700');
    } else if (fundsPercent < 70) {
        fundsStatusEl.textContent = 'Low Utilization. Funds are not being used.';
        fundsStatusHindiEl.textContent = 'कम उपयोग। पैसे का उपयोग नहीं हो रहा है।';
        fundsStatusEl.classList.add('text-red-700');
    } else {
        fundsStatusEl.textContent = 'Average Utilization.';
        fundsStatusHindiEl.textContent = 'औसत उपयोग।';
        fundsStatusEl.classList.add('text-gray-700');
    }

    renderHistoricalChart(data.historical);
    renderComparisonTable(current.district);
}

/** Renders a simple, visual bar chart for historical data. */
function renderHistoricalChart(historicalData) {
    const chartEl = document.getElementById('historical-chart');
    chartEl.innerHTML = '';
    const maxJobs = Math.max(...historicalData);
    const months = ['6 माह पहले', '5 माह पहले', '4 माह पहले', '3 माह पहले', '2 माह पहले', 'वर्तमान']; // Hindi Labels

    historicalData.forEach((jobs, index) => {
        const heightPercent = (jobs / maxJobs) * 90;
        const bar = document.createElement('div');
        bar.className = 'w-1/6 flex flex-col items-center justify-end h-full px-1';
        bar.innerHTML = `
                <div class="text-xs font-semibold text-gray-700 mb-1">${(jobs / 1000).toFixed(1)}K</div>
                <div class="w-4/5 bg-blue-500 hover:bg-blue-600 transition-all duration-300 rounded-t-lg"
                     style="height: ${heightPercent}%;"
                     title="Jobs: ${jobs.toLocaleString('en-IN')}">
                </div>
                <div class="text-xs text-gray-500 mt-1">${months[index]}</div>
            `;
        chartEl.appendChild(bar);
    });
}

/** Renders the comparison table with other districts. */
function renderComparisonTable(currentDistrict) {
    const tbody = document.getElementById('comparison-table-body');
    tbody.innerHTML = '';

    const allDistricts = Object.keys(MOCK_API_DATA).map(name => {
        const data = MOCK_API_DATA[name].current;
        const jobsAchievedPercent = Math.round((data.jobsAchieved / data.jobsTarget) * 100);
        return {
            district: name,
            jobsAchievedPercent,
            delayDays: data.delayDays,
            isCurrent: name === currentDistrict
        };
    }).sort((a, b) => b.jobsAchievedPercent - a.jobsAchievedPercent);

    allDistricts.forEach(d => {
        let delayColor = 'text-green-600';
        if (d.delayDays > 14) delayColor = 'text-red-600 font-bold';
        else if (d.delayDays > 7) delayColor = 'text-yellow-600';

        const row = tbody.insertRow();
        row.className = d.isCurrent ? 'bg-blue-50/70 font-bold' : 'hover:bg-gray-100';

        row.innerHTML = `
                <td class="px-3 py-3 whitespace-nowrap text-sm text-gray-900">${d.district} ${d.isCurrent ? '(आप)' : ''}</td>
                <td class="px-3 py-3 whitespace-nowrap text-sm ${d.jobsAchievedPercent >= 90 ? 'text-green-600 font-bold' : d.jobsAchievedPercent < 60 ? 'text-red-600' : 'text-gray-900'}">${d.jobsAchievedPercent}%</td>
                <td class="px-3 py-3 whitespace-nowrap text-sm ${delayColor}">${d.delayDays}</td>
            `;
    });
}

/** Main function to handle data loading and UI update. */
async function loadDistrictData() {
    const selectElement = document.getElementById('district-select');
    const district = selectElement.value;

    // This check should pass because the initializer now sets a default value
    if (!district || district === "") {
        // If somehow the default failed, show an error (should not happen)
        document.getElementById('error-text').textContent = "No district selected or available. Please choose one from the list. | कोई ज़िला नहीं चुना गया है। कृपया सूची से एक चुनें।";
        document.getElementById('error-message').classList.remove('hidden');
        return;
    }

    try {
        const data = await fetchData(district);
        data.current.district = district;
        renderDashboard(data);
        document.getElementById('loading-spinner').classList.add('hidden');
        document.getElementById('dashboard-content').classList.remove('hidden');

    } catch (error) {
        console.error("Failed to load district data:", error);
        document.getElementById('loading-spinner').classList.add('hidden');
        document.getElementById('dashboard-content').classList.add('hidden');
        document.getElementById('error-message').classList.remove('hidden');
        document.getElementById('error-text').textContent = `Failed to load data for ${district}: ${error.message}. Please try selecting a different district. | ${district} के लिए डेटा लोड नहीं हो सका: ${error.message}। कृपया कोई दूसरा ज़िला चुनें।`;
    }
}

/** Initialization function called on page load. */
function initializeApp() {
    const selectElement = document.getElementById('district-select');

    // 1. Populate the dropdown with sorted districts immediately
    DISTRICT_LIST.forEach(district => {
        const option = document.createElement('option');
        option.value = district;
        option.textContent = district;
        selectElement.appendChild(option);
    });

    // 2. Set the default selected value to the first district (Agra)
    if (DISTRICT_LIST.length > 0) {
        selectElement.value = DISTRICT_LIST[0];
        // 3. Load the default district data immediately on page load
        loadDistrictData();
    } else {
        document.getElementById('error-text').textContent = "No districts defined in the system. | सिस्टम में कोई ज़िला परिभाषित नहीं है।";
        document.getElementById('error-message').classList.remove('hidden');
    }
};

window.onload = initializeApp;