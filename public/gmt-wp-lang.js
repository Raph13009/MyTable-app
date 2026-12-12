/**
 * Loaded once in the <head> of guidemytable.fr (no defer, no async).
 * English WordPress pages live under /en. This reads that path and:
 * 1. sets a first-party cookie the app can read (the referrer path is otherwise stripped)
 * 2. asks links and forms that open app.guidemytable.fr to send the full page URL
 */
;(function () {
  var path = location.pathname || '/'
  var lang = path === '/en' || path.indexOf('/en/') === 0 ? 'en' : 'fr'
  document.cookie =
    'gmt_wp_lang=' + lang + '; Domain=.guidemytable.fr; Path=/; Secure; SameSite=Lax'

  function isAppUrl(href) {
    try {
      return new URL(href, location.href).hostname === 'app.guidemytable.fr'
    } catch (e) {
      return false
    }
  }

  function mark(root) {
    if (!root || !root.querySelectorAll) return
    var nodes = root.querySelectorAll('a[href], form[action]')
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i]
      var href = el.getAttribute('href') || el.getAttribute('action') || ''
      if (isAppUrl(href)) el.referrerPolicy = 'no-referrer-when-downgrade'
    }
  }

  function arm() {
    mark(document)
    if (!window.MutationObserver || !document.body) return
    var observer = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var added = records[i].addedNodes
        for (var j = 0; j < added.length; j++) {
          if (added[j].nodeType === 1) mark(added[j])
        }
      }
    })
    observer.observe(document.body, { childList: true, subtree: true })
  }

  document.addEventListener(
    'click',
    function (event) {
      var node = event.target
      if (node && node.nodeType !== 1) node = node.parentElement
      var link = node && node.closest ? node.closest('a[href]') : null
      if (link && isAppUrl(link.href)) link.referrerPolicy = 'no-referrer-when-downgrade'
    },
    true
  )

  document.addEventListener(
    'submit',
    function (event) {
      var form = event.target
      if (form && form.action && isAppUrl(form.action)) {
        form.referrerPolicy = 'no-referrer-when-downgrade'
      }
    },
    true
  )

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arm)
  } else {
    arm()
  }
})()
