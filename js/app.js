const LOCATIONS = ['Patna, Bihar', 'Kankarbagh, Patna', 'Boring Road, Patna', 'Danapur, Patna'];
const RADII = [200, 500, 1000, 5000];
const CAT_ICONS = {
  Household: '🏠',
  Student: '📚',
  Agriculture: '🌾',
  Shifting: '📦'
};

const app = {
  state: null,
  currentScreen: 'splash',
  previousScreen: 'home',
  availableTab: 'nearby',
  myWorksTab: 'posted',
  selectedWorkId: null,
  selectedCategory: 'Household',
  locationIndex: 0,
  radiusIndex: 1, // 500m default
  _idSeq: 0,

  nextId(prefix) {
    this._idSeq += 1;
    return `${prefix}_${Date.now()}_${this._idSeq}`;
  },

  init() {
    this.loadState();
    this.bindCategoryChips();
    this.updateCommissionPreview();
    this.initAmbientCanvas();
    this.init3DTilt();
    this.renderAll();
    this.animateScreen('splash');
  },

  initAmbientCanvas() {
    if (typeof window === 'undefined' || !window.requestAnimationFrame) return;
    const canvas = document.getElementById('bg-canvas');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const resize = () => {
      canvas.width = canvas.offsetWidth || 430;
      canvas.height = canvas.offsetHeight || 850;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 28 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.8 + 0.6,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.28,
      color: Math.random() > 0.5 ? 'rgba(236, 72, 153, 0.65)' : 'rgba(56, 189, 248, 0.65)'
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      });
      window.requestAnimationFrame(draw);
    };
    draw();
  },

  init3DTilt() {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('.action-tile, .logo-emblem').forEach((el) => {
      el.addEventListener('mousemove', (e) => {
        const rect = el.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        el.style.transform = `perspective(700px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-2px)`;
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = '';
      });
    });
  },

  animateScreen(screenId) {
    if (typeof gsap === 'undefined') return;
    const screen = document.getElementById('screen-' + screenId);
    if (!screen) return;
    const items = screen.querySelectorAll('.greeting-block, .mode-switcher-card, .hero-action-grid, .work-card, .detail-card, .kyc-hero-card, .splash-content > *');
    if (items.length) {
      gsap.fromTo(items, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42, stagger: 0.045, ease: 'power3.out', clearProps: 'transform,opacity' });
    }
  },

  loadState() {
    try {
      const raw = localStorage.getItem('janraj_state_v2');
      if (raw) {
        this.state = JSON.parse(raw);
        if (!this.state.role) this.state.role = 'customer';
        if (!Array.isArray(this.state.works)) this.state.works = [];
        if (!Array.isArray(this.state.completedWorks)) this.state.completedWorks = [];
        if (!Array.isArray(this.state.notificationsList)) this.state.notificationsList = [];
        if (!this.state.messagesByWork || typeof this.state.messagesByWork !== 'object') {
          this.state.messagesByWork = {};
        }
        return;
      }
    } catch (e) {
      console.error('Failed to load state', e);
    }
    this.state = {
      role: 'customer', // 'customer' (Work Giver) or 'worker' (Work Taker)
      userName: 'Dharun',
      works: [],
      completedWorks: [],
      messagesByWork: {},
      activeChatWorkId: null,
      notificationsList: [],
      earnings: 0,
      worksDone: 0,
      userCoords: { lat: 25.5941, lng: 85.1376, label: 'Patna, Bihar' }
    };
    this.saveState();
  },

  saveState() {
    try {
      localStorage.setItem('janraj_state_v2', JSON.stringify(this.state));
    } catch (e) {
      console.error('Failed to save state', e);
    }
  },

  resetDemo() {
    localStorage.removeItem('janraj_state_v2');
    this.loadState();
    this.renderAll();
    this.showToast('Local task data cleared.');
  },

  enterApp(e) {
    if (e) e.preventDefault();
    const input = document.getElementById('entry-name');
    const name = input ? input.value.trim() : '';
    if (name) {
      this.state.userName = name;
      this.saveState();
    }
    this.navigate('home');
  },

  logout() {
    this.navigate('splash');
    this.showToast('Returned to welcome screen.');
  },

  openLegalModal(type) {
    const titleEl = document.getElementById('legal-modal-title');
    const bodyEl = document.getElementById('legal-modal-body');
    const modal = document.getElementById('legal-modal');
    if (!modal || !titleEl || !bodyEl) return;

    if (type === 'privacy') {
      titleEl.textContent = 'Privacy Policy (India DPDP Compliant)';
      bodyEl.innerHTML = '<p><strong>Consent & Purpose Limitation:</strong> JanRaj uses your Google account solely for authentication (name, verified email, profile photo, and Google ID). DigiLocker KYC records only a minimal verification status and encrypted DigiLocker reference ID.</p><p style="margin-top:8px;"><strong>Data Minimization:</strong> JanRaj never stores Google passwords, DigiLocker PINs/OTPs, raw Aadhaar numbers, or identity documents.</p>';
    } else {
      titleEl.textContent = 'Terms of Service';
      bodyEl.innerHTML = '<p><strong>Platform Terms:</strong> Both Work Givers and Work Takers must authenticate with a verified Google account and complete authorized DigiLocker KYC where required before accepting or posting verified local tasks.</p><p style="margin-top:8px;"><strong>Safety:</strong> Do not share passwords or OTPs with anyone on the platform.</p>';
    }
    modal.classList.remove('hidden');
  },

  closeLegalModal() {
    document.getElementById('legal-modal')?.classList.add('hidden');
  },

  setRole(role) {
    if (this.state.role === role) return;
    this.state.role = role;
    this.saveState();
    this.renderAll();
    const label = role === 'customer' ? 'Work Giver' : 'Work Taker';
    this.showToast(`Switched to ${label} mode`);
  },

  toggleRole() {
    const next = this.state.role === 'customer' ? 'worker' : 'customer';
    this.setRole(next);
    if (this.currentScreen === 'work-details' && this.selectedWorkId) {
      this.openWorkDetails(this.selectedWorkId);
    }
  },

  navigate(screenId, tab = null) {
    this.previousScreen = this.currentScreen;
    this.currentScreen = screenId;

    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.getElementById('screen-' + screenId);
    if (target) target.classList.add('active');

    const bottomNav = document.getElementById('bottom-nav');
    const hideNavOn = ['splash', 'kyc', 'choose-mode', 'posted'];
    if (hideNavOn.includes(screenId)) {
      bottomNav.classList.add('hidden');
    } else {
      bottomNav.classList.remove('hidden');
    }

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.screen === screenId);
    });

    if (screenId === 'available-works' && tab) {
      this.setAvailableTab(tab);
    } else if (screenId === 'my-works' && tab) {
      this.setMyWorksTab(tab);
    }

    this.renderAll();
    this.animateScreen(screenId);
  },

  goBack() {
    const backTarget = this.previousScreen && this.previousScreen !== 'work-details' ? this.previousScreen : 'available-works';
    this.navigate(backTarget);
  },

  detectGPS(fillForm = false) {
    if (!navigator.geolocation) {
      this.showToast('GPS not supported on this browser; using Patna default.');
      return;
    }
    this.showToast('📡 Detecting live GPS location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        const label = `Live GPS (${lat.toFixed(3)}, ${lng.toFixed(3)})`;
        this.state.userCoords = { lat, lng, label };

        this.state.works.forEach((w) => {
          if (w.lat && w.lng) {
            w.distanceM = this.haversineM(lat, lng, w.lat, w.lng);
          }
        });

        this.saveState();
        if (fillForm) {
          const locInput = document.getElementById('work-location');
          const statusEl = document.getElementById('add-gps-status');
          if (locInput) locInput.value = `${lat}, ${lng} (Live GPS)`;
          if (statusEl) statusEl.textContent = `✅ Locked live Google Maps GPS: ${lat}, ${lng}`;
        }
        this.renderAll();
        this.showToast(`📍 GPS locked: ${lat}, ${lng}`);
      },
      () => {
        this.showToast('Location permission denied — using Patna, Bihar (25.5941, 85.1376).');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  },

  haversineM(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  },

  setMapMode(mode) {
    const gmap = document.getElementById('gmap-container');
    const radar = document.getElementById('radar-container');
    const tabGmap = document.getElementById('tab-gmap');
    const tabRadar = document.getElementById('tab-radar');
    if (mode === 'gmap') {
      gmap.classList.remove('hidden');
      radar.classList.add('hidden');
      tabGmap.classList.add('active');
      tabRadar.classList.remove('active');
    } else {
      gmap.classList.add('hidden');
      radar.classList.remove('hidden');
      tabGmap.classList.remove('active');
      tabRadar.classList.add('active');
    }
  },

  cycleRadius() {
    this.radiusIndex = (this.radiusIndex + 1) % RADII.length;
    this.renderAll();
    this.showToast('Search radius: Within ' + this.formatDistance(RADII[this.radiusIndex]));
  },

  formatDistance(m) {
    return m >= 1000 ? (m / 1000) + ' km' : m + ' m';
  },

  computeMatchScore(work) {
    const radius = RADII[this.radiusIndex];
    const distScore = Math.max(5, Math.round(25 * (1 - Math.min(work.distanceM, radius * 1.5) / (radius * 1.6))));
    const skill = work.skillScore || 23;
    const avail = work.availScore || 20;
    const rating = work.ratingScore || 14;
    const rel = work.reliabilityScore || 14;
    return Math.min(99, distScore + skill + avail + rating + rel);
  },

  bindCategoryChips() {
    const chips = document.querySelectorAll('#category-chips .chip');
    chips.forEach(chip => {
      chip.addEventListener('click', () => {
        chips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        this.selectedCategory = chip.dataset.cat;
      });
    });
  },

  setBudget(val) {
    const input = document.getElementById('work-budget');
    if (input) input.value = val;
    document.querySelectorAll('.preset-btn').forEach(b => {
      b.classList.toggle('active', parseInt(b.textContent, 10) === val);
    });
    this.updateCommissionPreview();
  },

  updateCommissionPreview() {
    const input = document.getElementById('work-budget');
    if (!input) return;
    const budget = parseInt(input.value, 10) || 0;
    const fee = Math.round(budget * 0.1);
    const workerGets = Math.max(0, budget - fee);
    document.getElementById('preview-worker').textContent = '₹' + workerGets;
    document.getElementById('preview-fee').textContent = '₹' + fee;
  },

  submitWork(e) {
    e.preventDefault();
    const titleEl = document.getElementById('work-title');
    const descEl = document.getElementById('work-desc');
    const budgetEl = document.getElementById('work-budget');
    const radiusEl = document.getElementById('work-radius');
    const timeEl = document.getElementById('work-time');

    const title = (titleEl.value || '').trim();
    const desc = (descEl.value || '').trim();
    const budget = parseInt(budgetEl.value, 10) || 500;
    const radius = parseInt(radiusEl.value, 10) || 500;
    const duration = timeEl.value || '1-2 hours';

    if (!title || !desc) {
      this.showToast('Please enter both title and description.');
      return;
    }

    const coords = this.state.userCoords || { lat: 25.5941, lng: 85.1376, label: 'Patna, Bihar' };
    const posterName = this.state.userName || 'Work Giver';
    const newWork = {
      id: this.nextId('w'),
      title,
      category: this.selectedCategory,
      icon: CAT_ICONS[this.selectedCategory] || '🛠️',
      budget,
      agreedBudget: budget,
      lat: coords.lat,
      lng: coords.lng,
      distanceM: Math.min(180, Math.round(radius * 0.3)),
      timeAgo: 'Just now',
      duration,
      when: 'Today',
      desc,
      poster: posterName,
      posterRating: 4.8,
      posterReviews: 124,
      workerName: null,
      pendingOffer: null, // { worker, amount, note }
      status: 'open', // open | pending_approval | in_progress | completed
      chatEnabled: false
    };

    this.state.works.unshift(newWork);
    this.saveState();
    this.renderAll();

    document.getElementById('posted-radius').textContent = this.formatDistance(radius);
    document.getElementById('posted-summary-text').textContent = `"${title}" (₹${budget}) is now live! Switch to Worker mode to test accepting it.`;

    titleEl.value = '';
    descEl.value = '';
    this.setBudget(500);

    this.navigate('posted');
    this.showToast(`Work "${title}" posted!`);
  },

  setAvailableTab(tab) {
    this.availableTab = tab;
    document.querySelectorAll('#available-tabs .seg-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === tab);
    });
    this.renderAvailableWorks();
  },

  setMyWorksTab(tab) {
    this.myWorksTab = tab;
    document.querySelectorAll('#myworks-tabs .seg-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === tab);
    });
    this.renderMyWorks();
  },

  openWorkDetails(workId, showNeg = false) {
    this.selectedWorkId = workId;
    const work = this.findWork(workId);
    if (!work) return;

    const isCustomer = this.state.role === 'customer';
    const match = this.computeMatchScore(work);
    const activeBudget = work.pendingOffer ? work.pendingOffer.amount : (work.agreedBudget || work.budget);
    const fee = Math.round(activeBudget * 0.1);
    const workerGets = activeBudget - fee;
    const defaultCounter = activeBudget + 50;

    let statusBannerHtml = '';
    if (work.status === 'pending_approval' && work.pendingOffer) {
      const awaitingWorker = work.pendingOffer.by === 'customer';
      if (isCustomer && !awaitingWorker) {
        const gCounter = Math.round((work.budget + work.pendingOffer.amount) / 2);
        statusBannerHtml = `
          <div class="neg-box">
            <h4>🔔 Approval Needed — ${this.escapeHtml(work.pendingOffer.worker)} wants this work!</h4>
            <p style="font-size:0.84rem;margin-bottom:6px;">
              Offered Price: <strong>₹${work.pendingOffer.amount}</strong> (Your Budget: ₹${work.budget})
            </p>
            ${work.pendingOffer.note ? `<p style="font-size:0.78rem;color:var(--muted);margin-bottom:10px;">"${this.escapeHtml(work.pendingOffer.note)}"</p>` : ''}
            <div class="btn-row-2">
              <button class="btn-sm btn-sm-green" onclick="app.approveRequest('${work.id}', true)">✅ Haan (₹${work.pendingOffer.amount})</button>
              <button class="btn-sm btn-sm-red" onclick="app.approveRequest('${work.id}', false)">❌ Naa (Reject)</button>
            </div>
            <div style="display:flex;gap:8px;margin-top:10px;align-items:center;">
              <input type="number" id="giver-counter-amount" aria-label="Counter offer price" class="glass-input" style="margin-bottom:0;padding:8px 10px;font-size:0.84rem;" min="50" max="50000" value="${gCounter}" />
              <button type="button" class="accept-pill-btn" onclick="app.counterFromGiver('${work.id}')">💬 Counter</button>
            </div>
          </div>
        `;
      } else if (!isCustomer && awaitingWorker) {
        statusBannerHtml = `
          <div class="neg-box">
            <h4>💬 Counter-Offer from ${this.escapeHtml(work.poster)}!</h4>
            <p style="font-size:0.84rem;margin-bottom:10px;">
              Proposed Price: <strong>₹${work.pendingOffer.amount}</strong> (Original: ₹${work.budget})
            </p>
            <div class="btn-row-2">
              <button class="btn-sm btn-sm-green" onclick="app.approveRequest('${work.id}', true)">✅ Accept ₹${work.pendingOffer.amount}</button>
              <button class="btn-sm btn-sm-red" onclick="app.approveRequest('${work.id}', false)">❌ Decline</button>
            </div>
          </div>
        `;
      } else {
        statusBannerHtml = `
          <div class="neg-status countered">
            ⏳ Offer at <strong>₹${work.pendingOffer.amount}</strong> sent! Waiting for reply.
          </div>
        `;
      }
    } else if (work.status === 'in_progress') {
      statusBannerHtml = `
        <div class="neg-status accepted">
          ✅ Approved at <strong>₹${work.agreedBudget || work.budget}</strong>! Separate chat unlocked for this task.
        </div>
      `;
    }

    const negPanelHtml = (!isCustomer && work.status === 'open') ? `
      <div id="neg-panel" class="neg-box ${showNeg ? '' : 'hidden'}">
        <h4>💬 Negotiate Price (Original: ₹${work.budget})</h4>
        <div class="neg-presets">
          <button type="button" class="neg-chip active" onclick="app.setNegotiationPrice(${work.budget + 50}, this)">+₹50 (₹${work.budget + 50})</button>
          <button type="button" class="neg-chip" onclick="app.setNegotiationPrice(${work.budget + 100}, this)">+₹100 (₹${work.budget + 100})</button>
          <button type="button" class="neg-chip" onclick="app.setNegotiationPrice(${work.budget + 150}, this)">+₹150 (₹${work.budget + 150})</button>
        </div>
        <div class="budget-input-wrap" style="margin-bottom:8px;">
          <span class="rupee-prefix">₹</span>
          <input type="number" id="neg-amount" min="50" max="50000" value="${defaultCounter}" oninput="app.updateNegPreview()" />
        </div>
        <div class="commission-preview" style="margin-bottom:10px;">
          <span>Worker gets: <strong id="neg-worker-gets">₹${defaultCounter - Math.round(defaultCounter * 0.1)}</strong></span>
          <span>JanRaj 10% fee: <strong id="neg-fee">₹${Math.round(defaultCounter * 0.1)}</strong></span>
        </div>
        <input type="text" id="neg-note" class="glass-input" placeholder="Note for uploader (e.g. Extra travel / tools)" />
        <button class="btn-gradient-pink full-width" style="margin-top:4px;" onclick="app.requestAcceptWork('${work.id}', true)">Send Request with ₹ Offer →</button>
      </div>
    ` : '';

    let actionHtml = '';
    if (work.status === 'open') {
      if (isCustomer) {
        actionHtml = `
          <div class="detail-card" style="text-align:center;font-size:0.84rem;color:var(--muted);">
            You posted this work. Switch to <strong>Worker</strong> mode (top bar) to accept/negotiate it!
          </div>
          <button class="btn-outline full-width" onclick="app.toggleRole()">⇄ Switch to Worker Mode</button>
        `;
      } else {
        actionHtml = `
          <div class="btn-row-2">
            <button class="btn-gradient-blue" onclick="app.requestAcceptWork('${work.id}', false)">Accept ₹${work.budget}</button>
            <button class="btn-outline" style="margin-top:0;" onclick="app.toggleNegPanel()">💬 Negotiate</button>
          </div>
        `;
      }
    } else if (work.status === 'in_progress') {
      actionHtml = `
        <div class="btn-row-2">
          <button class="btn-gradient-pink" onclick="app.completeWork('${work.id}')">✓ Mark Done (+₹${workerGets})</button>
          <button class="btn-outline" style="margin-top:0;" onclick="app.openChatForWork('${work.id}')">💬 Open Chat</button>
        </div>
      `;
    } else if (work.status === 'completed') {
      actionHtml = `
        <div class="detail-card" style="text-align:center;color:#34d399;font-weight:700;">✓ Completed at ₹${activeBudget} (Worker Payout: ₹${workerGets})</div>
      `;
    }

    document.getElementById('work-details-body').innerHTML = `
      <div class="detail-banner">
        <span>${work.icon}</span>
        <span class="dist-badge">📍 ${this.formatDistance(work.distanceM)} away</span>
      </div>
      <h2 style="font-size:1.4rem;font-weight:800;">${this.escapeHtml(work.title)}</h2>
      <p style="font-size:0.84rem;color:var(--muted);margin-top:4px;">${this.escapeHtml(work.category)} • ${work.timeAgo}</p>

      <div class="stats-3col">
        <div><strong>₹${activeBudget}</strong><span>${work.pendingOffer ? 'Offered' : 'Budget'}</span></div>
        <div><strong>${this.escapeHtml(work.duration)}</strong><span>Time</span></div>
        <div><strong>${this.escapeHtml(work.when)}</strong><span>Required</span></div>
      </div>

      ${statusBannerHtml}

      <div class="detail-card">
        <h4>Description</h4>
        <p style="font-size:0.88rem;line-height:1.5;">${this.escapeHtml(work.desc)}</p>
      </div>

      <div class="detail-card">
        <h4>Criteria-Based Smart Match (${match}/100)</h4>
        <div class="criteria-row"><span>📍 Distance Proximity (25%)</span><strong>${work.distanceM} m</strong></div>
        <div class="criteria-row"><span>🛠️ Skill & Category Fit (25%)</span><strong>${work.skillScore || 23}/25</strong></div>
        <div class="criteria-row"><span>⏱️ Availability (20%)</span><strong>${work.availScore || 20}/20</strong></div>
        <div class="criteria-row"><span>⭐ Rating & Reliability (30%)</span><strong>28/30</strong></div>
      </div>

      <div class="detail-card">
        <h4>Fair Payment Breakdown</h4>
        <div class="criteria-row"><span>Task Price</span><strong>₹${activeBudget}</strong></div>
        <div class="criteria-row"><span>JanRaj Platform Fee (10%)</span><strong>-₹${fee}</strong></div>
        <div class="criteria-row" style="color:#34d399;"><span>Worker Net Payout</span><strong>₹${workerGets}</strong></div>
      </div>

      <div class="detail-card">
        <h4>Posted By</h4>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <strong>${this.escapeHtml(work.poster)}</strong>
            <div style="font-size:0.78rem;color:#fbbf24;">★ ${work.posterRating} (${work.posterReviews} reviews)</div>
          </div>
          <span class="match-tag">KYC Verified</span>
        </div>
        <a href="${this.getDirectionsUrl(work)}" target="_blank" rel="noopener" class="btn-outline full-width" style="display:block;text-align:center;text-decoration:none;margin-top:12px;">
          🗺️ View on Google Maps & Directions ↗
        </a>
      </div>

      ${negPanelHtml}
      ${actionHtml}
    `;

    this.navigate('work-details');
  },

  toggleNegPanel() {
    const panel = document.getElementById('neg-panel');
    if (panel) {
      panel.classList.toggle('hidden');
      if (!panel.classList.contains('hidden')) {
        panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  },

  setNegotiationPrice(val, btnEl) {
    const input = document.getElementById('neg-amount');
    if (input) input.value = val;
    document.querySelectorAll('.neg-chip').forEach(c => c.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    this.updateNegPreview();
  },

  updateNegPreview() {
    const val = parseInt(document.getElementById('neg-amount').value, 10) || 0;
    const fee = Math.round(val * 0.1);
    document.getElementById('neg-worker-gets').textContent = '₹' + Math.max(0, val - fee);
    document.getElementById('neg-fee').textContent = '₹' + fee;
  },

  // Worker requests to accept (either at original price or negotiated price) -> notifies Customer for Haan / Naa
  requestAcceptWork(workId, isNegotiated = false) {
    const work = this.findWork(workId);
    if (!work || work.status !== 'open') return;

    let offerAmount = work.budget;
    let note = '';
    if (isNegotiated) {
      offerAmount = parseInt(document.getElementById('neg-amount').value, 10);
      note = (document.getElementById('neg-note').value || '').trim();
      if (!offerAmount || offerAmount < 50) {
        this.showToast('Please enter a valid price (min ₹50).');
        return;
      }
    }

    const workerLabel = `${this.state.userName || 'Work Taker'} (Work Taker)`;
    work.status = 'pending_approval';
    work.pendingOffer = {
      worker: workerLabel,
      amount: offerAmount,
      note,
      by: 'worker'
    };

    // Replace older notifications for this work so unread list stays clean
    this.state.notificationsList = this.state.notificationsList.filter(n => n.workId !== work.id);
    this.state.notificationsList.unshift({
      id: this.nextId('n'),
      workId: work.id,
      type: 'approval_request',
      title: `${workerLabel} wants "${work.title}"`,
      subtitle: `Price: ₹${offerAmount}${offerAmount !== work.budget ? ` (Original ₹${work.budget})` : ''}${note ? ' • ' + note : ''}`,
      resolved: false
    });

    this.saveState();
    this.renderAll();
    this.showToast(`Offer (₹${offerAmount}) sent! Notification delivered to Work Giver.`);
    this.openWorkDetails(workId);
  },

  // Work Giver counters with a different price
  counterFromGiver(workId) {
    const work = this.findWork(workId);
    if (!work || !work.pendingOffer) return;
    const counterInput = document.getElementById('giver-counter-amount');
    const counterAmt = parseInt(counterInput ? counterInput.value : 0, 10);
    if (!counterAmt || counterAmt < 50) {
      this.showToast('Enter a valid counter price (min ₹50).');
      return;
    }

    work.pendingOffer = {
      ...work.pendingOffer,
      amount: counterAmt,
      by: 'customer'
    };

    // Remove previous notification and notify Work Taker of counter price
    this.state.notificationsList = this.state.notificationsList.filter(n => n.workId !== workId);
    this.state.notificationsList.unshift({
      id: this.nextId('n'),
      workId: work.id,
      type: 'counter_offer',
      title: `${work.poster} countered ₹${counterAmt} for "${work.title}"`,
      subtitle: `Tap to accept ₹${counterAmt} or decline.`,
      resolved: false
    });

    this.saveState();
    this.renderAll();
    this.showToast(`💬 Counter-offer ₹${counterAmt} sent to Work Taker!`);
    this.openWorkDetails(workId);
  },

  // Customer or Worker responds Haan / Accept (true) or Naa / Decline (false)
  approveRequest(workId, isHaan) {
    const work = this.findWork(workId);
    if (!work || !work.pendingOffer) return;

    const offer = work.pendingOffer;
    // Remove notification once acted upon
    this.state.notificationsList = this.state.notificationsList.filter(n => n.workId !== workId);

    if (isHaan) {
      work.status = 'in_progress';
      work.agreedBudget = offer.amount;
      work.workerName = offer.worker;
      work.chatEnabled = true;

      if (!this.state.messagesByWork[work.id]) this.state.messagesByWork[work.id] = [];
      this.state.messagesByWork[work.id].push({
        sender: 'System',
        role: 'system',
        text: `✅ Approved "${work.title}" at ₹${offer.amount}. Separate chat unlocked for ${work.poster} & ${offer.worker}.`
      });
      this.state.activeChatWorkId = work.id;

      this.saveState();
      this.closeNotifications();
      this.renderAll();
      this.showToast(`✅ Haan! Separate chat unlocked for "${work.title}".`);
      this.openWorkDetails(workId);
    } else {
      work.status = 'open';
      work.pendingOffer = null;
      this.state.notificationsList.unshift({
        id: this.nextId('n'),
        workId: work.id,
        type: 'info',
        title: `Offer declined for "${work.title}"`,
        subtitle: `Task is open again for nearby workers.`,
        resolved: false
      });
      this.saveState();
      this.closeNotifications();
      this.renderAll();
      this.showToast(`❌ Naa — Task reopened for other workers.`);
      this.openWorkDetails(workId);
    }
  },

  completeWork(workId) {
    const idx = this.state.works.findIndex(w => w.id === workId);
    if (idx === -1) return;
    const work = this.state.works[idx];
    const finalBudget = work.agreedBudget || work.budget;
    const payout = Math.round(finalBudget * 0.9);

    // Archive summary and remove completed work from active listings, notifications, and active chats
    this.state.completedWorks.unshift({ ...work, status: 'completed', payout });
    this.state.works.splice(idx, 1);
    this.state.notificationsList = this.state.notificationsList.filter(n => n.workId !== workId);
    if (this.state.messagesByWork && this.state.messagesByWork[workId]) {
      delete this.state.messagesByWork[workId];
    }
    if (this.state.activeChatWorkId === workId) {
      this.state.activeChatWorkId = null;
    }

    this.state.earnings += payout;
    this.state.worksDone += 1;
    this.saveState();
    this.renderAll();
    this.showToast(`🎉 Done! "${work.title}" removed from listings (+₹${payout} earned).`);
    this.navigate('my-works', 'completed');
  },

  removeCompletedWork(workId) {
    this.state.completedWorks = (this.state.completedWorks || []).filter(w => w.id !== workId);
    this.saveState();
    this.renderAll();
    this.showToast('Removed from completed history.');
  },

  findWork(workId) {
    return this.state.works.find(w => w.id === workId) || (this.state.completedWorks || []).find(w => w.id === workId);
  },

  openChatForWork(workId) {
    this.state.activeChatWorkId = workId;
    this.saveState();
    this.navigate('messages');
  },

  selectChatThread(workId) {
    this.state.activeChatWorkId = workId;
    this.saveState();
    this.renderMessages();
  },

  getDirectionsUrl(work) {
    const user = this.state.userCoords || { lat: 25.5941, lng: 85.1376 };
    const destLat = work.lat || (user.lat + 0.0012);
    const destLng = work.lng || (user.lng + 0.0011);
    return `https://www.google.com/maps/dir/?api=1&origin=${user.lat},${user.lng}&destination=${destLat},${destLng}`;
  },

  openNotifications() {
    const listEl = document.getElementById('notif-list');
    const items = this.state.notificationsList || [];

    listEl.innerHTML = items.length
      ? items.map(n => {
          if (n.type === 'approval_request') {
            return `
              <div class="neg-box" style="margin-bottom:0;">
                <h4>${this.escapeHtml(n.title)}</h4>
                <p style="font-size:0.8rem;color:var(--muted);margin-bottom:10px;">${this.escapeHtml(n.subtitle)}</p>
                <div class="btn-row-2">
                  <button class="btn-sm btn-sm-green" onclick="app.approveRequest('${n.workId}', true)">✅ Haan (Approve)</button>
                  <button class="btn-sm btn-sm-red" onclick="app.approveRequest('${n.workId}', false)">❌ Naa (Reject)</button>
                </div>
              </div>
            `;
          }
          return `
            <div class="detail-card" style="margin-bottom:0;" onclick="app.readAndRemoveNotification('${n.id}', '${n.workId}')">
              <strong>${this.escapeHtml(n.title)}</strong>
              <p style="font-size:0.78rem;color:var(--muted);margin-top:4px;">${this.escapeHtml(n.subtitle)}</p>
            </div>
          `;
        }).join('')
      : '<p class="form-sub" style="text-align:center;padding:24px 0;">No notifications yet. Post a work and accept it as Worker to test!</p>';

    // Mark non-approval info notifications as read so closing removes them
    items.forEach(n => {
      if (n.type === 'info') n.read = true;
    });
    this.saveState();
    document.getElementById('notif-modal').classList.remove('hidden');
  },

  readAndRemoveNotification(notifId, workId) {
    this.state.notificationsList = (this.state.notificationsList || []).filter(n => n.id !== notifId);
    this.saveState();
    this.closeNotifications();
    this.renderAll();
    if (workId) this.openWorkDetails(workId);
  },

  closeNotifications() {
    // Remove all read notifications automatically once viewed
    const before = (this.state.notificationsList || []).length;
    this.state.notificationsList = (this.state.notificationsList || []).filter(n => !n.read);
    if (this.state.notificationsList.length !== before) {
      this.saveState();
      this.renderAll();
    }
    document.getElementById('notif-modal').classList.add('hidden');
  },

  renderAll() {
    const radius = RADII[this.radiusIndex];
    const coords = this.state.userCoords || { lat: 25.5941, lng: 85.1376, label: 'Patna, Bihar' };
    const isCustomer = this.state.role === 'customer';
    const fullName = this.state.userName || 'Dharun';
    const firstName = fullName.split(' ')[0];

    document.getElementById('active-role-label').textContent = isCustomer ? 'Work Giver' : 'Work Taker';
    document.getElementById('chat-role-label').textContent = isCustomer ? 'Work Giver' : 'Work Taker';
    document.getElementById('home-user-name').textContent = `${firstName} (${isCustomer ? 'Work Giver' : 'Work Taker'})`;

    const avatarEl = document.getElementById('profile-avatar');
    const profNameEl = document.getElementById('profile-name');
    if (avatarEl) {
      const parts = fullName.trim().split(/\s+/);
      avatarEl.textContent = parts.map(p => p[0]).join('').slice(0, 2).toUpperCase() || 'D';
    }
    if (profNameEl) {
      profNameEl.textContent = fullName;
    }

    const modeGiver = document.getElementById('mode-btn-customer');
    const modeWorker = document.getElementById('mode-btn-worker');
    const roleSub = document.getElementById('home-role-subtitle');
    const kycSub = document.getElementById('worker-kyc-sub');

    if (modeGiver) modeGiver.classList.toggle('active', isCustomer);
    if (modeWorker) modeWorker.classList.toggle('active', !isCustomer);
    if (roleSub) {
      roleSub.textContent = isCustomer
        ? 'Post a task & approve nearby workers.'
        : 'Browse nearby tasks, negotiate & earn.';
    }
    if (kycSub) {
      kycSub.textContent = 'Earn Nearby';
    }

    document.getElementById('current-location').textContent = coords.label || 'Patna, Bihar';
    document.getElementById('current-radius').textContent = this.formatDistance(radius);
    document.getElementById('avail-radius-label').textContent = this.formatDistance(radius);
    document.getElementById('radar-radius-text').textContent = this.formatDistance(radius);
    document.getElementById('profile-earnings').textContent = '₹' + this.state.earnings.toLocaleString('en-IN') + ' ›';
    document.getElementById('stat-done').textContent = this.state.worksDone;

    const unreadCount = (this.state.notificationsList || []).length;
    const notifDot = document.getElementById('notif-count');
    notifDot.textContent = unreadCount;
    notifDot.classList.toggle('hidden', unreadCount === 0);
    document.getElementById('profile-notif-badge').textContent = unreadCount;

    this.renderHomeLists();
    this.renderAvailableWorks();
    this.renderMyWorks();
    this.renderRadar();
    this.renderMessages();
    this.bindCardSpotlight();
  },

  bindCardSpotlight() {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('.work-card').forEach((card) => {
      card.onmousemove = (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      };
    });
  },

  renderHomeLists() {
    const radius = RADII[this.radiusIndex];
    const recent = this.state.works.slice(0, 3);
    const nearby = this.state.works.filter(w => w.distanceM <= radius).slice(0, 3);

    document.getElementById('home-recent-list').innerHTML = recent.length
      ? recent.map(w => this.workCardHtml(w, 'arrow')).join('')
      : '<p class="form-sub">No works uploaded yet. Tap "+ Add Work" to post one!</p>';

    document.getElementById('home-nearby-list').innerHTML = nearby.length
      ? nearby.map(w => this.workCardHtml(w, 'arrow')).join('')
      : '<p class="form-sub">No works nearby yet.</p>';
  },

  renderAvailableWorks() {
    const radius = RADII[this.radiusIndex];
    let list = this.state.works.filter(w => w.distanceM <= radius);

    if (this.availableTab === 'nearby') {
      list.sort((a, b) => a.distanceM - b.distanceM);
    } else if (this.availableTab === 'popular') {
      list.sort((a, b) => this.computeMatchScore(b) - this.computeMatchScore(a));
    }

    document.getElementById('avail-count').textContent = `${list.length} task${list.length === 1 ? '' : 's'}`;
    document.getElementById('available-works-list').innerHTML = list.length
      ? list.map(w => this.workCardHtml(w, 'accept')).join('')
      : '<p class="form-sub" style="text-align:center;margin-top:24px;">No tasks yet. Tap "+ Add Work" on Home to create one.</p>';
  },

  renderMyWorks() {
    let items = [];
    if (this.myWorksTab === 'posted') {
      items = this.state.works;
    } else if (this.myWorksTab === 'accepted') {
      items = this.state.works.filter(w => w.status === 'pending_approval' || w.status === 'in_progress');
    } else {
      items = this.state.completedWorks || [];
    }

    document.getElementById('my-works-list').innerHTML = items.length
      ? items.map(w => this.workCardHtml(w, 'status')).join('')
      : '<p class="form-sub" style="text-align:center;margin-top:24px;">Nothing here yet.</p>';
  },

  renderRadar() {
    const radius = RADII[this.radiusIndex];
    const coords = this.state.userCoords || { lat: 25.5941, lng: 85.1376, label: 'Patna, Bihar' };
    const iframe = document.getElementById('gmap-iframe');
    const coordsLabel = document.getElementById('gmap-coords-label');
    const openLink = document.getElementById('gmap-open-link');
    const targetEmbed = `https://maps.google.com/maps?q=${coords.lat},${coords.lng}&z=15&output=embed`;
    if (iframe && iframe.dataset.src !== targetEmbed) {
      iframe.dataset.src = targetEmbed;
      iframe.src = targetEmbed;
    }
    if (coordsLabel) coordsLabel.textContent = `📍 ${coords.label} (${coords.lat}, ${coords.lng})`;
    if (openLink) openLink.href = `https://www.google.com/maps?q=${coords.lat},${coords.lng}`;

    const nearby = this.state.works.filter(w => w.distanceM <= radius);
    const pinsEl = document.getElementById('radar-pins');
    const positions = [
      { top: '22%', left: '68%' },
      { top: '65%', left: '25%' },
      { top: '30%', left: '28%' },
      { top: '74%', left: '72%' }
    ];

    pinsEl.innerHTML = nearby.slice(0, 4).map((w, i) => {
      const pos = positions[i % positions.length];
      return `<button class="radar-pin" style="top:${pos.top};left:${pos.left};" onclick="app.openWorkDetails('${w.id}')" title="${this.escapeHtml(w.title)}">${w.icon}</button>`;
    }).join('');

    document.getElementById('radar-list').innerHTML = nearby.map(w => this.workCardHtml(w, 'arrow')).join('');
  },

  renderMessages() {
    const unlockedWorks = this.state.works.filter(w => w.chatEnabled);
    const threadsBar = document.getElementById('chat-threads-bar');
    const chatHeader = document.getElementById('active-chat-header');
    const lockedBanner = document.getElementById('chat-locked-banner');
    const inputRow = document.getElementById('chat-input-row');
    const msgDot = document.getElementById('nav-msg-dot');

    if (!unlockedWorks.length) {
      if (threadsBar) threadsBar.classList.add('hidden');
      if (chatHeader) chatHeader.classList.add('hidden');
      lockedBanner.classList.remove('hidden');
      inputRow.classList.add('hidden');
      msgDot.classList.add('hidden');
      document.getElementById('messages-list').innerHTML = '<p class="form-sub" style="text-align:center;padding:24px 0;">No active chats yet.</p>';
      return;
    }

    if (!this.state.activeChatWorkId || !unlockedWorks.some(w => w.id === this.state.activeChatWorkId)) {
      this.state.activeChatWorkId = unlockedWorks[0].id;
    }

    const activeWork = unlockedWorks.find(w => w.id === this.state.activeChatWorkId);
    const threadMsgs = (this.state.messagesByWork && this.state.messagesByWork[activeWork.id]) || [];
    const totalMsgs = unlockedWorks.reduce((sum, w) => sum + ((this.state.messagesByWork[w.id] || []).length), 0);

    lockedBanner.classList.add('hidden');
    inputRow.classList.remove('hidden');
    msgDot.textContent = totalMsgs;
    msgDot.classList.toggle('hidden', totalMsgs === 0);

    if (threadsBar) {
      threadsBar.classList.remove('hidden');
      threadsBar.innerHTML = unlockedWorks.map(w => {
        const partner = this.state.role === 'customer' ? (w.workerName || 'Work Taker') : w.poster;
        const isActive = w.id === activeWork.id;
        return `<button type="button" class="chat-thread-chip ${isActive ? 'active' : ''}" onclick="app.selectChatThread('${w.id}')">${w.icon} ${this.escapeHtml(w.title)} • ${this.escapeHtml(partner.split(' ')[0])}</button>`;
      }).join('');
    }

    if (chatHeader) {
      chatHeader.classList.remove('hidden');
      const partner = this.state.role === 'customer' ? (activeWork.workerName || 'Work Taker') : activeWork.poster;
      document.getElementById('active-chat-title').textContent = `${activeWork.title}`;
      document.getElementById('active-chat-sub').textContent = `Chatting with ${partner}`;
      document.getElementById('active-chat-price').textContent = `₹${activeWork.agreedBudget || activeWork.budget}`;
    }

    document.getElementById('messages-list').innerHTML = threadMsgs.length
      ? threadMsgs.map(m => `
          <div class="msg-bubble ${m.role === this.state.role ? 'me' : ''}">
            <div class="msg-sender">${this.escapeHtml(m.sender)}</div>
            <div class="msg-text">${this.escapeHtml(m.text)}</div>
          </div>
        `).join('')
      : '<p class="form-sub" style="text-align:center;padding:24px 0;">Say hello to start coordinating this task!</p>';
  },

  sendChatMessage() {
    const activeWork = this.state.works.find(w => w.id === this.state.activeChatWorkId && w.chatEnabled);
    if (!activeWork) {
      this.showToast('Chat is locked until the Work Giver approves (Haan) a request.');
      return;
    }
    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    if (!text) return;

    const isCustomer = this.state.role === 'customer';
    const baseName = this.state.userName || 'Dharun';
    if (!this.state.messagesByWork[activeWork.id]) this.state.messagesByWork[activeWork.id] = [];
    this.state.messagesByWork[activeWork.id].push({
      sender: `${baseName} (${isCustomer ? 'Work Giver' : 'Work Taker'})`,
      role: this.state.role,
      text
    });
    input.value = '';
    this.saveState();
    this.renderMessages();
  },

  workCardHtml(w, mode) {
    const match = this.computeMatchScore(w);
    const displayBudget = w.pendingOffer ? w.pendingOffer.amount : (w.agreedBudget || w.budget);
    const isCustomer = this.state.role === 'customer';

    let rightEl = `<button class="card-arrow-btn" onclick="event.stopPropagation(); app.openWorkDetails('${w.id}')">→</button>`;

    if (mode === 'accept') {
      if (w.status === 'open') {
        rightEl = isCustomer
          ? `<span class="status-badge status-active">Open</span>`
          : `<div style="display:flex;gap:6px;">
               <button class="accept-pill-btn" onclick="event.stopPropagation(); app.openWorkDetails('${w.id}', true)" style="background:rgba(255,255,255,0.12);">₹?</button>
               <button class="accept-pill-btn" onclick="event.stopPropagation(); app.requestAcceptWork('${w.id}', false)">Accept</button>
             </div>`;
      } else if (w.status === 'pending_approval') {
        rightEl = `<span class="status-badge status-progress">Pending</span>`;
      } else if (w.status === 'in_progress') {
        rightEl = `<span class="status-badge status-progress">In Progress</span>`;
      } else {
        rightEl = `<span class="status-badge status-completed">Completed</span>`;
      }
    } else if (mode === 'status') {
      if (w.status === 'open') rightEl = `<span class="status-badge status-active">Open</span>`;
      else if (w.status === 'pending_approval') rightEl = `<span class="status-badge status-progress">Haan/Naa?</span>`;
      else if (w.status === 'in_progress') rightEl = `<span class="status-badge status-progress">In Progress</span>`;
      else rightEl = `<button class="accept-pill-btn" onclick="event.stopPropagation(); app.removeCompletedWork('${w.id}')" style="background:rgba(239,68,68,0.22);color:#fca5a5;">Remove</button>`;
    }

    return `
      <div class="work-card" onclick="app.openWorkDetails('${w.id}')">
        <div class="work-thumb">${w.icon}</div>
        <div class="work-info">
          <h4>${this.escapeHtml(w.title)}</h4>
          <div class="work-meta">₹${displayBudget} • ${this.formatDistance(w.distanceM)} away</div>
          <div class="work-sub">
            <span>${w.timeAgo}</span>
            <span class="match-tag">${match}% match</span>
          </div>
        </div>
        ${rightEl}
      </div>
    `;
  },

  shareWork() {
    this.showToast('Task link copied! Share with nearby helpers.');
  },

  showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.add('hidden'), 2800);
  },

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str);
    return div.innerHTML;
  }
};

app.init();
