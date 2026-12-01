/* ==================================================================
   Lil Sculpr — Dynamic Blogs Loader
   ------------------------------------------------------------------
   Fetches published blogs from the backend API and renders them into
   any page element with [data-blogs-carousel] or [data-blogs-grid],
   honouring each blog's admin-defined design customisation.
   Also fills #footerRecentPosts (if present) with the latest posts.
   ================================================================== */
(function () {
  'use strict';

  var API_BASES = [(window.LS_CONFIG && window.LS_CONFIG.API_BASE) || 'https://backend.lilsculpr.com/api'];

  // Allow per-page override: <script>window.LILSCULPR_API_BASE = '...'</script>
  if (window.LILSCULPR_API_BASE) API_BASES.unshift(window.LILSCULPR_API_BASE);

  var activeBase = API_BASES[0];

  function isLocalHost() {
    return /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
  }

  /* ── Helpers ─────────────────────────────────────────────────── */

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(value) {
    try {
      return new Date(value).toLocaleDateString('en-IN', {
        day: 'numeric', month: 'long', year: 'numeric'
      });
    } catch (e) {
      return '';
    }
  }

  /* ── Card builder (mirrors the admin live preview) ───────────── */

  function designOf(blog) {
    var d = blog.design || {};
    return {
      cardStyle: d.cardStyle || 'default',
      themeColor: d.themeColor || '#9c29b2',
      backgroundColor: d.backgroundColor || '#ffffff',
      textColor: d.textColor || '#2d3748',
      excerptColor: d.excerptColor || '#6b7280',
      metaColor: d.metaColor || '#9c29b2',
      buttonColor: d.buttonColor || '#9c29b2',
      buttonTextColor: d.buttonTextColor || '#ffffff',
      buttonText: d.buttonText || 'Read More',
      buttonStyle: d.buttonStyle || 'solid',
      borderRadius: Number(d.borderRadius != null ? d.borderRadius : 20),
      cardPadding: Number(d.cardPadding != null ? d.cardPadding : 30),
      shadow: d.shadow !== false,
      hoverEffect: d.hoverEffect || 'lift',
      imageHeight: Number(d.imageHeight != null ? d.imageHeight : 240),
      showImage: d.showImage !== false,
      showDate: d.showDate !== false,
      showAuthor: !!d.showAuthor,
      showCategory: d.showCategory !== false,
      showBadge: !!d.showBadge,
      badgeText: d.badgeText || 'New',
      badgeColor: d.badgeColor || '#f59e0b',
      badgeTextColor: d.badgeTextColor || '#ffffff'
    };
  }

  function cardBoxStyles(d) {
    var s = {
      background: d.cardStyle === 'gradient'
        ? 'linear-gradient(160deg, ' + d.backgroundColor + ', ' + d.themeColor + '22)'
        : d.backgroundColor,
      borderRadius: d.borderRadius + 'px',
      padding: d.cardPadding + 'px'
    };
    if (d.shadow && d.cardStyle !== 'minimal' && d.cardStyle !== 'bordered') {
      s.boxShadow = '0 10px 40px rgba(0,0,0,0.08)';
    }
    if (d.cardStyle === 'bordered') {
      s.border = '2px solid ' + d.themeColor;
    }
    if (d.cardStyle === 'modern') {
      s.borderTop = '5px solid ' + d.themeColor;
    }
    return Object.keys(s).map(function (k) { return k + ':' + s[k]; }).join(';') +
      ';--blg-accent:' + d.themeColor;
  }

  function buttonHtml(blogUrl, d) {
    var s = [
      'display:inline-flex', 'align-items:center', 'gap:8px',
      'font-size:14px', 'font-weight:700', 'text-decoration:none',
      'color:' + (d.buttonStyle === 'outline' ? d.buttonColor : d.buttonTextColor)
    ];
    if (d.buttonStyle === 'outline') {
      s.push('border:2px solid ' + d.buttonColor, 'background:transparent');
    } else {
      s.push('background:' + d.buttonColor);
    }
    s.push('border-radius:' + (d.buttonStyle === 'pill' ? '999px' : '10px'));
    s.push('padding:9px 20px');
    return '<a href="' + esc(blogUrl) + '" class="link-btn blog-design-btn" style="' +
      s.join(';') + '">' + esc(d.buttonText) +
      ' <i class="fas fa-arrow-right"></i></a>';
  }

  function buildBlogCard(blog, delay) {
    var url = blog.pageUrl || ((blog.slug || '') + '.html');
    var date = formatDate(blog.publishedAt || blog.createdAt);
    var category = esc(blog.category || (blog.tags && blog.tags[0]) || 'Blog');
    var author = esc(blog.author || 'Lil Sculpr Team');
    var title = esc(blog.title || '');
    var excerpt = esc(blog.excerpt || '');
    var tags = Array.isArray(blog.tags) ? blog.tags : [];

    // Alternate accent color per card index (blue for even, orange for odd)
    var isOrange = delay > 0.15;
    var accentGrad = isOrange
      ? 'linear-gradient(135deg,#ff6b00,#ff8c35)'
      : 'linear-gradient(135deg,#034395,#1a6fd4)';
    var accentSolid = isOrange ? '#ff6b00' : '#034395';
    var tagBg = isOrange ? '#fff3e8' : '#e8f0fb';
    var shadowColor = isOrange ? 'rgba(255,107,0,0.08)' : 'rgba(3,67,149,0.08)';
    var shadowHoverColor = isOrange ? 'rgba(255,107,0,0.16)' : 'rgba(3,67,149,0.16)';

    // Cover image or placeholder
    var thumbHtml;
    if (blog.coverImage) {
      thumbHtml =
        '<img src="' + esc(blog.coverImage) + '" alt="' + title +
        '" style="width:100%;height:100%;object-fit:cover;transition:transform 0.5s ease;" loading="lazy">';
    } else {
      thumbHtml =
        '<div style="width:100%;height:100%;background:linear-gradient(135deg,' + accentSolid + '22,' + accentSolid + '11);' +
        'display:flex;align-items:center;justify-content:center;font-size:52px;">\uD83C\uDFA8</div>';
    }

    // Tag pills HTML
    var tagPillsHtml = tags.slice(0, 3).map(function(t) {
      return '<span style="background:' + tagBg + ';color:' + accentSolid + ';font-family:\'Catamaran\',sans-serif;font-size:12px;font-weight:600;padding:3px 10px;border-radius:20px;">' + esc(t) + '</span>';
    }).join('');

    // Author avatar: use real image if exists, else initials circle
    var authorImg =
      '<img src="assets/img/blog/author-1.webp" alt="' + author + '" style="width:36px;height:36px;border-radius:50%;object-fit:cover;border:2px solid ' + (isOrange ? '#ffe0cc' : '#ccdaf5') + ';">';

    var cardStyle =
      'background:#fff;border-radius:20px;overflow:hidden;' +
      'box-shadow:0 4px 24px ' + shadowColor + ';' +
      'transition:transform 0.3s ease,box-shadow 0.3s ease;' +
      'display:flex;flex-direction:column;height:100%;';

    return (
      '<div class="col-lg-4 col-md-6 wow fadeInUp" data-wow-delay="' + delay + 's" style="margin-bottom:32px;">' +
      '<article class="blg-bc-card" style="' + cardStyle + '"' +
      ' onmouseover="this.style.transform=\'translateY(-8px)\';this.style.boxShadow=\'0 16px 48px ' + shadowHoverColor + '\';"' +
      ' onmouseout="this.style.transform=\'translateY(0)\';this.style.boxShadow=\'0 4px 24px ' + shadowColor + '\';">' +

      // --- Thumbnail ---
      '<div style="position:relative;overflow:hidden;height:220px;">' +
      thumbHtml +
      // Category badge top-left
      '<div style="position:absolute;top:16px;left:16px;">' +
      '<span style="background:' + accentGrad + ';color:#fff;font-family:\'Baloo 2\',cursive;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;padding:5px 12px;border-radius:30px;">' +
      category + '</span>' +
      '</div>' +
      // Read time top-right
      '<div style="position:absolute;top:16px;right:16px;background:rgba(0,0,0,0.55);backdrop-filter:blur(4px);color:#fff;font-family:\'Catamaran\',sans-serif;font-size:11px;padding:4px 10px;border-radius:20px;display:flex;align-items:center;gap:5px;">' +
      '<i class="fas fa-clock" style="font-size:10px;"></i> 5 min read' +
      '</div>' +
      '</div>' +

      // --- Body ---
      '<div style="padding:24px 24px 20px;flex:1;display:flex;flex-direction:column;">' +

      // Date row
      '<div style="display:flex;align-items:center;gap:6px;margin-bottom:14px;">' +
      '<i class="fas fa-calendar-alt" style="color:' + accentSolid + ';font-size:11px;"></i>' +
      '<span style="font-family:\'Catamaran\',sans-serif;font-size:12px;color:#999;">' + esc(date) + '</span>' +
      '</div>' +

      // Title
      '<h3 style="font-family:\'Baloo 2\',cursive;font-size:20px;font-weight:800;color:#1a1a2e;line-height:1.35;margin:0 0 12px;">' +
      '<a href="' + esc(url) + '" style="color:inherit;text-decoration:none;">' + title + '</a>' +
      '</h3>' +

      // Excerpt
      (excerpt ? '<p style="font-family:\'Catamaran\',sans-serif;font-size:14.5px;color:#666;line-height:1.7;margin:0 0 20px;flex:1;">' + excerpt + '</p>' : '<div style="flex:1;"></div>') +

      // Tag pills
      (tagPillsHtml ? '<div style="display:flex;flex-wrap:wrap;gap:7px;margin-bottom:20px;">' + tagPillsHtml + '</div>' : '') +

      // Footer
      '<div style="display:flex;align-items:center;justify-content:space-between;border-top:1px solid #f0f0f0;padding-top:16px;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
      authorImg +
      '<div>' +
      '<div style="font-family:\'Baloo 2\',cursive;font-size:13px;font-weight:700;color:#333;line-height:1.2;">' + author + '</div>' +
      '<div style="font-family:\'Catamaran\',sans-serif;font-size:11px;color:#aaa;">Academy Blog</div>' +
      '</div>' +
      '</div>' +
      '<a href="' + esc(url) + '" style="display:inline-flex;align-items:center;gap:6px;background:' + accentGrad + ';color:#fff;font-family:\'Baloo 2\',cursive;font-size:13px;font-weight:700;padding:9px 18px;border-radius:30px;text-decoration:none;transition:opacity 0.2s;"' +
      ' onmouseover="this.style.opacity=\'0.85\';" onmouseout="this.style.opacity=\'1\';">' +
      'Read More <i class="fas fa-arrow-right" style="font-size:11px;"></i>' +
      '</a>' +
      '</div>' + // footer

      '</div>' + // body
      '</article>' +
      '</div>'
    );
  }

  /* ── Carousel helpers ────────────────────────────────────────── */

  function refreshCarousel($el) {
    if (!$el.length || typeof jQuery === 'undefined' || !jQuery.fn.slick) return;
    function dd(name) { return $el.data(name); }
    var slideShow = dd('slide-show') || 3;

    if ($el.hasClass('slick-initialized')) {
      $el.slick('unslick');
    }

    $el.slick({
      dots: !!dd('dots'),
      fade: !!dd('fade'),
      arrows: !!dd('arrows'),
      speed: dd('speed') || 1000,
      autoplay: dd('autoplay') === false ? false : true,
      infinite: dd('infinite') === false ? false : true,
      slidesToShow: slideShow,
      adaptiveHeight: !!dd('adaptive-height'),
      centerMode: !!dd('center-mode'),
      autoplaySpeed: dd('autoplay-speed') || 8000,
      centerPadding: dd('center-padding') || '0',
      focusOnSelect: dd('focuson-select') === false ? false : true,
      pauseOnHover: !!dd('pauseon-hover'),
      prevArrow: '<button type="button" class="slick-prev"><i class="fal fa-arrow-left"></i></button>',
      nextArrow: '<button type="button" class="slick-next"><i class="fal fa-arrow-right"></i></button>',
      responsive: [
        { breakpoint: 1600, settings: { arrows: !!dd('xl-arrows'), dots: !!dd('xl-dots'), slidesToShow: dd('xl-slide-show') || slideShow, centerMode: !!dd('xl-center-mode'), centerPadding: 0 } },
        { breakpoint: 1500, settings: { arrows: !!dd('ml-arrows'), dots: !!dd('ml-dots'), slidesToShow: dd('ml-slide-show') || slideShow, centerPadding: 0 } },
        { breakpoint: 1200, settings: { arrows: !!dd('lg-arrows'), dots: !!dd('lg-dots'), slidesToShow: dd('lg-slide-show') || slideShow, centerMode: !!dd('lg-center-mode') || false, centerPadding: 0 } },
        { breakpoint: 992, settings: { arrows: !!dd('md-arrows'), dots: !!dd('md-dots'), slidesToShow: dd('md-slide-show') || 2, centerMode: !!dd('md-center-mode') || false, centerPadding: 0 } },
        { breakpoint: 768, settings: { arrows: !!dd('sm-arrows'), dots: !!dd('sm-dots'), slidesToShow: dd('sm-slide-show') || 1 } },
        { breakpoint: 576, settings: { arrows: !!dd('xs-arrows'), dots: !!dd('xs-dots'), slidesToShow: dd('xs-slide-show') || 1 } }
      ]
    });

    if ($el.closest('.container').length && !!dd('arrows')) {
      $el.closest('.container').parent().addClass('arrow-wrap');
    }
  }

  /* ── Hover effect stylesheet (injected once) ─────────────────── */

  function injectStyles() {
    if (document.getElementById('blogs-loader-styles')) return;
    var css = '@keyframes pulse-dot{0%,100%{box-shadow:0 0 0 3px rgba(255,107,0,0.18);}50%{box-shadow:0 0 0 6px rgba(255,107,0,0.08);}}';
    var tag = document.createElement('style');
    tag.id = 'blogs-loader-styles';
    tag.textContent = css;
    document.head.appendChild(tag);
  }

  /* ── Footer recent posts ─────────────────────────────────────── */

  function renderFooterRecent(blogs) {
    var wrap = document.getElementById('footerRecentPosts');
    if (!wrap || !blogs.length) return;
    var html = blogs.slice(0, 2).map(function (b) {
      var url = b.pageUrl || ((b.slug || '') + '.html');
      var img = b.coverImage || 'assets/img/logo.webp';
      return (
        '<div class="recent-post">' +
        '<div class="media-img"><a href="' + esc(url) + '">' +
        '<img src="' + esc(img) + '" alt="' + esc(b.title) + '" width="80" height="80" loading="lazy" />' +
        '</a></div>' +
        '<div class="media-body">' +
        '<div class="recent-post-meta"><a href="blog.html"><i class="fal fa-calendar-alt"></i> ' +
        esc(formatDate(b.publishedAt || b.createdAt)) + '</a></div>' +
        '<h4 class="post-title"><a href="' + esc(url) + '">' + esc(b.title) + '</a></h4>' +
        '</div></div>'
      );
    }).join('');
    wrap.innerHTML = html;
  }

  /* ── Render targets ──────────────────────────────────────────── */

  function renderMessage($target, message) {
    $target.html(
      '<div class="col-12 text-center py-5"><p class="text-muted">' + message + '</p></div>'
    );
  }

  function fetchBlogs(limit) {
    // Try each API base in order. On localhost the config already points to
    // the local backend, so no extra fallback is needed here.
    var bases = API_BASES.slice();

    function attempt(i) {
      if (i >= bases.length) {
        return jQuery.Deferred().reject().promise();
      }
      activeBase = bases[i];
      return jQuery.getJSON(activeBase + '/blogs?limit=' + limit).fail(function () {
        return attempt(i + 1);
      });
    }
    return attempt(0);
  }

  function loadBlogs() {
    injectStyles();

    var $targets = jQuery('[data-blogs-carousel], [data-blogs-grid]');
    if (!$targets.length) return;

    var limit = parseInt($targets.first().attr('data-limit'), 10) || 12;

    fetchBlogs(limit)
      .done(function (resp) {
        var blogs = (resp && resp.success && resp.data) ? resp.data : [];

        $targets.each(function () {
          var $t = jQuery(this);
          if (!blogs.length) {
            renderMessage($t, 'No blog posts published yet. Check back soon!');
            return;
          }
          var html = blogs.map(function (b, i) {
            return buildBlogCard(b, (0.1 + (i % 3) * 0.1).toFixed(2));
          }).join('');

          if ($t.is('[data-blogs-carousel]')) {
            $t.html(html);
            refreshCarousel($t);
          } else {
            $t.addClass('row').html(html);
          }
        });

        renderFooterRecent(blogs);

        if (typeof WOW !== 'undefined') {
          try { new WOW().init(); } catch (e) { /* noop */ }
        }
      })
      .fail(function () {
        $targets.each(function () {
          renderMessage(jQuery(this), 'Unable to load blogs right now. Please try again later.');
        });
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      if (typeof jQuery !== 'undefined') loadBlogs();
    });
  } else if (typeof jQuery !== 'undefined') {
    loadBlogs();
  }
})();
