# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

The course website for GWU CSCI 2441/2541 Databases, Spring 2027, a Jekyll site published via GitHub Pages at `gwu-cs-db-s27.github.io`. There is no application code, test suite, or linter: the content is Markdown pages plus PDFs and images. The repo was carried over from the Spring 2026 offering (the `upstream` remote is `gwu-cs-db-s26/gwu-cs-db-s26.github.io`), so much of the content still refers to 2026.

## Commands

- Preview locally with live rebuild: `./run.sh` (runs `bundle exec jekyll serve --host 0.0.0.0 --livereload`, served at `http://localhost:4000`)
- Install dependencies: `bundle install` (needs Homebrew Ruby 3.x; the `github-pages` gem pins Jekyll and plugin versions to match GitHub Pages). `Gemfile.lock` is gitignored and regenerated locally.
- Check that the site builds: `bundle exec jekyll build`
- `_config.yml` is not reloaded by `jekyll serve`; restart the server after editing it.

Pushing to `origin` publishes the site; GitHub Pages rebuilds automatically.

## Structure and conventions

- Theme is `minima`, with local overrides in `_layouts/` (`page.html`, `home.html`), `_includes/footer.html`, and `assets/main.scss`.
- Every page sets front matter with `layout: page`, a `title`, and an explicit `permalink` (e.g. `/lab2/`, `/hw3/`, `/project/phase-1`). Each lab/homework lives in its own folder (`labN/labN.md`, `hwN/hwN.md`) alongside its slide PDF and images, which are linked relatively from the page.
- `index.md` (layout `home`) holds the staff/office-hours block, announcements, and the week-by-week **schedule table**. Each week is one Markdown table row, with days and items separated by `<br>` inside the cell. Most schedule updates are edits to this table plus adding a PDF under `slides/` or a lab/hw folder.
- Lecture slide PDFs live in `slides/` with a year prefix (`26-3-sql.pdf`); `slides/22/` and `slides/24/` are archives from earlier offerings.
- `baseurl` is `""`, not `"/"`: `/` produces `//assets/...` links. Internal links are mostly root-absolute (`/hw1/`, `/sqlite/`), which works because the site is served from the domain root.
- Header nav comes from `header_pages` in `_config.yml`.
- `examples/` holds template samples (a sample syllabus and a LightSlider slideshow demo). It is excluded from the build.
- Template setup (`_config.yml`, `Gemfile`, `run.sh`, `.gitignore`, README) was synced from the newer `gw-computer-networks-f26/gw-computer-networks-f26.github.io` site, which is the reference for template updates.
- `assets/tw.js` defines `checkCP`, which blocks copy/paste except on port 4000; `page.html` loads it on every page, but no page currently calls it.

## Markdown rendering gotchas

`_config.yml` sets kramdown to GFM with `hard_wrap: true`, so **every newline inside a paragraph becomes a `<br>`**. Keep each paragraph on a single line. `parse_block_html: true` lets Markdown render inside `<div>` blocks; use `markdown="0"` on a block to turn that off (as the staff block in `index.md` does).

## Leftover 2026 content

Instructor (Tim Wood) and schedule dates have been moved to Spring 2027, but the rest of `index.md` is still from 2026: the team-form link, and the slide PDFs (named `26-*`). Lecture times in `index.md`/`syllabus.md`, the `gwu-cs-db-s26-grading` clone URL in `sqlite/sqlite3.md`, and the GitHub Classroom links on lab pages also carry over. "Parmer" in `project/phase-*.md` is sample data in the project spec, not the instructor. Check with: `grep -rn "s26\|2026" --include=*.md .`
