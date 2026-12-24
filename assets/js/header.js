const headerHTML = `
    <style>
      .hdr-icon-btn {
        position: relative;
        width: 42px;
        height: 42px;
        border-radius: 50%;
        align-items: center;
        justify-content: center;
        background: #FAF5EC;
        color: #4A3C31;
        font-size: 17px;
        text-decoration: none;
        transition: background .18s ease, color .18s ease, transform .18s ease;
      }
      .hdr-icon-btn:hover { background: #D36C45; color: #fff; transform: translateY(-2px); }
      .hdr-cart-count {
        position: absolute;
        top: -4px;
        right: -4px;
        min-width: 19px;
        height: 19px;
        padding: 0 5px;
        border-radius: 50px;
        background: #D36C45;
        color: #fff;
        font-family: var(--para-font);
        font-size: 11px;
        font-weight: 800;
        line-height: 19px;
        text-align: center;
        box-shadow: 0 2px 6px rgba(0,0,0,.18);
      }
      .hdr-icon-btn:hover .hdr-cart-count { background: #034395; }
    </style>
    <div class="popup-search-box d-none d-lg-block">
      <button class="searchClose border-theme text-theme" aria-label="Close search">
        <i class="fal fa-times" aria-hidden="true"></i>
      </button>
      <form action="#">
        <input type="text" class="border-theme" placeholder="What are you looking for" aria-label="Search query" />
        <button type="submit" aria-label="Submit search">
          <i class="fal fa-search" aria-hidden="true"></i>
        </button>
      </form>
    </div>

    <!--vs-mobile-menu start-->
    <div class="vs-menu-wrapper">
      <div class="vs-menu-area">
        <button class="vs-menu-toggle" aria-label="Close mobile menu">
          <i class="fal fa-times" aria-hidden="true"></i>
        </button>
        <div class="mobile-logo">
          <a href="index.html">
            <img src="assets/img/logo.webp" alt="Lil Sculpr Clay Modelling Academy Chennai Logo" width="188" height="102" />
          </a>
        </div>
        <div class="vs-mobile-menu">
          <ul>
            <li><a href="index.html">Home</a></li>
            <li><a href="about.html">About</a></li>
            <li><a href="courses.html">Courses</a></li>
            <li><a href="clay-classes-for-children-with-adhd-autism-chennai.html">ADHD &amp; Autism Classes</a></li>
            <li><a href="shop.html">Shop</a></li>
            <li><a href="gallery.html">Gallery</a></li>
            <li><a href="blog.html">Blog</a></li>
            <li><a href="awards.html">Awards</a></li>
            <li><a href="contact.html">Contact</a></li>
            <li><a href="cart.html">Shopping Cart</a></li>
            <li><a href="account.html">My Account / Orders</a></li>
          </ul>
        </div>
      </div>
    </div>
    <!--vs-mobile-menu end-->

    <!--======== Header ========-->
    <header class="vs-header stunning-header" id="mainHeader">
      <!-- ▸ Top Info Bar -->
      <div class="hdr-topbar d-none d-lg-block">
        <div class="container">
          <div class="row align-items-center justify-content-between">
            <div class="col-auto">
              <div class="topbar-info">
                <span><i class="fal fa-clock"></i>3:00 pm – 8:00 pm (Tue–Sun)</span>
                <span><i class="fal fa-phone"></i><a href="tel:+919600443185">+91 96 00 44 31 85</a></span>
                <span><i class="fal fa-map-marker-alt"></i>Anna Nagar West Ext, Chennai – 600101</span>
              </div>
            </div>
            <div class="col-auto">
              <div class="hdr-socials">
                <a href="https://www.facebook.com/profile.php?id=61583300934216" aria-label="Facebook"><i class="fab fa-facebook-f"></i></a>
                <a href="https://www.instagram.com/lilsculpr/" aria-label="Instagram"><i class="fab fa-instagram"></i></a>
                <a href="https://www.pinterest.com/lilsculpr/" aria-label="Pinterest"><i class="fab fa-pinterest-p"></i></a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ▸ Main Navigation -->
      <div class="hdr-navbar">
        <div class="container">
          <div class="row align-items-center justify-content-between">
            <!-- Logo -->
            <div class="col-auto">
              <a href="index.html">
                <img src="assets/img/logo.webp" alt="Lil Sculpr Logo" width="155" height="auto" style="display:block;" />
              </a>
            </div>

            <!-- Nav Links -->
            <div class="col-auto d-none d-lg-block">
              <nav>
                <ul>
                  <li><a href="index.html">Home</a></li>
                  <li><a href="about.html">About</a></li>
                  <li><a href="courses.html">Courses</a></li>
                  <li><a href="shop.html">Shop</a></li>
                  <li><a href="gallery.html">Gallery</a></li>
                  <li><a href="blog.html">Blog</a></li>
                  <li><a href="workshops.html">Workshop</a></li>
                  <li><a href="parents-portal.html">Parents Portal</a></li>
                  <li><a href="awards.html">Awards</a></li>
                </ul>
              </nav>
            </div>

            <!-- CTA + Mobile Toggle -->
            <div class="col-auto d-flex align-items-center" style="gap:10px;">
              <a href="cart.html" class="hdr-icon-btn d-none d-lg-inline-flex" aria-label="Shopping cart">
                <i class="fal fa-shopping-bag"></i>
                <span class="hdr-cart-count" data-cart-count style="display:none;">0</span>
              </a>
              <a href="account.html" class="hdr-icon-btn d-none d-lg-inline-flex" aria-label="My account">
                <i class="fal fa-user"></i>
              </a>
              <a href="contact.html" class="hdr-cta d-none d-lg-flex">
                <i class="fal fa-calendar-check"></i> Book a Free Class
              </a>
              <button type="button" class="hdr-toggle vs-menu-toggle d-flex d-lg-none" aria-label="Open mobile menu">
                <i class="fal fa-bars"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
    <!--======== / Header ========-->
`;

document.write(headerHTML);

// Initialize scroll behavior after injection
window.addEventListener('scroll', function() {
  const hdr = document.getElementById('mainHeader');
  if (hdr) {
    if (window.scrollY > 40) hdr.classList.add('scrolled');
    else hdr.classList.remove('scrolled');
  }
});

// Highlight the current page in the desktop + mobile nav links.
(function highlightCurrentPage() {
  const path = window.location.pathname || '';
  let current = path.split('/').pop() || '';
  if (!current || current === '/' || current === 'index.html') {
    current = 'index.html';
  }

  const links = document.querySelectorAll(
    '.hdr-navbar nav ul li a, .vs-mobile-menu ul li a'
  );
  links.forEach(function (link) {
    const href = link.getAttribute('href') || '';
    const linkFile = href.split('/').pop() || '';
    if (linkFile && current === linkFile) {
      link.classList.add('active');
    }
  });
})();
