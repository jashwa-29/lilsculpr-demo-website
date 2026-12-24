/* ==================================================================
   Lil Sculpr — Dynamic Blogs Loader
   ------------------------------------------------------------------
   Fetches published blogs from the backend API and renders them into
   any page element with [data-blogs-carousel] or [data-blogs-prepend],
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

  /* BLOG-CARD-START: this block is identical in
     lilsculpr-demo-website/assets/js/blogs-loader.js and
     lilsculpr-admin-panel/src/pages/Blogs/blogCard.js.
     Change both together, so the admin preview matches the website. */
  var BLOG_CARD_DEFAULTS = {
    cardStyle: 'default', themeColor: '#034395', backgroundColor: '#ffffff',
    textColor: '#1a1a2e', excerptColor: '#666666', metaColor: '#8a8a8a',
    buttonColor: '#034395', buttonTextColor: '#ffffff', buttonText: 'Read More',
    buttonStyle: 'pill', borderRadius: 20, cardPadding: 24, shadow: true,
    hoverEffect: 'lift', imageHeight: 220, showImage: true, showDate: true,
    showAuthor: true, showCategory: true, showBadge: false, badgeText: 'New',
    badgeColor: '#f59e0b', badgeTextColor: '#ffffff'
  };

  var BLOG_CARD_CSS =
    '.blg-card{position:relative;display:flex;flex-direction:column;height:100%;overflow:hidden;text-align:left;transition:transform .3s ease,box-shadow .3s ease;}' +
    '.blg-card-img{position:relative;overflow:hidden;flex-shrink:0;}' +
    '.blg-card-img img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .5s ease;}' +
    '.blg-card-btn{transition:opacity .2s;}.blg-card-btn:hover{opacity:.85;}' +
    '.blg-hover-lift:hover{transform:translateY(-8px);}' +
    '.blg-hover-zoom:hover .blg-card-img img{transform:scale(1.08);}' +
    '.blg-hover-glow:hover{box-shadow:0 0 28px var(--blg-glow) !important;}';

  function blogCardEsc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function blogCardHtml(blog, url, dateText) {
    var esc = blogCardEsc;
    var d = {};
    Object.keys(BLOG_CARD_DEFAULTS).forEach(function (k) {
      var v = (blog.design || {})[k];
      d[k] = v === undefined || v === null || v === '' ? BLOG_CARD_DEFAULTS[k] : v;
    });
    var body = "font-family:'Catamaran',sans-serif;";
    var head = "font-family:'Baloo 2',cursive;";
    var title = esc(blog.title);
    var href = esc(url);
    var tags = Array.isArray(blog.tags) ? blog.tags.slice(0, 3) : [];
    var hasShadow = d.shadow && d.cardStyle !== 'minimal' && d.cardStyle !== 'bordered';

    var box = [
      'background:' + (d.cardStyle === 'gradient'
        ? 'linear-gradient(160deg,' + d.backgroundColor + ',' + d.themeColor + '22)'
        : d.backgroundColor),
      'border-radius:' + Number(d.borderRadius) + 'px',
      'box-shadow:' + (hasShadow ? '0 4px 24px rgba(0,0,0,.09)' : 'none'),
      '--blg-glow:' + d.themeColor + '66'
    ];
    if (d.cardStyle === 'bordered') box.push('border:2px solid ' + d.themeColor);
    if (d.cardStyle === 'modern') box.push('border-top:5px solid ' + d.themeColor);

    var pill = head + 'display:inline-block;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;padding:5px 12px;border-radius:30px;line-height:1.3;';
    var chips =
      (d.showCategory && blog.category
        ? '<span style="' + pill + 'background:' + esc(d.themeColor) + ';color:#fff;">' + esc(blog.category) + '</span>' : '') +
      (d.showBadge && d.badgeText
        ? '<span style="' + pill + 'background:' + esc(d.badgeColor) + ';color:' + esc(d.badgeTextColor) + ';">' + esc(d.badgeText) + '</span>' : '');

    var image = '';
    if (d.showImage) {
      image =
        '<div class="blg-card-img" style="height:' + Number(d.imageHeight) + 'px;">' +
        (blog.coverImage
          ? '<img src="' + esc(blog.coverImage) + '" alt="' + title + '" loading="lazy">'
          : '<div style="height:100%;display:flex;align-items:center;justify-content:center;font-size:52px;background:' + esc(d.themeColor) + '18;">\uD83C\uDFA8</div>') +
        (chips ? '<div style="position:absolute;top:16px;left:16px;display:flex;flex-wrap:wrap;gap:6px;max-width:62%;">' + chips + '</div>' : '') +
        (blog.readMinutes
          ? '<div style="' + body + 'position:absolute;top:16px;right:16px;background:rgba(0,0,0,.6);color:#fff;font-size:11px;line-height:1.5;padding:4px 10px;border-radius:20px;">' + Number(blog.readMinutes) + ' min read</div>' : '') +
        '</div>';
    }

    var outline = d.buttonStyle === 'outline';
    var button =
      '<a href="' + href + '" class="blg-card-btn" style="' + head +
      'display:inline-block;flex-shrink:0;margin-left:auto;font-size:13px;font-weight:700;line-height:1.4;padding:9px 18px;text-decoration:none;' +
      'color:' + esc(outline ? d.buttonColor : d.buttonTextColor) + ';' +
      'background:' + (outline ? 'transparent' : esc(d.buttonColor)) + ';' +
      'border:2px solid ' + esc(d.buttonColor) + ';' +
      'border-radius:' + (d.buttonStyle === 'pill' ? 30 : 10) + 'px;">' + esc(d.buttonText) + ' \u2192</a>';

    return (
      '<article class="blg-card blg-hover-' + esc(d.hoverEffect) + '" style="' + esc(box.join(';')) + '">' + image +
      '<div style="padding:' + Number(d.cardPadding) + 'px;flex:1;display:flex;flex-direction:column;">' +
      (!d.showImage && chips ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">' + chips + '</div>' : '') +
      (d.showDate && dateText
        ? '<div style="' + body + 'font-size:12.5px;font-weight:600;color:' + esc(d.metaColor) + ';margin-bottom:10px;">' + esc(dateText) + '</div>' : '') +
      '<h3 style="' + head + 'font-size:20px;font-weight:800;color:' + esc(d.textColor) + ';line-height:1.35;margin:0 0 12px;overflow-wrap:anywhere;">' +
      '<a href="' + href + '" style="color:inherit;text-decoration:none;">' + title + '</a></h3>' +
      '<p style="' + body + 'font-size:14.5px;color:' + esc(d.excerptColor) + ';line-height:1.7;margin:0 0 20px;flex:1;">' + esc(blog.excerpt) + '</p>' +
      (tags.length
        ? '<div style="display:flex;flex-wrap:wrap;gap:7px;margin-bottom:20px;">' + tags.map(function (t) {
            return '<span style="' + body + 'background:' + esc(d.themeColor) + '18;color:' + esc(d.themeColor) + ';font-size:12px;font-weight:600;padding:3px 10px;border-radius:20px;">' + esc(t) + '</span>';
          }).join('') + '</div>' : '') +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;border-top:1px solid rgba(0,0,0,.07);padding-top:16px;">' +
      (d.showAuthor
        ? '<span style="' + head + 'font-size:13px;font-weight:700;color:' + esc(d.textColor) + ';line-height:1.3;">' + esc(blog.author || 'Lil Sculpr Team') + '</span>' : '') +
      button + '</div></div></article>'
    );
  }
  /* BLOG-CARD-END */

  // Older hand-made articles that are not in the admin panel. Shown after the
  // dynamic posts, so the homepage section is never empty.
  var STATIC_POSTS = [
    {
      title: "Why Clay Modelling is Important for Kids' Brain Development",
      pageUrl: 'why-clay-modelling-is-important-for-kids.html',
      coverImage: 'assets/img/blog/blog-1.webp', category: 'Child Development',
      excerpt: 'From strengthening fine motor skills to boosting creativity, discover the science-backed benefits of clay art for growing minds.',
      tags: ['Fine Motor Skills', 'Creativity', 'Kids'], publishedAt: '2026-08-14', readMinutes: 5
    },
    {
      title: 'Best Clay Modelling Academies in India \u2014 An Honest Look',
      pageUrl: 'best-clay-modelling-academies-in-india.html',
      coverImage: 'assets/img/blog/blog-2.webp', category: 'Academy Guide',
      excerpt: 'We break down what makes a great clay academy \u2014 from structured curriculum to certified instructors \u2014 and where Lil Sculpr stands out.',
      tags: ['Academy', 'India', 'Guide'], publishedAt: '2026-07-28', readMinutes: 7,
      design: { themeColor: '#ff6b00', buttonColor: '#ff6b00' }
    },
    {
      title: 'Why Lil Sculpr is the Best Clay Modelling Academy for Kids',
      pageUrl: 'why-lil-sculptr-is-the-best-clay-modelling-academy-for-kids.html',
      coverImage: 'assets/img/blog/blog-3.webp', category: 'Our Story',
      excerpt: "From our 12-level structured curriculum to national award-winning instructors \u2014 here's why 565+ students trust Lil Sculpr to shape their creativity.",
      tags: ['Lil Sculpr', 'Awards', 'Curriculum'], publishedAt: '2026-07-10', readMinutes: 6
    }
  ];

  function blogUrl(blog) {
    return blog.pageUrl || ((blog.slug || '') + '.html');
  }

  function buildBlogCard(blog) {
    return blogCardHtml(blog, blogUrl(blog), formatDate(blog.publishedAt || blog.createdAt));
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
    var css = '@keyframes pulse-dot{0%,100%{box-shadow:0 0 0 3px rgba(255,107,0,0.18);}50%{box-shadow:0 0 0 6px rgba(255,107,0,0.08);}}' +
      // Same height for every card in the homepage carousel
      '[data-blogs-carousel] .slick-track{display:flex;}[data-blogs-carousel] .slick-slide{height:auto;}' +
      BLOG_CARD_CSS;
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

    var $targets = jQuery('[data-blogs-carousel], [data-blogs-prepend]');
    if (!$targets.length) return;

    var limit = parseInt($targets.first().attr('data-limit'), 10) || 12;

    function render(blogs) {
      var urls = blogs.map(blogUrl);

      $targets.each(function () {
        var $t = jQuery(this);

        // blog.html: put the dynamic posts before the hand-made cards
        if ($t.is('[data-blogs-prepend]')) {
          $t.prepend(blogs.map(buildBlogCard).join(''));
          return;
        }

        // Homepage carousel: dynamic posts first, then the hand-made ones
        var posts = blogs.concat(STATIC_POSTS.filter(function (p) {
          return urls.indexOf(p.pageUrl) === -1;
        })).slice(0, limit);
        $t.html(posts.map(function (b) {
          return '<div class="col-lg-4 col-md-6" style="padding-top:12px;padding-bottom:32px;">' + buildBlogCard(b) + '</div>';
        }).join(''));
        refreshCarousel($t);
      });

      renderFooterRecent(blogs);
    }

    fetchBlogs(limit)
      .done(function (resp) {
        render((resp && resp.success && resp.data) || []);
      })
      .fail(function () {
        render([]); // still show the hand-made articles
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
