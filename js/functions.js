class ShowFinderApp {
    constructor() {
        this.currentPage = 'home';
        this.favorites = this.loadFavorites();
        this.currentShow = null;
        this.searchCache = new Map();
        
        this.apiBaseUrl = 'https://api.tvmaze.com';
        this.axiosConfig = {
            timeout: 10000,
            headers: {
                'Content-Type': 'application/json'
            }
        };
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.setupNavigation();
        this.loadHomePage();
        this.updateFavoritesCount();
    }
    
    setupEventListeners() {
        document.addEventListener('click', this.handleNavigation.bind(this));
        
        const searchForms = document.querySelectorAll('.search-form');
        searchForms.forEach(form => {
            form.addEventListener('submit', this.handleSearch.bind(this));
        });
        
        const searchInputs = document.querySelectorAll('.search-input-page');
        searchInputs.forEach(input => {
            input.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.handlePageSearch(e);
                }
            });
        });
        
        const genreSelects = document.querySelectorAll('.genre-select');
        genreSelects.forEach(select => {
            select.addEventListener('change', this.handleGenreChange.bind(this));
        });
        
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-testid="button-clear-filters"]') || 
                e.target.matches('[data-testid="button-clear-search"]') ||
                e.target.matches('[data-testid="button-clear-search-2"]')) {
                this.clearFilters();
            }
        });
        
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-testid="button-close-modal"]') ||
                e.target.classList.contains('modal-overlay')) {
                this.closeModal();
            }
        });
        
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-testid="button-dismiss-error"]')) {
                this.hideError();
            }
        });
        
        const mobileToggle = document.querySelector('[data-testid="button-mobile-menu"]');
        if (mobileToggle) {
            mobileToggle.addEventListener('click', this.toggleMobileMenu.bind(this));
        }
        
        document.addEventListener('click', this.handleFavorites.bind(this));
        
        document.addEventListener('click', (e) => {
            const genreCard = e.target.closest('.genre-card');
            if (genreCard) {
                const genre = genreCard.dataset.genre;
                this.navigateToShows('', genre);
            }
        });
    }
    
    setupNavigation() {
        window.addEventListener('popstate', () => {
            const hash = window.location.hash.slice(1) || 'home';
            this.showPage(hash);
        });
        
        const hash = window.location.hash.slice(1) || 'home';
        this.showPage(hash);
    }
    
    handleNavigation(e) {
        const link = e.target.closest('a[href^="#"]');
        if (link) {
            e.preventDefault();
            const page = link.getAttribute('href').slice(1);
            this.showPage(page);
            window.location.hash = page;
        }
        
        if (e.target.matches('[data-testid="button-view-all-popular"]') ||
            e.target.matches('[data-testid="button-view-all-trending"]')) {
            this.showPage('shows');
            window.location.hash = 'shows';
        }
        
        if (e.target.matches('[data-testid="button-browse-shows"]')) {
            this.showPage('shows');
            window.location.hash = 'shows';
        }
        
        if (e.target.matches('[data-testid="button-browse-movies"]')) {
            this.showPage('movies');
            window.location.hash = 'movies';
        }
    }
    
    showPage(pageId) {
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        
        const page = document.getElementById(pageId);
        if (page) {
            page.classList.add('active');
            this.currentPage = pageId;
            
            document.querySelectorAll('.nav-link').forEach(link => {
                link.classList.remove('active');
            });
            
            const activeLink = document.querySelector(`a[href="#${pageId}"]`);
            if (activeLink) {
                activeLink.classList.add('active');
            }
            
            this.loadPageContent(pageId);
        }
    }
    
    async loadPageContent(pageId) {
        switch (pageId) {
            case 'home':
                await this.loadHomePage();
                break;
            case 'shows':
                await this.loadShowsPage();
                break;
            case 'movies':
                await this.loadMoviesPage();
                break;
            case 'favorites':
                this.loadFavoritesPage();
                break;
        }
    }
    
    async loadHomePage() {
        try {
            this.showLoading('loading-popular');
            this.showLoading('loading-trending');
            
            const [popularShows, trendingShows] = await Promise.all([
                this.getPopularShows(),
                this.getTrendingShows()
            ]);
            
            if (popularShows.length > 0) {
                this.updateHeroSection(popularShows[0]);
            }
            
            this.renderShowsGrid(popularShows.slice(0, 12), 'grid-popular-shows');
            this.hideLoading('loading-popular');
            
            this.renderShowsGrid(trendingShows.slice(0, 6), 'grid-trending-shows', 'list');
            this.hideLoading('loading-trending');
            
        } catch (error) {
            console.error('Error loading home page:', error);
            this.showError('Error al cargar el contenido de inicio. Por favor, inténtalo de nuevo.');
            this.hideLoading('loading-popular');
            this.hideLoading('loading-trending');
        }
    }
    
    async loadShowsPage() {
        const urlParams = new URLSearchParams(window.location.search);
        const searchQuery = urlParams.get('search') || '';
        const genre = urlParams.get('genre') || '';
        
        const searchInput = document.querySelector('#shows .search-input-page');
        const genreSelect = document.querySelector('#shows .genre-select');
        
        if (searchInput) searchInput.value = searchQuery;
        if (genreSelect) genreSelect.value = genre;
        
        this.updatePageTitle('shows', searchQuery, genre);
        
        try {
            this.showLoading('loading-shows');
            this.hideElement('grid-shows-results');
            this.hideElement('text-empty-results');
            
            let shows = [];
            
            if (searchQuery) {
                const searchResults = await this.searchShows(searchQuery);
                shows = searchResults.map(result => result.show);
            } else if (genre) {
                shows = await this.getShowsByGenre(genre);
            } else {
                shows = await this.getPopularShows();
            }
            
            this.hideLoading('loading-shows');
            
            if (shows.length > 0) {
                this.renderShowsGrid(shows, 'grid-shows-results');
                this.showElement('grid-shows-results');
            } else {
                this.showEmptyState('shows', searchQuery, genre);
            }
            
            const clearBtn = document.querySelector('#shows [data-testid="button-clear-filters"]');
            if (clearBtn) {
                if (searchQuery || genre) {
                    clearBtn.classList.remove('hidden');
                } else {
                    clearBtn.classList.add('hidden');
                }
            }
            
        } catch (error) {
            console.error('Error loading shows:', error);
            this.showError('Error al cargar las series. Por favor, inténtalo de nuevo.');
            this.hideLoading('loading-shows');
        }
    }
    
    async loadMoviesPage() {
        const urlParams = new URLSearchParams(window.location.search);
        const searchQuery = urlParams.get('search') || '';
        
        const searchInput = document.querySelector('#movies .search-input-page');
        if (searchInput) searchInput.value = searchQuery;
        
        this.updatePageTitle('movies', searchQuery);
        
        try {
            this.showLoading('loading-movies');
            this.hideElement('grid-movies-results');
            this.hideElement('text-empty-results');
            
            const query = searchQuery || 'movie';
            const searchResults = await this.searchShows(query);
            
            const movies = searchResults
                .map(result => result.show)
                .filter(show => {
                    const lowerName = show.name.toLowerCase();
                    const lowerSummary = (show.summary || '').toLowerCase();
                    const movieKeywords = ['movie', 'film', 'limited series', 'miniseries'];
                    return movieKeywords.some(keyword => 
                        lowerName.includes(keyword) || lowerSummary.includes(keyword)
                    ) || show.status === 'Ended';
                });
            
            this.hideLoading('loading-movies');
            
            if (movies.length > 0) {
                this.renderShowsGrid(movies, 'grid-movies-results');
                this.showElement('grid-movies-results');
            } else {
                this.showEmptyState('movies', searchQuery);
            }
            
            const clearBtn = document.querySelector('#movies [data-testid="button-clear-search"]');
            if (clearBtn) {
                if (searchQuery) {
                    clearBtn.classList.remove('hidden');
                } else {
                    clearBtn.classList.add('hidden');
                }
            }
            
        } catch (error) {
            console.error('Error loading movies:', error);
            this.showError('Error al cargar las películas. Por favor, inténtalo de nuevo.');
            this.hideLoading('loading-movies');
        }
    }
    
    loadFavoritesPage() {
        const favoritesGrid = document.querySelector('[data-testid="grid-favorites"]');
        const emptyState = document.querySelector('.empty-favorites');
        const pageTitle = document.querySelector('#favorites [data-testid="text-page-title"]');
        
        if (pageTitle) {
            pageTitle.textContent = `Mis Favoritos (${this.favorites.length})`;
        }
        
        if (this.favorites.length === 0) {
            if (favoritesGrid) favoritesGrid.style.display = 'none';
            if (emptyState) emptyState.classList.remove('hidden');
        } else {
            if (emptyState) emptyState.classList.add('hidden');
            if (favoritesGrid) {
                favoritesGrid.style.display = 'grid';
                this.renderFavoritesGrid();
            }
        }
    }
    
    async makeApiRequest(endpoint) {
        const cacheKey = endpoint;
        if (this.searchCache.has(cacheKey)) {
            return this.searchCache.get(cacheKey);
        }
        
        try {
            const response = await axios.get(`${this.apiBaseUrl}${endpoint}`, this.axiosConfig);
            this.searchCache.set(cacheKey, response.data);
            return response.data;
        } catch (error) {
            console.error('API Error:', error);
            throw new Error('Error al conectar con la API. Verifica tu conexión.');
        }
    }
    
    async searchShows(query) {
        const data = await this.makeApiRequest(`/search/shows?q=${encodeURIComponent(query)}`);
        return data;
    }
    
    async getShowById(id) {
        const data = await this.makeApiRequest(`/shows/${id}?embed=episodes`);
        return data;
    }
    
    async getPopularShows() {
        try {
            const today = new Date().toISOString().split('T')[0];
            const data = await this.makeApiRequest(`/schedule?date=${today}`);
            
            const uniqueShows = new Map();
            data.forEach(episode => {
                if (episode.show && !uniqueShows.has(episode.show.id)) {
                    uniqueShows.set(episode.show.id, episode.show);
                }
            });
            
            return Array.from(uniqueShows.values()).slice(0, 18);
        } catch (error) {
            return this.getFallbackShows();
        }
    }
    
    async getTrendingShows() {
        try {
            const [page1, page2] = await Promise.all([
                this.makeApiRequest('/shows?page=0'),
                this.makeApiRequest('/shows?page=1')
            ]);
            
            return [...page1.slice(0, 5), ...page2.slice(0, 5)];
        } catch (error) {
            console.error('Error fetching trending shows:', error);
            throw new Error('Error al cargar series en tendencia.');
        }
    }
    
    async getShowsByGenre(genre) {
        try {
            const searchResults = await this.searchShows(genre);
            return searchResults
                .filter(result => result.show.genres.some(g => 
                    g.toLowerCase().includes(genre.toLowerCase())
                ))
                .map(result => result.show)
                .slice(0, 20);
        } catch (error) {
            console.error('Error fetching shows by genre:', error);
            throw new Error(`Error al cargar series de ${genre}.`);
        }
    }
    
    async getShowEpisodes(showId) {
        const data = await this.makeApiRequest(`/shows/${showId}/episodes`);
        return data;
    }
    
    async getFallbackShows() {
        try {
            const data = await this.makeApiRequest('/shows?page=0');
            return data.slice(0, 18);
        } catch (error) {
            console.error('Error fetching fallback shows:', error);
            throw new Error('Error al cargar series. Verifica tu conexión.');
        }
    }
    
    handleSearch(e) {
        e.preventDefault();
        const searchInput = e.target.querySelector('.search-input');
        const query = searchInput.value.trim();
        
        if (query) {
            this.navigateToShows(query);
        }
    }
    
    handlePageSearch(e) {
        const query = e.target.value.trim();
        if (query) {
            if (this.currentPage === 'movies') {
                this.navigateToMovies(query);
            } else {
                this.navigateToShows(query);
            }
        }
    }
    
    handleGenreChange(e) {
        const genre = e.target.value;
        this.navigateToShows('', genre);
    }
    
    navigateToShows(search = '', genre = '') {
        let url = '#shows';
        const params = new URLSearchParams();
        
        if (search) params.set('search', search);
        if (genre) params.set('genre', genre);
        
        if (params.toString()) {
            url += '?' + params.toString();
        }
        
        window.location.href = url;
        this.showPage('shows');
    }
    
    navigateToMovies(search = '') {
        let url = '#movies';
        if (search) {
            url += '?search=' + encodeURIComponent(search);
        }
        
        window.location.href = url;
        this.showPage('movies');
    }
    
    clearFilters() {
        if (this.currentPage === 'shows') {
            window.location.href = '#shows';
            this.showPage('shows');
        } else if (this.currentPage === 'movies') {
            window.location.href = '#movies';
            this.showPage('movies');
        }
    }
    
    updateHeroSection(show) {
        const heroTitle = document.querySelector('[data-testid="text-featured-title"]');
        const heroSummary = document.querySelector('[data-testid="text-featured-summary"]');
        const heroRating = document.querySelector('[data-testid="text-hero-rating"]');
        const heroYear = document.querySelector('[data-testid="text-hero-year"]');
        const heroStatus = document.querySelector('[data-testid="text-hero-status"]');
        const heroImage = document.querySelector('[data-testid="img-hero-background"]');
        const playBtn = document.querySelector('[data-testid="button-play-hero"]');
        const infoBtn = document.querySelector('[data-testid="button-info-hero"]');
        
        if (heroTitle) heroTitle.textContent = show.name;
        if (heroSummary) {
            const cleanSummary = this.cleanHtml(show.summary || 'No hay resumen disponible.');
            heroSummary.textContent = cleanSummary.length > 200 ? 
                cleanSummary.substring(0, 200) + '...' : cleanSummary;
        }
        if (heroRating) heroRating.textContent = show.rating?.average?.toFixed(1) || 'N/A';
        if (heroYear) heroYear.textContent = show.premiered?.split('-')[0] || 'N/A';
        if (heroStatus) heroStatus.textContent = show.status || 'N/A';
        if (heroImage) {
            heroImage.src = show.image?.original || 'https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?ixlib=rb-4.0.3&auto=format&fit=crop&w=1920&h=1080';
            heroImage.alt = `${show.name} background`;
        }
        
        if (infoBtn) {
            infoBtn.onclick = () => this.showModal(show);
        }
    }
    
    updatePageTitle(page, search = '', genre = '') {
        const titleElement = document.querySelector(`#${page} [data-testid="text-page-title"]`);
        if (!titleElement) return;
        
        let title = '';
        switch (page) {
            case 'shows':
                if (search) title = `Resultados para "${search}"`;
                else if (genre) title = `Series de ${genre}`;
                else title = 'Todas las Series';
                break;
            case 'movies':
                title = search ? `Resultados para "${search}"` : 'Películas y Series Limitadas';
                break;
            case 'favorites':
                title = `Mis Favoritos (${this.favorites.length})`;
                break;
        }
        
        titleElement.textContent = title;
    }
    
    renderShowsGrid(shows, containerId, variant = 'grid') {
        const container = document.querySelector(`[data-testid="${containerId}"]`);
        if (!container) return;
        
        container.innerHTML = '';
        
        shows.forEach(show => {
            const showCard = this.createShowCard(show, variant);
            container.appendChild(showCard);
        });
        
        container.classList.remove('hidden');
    }
    
    createShowCard(show, variant = 'grid') {
        const card = document.createElement('div');
        card.className = variant === 'list' ? 'show-card-list' : 'show-card';
        card.dataset.testid = `card-show-${show.id}`;
        card.onclick = () => this.showModal(show);
        
        const imageUrl = show.image?.medium || 'https://via.placeholder.com/210x295/374151/9CA3AF?text=No+Image';
        const rating = show.rating?.average?.toFixed(1) || 'N/A';
        const year = show.premiered?.split('-')[0] || 'N/A';
        const cleanSummary = this.cleanHtml(show.summary || 'No hay resumen disponible.');
        const isFavorite = this.isFavorite(show.id);
        
        if (variant === 'list') {
            card.innerHTML = `
                <img src="${imageUrl}" alt="${show.name} poster" class="show-card-image" loading="lazy">
                <div class="show-card-content">
                    <div class="show-card-overlay">
                        <span class="rating-badge">${rating}</span>
                    </div>
                    <h4 class="show-card-title" data-testid="text-show-name-${show.id}">${show.name}</h4>
                    <p class="show-card-summary">${cleanSummary}</p>
                    <div class="show-card-meta">
                        <span>${year}</span>
                        <span>•</span>
                        <span>${show.genres.join(', ') || 'Sin género'}</span>
                    </div>
                    <button class="favorite-btn-overlay ${isFavorite ? 'is-favorite' : ''}" 
                            data-testid="button-favorite-${show.id}"
                            data-show-id="${show.id}">
                        <svg class="heart-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                        </svg>
                    </button>
                </div>
            `;
        } else {
            card.innerHTML = `
                <div class="show-card-overlay">
                    <span class="rating-badge">${rating}</span>
                </div>
                <button class="favorite-btn-overlay ${isFavorite ? 'is-favorite' : ''}" 
                        data-testid="button-favorite-${show.id}"
                        data-show-id="${show.id}">
                    <svg class="heart-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                    </svg>
                </button>
                <img src="${imageUrl}" alt="${show.name} poster" class="show-card-image" loading="lazy">
                <div class="show-card-content">
                    <h4 class="show-card-title" data-testid="text-show-name-${show.id}">${show.name}</h4>
                    <p class="show-card-year">${year}</p>
                </div>
            `;
        }
        
        return card;
    }
    
    renderFavoritesGrid() {
        const container = document.querySelector('[data-testid="grid-favorites"]');
        if (!container) return;
        
        container.innerHTML = '';
        
        this.favorites.forEach(favorite => {
            const card = document.createElement('div');
            card.className = 'favorite-card';
            card.dataset.testid = `card-favorite-${favorite.id}`;
            card.onclick = () => this.loadShowDetails(favorite.id);
            
            const imageUrl = favorite.image || 'https://via.placeholder.com/210x295/374151/9CA3AF?text=No+Image';
            const rating = favorite.rating ? favorite.rating.toFixed(1) : '';
            const addedDate = new Date(favorite.addedAt).toLocaleDateString();
            
            card.innerHTML = `
                <img src="${imageUrl}" alt="${favorite.name} poster" class="favorite-image" loading="lazy">
                <div class="favorite-content">
                    <h4 class="favorite-title" data-testid="text-favorite-name-${favorite.id}">${favorite.name}</h4>
                    <p class="favorite-date">Agregado el ${addedDate}</p>
                </div>
                ${rating ? `<div class="show-card-overlay"><span class="rating-badge">${rating}</span></div>` : ''}
                <button class="remove-favorite-btn" 
                        data-testid="button-remove-favorite-${favorite.id}"
                        data-show-id="${favorite.id}">
                    <svg class="remove-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <polyline points="3,6 5,6 21,6"></polyline>
                        <path d="M19,6v14a2,2 0 0,1 -2,2H7a2,2 0 0,1 -2,-2V6m3,0V4a2,2 0 0,1 2,-2h4a2,2 0 0,1 2,2v2"></path>
                    </svg>
                </button>
            `;
            
            container.appendChild(card);
        });
    }
    
    async showModal(show) {
        try {
            this.showLoadingOverlay('Cargando detalles...');
            
            let fullShow = show;
            if (!show._embedded?.episodes) {
                fullShow = await this.getShowById(show.id);
            }
            
            this.currentShow = fullShow;
            this.renderModal(fullShow);
            this.hideLoadingOverlay();
            
            const modal = document.querySelector('[data-testid="modal-show-detail"]');
            if (modal) {
                modal.classList.remove('hidden');
                document.body.style.overflow = 'hidden';
            }
        } catch (error) {
            console.error('Error loading show details:', error);
            this.hideLoadingOverlay();
            this.showError('Error al cargar los detalles. Inténtalo de nuevo.');
        }
    }
    
    async loadShowDetails(showId) {
        try {
            this.showLoadingOverlay('Cargando detalles...');
            const show = await this.getShowById(showId);
            this.showModal(show);
        } catch (error) {
            console.error('Error loading show details:', error);
            this.hideLoadingOverlay();
            this.showError('Error al cargar los detalles. Inténtalo de nuevo.');
        }
    }
    
    renderModal(show) {
        const modalTitle = document.querySelector('[data-testid="text-modal-title"]');
        const modalPoster = document.querySelector('[data-testid="img-modal-poster"]');
        const modalBackground = document.querySelector('.modal-background');
        const modalRating = document.querySelector('[data-testid="text-modal-rating"]');
        const modalYear = document.querySelector('[data-testid="text-modal-year"]');
        const modalStatus = document.querySelector('[data-testid="text-modal-status"]');
        const modalSummary = document.querySelector('[data-testid="text-modal-summary"]');
        const modalGenres = document.querySelector('[data-testid="list-modal-genres"]');
        const modalNetwork = document.querySelector('[data-testid="text-modal-network"]');
        const favoriteBtn = document.querySelector('[data-testid="button-toggle-favorite-modal"]');
        
        const cleanSummary = this.cleanHtml(show.summary || 'No hay resumen disponible.');
        const rating = show.rating?.average?.toFixed(1) || 'N/A';
        const imageUrl = show.image?.original || show.image?.medium || 'https://via.placeholder.com/400x600/374151/9CA3AF?text=No+Image';
        const backgroundUrl = show.image?.original || 'https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&h=400';
        const yearRange = show.premiered && show.ended 
            ? `${show.premiered.split('-')[0]}-${show.ended.split('-')[0]}`
            : show.premiered?.split('-')[0] || 'N/A';
        const isFavorite = this.isFavorite(show.id);
        
        if (modalTitle) modalTitle.textContent = show.name;
        if (modalPoster) {
            modalPoster.src = imageUrl;
            modalPoster.alt = `${show.name} poster`;
        }
        if (modalBackground) {
            modalBackground.src = backgroundUrl;
            modalBackground.alt = `${show.name} background`;
        }
        if (modalRating) modalRating.textContent = rating;
        if (modalYear) modalYear.textContent = yearRange;
        if (modalStatus) modalStatus.textContent = show.status;
        if (modalSummary) modalSummary.textContent = cleanSummary;
        
        if (modalGenres) {
            modalGenres.innerHTML = '';
            if (show.genres && show.genres.length > 0) {
                show.genres.forEach(genre => {
                    const badge = document.createElement('span');
                    badge.className = 'genre-badge';
                    badge.textContent = genre;
                    badge.onclick = () => {
                        this.closeModal();
                        this.navigateToShows('', genre);
                    };
                    modalGenres.appendChild(badge);
                });
            } else {
                modalGenres.innerHTML = '<span class="text-muted">Sin géneros</span>';
            }
        }
        
        if (modalNetwork) {
            if (show.network) {
                modalNetwork.innerHTML = `
                    <div class="network-name">${show.network.name}</div>
                    ${show.network.country ? `<div class="network-country">${show.network.country.name}</div>` : ''}
                `;
            } else {
                modalNetwork.innerHTML = '<span class="text-muted">No disponible</span>';
            }
        }
        
        if (favoriteBtn) {
            const heartIcon = favoriteBtn.querySelector('.heart-icon');
            const favoriteText = favoriteBtn.querySelector('.favorite-text');
            
            if (isFavorite) {
                favoriteBtn.classList.add('is-favorite');
                heartIcon.style.fill = 'currentColor';
                favoriteText.textContent = 'Quitar de Favoritos';
            } else {
                favoriteBtn.classList.remove('is-favorite');
                heartIcon.style.fill = 'none';
                favoriteText.textContent = 'Agregar a Favoritos';
            }
            
            favoriteBtn.onclick = (e) => {
                e.stopPropagation();
                this.toggleFavorite(show);
            };
        }
    }
    
    closeModal() {
        const modal = document.querySelector('[data-testid="modal-show-detail"]');
        if (modal) {
            modal.classList.add('hidden');
            document.body.style.overflow = '';
        }
        this.currentShow = null;
    }
    
    
    handleFavorites(e) {
        const favoriteBtn = e.target.closest('[data-show-id]');
        if (!favoriteBtn) return;
        
        e.stopPropagation();
        const showId = parseInt(favoriteBtn.dataset.showId);
        
        if (favoriteBtn.matches('[data-testid*="button-favorite-"]')) {
            this.toggleFavoriteFromCard(showId, favoriteBtn);
        } else if (favoriteBtn.matches('[data-testid*="button-remove-favorite-"]')) {
            this.removeFromFavorites(showId);
            this.loadFavoritesPage(); 
        } else if (favoriteBtn.matches('[data-testid="button-clear-all-favorites"]')) {
            this.clearAllFavorites();
        }
    }
    
    async toggleFavoriteFromCard(showId, button) {
        try {
            if (this.isFavorite(showId)) {
                this.removeFromFavorites(showId);
                button.classList.remove('is-favorite');
                const heartIcon = button.querySelector('.heart-icon');
                if (heartIcon) heartIcon.style.fill = 'none';
            } else {
                this.showLoadingOverlay('Agregando a favoritos...');
                const show = await this.getShowById(showId);
                this.addToFavorites(show);
                button.classList.add('is-favorite');
                const heartIcon = button.querySelector('.heart-icon');
                if (heartIcon) heartIcon.style.fill = 'currentColor';
                this.hideLoadingOverlay();
            }
        } catch (error) {
            console.error('Error toggling favorite:', error);
            this.hideLoadingOverlay();
            this.showError('Error al actualizar favoritos.');
        }
    }
    
    toggleFavorite(show) {
        if (this.isFavorite(show.id)) {
            this.removeFromFavorites(show.id);
        } else {
            this.addToFavorites(show);
        }
        
        if (this.currentShow && this.currentShow.id === show.id) {
            this.renderModal(show);
        }
    }
    
    addToFavorites(show) {
        const favorite = {
            id: show.id,
            name: show.name,
            image: show.image?.medium || null,
            rating: show.rating?.average || null,
            addedAt: new Date().toISOString()
        };
        
        this.favorites.push(favorite);
        this.saveFavorites();
        this.updateFavoritesCount();
    }
    
    removeFromFavorites(showId) {
        this.favorites = this.favorites.filter(fav => fav.id !== showId);
        this.saveFavorites();
        this.updateFavoritesCount();
    }
    
    clearAllFavorites() {
        if (confirm('¿Estás seguro de que quieres eliminar todos los favoritos?')) {
            this.favorites = [];
            this.saveFavorites();
            this.updateFavoritesCount();
            this.loadFavoritesPage();
        }
    }
    
    isFavorite(showId) {
        return this.favorites.some(fav => fav.id === showId);
    }
    
    updateFavoritesCount() {
        const favoritesLink = document.querySelector('[data-testid="link-favorites"]');
        if (favoritesLink) {
            const count = this.favorites.length;
            favoritesLink.textContent = count > 0 ? `Favoritos (${count})` : 'Favoritos';
        }
    }
    
    loadFavorites() {
        try {
            const stored = localStorage.getItem('showfinder_favorites');
            return stored ? JSON.parse(stored) : [];
        } catch (error) {
            console.error('Error loading favorites:', error);
            return [];
        }
    }
    
    saveFavorites() {
        try {
            localStorage.setItem('showfinder_favorites', JSON.stringify(this.favorites));
        } catch (error) {
            console.error('Error saving favorites:', error);
        }
    }
    
    cleanHtml(html) {
        return html ? html.replace(/<[^>]*>/g, '') : '';
    }
    
    showElement(selector) {
        const element = document.querySelector(`[data-testid="${selector}"]`);
        if (element) element.classList.remove('hidden');
    }
    
    hideElement(selector) {
        const element = document.querySelector(`[data-testid="${selector}"]`);
        if (element) element.classList.add('hidden');
    }
    
    showLoading(selector) {
        const element = document.querySelector(`[data-testid="${selector}"]`);
        if (element) element.classList.remove('hidden');
    }
    
    hideLoading(selector) {
        const element = document.querySelector(`[data-testid="${selector}"]`);
        if (element) element.classList.add('hidden');
    }
    
    showLoadingOverlay(message = 'Cargando...') {
        const overlay = document.querySelector('[data-testid="loading-overlay"]');
        const messageEl = overlay?.querySelector('.loading-message');
        
        if (messageEl) messageEl.textContent = message;
        if (overlay) overlay.classList.remove('hidden');
    }
    
    hideLoadingOverlay() {
        const overlay = document.querySelector('[data-testid="loading-overlay"]');
        if (overlay) overlay.classList.add('hidden');
    }
    
    showError(message) {
        const errorToast = document.querySelector('[data-testid="error-toast"]');
        const messageEl = errorToast?.querySelector('.toast-message');
        
        if (messageEl) messageEl.textContent = message;
        if (errorToast) {
            errorToast.classList.remove('hidden');
            
            setTimeout(() => {
                this.hideError();
            }, 5000);
        }
    }
    
    hideError() {
        const errorToast = document.querySelector('[data-testid="error-toast"]');
        if (errorToast) errorToast.classList.add('hidden');
    }
    
    showEmptyState(page, search = '', genre = '') {
        const emptyState = document.querySelector(`#${page} .empty-state`);
        const emptyMessage = emptyState?.querySelector('.empty-message');
        
        if (!emptyMessage) return;
        
        let message = '';
        if (page === 'shows') {
            if (search) message = `No se encontraron resultados para "${search}"`;
            else if (genre) message = `No se encontraron series de ${genre}`;
            else message = 'No hay series disponibles';
        } else if (page === 'movies') {
            message = search ? `No se encontraron resultados para "${search}"` : 'No hay películas disponibles';
        }
        
        emptyMessage.textContent = message;
        emptyState.classList.remove('hidden');
    }
    
    toggleMobileMenu() {
        const navLinks = document.querySelector('.nav-links');
        if (navLinks) {
            navLinks.classList.toggle('mobile-open');
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.showFinderApp = new ShowFinderApp();
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
    if (window.showFinderApp) {
        window.showFinderApp.showError('Error inesperado. Por favor, inténtalo de nuevo.');
    }
});

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(registration => {
                console.log('SW registered: ', registration);
            })
            .catch(registrationError => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}