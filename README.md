# GW CSCI 2441/2541 Databases (Spring 2027)

[Jekyll](https://jekyllrb.com) site for the GW Databases course, hosted on GitHub Pages at <https://gwu-cs-db-s27.github.io>.

## Publishing

GitHub Pages builds this site automatically on every push to the default branch — there is no Actions workflow to maintain. The `Gemfile` uses the `github-pages` gem, which pins Jekyll and all plugins to exactly the versions GitHub runs, so a local preview matches the live site. A push usually goes live within a minute or two; build failures show up under the repo's **Actions** tab as a "pages build and deployment" run.

Only [plugins whitelisted by GitHub Pages](https://pages.github.com/versions/) will work. If you ever need one that isn't on that list, the site has to move to a GitHub Actions workflow instead.

## Local preview

One-time setup (macOS, Homebrew Ruby — the system Ruby at `/usr/bin/ruby` is too old):

```bash
brew install ruby                       # Ruby 3.x
gem install bundler
cd path/to/gwu-cs-db-s27.github.io
bundle install
```

If `ruby -v` still reports 2.6.x, Homebrew's Ruby isn't on your `PATH`. Add it:

```bash
echo 'export PATH="/opt/homebrew/opt/ruby/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc
```

Then, to preview:

```bash
./run.sh
```

This serves the site at <http://localhost:4000> and rebuilds whenever you save a file. Note that `_config.yml` is the one exception — restart the server after editing it.

To update to GitHub's latest published versions later: `bundle update github-pages`.

## Editing the site

Pages are markdown (or HTML) files with a YAML front matter block at the top:

```
---
layout: page
title: Syllabus
permalink: /syllabus/
---
```

- `index.md` is the homepage: staff, announcements, and the weekly schedule table.
- Each lab and homework lives in its own folder (`labN/`, `hwN/`) with its slides and images; lecture slides are in `slides/`.
- `examples/sample.md` is a syllabus template; `examples/slides.md` shows an image carousel. Both are excluded from the build.
- `_config.yml` controls the site title, description, and which pages appear in the header nav (`header_pages`).
- `assets/main.scss` holds custom styles layered on top of the [minima](https://github.com/jekyll/minima) theme.
- `_layouts/` and `_includes/` override individual theme templates.

Markdown inside a raw `<div>` needs `markdown="1"` on the div (or `markdown="0"` to disable it), which is enabled by the `parse_block_html` kramdown option. Because `hard_wrap` is on, every newline inside a paragraph becomes a `<br>`, so keep each paragraph on one line.
