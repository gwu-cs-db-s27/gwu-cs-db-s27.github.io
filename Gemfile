source "https://rubygems.org"

# This site is built by GitHub Pages' default (classic) build when you push.
# The `github-pages` gem pins Jekyll and every plugin to the *exact* versions
# GitHub uses on their servers, so `bundle exec jekyll serve` locally renders
# the same thing you'll see at the live URL.
#
# To pick up GitHub's newer versions later:  bundle update github-pages
gem "github-pages", group: :jekyll_plugins

# Ruby 3.x dropped webrick from the standard library, and Jekyll 3.x (which is
# what GitHub Pages runs) still uses it for `jekyll serve`. Without this you get
# "cannot load such file -- webrick".
gem "webrick", "~> 1.8"

# Windows / JRuby don't ship zoneinfo files or a native file watcher.
platforms :mingw, :x64_mingw, :mswin, :jruby do
  gem "tzinfo", ">= 1", "< 3"
  gem "tzinfo-data"
  gem "wdm", "~> 0.1"
end
