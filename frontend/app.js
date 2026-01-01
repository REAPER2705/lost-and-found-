/**
 * 🔍 Lost & Found System - Main Application
 * Focus: Clean UX with world map, simple forms, and silent authentication
 */

class LostAndFoundApp {
    constructor() {
        this.currentScreen = 'home';
        this.currentUser = null;
        this.selectedLocation = null;
        this.selectedCategory = null;
        this.uploadedImages = [];
        
        this.init();
    }

    async init() {
        console.log('🚀 Initializing Lost & Found App...');
        
        // Wait for Firebase to be ready
        await this.waitForFirebase();
        
        // Set up event listeners
        this.setupEventListeners();
        
        // Start with home screen
        this.showScreen('home');
        
        // Update stats
        this.updateStats();
        
        console.log('✅ App initialized successfully');
    }

    async waitForFirebase() {
        return new Promise((resolve) => {
            const checkFirebase = () => {
                if (window.authManager && window.api) {
                    console.log('🔥 Firebase ready');
                    
                    // Listen for auth events
                    window.authManager.onAuthEvent('signed-in', (user) => {
                        this.currentUser = user;
                        console.log('👤 User signed in silently:', user.uid);
                    });
                    
                    window.authManager.onAuthEvent('anonymous-signin', (user) => {
                        this.currentUser = user;
                        console.log('🔐 Anonymous login successful:', user.uid);
                        this.showToast('Connected successfully!', 'success');
                    });
                    
                    resolve();
                } else {
                    setTimeout(checkFirebase, 100);
                }
            };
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
        document.querySelectorAll('.back-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const backTo = e.target.closest('.back-btn').dataset.back;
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
        }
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

        if (lostLocationBtn) {
            lostLocationBtn.addEventListener('click', () => {
                this.getCurrentLocation((location) => {
                    this.selectedLocation = location;
                    lostLocationInput.value = `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`;
                    this.showToast('Location selected!', 'success');
                });
            });
        }

        // Found item location
        const foundLocationBtn = document.getElementById('found-location-btn');
        const foundLocationInput = document.getElementById('found-location');

        if (foundLocationBtn) {
            foundLocationBtn.addEventListener('click', () => {
                this.getCurrentLocation((location) => {
                    this.selectedLocation = location;
                    foundLocationInput.value = `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`;
                    this.showToast('Location selected!', 'success');
                });
            });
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
                images: this.uploadedImages.map(img => img.name) // Simplified for demo
            };

            console.log('📤 Submitting lost item:', itemData);

            // Submit to backend
            const result = await window.api.reportItem(itemData);
            
            this.hideLoading();

            if (result.success) {
                console.log('✅ Lost item submitted successfully:', result);
                
                // Show success message
                document.getElementById('success-title').textContent = 'Lost Item Reported!';
                document.getElementById('success-message').textContent = 'We\'ll notify you if a match is found.';
                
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

            // Submit to backend
            const result = await window.api.reportItem(itemData);
            
            this.hideLoading();

            if (result.success) {
                console.log('✅ Found item submitted successfully:', result);
                
                // Show success message
                document.getElementById('success-title').textContent = 'Found Item Reported!';
                document.getElementById('success-message').textContent = 'Thanks for helping! We\'ll try to match this with its owner.';
                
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