// share.js — Universal Share System
(function() {
  // Get current page URL & title
  const pageUrl = window.location.href;
  const pageTitle = document.title || 'Baho Health Hub';

  // Main share function (opens modal with social media options)
  window.sharePage = function() {
    // Try Web Share API first (works on mobile, HTTPS)
    if (navigator.share) {
      navigator.share({
        title: pageTitle,
        text: 'Baho Health Hub — Free health education, quizzes, mentors & jobs!',
        url: pageUrl
      }).catch(() => {
        // If user cancels or API fails, show social modal
        showShareModal();
      });
    } else {
      // Desktop / older browsers → show social modal
      showShareModal();
    }
  };

  // Share directly to a specific social platform
  window.shareTo = function(platform) {
    const url = encodeURIComponent(pageUrl);
    const text = encodeURIComponent('Baho Health Hub — Free health education, quizzes, mentors & jobs!');

    const links = {
      whatsapp: `https://wa.me/?text=${text}%20${url}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      twitter: `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`
    };

    const shareUrl = links[platform] || links.whatsapp;
    window.open(shareUrl, '_blank', 'width=600,height=500,left=100,top=100');
    closeShareModal();
  };

  // Show share modal with social media buttons
  function showShareModal() {
    // Remove existing modal if any
    const existing = document.getElementById('share-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'share-modal';
    modal.style.cssText = `
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.65);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10000;
      padding: 20px;
      animation: fadeIn 0.2s ease;
    `;
    modal.innerHTML = `
      <div style="background: white; border-radius: 24px; padding: 30px 20px; max-width: 420px; width: 100%; text-align: center; position: relative;">
        <button onclick="closeShareModal()" style="position: absolute; top: 15px; right: 15px; background: #f1f5f9; border: none; width: 32px; height: 32px; border-radius: 50%; cursor: pointer; font-size: 14px;">
          <i class="fas fa-times"></i>
        </button>
        
        <h5 class="fw-bold mb-2" style="color: #1e293b;">Share This Page</h5>
        <p class="text-muted small mb-4">Share with your friends, family, or community</p>

        <!-- Social Media Buttons -->
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 20px;">
          <button onclick="shareTo('whatsapp')" style="background: #25d366; color: white; border: none; padding: 14px 10px; border-radius: 16px; font-weight: 700; cursor: pointer; font-size: 14px; transition: 0.2s;">
            <i class="fab fa-whatsapp me-2"></i> WhatsApp
          </button>
          <button onclick="shareTo('facebook')" style="background: #1877f2; color: white; border: none; padding: 14px 10px; border-radius: 16px; font-weight: 700; cursor: pointer; font-size: 14px; transition: 0.2s;">
            <i class="fab fa-facebook-f me-2"></i> Facebook
          </button>
          <button onclick="shareTo('twitter')" style="background: #000000; color: white; border: none; padding: 14px 10px; border-radius: 16px; font-weight: 700; cursor: pointer; font-size: 14px; transition: 0.2s;">
            <i class="fab fa-x-twitter me-2"></i> X (Twitter)
          </button>
          <button onclick="shareTo('linkedin')" style="background: #0a66c2; color: white; border: none; padding: 14px 10px; border-radius: 16px; font-weight: 700; cursor: pointer; font-size: 14px; transition: 0.2s;">
            <i class="fab fa-linkedin-in me-2"></i> LinkedIn
          </button>
        </div>

        <!-- Copy Link Section -->
        <div style="background: #f8fafc; border-radius: 16px; padding: 15px;">
          <p class="small fw-bold text-muted mb-2">Or copy link</p>
          <div style="display: flex; gap: 8px;">
            <input type="text" id="share-link-input" value="${pageUrl}" readonly style="flex: 1; padding: 10px 15px; border: 2px solid #e2e8f0; border-radius: 12px; text-align: center; font-weight: 600; font-size: 13px; background: white;">
            <button onclick="copyFromShareModal()" style="background: #0062ff; color: white; border: none; padding: 10px 18px; border-radius: 12px; font-weight: 700; cursor: pointer; white-space: nowrap;">
              <i class="fas fa-copy me-1"></i> Copy
            </button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  // Close modal
  window.closeShareModal = function() {
    const modal = document.getElementById('share-modal');
    if (modal) modal.remove();
  };

  // Copy link from modal
  window.copyFromShareModal = function() {
    const input = document.getElementById('share-link-input');
    if (input) {
      input.select();
      document.execCommand('copy');
      showToast('Link copied to clipboard!');
    }
  };

  // Toast notification
  function showToast(message) {
    const toast = document.createElement('div');
    toast.textContent = message;
    toast.style.cssText = `
      position: fixed;
      bottom: 80px;
      left: 50%;
      transform: translateX(-50%);
      background: #0062ff;
      color: white;
      padding: 12px 20px;
      border-radius: 50px;
      font-weight: 700;
      font-size: 14px;
      z-index: 9999;
      box-shadow: 0 10px 25px rgba(0,0,0,0.2);
    `;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
  }

  // Close modal on overlay click
  document.addEventListener('click', function(e) {
    if (e.target && e.target.id === 'share-modal') {
      closeShareModal();
    }
  });

  // Close modal on Escape key
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') closeShareModal();
  });
})();
