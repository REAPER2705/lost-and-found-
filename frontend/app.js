/**
 * 🔍 Lost & Found System - Main Application
 * Focus: Clean UX with world map, simple forms, and silent authentication
 */

class LostAndFoundApp {
    constructor() {
        this.currentScreen = 'home';
        // this.currentUser = null; // Use getter instead
        this.selectedLocation = null;
        this.selectedCategory = null;
        this.uploadedImages = [];
        
        this.init();
    }

    get currentUser() {
        return window.authManager?.getCurrentUser();
    }

    async init() {
        console.log('🚀 Initializing Lost & Found App...');
        
        try {
            // Wait for Firebase to be ready
            await this.waitForFirebase();
            
            // Set up event listeners
            this.setupEventListeners();
            
            // Start with home screen
            this.showScreen('home');
            
            // Initialize Home Map
            this.initHomeMap();
            
            // Update stats
            this.updateStats();
            
            // Hide loading overlay after successful initialization
            this.hideLoading();
            
            console.log('✅ App initialized successfully');
        } catch (error) {
            console.error('❌ App initialization failed:', error);
            this.hideLoading();
            this.showToast('Failed to initialize app. Please refresh the page.', 'error');
        }
    }

    async waitForFirebase() {
        return new Promise((resolve) => {
            const checkFirebase = () => {
                if (window.authManager && window.api) {
                    console.log('🔥 Firebase ready');
                    
                    // Set up auth state listener with error handling
                    try {
                        window.authManager.setupAuthListener();
                        // Give Firebase a moment to complete initialization
                        setTimeout(resolve, 500);
                    } catch (error) {
                        console.warn('⚠️ Firebase auth setup failed, continuing without auth:', error);
                        resolve(); // Continue anyway
                    }
                } else {
                    setTimeout(checkFirebase, 100);
                }
            };
            
            // Add timeout to prevent infinite waiting
            const timeout = setTimeout(() => {
                console.warn('⚠️ Firebase initialization timeout, continuing without auth');
                resolve();
            }, 5000);
            
            checkFirebase();
        });
    }

    setupEventListeners() {
        // 🏠 Home Screen Buttons
        document.getElementById('report-lost-btn')?.addEventListener('click', () => {
            this.showScreen('lost-item');
        });

        document.getElementById('report-found-btn')?.addEventListener('click', () => {
            this.showScreen('found-item');
        });

        // 🔙 Back Buttons
        document.querySelectorAll('[data-back]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const backTo = e.target.closest('[data-back]').dataset.back;
                this.showScreen(backTo);
            });
        });

        // 📝 Lost Item Form
        this.setupLostItemForm();
        
        // 📝 Found Item Form
        this.setupFoundItemForm();

        // 📸 Image Upload
        this.setupImageUpload();

        // 📍 Location Selection
        this.setupLocationSelection();

        // 📂 Category Selection
        this.setupCategorySelection();

        // 🎉 Success Screen Actions
        document.getElementById('view-matches')?.addEventListener('click', () => {
            this.showScreen('matches');
        });

        // 💬 Chat Actions
        this.setupChat();

        // 👂 Listen for openChat events from match cards
        document.getElementById('app').addEventListener('openChat', (e) => {
            if (e.detail) {
                this.openChat(e.detail);
            }
        });
    }

    // 💬 Chat Setup
    setupChat() {
        const sendBtn = document.getElementById('send-message-btn');
        const input = document.getElementById('chat-message-input');
        
        const sendMessage = async () => {
            const text = input.value.trim();
            if (!text || !this.currentChatId) return;
            
            try {
                // Optimistic UI update
                this.renderMessage({
                    senderId: this.currentUser?.uid,
                    text: text,
                    timestamp: new Date().toISOString(),
                    isOptimistic: true
                });
                
                input.value = '';
                
                // Send to backend
                const result = await window.api.sendMessage(this.currentChatId, text);
                
                // If backend returns filtered text, update the message
                if (result && result.message) {
                    // In a real app we would replace the optimistic message
                    // For now we just let the polling/subscription handle it or leave it
                }
            } catch (error) {
                console.error('Failed to send message:', error);
                this.showToast('Failed to send message', 'error');
            }
        };

        if (sendBtn) {
            sendBtn.addEventListener('click', sendMessage);
        }

        if (input) {
            input.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') sendMessage();
            });
        }
    }

    async openChat(matchId) {
        try {
            this.showLoading('Starting chat...');
            
            // Create or get chat session
            const result = await window.api.createChatSession(matchId);
            
            if (result.success) {
                this.currentChatId = result.chatId;
                this.showScreen('chat');
                
                // Load history
                await this.loadChatHistory(this.currentChatId);
                
                // Start polling for new messages (simple implementation)
                this.startChatPolling(this.currentChatId);
            } else {
                this.showToast('Could not start chat', 'error');
            }
            
            this.hideLoading();
        } catch (error) {
            this.hideLoading();
            console.error('Error opening chat:', error);
            this.showToast('Error opening chat', 'error');
        }
    }

    async loadChatHistory(chatId) {
        try {
            const result = await window.api.getChatHistory(chatId);
            if (result.success) {
                const container = document.getElementById('chat-messages');
                container.innerHTML = '';
                
                result.messages.reverse().forEach(msg => {
                    this.renderMessage(msg);
                });
                
                // Scroll to bottom
                container.scrollTop = container.scrollHeight;
            }
        } catch (error) {
            console.error('Error loading chat history:', error);
        }
    }

    renderMessage(msg) {
        const container = document.getElementById('chat-messages');
        const isMe = msg.senderId === this.currentUser?.uid;
        
        const div = document.createElement('div');
        div.className = `message ${isMe ? 'message-own' : 'message-other'}`;
        
        // Check if message was filtered (has redactions)
        let content = msg.text;
        if (msg.hasRedactions) {
             content = `<span class="redacted-message">${msg.filteredText}</span>`;
        }
        
        div.innerHTML = `
            <div class="message-bubble">
                ${content}
            </div>
            <div class="message-time">
                ${new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
            </div>
        `;
        
        container.appendChild(div);
        container.scrollTop = container.scrollHeight;
    }

    startChatPolling(chatId) {
        // Clear existing interval
        if (this.chatInterval) clearInterval(this.chatInterval);
        
        // Poll every 3 seconds
        this.chatInterval = setInterval(() => {
            if (this.currentScreen === 'chat' && this.currentChatId === chatId) {
                this.loadChatHistory(chatId);
            } else {
                clearInterval(this.chatInterval);
            }
        }, 3000);
    }

    // 🖥️ Screen Management
    showScreen(screenName) {
        console.log(`📱 Switching to ${screenName} screen`);
        
        // Hide all screens
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        
        // Show target screen
        const targetScreen = document.getElementById(`${screenName}-screen`);
        if (targetScreen) {
            targetScreen.classList.add('active');
            this.currentScreen = screenName;
            
            // Screen-specific initialization
            this.onScreenShow(screenName);
        }
    }

    onScreenShow(screenName) {
        switch (screenName) {
            case 'home':
                this.updateStats();
                break;
            case 'lost-item':
                this.resetLostItemForm();
                break;
            case 'found-item':
                this.resetFoundItemForm();
                break;
            case 'success':
                this.animateSuccess();
                break;
            case 'matches':
                this.displayMatches();
                this.displayMyReports();
                break;
        }
    }

    // 🌍 Home Screen Map
    initHomeMap() {
        if (this.homeMap) return;
        
        const container = document.getElementById('home-map-background');
        if (!container) return;

        if (typeof L === 'undefined') return;

        // Dark themed map for home screen
        this.homeMap = L.map(container, {
            zoomControl: false,
            attributionControl: false
        }).setView([20, 0], 2); // World view

        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '© OpenStreetMap contributors, © CARTO',
            subdomains: 'abcd',
            maxZoom: 20
        }).addTo(this.homeMap);

        // Try to get user location to center
        this.getCurrentLocation((loc) => {
            if (loc.lat && loc.lng) {
                this.homeMap.setView([loc.lat, loc.lng], 13);
                
                // Add user marker
                L.circleMarker([loc.lat, loc.lng], {
                    radius: 8,
                    fillColor: "#007AFF",
                    color: "#fff",
                    weight: 2,
                    opacity: 1,
                    fillOpacity: 0.8
                }).addTo(this.homeMap);
                
                // Add accuracy circle
                L.circle([loc.lat, loc.lng], {
                    radius: 500,
                    fillColor: "#007AFF",
                    fillOpacity: 0.1,
                    stroke: false
                }).addTo(this.homeMap);
            }
        });
    }

    // 📝 Lost Item Form Setup
    setupLostItemForm() {
        const form = document.getElementById('lost-item-form');
        if (!form) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.submitLostItem();
        });

        // Set default date/time to now
        const dateInput = document.getElementById('lost-date');
        const timeInput = document.getElementById('lost-time');
        
        if (dateInput && timeInput) {
            const now = new Date();
            dateInput.value = now.toISOString().split('T')[0];
            timeInput.value = now.toTimeString().slice(0, 5);
        }
    }

    // 📝 Found Item Form Setup
    setupFoundItemForm() {
        const form = document.getElementById('found-item-form');
        if (!form) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.submitFoundItem();
        });

        // Set default date/time to now
        const dateInput = document.getElementById('found-date');
        const timeInput = document.getElementById('found-time');
        
        if (dateInput && timeInput) {
            const now = new Date();
            dateInput.value = now.toISOString().split('T')[0];
            timeInput.value = now.toTimeString().slice(0, 5);
        }
    }

    // 📸 Image Upload Setup
    setupImageUpload() {
        // Lost item image upload
        const lostUploadArea = document.getElementById('lost-image-upload');
        const lostImageInput = document.getElementById('lost-image');
        const lostPreview = document.getElementById('lost-image-preview');

        if (lostUploadArea && lostImageInput) {
            lostUploadArea.addEventListener('click', () => lostImageInput.click());
            lostImageInput.addEventListener('change', (e) => {
                this.handleImageUpload(e.target.files, lostPreview, 'lost');
            });
        }

        // Found item image upload
        const foundUploadArea = document.getElementById('found-image-upload');
        const foundImageInput = document.getElementById('found-image');
        const foundPreview = document.getElementById('found-image-preview');

        if (foundUploadArea && foundImageInput) {
            foundUploadArea.addEventListener('click', () => foundImageInput.click());
            foundImageInput.addEventListener('change', (e) => {
                this.handleImageUpload(e.target.files, foundPreview, 'found');
            });
        }
    }

    handleImageUpload(files, previewContainer, type) {
        if (!files || files.length === 0) return;

        previewContainer.innerHTML = '';
        this.uploadedImages = [];

        Array.from(files).forEach((file, index) => {
            if (file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const previewDiv = document.createElement('div');
                    previewDiv.className = 'image-preview';
                    previewDiv.innerHTML = `
                        <img src="${e.target.result}" alt="Preview">
                        <button type="button" class="remove-btn" onclick="this.parentElement.remove()">×</button>
                    `;
                    previewContainer.appendChild(previewDiv);
                };
                reader.readAsDataURL(file);
                
                this.uploadedImages.push(file);
            }
        });

        console.log(`📸 ${files.length} images uploaded for ${type} item`);
    }

    // 📍 Location Selection Setup
    setupLocationSelection() {
        // Lost item location
        const lostLocationBtn = document.getElementById('lost-location-btn');
        const lostLocationInput = document.getElementById('lost-location');
        const lostMapContainer = document.getElementById('lost-map');

        if (lostLocationBtn && lostMapContainer) {
            lostLocationBtn.addEventListener('click', () => {
                this.toggleMap(lostMapContainer, lostLocationInput, 'lost');
            });
        }

        // Found item location
        const foundLocationBtn = document.getElementById('found-location-btn');
        const foundLocationInput = document.getElementById('found-location');
        const foundMapContainer = document.getElementById('found-map');

        if (foundLocationBtn && foundMapContainer) {
            foundLocationBtn.addEventListener('click', () => {
                this.toggleMap(foundMapContainer, foundLocationInput, 'found');
            });
        }
    }

    toggleMap(container, input, type) {
        const isVisible = container.style.display !== 'none';
        
        if (isVisible) {
            container.style.display = 'none';
            return;
        }

        container.style.display = 'block';
        container.style.height = '300px'; // Ensure height
        
        if (!this.maps) this.maps = {};
        
        // Initialize map if not exists
        if (!this.maps[type]) {
            if (typeof L === 'undefined') {
                console.error('Leaflet not loaded');
                this.showToast('Map library not loaded', 'error');
                return;
            }

            const map = L.map(container).setView([40.7128, -74.0060], 13);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors'
            }).addTo(map);

            let marker;

            map.on('click', (e) => {
                const { lat, lng } = e.latlng;
                
                if (marker) map.removeLayer(marker);
                marker = L.marker([lat, lng]).addTo(map);
                
                this.selectedLocation = { lat, lng };
                input.value = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
                
                // Highlight button to show selection
                const btnId = type === 'lost' ? 'lost-location-btn' : 'found-location-btn';
                document.getElementById(btnId).classList.add('selected');
            });
            
            this.maps[type] = map;
            
            // Try to get user location
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition((pos) => {
                    const { latitude, longitude } = pos.coords;
                    map.setView([latitude, longitude], 15);
                });
            }
        } else {
            // Refresh map size
            setTimeout(() => {
                this.maps[type].invalidateSize();
            }, 100);
        }
    }

    getCurrentLocation(callback) {
        if (navigator.geolocation) {
            this.showLoading('Getting your location...');
            
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    this.hideLoading();
                    const location = {
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    };
                    callback(location);
                },
                (error) => {
                    this.hideLoading();
                    console.error('Location error:', error);
                    this.showToast('Could not get location. Please enter manually.', 'warning');
                    
                    // Fallback to manual input
                    const manualLocation = prompt('Please enter your location:');
                    if (manualLocation) {
                        callback({ lat: 0, lng: 0, address: manualLocation });
                    }
                }
            );
        } else {
            this.showToast('Geolocation not supported', 'error');
        }
    }

    // 📂 Category Selection Setup
    setupCategorySelection() {
        document.querySelectorAll('.category-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                // Remove previous selection
                document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('selected'));
                
                // Select current
                btn.classList.add('selected');
                this.selectedCategory = btn.dataset.category;
                
                console.log('📂 Category selected:', this.selectedCategory);
            });
        });
    }

    // 📤 Submit Lost Item
    async submitLostItem() {
        try {
            this.showLoading('Reporting lost item...');

            const description = document.getElementById('lost-description').value;
            const location = document.getElementById('lost-location').value;
            const date = document.getElementById('lost-date').value;
            const time = document.getElementById('lost-time').value;

            if (!description || !location || !this.selectedCategory) {
                this.showToast('Please fill in all required fields', 'error');
                this.hideLoading();
                return;
            }

            const itemData = {
                type: 'lost',
                category: this.selectedCategory,
                description: description,
                lat: this.selectedLocation?.lat || 40.7128, // Default to NYC if no location
                lng: this.selectedLocation?.lng || -74.0060,
                date: date,
                time: time,
                location: location
            };

            console.log('📤 Submitting lost item:', itemData);

            // Direct API call without authentication (like the working simple version)
            const response = await fetch('http://localhost:3000/report-item', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(itemData)
            });
            
            this.hideLoading();

            if (response.ok) {
                const result = await response.json();
                console.log('✅ Lost item submitted successfully:', result);
                
                // Show success message
                document.getElementById('success-title').textContent = 'Lost Item Reported!';
                document.getElementById('success-message').textContent = `Success! Item saved with ID: ${result.item.id}`;
                
                this.showScreen('success');
                
                // Check for immediate matches
                if (result.potentialMatches > 0) {
                    setTimeout(() => {
                        this.showToast(`Found ${result.potentialMatches} potential matches!`, 'success');
                    }, 1000);
                }
            } else {
                const errorText = await response.text();
                console.error('❌ API Error:', errorText);
                this.showToast(`Failed to report item: ${response.status}`, 'error');
            }

        } catch (error) {
            this.hideLoading();
            console.error('❌ Error submitting lost item:', error);
            this.showToast('Something went wrong. Please try again.', 'error');
        }
    }

    // 📤 Submit Found Item
    async submitFoundItem() {
        try {
            this.showLoading('Reporting found item...');

            const description = document.getElementById('found-description').value;
            const location = document.getElementById('found-location').value;
            const date = document.getElementById('found-date').value;
            const time = document.getElementById('found-time').value;

            if (!description || !location) {
                this.showToast('Please fill in all required fields', 'error');
                this.hideLoading();
                return;
            }

            const itemData = {
                type: 'found',
                category: 'general', // Will be determined by AI if image is provided
                description: description,
                lat: this.selectedLocation?.lat || 40.7128,
                lng: this.selectedLocation?.lng || -74.0060,
                date: date,
                time: time,
                images: this.uploadedImages.map(img => img.name)
            };

            console.log('📤 Submitting found item:', itemData);

            // Direct API call without authentication (like the working simple version)
            const response = await fetch('http://localhost:3000/report-item', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(itemData)
            });
            
            this.hideLoading();

            if (response.ok) {
                const result = await response.json();
                console.log('✅ Found item submitted successfully:', result);
                
                // Show success message
                document.getElementById('success-title').textContent = 'Found Item Reported!';
                document.getElementById('success-message').textContent = `Success! Item saved with ID: ${result.item.id}`;
                
                this.showScreen('success');
                
                // Check for immediate matches
                if (result.potentialMatches > 0) {
                    setTimeout(() => {
                        this.showToast(`Found ${result.potentialMatches} potential matches!`, 'success');
                    }, 1000);
                }
            } else {
                this.showToast('Failed to report item. Please try again.', 'error');
            }

        } catch (error) {
            this.hideLoading();
            console.error('❌ Error submitting found item:', error);
            this.showToast('Something went wrong. Please try again.', 'error');
        }
    }

    async fetchMatchesForSuccessScreen(itemId, type) {
        // Placeholder to fetch matches if not returned by report endpoint
        // For now we will rely on the user clicking "View Matches" and fetching nearby items
        this.lastReportedItem = { id: itemId, type: type };
    }

    async displayMatches() {
        const container = document.getElementById('matches-list');
        if (!container) return;
        
        container.innerHTML = '<div class="loading-spinner"></div>';
        
        try {
            // Use last reported item location/type to find matches
            // Or use this.currentMatches if available
            
            let matches = [];
            
            if (this.lastReportedItem) {
                // Fetch fresh matches using actual item location
                const searchType = this.lastReportedItem.type === 'lost' ? 'found' : 'lost';
                
                const loc = this.lastReportedItem.location || {};
                const lat = typeof loc.latitude === 'number' ? loc.latitude : 40.7128;
                const lng = typeof loc.longitude === 'number' ? loc.longitude : -74.0060;
                
                // Try nearby opposite-type items (10km)
                let result = await window.api.getNearbyItems(lat, lng, 10, searchType);
                if (result.success) matches = result.items;
                
                // If no matches, widen search radius
                if (matches.length === 0) {
                    result = await window.api.getNearbyItems(lat, lng, 50, searchType);
                    if (result.success) matches = result.items;
                }
                
                // If still none, show any nearby items regardless of type
                if (matches.length === 0) {
                    result = await window.api.getNearbyItems(lat, lng, 50, null);
                    if (result.success) matches = result.items;
                }
            } else if (this.currentMatches && this.currentMatches.length > 0) {
                matches = this.currentMatches;
            } else {
                 // Fallback demo matches
                 matches = [
                     { id: 'demo1', category: 'Phone', description: 'Found iPhone 13', distance: 0.5 },
                     { id: 'demo2', category: 'Wallet', description: 'Found black wallet', distance: 1.2 }
                 ];
            }

            container.innerHTML = '';
            
                if (matches.length === 0) {
                    container.innerHTML = '<div class="no-matches">No matches found yet. We will notify you when we find something!</div>';
                    return;
                }
                
                matches.forEach(match => {
                const div = document.createElement('div');
                div.className = 'match-card';
                div.innerHTML = `
                    <div class="match-header" style="display: flex; justify-content: space-between; align-items: center;">
                        <h3>${match.category || 'Item'}</h3>
                        <span class="match-score">${match.score ? Math.round(match.score * 100) + '% match' : '95% match'}</span>
                    </div>
                    <div class="match-description">
                        <p>${match.description}</p>
                        <span class="match-distance" style="display: block; margin-top: 5px; font-size: 0.9em; color: #666;">
                            ${match.distance ? match.distance.toFixed(1) + 'km away' : 'Nearby'}
                        </span>
                    </div>
                    <div class="match-actions">
                        <button class="contact-btn" onclick="document.querySelector('#app').dispatchEvent(new CustomEvent('openChat', {detail: '${match.id}'}))">
                            <i class="fas fa-comments"></i> Chat
                        </button>
                    </div>
                `;
                container.appendChild(div);
            });
            
            // Add event listener for chat buttons (since onclick attribute string approach is messy)
            container.querySelectorAll('.contact-btn').forEach((btn, index) => {
                btn.onclick = () => this.openChat(matches[index].id); // Use index to get ID
            });
            
        } catch (error) {
            console.error('Error displaying matches:', error);
            container.innerHTML = '<p>Error loading matches.</p>';
        }
    }
    
    async displayMyReports() {
        const container = document.getElementById('my-reports-list');
        if (!container) return;
        
        container.innerHTML = '<div class="loading-spinner"></div>';
        
        try {
            const result = await window.api.getUserItems();
            const items = result.success ? result.items : [];
            
            container.innerHTML = '';
            
            if (!items || items.length === 0) {
                container.innerHTML = '<div class="no-matches">You have not reported any items yet.</div>';
                return;
            }
            
            items.forEach(item => {
                const div = document.createElement('div');
                div.className = 'match-card';
                div.innerHTML = `
                    <div class="match-header" style="display: flex; justify-content: space-between; align-items: center;">
                        <h3>${item.category || 'Item'}</h3>
                        <span class="match-score">${item.type === 'lost' ? 'Lost' : 'Found'}</span>
                    </div>
                    <div class="match-description">
                        <p>${item.description}</p>
                        <span class="match-distance" style="display: block; margin-top: 5px; font-size: 0.9em; color: #666;">
                            ${item.location && typeof item.location.latitude === 'number' ? 'Reported near ' + item.location.latitude.toFixed(3) + ', ' + item.location.longitude.toFixed(3) : ''}
                        </span>
                    </div>
                    <div class="match-actions">
                        <button class="contact-btn my-report-chat-btn">
                            <i class="fas fa-comments"></i> Chat
                        </button>
                    </div>
                `;
                container.appendChild(div);
                
                const btn = div.querySelector('.my-report-chat-btn');
                if (btn) {
                    btn.onclick = () => this.startChatForItem(item);
                }
            });
        } catch (error) {
            container.innerHTML = '<p>Error loading your reports.</p>';
        }
    }

    async startChatForItem(item) {
        try {
            if (!item || !item.location) {
                this.showToast('Missing item location', 'error');
                return;
            }
            
            this.showLoading('Finding a match to chat...');
            
            const searchType = item.type === 'lost' ? 'found' : 'lost';
            const lat = item.location.latitude;
            const lng = item.location.longitude;
            
            let result = await window.api.getNearbyItems(lat, lng, 10, searchType);
            let candidates = result.success ? result.items : [];
            
            if (candidates.length === 0) {
                result = await window.api.getNearbyItems(lat, lng, 50, searchType);
                candidates = result.success ? result.items : [];
            }
            
            if (candidates.length === 0) {
                this.hideLoading();
                this.showToast('No nearby opposite items to chat yet', 'info');
                return;
            }
            
            const counterpart = candidates[0];
            
            const matchData = {
                lostItemId: item.type === 'lost' ? item.id : counterpart.id,
                foundItemId: item.type === 'found' ? item.id : counterpart.id,
                score: 90,
                status: 'pending',
                matchedBy: 'user'
            };
            
            const matchRes = await window.api.createMatch(matchData);
            if (!matchRes.success || !matchRes.id) {
                this.hideLoading();
                this.showToast('Failed to create match for chat', 'error');
                return;
            }
            
            const chatRes = await window.api.createChatSession(matchRes.id);
            this.hideLoading();
            
            if (chatRes.success && chatRes.chatId) {
                this.currentChatId = chatRes.chatId;
                this.showScreen('chat');
                await this.loadChatHistory(this.currentChatId);
                this.startChatPolling(this.currentChatId);
            } else {
                this.showToast('Could not start chat', 'error');
            }
        } catch (error) {
            this.hideLoading();
            this.showToast('Error starting chat', 'error');
        }
    }

    // 🔄 Form Reset Functions
    resetLostItemForm() {
        document.getElementById('lost-item-form')?.reset();
        document.getElementById('lost-image-preview').innerHTML = '';
        document.querySelectorAll('.category-btn').forEach(btn => btn.classList.remove('selected'));
        this.selectedCategory = null;
        this.selectedLocation = null;
        this.uploadedImages = [];
        
        // Reset date/time to now
        const now = new Date();
        document.getElementById('lost-date').value = now.toISOString().split('T')[0];
        document.getElementById('lost-time').value = now.toTimeString().slice(0, 5);
    }

    resetFoundItemForm() {
        document.getElementById('found-item-form')?.reset();
        document.getElementById('found-image-preview').innerHTML = '';
        this.selectedLocation = null;
        this.uploadedImages = [];
        
        // Reset date/time to now
        const now = new Date();
        document.getElementById('found-date').value = now.toISOString().split('T')[0];
        document.getElementById('found-time').value = now.toTimeString().slice(0, 5);
    }

    // 🎉 Success Animation
    animateSuccess() {
        const animation = document.querySelector('.success-animation i');
        if (animation) {
            animation.style.animation = 'none';
            setTimeout(() => {
                animation.style.animation = 'successPulse 1.5s ease-in-out';
            }, 10);
        }
    }

    // 📊 Update Stats
    async updateStats() {
        try {
            // Simulate stats for demo
            const stats = {
                itemsReunited: Math.floor(Math.random() * 1000) + 1200,
                activeUsers: Math.floor(Math.random() * 2000) + 3800
            };

            const itemsElement = document.getElementById('items-reunited');
            const usersElement = document.getElementById('active-users');

            if (itemsElement) {
                this.animateNumber(itemsElement, stats.itemsReunited);
            }
            
            if (usersElement) {
                this.animateNumber(usersElement, stats.activeUsers);
            }

        } catch (error) {
            console.error('Error updating stats:', error);
        }
    }

    animateNumber(element, targetNumber) {
        const startNumber = 0;
        const duration = 2000;
        const startTime = Date.now();

        const updateNumber = () => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const currentNumber = Math.floor(startNumber + (targetNumber - startNumber) * progress);
            
            element.textContent = currentNumber.toLocaleString();
            
            if (progress < 1) {
                requestAnimationFrame(updateNumber);
            }
        };

        updateNumber();
    }

    // 🔄 Loading Management
    showLoading(message = 'Loading...') {
        const overlay = document.getElementById('loading-overlay');
        const text = overlay.querySelector('p');
        
        if (text) text.textContent = message;
        overlay.style.display = 'flex';
    }

    hideLoading() {
        const overlay = document.getElementById('loading-overlay');
        overlay.style.display = 'none';
    }

    // 🍞 Toast Notifications
    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;

        container.appendChild(toast);

        // Auto remove after 3 seconds
        setTimeout(() => {
            toast.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }, 3000);
    }
}

// 🚀 Initialize App when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    console.log('🌍 Lost & Found System Starting...');
    
    // Immediately hide loading overlay as failsafe
    const loadingOverlay = document.getElementById('loading-overlay');
    if (loadingOverlay) {
        loadingOverlay.style.display = 'none';
    }
    
    // Create global functions for inline handlers
    window.showLostForm = () => {
        console.log('Show lost form clicked');
        document.getElementById('home-screen').classList.remove('active');
        document.getElementById('lost-item-screen').classList.add('active');
    };
    
    window.showFoundForm = () => {
        console.log('Show found form clicked');
        document.getElementById('home-screen').classList.remove('active');
        document.getElementById('found-item-screen').classList.add('active');
    };
    
    window.showHome = () => {
        console.log('Show home clicked');
        document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
        document.getElementById('home-screen').classList.add('active');
    };
    
    window.lostAndFoundApp = new LostAndFoundApp();
});

// 🔧 Global Error Handler
window.addEventListener('error', (event) => {
    console.error('💥 Global error:', event.error);
    if (window.lostAndFoundApp) {
        window.lostAndFoundApp.showToast('Something went wrong. Please refresh the page.', 'error');
    }
});

// 📱 Handle back button
window.addEventListener('popstate', (event) => {
    if (window.lostAndFoundApp) {
        window.lostAndFoundApp.showScreen('home');
    }
});
